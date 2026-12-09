export const CORRECT_FEEDBACK_DURATION = 3000;

export function startCorrectFeedbackTimer(onTick, onFinish, timers = globalThis) {
	const ids = [
		timers.setTimeout(() => onTick(2), 1000),
		timers.setTimeout(() => onTick(1), 2000),
		timers.setTimeout(onFinish, CORRECT_FEEDBACK_DURATION),
	];
	return () => ids.forEach(id => timers.clearTimeout(id));
}
