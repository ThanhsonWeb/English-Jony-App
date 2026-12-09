export function createMistakeReviewSession(totalWords) {
	const queue = Array.from({ length: totalWords }, (_, index) => index);
	const firstPass = new Set();
	let completed = 0;
	let waitingForContinue = false;

	function snapshot() {
		const currentIndex = queue[0] ?? 0;
		return {
			phase: "main",
			currentIndex,
			waitingForContinue,
			finished: queue.length === 0,
			current: completed + 1,
			total: completed + queue.length,
			remaining: queue.length,
			mistakesRemaining: 0,
			originalTotal: totalWords,
			firstPassDone: firstPass.size,
		};
	}

	return {
		getSnapshot: snapshot,
		answer(correct) {
			if (!queue.length || waitingForContinue) return { accepted: false, state: snapshot() };
			if (correct) {
				firstPass.add(queue[0]);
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
			firstPass.add(index);
			completed += 1;
			waitingForContinue = false;
			return { accepted: true, state: snapshot() };
		},
	};
}
