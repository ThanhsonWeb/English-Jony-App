const { before, after, test } = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const { MongoMemoryReplSet } = require("mongodb-memory-server");
const cookieParser = require("cookie-parser");
const User = require("../models/userModel");
const speechRoutes = require("../routes/speechRoutes");
const speechController = require("../controllers/speechController");
const { transcribeAudio, MAX_AUDIO_BYTES } = require("../services/speechTranscription");

let replicaSet;
let server;
let url;
let token;
const originalSecret = process.env.JWT_SECRET;
const originalProvider = speechController.provider.transcribeAudio;

before(async () => {
	process.env.JWT_SECRET = "isolated-speech-test-secret";
	replicaSet = await MongoMemoryReplSet.create({ binary: { version: "7.0.14" }, replSet: { count: 1 } });
	await mongoose.connect(replicaSet.getUri(), { dbName: "speech_test" });
	const user = await User.create({ name: "Speaker", email: "speaker@example.com", googleId: "speech-test" });
	token = jwt.sign({ id: user.id }, process.env.JWT_SECRET, { expiresIn: "1h" });
	const app = express();
	app.use(cookieParser());
	app.use(express.json());
	app.use("/api/v1/speech", speechRoutes);
	app.use((error, req, res, next) => res.status(error.statusCode || 500).json({ message: error.message }));
	server = await new Promise(resolve => {
		const listener = app.listen(0, "127.0.0.1", () => resolve(listener));
	});
	url = `http://127.0.0.1:${server.address().port}/api/v1/speech/transcribe`;
}, { timeout: 180000 });

after(async () => {
	speechController.provider.transcribeAudio = originalProvider;
	if (server) await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
	await mongoose.disconnect();
	await replicaSet?.stop();
	if (originalSecret === undefined) delete process.env.JWT_SECRET;
	else process.env.JWT_SECRET = originalSecret;
});

const send = (body, type = "audio/webm;codecs=opus", auth = true) => fetch(url, {
	method: "POST",
	headers: { "Content-Type": type, ...(auth ? { Authorization: `Bearer ${token}` } : {}) },
	body,
});

test("transcribing needs a signed-in learner", async () => {
	assert.equal((await send(Buffer.from("audio"), "audio/webm", false)).status, 401);
});

test("a recording is turned into text and nothing else is returned", async () => {
	let received;
	speechController.provider.transcribeAudio = async (audio, type) => {
		received = { size: audio.length, type };
		return "where is my school bag";
	};
	const response = await send(Buffer.from("fake audio bytes"));
	assert.equal(response.status, 200);
	assert.deepEqual(await response.json(), { status: "success", data: { text: "where is my school bag" } });
	assert.deepEqual(received, { size: 16, type: "audio/webm;codecs=opus" });
});

test("empty, oversized and non-audio uploads are rejected before any provider call", async () => {
	let calls = 0;
	speechController.provider.transcribeAudio = async () => { calls += 1; return "x"; };
	assert.equal((await send(Buffer.alloc(0))).status, 400);
	assert.equal((await send(Buffer.alloc(MAX_AUDIO_BYTES + 10))).status, 413);
	assert.equal((await send(Buffer.from("{}"), "application/json")).status, 400);
	assert.equal(calls, 0);
});

test("provider trouble gives a generic answer without leaking details", async () => {
	speechController.provider.transcribeAudio = async () => { throw new Error("secret provider detail sk-123"); };
	const response = await send(Buffer.from("audio"));
	assert.equal(response.status, 502);
	const text = await response.text();
	assert.ok(!text.includes("sk-123") && !text.includes("provider detail"));
});

test("without an API key the feature reports it is unavailable", async () => {
	speechController.provider.transcribeAudio = originalProvider;
	const saved = process.env.OPENAI_API_KEY;
	delete process.env.OPENAI_API_KEY;
	try {
		const response = await send(Buffer.from("audio"));
		assert.equal(response.status, 503);
		assert.equal((await response.json()).code, "speechUnavailable");
	} finally {
		if (saved !== undefined) process.env.OPENAI_API_KEY = saved;
	}
});

test("the provider request carries the key, forces English and sends no expected answer", async () => {
	let call;
	const fetchImpl = async (target, options) => {
		call = { target, headers: options.headers, form: options.body };
		return { ok: true, json: async () => ({ text: " Hello there. " }) };
	};
	const text = await transcribeAudio(Buffer.from("abc"), "audio/mp4", { env: { OPENAI_API_KEY: "test-key" }, fetchImpl });
	assert.equal(text, "Hello there.");
	assert.equal(call.target, "https://api.openai.com/v1/audio/transcriptions");
	assert.equal(call.headers.Authorization, "Bearer test-key");
	assert.equal(call.form.get("language"), "en");
	assert.equal(call.form.get("prompt"), null);
	assert.equal(call.form.get("file").name, "speech.mp4");
});

const XPEvent = require("../models/xpEventModel");
const q = (line, target = "Next, please. Boarding pass and passport.") =>
	new URLSearchParams({ lessonId: "at-the-airport-v6", dialogueId: "d1", line: String(line), target }).toString();
const sendFor = (query, body = Buffer.from("audio")) => fetch(`${url}?${query}`, {
	method: "POST",
	headers: { "Content-Type": "audio/webm", Authorization: `Bearer ${token}` },
	body,
});

test("a passed sentence gives 10 XP once; a repeat or a miss gives none", async () => {
	speechController.provider.transcribeAudio = async () => "Next please boarding pass and passport";
	const first = await (await sendFor(q(0))).json();
	assert.equal(first.data.xp.awarded, 10);
	const again = await (await sendFor(q(0))).json();
	assert.equal(again.data.xp.awarded, 0);
	assert.equal(again.data.xp.reason, "already_awarded");

	speechController.provider.transcribeAudio = async () => "borrowing bears a password";
	const miss = await (await sendFor(q(1))).json();
	assert.equal(miss.data.xp.awarded, 0);
	assert.equal(await XPEvent.countDocuments({ sourceType: "speaking_practice" }), 1);
});

test("the daily speaking XP stops at 200", async () => {
	const { awardSpeakingXp } = require("../services/speakingXp");
	const user = await User.create({ name: "Cap", email: "cap@example.com", googleId: "speech-cap" });
	const results = [];
	for (let line = 0; line < 22; line += 1) {
		results.push(await awardSpeakingXp(user._id, { lessonId: "l", dialogueId: "d", index: line, target: "Hello there" }, "hello there"));
	}
	assert.equal(results.filter(r => r.awarded === 10).length, 20);
	assert.equal(results[20].reason, "daily_cap");
	assert.equal((await User.findById(user._id)).totalXp, 200);
});
