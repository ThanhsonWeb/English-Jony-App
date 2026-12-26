const mongoose = require("mongoose");
const { createHash, randomUUID } = require("node:crypto");
const Vocab = require("../models/vocabModel");
const User = require("../models/userModel");
const XPEvent = require("../models/xpEventModel");
const StudyActivity = require("../models/studyActivityModel");
const VocabularyReviewEvent = require("../models/vocabularyReviewEventModel");
const AppError = require("../utils/appError");
const awardXp = require("./awardXp");
const { markQualifiedStudy, vietnamDay } = require("./studyStreak");
const { recordQuestActivity } = require("./learnerGoals");
const { fenceActiveAccountWrite } = require("../utils/accountLifecycle");

const normalizeAnswer = text => text.trim().toLowerCase();
const stableWordKey = text => createHash("sha256").update(text.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ")).digest("hex");
const ratingLevels = { again: 0, hard: 1, medium: 2, easy: 3 };
const reviewIntervals = {
	1: [1, 3, 7, 14],
	2: [3, 7, 14, 30],
	3: [7, 14, 30, 60],
};
// A word is mastered after this many remembered reviews in a row (medium or easy).
const MASTERY_STREAK = 3;

function getReviewOutcome(word, { mode, answer, rating }) {
	if (mode === "flashcard") {
		return { correct: rating !== "again", rating };
	}

	const correct = normalizeAnswer(answer) === normalizeAnswer(mode === "quiz" ? word.vietnamese : word.english);
	return { correct, rating: correct ? "medium" : "again" };
}

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

// Due rules shared with the web client (client/app/_lib/vocabulary.mjs):
// never-reviewed words are always due; a word whose success streak is zero
// (just forgotten) is due at its exact retry time; others are due from
// Vietnam midnight of their scheduled day.
function isVocabularyDue(word, now) {
	const count = word.reviewCount || 0;
	if (count === 0 && word.lastReviewedAt == null) return true;
	const next = word.nextReview ? new Date(word.nextReview) : null;
	if (!next || !Number.isFinite(next.getTime())) return true;
	if (count === 0) return next.getTime() <= now.getTime();
	return vietnamDay(next) <= vietnamDay(now);
}

function scheduleVocabularyReview(word, rating, now) {
	const level = ratingLevels[rating];
	const count = word.reviewCount || 0;

	word.learningLevel = level;
	word.reviewCount = level === 0 ? 0 : count + 1;
	word.lastReviewedAt = new Date(now.getTime());
	if (level === 0) {
		word.status = false;
		word.nextReview = new Date(now.getTime() + HOUR);
		return;
	}
	const days = reviewIntervals[level][Math.min(Math.max(count, 0), 3)];
	// Start of the scheduled day in Vietnam, so the word is due all that day.
	word.nextReview = new Date(`${vietnamDay(new Date(now.getTime() + days * DAY))}T00:00:00+07:00`);
	// "Hard" is neither a promotion nor a demotion; only a solid memory counts.
	if (level >= 2 && word.reviewCount >= MASTERY_STREAK) word.status = true;
}

// Fields to store when a learner marks a due or never-reviewed word as mastered:
// treat it as a solid memory and wait the longest regular interval.
function masteredSchedule(word, now) {
	const days = reviewIntervals[2][3];
	return {
		reviewCount: Math.max(word.reviewCount || 0, MASTERY_STREAK),
		learningLevel: Math.max(word.learningLevel || 0, 2),
		lastReviewedAt: new Date(now.getTime()),
		nextReview: new Date(`${vietnamDay(new Date(now.getTime() + days * DAY))}T00:00:00+07:00`),
	};
}

// Correct answers before the due day keep the schedule and the success streak.
function applyVocabularyReview(word, outcome, now) {
	if (outcome.correct && !isVocabularyDue(word, now)) {
		word.lastReviewedAt = new Date(now.getTime());
		// A streak earned before this rule existed is still honoured.
		if (ratingLevels[outcome.rating] >= 2 && (word.reviewCount || 0) >= MASTERY_STREAK) word.status = true;
		return;
	}
	scheduleVocabularyReview(word, outcome.rating, now);
}

async function reviewVocabulary(userId, wordId, input, { now = new Date() } = {}) {
	// Internal callers may start a new event; the HTTP handler requires reviewId.
	const { mode, answer, rating, practice = false, reviewId = randomUUID() } = input;
	if (typeof reviewId !== "string" || !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(reviewId)) {
		throw new AppError("Invalid review identity", 400);
	}
	if (!mongoose.isObjectIdOrHexString(wordId) || !["flashcard", "quiz", "writing"].includes(mode) || typeof practice !== "boolean") {
		throw new AppError("Invalid vocabulary review", 400);
	}
	const ratings = Object.keys(ratingLevels);
	if (mode === "flashcard" ? !ratings.includes(rating) : typeof answer !== "string" || !answer.trim() || answer.length > 10000) {
		throw new AppError("A valid rating or answer is required", 400);
	}
	await Promise.all([XPEvent.init(), StudyActivity.init(), VocabularyReviewEvent.init()]);
	const eventId = createHash("sha256").update(`${userId}:${reviewId.toLowerCase()}`).digest("hex");
	const inputHash = createHash("sha256").update(JSON.stringify([String(wordId), mode, answer ?? null, rating ?? null, practice])).digest("hex");
	const dayKey = vietnamDay(now);
	for (let attempt = 0; attempt < 3; attempt += 1) {
		try {
			return await mongoose.connection.transaction(async session => {
				await fenceActiveAccountWrite(userId, session);
				const word = await Vocab.findOne({ _id: wordId, user: userId }).session(session);
				if (!word) throw new AppError("Vocabulary not found", 404);
				const receipt = await VocabularyReviewEvent.findById(eventId).session(session).lean();
				if (receipt) {
					if (receipt.inputHash !== inputHash) throw new AppError("Review identity already used", 409);
					const user = await User.findById(userId).select("totalXp").session(session).lean();
					return { updatedVocab: word, correct: receipt.correct, xp: { awarded: 0, total: user.totalXp ?? 0, reason: "review_replayed" } };
				}
				const outcome = getReviewOutcome(word, { mode, answer, rating });
				const { correct } = outcome;
				if (!practice) {
					applyVocabularyReview(word, outcome, now);
					await word.save({ session });
				}
				// The shared daily write serializes reviews of different words too.
				// A racing transaction retries before reading the daily XP sum.
				await markQualifiedStudy(userId, { session, now });
				await StudyActivity.updateOne({ user: userId, date: dayKey }, {
					$inc: { vocabularyReviewVersion: 1, ...(!practice ? { count: 1 } : {}) },
				}, { session });
				// Right Quiz and Writing answers feed the daily quests, practice runs included.
				if (correct && mode !== "flashcard") {
					await recordQuestActivity(userId, mode === "quiz" ? "questQuiz" : "questWriting", String(wordId), { session, now });
				}
				const user = await User.findById(userId).select("totalXp").session(session).lean();
				if (!user) throw new AppError("User not found", 404);
				let xp = { awarded: 0, total: user.totalXp ?? 0, reason: "incorrect" };
				if (correct) {
					const key = stableWordKey(word.english);
					const awardKey = `vocabulary:${key}:${dayKey}`;
					const existing = await XPEvent.exists({ user: userId, awardKey }).session(session);
					if (existing) xp.reason = "already_awarded";
					else {
						const [daily] = await XPEvent.aggregate([
							{ $match: { user: new mongoose.Types.ObjectId(userId), sourceType: "vocabulary_review", dayKey } },
							{ $group: { _id: null, total: { $sum: "$amount" } } },
						]).session(session);
						const amount = mode === "flashcard" ? 5 : 10;
						if ((daily?.total ?? 0) + amount > 200) xp.reason = "daily_cap";
						else {
							const awarded = await awardXp({ userId, awardKey, sourceType: "vocabulary_review", sourceId: key, amount }, { session, now });
							xp = { awarded: awarded.awarded, total: awarded.totalXp, reason: awarded.reason };
						}
					}
				}
				await VocabularyReviewEvent.create([{ _id: eventId, user: userId, word: wordId, inputHash, correct, completedAt: now }], { session });
				return { updatedVocab: word, correct, xp };
			}, { readPreference: "primary", readConcern: { level: "snapshot" }, writeConcern: { w: "majority" } });
		} catch (error) {
			const collision = (error.keyPattern?.user && (error.keyPattern?.date || error.keyPattern?.awardKey)) || error.keyPattern?._id;
			if (error.code !== 11000 || !collision || attempt === 2) throw error;
		}
	}
}

module.exports = { MASTERY_STREAK, masteredSchedule, reviewVocabulary, stableWordKey, getReviewOutcome, scheduleVocabularyReview, isVocabularyDue, applyVocabularyReview };
