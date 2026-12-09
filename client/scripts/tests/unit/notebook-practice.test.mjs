import { test } from "node:test";
import assert from "node:assert/strict";
import { makePracticeBatch, normalizeWritingAnswer, selectPracticeSession } from "../../../app/_lib/notebookPractice.mjs";

test("writing answers normalize spaces, curly quotes and trailing punctuation", () => {
	assert.equal(normalizeWritingAnswer("  DON’T   Stop?!  "), "don't stop");
	assert.equal(normalizeWritingAnswer(" ‘HELLO’, "), "'hello'");
	assert.notEqual(normalizeWritingAnswer("hello, world"), normalizeWritingAnswer("hello world"));
});

test("due sessions prioritize oldest reviewed words and cap new words", () => {
	const now = new Date("2026-01-20T00:00:00Z");
	const word = (id, extra = {}) => ({ _id: String(id), english: `word ${id}`, vietnamese: `meaning ${id}`, ...extra });
	const due = Array.from({ length: 12 }, (_, i) => word(i, { reviewCount: 1, nextReview: new Date(now - (i + 1) * 86400000).toISOString() }));
	const fresh = Array.from({ length: 10 }, (_, i) => word(20 + i));
	const selected = selectPracticeSession([...fresh, ...due], { dueOnly: true, now, random: () => 0 });
	assert.equal(selected.length, 15);
	assert.equal(selected.filter(item => item.reviewCount).length, 12);
	assert.equal(selected.filter(item => !item.reviewCount).length, 3);
	assert.equal(selectPracticeSession(fresh, { dueOnly: true, now }).length, 5);
	assert.equal(selectPracticeSession([...fresh, ...due], { now }).length, 15);
});

test("overdue words are chosen oldest first before shuffling and kept out of the next batch", () => {
	const now = new Date("2026-01-25T00:00:00Z");
	const words = Array.from({ length: 20 }, (_, i) => ({ _id: String(i), english: `word ${i}`,
		vietnamese: `meaning ${i}`, reviewCount: 1, nextReview: new Date(now - (i + 1) * 86400000).toISOString() }));
	const selected = selectPracticeSession(words, { dueOnly: true, now, random: () => 0 });
	assert.deepEqual(new Set(selected.map(word => word._id)), new Set(words.slice(5).map(word => word._id)));
	assert.notDeepEqual(selected.map(word => word._id), words.slice(5).reverse().map(word => word._id));
	const batch = makePracticeBatch(words, true);
	assert.equal(batch.selected.length, 15);
	assert.equal(batch.remaining.length, 5);
	assert.equal(batch.remaining.some(word => batch.selected.includes(word)), false);
});

test("a batch with no due words is free practice that must not save schedules", async () => {
	const { isFreePractice } = await import("../../../app/_lib/notebookPractice.mjs");
	const now = new Date("2026-12-09T05:00:00.000Z");
	const future = { english: "a", vietnamese: "b", reviewCount: 2, lastReviewedAt: "2026-12-08T05:00:00.000Z", nextReview: "2026-12-20T00:00:00.000Z" };
	const due = { english: "c", vietnamese: "d", reviewCount: 2, lastReviewedAt: "2026-12-01T05:00:00.000Z", nextReview: "2026-12-05T00:00:00.000Z" };
	const fresh = { english: "e", vietnamese: "f" };
	assert.equal(isFreePractice([future], false, now), true);
	assert.equal(isFreePractice([future, due], false, now), false);
	assert.equal(isFreePractice([future, fresh], false, now), false);
	assert.equal(isFreePractice([future], true, now), false);
	assert.equal(isFreePractice([], false, now), false);
});
