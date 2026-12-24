"use client";

import { CheckCircle2, Flame, Trophy, Zap } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useAuth } from "@/app/_contexts/AuthContext";
import { longestStudyStreak } from "@/app/_lib/studyHeatmap.mjs";
import { matchesWordStatus } from "@/app/_lib/vocabulary.mjs";
import { useLeaderboardResource, useStudyActivitiesResource, useVocabularyResource } from "@/app/_lib/useStudyResources";

// Four quick numbers above the activity heatmap. A value that has not loaded shows "—", never a guessed zero.
export default function ProfileStats() {
	const t = useTranslations("Profile");
	const locale = useLocale();
	const { user, loading: authLoading } = useAuth();
	const userId = user?._id || user?.id;
	const ready = !authLoading && Boolean(userId);
	// These three share cache keys with the header menu, the heatmap and the notebook, so most are already loaded.
	const { data: leaderboard } = useLeaderboardResource(userId, "all", "current", ready, 1);
	const { data: activities } = useStudyActivitiesResource(userId, !authLoading);
	const { data: words } = useVocabularyResource(userId, undefined, !authLoading);

	const level = leaderboard?.currentUser?.level;
	const stats = [
		{
			key: "xp",
			label: t("statTotalXp"),
			Icon: Zap,
			tone: "bg-amber-500/15 text-amber-500",
			value: user ? (user.totalXp ?? 0).toLocaleString(locale) : null,
		},
		{
			key: "level",
			label: t("statLevel"),
			Icon: Trophy,
			tone: "bg-teal-500/15 text-teal-500",
			value: Number.isFinite(level) ? level.toLocaleString(locale) : null,
		},
		{
			key: "streak",
			label: t("statLongestStreak"),
			Icon: Flame,
			tone: "bg-orange-500/15 text-orange-500",
			value: Array.isArray(activities) ? t("statDays", { count: longestStudyStreak(activities) }) : null,
		},
		{
			key: "mastered",
			label: t("statMastered"),
			Icon: CheckCircle2,
			tone: "bg-emerald-500/15 text-emerald-500",
			value: Array.isArray(words) ? words.filter(word => matchesWordStatus(word, "mastered")).length.toLocaleString(locale) : null,
		},
	];

	return (
		<section aria-label={t("statsLabel")} className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4 max-sm:gap-2">
			{stats.map(({ key, label, Icon, tone, value }) => (
				<div key={key} className="flex min-w-0 items-center gap-4 rounded-2xl border border-b-4 border-slate-800 bg-slate-900/60 px-5 py-5 max-sm:gap-2.5 max-sm:p-3">
					<span aria-hidden="true" className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl max-sm:h-9 max-sm:w-9 ${tone}`}>
						<Icon size={20} />
					</span>
					<div className="min-w-0">
						<p className="truncate text-xl font-bold leading-tight text-white max-sm:text-lg">{value ?? "—"}</p>
						<p className="mt-1 text-xs leading-tight text-slate-400">{label}</p>
					</div>
				</div>
			))}
		</section>
	);
}
