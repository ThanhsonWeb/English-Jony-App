const mongoose = require("mongoose");
const XPEvent = require("../models/xpEventModel");
const Vocab = require("../models/vocabModel");
const StudyActivity = require("../models/studyActivityModel");
const { vietnamDay } = require("./studyStreak");
const { getPeriodBounds } = require("./leaderboard");
const awardXp = require("./awardXp");
const { getTree, grantQuestWater } = require("./studyTree");

const DAY_MS = 24 * 60 * 60 * 1000;
// One quest per group each day. `source` names the count in todayActivity that it follows.
const QUEST_GROUPS = [
	[
		{ id: "dialogue1", source: "dialogue", goal: 1 },
		{ id: "dialogue3", source: "dialogue", goal: 3 },
		{ id: "build1", source: "build", goal: 1 },
	],
	[
		{ id: "review10", source: "vocabulary", goal: 10 },
		{ id: "quiz5", source: "quiz", goal: 5 },
		{ id: "write3", source: "writing", goal: 3 },
		{ id: "newWords3", source: "newWords", goal: 3 },
	],
	[
		{ id: "speak3", source: "speaking", goal: 3 },
		{ id: "speak5", source: "speaking", goal: 5 },
	],
];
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

// The same three quests for everyone on a Vietnam day. Each group takes turns, so a
// group never repeats the day before.
function questsForDay(day) {
	const number = Math.round(Date.parse(`${day}T00:00:00Z`) / DAY_MS);
	return QUEST_GROUPS.map(group => group[number % group.length]);
}

// A replayed exercise or sentence earns no XP, so it is noted here for the daily quests.
async function recordQuestActivity(userId, field, item, { session, now = new Date() } = {}) {
	await StudyActivity.updateOne({ user: userId, date: vietnamDay(now) }, {
		$addToSet: { [field]: item },
		$setOnInsert: { count: 0 },
	}, { upsert: true, session });
}

async function todayActivity(user, now) {
	const day = vietnamDay(now);
	const [rows, activity, newWords] = await Promise.all([
		XPEvent.aggregate([
			{ $match: { user, dayKey: day } },
			{ $group: { _id: "$sourceType", count: { $sum: 1 } } },
		]),
		StudyActivity.findOne({ user, date: day })
			.select("+questDialogues +questSentences +questBuilds +questQuiz +questWriting").lean(),
		Vocab.countDocuments({ user, createdAt: { $gte: new Date(`${day}T00:00:00+07:00`), $lte: now } }),
	]);
	const count = type => rows.find(row => row._id === type)?.count ?? 0;
	return {
		// XP events cover work saved before replays were recorded.
		dialogue: Math.max(count("dialogue_task"), activity?.questDialogues?.length ?? 0),
		vocabulary: count("vocabulary_review"),
		speaking: Math.max(count("speaking_practice"), activity?.questSentences?.length ?? 0),
		build: activity?.questBuilds?.length ?? 0,
		quiz: activity?.questQuiz?.length ?? 0,
		writing: activity?.questWriting?.length ?? 0,
		newWords,
		bonus: count("daily_quest") > 0,
	};
}

const finishedQuests = (quests, today) => quests.filter(({ source, goal }) => today[source] >= goal).map(({ id }) => id);
// Finishing the whole set gives one extra drop.
const waterIds = (quests, questIds) => (questIds.length === quests.length ? [...questIds, "all"] : questIds);

// Gives the tree its water, then pays the bonus once per Vietnam day when all three quests are done. It runs after a
// learning action has been saved, so a failure here must never break that action.
async function claimQuestBonus(userId, { now = new Date() } = {}) {
	try {
		const today = await todayActivity(new mongoose.Types.ObjectId(String(userId)), now);
		const day = vietnamDay(now);
		const quests = questsForDay(day);
		const questIds = finishedQuests(quests, today);
		await grantQuestWater(userId, { day, questIds: waterIds(quests, questIds) });
		if (today.bonus || questIds.length < quests.length) return 0;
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

async function getBadges(user, now = new Date()) {
	const [spokenSentences, masteredWords, activities, toppedAWeek] = await Promise.all([
		XPEvent.countDocuments({ user, sourceType: "speaking_practice" }),
		Vocab.countDocuments({ user, status: true }),
		StudyActivity.find({ user, hasQualifiedStudy: true }).select("date -_id").lean(),
		hasToppedAWeek(user, now),
	]);
	return { longestStreak: longestRun(activities.map(activity => activity.date)), masteredWords, spokenSentences, toppedAWeek };
}

// Today's quest counts, badge totals and the tree. Awards no XP; it only adds water that a
// finished quest should already have given.
async function getLearnerGoals({ userId, now = new Date() }) {
	const user = new mongoose.Types.ObjectId(String(userId));
	const [today, badges] = await Promise.all([todayActivity(user, now), getBadges(user, now)]);
	const { dialogue, vocabulary, speaking, bonus } = today;
	const day = vietnamDay(now);
	const quests = questsForDay(day);
	await grantQuestWater(user, { day, questIds: waterIds(quests, finishedQuests(quests, today)) });
	return {
		// The three plain counts stay for pages that loaded before the quests started rotating.
		today: {
			dialogue, vocabulary, speaking, bonus,
			quests: quests.map(({ id, source, goal }) => ({ id, goal, value: today[source] })),
		},
		badges,
		tree: await getTree(user),
	};
}

module.exports = { getBadges, getLearnerGoals, claimQuestBonus, recordQuestActivity, questsForDay, longestRun, QUEST_BONUS_XP };
