const assert = require("node:assert/strict");
const { before, after, beforeEach, test } = require("node:test");
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const { MongoMemoryReplSet } = require("mongodb-memory-server");
const User = require("../models/userModel");
const StudyTree = require("../models/studyTreeModel");
const StudyActivity = require("../models/studyActivityModel");
const { initiateAccountDeletion } = require("../services/accountDeletion");
const { deleteStudyTree } = require("../services/deleteStudyTree");
const { claimQuestBonus, recordQuestActivity, getLearnerGoals } = require("../services/learnerGoals");
const { describeTree, grantQuestWater, getGarden, getTree, plantTree, waterTree } = require("../services/studyTree");

// 18 September 2026 asks for 1 fill-in task, 3 written words and 3 spoken sentences.
const NOW = new Date("2026-09-18T05:00:00Z");
const DAY = "2026-09-18";
let db, server, user, other;
const env = { JWT_SECRET: process.env.JWT_SECRET, FRONTEND_URL: process.env.FRONTEND_URL };
before(async () => {
	Object.assign(process.env, { JWT_SECRET: "tree-test-signing-key", FRONTEND_URL: "http://localhost:3000" });
	db = await MongoMemoryReplSet.create({ binary: { version: "7.0.14" }, replSet: { count: 1, storageEngine: "wiredTiger" } });
	await mongoose.connect(db.getUri(), { dbName: "study_tree" });
	await Promise.all([User, StudyTree, StudyActivity].map(Model => Model.init()));
	server = await new Promise(resolve => { const listener = require("../app").listen(0, "127.0.0.1", () => resolve(listener)); });
}, { timeout: 180000 });
after(async () => {
	if (server) await new Promise(resolve => server.close(resolve));
	await mongoose.disconnect(); await db?.stop();
	for (const [key, value] of Object.entries(env)) { if (value === undefined) delete process.env[key]; else process.env[key] = value; }
});
beforeEach(async () => {
	await Promise.all([User, StudyTree, StudyActivity].map(Model => Model.deleteMany({})));
	[user, other] = await User.create(["tree-a", "tree-b"].map(name => ({ name, email: `${name}@example.test`, googleId: name })));
});

test("stages start at their thresholds and the last one has no next", () => {
	assert.deepEqual([0, 2, 3, 9, 10, 24, 25, 49, 50, 500].map(growth => describeTree({ growth }).stage), [0, 0, 1, 1, 2, 2, 3, 3, 4, 4]);
	assert.deepEqual(describeTree(null), { water: 0, growth: 0, stage: 0, stageStart: 0, nextAt: 3, goal: 50, kind: "peach", finished: 0 });
	assert.equal(describeTree({ growth: 50 }).nextAt, null);
});

test("a finished quest gives one drop, once, and unfinished ones give none", async () => {
	await claimQuestBonus(user._id, { now: NOW });
	assert.equal((await getTree(user._id)).water, 0);
	await recordQuestActivity(user._id, "questBuilds", "lesson/dialogue/1", { now: NOW });
	await Promise.all([1, 2, 3].map(() => claimQuestBonus(user._id, { now: NOW })));
	assert.equal((await getTree(user._id)).water, 1);
	// Reading the goals adds a drop that an interrupted request missed, and only once.
	for (const word of ["a", "b", "c"]) await recordQuestActivity(user._id, "questWriting", word, { now: NOW });
	assert.equal((await getLearnerGoals({ userId: user._id, now: NOW })).tree.water, 2);
	assert.equal((await getLearnerGoals({ userId: user._id, now: NOW })).tree.water, 2);
	// The last quest gives its own drop and one more for the whole set, once.
	for (const sentence of ["a", "b", "c"]) await recordQuestActivity(user._id, "questSentences", sentence, { now: NOW });
	await Promise.all([1, 2, 3].map(() => claimQuestBonus(user._id, { now: NOW })));
	assert.equal((await getLearnerGoals({ userId: user._id, now: NOW })).tree.water, 4);
	assert.equal((await getTree(other._id)).water, 0);
});

test("water is kept for the next day and a late request cannot reopen a closed day", async () => {
	await grantQuestWater(user._id, { day: DAY, questIds: ["build1"] });
	await grantQuestWater(user._id, { day: "2026-09-19", questIds: ["build1"] });
	assert.equal((await getTree(user._id)).water, 2);
	await grantQuestWater(user._id, { day: DAY, questIds: ["write3"] });
	assert.equal((await getTree(user._id)).water, 2);
});

test("watering uses only the signed-in learner's drops, even with fast clicks, and gives no XP", async () => {
	await grantQuestWater(user._id, { day: DAY, questIds: ["a", "b", "c"] });
	const water = async who => {
		const response = await fetch(`http://127.0.0.1:${server.address().port}/api/v1/leaderboard/tree/water`, {
			method: "POST", headers: { Authorization: `Bearer ${jwt.sign({ id: who.id }, process.env.JWT_SECRET, { expiresIn: "1h" })}` },
		});
		return { status: response.status, body: await response.json() };
	};
	assert.equal((await water(other)).status, 409);
	const results = await Promise.all([1, 2, 3, 4, 5].map(() => water(user)));
	assert.deepEqual(results.map(result => result.status).sort(), [200, 200, 200, 409, 409]);
	assert.deepEqual(await getTree(user._id), { water: 0, growth: 3, stage: 1, stageStart: 3, nextAt: 10, goal: 50, kind: "peach", finished: 0 });
	assert.equal((await User.findById(user._id).lean()).totalXp ?? 0, 0);
});

test("a full-grown tree moves to the garden once, keeps spare water and starts the chosen seed", async () => {
	await grantQuestWater(user._id, { day: DAY, questIds: ["a", "b", "c"] });
	await assert.rejects(plantTree(user._id, "orange"), error => error.statusCode === 409);
	await StudyTree.updateOne({ user: user._id }, { $set: { growth: 49 } });
	assert.equal((await waterTree(user._id)).nextAt, null);
	// No drop is wasted on a full-grown tree.
	await assert.rejects(waterTree(user._id), error => error.statusCode === 409);
	const plant = async kind => (await fetch(`http://127.0.0.1:${server.address().port}/api/v1/leaderboard/tree/plant`, {
		method: "POST", body: JSON.stringify({ kind }),
		headers: { "Content-Type": "application/json", Authorization: `Bearer ${jwt.sign({ id: user.id }, process.env.JWT_SECRET, { expiresIn: "1h" })}` },
	})).status;
	for (const kind of ["rose", undefined, { $ne: 1 }, ["orange"]]) assert.equal(await plant(kind), 400);
	assert.deepEqual((await Promise.all(["orange", "orange", "orange"].map(plant))).sort(), [200, 409, 409]);
	const { tree, garden } = await getGarden(user._id);
	assert.deepEqual(tree, { water: 2, growth: 0, stage: 0, stageStart: 0, nextAt: 3, goal: 50, kind: "orange", finished: 1 });
	assert.deepEqual(garden.map(item => item.kind), ["peach"]);
	await StudyTree.updateOne({ user: user._id }, { $set: { growth: 50 } });
	await plantTree(user._id, "cactus");
	assert.deepEqual((await getGarden(user._id)).garden.map(item => item.kind), ["orange", "peach"]);
	assert.deepEqual((await getGarden(other._id)).garden, []);
});

test("a tree saved before kinds existed counts as a peach", async () => {
	await StudyTree.collection.insertOne({ user: user._id, water: 1, growth: 50, day: DAY, paidQuests: [] });
	assert.equal((await getTree(user._id)).kind, "peach");
	await plantTree(user._id, "sunflower");
	assert.deepEqual((await getGarden(user._id)).garden.map(item => item.kind), ["peach"]);
});

test("deleting an account removes its tree only, and a deleting account gets no water", async () => {
	for (const owner of [user, other]) await grantQuestWater(owner._id, { day: DAY, questIds: ["a"] });
	await assert.rejects(deleteStudyTree(user.id), error => error.statusCode === 409);
	await initiateAccountDeletion(user.id);
	assert.deepEqual(await deleteStudyTree(user.id), { deletedCount: 1, hasMore: false });
	await grantQuestWater(user._id, { day: DAY, questIds: ["a"] });
	await assert.rejects(waterTree(user._id), error => error.statusCode === 401);
	assert.deepEqual([await StudyTree.countDocuments({ user: user._id }), await StudyTree.countDocuments({ user: other._id })], [0, 1]);
});

test("another learner sees badges and the plant, never the water", async () => {
	await grantQuestWater(other._id, { day: DAY, questIds: ["a", "b"] });
	await StudyTree.updateOne({ user: other._id }, { $set: { growth: 12, kind: "cactus", garden: [{ kind: "peach", finishedAt: NOW }] } });
	const profile = async query => (await (await fetch(`http://127.0.0.1:${server.address().port}/api/v1/leaderboard/users/${other.id}${query}`, {
		headers: { Authorization: `Bearer ${jwt.sign({ id: user.id }, process.env.JWT_SECRET, { expiresIn: "1h" })}` },
	})).json()).data.profile;
	const full = await profile("?period=all");
	assert.deepEqual(full.tree, { kind: "cactus", stage: 2, growth: 12, stageStart: 10, nextAt: 25 });
	assert.equal(full.treesGrown, 1);
	assert.deepEqual(full.badges, { longestStreak: 0, masteredWords: 0, spokenSentences: 0, toppedAWeek: false });
	assert.doesNotMatch(JSON.stringify(full), /water|finishedAt|email|garden/);
	assert.equal((await profile("")).tree, undefined);
	assert.equal((await getTree(other._id)).water, 2);
});
