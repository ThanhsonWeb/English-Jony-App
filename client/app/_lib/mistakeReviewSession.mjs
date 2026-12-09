export function createMistakeReviewSession(totalWords) {
	const queue = Array.from({ length: totalWords }, (_, index) => index);
	const retries = new Map();
	let completed = 0;
	let waitingForContinue = false;

	function snapshot() {
		const currentIndex = queue[0] ?? 0;
		return {
			phase: retries.has(currentIndex) ? "mistakes" : "main",
			currentIndex,
			waitingForContinue,
			finished: queue.length === 0,
			current: completed + 1,
			total: completed + queue.length,
			remaining: queue.length,
			mistakesRemaining: queue.filter(index => retries.has(index)).length,
		};
	}

	return {
		getSnapshot: snapshot,
		answer(correct) {
			if (!queue.length || waitingForContinue) return { accepted: false, state: snapshot() };
			if (correct) {
				queue.shift();
				completed += 1;
			} else {
				waitingForContinue = true;
			}
			return { accepted: true, state: snapshot() };
		},
		continueAfterWrong() {
			if (!waitingForContinue) return { accepted: false, state: snapshot() };
			const index = queue.shift();
			const count = retries.get(index) || 0;
			if (count < 2) {
				retries.set(index, count + 1);
				queue.push(index);
			}
			completed += 1;
			waitingForContinue = false;
			return { accepted: true, state: snapshot() };
		},
	};
}
