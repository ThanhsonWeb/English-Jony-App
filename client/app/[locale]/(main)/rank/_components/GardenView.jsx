"use client";

import { useLocale, useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { useAuth } from "@/app/_contexts/AuthContext";
import { useGardenResource } from "@/app/_lib/useStudyResources";
import TreePicture, { TREE_KINDS, TREE_NAMES, finishedTree } from "./TreePicture";
import styles from "../garden.module.css";

export default function GardenView() {
	const t = useTranslations("Rank");
	const locale = useLocale();
	const { user, loading: authLoading } = useAuth();
	const { data, error, loading, refresh } = useGardenResource(user?._id || user?.id, !authLoading);
	const date = new Intl.DateTimeFormat(locale, { day: "numeric", month: "numeric", year: "numeric", timeZone: "Asia/Ho_Chi_Minh" });
	const kinds = new Set(data?.garden.map(({ kind }) => kind));

	return (
		<main className={styles.page}>
			<div className={styles.container}>
				<Link href="/rank" className={styles.back}><ChevronLeft size={18} aria-hidden="true" />{t("title")}</Link>
				<h1><span aria-hidden="true">🏡 </span>{t("gardenTitle")}</h1>
				{!authLoading && !user ? <div className={styles.message}>
					<p>{t("gardenSignIn")}</p>
					<Link href="/login" className={styles.action}>{t("guest.login")}</Link>
				</div> : data ? <>
					<p className={styles.summary}>{data.garden.length
						? t("gardenSummary", { count: data.garden.length, kinds: kinds.size, total: TREE_KINDS.length })
						: t("gardenEmpty")}</p>
					<ul className={styles.grid}>
						<li>
							<Link href="/rank" className={`${styles.plot} ${styles.growing}`}>
								<span className={styles.picture}><TreePicture tree={data.tree} /></span>
								<span className={styles.name}>{t(TREE_NAMES[data.tree.kind])}<ChevronRight size={17} aria-hidden="true" /></span>
								<span className={styles.note}>{data.tree.nextAt === null ? t("gardenReady") : t("gardenGrowing", { count: data.tree.growth, total: data.tree.goal })}</span>
							</Link>
						</li>
						{data.garden.map(({ kind, finishedAt }) => <li key={finishedAt} className={styles.plot}>
							<span className={styles.picture}><TreePicture tree={finishedTree(kind)} /></span>
							<span className={styles.name}>{t(TREE_NAMES[kind])}</span>
							<span className={styles.note}>{date.format(new Date(finishedAt))}</span>
						</li>)}
					</ul>
				</> : error && !loading ? <div className={styles.message} role="alert">
					<p>{t("gardenError")}</p>
					<button type="button" className={styles.action} onClick={() => void refresh(true).catch(() => {})}>{t("retry")}</button>
				</div> : <p className={styles.message} role="status">{t("gardenLoading")}</p>}
			</div>
		</main>
	);
}
