const { randomUUID } = require("node:crypto");
const assert = require("node:assert/strict");
const { test, before, after, beforeEach } = require("node:test");
const mongoose = require("mongoose");
const express = require("express");
const jwt = require("jsonwebtoken");
const { MongoMemoryReplSet } = require("mongodb-memory-server");
const User = require("../models/userModel");
const Vocab = require("../models/vocabModel");
const XPEvent = require("../models/xpEventModel");
const StudyActivity = require("../models/studyActivityModel");
const VocabularyReviewEvent = require("../models/vocabularyReviewEventModel");
const { reviewVocabulary, stableWordKey, getReviewOutcome, scheduleVocabularyReview, isVocabularyDue } = require("../services/vocabularyReview");
const awardXp = require("../services/awardXp");
const NOW = new Date("2026-09-19T10:00:00Z");
let db, server, url, user, word, token;
const oldSecret = process.env.JWT_SECRET;
before(async () => {
	process.env.JWT_SECRET = "isolated-vocabulary-review-test";
	db = await MongoMemoryReplSet.create({ binary: { version: "7.0.14" }, replSet: { count: 1 } });
	await mongoose.connect(db.getUri(), { dbName: "vocabulary_review_test", monitorCommands: true });
	await Promise.all([User.init(), Vocab.init(), XPEvent.init(), StudyActivity.init(), VocabularyReviewEvent.init()]);
	const app = express();
	app.use(express.json());
	app.use("/api/v1/vocab", require("../routes/vocabRoutes"));
	app.use((error, req, res, next) => res.status(error.statusCode || 500).json({ message: error.message }));
	server = await new Promise(resolve => { const listener = app.listen(0, "127.0.0.1", () => resolve(listener)); });
	url = `http://127.0.0.1:${server.address().port}/api/v1/vocab`;
}, { timeout: 180000 });
after(async () => {
	if (server) await new Promise(resolve => server.close(resolve));
	await mongoose.disconnect();
	await db?.stop();
	if (oldSecret === undefined) delete process.env.JWT_SECRET; else process.env.JWT_SECRET = oldSecret;
});
async function makeWord(english = "hello") {
	return Vocab.create({ user: user._id, topic: new mongoose.Types.ObjectId(), english, vietnamese: "xin chao" });
}
beforeEach(async () => {
	await Promise.all([User.deleteMany({}), Vocab.deleteMany({}), XPEvent.deleteMany({}), StudyActivity.deleteMany({}), VocabularyReviewEvent.deleteMany({})]);
	user = await User.create({ name: "Learner", email: "review@example.com", googleId: "review-test" });
	word = await makeWord();
	token = jwt.sign({ id: user.id }, process.env.JWT_SECRET, { expiresIn: "1h" });
});
const review = (input, target = word, now = NOW) => reviewVocabulary(user._id, target._id, input, { now });
const writing = { mode: "writing", answer: "hello" };

test("topic-free notebook words support the existing review and XP flow", async () => {
	const response = await fetch(url, { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify({ english: "global word", vietnamese: "tu moi" }) });
	assert.equal(response.status, 201);
	const saved = (await response.json()).data.newVocab;
	assert.equal(saved.topic, undefined);
	const result = await review({ mode: "writing", answer: "global word" }, saved);
	assert.equal(result.xp.awarded, 10);
	assert.equal(result.updatedVocab.reviewCount, 1);
	assert.equal((await StudyActivity.findOne()).hasQualifiedStudy, true);
	assert.equal((await Vocab.findById(word._id)).topic.toString(), word.topic.toString());
});
const quiz = { mode: "quiz", answer: "xin chao" };
const flashcard = { mode: "flashcard", rating: "hard" };

test("all review modes use the same schedule for correct and incorrect outcomes", () => {
	const cases = [
		[{ mode: "flashcard", rating: "again" }, false, 0, 0, "2026-09-19T11:00:00.000Z"],
		[{ mode: "flashcard", rating: "hard" }, true, 1, 3, "2026-09-25T17:00:00.000Z"],
		[{ mode: "flashcard", rating: "medium" }, true, 2, 3, "2026-10-02T17:00:00.000Z"],
		[{ mode: "flashcard", rating: "easy" }, true, 3, 3, "2026-10-18T17:00:00.000Z"],
		[{ mode: "quiz", answer: "xin chao" }, true, 2, 3, "2026-10-02T17:00:00.000Z"],
		[{ mode: "quiz", answer: "wrong" }, false, 0, 0, "2026-09-19T11:00:00.000Z"],
		[{ mode: "writing", answer: "hello" }, true, 2, 3, "2026-10-02T17:00:00.000Z"],
		[{ mode: "writing", answer: "wrong" }, false, 0, 0, "2026-09-19T11:00:00.000Z"],
	];
	for (const [input, correct, level, count, nextReview] of cases) {
		const reviewWord = { english: "hello", vietnamese: "xin chao", reviewCount: 2, status: true };
		const outcome = getReviewOutcome(reviewWord, input);
		scheduleVocabularyReview(reviewWord, outcome.rating, NOW);
		assert.equal(outcome.correct, correct, JSON.stringify(input));
		assert.equal(reviewWord.learningLevel, level, JSON.stringify(input));
		assert.equal(reviewWord.reviewCount, count, JSON.stringify(input));
		assert.deepEqual(reviewWord.lastReviewedAt, NOW, JSON.stringify(input));
		assert.equal(reviewWord.nextReview.toISOString(), nextReview, JSON.stringify(input));
		assert.equal(reviewWord.status, correct, JSON.stringify(input));
	}
});

test("correct writing/quiz award five, flashcard ratings award two; scheduling stays compatible", async () => {
	const result = await review(writing);
	assert.deepEqual(result.xp, { awarded: 10, total: 10, reason: "awarded" });
	assert.equal(result.updatedVocab.learningLevel, 2);
	assert.equal(result.updatedVocab.reviewCount, 1);
	assert.equal(result.updatedVocab.nextReview.toISOString(), "2026-09-21T17:00:00.000Z"); // 00:00 on 22 Sep in Vietnam
	assert.equal((await review(quiz, await makeWord("quiz"))).xp.awarded, 10);
	for (const rating of ["hard", "medium", "easy"]) {
		assert.equal((await review({ mode: "flashcard", rating }, await makeWord(rating))).xp.awarded, 5);
	}
});
test("cross-mode and same-day duplicates share the first reward, including duplicate word records", async () => {
	assert.equal((await review(flashcard)).xp.awarded, 5);
	for (const input of [flashcard, quiz, writing]) assert.equal((await review(input)).xp.reason, "already_awarded");
	const copy = await makeWord(" HELLO ");
	assert.equal((await review(writing, copy)).xp.awarded, 0);
	assert.equal(await XPEvent.countDocuments(), 1);
	assert.equal((await User.findById(user._id)).totalXp, 5);
	assert.equal(stableWordKey("  Take   OFF "), stableWordKey("take off"));
});
test("only right Quiz and Writing answers are noted for the daily quests", async () => {
	const noted = async () => {
		const activity = await StudyActivity.findOne().select("+questQuiz +questWriting").lean();
		return [activity.questQuiz?.length ?? 0, activity.questWriting?.length ?? 0];
	};
	await review({ mode: "quiz", answer: "wrong" });
	await review(flashcard);
	assert.deepEqual(await noted(), [0, 0]);
	await review(quiz);
	await review(quiz);
	await review(writing);
	assert.deepEqual(await noted(), [1, 1]);
});

test("incorrect and Again award zero but qualify for study, without consuming the word reward", async () => {
	for (const input of [{ mode: "quiz", answer: "wrong", correct: true, amount: 999 }, { mode: "writing", answer: "wrong" }, { mode: "flashcard", rating: "again" }]) {
		const result = await review(input);
		assert.equal(result.correct, false);
		assert.equal(result.xp.awarded, 0);
		assert.equal(result.updatedVocab.reviewCount, 0);
		assert.equal(result.updatedVocab.nextReview.toISOString(), "2026-09-19T11:00:00.000Z");
	}
	assert.equal(await XPEvent.countDocuments(), 0);
	assert.equal((await StudyActivity.findOne()).hasQualifiedStudy, true);
	assert.equal((await review(writing)).xp.awarded, 10);
});

for (const [mode, correct, incorrect] of [
	["flashcard", flashcard, { mode: "flashcard", rating: "again" }],
	["quiz", quiz, { mode: "quiz", answer: "wrong" }],
	["writing", writing, { mode: "writing", answer: "wrong" }],
]) {
	test(`${mode}: new → first review → forgotten → one-hour retry → Due → correct recovery`, async () => {
		const { getWordStatus, isReviewDue, selectReviewWords } = await import("../../client/app/_lib/vocabulary.mjs");
		const createdAt = new Date(NOW.getTime() - 60000);
		await Vocab.updateOne({ _id: word.id }, { createdAt, nextReview: createdAt });
		let saved = await Vocab.findById(word.id).lean();
		assert.equal(getWordStatus(saved, NOW), "new");
		assert.equal(isReviewDue(saved, NOW), true); // never-reviewed words are always due
		assert.equal(selectReviewWords([saved], { global: true, dueOnly: true, now: NOW }).length, 1);
		assert.equal(selectReviewWords([saved], { global: true, now: NOW }).length, 1);
		await review(correct);
		saved = await Vocab.findById(word.id).lean();
		assert.equal(saved.reviewCount, 1);
		assert.deepEqual(saved.lastReviewedAt, NOW);
		assert.equal(getWordStatus(saved, NOW), "learning");
		const forgottenAt = new Date(NOW.getTime() + 30 * 60000);
		const forgotten = await review(incorrect, word, forgottenAt);
		assert.equal(forgotten.correct, false);
		assert.equal(forgotten.xp.awarded, 0);
		saved = JSON.parse(JSON.stringify(await Vocab.findById(word.id).lean()));
		assert.equal(saved.reviewCount, 0); // Reset the success streak, not the review history.
		assert.equal(saved.learningLevel, 0);
		assert.equal(saved.status, false);
		assert.equal(saved.lastReviewedAt, forgottenAt.toISOString());
		const retryAt = new Date(forgottenAt.getTime() + 60 * 60000);
		assert.equal(saved.nextReview, retryAt.toISOString());
		const justBeforeRetry = new Date(retryAt.getTime() - 1);
		assert.equal(getWordStatus(saved, justBeforeRetry), "learning");
		assert.equal(isReviewDue(saved, justBeforeRetry), false);
		assert.equal(selectReviewWords([saved], { global: true, dueOnly: true, now: justBeforeRetry }).length, 0);
		assert.equal(selectReviewWords([saved], { global: true, now: justBeforeRetry }).length, 1);
		assert.equal(getWordStatus(saved, retryAt), "review");
		assert.equal(isReviewDue(saved, retryAt), true);
		assert.equal(selectReviewWords([saved], { dueOnly: true, now: retryAt }).length, 1);
		assert.equal(selectReviewWords([saved], { global: true, dueOnly: true, now: retryAt }).length, 1);
		const recovered = await review(correct, word, retryAt);
		assert.equal(recovered.correct, true);
		assert.equal(recovered.updatedVocab.reviewCount, 1);
		assert.deepEqual(recovered.updatedVocab.lastReviewedAt, retryAt);
		assert.equal(getWordStatus(recovered.updatedVocab, retryAt), "learning");
		assert.equal(isReviewDue(recovered.updatedVocab, retryAt), false);
		// retryAt is 18:30 on 19 Sep in Vietnam; hard = 1 day, medium = 3 days, both at Vietnam midnight.
		assert.equal(recovered.updatedVocab.nextReview.toISOString(), mode === "flashcard" ? "2026-09-19T17:00:00.000Z" : "2026-09-21T17:00:00.000Z");
	});
}

test("a first-ever incorrect answer records review history and becomes Due after one hour", async () => {
	const { getWordStatus, isReviewDue } = await import("../../client/app/_lib/vocabulary.mjs");
	await review({ mode: "flashcard", rating: "again" });
	const saved = await Vocab.findById(word.id).lean();
	assert.equal(saved.reviewCount, 0);
	assert.deepEqual(saved.lastReviewedAt, NOW);
	assert.equal(getWordStatus(saved, NOW), "learning");
	assert.equal(isReviewDue(saved, new Date(NOW.getTime() + 3600000)), true);
});

test("new words explicitly record no review history and are due even when their initial schedule is customized", async () => {
	const { getWordStatus, isReviewDue } = await import("../../client/app/_lib/vocabulary.mjs");
	const fresh = await Vocab.create({
		user: user.id, english: "fresh", vietnamese: "moi",
		createdAt: new Date(NOW.getTime() - 86400000), nextReview: NOW,
	});
	const saved = await Vocab.findById(fresh.id).lean();
	assert.equal(saved.lastReviewedAt, null);
	assert.equal(getWordStatus(saved, NOW), "new");
	assert.equal(isReviewDue(saved, NOW), true);
	assert.equal(isVocabularyDue(saved, NOW), true);
});

test("legacy database records retain retry detection without mistaking untouched words for Due", async () => {
	const { getWordStatus, isReviewDue } = await import("../../client/app/_lib/vocabulary.mjs");
	const createdAt = new Date(NOW.getTime() - 3600000);
	for (const [english, nextReview, expected] of [
		["legacy forgotten", NOW, "review"],
		["legacy untouched", createdAt, "new"],
	]) {
		// Bypass new-document middleware to reproduce records written before this fix.
		const inserted = await Vocab.collection.insertOne({
			user: user._id, english, vietnamese: "tu cu", reviewCount: 0, learningLevel: 0, status: false, createdAt, nextReview,
		});
		const response = await fetch(`${url}/${inserted.insertedId}`, { headers: { Authorization: `Bearer ${token}` } });
		assert.equal(response.status, 200);
		const saved = (await response.json()).data.vocab;
		assert.equal(saved.lastReviewedAt, undefined);
		assert.equal(getWordStatus(saved, NOW), expected);
		assert.equal(isReviewDue(saved, NOW), true); // forgotten and never-reviewed legacy words are both due
	}
});
test("practice reviews preserve progress and still qualify for study and daily-limited XP", async () => {
	const before = await Vocab.findById(word._id).lean();
	assert.equal((await review({ ...writing, practice: true })).xp.awarded, 10);
	assert.equal((await review({ ...writing, practice: true })).xp.awarded, 0);
	assert.deepEqual(await Vocab.findById(word._id).lean(), before);
	assert.equal((await StudyActivity.findOne()).count, 0);
});
test("daily cap is safe under concurrent distinct-word reviews; dialogue XP is excluded", async () => {
	await awardXp({ userId: user._id, awardKey: "dialogue:test", sourceType: "dialogue_task", sourceId: "test", amount: 100 }, { now: NOW });
	for (let i = 0; i < 19; i++) await review(quiz, await makeWord(`seed-${i}`));
	const words = await Promise.all(Array.from({ length: 8 }, (_, i) => makeWord(`race-${i}`)));
	const results = await Promise.all(words.map(w => review({ ...quiz, practice: true }, w)));
	assert.equal(results.reduce((sum, result) => sum + result.xp.awarded, 0), 10);
	assert.equal(results.filter(result => result.xp.reason === "daily_cap").length, 7);
	assert.equal((await User.findById(user._id)).totalXp, 300);
	assert.equal(await XPEvent.countDocuments({ sourceType: "vocabulary_review" }), 20);
	assert.equal((await review(quiz, words[0], new Date("2026-09-19T17:00:00Z"))).xp.awarded, 10);
});
test("cap skips rewards that cannot fit and still saves progress; smaller rewards may fill remaining XP", async () => {
	for (let i = 0; i < 39; i++) await review(flashcard, await makeWord(`flash-${i}`));
	const blocked = await review(writing);
	assert.equal(blocked.xp.reason, "daily_cap");
	assert.equal(blocked.updatedVocab.reviewCount, 1);
	assert.equal((await review(flashcard)).xp.awarded, 5);
	assert.equal((await User.findById(user._id)).totalXp, 200);
});
test("concurrent cross-mode reviews award only once", async () => {
	const results = await Promise.all([flashcard, quiz, writing, writing].map(input => review(input)));
	assert.equal(results.filter(result => result.xp.awarded > 0).length, 1);
	assert.equal(await XPEvent.countDocuments(), 1);
});

test("replaying one review identity concurrently records one review and one KN award", async () => {
	const submission = { ...writing, reviewId: randomUUID() };
	const results = await Promise.all([review(submission), review(submission)]);
	assert.equal(results.filter(result => result.xp.awarded === 10).length, 1);
	assert.equal(results.filter(result => result.xp.reason === "review_replayed").length, 1);
	assert.equal(await VocabularyReviewEvent.countDocuments(), 1);
	assert.equal(await XPEvent.countDocuments(), 1);
	assert.equal((await User.findById(user._id)).totalXp, 10);
	assert.equal((await Vocab.findById(word._id)).reviewCount, 1);
	assert.equal((await StudyActivity.findOne()).count, 1);
});

function waitForUserFenceCommand() {
	return new Promise(resolve => {
		const client = mongoose.connection.getClient();
		const onCommand = event => {
			if (event.commandName !== "findAndModify" || event.command.findAndModify !== User.collection.name) return;
			client.off("commandStarted", onCommand);
			resolve();
		};
		client.on("commandStarted", onCommand);
	});
}

test("an in-flight vocabulary review commits before a racing deletion transition", async () => {
	let entered, release;
	const enteredSave = new Promise(resolve => { entered = resolve; });
	const releaseSave = new Promise(resolve => { release = resolve; });
	const originalSave = Vocab.prototype.save;
	Vocab.prototype.save = async function (...args) {
		const result = await originalSave.apply(this, args);
		if (String(this._id) === String(word._id)) {
			entered();
			await releaseSave;
		}
		return result;
	};
	const order = [];
	try {
		const reviewPromise = review(writing).then(result => { order.push("review"); return result; });
		await enteredSave;
		const deletionCommandSent = waitForUserFenceCommand();
		const deletion = mongoose.connection.transaction(async session => {
			const account = await User.findOneAndUpdate({ _id: user._id, lifecycleState: "active" }, { $set: { lifecycleState: "deleting" } }, { session, returnDocument: "after" });
			assert.ok(account);
		}).then(() => { order.push("deletion"); });
		await deletionCommandSent;
		release();
		const result = await reviewPromise;
		await deletion;
		assert.equal(result.xp.awarded, 10);
		assert.deepEqual(order, ["review", "deletion"]);
		assert.equal((await Vocab.findById(word._id)).reviewCount, 1);
		assert.equal(await VocabularyReviewEvent.countDocuments(), 1);
		assert.equal(await XPEvent.countDocuments(), 1);
	} finally {
		release();
		Vocab.prototype.save = originalSave;
	}
});

test("a vocabulary review racing behind a committed deletion is rejected without learning writes", async () => {
	let entered, release;
	const enteredDeletion = new Promise(resolve => { entered = resolve; });
	const releaseDeletion = new Promise(resolve => { release = resolve; });
	const deletion = mongoose.connection.transaction(async session => {
		const account = await User.findOneAndUpdate({ _id: user._id, lifecycleState: "active" }, { $set: { lifecycleState: "deleting" } }, { session, returnDocument: "after" });
		assert.ok(account);
		entered();
		await releaseDeletion;
	});
	await enteredDeletion;
	const reviewCommandSent = waitForUserFenceCommand();
	const rejected = assert.rejects(review({ ...writing, reviewId: randomUUID() }), error => error.statusCode === 401);
	try {
		await reviewCommandSent;
	} finally {
		release();
	}
	await deletion;
	await rejected;
	assert.equal((await Vocab.findById(word._id)).reviewCount, 0);
	assert.equal(await VocabularyReviewEvent.countDocuments(), 0);
	assert.equal(await StudyActivity.countDocuments(), 0);
	assert.equal(await XPEvent.countDocuments(), 0);
});
test("Vietnam midnight resets word eligibility and earnedAt/dayKey agree", async () => {
	const before = new Date("2026-09-19T16:59:59.999Z");
	const after = new Date("2026-09-19T17:00:00Z");
	assert.equal((await review(writing, word, before)).xp.awarded, 10);
	assert.equal((await review(quiz, word, before)).xp.awarded, 0);
	assert.equal((await review(writing, word, after)).xp.awarded, 10);
	const events = await XPEvent.find().sort("earnedAt").lean();
	assert.deepEqual(events.map(event => event.dayKey), ["2026-09-19", "2026-09-20"]);
	assert.deepEqual(events.map(event => event.earnedAt), [before, after]);
	assert.equal(await StudyActivity.countDocuments({ hasQualifiedStudy: true }), 2);
});
test("failure rolls back review, qualification, XP and account fence; the same review can retry", async t => {
	const submission = { ...writing, reviewId: randomUUID() };
	const original = User.findOneAndUpdate;
	const stub = t.mock.method(User, "findOneAndUpdate", function (filter, update, options) {
		if (update?.$inc?.totalXp) throw new Error("write failure");
		return original.call(this, filter, update, options);
	});
	try { await assert.rejects(review(submission), /write failure/); } finally { stub.mock.restore(); }
	assert.equal((await Vocab.findById(word._id)).reviewCount, 0);
	assert.equal((await Vocab.findById(word._id)).lastReviewedAt, null);
	assert.equal(await StudyActivity.countDocuments(), 0);
	assert.equal(await XPEvent.countDocuments(), 0);
	assert.equal(await VocabularyReviewEvent.countDocuments(), 0);
	assert.equal((await User.findById(user.id).select("+accountWriteFence")).accountWriteFence, 0);
	assert.equal((await review(submission)).xp.awarded, 10);
});
test("HTTP requires ownership and valid review input; generic GET/PATCH never earn XP", async () => {
	async function request(path, method, body, auth = token) {
		if (path.endsWith("/review") && body) body = { ...body, reviewId: randomUUID() };
		return fetch(url + path, { method, headers: { "Content-Type": "application/json", ...(auth ? { Authorization: `Bearer ${auth}` } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
	}
	assert.equal((await request(`/${word.id}/review`, "POST", writing, null)).status, 401);
	assert.equal((await request(`/${new mongoose.Types.ObjectId()}/review`, "POST", writing)).status, 404);
	const otherUser = await User.create({ name: "Other", email: "other-review@example.com", googleId: "other-review" });
	const otherWord = await Vocab.create({ user: otherUser._id, topic: word.topic, english: "hello", vietnamese: "xin chao" });
	assert.equal((await request(`/${otherWord.id}/review`, "POST", writing)).status, 404);
	assert.equal((await request(`/${word.id}/review`, "POST", { mode: "quiz", correct: true })).status, 400);
	assert.equal((await request(`/${word.id}/review`, "POST", { mode: "flashcard", rating: "fake" })).status, 400);
	assert.equal((await request(`/${word.id}`, "GET")).status, 200);
	assert.equal((await request(`/${word.id}`, "PATCH", { learningLevel: 3, reviewCount: 10, amount: 999 })).status, 200);
	assert.equal((await Vocab.findById(word.id)).learningLevel, 0);
	assert.equal((await Vocab.findById(word.id)).reviewCount, 0);
	assert.equal(await XPEvent.countDocuments(), 0);
	assert.equal(await StudyActivity.countDocuments(), 0);
	const response = await request(`/${word.id}/review`, "POST", { ...writing, amount: 999, earnedAt: "2020-01-01" });
	assert.equal(response.status, 200);
	assert.equal((await response.json()).data.xp.awarded, 10);
});

test("a correct answer before the due day keeps the schedule and streak; a wrong one still resets", async () => {
	const first = await review(writing);
	const scheduled = first.updatedVocab.nextReview.toISOString(); // 00:00 on 22 Sep in Vietnam
	const early = new Date("2026-09-20T03:00:00Z");
	const kept = await review({ mode: "flashcard", rating: "easy" }, word, early);
	assert.equal(kept.correct, true);
	assert.equal(kept.updatedVocab.nextReview.toISOString(), scheduled);
	assert.equal(kept.updatedVocab.reviewCount, 1);
	assert.equal(kept.updatedVocab.learningLevel, 2);
	assert.deepEqual(kept.updatedVocab.lastReviewedAt, early);
	const wrong = await review({ mode: "quiz", answer: "wrong" }, word, early);
	assert.equal(wrong.updatedVocab.reviewCount, 0);
	assert.equal(wrong.updatedVocab.learningLevel, 0);
	assert.equal(wrong.updatedVocab.nextReview.toISOString(), "2026-09-20T04:00:00.000Z");
});

test("a correct answer on the due day advances the schedule, even before the scheduled hour", async () => {
	await review(writing); // due 00:00 on 22 Sep in Vietnam
	const sameDay = new Date("2026-09-21T17:30:00Z"); // 00:30 on 22 Sep in Vietnam
	const result = await review(writing, word, sameDay);
	assert.equal(result.updatedVocab.reviewCount, 2);
	assert.equal(result.updatedVocab.nextReview.toISOString(), "2026-09-28T17:00:00.000Z"); // +7 days
});

test("due rules: new always, forgotten at the exact hour, others from Vietnam midnight", () => {
	assert.equal(isVocabularyDue({ reviewCount: 0, lastReviewedAt: null, nextReview: new Date("2099-01-01") }, NOW), true);
	const forgotten = { reviewCount: 0, learningLevel: 0, lastReviewedAt: NOW, nextReview: new Date(NOW.getTime() + 3600000) };
	assert.equal(isVocabularyDue(forgotten, new Date(NOW.getTime() + 3599999)), false);
	assert.equal(isVocabularyDue(forgotten, new Date(NOW.getTime() + 3600000)), true);
	const learning = { reviewCount: 1, learningLevel: 2, lastReviewedAt: NOW, nextReview: new Date("2026-09-20T22:00:00Z") }; // 05:00 on 21 Sep
	assert.equal(isVocabularyDue(learning, new Date("2026-09-20T16:59:59Z")), false); // 23:59 on 20 Sep
	assert.equal(isVocabularyDue(learning, new Date("2026-09-20T17:00:00Z")), true); // 00:00 on 21 Sep
});

test("three remembered reviews in a row mark a word mastered; a wrong answer demotes it", async () => {
	let at = NOW;
	for (let streak = 1; streak <= 3; streak += 1) {
		const result = await review(writing, word, at);
		assert.equal(result.updatedVocab.reviewCount, streak);
		assert.equal(result.updatedVocab.status, streak === 3, `streak ${streak}`);
		at = result.updatedVocab.nextReview;
	}
	assert.equal((await Vocab.findById(word.id)).status, true);
	const wrong = await review({ mode: "quiz", answer: "wrong" }, word, at);
	assert.equal(wrong.updatedVocab.status, false);
	assert.equal(wrong.updatedVocab.reviewCount, 0);
});

test("only medium or easy answers can promote; hard keeps the current flag", () => {
	for (const [rating, expected] of [["hard", false], ["medium", true], ["easy", true], ["again", false]]) {
		const target = { reviewCount: 2, status: false };
		scheduleVocabularyReview(target, rating, NOW);
		assert.equal(target.status, expected, rating);
	}
	const alreadyMastered = { reviewCount: 5, status: true };
	scheduleVocabularyReview(alreadyMastered, "hard", NOW);
	assert.equal(alreadyMastered.status, true);
	const tooEarly = { reviewCount: 1, status: false };
	scheduleVocabularyReview(tooEarly, "easy", NOW);
	assert.equal(tooEarly.reviewCount, 2);
	assert.equal(tooEarly.status, false);
});

test("an early correct answer keeps the schedule and still honours an existing streak", async () => {
	const nextReview = new Date("2026-10-30T17:00:00Z");
	await Vocab.updateOne({ _id: word.id }, { reviewCount: 3, learningLevel: 2, status: false, lastReviewedAt: NOW, nextReview });
	const hard = await review({ mode: "flashcard", rating: "hard" }, word, new Date("2026-09-20T03:00:00Z"));
	assert.equal(hard.updatedVocab.status, false);
	const early = await review(writing, word, new Date("2026-09-20T04:00:00Z"));
	assert.equal(early.updatedVocab.status, true);
	assert.equal(early.updatedVocab.reviewCount, 3);
	assert.equal(early.updatedVocab.nextReview.toISOString(), nextReview.toISOString());
	const wrong = await review({ mode: "quiz", answer: "wrong" }, word, new Date("2026-09-20T05:00:00Z"));
	assert.equal(wrong.updatedVocab.status, false);
});

test("manual mastered toggle moves a new word's schedule and can be switched back", async () => {
	async function patch(body, id = word.id) {
		return fetch(`${url}/${id}`, { method: "PATCH", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify(body) });
	}
	const { getWordStatus } = await import("../../client/app/_lib/vocabulary.mjs");
	const on = await patch({ status: true });
	assert.equal(on.status, 200);
	const mastered = (await on.json()).data.updatedVocab;
	assert.equal(mastered.status, true);
	assert.equal(mastered.reviewCount, 3);
	assert.ok(new Date(mastered.nextReview).getTime() > Date.now() + 29 * 24 * 3600000);
	assert.equal(getWordStatus(mastered), "mastered");
	const off = await patch({ status: false });
	const learning = (await off.json()).data.updatedVocab;
	assert.equal(learning.status, false);
	assert.equal(learning.nextReview, mastered.nextReview);
	assert.equal(getWordStatus(learning), "learning");
	assert.equal((await patch({ status: "yes" })).status, 400);
	assert.equal((await Vocab.findById(word.id)).status, false);
	// Marking an already scheduled (not due) word leaves its schedule alone.
	const again = (await (await patch({ status: true })).json()).data.updatedVocab;
	assert.equal(again.nextReview, mastered.nextReview);
});
