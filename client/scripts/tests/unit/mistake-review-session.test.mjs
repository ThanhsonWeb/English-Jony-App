import { test } from "node:test";
import assert from "node:assert/strict";
import { createMistakeReviewSession } from "../../../app/_lib/mistakeReviewSession.mjs";

test("a wrong answer waits for continue, then is skipped (no retry)", () => {
	const session = createMistakeReviewSession(3);
	assert.equal(session.answer(false).state.waitingForContinue, true);
	assert.equal(session.getSnapshot().currentIndex, 0);
	assert.equal(session.answer(true).accepted, false);
	assert.equal(session.continueAfterWrong().state.currentIndex, 1);

	session.answer(true);
	session.answer(true);
	const done = session.getSnapshot();
	assert.equal(done.finished, true);
	assert.equal(done.total, 3);
	assert.equal(done.mistakesRemaining, 0);
});

test("continueAfterWrong is ignored when no wrong answer is pending", () => {
	const session = createMistakeReviewSession(2);
	assert.equal(session.continueAfterWrong().accepted, false);
});

test("counters stay at the original total", () => {
	const session = createMistakeReviewSession(2);
	session.answer(false);
	session.continueAfterWrong();
	session.answer(false);
	session.continueAfterWrong();
	const done = session.getSnapshot();
	assert.equal(done.finished, true);
	assert.equal(done.originalTotal, 2);
	assert.equal(done.firstPassDone, 2);
});
