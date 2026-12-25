const mongoose = require("mongoose");
const XPEvent = require("../models/xpEventModel");
const Vocab = require("../models/vocabModel");
const StudyActivity = require("../models/studyActivityModel");
const { vietnamDay } = require("./studyStreak");
const { getPeriodBounds } = require("./leaderboard");
const awardXp = require("./awardXp");

const DAY_MS = 24 * 60 * 60 * 1000;
const QUEST_GOALS = { dialogue: 1, vocabulary: 10, speaking: 3 };
const QUEST_BONUS_XP = 50;

// Longest run of consecutive "YYYY-MM-DD" days, so an earned streak badge is never lost.
function longestRun(days) {
	const times = [...new Set(days)].map(day => Date.parse(`${day}T00:00:00Z`)).sort((a, b) => a - b);
	let best = 0;
	let run = 0;
	times.forEach((time, index) => {
		run = index && time - times[index - 1] === DAY_MS ? run + 1 : 1;
		best = Math.max(best, run);
	});
	return best;
}

async function todayActivity(user, now) {
	const rows = await XPEvent.aggregate([
		{ $match: { user, dayKey: vietnamDay(now) } },
		{ $group: { _id: "$sourceType", count: { $sum: 1 } } },
	]);
	const count = type => rows.find(row => row._id === type)?.count ?? 0;
	return {
		dialogue: count("dialogue_task"),
		vocabulary: count("vocabulary_review"),
		speaking: count("speaking_practice"),
		bonus: count("daily_quest") > 0,
	};
}

// Pays the bonus once per Vietnam day when all three quests are done. It runs after a
// learning action has been saved, so a failure here must never break that action.
async function claimQuestBonus(userId, { now = new Date() } = {}) {
	try {
		const today = await todayActivity(new mongoose.Types.ObjectId(String(userId)), now);
		if (today.bonus || Object.entries(QUEST_GOALS).some(([key, goal]) => today[key] < goal)) return 0;
		const day = vietnamDay(now);
		const result = await awardXp({
			userId, awardKey: `quest:${day}`, sourceType: "daily_quest", sourceId: day, amount: QUEST_BONUS_XP,
		}, { now });
		return result.awarded;
	} catch (error) {
		console.error("Daily quest bonus failed:", error.message);
		return 0;
	}
}

// Whether the learner finished any past week at the top. Ties go to the lower user id, as on the board.
async function hasToppedAWeek(user, now) {
	const { start } = getPeriodBounds("week", "current", now);
	const rows = await XPEvent.aggregate([
		{ $match: { earnedAt: { $lt: start } } },
		{ $group: {
			_id: {
				week: { $dateTrunc: { date: "$earnedAt", unit: "week", startOfWeek: "monday", timezone: "Asia/Ho_Chi_Minh" } },
				user: "$user",
			},
			xp: { $sum: "$amount" },
		} },
		{ $sort: { "_id.week": 1, xp: -1, "_id.user": 1 } },
		{ $group: { _id: "$_id.week", winner: { $first: "$_id.user" } } },
		{ $match: { winner: user } },
		{ $limit: 1 },
	]);
	return rows.length > 0;
}

// Today's quest counts and badge totals, all read from existing records. Awards nothing.
async function getLearnerGoals({ userId, now = new Date() }) {
	const user = new mongoose.Types.ObjectId(String(userId));
	const [today, spokenSentences, masteredWords, activities, toppedAWeek] = await Promise.all([
		todayActivity(user, now),
		XPEvent.countDocuments({ user, sourceType: "speaking_practice" }),
		Vocab.countDocuments({ user, status: true }),
		StudyActivity.find({ user, hasQualifiedStudy: true }).select("date -_id").lean(),
		hasToppedAWeek(user, now),
	]);
	return {
		today,
		badges: {
			longestStreak: longestRun(activities.map(activity => activity.date)),
			masteredWords,
			spokenSentences,
			toppedAWeek,
		},
	};
}

module.exports = { getLearnerGoals, claimQuestBonus, longestRun, QUEST_BONUS_XP };
