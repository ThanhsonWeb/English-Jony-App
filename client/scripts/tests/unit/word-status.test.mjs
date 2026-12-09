import { test } from "node:test";
import assert from "node:assert/strict";
import { getWordStatus, isReviewDue, matchesWordStatus } from "../../../app/_lib/vocabulary.mjs";

const now = new Date("2026-12-09T05:00:00.000Z");
const reviewed = { reviewCount: 3, lastReviewedAt: "2026-12-08T05:00:00.000Z", learningLevel: 2 };
const future = "2026-12-20T00:00:00.000Z";
const past = "2026-12-05T00:00:00.000Z";

test("never-reviewed words are new and due", () => {
	const fresh = { reviewCount: 0, lastReviewedAt: null, nextReview: future, status: false };
	assert.equal(getWordStatus(fresh, now), "new");
	assert.equal(isReviewDue(fresh, now), true);
});

test("a due word shows as review even when it was mastered", () => {
	assert.equal(getWordStatus({ ...reviewed, nextReview: past, status: true }, now), "review");
	assert.equal(getWordStatus({ ...reviewed, nextReview: past, status: false }, now), "review");
});

test("a just-forgotten word is not new, and is review once its retry time passes", () => {
	const forgotten = { reviewCount: 0, learningLevel: 0, lastReviewedAt: "2026-12-09T03:00:00.000Z", nextReview: "2026-12-09T04:00:00.000Z", status: false };
	assert.equal(getWordStatus(forgotten, now), "review");
	assert.equal(getWordStatus(forgotten, new Date("2026-12-09T03:30:00.000Z")), "learning");
});

test("not due: mastered flag decides between mastered and learning", () => {
	assert.equal(getWordStatus({ ...reviewed, nextReview: future, status: true }, now), "mastered");
	assert.equal(getWordStatus({ ...reviewed, nextReview: future, status: false }, now), "learning");
	assert.equal(matchesWordStatus({ ...reviewed, nextReview: future, status: true }, "mastered", now), true);
	assert.equal(matchesWordStatus({ ...reviewed, nextReview: future, status: true }, "learning", now), false);
});
