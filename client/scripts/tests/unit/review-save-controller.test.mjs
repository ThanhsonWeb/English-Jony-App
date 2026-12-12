import { test } from "node:test";
import assert from "node:assert/strict";
import {
	createReviewSaveController,
	isReviewCompletionReady,
} from "../../../app/_lib/reviewSaveController.mjs";
import { createResourceCache } from "../../../app/_lib/resourceCache.mjs";
import { createVocabularyMutationClient } from "../../../app/_lib/vocabularyMutation.mjs";

function deferred() {
	let resolve;
	let reject;
	const promise = new Promise((yes, no) => {
		resolve = yes;
		reject = no;
	});
	return { promise, resolve, reject };
}

const settle = () => new Promise((resolve) => setImmediate(resolve));

for (const mode of ["flashcard", "quiz", "writing"]) {
	test(`${mode}: rapid answers advance while saves run, and double answers save once`, async () => {
		const first = deferred();
		const second = deferred();
		const calls = [];
		const controller = createReviewSaveController((wordId, input) => {
			calls.push({ wordId, input });
			return calls.length === 1 ? first.promise : second.promise;
		});
		const answer = mode === "flashcard" ? { mode, rating: "hard" } : { mode, answer: "correct" };
		const submit = (index, wordId) => mode === "flashcard"
			? controller.submitAnswer(index, wordId, answer)
			: controller.submitRetryAnswer(index, wordId, answer, true).accepted;

		assert.equal(submit(0, "word-1"), true);
		assert.equal(submit(0, "word-1"), false);
		assert.equal(controller.getSnapshot().pending, 1);
		assert.equal(submit(1, "word-2"), true);
		assert.equal(calls.length, 2);
		assert.equal(controller.getSnapshot().pending, 2);
		assert.equal(isReviewCompletionReady(true, 2), false);

		first.resolve();
		await settle();
		assert.equal(controller.getSnapshot().pending, 1);
		assert.equal(isReviewCompletionReady(true, 1), false);
		second.resolve();
		await settle();
		assert.deepEqual(controller.getSnapshot(), { pending: 0, failed: 0 });
		assert.equal(isReviewCompletionReady(true, 0), true);
	});

	test(`${mode}: failed save shows a notice and does not block progress`, async () => {
		const first = deferred();
		const calls = [];
		const controller = createReviewSaveController((wordId) => {
			calls.push(wordId);
			return calls.length === 1 ? first.promise : Promise.resolve();
		});
		const answer = mode === "flashcard" ? { mode, rating: "again" } : { mode, answer: "wrong" };

		if (mode === "flashcard") {
			assert.equal(controller.submitAnswer(0, "word-1", answer), true);
		} else {
			assert.deepEqual(controller.submitRetryAnswer(0, "word-1", answer, false), {
				accepted: true, advance: false, firstAttempt: true,
			});
		}
		first.reject(new Error("offline"));
		await settle();
		assert.deepEqual(controller.getSnapshot(), { pending: 0, failed: 1 });
		if (mode === "flashcard") {
			assert.equal(controller.submitAnswer(1, "word-2", answer), true);
		} else {
			assert.deepEqual(controller.submitRetryAnswer(0, "word-1", { mode, answer: "correct" }, true), {
				accepted: true, advance: true, firstAttempt: false,
			});
			assert.equal(calls.length, 1, "correct retry must not replace the mistake schedule");
			assert.equal(controller.submitRetryAnswer(1, "word-2", { mode, answer: "correct" }, true).advance, true);
		}
		await settle();
		assert.deepEqual(calls, ["word-1", "word-2"]);
		assert.equal(isReviewCompletionReady(true, controller.getSnapshot().pending), true);
		assert.equal(controller.getSnapshot().failed, 1);
	});
}

for (const mode of ["quiz", "writing"]) {
	test(`${mode}: repeated misses and later success save only the first mistake`, async () => {
		const firstSave = deferred();
		const calls = [];
		const controller = createReviewSaveController((wordId, input) => {
			calls.push({ wordId, input });
			return firstSave.promise;
		});
		const wrong = { mode, answer: "wrong" };
		const right = { mode, answer: "correct" };

		assert.deepEqual(controller.submitRetryAnswer(0, "word-1", wrong, false), {
			accepted: true, advance: false, firstAttempt: true,
		});
		assert.deepEqual(controller.submitRetryAnswer(0, "word-1", wrong, false), {
			accepted: true, advance: false, firstAttempt: false,
		});
		assert.deepEqual(controller.submitRetryAnswer(0, "word-1", right, true), {
			accepted: true, advance: true, firstAttempt: false,
		});
		assert.deepEqual(controller.submitRetryAnswer(0, "word-1", right, true), {
			accepted: false, advance: false, firstAttempt: false,
		});
		assert.deepEqual(calls, [{ wordId: "word-1", input: { ...wrong, reviewId: calls[0].input.reviewId } }]);
		assert.match(calls[0].input.reviewId, /^[a-f0-9-]{36}$/);
		assert.equal(controller.getSnapshot().pending, 1);
		firstSave.resolve();
		await settle();
		assert.deepEqual(controller.getSnapshot(), { pending: 0, failed: 0 });
	});
}

test("practice restart accepts each word again without duplicating the first pass", async () => {
	const calls = [];
	const controller = createReviewSaveController((wordId, input) => {
		calls.push({ wordId, input });
		return Promise.resolve();
	});
	assert.equal(controller.submitAnswer(0, "word-1", { mode: "flashcard", rating: "easy" }), true);
	assert.equal(controller.submitAnswer(0, "word-1", { mode: "flashcard", rating: "easy" }), false);
	controller.resetAnswers();
	assert.equal(controller.submitAnswer(0, "word-1", { mode: "flashcard", rating: "easy", practice: true }), true);
	await settle();
	assert.equal(calls.length, 2);
});

test("server-confirmed review data is exposed without turning callback errors into save failures", async () => {
	const saved = [];
	const controller = createReviewSaveController(async id => ({ _id: id, nextReview: "2026-12-10T00:00:00Z" }),
		(id, word) => { saved.push({ id, word }); throw new Error("UI error"); });
	controller.submitRetryAnswer(0, "word-1", { mode: "quiz", answer: "answer" }, true);
	await settle();
	assert.equal(saved[0].word.nextReview, "2026-12-10T00:00:00Z");
	assert.deepEqual(controller.getSnapshot(), { pending: 0, failed: 0 });
});

const offline = () => new TypeError("Failed to fetch");
const serverError = () => Object.assign(new Error("Vocabulary was not saved"), { status: 503 });
// Records the backoff instead of sleeping, so retries finish within one settle().
function retryOptions() {
	const delays = [];
	return { delays, options: { wait: ms => { delays.push(ms); return Promise.resolve(); } } };
}

test("a dropped connection is retried with growing waits and the same reviewId", async () => {
	const calls = [];
	const { delays, options } = retryOptions();
	const controller = createReviewSaveController((wordId, input) => {
		calls.push(input.reviewId);
		return calls.length < 3 ? Promise.reject(offline()) : Promise.resolve({ _id: wordId });
	}, undefined, options);
	controller.submitAnswer(0, "word-1", { mode: "flashcard", rating: "easy" });
	await settle();
	assert.equal(calls.length, 3);
	assert.equal(new Set(calls).size, 1, "every resend must reuse the reviewId");
	assert.deepEqual(delays, [1000, 2000]);
	assert.deepEqual(controller.getSnapshot(), { pending: 0, failed: 0 });
});

test("server errors stop after three retries and wait in the queue with the same reviewId", async () => {
	const calls = [];
	let serverDown = true;
	const { delays, options } = retryOptions();
	const controller = createReviewSaveController((wordId, input) => {
		calls.push(input.reviewId);
		return serverDown ? Promise.reject(serverError()) : Promise.resolve({ _id: wordId });
	}, undefined, options);
	controller.submitRetryAnswer(0, "word-1", { mode: "quiz", answer: "wrong" }, false);
	await settle();
	assert.equal(calls.length, 4, "one send plus three retries");
	assert.deepEqual(delays, [1000, 2000, 4000]);
	assert.deepEqual(controller.getSnapshot(), { pending: 0, failed: 1 });
	assert.equal(controller.getQueuedCount(), 1);

	serverDown = false;
	controller.retryQueued();
	await settle();
	assert.equal(calls.length, 5);
	assert.equal(new Set(calls).size, 1, "the queued resend must reuse the reviewId");
	assert.deepEqual(controller.getSnapshot(), { pending: 0, failed: 0 });
	assert.equal(controller.getQueuedCount(), 0);
});

test("client errors are not retried or queued", async () => {
	let calls = 0;
	const { delays, options } = retryOptions();
	const controller = createReviewSaveController(() => {
		calls += 1;
		return Promise.reject(Object.assign(new Error("Vocabulary was not saved"), { status: 404 }));
	}, undefined, options);
	controller.submitAnswer(0, "word-1", { mode: "flashcard", rating: "easy" });
	await settle();
	assert.equal(calls, 1);
	assert.deepEqual(delays, []);
	assert.deepEqual(controller.getSnapshot(), { pending: 0, failed: 1 });
	assert.equal(controller.getQueuedCount(), 0);
});

test("a later successful save sends the queued reviews too", async () => {
	const calls = [];
	let online = false;
	const { options } = retryOptions();
	const controller = createReviewSaveController((wordId) => {
		calls.push(wordId);
		return online ? Promise.resolve({ _id: wordId }) : Promise.reject(offline());
	}, undefined, options);
	controller.submitAnswer(0, "word-1", { mode: "flashcard", rating: "easy" });
	await settle();
	assert.equal(controller.getQueuedCount(), 1);
	online = true;
	controller.submitAnswer(1, "word-2", { mode: "flashcard", rating: "easy" });
	await settle();
	assert.deepEqual(calls.slice(-2), ["word-2", "word-1"]);
	assert.deepEqual(controller.getSnapshot(), { pending: 0, failed: 0 });
	assert.equal(controller.getQueuedCount(), 0);
});

test("a new round resets the failed count while earlier queued reviews still get sent", async () => {
	let online = false;
	const sent = [];
	const { options } = retryOptions();
	const controller = createReviewSaveController((wordId) => {
		if (!online) return Promise.reject(offline());
		sent.push(wordId);
		return Promise.resolve({ _id: wordId });
	}, undefined, options);
	controller.submitAnswer(0, "word-1", { mode: "flashcard", rating: "again" });
	await settle();
	assert.equal(controller.getSnapshot().failed, 1);
	controller.resetAnswers();
	assert.deepEqual(controller.getSnapshot(), { pending: 0, failed: 0 });
	online = true;
	controller.retryQueued();
	await settle();
	assert.deepEqual(sent, ["word-1"]);
	assert.deepEqual(controller.getSnapshot(), { pending: 0, failed: 0 }, "an earlier round must not change this round's count");
});

for (const status of [408, 429]) {
	test(`a ${status} answer is retried like a server error`, async () => {
		let calls = 0;
		const { delays, options } = retryOptions();
		const controller = createReviewSaveController((wordId) => {
			calls += 1;
			return calls === 1
				? Promise.reject(Object.assign(new Error("Vocabulary was not saved"), { status }))
				: Promise.resolve({ _id: wordId });
		}, undefined, options);
		controller.submitAnswer(0, "word-1", { mode: "flashcard", rating: "easy" });
		await settle();
		assert.equal(calls, 2);
		assert.deepEqual(delays, [1000]);
		assert.deepEqual(controller.getSnapshot(), { pending: 0, failed: 0 });
	});
}

test("every resend carries the account that answered, even after a sign-in change", async () => {
	let activeUser = "account-a";
	let online = false;
	const owners = [];
	const { options } = retryOptions();
	const controller = createReviewSaveController((wordId, input, owner) => {
		owners.push(owner);
		return online ? Promise.resolve({ _id: wordId }) : Promise.reject(offline());
	}, undefined, { ...options, getOwner: () => activeUser });
	controller.submitAnswer(0, "word-1", { mode: "flashcard", rating: "easy" });
	await settle();
	activeUser = "account-b";
	online = true;
	controller.retryQueued();
	await settle();
	assert.deepEqual(new Set(owners), new Set(["account-a"]));
});

test("a queued review is never sent once another account is signed in", async () => {
	const cache = createResourceCache({ storage: () => null });
	cache.setActiveUserId("account-a");
	let requests = 0;
	let online = false;
	const mutate = createVocabularyMutationClient({ cache, request: async () => {
		requests += 1;
		if (!online) throw offline();
		return { ok: true, json: async () => ({ data: { updatedVocab: { _id: "word-1" } } }) };
	} });
	const { options } = retryOptions();
	const controller = createReviewSaveController(
		(wordId, input, owner) => mutate({ userId: owner, id: wordId, method: "POST", body: input, review: true }),
		undefined,
		{ ...options, getOwner: () => cache.captureActiveSession().userId },
	);
	controller.submitAnswer(0, "word-1", { mode: "flashcard", rating: "easy" });
	await settle();
	assert.equal(requests, 4, "account-a gets its normal retries");
	assert.equal(controller.getQueuedCount(), 1);

	cache.clearAllPrivate();
	cache.setActiveUserId("account-b");
	online = true;
	controller.retryQueued();
	await settle();
	assert.equal(requests, 4, "nothing is sent for account-b");
	assert.equal(controller.getQueuedCount(), 0, "the review is dropped, not retried forever");
	assert.equal(controller.getSnapshot().failed, 1);
});
