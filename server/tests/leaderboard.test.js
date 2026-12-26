const assert = require("node:assert/strict");
const { before, after, beforeEach, test } = require("node:test");
const express = require("express");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const { MongoMemoryReplSet } = require("mongodb-memory-server");
const User = require("../models/userModel");
const XPEvent = require("../models/xpEventModel");
const { getPeriodBounds, getLeaderboard } = require("../services/leaderboard");
const leaderboardRoutes = require("../routes/leaderboardRoutes");
const Vocab = require("../models/vocabModel");
const StudyActivity = require("../models/studyActivityModel");
const { claimQuestBonus, recordQuestActivity, questsForDay, getLearnerGoals } = require("../services/learnerGoals");

const NOW = new Date("2026-09-18T12:00:00Z");
const PUBLIC_KEYS = ["avatar", "completedWeekdays", "currentLevelXp", "id", "isCurrentUser", "isPro", "level", "lifetimeXp", "name", "nextLevelTotalXp", "nextLevelXp", "periodXp", "progressPercent", "rank", "streakDays", "xpToNextLevel"];
let replicaSet;
let server;
let baseUrl;
let user;
let token;
const previousSecret = process.env.JWT_SECRET;
const testSecret = "isolated-leaderboard-test-secret";

before(async () => {
	process.env.JWT_SECRET = testSecret;
	// Always isolated: never load .env or connect to the application's database.
	replicaSet = await MongoMemoryReplSet.create({ binary: { version: "7.0.14" }, replSet: { count: 1 } });
	await mongoose.connect(replicaSet.getUri(), { dbName: "leaderboard_test" });
	await Promise.all([User.init(), XPEvent.init()]);
	const app = express();
	app.use("/api/v1/leaderboard", leaderboardRoutes);
	app.use((error, req, res, next) => res.status(error.statusCode || 500).json({ message: error.message }));
	server = await new Promise(resolve => {
		const listener = app.listen(0, "127.0.0.1", () => resolve(listener));
	});
	baseUrl = `http://127.0.0.1:${server.address().port}/api/v1/leaderboard`;
}, { timeout: 180000 });

after(async () => {
	if (server) await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
	await mongoose.disconnect();
	await replicaSet?.stop();
	if (previousSecret === undefined) delete process.env.JWT_SECRET;
	else process.env.JWT_SECRET = previousSecret;
});

async function learner(name, totalXp = 1000) {
	const _id = new mongoose.Types.ObjectId();
	return User.create({ _id, name, email: `${_id}@example.com`, googleId: `private-${_id}`, totalXp, photo: `/avatars/${_id}.png` });
}

beforeEach(async () => {
	await Promise.all([XPEvent.deleteMany({}), User.deleteMany({}), StudyActivity.deleteMany({})]);
	user = await learner("Current Learner", 5000);
	token = jwt.sign({ id: user.id }, testSecret, { expiresIn: "1h" });
});

async function event(recipient, amount, earnedAt = NOW) {
	return XPEvent.create({
		user: recipient._id, awardKey: String(new mongoose.Types.ObjectId()),
		sourceType: "dialogue_task", sourceId: "test/task", amount,
		earnedAt: new Date(earnedAt), dayKey: "2000-01-01", ruleVersion: 1,
	});
}

function ranking(options = {}) {
	return getLeaderboard({ userId: user._id, now: NOW, ...options });
}

async function request(query = "", authToken = token) {
	const response = await fetch(`${baseUrl}${query}`, {
		headers: authToken ? { Authorization: `Bearer ${authToken}` } : {},
	});
	return { status: response.status, cacheControl: response.headers.get("cache-control"), body: await response.json() };
}

test("period XP determines order; lifetime totals come from User", async () => {
	const first = await learner("Top Learner", 80);
	const second = await learner("Second Learner", 9000);
	await event(first, 30);
	await event(first, 20);
	await event(second, 40);
	await event(user, 10);
	await event(second, 500, "2026-08-01T00:00:00Z");
	const result = await ranking();
	assert.deepEqual(result.leaderboard.map(row => [row.id, row.rank, row.periodXp, row.lifetimeXp]), [
		[first.id, 1, 50, 80], [second.id, 2, 40, 9000], [user.id, 3, 10, 5000],
	]);
	assert.equal(result.totalRanked, 3);
});

test("all-time rank uses saved totals even without events and excludes inactive and zero-point accounts", async () => {
	const leader = await learner("Lifetime leader", 9000);
	const recent = await learner("Recent leader", 1000);
	const zero = await learner("New learner", 0);
	const inactive = await learner("Inactive learner", 12000);
	await User.updateOne({ _id: inactive.id }, { $set: { lifecycleState: "deleting" } });
	await User.collection.updateOne({ _id: leader._id }, { $unset: { lifecycleState: "" } });
	await event(recent, 100);

	const response = await request("?period=all&limit=2");
	assert.equal(response.status, 200);
	const { leaderboard, totalRanked, currentUser, start, end } = response.body.data;
	assert.deepEqual(leaderboard.map(row => [row.id, row.rank, row.lifetimeXp, row.periodXp]), [
		[leader.id, 1, 9000, 9000], [user.id, 2, 5000, 5000],
	]);
	assert.equal(totalRanked, 3);
	assert.equal(currentUser.rank, 2);
	assert.deepEqual([start, end], [null, null]);
	assert.equal((await ranking({ period: "all", userId: zero.id })).currentUser.rank, null);
	assert.equal((await request("?period=all&timeframe=previous")).status, 400);
	assert.equal((await ranking()).leaderboard[0].id, recent.id);

	const profile = await request(`/users/${leader.id}?period=all`);
	assert.deepEqual(Object.keys(profile.body.data.profile).sort(), ["avatar", "badges", "id", "isPro", "level", "lifetimeXp", "name", "rank", "streakDays", "tree", "treesGrown"]);
	assert.equal(profile.body.data.profile.rank, 1);
	assert.equal(profile.body.data.profile.lifetimeXp, 9000);
});

test("equal XP uses stable ascending user IDs and sequential positions", async () => {
	const a = await learner("Zeta Learner");
	const b = await learner("Alpha Learner");
	for (const candidate of [b, user, a]) await event(candidate, 10);
	const result = await ranking();
	assert.deepEqual(result.leaderboard.map(row => row.id), [a.id, b.id, user.id].sort());
	assert.deepEqual(result.leaderboard.map(row => row.rank), [1, 2, 3]);
	assert.deepEqual((await ranking()).leaderboard, result.leaderboard);
});

test("streaks use only qualified days for leaderboard and unranked current user", async () => {
	const leader = await learner("Leader");
	await event(leader, 10);
	await StudyActivity.create([
		{ user: leader._id, date: "2026-09-18", hasQualifiedStudy: true },
		{ user: user._id, date: "2026-09-16", hasQualifiedStudy: true },
		{ user: user._id, date: "2026-09-17", hasQualifiedStudy: true },
		{ user: user._id, date: "2026-09-18", count: 100 },
	]);
	const result = await ranking({ limit: 1 });
	assert.equal(result.leaderboard[0].streakDays, 1);
	assert.equal(result.currentUser.rank, null);
	assert.equal(result.currentUser.streakDays, 2);
	assert.deepEqual(result.currentUser.completedWeekdays, [false, false, true, true, false, false, false]);
	assert.equal((await ranking({ timeframe: "previous" })).currentUser.streakDays, 2);
	await event(user, 1);
	assert.equal((await ranking({ limit: 1 })).currentUser.streakDays, 2);
});

test("level follows lifetime XP for ranked, outside-top and unranked users across periods", async () => {
	await User.updateOne({ _id: user._id }, { $set: { totalXp: 1422 } });
	const leader = await learner("Leader", 27500);
	await event(leader, 90);
	await event(user, 10);
	const result = await ranking({ limit: 1 });
	assert.equal(result.leaderboard[0].level, 20);
	assert.equal(result.leaderboard[0].nextLevelXp, null);
	assert.equal(result.leaderboard[0].nextLevelTotalXp, null);
	assert.equal(result.leaderboard[0].xpToNextLevel, null);
	assert.equal(result.leaderboard[0].progressPercent, 100);
	for (const options of [{ limit: 1 }, { period: "week" }, { timeframe: "previous" }]) {
		const { currentUser } = await ranking(options);
		assert.equal(currentUser.level, 5);
		assert.equal(currentUser.currentLevelXp, 22);
		assert.equal(currentUser.nextLevelXp, 600);
		assert.equal(currentUser.nextLevelTotalXp, 2000);
		assert.equal(currentUser.xpToNextLevel, 578);
		assert.equal(currentUser.progressPercent, 22 / 600 * 100);
	}
	await User.collection.updateOne({ _id: user._id }, { $unset: { totalXp: "" } });
	assert.equal((await ranking()).currentUser.level, 1);
	assert.equal((await ranking({ timeframe: "previous" })).currentUser.level, 1);
});

test("current user rank is included outside the requested top users", async () => {
	const a = await learner("First Learner");
	const b = await learner("Second Learner");
	await event(a, 30);
	await event(b, 20);
	await event(user, 10);
	const result = await ranking({ limit: 1 });
	assert.equal(result.leaderboard.length, 1);
	assert.equal(result.leaderboard[0].id, a.id);
	assert.equal(result.currentUser.id, user.id);
	assert.equal(result.currentUser.rank, 3);
	assert.equal(result.currentUser.periodXp, 10);
	assert.equal(result.currentUser.lifetimeXp, 5000);
	assert.equal(result.currentUser.isCurrentUser, true);
});

test("users without selected-period XP are unranked despite lifetime XP", async () => {
	await event(user, 50, "2026-08-01T00:00:00Z");
	const other = await learner("Active Learner");
	await event(other, 20);
	const result = await ranking();
	assert.equal(result.leaderboard.length, 1);
	assert.equal(result.currentUser.rank, null);
	assert.equal(result.currentUser.periodXp, 0);
	assert.equal(result.currentUser.lifetimeXp, 5000);
});

test("empty period returns an empty list and an unranked current user", async () => {
	const result = await ranking();
	assert.deepEqual(result.leaderboard, []);
	assert.equal(result.totalRanked, 0);
	assert.equal(result.currentUser.rank, null);
});

test("orphaned XP events do not occupy leaderboard positions", async () => {
	const removed = await learner("Removed Learner");
	await event(removed, 100);
	await User.deleteOne({ _id: removed._id });
	await event(user, 10);
	const result = await ranking();
	assert.equal(result.totalRanked, 1);
	assert.equal(result.currentUser.rank, 1);
});

test("week starts Monday midnight in Vietnam, not UTC midnight", () => {
	const bounds = getPeriodBounds("week", "current", NOW);
	assert.equal(bounds.start.toISOString(), "2026-09-13T17:00:00.000Z");
	assert.equal(bounds.end.toISOString(), "2026-09-20T17:00:00.000Z");
	const before = getPeriodBounds("week", "current", new Date("2026-09-13T16:59:59.999Z"));
	const after = getPeriodBounds("week", "current", new Date("2026-09-13T17:00:00.000Z"));
	assert.equal(before.end.toISOString(), after.start.toISOString());
});

test("week query includes its start and excludes its end using earnedAt", async () => {
	await event(user, 100, "2026-09-13T16:59:59.999Z");
	await event(user, 10, "2026-09-13T17:00:00.000Z");
	await event(user, 20, "2026-09-20T16:59:59.999Z");
	await event(user, 200, "2026-09-20T17:00:00.000Z");
	assert.equal((await ranking({ period: "week" })).currentUser.periodXp, 30);
	assert.equal((await ranking({ period: "week", timeframe: "previous" })).currentUser.periodXp, 100);
});

test("month query includes its start and excludes its end", async () => {
	await event(user, 100, "2026-08-31T16:59:59.999Z");
	await event(user, 10, "2026-08-31T17:00:00.000Z");
	await event(user, 20, "2026-09-30T16:59:59.999Z");
	await event(user, 200, "2026-09-30T17:00:00.000Z");
	const current = await ranking();
	assert.equal(current.start, "2026-08-31T17:00:00.000Z");
	assert.equal(current.end, "2026-09-30T17:00:00.000Z");
	assert.equal(current.currentUser.periodXp, 30);
	assert.equal((await ranking({ timeframe: "previous" })).currentUser.periodXp, 100);
});

test("previous periods handle year changes and leap-year February", () => {
	const previousMonth = getPeriodBounds("month", "previous", new Date("2026-12-31T17:00:00Z"));
	assert.equal(previousMonth.start.toISOString(), "2026-11-30T17:00:00.000Z");
	assert.equal(previousMonth.end.toISOString(), "2026-12-31T17:00:00.000Z");
	const leapMonth = getPeriodBounds("month", "previous", new Date("2024-02-29T17:00:00Z"));
	assert.equal(leapMonth.start.toISOString(), "2024-01-31T17:00:00.000Z");
	assert.equal(leapMonth.end.toISOString(), "2024-02-29T17:00:00.000Z");
	const previousWeek = getPeriodBounds("week", "previous", new Date("2026-01-01T00:00:00Z"));
	assert.equal(previousWeek.start.toISOString(), "2025-12-21T17:00:00.000Z");
	assert.equal(previousWeek.end.toISOString(), "2025-12-28T17:00:00.000Z");
});

test("HTTP response exposes only public fields for ranked and unranked users", async () => {
	await User.collection.updateOne({ _id: user._id }, { $set: {
		password: "private-hash", passwordResetToken: "private-reset-token", role: "admin",
	} });
	let response = await request();
	assert.equal(response.status, 200);
	assert.deepEqual(Object.keys(response.body.data.currentUser).sort(), PUBLIC_KEYS);
	await event(user, 10, new Date());
	response = await request();
	assert.equal(response.body.status, "success");
	assert.equal(response.cacheControl, "private, no-store");
	assert.equal(response.body.data.period, "month");
	assert.equal(response.body.data.timeframe, "current");
	assert.equal(response.body.data.limit, 10);
	for (const row of [...response.body.data.leaderboard, response.body.data.currentUser]) {
		assert.deepEqual(Object.keys(row).sort(), PUBLIC_KEYS);
		assert.equal(row.name, user.name);
		assert.equal(row.avatar, user.photo);
	}
	assert.doesNotMatch(JSON.stringify(response.body), /private-hash|private-reset-token|@example.com|googleId|password|email/);
});

test("public profile endpoint returns only current-month leaderboard fields", async () => {
	const other = await learner("Public Learner", 2750);
	await User.collection.updateOne({ _id: other._id }, { $set: {
		password: "private-hash", passwordResetToken: "private-reset-token", role: "admin",
	} });
	await event(other, 35, new Date());
	const headers = { Authorization: `Bearer ${token}` };
	let response = await fetch(`${baseUrl}/users/${other.id}`, { headers });
	assert.equal(response.status, 200);
	assert.equal(response.headers.get("cache-control"), "private, no-store");
	let body = await response.json();
	assert.deepEqual(Object.keys(body.data.profile).sort(), ["avatar", "id", "isPro", "level", "monthlyRank", "monthlyXp", "name", "streakDays"]);
	assert.deepEqual([body.data.profile.name, body.data.profile.monthlyRank, body.data.profile.monthlyXp], ["Public Learner", 1, 35]);
	assert.doesNotMatch(JSON.stringify(body), /private-hash|private-reset-token|@example.com|googleId|password|email/);
	response = await fetch(`${baseUrl}/users/${user.id}`, { headers });
	body = await response.json();
	assert.equal(body.data.profile.monthlyRank, null);
	assert.equal(body.data.profile.monthlyXp, 0);
	assert.equal((await fetch(`${baseUrl}/users/not-an-id`, { headers })).status, 400);
	assert.equal((await fetch(`${baseUrl}/users/${new mongoose.Types.ObjectId()}`, { headers })).status, 404);
	assert.equal((await fetch(`${baseUrl}/users/${other.id}`)).status, 401);
});

test("custom avatar takes priority over the Google photo for ranked and unranked users", async () => {
	const avatar = "https://res.cloudinary.com/studyjony/image/upload/avatar.jpg";
	await User.updateOne({ _id: user._id }, { $set: { avatar } });
	assert.equal((await ranking()).currentUser.avatar, avatar);
	await event(user, 10);
	const result = await ranking();
	assert.equal(result.currentUser.avatar, avatar);
	assert.equal(result.leaderboard[0].avatar, avatar);
});

test("HTTP filters select previous week/month and ignore caller-supplied user identity", async () => {
	const other = await learner("Other Learner");
	for (const period of ["week", "month"]) {
		const response = await request(`?period=${period}&timeframe=previous&limit=3&userId=${other.id}`);
		assert.equal(response.status, 200);
		assert.equal(response.body.data.period, period);
		assert.equal(response.body.data.timeframe, "previous");
		assert.equal(response.body.data.limit, 3);
		assert.equal(response.body.data.currentUser.id, user.id);
	}
});

test("invalid filters and limits are rejected", async () => {
	for (const query of ["period=year", "timeframe=all", "limit=0", "limit=101", "limit=1.5", "limit=bad", "limit=1&limit=2", "period=week&period=month"]) {
		assert.equal((await request(`?${query}`)).status, 400, query);
	}
});

test("leaderboard requires authentication", async () => {
	assert.equal((await request("", null)).status, 401);
});

test("public preview needs no login and exposes only the masked all-time top three", async () => {
	await learner("Nguyễn Văn An", 9000);
	await learner("Single", 7000);
	await learner("Tran Thi Binh", 6000);
	await learner("Fourth Place", 100);
	await learner("No Points", 0);
	const response = await request("/preview", null);
	assert.equal(response.status, 200);
	assert.equal(response.cacheControl, "public, max-age=300");
	const rows = response.body.data.leaderboard;
	assert.deepEqual(rows.map(row => [row.rank, row.name, row.periodXp]), [[1, "An N.", 9000], [2, "Single", 7000], [3, "Binh T.", 6000]]);
	for (const row of rows) assert.deepEqual(Object.keys(row).sort(), ["avatar", "level", "name", "periodXp", "photo", "rank", "streakDays"]);
	assert.doesNotMatch(JSON.stringify(response.body), /example\.com|private-|Nguyễn|Current Learner/);
});

test("goals count only the signed-in learner's Vietnam day and badge totals", async () => {
	const other = await learner("Someone Else");
	const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date());
	await XPEvent.create([user, user, other].map(owner => ({
		user: owner._id, awardKey: String(new mongoose.Types.ObjectId()), sourceType: "speaking_practice",
		sourceId: "test/line", amount: 10, earnedAt: new Date(), dayKey: today, ruleVersion: 1,
	})));
	await event(user, 20, new Date("2026-01-05T12:00:00Z"));
	await StudyActivity.create(["2026-01-01", "2026-01-02", "2026-01-03", "2026-01-05"]
		.map(date => ({ user: user._id, date, hasQualifiedStudy: true })));

	assert.equal((await fetch(`${baseUrl}/goals`)).status, 401);
	const response = await fetch(`${baseUrl}/goals`, { headers: { Authorization: `Bearer ${token}` } });
	assert.equal(response.status, 200);
	assert.deepEqual((await response.json()).data, {
		today: {
			dialogue: 0, vocabulary: 0, speaking: 2, bonus: false,
			quests: questsForDay(today).map(({ id, source, goal }) => ({ id, goal, value: source === "speaking" ? 2 : 0 })),
		},
		badges: { longestStreak: 3, masteredWords: 0, spokenSentences: 2, toppedAWeek: true },
		tree: { water: 0, growth: 0, stage: 0, stageStart: 0, nextAt: 3, goal: 50, kind: "peach", finished: 0 },
	});
});

test("the quest bonus is paid once, only when all of the day's quests are done", async () => {
	const add = (sourceType, count) => XPEvent.create(Array.from({ length: count }, () => ({
		user: user._id, awardKey: String(new mongoose.Types.ObjectId()), sourceType,
		sourceId: "test/quest", amount: 10, earnedAt: NOW, dayKey: "2026-09-18", ruleVersion: 1,
	})));
	// 18 September 2026 asks for 1 fill-in task, 3 written words and 3 spoken sentences.
	assert.deepEqual(questsForDay("2026-09-18").map(quest => quest.id), ["build1", "write3", "speak3"]);
	await recordQuestActivity(user._id, "questBuilds", "lesson/dialogue/task", { now: NOW });
	for (const word of ["a", "b", "c"]) await recordQuestActivity(user._id, "questWriting", word, { now: NOW });
	await add("speaking_practice", 2);
	assert.equal(await claimQuestBonus(user._id, { now: NOW }), 0);
	await add("speaking_practice", 1);
	assert.equal(await claimQuestBonus(user._id, { now: NOW }), 50);
	assert.equal(await claimQuestBonus(user._id, { now: NOW }), 0);
	assert.equal((await User.findById(user._id).lean()).totalXp, 5050);
});

test("quests rotate daily and no group repeats the day before", () => {
	const days = Array.from({ length: 30 }, (_, i) => questsForDay(new Date(Date.UTC(2026, 11, 20 + i)).toISOString().slice(0, 10)));
	for (let i = 1; i < days.length; i += 1) days[i].forEach((quest, group) => assert.notEqual(quest.id, days[i - 1][group].id));
	assert.equal(new Set(days.flat().map(quest => quest.id)).size, 9);
});

test("replayed exercises and sentences count for quests, once each", async () => {
	for (const item of ["a", "a", "b"]) await recordQuestActivity(user._id, "questSentences", item, { now: NOW });
	await recordQuestActivity(user._id, "questDialogues", "lesson/dialogue/task", { now: NOW });
	const { today } = await getLearnerGoals({ userId: user._id, now: NOW });
	assert.equal(today.speaking, 2);
	assert.equal(today.dialogue, 1);
});

test("rankings show active Pro only, without its end date", async () => {
	const active = await learner("Active Pro");
	const expired = await learner("Expired Pro");
	await User.updateOne({ _id: active._id }, { proUntil: new Date(NOW.getTime() + 1000) });
	await User.updateOne({ _id: expired._id }, { proUntil: new Date(NOW.getTime() - 1000) });
	await event(active, 30);
	await event(expired, 20);
	for (const period of ["month", "all"]) {
		for (const [account, isPro] of [[active, true], [expired, false], [user, false]]) {
			const result = await getLeaderboard({ userId: account._id, period, now: NOW });
			assert.equal(result.currentUser.isPro, isPro);
			assert.equal(JSON.stringify(result).includes("proUntil"), false);
		}
	}
});

test("new words count for the quest on the Vietnam day they were added", async () => {
	const add = (english, createdAt) => Vocab.create({ user: user._id, english, vietnamese: "nghĩa", createdAt });
	await add("yesterday", new Date("2026-12-27T16:59:00Z"));
	await add("today", new Date("2026-12-27T17:00:00Z"));
	const { today } = await getLearnerGoals({ userId: user._id, now: new Date("2026-12-28T03:00:00Z") });
	assert.deepEqual(today.quests[1], { id: "newWords3", goal: 3, value: 1 });
});

test("the weekly-winner badge looks at finished weeks only", async () => {
	const other = await learner("Rival");
	await event(user, 50);
	await event(other, 20);
	assert.equal((await getLearnerGoals({ userId: user._id, now: NOW })).badges.toppedAWeek, false);
	const nextWeek = new Date("2026-09-25T12:00:00Z");
	assert.equal((await getLearnerGoals({ userId: user._id, now: nextWeek })).badges.toppedAWeek, true);
	assert.equal((await getLearnerGoals({ userId: other._id, now: nextWeek })).badges.toppedAWeek, false);
});
