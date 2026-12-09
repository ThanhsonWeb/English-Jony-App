import { test } from "node:test";
import assert from "node:assert/strict";
import { playQuizSfx } from "../../../app/_lib/quizSfx.mjs";

for (const correct of [true, false]) {
	test(`quiz sound resumes a suspended context and plays two ${correct ? "rising" : "falling"} notes`, async t => {
		const events = [];
		class AudioContext {
			state = "suspended";
			currentTime = 2;
			destination = {};
			async resume() { events.push("resume"); }
			async close() { events.push("close"); }
			createOscillator() {
				return { set type(value) { events.push(["wave", value]); }, frequency: { setValueAtTime: (value, time) => events.push(["note", value, time]) },
					connect() {}, start: () => events.push("start"), stop: () => events.push("stop") };
			}
			createGain() {
				return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime: value => events.push(["gain", value]) }, connect() {} };
			}
		}
		const original = globalThis.window;
		globalThis.window = { AudioContext };
		t.after(() => { if (original === undefined) delete globalThis.window; else globalThis.window = original; });
		await playQuizSfx(correct);
		assert.equal(events[0], "resume");
		assert.ok(events.some(event => Array.isArray(event) && event[0] === "wave" && event[1] === "triangle"));
		const notes = events.filter(event => Array.isArray(event) && event[0] === "note");
		assert.deepEqual(notes.map(note => note[1]), correct ? [523.25, 783.99] : [329.63, 261.63]);
		assert.ok(events.some(event => Array.isArray(event) && event[0] === "gain" && event[1] === 0.5));
		assert.ok(events.includes("start"));
	});
}
