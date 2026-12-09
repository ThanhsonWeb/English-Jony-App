import { reviewInterval } from "./reviewInterval.mjs";

// Short banner text about the next review: "Review again in N hours/days".
export function reviewScheduleLabel({ feedback, practiceMode, schedule, word, pending, failed, t, locale }) {
	if (!feedback) return "";
	if (!feedback.firstAttempt || practiceMode) return t("quiz.scheduleUnchanged");
	if (schedule?.wordId !== word._id) return !pending && failed ? t("quiz.scheduleUnavailable") : "";
	if (word.nextReview && new Date(schedule.nextReview).getTime() === new Date(word.nextReview).getTime()) return t("quiz.scheduleUnchanged");
	const interval = reviewInterval(schedule.nextReview, schedule.lastReviewedAt);
	if (!interval) return t("quiz.scheduleAt", { date: new Date(schedule.nextReview).toLocaleString(locale) });
	return t(interval.unit === "hours" ? "writing.scheduleHours" : "writing.scheduleDays", { count: interval.count });
}
