// Waits before the 1st, 2nd and 3rd automatic retry.
export const REVIEW_RETRY_DELAYS_MS = [1000, 2000, 4000];

// A dropped connection (fetch rejects with TypeError), a timeout (408), rate limiting (429)
// or a server error is worth retrying. Other 4xx answers and session changes would fail again.
export function isRetryableReviewError(error) {
	const status = error?.status;
	return error instanceof TypeError || status === 408 || status === 429 || (Number.isInteger(status) && status >= 500);
}

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

export function createReviewSaveController(sendReview, onSaved = () => {}, { retryDelays = REVIEW_RETRY_DELAYS_MS, wait = sleep, getOwner = () => undefined } = {}) {
	let snapshot = { pending: 0, failed: 0 };
	const listeners = new Set();
	const savedListeners = new Set();
	const submitted = new Set();
	const retryAttempts = new Map();
	// Reviews that still failed after every retry; sent again later with the same reviewId.
	const queue = [];
	// Each review round counts its own failures.
	let round = 0;

	function update(changes) {
		snapshot = { ...snapshot, ...changes };
		listeners.forEach((listener) => listener());
	}

	async function deliver(job) {
		for (let attempt = 0; ; attempt += 1) {
			try {
				return { ok: true, word: await sendReview(job.wordId, job.input, job.owner) };
			} catch (error) {
				if (!isRetryableReviewError(error)) return { ok: false, retryable: false };
				if (attempt >= retryDelays.length) return { ok: false, retryable: true };
				await wait(retryDelays[attempt]);
			}
		}
	}

	function run(job) {
		update({ pending: snapshot.pending + 1 });
		void deliver(job).then(result => {
			const inRound = job.round === round;
			if (result.ok) {
				for (const listener of [onSaved, ...savedListeners]) {
					try { listener(job.wordId, result.word, job.input); } catch { /* UI callbacks cannot change save status. */ }
				}
				update({ pending: snapshot.pending - 1, ...(job.counted && inRound ? { failed: snapshot.failed - 1 } : {}) });
				// The connection works again, so try the waiting reviews too.
				retryQueued();
				return;
			}
			const countNow = !job.counted && inRound;
			job.counted = true;
			if (result.retryable) queue.push(job);
			update({ pending: snapshot.pending - 1, ...(countNow ? { failed: snapshot.failed + 1 } : {}) });
		});
	}

	function save(wordId, input) {
		// The reviewId and the account are fixed here, so every resend is the same server event
		// and is never sent for whoever signs in later.
		run({ wordId, input: { ...input, reviewId: crypto.randomUUID() }, owner: getOwner(), round, counted: false });
	}

	function retryQueued() {
		for (const job of queue.splice(0)) run(job);
	}

	return {
		getSnapshot: () => snapshot,
		getQueuedCount: () => queue.length,
		retryQueued,
		subscribeSaved(listener) {
			savedListeners.add(listener);
			return () => savedListeners.delete(listener);
		},
		subscribe(listener) {
			listeners.add(listener);
			return () => listeners.delete(listener);
		},
		resetAnswers() {
			submitted.clear();
			retryAttempts.clear();
			// A new round starts with a clean notice; queued reviews keep retrying.
			round += 1;
			if (snapshot.failed !== 0) update({ failed: 0 });
		},
		submitAnswer(index, wordId, input) {
			if (submitted.has(index)) return false;
			submitted.add(index);
			save(wordId, input);
			return true;
		},
		submitRetryAnswer(index, wordId, input, correct) {
			const attempt = retryAttempts.get(index);
			if (attempt?.complete) return { accepted: false, advance: false, firstAttempt: false };
			const firstAttempt = !attempt;
			if (firstAttempt) {
				retryAttempts.set(index, { complete: correct });
				save(wordId, input);
			} else if (correct) {
				attempt.complete = true;
			}
			return { accepted: true, advance: correct, firstAttempt };
		},
	};
}

export function isReviewCompletionReady(finished, pending) {
	return finished && pending === 0;
}
