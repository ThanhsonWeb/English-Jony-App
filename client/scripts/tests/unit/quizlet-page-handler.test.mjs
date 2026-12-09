import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createMistakeReviewSession } from "../../../app/_lib/mistakeReviewSession.mjs";
import { submitQuizletReviewAnswer } from "../../../app/_lib/quizletReviewAction.mjs";
import { useBackgroundReviewSave } from "../../../app/_lib/useBackgroundReviewSave.mjs";
import { resourceCache } from "../../../app/_lib/resourceCache.mjs";
import { createReviewSaveController } from "../../../app/_lib/reviewSaveController.mjs";

for (const mode of ["quiz", "writing"]) {
	test(`${mode} page handler uses the real hook: wrong → reveal → Continue → skipped (no retry)`, async (t) => {
		const posts = [];
		resourceCache.setActiveUserId("handler-test-user");
		t.after(() => resourceCache.clearAllPrivate());
		t.mock.method(globalThis, "fetch", async (url, options) => {
			if (url.endsWith("/review")) posts.push({ url, input: JSON.parse(options.body) });
			return { ok: true, json: async () => ({ data: { updatedVocab: { _id: url.split("/").at(-2), user: "handler-test-user" } } }) };
		});

		let reviewSave;
		function HookHarness() {
			reviewSave = useBackgroundReviewSave();
			return createElement("div");
		}
		renderToStaticMarkup(createElement(HookHarness));
		assert.equal(typeof reviewSave.submitRetryAnswer, "function");

		const session = createMistakeReviewSession(3);
		function answer(index, text, correct) {
			return submitQuizletReviewAnswer({
				reviewSave, session, index, wordId: `word-${index}`,
				mode, answer: text, correctAnswer: "correct", practice: false, correct,
			});
		}

		const wrong = answer(0, "wrong", false);
		assert.equal(wrong.accepted, true);
		assert.equal(wrong.firstAttempt, true);
		assert.equal(wrong.state.currentIndex, 0);
		assert.equal(wrong.state.waitingForContinue, true);
		assert.deepEqual(wrong.feedback, { type: "wrong", answer: "correct" });
		assert.equal(answer(0, "wrong", false).accepted, false);
		assert.equal(session.continueAfterWrong().state.currentIndex, 1);
		assert.equal(answer(1, "correct", true).state.currentIndex, 2);
		const last = answer(2, "correct", true);
		assert.equal(last.state.finished, true);
		assert.deepEqual(last.feedback, { type: "correct" });

		await new Promise((resolve) => setImmediate(resolve));
		assert.deepEqual(posts.map(({ input }) => input.answer), ["wrong", "correct", "correct"]);
		assert.equal(reviewSave.getSnapshot().pending, 0);
	});
}

for (const mode of ["quiz", "writing"]) {
	test(`${mode}: a wrong word is saved once and then finishes (no retry)`, () => {
		const posts = [];
		const reviewSave = createReviewSaveController((wordId, input) => posts.push({ wordId, input }));
		const session = createMistakeReviewSession(1);
		const result = submitQuizletReviewAnswer({ reviewSave, session, index: 0, wordId: "word-0",
			mode, answer: "wrong-0", correctAnswer: "correct", practice: false, correct: false });
		assert.equal(result.accepted, true);
		assert.equal(result.firstAttempt, true);
		assert.equal(result.state.waitingForContinue, true);
		assert.equal(session.continueAfterWrong().state.finished, true);
		assert.equal(posts.length, 1);
		assert.equal(posts[0].input.answer, "wrong-0");
	});
}
