import { getWordStatus, isReviewDue } from "./vocabulary.mjs";

export function normalizeWritingAnswer(value) {
	return value.toLowerCase().trim().replace(/\s+/g, " ").replace(/[’‘]/g, "'").replace(/[.!?,]+$/g, "").trim();
}

// Words per session a learner can pick; "all" studies every ready word at once.
export const PRACTICE_SIZES = [5, 10, 15, 30, "all"];
export const DEFAULT_PRACTICE_SIZE = 15;

export function practiceSize(value) {
	if (value === "all") return Infinity;
	return PRACTICE_SIZES.includes(Number(value)) ? Number(value) : DEFAULT_PRACTICE_SIZE;
}

export function selectPracticeSession(words, { dueOnly = false, now = new Date(), random = Math.random, size = DEFAULT_PRACTICE_SIZE } = {}) {
	const valid = words.filter(word => word.english?.trim() && word.vietnamese?.trim());
	const candidates = dueOnly
		? [...valid.filter(word => getWordStatus(word, now) !== "new" && isReviewDue(word, now)).sort((a, b) => new Date(a.nextReview) - new Date(b.nextReview)),
			...valid.filter(word => getWordStatus(word, now) === "new").slice(0, 5)]
		: valid;
	const selected = candidates.slice(0, size);
	for (let i = selected.length - 1; i > 0; i -= 1) {
		const j = Math.floor(random() * (i + 1));
		[selected[i], selected[j]] = [selected[j], selected[i]];
	}
	return selected;
}

export function makePracticeBatch(words, dueOnly, size) {
	const valid = words.filter(word => word.english?.trim() && word.vietnamese?.trim());
	const selected = selectPracticeSession(valid, { dueOnly, size });
	const ids = new Set(selected.map(word => word._id));
	return { selected, remaining: valid.filter(word => !ids.has(word._id)) };
}

// Nothing in the batch is due, so the session is extra practice and must not change review schedules.
export function isFreePractice(words, dueOnly, now = new Date()) {
	return !dueOnly && words.length > 0 && !words.some(word => isReviewDue(word, now));
}
