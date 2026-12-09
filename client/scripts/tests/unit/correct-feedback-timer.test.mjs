import { test } from "node:test";
import assert from "node:assert/strict";
import { startCorrectFeedbackTimer } from "../../../app/_lib/correctFeedbackTimer.mjs";

test("correct feedback counts down and advances at three seconds", () => {
	const scheduled = new Map();
	const events = [];
	const timers = {
		setTimeout(callback, delay) { scheduled.set(delay, callback); return delay; },
		clearTimeout(id) { scheduled.delete(id); },
	};
	const cancel = startCorrectFeedbackTimer(seconds => events.push(seconds), () => events.push("advance"), timers);
	assert.deepEqual([...scheduled.keys()], [1000, 2000, 3000]);
	scheduled.get(1000)(); scheduled.get(2000)(); scheduled.get(3000)();
	assert.deepEqual(events, [2, 1, "advance"]);
	cancel();
	assert.equal(scheduled.size, 0);
});

test("cancelling feedback clears all countdown and advance timers", () => {
	const scheduled = new Set();
	const timers = { setTimeout(callback, delay) { scheduled.add(delay); return delay; }, clearTimeout(id) { scheduled.delete(id); } };
	const cancel = startCorrectFeedbackTimer(() => {}, () => {}, timers);
	cancel();
	assert.equal(scheduled.size, 0);
});
