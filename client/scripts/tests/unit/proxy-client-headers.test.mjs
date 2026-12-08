import assert from "node:assert/strict";
import { test } from "node:test";
import { apiRequestHeaders, clientIdentityHeaders } from "../../../app/_lib/proxyClientHeaders.mjs";
import { resolveAccountLanguage } from "../../../i18n/accountLanguage.mjs";

const forged = { "x-sj-client-ip": "192.0.2.99", "x-sj-proxy-secret": "forged" };

test("forged identity headers are overwritten and other headers survive", () => {
	const headers = apiRequestHeaders(new Headers({ ...forged, "x-real-ip": "198.51.100.7", cookie: "a=b" }), "fake-secret");
	assert.equal(headers.get("x-sj-client-ip"), "198.51.100.7");
	assert.equal(headers.get("x-sj-proxy-secret"), "fake-secret");
	assert.equal(headers.get("cookie"), "a=b");
});

test("without a secret or visitor IP, forged headers are removed and nothing is added", () => {
	for (const [incoming, secret] of [[{ ...forged, "x-real-ip": "198.51.100.7" }, undefined], [forged, "fake-secret"]]) {
		const headers = apiRequestHeaders(new Headers(incoming), secret);
		assert.equal(headers.has("x-sj-client-ip"), false);
		assert.equal(headers.has("x-sj-proxy-secret"), false);
	}
});

test("the server-side account lookup sends the same identity headers", async () => {
	let sent;
	await resolveAccountLanguage("jwt=token", "https://api.example.test", async (url, options) => {
		sent = options.headers;
		return new Response(null, { status: 401 });
	}, clientIdentityHeaders(new Headers({ "x-real-ip": "198.51.100.7" }), "fake-secret"));
	assert.equal(sent["x-sj-client-ip"], "198.51.100.7");
	assert.equal(sent["x-sj-proxy-secret"], "fake-secret");
	assert.equal(sent.Cookie, "jwt=token");
});
