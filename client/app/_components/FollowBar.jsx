"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { UserCheck, UserPlus } from "lucide-react";

// Follower counts, plus a follow button on other people's profiles (pass their name).
export default function FollowBar({ userId, name, className = "" }) {
	const t = useTranslations("Follow");
	const [stats, setStats] = useState(null);
	const [status, setStatus] = useState("loading");
	const url = `/api/v1/leaderboard/users/${userId}/follow`;

	useEffect(() => {
		const controller = new AbortController();
		fetch(url, { credentials: "include", cache: "no-store", signal: controller.signal })
			.then(async (response) => {
				if (!response.ok) throw new Error("loadError");
				setStats((await response.json()).data);
				setStatus("ready");
			})
			.catch(() => { if (!controller.signal.aborted) setStatus("hidden"); });
		return () => controller.abort();
	}, [url]);

	async function toggle() {
		if (status === "saving") return;
		setStatus("saving");
		try {
			const response = await fetch(url, { method: stats.isFollowing ? "DELETE" : "PUT", credentials: "include" });
			if (!response.ok) throw new Error("saveError");
			setStats((await response.json()).data);
			setStatus("ready");
		} catch {
			setStatus("saveError");
		}
	}

	// The profile is still useful without these numbers, so a failed load just leaves them out.
	if (status === "hidden") return null;
	const Icon = stats?.isFollowing ? UserCheck : UserPlus;
	const strong = (text) => <strong className="font-bold text-main">{text}</strong>;
	return (
		<div className={className}>
			<div className={`flex flex-col gap-3 text-sm text-secondary ${name ? "min-h-19" : "min-h-5"}`}>
				{stats && <p className="flex flex-wrap gap-x-4 gap-y-1">
					<span>{t.rich("followers", { count: stats.followers, b: strong })}</span>
					<span>{t.rich("following", { count: stats.following, b: strong })}</span>
				</p>}
				{stats && name && (
					<button
						type="button"
						aria-pressed={stats.isFollowing}
						aria-label={t("followUser", { name })}
						disabled={status === "saving"}
						onClick={toggle}
						className={`flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border px-4 font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 disabled:cursor-wait disabled:opacity-60 ${stats.isFollowing ? "border-app bg-surface-muted text-main hover:bg-hover" : "border-transparent bg-primary text-white hover:bg-primary-hover"}`}
					>
						<Icon size={16} aria-hidden="true" />{t(stats.isFollowing ? "isFollowing" : "follow")}
					</button>
				)}
			</div>
			{status === "saveError" && <p role="alert" className="mt-2 text-sm text-red-500">{t("saveError")}</p>}
		</div>
	);
}
