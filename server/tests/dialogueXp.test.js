const { completionFor } = require("./helpers/learningAttempt");
const assert = require("node:assert/strict");
const { before, after, beforeEach, test } = require("node:test");
const express = require("express");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const { MongoMemoryReplSet } = require("mongodb-memory-server");
const User = require("../models/userModel");
const DialogueProgress = require("../models/dialogueProgressModel");
const XPEvent = require("../models/xpEventModel");
const DialogueAttempt = require("../models/dialogueAttemptModel");
const awardXp = require("../services/awardXp");
const dialogueRoutes = require("../routes/dialogueProgressRoutes");
const StudyActivity = require("../models/studyActivityModel");
const { markQualifiedStudy, vietnamDay } = require("../services/studyStreak");

let replicaSet;
let server;
let baseUrl;
let user;
let token;
const previousSecret = process.env.JWT_SECRET;
const testSecret = "isolated-dialogue-xp-test-secret";

before(async () => {
	process.env.JWT_SECRET = testSecret;
	// No .env, application database, or external services are used.
	replicaSet = await MongoMemoryReplSet.create({
		binary: { version: "7.0.14" }, replSet: { count: 1, storageEngine: "wiredTiger" },
	});
	await mongoose.connect(replicaSet.getUri(), { dbName: "dialogue_xp_test", monitorCommands: true });
	await Promise.all([User.init(), DialogueProgress.init(), XPEvent.init()]);
	const app = express();
	app.use(express.json());
	app.use("/api/v1/dialogue-progress", dialogueRoutes);
	app.use("/api/v1/study-activities", require("../routes/studyActivityRoutes"));
	app.use((error, req, res, next) => {
		res.status(error.statusCode || 500).json({ code: error.code, message: error.message });
	});
	server = await new Promise(resolve => {
		const listener = app.listen(0, "127.0.0.1", () => resolve(listener));
	});
	baseUrl = `http://127.0.0.1:${server.address().port}/api/v1/dialogue-progress`;
}, { timeout: 180000 });

after(async () => {
	if (server) await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
	await mongoose.disconnect();
	await replicaSet?.stop();
	if (previousSecret === undefined) delete process.env.JWT_SECRET;
	else process.env.JWT_SECRET = previousSecret;
});

beforeEach(async () => {
	await Promise.all([DialogueProgress.deleteMany({}), XPEvent.deleteMany({}), User.deleteMany({}), StudyActivity.deleteMany({})]);
	user = await User.create({ name: "Test Learner", email: "dialogue@example.com", googleId: "dialogue-test" });
	token = jwt.sign({ id: user.id }, testSecret, { expiresIn: "1h" });
});

async function complete(taskId = "1", { lessonId = "asking-for-directions", dialogueId = "finding-a-cafe", authToken = token, body = {} } = {}) {
	if (authToken && require("../utils/dialogueCatalogue").isKnownDialogueTask(lessonId, dialogueId, taskId)) {
		body = { ...await completionFor(jwt.decode(authToken).id, [lessonId, dialogueId, taskId]), ...body };
	}
	return sendProof([lessonId, dialogueId, taskId], body, authToken);
}

async function sendProof([lessonId, dialogueId, taskId], body, authToken = token) {
	const response = await fetch(`${baseUrl}/${encodeURIComponent(lessonId)}/${encodeURIComponent(dialogueId)}/tasks/${encodeURIComponent(taskId)}`, {
		method: "PATCH",
		headers: { "Content-Type": "application/json", ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}) },
		body: JSON.stringify(body),
	});
	return { status: response.status, body: await response.json() };
}

function waitForUserFenceWrite() {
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

function success(response) {
	assert.equal(response.status, 200, JSON.stringify(response.body));
	assert.equal(response.body.status, "success");
	return response.body.data;
}

async function assertState(taskIds, totalXp, eventCount) {
	const progress = await DialogueProgress.findOne({ user: user._id }).lean();
	assert.deepEqual([...progress.completedTaskIds].sort(), [...taskIds].sort());
	assert.equal((await User.findById(user._id)).totalXp, totalXp);
	assert.equal(await XPEvent.countDocuments({ user: user._id }), eventCount);
}

test("first completion preserves the progress response and awards exactly 20 XP", async () => {
	const data = success(await complete());
	assert.deepEqual(data.progress.completedTaskIds, ["1"]);
	assert.deepEqual(data.xp, { awarded: 20, total: 20, reason: "awarded" });
	const event = await XPEvent.findOne().lean();
	assert.equal(event.awardKey, "dialogue:asking-for-directions:finding-a-cafe:1");
	assert.equal(event.sourceType, "dialogue_task");
	assert.equal(event.sourceId, "asking-for-directions/finding-a-cafe/1");
	const activity = await StudyActivity.findOne().lean();
	assert.deepEqual(event.earnedAt, activity.firstStudyAt);
	assert.equal(event.dayKey, activity.date);
	await assertState(["1"], 20, 1);
});

test("duplicate submission returns zero without duplicating the task ID", async () => {
	success(await complete());
	const retry = success(await complete());
	assert.deepEqual(retry.xp, { awarded: 0, total: 20, reason: "already_completed" });
	await assertState(["1"], 20, 1);
});

test("a lost success response can be retried through the shared client controller without duplicate progress or XP", async () => {
	const { createDialogueProgressSaveController } = await import("../../client/app/_lib/dialogueProgressSave.mjs");
	let requests = 0, savedEvents = 0;
	const controller = createDialogueProgressSaveController(async () => {
		const data = success(await complete());
		if (++requests === 1) throw new Error("Response lost after commit");
		assert.equal(data.xp.awarded, 0);
		return data.progress;
	}, { onSaved: () => savedEvents += 1 });
	assert.equal(await controller.save(), false);
	assert.equal(controller.getSnapshot().status, "error");
	await assertState(["1"], 20, 1);
	const results = await Promise.all(Array.from({ length: 12 }, () => controller.save()));
	assert.ok(results.every(Boolean));
	assert.equal(requests, 2);
	assert.equal(savedEvents, 1);
	await assertState(["1"], 20, 1);
});

test("Story task completion shares the same retry-safe progress and XP contract", async () => {
	const ids = require("../data/dialogueTaskCatalogue.json").find(([lessonId]) => lessonId === "ten-minutes-a-day");
	assert.ok(ids);
	const [lessonId, dialogueId, taskId] = ids;
	assert.equal(success(await complete(taskId, { lessonId, dialogueId })).xp.awarded, 20);
	assert.equal(success(await complete(taskId, { lessonId, dialogueId })).xp.awarded, 0);
	await assertState([taskId], 20, 1);
});

test("replaying an earlier task after completing another task gives zero XP", async () => {
	success(await complete("1"));
	success(await complete("2"));
	assert.deepEqual(success(await complete("1")).xp, { awarded: 0, total: 40, reason: "already_completed" });
	await assertState(["1", "2"], 40, 2);
	// Yesterday the replay would be the only work: it still counts for today's quest.
	await XPEvent.deleteMany({});
	success(await complete("2"));
	const activity = await StudyActivity.findOne().select("+questDialogues +questBuilds").lean();
	assert.equal(activity.questDialogues.length, 2);
	// Task 1 is fill-in-the-blank and task 2 is multiple choice.
	assert.equal(activity.questBuilds.length, 1);
});

test("legacy completion without an XP event does not receive a replay reward", async () => {
	await DialogueProgress.create({ user: user._id, lessonId: "asking-for-directions", dialogueId: "finding-a-cafe", completedTaskIds: ["1"] });
	assert.deepEqual(success(await complete()).xp, { awarded: 0, total: 0, reason: "already_completed" });
	await assertState(["1"], 0, 0);
	success(await complete("2"));
	await assertState(["1", "2"], 20, 1);
});

test("concurrent duplicate HTTP requests create one progress record and one award", async () => {
	const results = (await Promise.all(Array.from({ length: 12 }, () => complete()))).map(success);
	assert.equal(results.reduce((sum, result) => sum + result.xp.awarded, 0), 20);
	assert.equal(results.filter(result => result.xp.reason === "awarded").length, 1);
	assert.equal(results.filter(result => result.xp.reason === "already_completed").length, 11);
	assert.equal(await DialogueProgress.countDocuments(), 1);
	assert.equal(await StudyActivity.countDocuments({ hasQualifiedStudy: true }), 1);
	assert.equal((await StudyActivity.findOne()).count, 0);
	await assertState(["1"], 20, 1);
});

test("concurrent different tasks retain every completed ID and reward", async () => {
	const tasks = ["1", "2", "3", "4"];
	(await Promise.all(tasks.map(task => complete(task)))).forEach(success);
	await assertState(tasks, 80, 4);
});

test("a completion already holding the account fence commits before deletion", async () => {
	const ids = ["asking-for-directions", "finding-a-cafe", "1"];
	const proof = await completionFor(user.id, ids);
	let entered, release;
	const enteredActivityWrite = new Promise(resolve => { entered = resolve; });
	const releaseActivityWrite = new Promise(resolve => { release = resolve; });
	const original = StudyActivity.updateOne;
	StudyActivity.updateOne = async function (...args) {
		const result = await original.apply(this, args);
		entered();
		await releaseActivityWrite;
		return result;
	};
	const order = [];
	try {
		const completion = sendProof(ids, proof).then(result => { order.push("completion"); return result; });
		await enteredActivityWrite;
		const deletionCommandSent = waitForUserFenceWrite();
		const deletion = mongoose.connection.transaction(async session => {
			const account = await User.findOneAndUpdate({ _id: user._id, lifecycleState: "active" }, { $set: { lifecycleState: "deleting" } }, { session, returnDocument: "after" });
			assert.ok(account);
		}).then(() => { order.push("deletion"); });
		await deletionCommandSent;
		release();
		const response = await completion;
		await deletion;
		assert.equal(response.status, 200);
		assert.deepEqual(response.body.data.xp, { awarded: 20, total: 20, reason: "awarded" });
		assert.deepEqual(order, ["completion", "deletion"]);
		assert.equal(await DialogueProgress.countDocuments({ user: user._id }), 1);
		assert.equal(await XPEvent.countDocuments({ user: user._id }), 1);
	} finally {
		release();
		StudyActivity.updateOne = original;
	}
});

test("a completion racing behind a committed deletion cannot consume its attempt or award XP", async () => {
	const ids = ["asking-for-directions", "finding-a-cafe", "1"];
	const proof = await completionFor(user.id, ids);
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
	const completionCommandSent = waitForUserFenceWrite();
	const completion = sendProof(ids, proof);
	try {
		await completionCommandSent;
	} finally {
		release();
	}
	await deletion;
	const response = await completion;
	assert.equal(response.status, 401);
	assert.equal(await DialogueProgress.countDocuments({ user: user._id }), 0);
	assert.equal(await XPEvent.countDocuments({ user: user._id }), 0);
	assert.equal(await StudyActivity.countDocuments({ user: user._id }), 0);
	assert.equal((await DialogueAttempt.findById(proof.attemptId)).consumedAt, undefined);
});

test("existing XP event prevents another award if progress needs restoring", async () => {
	await awardXp({ userId: user._id, awardKey: "dialogue:asking-for-directions:finding-a-cafe:1", sourceType: "dialogue_task", sourceId: "asking-for-directions/finding-a-cafe/1", amount: 10 });
	assert.deepEqual(success(await complete()).xp, { awarded: 0, total: 10, reason: "already_awarded" });
	await assertState(["1"], 10, 1);
});

test("failed XP write rolls back progress and the event; retry can still earn XP", async (t) => {
	const ids = ["asking-for-directions", "finding-a-cafe", "1"];
	const proof = await completionFor(user.id, ids);
	const fenceBefore = (await User.findById(user.id).select("+accountWriteFence")).accountWriteFence;
	const original = User.findOneAndUpdate;
	const stub = t.mock.method(User, "findOneAndUpdate", function (filter, update, options) {
		if (update?.$inc?.totalXp) throw new Error("Simulated XP write failure");
		return original.call(this, filter, update, options);
	});
	try {
		assert.equal((await sendProof(ids, proof)).status, 500);
	} finally {
		stub.mock.restore();
	}
	assert.equal(await DialogueProgress.countDocuments(), 0);
	assert.equal(await XPEvent.countDocuments(), 0);
	assert.equal((await User.findById(user._id)).totalXp, 0);
	assert.equal(await StudyActivity.countDocuments(), 0);
	assert.equal((await DialogueAttempt.findById(proof.attemptId)).consumedAt, undefined);
	assert.equal((await User.findById(user.id).select("+accountWriteFence")).accountWriteFence, fenceBefore);
	assert.equal(success(await sendProof(ids, proof)).xp.awarded, 20);
	await assertState(["1"], 20, 1);
});

test("the authenticated user and server amount override submitted reward fields", async () => {
	const other = await User.create({ name: "Other Learner", email: "other@example.com", googleId: "other-test" });
	const data = success(await complete("1", { body: { userId: other.id, amount: 999, totalXp: 999, awardKey: "fake" } }));
	assert.equal(data.xp.awarded, 20);
	await assertState(["1"], 20, 1);
	assert.equal((await User.findById(other.id)).totalXp, 0);
});

test("unauthenticated completion cannot save progress or earn XP", async () => {
	assert.equal((await complete("1", { authToken: null })).status, 401);
	assert.equal(await DialogueProgress.countDocuments(), 0);
	assert.equal(await XPEvent.countDocuments(), 0);
});

test("unknown task IDs and mismatched catalogue IDs cannot save progress, qualify study or earn XP", async () => {
	for (const [taskId, options] of [
		["99999", {}], ["01", {}], ["1", { lessonId: "fake-course" }],
		["1", { dialogueId: "fake-dialogue" }], ["1", { lessonId: "coffee-shop" }],
		["1", { lessonId: "__proto__", dialogueId: "constructor" }],
		["1", { lessonId: "a:b", dialogueId: "c" }],
		["1", { lessonId: "a", dialogueId: "b:c" }],
	]) {
		assert.equal((await complete(taskId, options)).status, 404);
	}
	assert.equal(await DialogueProgress.countDocuments(), 0);
	assert.equal(await XPEvent.countDocuments(), 0);
	assert.equal(await StudyActivity.countDocuments(), 0);
	assert.equal((await User.findById(user._id)).totalXp, 0);
	assert.equal(success(await complete()).xp.awarded, 20);
});

test("legacy increments and visits never qualify; zero-XP replay does and preserves count", async () => {
	await fetch(`${baseUrl}/course`, { headers: { Authorization: `Bearer ${token}` } });
	assert.equal(await StudyActivity.countDocuments(), 0);
	for (let i = 0; i < 2; i++) {
		const response = await fetch(baseUrl.replace("dialogue-progress", "study-activities"), {
			method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
			body: JSON.stringify({ hasQualifiedStudy: true }),
		});
		assert.equal(response.status, 405);
	}
	await StudyActivity.create({ user: user.id, date: vietnamDay(), count: 2 });
	const legacy = await StudyActivity.findOne().lean();
	assert.equal(legacy.count, 2);
	assert.equal(legacy.hasQualifiedStudy, false);
	assert.equal(legacy.firstStudyAt, undefined);
	await DialogueProgress.create({ user: user._id, lessonId: "asking-for-directions", dialogueId: "finding-a-cafe", completedTaskIds: ["1"] });
	assert.equal(success(await complete()).xp.awarded, 0);
	const first = await StudyActivity.findOne().lean();
	assert.equal(first.count, 2);
	assert.equal(first.hasQualifiedStudy, true);
	assert.equal(first.date, vietnamDay(first.firstStudyAt));
	assert.equal(success(await complete()).xp.awarded, 0);
	const last = await StudyActivity.findOne().lean();
	assert.equal(last.count, 2);
	assert.deepEqual(last.firstStudyAt, first.firstStudyAt);
	assert.ok(last.lastStudyAt >= first.lastStudyAt);
});

test("qualified timestamps stay ordered and midnight creates separate Vietnam days", async () => {
	await StudyActivity.init();
	for (const instant of ["2026-09-18T16:59:59Z", "2026-09-18T17:00:00Z", "2026-09-18T16:00:00Z"]) {
		await mongoose.connection.transaction(session => markQualifiedStudy(user._id, { session, now: new Date(instant) }));
	}
	const days = await StudyActivity.find().sort("date").lean();
	assert.deepEqual(days.map(day => day.date), ["2026-09-18", "2026-09-19"]);
	assert.equal(days[0].firstStudyAt.toISOString(), "2026-09-18T16:00:00.000Z");
	assert.equal(days[0].lastStudyAt.toISOString(), "2026-09-18T16:59:59.000Z");
	assert.deepEqual(days.map(day => day.count), [0, 0]);
});
