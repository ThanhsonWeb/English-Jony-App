import { test } from "node:test";
import assert from "node:assert/strict";
import { reviewInterval } from "../../../app/_lib/reviewInterval.mjs";

const base = "2026-12-09T08:00:00.000Z";
const after = ms => new Date(new Date(base).getTime() + ms).toISOString();

test("short schedules are shown in hours, at least one", () => {
	assert.deepEqual(reviewInterval(after(3600000), base), { unit: "hours", count: 1 });
	assert.deepEqual(reviewInterval(after(60000), base), { unit: "hours", count: 1 });
	assert.deepEqual(reviewInterval(after(6 * 3600000), base), { unit: "hours", count: 6 });
});

test("schedules of a day or more are shown in rounded days", () => {
	assert.deepEqual(reviewInterval(after(24 * 3600000), base), { unit: "days", count: 1 });
	assert.deepEqual(reviewInterval(after(3 * 24 * 3600000 + 3600000), base), { unit: "days", count: 3 });
});

test("missing review time falls back to now; invalid dates give null", () => {
	assert.deepEqual(reviewInterval(after(2 * 24 * 3600000), null, new Date(base).getTime()), { unit: "days", count: 2 });
	assert.equal(reviewInterval("not a date", base), null);
});
