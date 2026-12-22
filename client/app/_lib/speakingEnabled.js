// Courses where the speaking practice is switched on. Kept small while the feature is being tried out.
const SPEAKING_LESSONS = new Set(["at-the-airport-v6", "at-the-airport-a2-v4"]);

export function isSpeakingEnabled(lessonId) {
	return SPEAKING_LESSONS.has(lessonId);
}
