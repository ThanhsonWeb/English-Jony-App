"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { Flame, Info, LogIn, Medal, Target, UsersRound } from "lucide-react";
import { useLocale } from "next-intl";
import { resolveAvatarUrl } from "@/app/_lib/resolveAvatarUrl";
import { Link } from "@/i18n/navigation";
import styles from "../rank.module.css";

// Real photo when the learner has one; otherwise (or if it fails to load) the first letter of the masked name.
function PreviewAvatar({ row }) {
	const [failed, setFailed] = useState([]);
	const url = resolveAvatarUrl(row, failed);
	return (
		<span className={`${styles.avatar} ${styles.avatarLarge}`} data-tone="cyan">
			{url ? <Image src={url} alt="" fill unoptimized sizes="86px" onError={() => setFailed(list => [...list, url])} /> : <span aria-hidden="true">{Array.from(row.name)[0].toUpperCase()}</span>}
		</span>
	);
}

export default function RankGuestView({ t }) {
	const locale = useLocale();
	// Masked all-time top 3 from the public preview endpoint; while it loads (or fails) the rows stay as blurred placeholders.
	const [top, setTop] = useState([]);
	useEffect(() => {
		const controller = new AbortController();
		fetch("/api/v1/leaderboard/preview", { signal: controller.signal })
			.then(response => (response.ok ? response.json() : null))
			.then(body => { if (Array.isArray(body?.data?.leaderboard)) setTop(body.data.leaderboard); })
			.catch(() => {});
		return () => controller.abort();
	}, []);
	const number = value => Number(value).toLocaleString(locale);
	return (
		<>
			<div className={styles.guestOld}>
			<section className={styles.guestHero} aria-labelledby="rank-guest-title">
				<div className={styles.guestContent}>
					<h2 id="rank-guest-title">
						<span className={styles.guestWide}>{t("guest.title")}</span>
						<span className={styles.guestPhone}>{t("guest.shortTitle")}</span>
					</h2>
					<p className={styles.guestPhone}>{t("guest.shortBody")}</p>
					<ul className={styles.guestFeatures}>
						{[[Flame, "trackStreak"], [Target, "seeLevel"], [UsersRound, "compareLearners"]].map(([Icon, key]) => (
							<li key={key}><Icon size={20} strokeWidth={1.7} aria-hidden="true" /><span>{t(`guest.${key}`)}</span></li>
						))}
					</ul>
					<div className={styles.guestActions}>
						<Link href="/login" className={styles.guestLogin}><LogIn size={18} aria-hidden="true" />{t("guest.login")}</Link>
						<Link href="/login" className={styles.guestSignup}>{t("guest.signup")}</Link>
					</div>
				</div>
				<div className={styles.guestArtwork}>
					<Image src="/stories/hero-bg-rank.png" alt="" width={1774} height={887}
						sizes="(max-width: 639px) calc(100vw - 64px), (max-width: 900px) 420px, 46vw" priority />
				</div>
			</section>

			<section className={styles.guestPreview} aria-labelledby="rank-preview-title">
				<h2 id="rank-preview-title" className="sr-only">{t("leaderboard")}</h2>
				<div className={styles.previewPanel}>
					<table className={styles.previewTable}>
						<caption className="sr-only">{t("guest.previewCaption")}</caption>
						<thead><tr>
							<th scope="col">#</th><th scope="col">{t("user")}</th><th scope="col">{t("level")}</th>
							<th scope="col">{t("streak")}</th><th scope="col">{t("totalKn")}</th>
						</tr></thead>
						<tbody>
							{["gold", "silver", "bronze"].map((metal, index) => {
								const row = top[index];
								return (
									<tr key={metal} data-medal={metal}>
										<td><Medal className={styles.previewMedal} size={28} aria-hidden="true" /></td>
										<th scope="row">
											{row ? (
												<div className={styles.previewIdentity}>
													<span className={styles.previewInitial} aria-hidden="true">{Array.from(row.name)[0].toUpperCase()}</span>
													<span className={styles.previewRealName}>{row.name}</span>
												</div>
											) : (
												<>
													<span className="sr-only">{t("guest.hiddenInfo")}</span>
													<div className={styles.previewIdentity} aria-hidden="true">
														<span className={styles.previewAvatar} /><span className={styles.previewName} />
													</div>
												</>
											)}
										</th>
										{row
											? [`Lv. ${row.level}`, t("guest.days", { count: row.streakDays }), `${number(row.periodXp)} KN`].map((value, column) => <td key={column} className={styles.previewValue}>{value}</td>)
											: ["level", "streak", "xp"].map(field => <td key={field}><span className={styles.previewBar} aria-hidden="true" /></td>)}
									</tr>
								);
							})}
							<tr className={styles.previewYou}>
								<td>#?</td>
								<th scope="row"><div className={styles.previewIdentity}><span className={styles.previewYouBadge}>{t("guest.you")}</span></div></th>
								{["level", "streak", "xp"].map(field => <td key={field}><span className={styles.previewBar} aria-hidden="true" /></td>)}
							</tr>
						</tbody>
					</table>
					<p className={styles.previewHint}><Info size={14} aria-hidden="true" />{t("guest.knHint")}</p>
					<Link href="/login" className={styles.previewMessage}><LogIn size={18} aria-hidden="true" />{t("guest.joinCta")}</Link>
				</div>
			</section>
			</div>

			<div className={styles.guestDesktop}>
				<div className={styles.guestRace}>
					<div className={styles.raceMain}>
						<section aria-label={t("topThree")} className={styles.podium}>
							{[1, 0, 2].map(index => {
								const row = top[index];
								const metal = ["gold", "silver", "bronze"][index];
								return (
									<article key={metal} className={`${styles.topCard} ${index === 0 ? styles.winner : ""}`} data-medal={metal}>
										<span className={styles.compactMedal} aria-hidden="true"><Medal size={24} /></span>
										{row ? (
											<>
												<PreviewAvatar row={row} />
												<h3>{row.name}</h3>
												<div className={styles.topStats}><strong>{number(row.periodXp)} KN</strong><span className={styles.rowLevel}>Lv. {row.level}</span></div>
											</>
										) : (
											<div aria-hidden="true" className={styles.guestBlurStack}><span className={styles.previewAvatar} /><span className={styles.previewName} /><span className={styles.previewBar} /></div>
										)}
									</article>
								);
							})}
						</section>

						<section aria-label={t("leaderboard")} className={styles.leaderboardPanel}>
							<table className={styles.leaderboard}>
								<caption className="sr-only">{t("guest.previewCaption")}</caption>
								<thead><tr><th scope="col">#</th><th scope="col">{t("user")}</th><th scope="col">{t("totalKn")}</th></tr></thead>
								<tbody>
									{[4, 5, 6, 7].map(rank => (
										<tr key={rank} className={styles.leaderboardRow}>
											<td className={styles.rankNumber}>#{rank}</td>
											<th scope="row"><span className="sr-only">{t("guest.hiddenInfo")}</span><div className={styles.previewIdentity} aria-hidden="true"><span className={styles.previewAvatar} /><span className={styles.previewName} /></div></th>
											<td className={styles.rowKn}><span className={styles.previewBar} aria-hidden="true" /></td>
										</tr>
									))}
									<tr className={`${styles.leaderboardRow} ${styles.currentUser}`}>
										<td className={styles.rankNumber}>#?</td>
										<th scope="row"><div className={styles.rowUser}><span className={styles.youBadge}>{t("guest.you")}</span></div></th>
										<td className={styles.rowKn}><span className={styles.previewBar} aria-hidden="true" /></td>
									</tr>
								</tbody>
							</table>
							<Link href="/login" className={styles.guestJoinRow}><LogIn size={18} aria-hidden="true" />{t("guest.joinCta")}</Link>
						</section>
					</div>

					<aside className={styles.sideColumn}>
						<section className={`${styles.sideCard} ${styles.guestInvite}`} aria-labelledby="rank-invite-title">
							<Image src="/stories/hero-bg-rank.png" alt="" width={1774} height={887} sizes="320px" />
							<h2 id="rank-invite-title">{t("guest.shortTitle")}</h2>
							<p>{t("guest.shortBody")}</p>
							<Link href="/login" className={styles.studyAction}><LogIn size={18} aria-hidden="true" />{t("guest.login")}</Link>
							<Link href="/login" className={styles.guestInviteLink}>{t("guest.signup")}</Link>
						</section>
						<section className={`${styles.sideCard} ${styles.pointsCard}`} data-open="true" aria-labelledby="rank-guest-points-title">
							<h2 id="rank-guest-points-title">{t("pointsGuideTitle")}</h2>
							<ul className={styles.pointsGuide}>
								{[["pointsDialogue", 20], ["pointsQuiz", 10], ["pointsFlashcard", 5], ["pointsSpeaking", 10]].map(([key, points]) => <li key={key}><span>{t(key)}</span><strong className={styles.pointsBadge}>{t("pointsBadge", { points })}</strong></li>)}
							</ul>
							<p className={styles.pointsNote}>{t("pointsLimit")}</p>
						</section>
					</aside>
				</div>
			</div>
		</>
	);
}
