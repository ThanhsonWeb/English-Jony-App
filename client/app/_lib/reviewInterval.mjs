const HOUR = 3600000;
const DAY = 24 * HOUR;

// Turns a saved SRS schedule into a short "review again in N hours/days" interval.
export function reviewInterval(nextReview, lastReviewedAt, now = Date.now()) {
	const next = new Date(nextReview).getTime();
	const from = lastReviewedAt ? new Date(lastReviewedAt).getTime() : now;
	if (!Number.isFinite(next) || !Number.isFinite(from)) return null;
	const span = Math.max(0, next - from);
	if (span < DAY) return { unit: "hours", count: Math.max(1, Math.round(span / HOUR)) };
	return { unit: "days", count: Math.max(1, Math.round(span / DAY)) };
}
