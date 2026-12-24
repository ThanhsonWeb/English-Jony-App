import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { getAuthErrorMessage } from "../../../app/_lib/authErrorMessage.js";
const require = createRequire(import.meta.url);
const { securityHeaders } = require("../../../security-headers.cjs");

for (const development of [false, true]) test(`${development ? "development" : "production"}: bounded CSP permits required providers and rejects framing/eval appropriately`, () => {
	const headers = Object.fromEntries(securityHeaders(development).map(item => [item.key, item.value]));
	const directives = Object.fromEntries(headers["Content-Security-Policy"].split("; ").map(value => { const [key, ...sources] = value.split(" "); return [key, sources]; }));
	assert.deepEqual(directives["frame-ancestors"], ["'none'"]); assert.equal(headers["X-Frame-Options"], "DENY");
	assert.deepEqual(directives["object-src"], ["'none'"]);
	assert.ok(directives["script-src"].includes("https://accounts.google.com/gsi/client"));
	assert.ok(directives["script-src"].includes("https://va.vercel-scripts.com"));
	assert.equal(directives["script-src"].includes("'unsafe-eval'"), development);
	assert.ok(directives["connect-src"].includes("https://vitals.vercel-insights.com"));
	assert.ok(directives["img-src"].includes("https://res.cloudinary.com"));
	assert.ok(directives["media-src"].includes("https://api.dictionaryapi.dev"));
	assert.deepEqual(directives["font-src"], ["'self'"]);
	for (const sources of Object.values(directives)) for (const source of sources) assert.ok(!["*", "https:", "http:"].includes(source), source);
	assert.equal(headers["Referrer-Policy"], "strict-origin-when-cross-origin");
});

test("the lesson media host, when set, is allowed for images and audio only", () => {
	const original = process.env.NEXT_PUBLIC_MEDIA_BASE_URL;
	try {
		process.env.NEXT_PUBLIC_MEDIA_BASE_URL = "https://media.studyjony.test";
		const csp = securityHeaders(false).find(item => item.key === "Content-Security-Policy").value;
		const directives = Object.fromEntries(csp.split("; ").map(value => { const [key, ...sources] = value.split(" "); return [key, sources]; }));
		assert.ok(directives["img-src"].includes("https://media.studyjony.test"));
		assert.ok(directives["media-src"].includes("https://media.studyjony.test"));
		assert.ok(!directives["script-src"].includes("https://media.studyjony.test"));
		assert.ok(!directives["connect-src"].includes("https://media.studyjony.test"));
		delete process.env.NEXT_PUBLIC_MEDIA_BASE_URL;
		assert.ok(!securityHeaders(false).find(item => item.key === "Content-Security-Policy").value.includes("media.studyjony.test"));
	} finally {
		if (original === undefined) delete process.env.NEXT_PUBLIC_MEDIA_BASE_URL;
		else process.env.NEXT_PUBLIC_MEDIA_BASE_URL = original;
	}
});

test("Next configuration attaches security headers to every locale without changing API rewrites", async () => {
	const config = require("../../../next.config.js");
	const [rule] = await config.headers(); assert.equal(rule.source, "/:path*"); assert.equal(rule.locale, false);
	assert.ok(rule.headers.some(header => header.key === "Content-Security-Policy"));
	assert.equal((await config.rewrites())[0].source, "/api/v1/:path*");
});

test("API rewrite uses one path separator with or without a trailing slash in the backend URL", async () => {
	const config = require("../../../next.config.js");
	const original = process.env.NEXT_PUBLIC_API_URL;
	try {
		for (const backend of ["https://api.studyjony.test", "https://api.studyjony.test/"]) {
			process.env.NEXT_PUBLIC_API_URL = backend;
			const [rewrite] = await config.rewrites();
			assert.equal(rewrite.destination, "https://api.studyjony.test/api/v1/:path*");
		}
	} finally {
		if (original === undefined) delete process.env.NEXT_PUBLIC_API_URL;
		else process.env.NEXT_PUBLIC_API_URL = original;
	}
});

for (const locale of ["vi", "en"]) test(`${locale}: password byte-limit feedback is translated for code and validation-message responses`, () => {
	const messages = JSON.parse(readFileSync(new URL(`../../../messages/${locale}.json`, import.meta.url))).Auth;
	assert.ok(messages.passwordTooLong.includes("72"));
	for (const data of [{ code: "passwordTooLong" }, { message: "Password must be at most 72 UTF-8 bytes" }]) assert.equal(getAuthErrorMessage(data, key => messages[key], "signupFailed"), messages.passwordTooLong);
});
