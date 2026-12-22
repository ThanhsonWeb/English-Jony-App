import { matchesWordStatus, selectReviewWords } from "./vocabulary.mjs";
import { lessonData } from "../[locale]/(main)/dialogue/_data/lessonData.js";
import { getCourseCategory, matchesCourseCategory } from "./dialogue/catalogueCategories.mjs";

export function sourceKey(word) {
	const source = word.source;
	// A word the learner added themselves sits in the topic they picked, or in "my words" when none.
	if (!source?.lessonId) return word.category || "custom";
	const course = lessonData[source.lessonId];
	if (!course) return "other";
	// Same grouping as the dialogue catalogue: every dialogue that is not about travel belongs to "daily life".
	if (course.contentType !== "story") return matchesCourseCategory(course, "travel") ? "travel" : "daily";
	return getCourseCategory(course);
}

export function filterReviewWords(words, { status, lessonId, dialogueId, sourceType, category } = {}) {
	return words.filter((word) => {
		if (!matchesWordStatus(word, status)) return false;
		if (sourceType === "custom") return sourceKey(word) === "custom";
		if (category) return sourceKey(word) === category;
		if (lessonId && dialogueId) return word.source?.lessonId === lessonId && word.source?.dialogueId === dialogueId;
		return true;
	});
}

export function selectFilteredReviewWords(words, options, filters) {
	const hasFilter = (filters.status && filters.status !== "all") || filters.sourceType === "custom" || filters.category || (filters.lessonId && filters.dialogueId);
	if (!hasFilter) return null;
	return filterReviewWords(words, filters).filter((word) => word.english?.trim() && word.vietnamese?.trim());
}

export function practiceCandidates(words, { topicId, dueOnly, filters }) {
	const effectiveFilters = dueOnly && filters.status === "review" ? { ...filters, status: "all" } : filters;
	const filtered = selectFilteredReviewWords(words, {}, effectiveFilters);
	if (filtered) return filtered;
	if (dueOnly) return words;
	return selectReviewWords(words, { global: !topicId });
}
