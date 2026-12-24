const assert = require("node:assert/strict");
const { test, beforeEach, afterEach } = require("node:test");
const express = require("express");
const { trustNginxProxy, useWebClientIp } = require("../utils/trustedProxy");

const SECRET = "fake-test-secret";
const PEER = "203.0.113.20"; // What Nginx appends: Vercel, or a direct caller.
const VISITOR = "198.51.100.7";
let previous;

beforeEach(() => {
	previous = process.env.PROXY_SHARED_SECRET;
	process.env.PROXY_SHARED_SECRET = SECRET;
});
afterEach(() => {
	if (previous === undefined) delete process.env.PROXY_SHARED_SECRET;
	else process.env.PROXY_SHARED_SECRET = previous;
});

function run(headers) {
	const app = express(); app.set("trust proxy", trustNginxProxy);
	const req = Object.assign(Object.create(app.request), {
		app, socket: { remoteAddress: "127.0.0.1" }, headers: { "x-forwarded-for": PEER, ...headers },
	});
	let called = false;
	useWebClientIp(req, {}, () => { called = true; });
	assert.equal(called, true);
	return req;
}

test("correct secret selects the visitor IP and drops the secret header", () => {
	const req = run({ "x-sj-proxy-secret": SECRET, "x-sj-client-ip": VISITOR });
	assert.equal(req.ip, VISITOR);
	assert.equal(req.headers["x-sj-proxy-secret"], undefined);
});

test("wrong secret keeps the Nginx peer IP", () => {
	for (const sent of ["wrong", `${SECRET}x`, `${SECRET}, ${SECRET}`]) {
		assert.equal(run({ "x-sj-proxy-secret": sent, "x-sj-client-ip": VISITOR }).ip, PEER);
	}
});

test("missing headers or unconfigured server keep the Nginx peer IP", () => {
	assert.equal(run({}).ip, PEER);
	assert.equal(run({ "x-sj-client-ip": VISITOR }).ip, PEER);
	assert.equal(run({ "x-sj-proxy-secret": SECRET }).ip, PEER);
	delete process.env.PROXY_SHARED_SECRET;
	assert.equal(run({ "x-sj-proxy-secret": SECRET, "x-sj-client-ip": VISITOR }).ip, PEER);
});

test("junk IP keeps the Nginx peer IP", () => {
	for (const address of ["", "unknown", "198.51.100.1:1234", "198.51.100.1, 192.0.2.1", "fe80::1%eth0"]) {
		assert.equal(run({ "x-sj-proxy-secret": SECRET, "x-sj-client-ip": address }).ip, PEER);
	}
});

test("a real limiter gives each proxied visitor a budget but ignores forged direct headers", async t => {
	const { rateLimit } = require("express-rate-limit");
	const app = express(); app.set("trust proxy", trustNginxProxy);
	app.use(useWebClientIp);
	app.use(rateLimit({ max: 1, windowMs: 60000 }));
	app.get("/", (req, res) => res.end());
	const server = await new Promise(resolve => { const s = app.listen(0, "127.0.0.1", () => resolve(s)); });
	t.after(() => new Promise(resolve => server.close(resolve)));
	const status = async (ip, secret) => (await fetch(`http://127.0.0.1:${server.address().port}/`, {
		headers: { "x-forwarded-for": PEER, "x-sj-client-ip": ip, ...(secret && { "x-sj-proxy-secret": secret }) },
	})).status;

	assert.equal(await status("192.0.2.1", SECRET), 200);
	assert.equal(await status("192.0.2.1", SECRET), 429);
	assert.equal(await status("192.0.2.2", SECRET), 200);
	assert.equal(await status("192.0.2.3"), 200);
	assert.equal(await status("192.0.2.4"), 429);
});
