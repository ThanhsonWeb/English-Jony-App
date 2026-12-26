import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { PRO_PLANS, formatVnd, isProActive, plainMemo } from "../../../app/_lib/pro.mjs";

const messages = Object.fromEntries(["vi", "en"].map(locale => [locale,
	JSON.parse(readFileSync(new URL(`../../../messages/${locale}.json`, import.meta.url), "utf8")).Pro]));
const keys = (value, prefix = "") => Object.entries(value).flatMap(([key, item]) =>
	typeof item === "object" ? keys(item, `${prefix}${key}.`) : `${prefix}${key}`).sort();

test("the year plan's saving and monthly price match the real prices", () => {
	const [month, year] = PRO_PLANS;
	assert.equal(year.savePercent, Math.round((1 - year.price / (month.price * 12)) * 100));
	assert.equal(year.perMonth, Math.round(year.price / 12 / 100) * 100);
	assert.equal(formatVnd(month.price, "vi"), "39.000đ");
	assert.equal(formatVnd(year.price, "en"), "299,000đ");
});

test("Pro text exists in both languages and no longer says coming soon", () => {
	assert.deepEqual(keys(messages.vi), keys(messages.en));
	assert.doesNotMatch(JSON.stringify(messages), /Đang chuẩn bị|Coming soon/i);
});

test("transfer note and expiry helpers", () => {
	assert.equal(plainMemo("a.b@example.com"), "a.b example.com");
	assert.equal(isProActive({ proUntil: "2027-01-02" }, Date.parse("2027-01-01")), true);
	assert.equal(isProActive({ proUntil: "2027-01-01" }, Date.parse("2027-01-02")), false);
	assert.equal(isProActive(null), false);
});
