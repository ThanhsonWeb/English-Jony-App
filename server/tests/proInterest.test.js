const { before, after, test } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const { MongoMemoryReplSet } = require("mongodb-memory-server");
const User = require("../models/userModel");
const app = require("../app");

let replicaSet;
let server;
let baseUrl;
const originalSecret = process.env.JWT_SECRET;
const originalExpiry = process.env.JWT_EXPIRES_IN;
const originalNodeEnv = process.env.NODE_ENV;
const originalFrontend = process.env.FRONTEND_URL;
const trustedOrigin = "http://studyjony.test";

before(async () => {
	process.env.JWT_SECRET = "isolated-pro-interest-test-secret";
	process.env.JWT_EXPIRES_IN = "1h";
	process.env.NODE_ENV = "development";
	process.env.FRONTEND_URL = trustedOrigin;
	replicaSet = await MongoMemoryReplSet.create({ binary: { version: "7.0.14" }, replSet: { count: 1 } });
	await mongoose.connect(replicaSet.getUri(), { dbName: "pro_interest_test" });
	await User.create([
		{ name: "Learner A", email: "pro-a@example.com", password: "password123", passwordConfirm: "password123" },
		{ name: "Learner B", email: "pro-b@example.com", password: "password123", passwordConfirm: "password123" },
	]);
	await User.updateOne({ email: "pro-b@example.com" }, { role: "admin" });
	server = await new Promise((resolve) => {
		const listener = app.listen(0, "127.0.0.1", () => resolve(listener));
	});
	baseUrl = `http://127.0.0.1:${server.address().port}/api/v1`;
}, { timeout: 180000 });

after(async () => {
	if (server) await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
	await mongoose.disconnect();
	await replicaSet?.stop();
	if (originalSecret === undefined) delete process.env.JWT_SECRET;
	else process.env.JWT_SECRET = originalSecret;
	if (originalExpiry === undefined) delete process.env.JWT_EXPIRES_IN;
	else process.env.JWT_EXPIRES_IN = originalExpiry;
	if (originalNodeEnv === undefined) delete process.env.NODE_ENV;
	else process.env.NODE_ENV = originalNodeEnv;
	if (originalFrontend === undefined) delete process.env.FRONTEND_URL;
	else process.env.FRONTEND_URL = originalFrontend;
});

async function login(email) {
	const response = await fetch(`${baseUrl}/auth/login`, {
		method: "POST",
		headers: { "Content-Type": "application/json", Origin: trustedOrigin },
		body: JSON.stringify({ email, password: "password123" }),
	});
	assert.equal(response.status, 200);
	return { user: (await response.json()).data.user, cookie: response.headers.get("set-cookie").split(";")[0] };
}

async function proInterest(cookie, method = "GET") {
	const response = await fetch(`${baseUrl}/users/pro-interest`, { method, headers: { Cookie: cookie, Origin: trustedOrigin } });
	return { status: response.status, data: (await response.json()).data };
}

test("interest is saved once per learner and only admins see who asked", async () => {
	assert.equal((await fetch(`${baseUrl}/users/pro-interest`)).status, 401);
	const learner = await login("pro-a@example.com");
	const admin = await login("pro-b@example.com");
	assert.equal("proInterestAt" in learner.user, false);
	assert.deepEqual((await proInterest(learner.cookie)).data, { interested: false });

	assert.equal((await proInterest(learner.cookie, "POST")).status, 200);
	const first = (await User.findOne({ email: "pro-a@example.com" }).select("+proInterestAt").lean()).proInterestAt;
	await proInterest(learner.cookie, "POST");
	const again = (await User.findOne({ email: "pro-a@example.com" }).select("+proInterestAt").lean()).proInterestAt;
	assert.equal(again.getTime(), first.getTime());
	assert.deepEqual((await proInterest(learner.cookie)).data, { interested: true });

	const seen = (await proInterest(admin.cookie)).data;
	assert.equal(seen.interested, false);
	assert.equal(seen.total, 1);
	assert.deepEqual(seen.users.map(user => user.email), ["pro-a@example.com"]);
});
