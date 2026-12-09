import { test } from "node:test";
import assert from "node:assert/strict";
import { reviewScheduleLabel } from "../../../app/_lib/reviewScheduleLabel.mjs";

const t = (key, values = {}) => `${key}:${JSON.stringify(values)}`;
const word = { _id: "w1", nextReview: "2026-12-09T09:00:00.000Z" };
const base = { feedback: { firstAttempt: true }, practiceMode: false, word, pending: 0, failed: false, t, locale: "vi" };

test("no feedback or repeated attempts keep the schedule label calm", () => {
	assert.equal(reviewScheduleLabel({ ...base, feedback: null }), "");
	assert.equal(reviewScheduleLabel({ ...base, feedback: { firstAttempt: false } }), 'quiz.scheduleUnchanged:{}');
	assert.equal(reviewScheduleLabel({ ...base, practiceMode: true }), 'quiz.scheduleUnchanged:{}');
});

test("label stays empty while saving and reports a failed save", () => {
	assert.equal(reviewScheduleLabel({ ...base, schedule: null, pending: 1 }), "");
	assert.equal(reviewScheduleLabel({ ...base, schedule: null, failed: true }), "quiz.scheduleUnavailable:{}");
});

test("saved schedule shows hours or days", () => {
	const last = "2026-12-09T08:00:00.000Z";
	assert.equal(reviewScheduleLabel({ ...base, schedule: { wordId: "w1", nextReview: "2026-12-12T08:00:00.000Z", lastReviewedAt: last } }), 'writing.scheduleDays:{"count":3}');
	assert.equal(reviewScheduleLabel({ ...base, word: { _id: "w1" }, schedule: { wordId: "w1", nextReview: "2026-12-09T09:00:00.000Z", lastReviewedAt: last } }), 'writing.scheduleHours:{"count":1}');
	assert.equal(reviewScheduleLabel({ ...base, schedule: { wordId: "w1", nextReview: word.nextReview, lastReviewedAt: last } }), "quiz.scheduleUnchanged:{}");
});
