const assert = require("node:assert/strict");
const { before, after, beforeEach, test } = require("node:test");
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const { MongoMemoryReplSet } = require("mongodb-memory-server");
const User = require("../models/userModel");
const Follow = require("../models/followModel");
const { initiateAccountDeletion } = require("../services/accountDeletion");
const { checkAccountDeletionReadiness } = require("../services/accountDeletionReadiness");
const { deleteFollows } = require("../services/deleteFollows");
const { followUser, unfollowUser, getFollowStats } = require("../services/follows");

let db, server, a, b, c;
const env = { JWT_SECRET: process.env.JWT_SECRET, FRONTEND_URL: process.env.FRONTEND_URL };
before(async () => {
	Object.assign(process.env, { JWT_SECRET: "follow-test-signing-key", FRONTEND_URL: "http://localhost:3000" });
	db = await MongoMemoryReplSet.create({ binary: { version: "7.0.14" }, replSet: { count: 1, storageEngine: "wiredTiger" } });
	await mongoose.connect(db.getUri(), { dbName: "follows" });
	await Promise.all([User.init(), Follow.init()]);
	server = await new Promise(resolve => { const listener = require("../app").listen(0, "127.0.0.1", () => resolve(listener)); });
}, { timeout: 180000 });
after(async () => {
	if (server) await new Promise(resolve => server.close(resolve));
	await mongoose.disconnect(); await db?.stop();
	for (const [key, value] of Object.entries(env)) { if (value === undefined) delete process.env[key]; else process.env[key] = value; }
});
beforeEach(async () => {
	await Promise.all([User.deleteMany({}), Follow.deleteMany({})]);
	[a, b, c] = await User.create(["a", "b", "c"].map(name => ({ name: `Learner ${name}`, email: `${name}@example.test`, googleId: `follow-${name}` })));
});

const stats = (viewer, user) => getFollowStats({ viewerId: viewer._id, userId: user.id });
async function call(method, userId, viewer) {
	const response = await fetch(`http://127.0.0.1:${server.address().port}/api/v1/leaderboard/users/${userId}/follow`, {
		method, headers: viewer ? { Authorization: `Bearer ${jwt.sign({ id: viewer.id }, process.env.JWT_SECRET, { expiresIn: "1h" })}` } : {},
	});
	return { status: response.status, body: await response.json() };
}

test("follow and unfollow over HTTP return fresh counts and nothing personal", async () => {
	assert.equal((await call("GET", b.id)).status, 401);
	assert.deepEqual((await call("GET", b.id, a)).body.data, { followers: 0, following: 0, isFollowing: false });
	assert.deepEqual((await call("PUT", b.id, a)).body.data, { followers: 1, following: 0, isFollowing: true });
	assert.deepEqual((await call("PUT", b.id, a)).body.data, { followers: 1, following: 0, isFollowing: true });
	assert.deepEqual((await call("GET", a.id, b)).body.data, { followers: 0, following: 1, isFollowing: false });
	assert.deepEqual((await call("DELETE", b.id, a)).body.data, { followers: 0, following: 0, isFollowing: false });
	assert.equal((await call("DELETE", b.id, a)).status, 200);
});

test("rejects bad ids, yourself, and accounts that are missing or being deleted", async () => {
	assert.equal((await call("PUT", "bad-id", a)).status, 400);
	assert.equal((await call("PUT", a.id, a)).status, 400);
	assert.equal((await call("PUT", a.id.toUpperCase(), a)).status, 400);
	assert.equal((await call("PUT", String(new mongoose.Types.ObjectId()), a)).status, 404);
	await initiateAccountDeletion(b.id);
	assert.equal((await call("PUT", b.id, a)).status, 404);
	assert.equal(await Follow.countDocuments(), 0);
});

test("clicking twice at once still saves one follow", async () => {
	await Promise.all(Array.from({ length: 5 }, () => followUser({ viewerId: a._id, userId: b.id })));
	assert.equal(await Follow.countDocuments(), 1);
	await Promise.all([unfollowUser({ viewerId: a._id, userId: b.id }), unfollowUser({ viewerId: a._id, userId: b.id })]);
	assert.equal(await Follow.countDocuments(), 0);
});

test("deleting an account removes its follows in both directions and keeps the others", async () => {
	for (const [viewer, target] of [[a, b], [c, a], [b, a], [b, c]]) await followUser({ viewerId: viewer._id, userId: target.id });
	await assert.rejects(deleteFollows(a.id), error => error.statusCode === 409);
	await initiateAccountDeletion(a.id);
	const blocked = await checkAccountDeletionReadiness(a.id);
	assert.equal(blocked.remainingCounts.follows, 3);
	assert.deepEqual(blocked.blockers, ["account_owned_data_remaining"]);
	assert.deepEqual(await deleteFollows(a.id, { batchSize: 2 }), { deletedCount: 2, hasMore: true });
	assert.deepEqual(await deleteFollows(a.id, { batchSize: 2 }), { deletedCount: 1, hasMore: false });
	assert.deepEqual(await deleteFollows(a.id), { deletedCount: 0, hasMore: false });
	assert.equal((await checkAccountDeletionReadiness(a.id)).ready, true);
	assert.deepEqual(await stats(b, c), { followers: 1, following: 0, isFollowing: true });
});
