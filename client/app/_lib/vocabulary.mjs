import { resourceCache } from "./resourceCache.mjs";
import { vietnamStudyDay } from "./studyHeatmap.mjs";

export const vocabularyKey = topicId => topicId ? `vocab:topic:${topicId}` : "vocab:all";

export function loadVocabulary(userId, topicId) {
	return resourceCache.load(userId, vocabularyKey(topicId), () => fetchVocabulary(topicId),
		{ persist: true, staleTime: 30_000 });
}

// Apply a server-confirmed mutation to every affected cached list.
export function cacheVocabularyChange(userId, { word, id, topicId, remove = false }, cache = resourceCache) {
	if (!userId) return;
	const targetId = id || word?._id;
	if (!targetId || (!remove && !word?._id)) { cache.invalidatePrefix(userId, "vocab:"); return; }
	const resolvedTopic = word && Object.hasOwn(word, "topic") ? word.topic?._id || word.topic : topicId;
	const affectedKeys = new Set([vocabularyKey(), ...cache.keys(userId, "vocab:topic:"),
		topicId && vocabularyKey(topicId), resolvedTopic && vocabularyKey(resolvedTopic)].filter(Boolean));
	for (const key of affectedKeys) {
		const current = cache.read(userId, key, true).data;
		if (!Array.isArray(current)) { cache.invalidate(userId, key); continue; }
		const exists = current.some(item => item._id === targetId);
		const belongsHere = key === vocabularyKey() || (resolvedTopic && key === vocabularyKey(resolvedTopic));
		if (!exists && (remove || !belongsHere)) continue;
		const next = remove || !belongsHere ? current.filter(item => item._id !== targetId)
			: exists ? current.map(item => item._id === targetId ? word : item)
			: [word, ...current];
		cache.write(userId, key, next, { persist: true });
	}
}

function hasBeenReviewed(word) {
	if ((word.reviewCount || 0) > 0) return true;
	if (word.lastReviewedAt !== undefined) {
		return (
			word.lastReviewedAt !== null &&
			Number.isFinite(new Date(word.lastReviewedAt).getTime())
		);
	}
	// Older Again reviews lack lastReviewedAt, but schedule at least one hour
	// after creation. New words' default nextReview is their creation time.
	if (!word.createdAt || !word.nextReview || word.learningLevel !== 0 || word.status === true) {
		return false;
	}
	return (
		new Date(word.nextReview).getTime() - new Date(word.createdAt).getTime() >= 60 * 60 * 1000
	);
}

// Same rules as the server (server/services/vocabularyReview.js):
// never-reviewed words are always due; just-forgotten words (no success
// streak) are due at their exact retry time; others from Vietnam midnight.
export function isReviewDue(word, now = new Date()) {
	if (!hasBeenReviewed(word)) return true;
	const next = word.nextReview ? new Date(word.nextReview) : null;
	if (!next || !Number.isFinite(next.getTime())) return false;
	if ((word.reviewCount || 0) === 0) return next <= now;
	return vietnamStudyDay(next) <= vietnamStudyDay(now);
}

// "review" lists every due word, including new ones; other statuses are exclusive.
export function matchesWordStatus(word, status, now = new Date()) {
	if (!status || status === "all") return true;
	if (status === "review") return isReviewDue(word, now);
	return getWordStatus(word, now) === status;
}

export function getWordStatus(word, now = new Date()) {
	if (!hasBeenReviewed(word)) return "new";
	if (isReviewDue(word, now)) return "review";
	if (word.status === true) return "mastered";
	return "learning";
}

export function selectReviewWords(
	words,
	{ global = false, dueOnly = false, now = new Date() } = {},
) {
	const valid = words.filter(
		(word) => word.english?.trim() && word.vietnamese?.trim(),
	);
	const priority = { review: 0, learning: 1, new: 2 };
	const byPriority = (a, b) =>
		priority[getWordStatus(a, now)] - priority[getWordStatus(b, now)];
	// Due words already reviewed come before new ones.
	if (dueOnly || !global) return valid.filter((word) => isReviewDue(word, now)).sort(byPriority);
	return valid
		.filter((word) => getWordStatus(word, now) !== "mastered")
		.sort(byPriority);
}

export async function fetchVocabulary(topicId, signal) {
	const response = await fetch(
		`/api/v1/vocab${topicId ? `?topic=${encodeURIComponent(topicId)}` : ""}`,
		{ credentials: "include", signal, cache: "no-store" },
	);
	if (!response.ok)
		throw new Error(response.status === 401 ? "unauthorized" : "loadError");
	return (await response.json()).data.vocabularies;
}

export function speakWord(english) {
	if (!("speechSynthesis" in window)) return false;
	window.speechSynthesis.cancel();
	const utterance = new SpeechSynthesisUtterance(english);
	utterance.lang = "en-US";
	window.speechSynthesis.speak(utterance);
	return true;
}
