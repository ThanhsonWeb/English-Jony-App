"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { Link } from "@/i18n/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useAuth } from "@/app/_contexts/AuthContext";
import { useLeaderboardResource } from "@/app/_lib/useStudyResources";
import { resolveAvatarUrl } from "@/app/_lib/resolveAvatarUrl";
import { Award, Check, Flame, Info, Medal, Star, Trophy, X } from "lucide-react";
import styles from "../rank.module.css";
import RankGuestView from "./RankGuestView";

function RankAvatar({ user, large = false }) {
	const [failedAvatarUrls, setFailedAvatarUrls] = useState([]);
	const avatarUrl = resolveAvatarUrl(user, failedAvatarUrls);
	const initials = user.name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join("").toUpperCase() || "?";
	return (
		<span className={`${styles.avatar} ${large ? styles.avatarLarge : ""}`} data-tone="cyan">
			{avatarUrl ? (
				<Image src={avatarUrl} alt="" fill unoptimized onError={() => setFailedAvatarUrls((urls) => [...urls, avatarUrl])} sizes={large ? "88px" : "38px"} />
			) : <span aria-hidden="true">{initials}</span>}
		</span>
	);
}

function RankTopCard({ user, t, format, onOpenProfile }) {
	const metal = user.rank === 1 ? "gold" : user.rank === 2 ? "silver" : "bronze";
	const [medalError, setMedalError] = useState(false);
	return (
		<article className={`${styles.topCard} ${user.rank === 1 ? styles.winner : ""}`} data-medal={metal} aria-label={t("rankedUser", { rank: user.rank, name: user.name })}>
			<span className={styles.compactMedal} aria-hidden="true">{medalError ? <Medal size={24} /> : <Image src={`/icons/rank/medal-${user.rank}.webp`} width={28} height={28} alt="" unoptimized onError={() => setMedalError(true)} />}</span>
			{user.isCurrentUser ? <><RankAvatar user={user} large /><h3>{user.name}</h3></> :
				<button type="button" className={styles.topProfileTrigger}
					aria-label={t("viewProfile", { name: user.name })}
					onClick={(event) => onOpenProfile(user, event)}>
					<RankAvatar user={user} large /><h3>{user.name}</h3>
				</button>}
			<div className={styles.topStats}>
				<strong>{format(user.periodXp)} KN</strong>
				<span className={styles.rowLevel}>Lv. {user.level}</span>
			</div>
		</article>
	);
}

function LeaderboardRow({ user, t, format, onOpenProfile }) {
	return (
		<tr className={`${styles.leaderboardRow} ${user.isCurrentUser ? styles.currentUser : ""}`} aria-current={user.isCurrentUser ? "true" : undefined}>
			<td className={styles.rankNumber}>{user.rank == null ? "—" : `#${user.rank}`}</td>
			<th scope="row"><div className={styles.rowUser}>
				{user.isCurrentUser ? <><RankAvatar user={user} /><span className={styles.userName}>{user.name}</span></> :
					<button type="button" className={styles.profileTrigger}
						aria-label={t("viewProfile", { name: user.name })}
						onClick={(event) => onOpenProfile(user, event)}>
						<RankAvatar user={user} /><span className={styles.userName}>{user.name}</span>
					</button>}
				<span className={styles.rowLevel}>Lv. {user.level}</span>
				{user.isCurrentUser && <span className={styles.youBadge}>{t("you")}</span>}
			</div></th>
			<td className={styles.rowKn}>{format(user.periodXp)} KN</td>
		</tr>
	);
}

function RankProfilePopup({ selectedUser, onClose, t, format }) {
	const closeRef = useRef(null);
	const closeTimerRef = useRef(null);
	const [closing, setClosing] = useState(false);
	const [requestId, setRequestId] = useState(0);
	const [request, setRequest] = useState({ status: "loading", profile: null });
	const requestClose = useCallback(() => {
		if (closeTimerRef.current) return;
		if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
			onClose();
			return;
		}
		setClosing(true);
		closeTimerRef.current = window.setTimeout(onClose, 200);
	}, [onClose]);
	useEffect(() => () => window.clearTimeout(closeTimerRef.current), []);

	useEffect(() => {
		const controller = new AbortController();
		async function load() {
			try {
				const response = await fetch(`/api/v1/leaderboard/users/${selectedUser.id}?period=all`, {
					credentials: "include", cache: "no-store", signal: controller.signal,
				});
				if (!response.ok) throw new Error("loadError");
				const profile = (await response.json()).data?.profile;
				if (profile?.id !== selectedUser.id) throw new Error("loadError");
				setRequest({ status: "ready", profile });
			} catch {
				if (!controller.signal.aborted) setRequest({ status: "error", profile: null });
			}
		}
		void load();
		return () => controller.abort();
	}, [selectedUser.id, requestId]);

	useEffect(() => {
		const oldOverflow = document.body.style.overflow;
		document.body.style.overflow = "hidden";
		closeRef.current?.focus();
		function onKeyDown(event) {
			if (event.key === "Escape") requestClose();
		}
		window.addEventListener("keydown", onKeyDown);
		return () => {
			document.body.style.overflow = oldOverflow;
			window.removeEventListener("keydown", onKeyDown);
		};
	}, [requestClose]);

	const profile = request.profile;
	return createPortal(
		<div className={styles.profileBackdrop} data-closing={closing || undefined} onClick={(event) => {
			if (event.target === event.currentTarget) requestClose();
		}}>
			<section role="dialog" aria-modal="true" aria-labelledby="rank-profile-title" className={styles.profileDialog}>
				<button ref={closeRef} type="button" className={styles.profileClose}
					aria-label={t("closeProfile")} onClick={requestClose}><X size={20} /></button>
				<div className={styles.profileBanner} aria-hidden="true" />
				<p className={styles.profileEyebrow}>{t("profileTitle")}</p>
				<div className={styles.profileIdentity}>
					<RankAvatar user={profile || selectedUser} large />
					<div className={styles.profileName}>
						<h2 id="rank-profile-title">{profile?.name || selectedUser.name}</h2>
						<span className={styles.profileLevel}>Lv. {profile?.level ?? selectedUser.level}</span>
					</div>
				</div>
				{request.status === "loading" && <p className={styles.profileStatus} role="status">{t("profileLoading")}</p>}
				{request.status === "error" && <div className={styles.profileStatus} role="alert">
					<p>{t("profileError")}</p>
					<button type="button" onClick={() => { setRequest({ status: "loading", profile: null }); setRequestId((id) => id + 1); }}>{t("retry")}</button>
				</div>}
				{profile && <dl className={styles.profileStats}>
					<div className={styles.profileHighlight}><dt><Trophy size={15} aria-hidden="true" />{t("currentRank")} · {t("allTime")}</dt><dd>{profile.rank === null ? t("unranked") : `#${profile.rank}`}</dd></div>
					<div className={styles.profileHighlight}><dt><Star size={15} aria-hidden="true" />{t("totalKn")}</dt><dd>{format(profile.lifetimeXp)} KN</dd></div>
					<div><dt><Award size={15} aria-hidden="true" />{t("level")}</dt><dd>Lv. {profile.level}</dd></div>
					<div><dt><Flame size={15} aria-hidden="true" />{t("streakTitle")}</dt><dd>{t("days", { count: profile.streakDays })}</dd></div>
				</dl>}
			</section>
		</div>, document.body,
	);
}

export default function RankDashboard() {
	const t = useTranslations("Rank");
	const locale = useLocale();
	const { user: signedInUser, loading: authLoading } = useAuth();
	const [period, setPeriod] = useState("all");
	const [limit, setLimit] = useState(15);
	const [selectedUser, setSelectedUser] = useState(null);
	const openerRef = useRef(null);
	// Phones keep the points guide behind the info button.
	const [showPoints, setShowPoints] = useState(false);
	const { data, error: loadError, loading: queryLoading, refresh } = useLeaderboardResource(
		signedInUser?._id || signedInUser?.id, period, "current", !authLoading && Boolean(signedInUser), limit,
	);
	const loading = authLoading || queryLoading;
	const error = data === undefined && loadError ? (loadError.message === "signIn" ? "signIn" : "loadError") : null;
	const withCurrentAvatar = profile => profile?.isCurrentUser && signedInUser
		? { ...profile, avatar: signedInUser.avatar || profile.avatar, photo: signedInUser.photo || profile.photo }
		: profile;
	const leaderboard = (data?.leaderboard ?? []).map(withCurrentAvatar);
	const currentUser = withCurrentAvatar(data?.currentUser);
	const podiumIds = new Set(leaderboard.slice(0, 3).map(user => user.id));
	const rows = leaderboard.slice(3);
	// Keep a personal row for users outside the visible ranking and unranked users.
	if (currentUser && !podiumIds.has(currentUser.id) && !rows.some(user => user.id === currentUser.id)) rows.push(currentUser);

	const format = value => new Intl.NumberFormat(locale).format(value);
	const activePeriod = t(period === "all" ? "allTime" : "thisMonth");

	function openProfile(user, event) {
		openerRef.current = event.currentTarget;
		setSelectedUser(user);
	}

	const closeProfile = useCallback(() => {
		setSelectedUser(null);
		requestAnimationFrame(() => openerRef.current?.focus());
	}, []);
	const pageHeader = (
		<header className={styles.pageHeader} data-guest={!authLoading && !signedInUser ? "true" : undefined}>
			<div className={styles.heading}>
				<h1><Image src="/icons/nav/leaderboard.webp" width={38} height={38} alt="" />{t("title")}</h1>
			</div>
			{signedInUser && <button type="button" className={styles.pointsToggle} aria-label={t("pointsGuideTitle")} aria-expanded={showPoints} aria-controls="rank-points" onClick={() => setShowPoints(open => !open)}><Info size={20} aria-hidden="true" /></button>}
			{signedInUser ? <div className={styles.periodSwitch} role="group" aria-label={t("periodLabel")}>
				{["month", "all"].map(value => <button key={value} type="button" aria-pressed={period === value} onClick={() => { setPeriod(value); setLimit(15); }}>{t(value === "all" ? "allTimeShort" : "month")}</button>)}
			</div> : null}
		</header>
	);

	return (
		<main className={styles.page}>
			<div className={styles.container}>
				{pageHeader}

				{authLoading ? (
					<p className={styles.statusMessage} role="status">{t("loading")}</p>
				) : !signedInUser ? (
					<RankGuestView t={t} />
				) : <>

				<div aria-live="polite" aria-busy={loading}>
					{loading && <p className={styles.statusMessage} role="status">{t("loading")}</p>}
					{error && <div className={styles.statusMessage} role="alert"><p>{t(error)}</p><button type="button" onClick={() => void refresh(true).catch(() => {})}>{t("retry")}</button></div>}
					{data && leaderboard.length === 0 && <p className={styles.statusMessage}>{t(period === "all" ? "emptyAllTime" : "empty")}</p>}
					{currentUser && <p className="sr-only">{t("results", { period: activePeriod, rank: currentUser.rank ?? t("unranked") })}</p>}
				</div>

				<div className={styles.raceLayout}>
				<div className={styles.raceMain}>
				<section aria-label={t("topThree")} className={styles.podium}>
					{[leaderboard[1], leaderboard[0], leaderboard[2]].filter(Boolean).map(user => <RankTopCard key={user.id} user={user} t={t} format={format} onOpenProfile={openProfile} />)}
				</section>

				<section aria-label={t("leaderboard")} className={styles.leaderboardPanel}>
					<table className={styles.leaderboard}>
						<caption className="sr-only">{t("leaderboard")} — {activePeriod}</caption>
						<thead><tr><th scope="col">#</th><th scope="col">{t("user")}</th><th scope="col">{t(period === "all" ? "totalKn" : "monthKn")}</th></tr></thead>
						<tbody>{rows.map(user => <LeaderboardRow key={user.id} user={user} t={t} format={format} onOpenProfile={openProfile} />)}</tbody>
					</table>
					{data && leaderboard.length < data.totalRanked && limit < 100 && (
						<div className={styles.loadMore}>
							<button type="button" disabled={loading} onClick={() => setLimit(current => Math.min(current + 10, 100))}>{t("showMore")}</button>
						</div>
					)}
				</section>
				</div>
				<aside className={styles.sideColumn}>
				<section className={`${styles.sideCard} ${styles.studyCard}`} aria-labelledby="rank-study-title">
					<h2 id="rank-study-title">{t("studyGoalTitle")}</h2>
					<p className={styles.streakCount}><Flame size={22} aria-hidden="true" />{currentUser ? t("days", { count: currentUser.streakDays }) : "—"}</p>
					<ul className={styles.studyDays} aria-label={t("studyWeek")}>
						{t.raw("weekdays").map((day, index) => {
							const completed = currentUser?.completedWeekdays?.[index];
							return <li key={day} aria-label={`${day}: ${t(currentUser ? (completed ? "completed" : "notCompleted") : "unavailable")}`}>
								<span className={completed ? styles.studyDayComplete : styles.studyDayPending}>{completed ? <Check size={15} strokeWidth={3} aria-hidden="true" /> : <span aria-hidden="true">—</span>}</span>
								<span>{day}</span>
							</li>;
						})}
					</ul>
					<p className={styles.dailyXpUnavailable}>{t("dailyXpUnavailable")}</p>
					<Link href="/dialogue" className={styles.studyAction} aria-label={t("practiceForXp")}><span className={styles.studyActionFull}>{t("practiceForXp")}</span><span className={styles.studyActionShort}>{t("studyShort")}</span> <span aria-hidden="true">→</span></Link>
				</section>
				<section id="rank-points" className={`${styles.sideCard} ${styles.pointsCard}`} data-open={showPoints} aria-labelledby="rank-points-title">
					<h2 id="rank-points-title">{t("pointsGuideTitle")}</h2>
					<ul className={styles.pointsGuide}>
						{[["pointsDialogue", 20], ["pointsQuiz", 10], ["pointsFlashcard", 5], ["pointsSpeaking", 10]].map(([key, points]) => <li key={key}><span>{t(key)}</span><strong className={styles.pointsBadge}>{t("pointsBadge", { points })}</strong></li>)}
					</ul>
					<p className={styles.pointsNote}>{t("pointsLimit")}</p>
				</section>
				</aside>
                </div>
				</>}
			</div>
			{signedInUser && selectedUser && <RankProfilePopup key={selectedUser.id} selectedUser={selectedUser}
				onClose={closeProfile} t={t} format={format} />}
		</main>
	);
}
