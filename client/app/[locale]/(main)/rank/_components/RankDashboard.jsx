"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { Link } from "@/i18n/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useAuth } from "@/app/_contexts/AuthContext";
import { useLeaderboardResource, useLearnerGoalsResource } from "@/app/_lib/useStudyResources";
import ProBadge from "@/app/_components/ProBadge";
import AvatarZoom from "@/app/_components/AvatarZoom";
import FollowBar from "@/app/_components/FollowBar";
import { resolveAvatarUrl } from "@/app/_lib/resolveAvatarUrl";
import { Award, Check, ChevronRight, Droplet, Flame, Medal, Star, Trophy, X } from "lucide-react";
import styles from "../rank.module.css";
import RankGuestView from "./RankGuestView";
import StudyTree from "./StudyTree";

function RankAvatar({ user, large = false, zoomable = false }) {
	const [failedAvatarUrls, setFailedAvatarUrls] = useState([]);
	const avatarUrl = resolveAvatarUrl(user, failedAvatarUrls);
	const initials = user.name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join("").toUpperCase() || "?";
	const avatar = (
		<span className={`${styles.avatar} ${large ? styles.avatarLarge : ""}`} data-tone="cyan">
			{avatarUrl ? (
				<Image src={avatarUrl} alt="" fill unoptimized onError={() => setFailedAvatarUrls((urls) => [...urls, avatarUrl])} sizes={large ? "88px" : "38px"} />
			) : <span aria-hidden="true">{initials}</span>}
		</span>
	);
	return zoomable && avatarUrl ? <AvatarZoom url={avatarUrl} name={user.name}>{avatar}</AvatarZoom> : avatar;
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
				{user.isPro && <ProBadge />}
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
				{user.isPro && <ProBadge />}
				{user.isCurrentUser && <span className={styles.youBadge}>{t("you")}</span>}
			</div></th>
			<td className={styles.rowKn}>{format(user.periodXp)} KN</td>
		</tr>
	);
}

// The next step up: how much XP the learner needs to pass the person just above.
function RankChase({ currentUser, leaderboard, t, format }) {
	const mine = currentUser.periodXp;
	const { rank } = currentUser;
	// Outside the loaded rows, aim for the last one shown instead.
	const inList = rank != null && rank <= leaderboard.length + 1;
	const target = rank == null || rank === 1 ? null : leaderboard[(inList ? rank - 1 : leaderboard.length) - 1];
	// XP comes in steps of 5, and a tie is not enough to pass.
	const need = target ? (Math.floor(Math.max(target.periodXp - mine, 0) / 5) + 1) * 5 : 0;
	const rich = { b: chunks => <b>{chunks}</b> };
	const title = rank === 1 ? t("chaseFirst")
		: !target ? t("chaseStart")
			: inList ? t.rich("chaseNext", { ...rich, kn: format(need), name: target.name })
				: t.rich("chaseTop", { ...rich, kn: format(need), top: target.rank });
	// A small gap is quickest to close with words the learner already has.
	const reviewWords = Boolean(target) && need <= 200;
	const hint = rank === 1 ? t("chaseFirstHint")
		: !target ? t("chaseStartHint")
			: reviewWords ? t("chaseHint", { rank, count: Math.ceil(need / 10) })
				: t("chaseRank", { rank });
	return (
		<section className={styles.chaseCard} aria-labelledby="rank-chase-title">
			<h2 id="rank-chase-title"><span aria-hidden="true">{rank === 1 ? "👑" : "🔥"} </span>{title}</h2>
			{target && <progress className={styles.chaseProgress} value={mine} max={mine + need} aria-labelledby="rank-chase-title" />}
			<div className={styles.chaseFooter}>
				<p>{hint}</p>
				<Link href={reviewWords ? "/wordlist" : "/dialogue"} className={styles.chaseAction}>{t(reviewWords ? "chaseReview" : "chaseStudy")}<ChevronRight size={16} aria-hidden="true" /></Link>
			</div>
		</section>
	);
}

// The server picks three of these each day. `xp` is what new material earns at least
// (20 per exercise, 5 per word, 10 per sentence); adding words earns none.
const QUEST_TYPES = {
	dialogue1: { label: "questDialogue", xp: 20, href: "/dialogue", icon: "💬" },
	dialogue3: { label: "questDialogue", xp: 60, href: "/dialogue", icon: "💬" },
	build1: { label: "questBuild", xp: 20, href: "/dialogue", icon: "🧩" },
	review10: { label: "questWords", xp: 50, href: "/wordlist", icon: "📚" },
	quiz5: { label: "questQuiz", xp: 50, href: "/wordlist", icon: "🎯" },
	write3: { label: "questWriting", xp: 30, href: "/wordlist", icon: "✍️" },
	newWords3: { label: "questNewWords", href: "/dialogue", icon: "➕" },
	speak3: { label: "questSpeaking", xp: 30, href: "/dialogue", icon: "🎤" },
	speak5: { label: "questSpeaking", xp: 50, href: "/dialogue", icon: "🎤" },
};
// A server still on the old fixed quests sends only the three counts.
const defaultQuests = today => [
	{ id: "dialogue1", goal: 1, value: today.dialogue },
	{ id: "review10", goal: 10, value: today.vocabulary },
	{ id: "speak3", goal: 3, value: today.speaking },
];
const BADGES = [
	{ label: "badgeStreak", icon: "🔥", earned: badges => badges.longestStreak >= 7 },
	{ label: "badgeWords", icon: "📚", earned: badges => badges.masteredWords >= 50 },
	{ label: "badgeSpeaking", icon: "🎤", earned: badges => badges.spokenSentences >= 100 },
	{ label: "badgeTop", icon: "👑", earned: badges => badges.toppedAWeek },
];

const questsOf = today => (today.quests ?? defaultQuests(today)).filter(quest => QUEST_TYPES[quest.id]);

// The unfinished quest closest to done, for the tree's "get water" link.
function nextQuest(today, t) {
	const share = quest => quest.value / quest.goal;
	const [quest] = questsOf(today).filter(item => item.value < item.goal).sort((a, b) => share(b) - share(a));
	if (!quest) return null;
	const { label, href } = QUEST_TYPES[quest.id];
	return { href, name: `${t(label, { count: quest.goal })} (${quest.value}/${quest.goal})` };
}

function RankQuests({ today, givesWater, t }) {
	const quests = questsOf(today);
	const done = quests.filter(quest => quest.value >= quest.goal).length;
	return (
		<section className={`${styles.sideCard} ${styles.questCard}`} aria-labelledby="rank-quests-title">
			<h2 id="rank-quests-title">{t("questsTitle")}</h2>
			<p className={styles.questSummary}>{done === quests.length ? t("questsAllDone") : t("questsDone", { done, total: quests.length })}</p>
			<ul className={styles.questList}>
				{quests.map(({ id, goal, value: count }) => {
					const { label, xp, href, icon } = QUEST_TYPES[id];
					const value = Math.min(count, goal);
					const name = t(label, { count: goal });
					return <li key={id}><Link href={href} className={styles.quest} data-done={value >= goal}>
						<span className={styles.questIcon} aria-hidden="true">{value >= goal ? <Check size={20} strokeWidth={3} /> : icon}</span>
						<span className={styles.questBody}>
							<span className={styles.questLine}><span>{name}</span><small>{value}/{goal}</small></span>
							<progress className={styles.questProgress} value={value} max={goal} aria-label={name} />
						</span>
						<span className={styles.questReward}>
							{xp && <span>+{xp}<span className="sr-only"> KN</span></span>}
							{givesWater && <span className={styles.questWater}>+1<Droplet size={13} fill="currentColor" aria-hidden="true" /><span className="sr-only"> {t("treeDrops")}</span></span>}
						</span>
						<ChevronRight className={styles.questArrow} size={18} aria-hidden="true" />
					</Link></li>;
				})}
			</ul>
			<p className={styles.questGift}><span aria-hidden="true">🎁 </span>{t(today.bonus ? "questBonusEarned" : "questBonus", { kn: 50, water: givesWater ? "yes" : "no" })}</p>
		</section>
	);
}

function RankBadges({ badges, t }) {
	return (
		<section className={`${styles.sideCard} ${styles.badgeCard}`} aria-labelledby="rank-badges-title">
			<h2 id="rank-badges-title">{t("badgesTitle")}</h2>
			<ul className={styles.badgeList}>
				{BADGES.map(({ label, icon, earned }) => <li key={label} data-earned={earned(badges)}>
					<span className={styles.badgeIcon} aria-hidden="true">{icon}</span>
					<span>{t(label)}</span>
					<span className="sr-only">{t(earned(badges) ? "badgeEarned" : "badgeLocked")}</span>
				</li>)}
			</ul>
		</section>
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
					<RankAvatar user={profile || selectedUser} large zoomable />
					<div className={styles.profileName}>
						<h2 id="rank-profile-title">{profile?.name || selectedUser.name}</h2>
						<span className={styles.profileLevel}>Lv. {profile?.level ?? selectedUser.level}</span>
						{(profile ?? selectedUser).isPro && <ProBadge />}
					</div>
				</div>
				<FollowBar userId={selectedUser.id} name={selectedUser.name} className="mt-4" />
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
	const [period, setPeriod] = useState("week");
	const [limit, setLimit] = useState(15);
	const [selectedUser, setSelectedUser] = useState(null);
	const openerRef = useRef(null);
	const { data, error: loadError, loading: queryLoading, refresh } = useLeaderboardResource(
		signedInUser?._id || signedInUser?.id, period, "current", !authLoading && Boolean(signedInUser), limit,
	);
	const signedInId = signedInUser?._id || signedInUser?.id;
	const { data: goals, refresh: refreshGoals } = useLearnerGoalsResource(signedInId, !authLoading);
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
	const activePeriod = t({ week: "thisWeek", month: "thisMonth", all: "allTime" }[period]);
	const scoreLabel = t({ week: "weekKn", month: "monthKn", all: "totalKn" }[period]);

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
			{signedInUser ? <div className={styles.periodSwitch} role="group" aria-label={t("periodLabel")}>
				{["week", "month", "all"].map(value => <button key={value} type="button" aria-pressed={period === value} onClick={() => { setPeriod(value); setLimit(15); }}>{t(value === "all" ? "allTimeShort" : value)}</button>)}
			</div> : null}
		</header>
	);

	return (
		<main className={`${styles.page} ${signedInUser ? styles.dashboard : ""}`}>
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

				{currentUser && <RankChase currentUser={currentUser} leaderboard={leaderboard} t={t} format={format} />}

				<section aria-label={t("leaderboard")} className={styles.leaderboardPanel}>
					<table className={styles.leaderboard}>
						<caption className="sr-only">{t("leaderboard")} — {activePeriod}</caption>
						<thead><tr><th scope="col">#</th><th scope="col">{t("user")}</th><th scope="col">{scoreLabel}</th></tr></thead>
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
				{goals?.tree && <StudyTree goals={goals} userId={signedInId} refresh={refreshGoals} t={t} next={nextQuest(goals.today, t)}
					questsDone={Boolean(goals.today.quests?.every(quest => quest.value >= quest.goal))} />}
				{goals && <RankQuests today={goals.today} givesWater={Boolean(goals.tree)} t={t} />}
				{goals && <RankBadges badges={goals.badges} t={t} />}
				</aside>
                </div>
				</>}
			</div>
			{signedInUser && selectedUser && <RankProfilePopup key={selectedUser.id} selectedUser={selectedUser}
				onClose={closeProfile} t={t} format={format} />}
		</main>
	);
}
