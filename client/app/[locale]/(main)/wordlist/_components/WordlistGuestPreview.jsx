"use client";

import Image from "next/image";
import { CalendarDays, CheckCircle2, ChevronDown, Filter, GraduationCap, MessageCircle, Pencil, Plus, Search, Sparkles, Trash2, Volume2 } from "lucide-react";
import { Link } from "@/i18n/navigation";
import styles from "../wordlist.module.css";

const statusIcons = { learning: GraduationCap, mastered: CheckCircle2, review: CalendarDays };

// Fixed sample words, not any learner's data. They are labelled as examples so nobody mistakes them for their own notebook.
const sampleWords = [
	{ english: "restaurant", ipa: "/ˈrestrɒnt/", vietnamese: "nhà hàng", example: "Let's eat at a restaurant.", match: "restaurant", status: "learning", pos: "n" },
	{ english: "menu", ipa: "/ˈmenjuː/", vietnamese: "thực đơn", example: "Can I see the menu, please?", match: "menu", status: "mastered", pos: "n" },
	{ english: "order", ipa: "/ˈɔːdə(r)/", vietnamese: "gọi món", example: "I'd like to order now.", match: "order", status: "review", pos: "v" },
	{ english: "table", ipa: "/ˈteɪbl/", vietnamese: "cái bàn", example: "A table for two, please.", match: "table", status: "learning", pos: "n" },
];

function highlight(example, match) {
	const start = example.toLowerCase().indexOf(match);
	if (start < 0) return example;
	return <>{example.slice(0, start)}<span className={styles.exampleMatch}>{example.slice(start, start + match.length)}</span>{example.slice(start + match.length)}</>;
}

// Signed-out preview of the notebook on tablets and desktops: the same toolbar and table, locked, with sample rows.
export default function WordlistGuestPreview({ t }) {
	return (
		<section className={styles.guestPreview} aria-label={t("guestPreviewLabel")}>
			<div className={styles.toolbar}>
				<Link href="/login" className={styles.search} aria-label={t("search")}>
					<Search size={21} aria-hidden="true" />
					<span className={styles.guestSearchText}>{t("search")}</span>
				</Link>
				<div className={styles.statusFilter}>
					<Link href="/login" className={styles.statusTrigger} aria-label={t("topicFilter")}><Filter aria-hidden="true" size={18} /><strong>{t("allTopics")}</strong><ChevronDown aria-hidden="true" size={17} /></Link>
				</div>
				<Link href="/login" className={`${styles.secondary} ${styles.addButton}`}><Plus size={18} aria-hidden="true" /> {t("addWord")}</Link>
				<Link href="/login" className={styles.practiceTrigger}><Sparkles size={18} aria-hidden="true" />{t("practice")}</Link>
			</div>
			<div className={styles.tableWrap}>
				<table className={styles.table}>
					<caption className="sr-only">{t("guestPreviewLabel")}</caption>
					<thead><tr>{["word", "meaning", "example", "status", "actions"].map(label => <th key={label} scope="col">{t(label)}</th>)}</tr></thead>
					<tbody>
						{sampleWords.map(word => {
							const Icon = statusIcons[word.status];
							return (
								<tr key={word.english}>
									<th scope="row"><div className={styles.word}><strong>{word.english}</strong><span className={styles.statusDot} data-status={word.status} /><Volume2 size={19} aria-hidden="true" className={styles.guestMutedIcon} /></div><div className={styles.mobileMetadata}><span>{word.ipa}</span><span className={styles.posChip}>{t(`partOfSpeech.${word.pos}`)}</span></div></th>
									<td className={styles.meaning}>{word.vietnamese}</td>
									<td className={styles.example}><span className={styles.guestExample}><Volume2 size={17} aria-hidden="true" className={styles.guestMutedIcon} /><span>{highlight(word.example, word.match)}</span></span></td>
									<td className={styles.statusCell}><span className={styles.badge} data-status={word.status}><Icon size={14} aria-hidden="true" />{t(word.status)}</span></td>
									<td className={styles.actions}><div className={styles.desktopActions}>{[[CheckCircle2, "masteredToggleOff"], [Pencil, "edit"], [Trash2, "remove"]].map(([Icon, key]) => <Link key={key} href="/login" className={styles.guestAction} aria-label={`${t(key === "masteredToggleOff" ? "masteredTipOff" : key)} ${word.english}`}><Icon size={17} aria-hidden="true" /></Link>)}</div></td>
								</tr>
							);
						})}
					</tbody>
				</table>
				<div className={styles.guestCta}>
					<Image src="/wordlist-hero-2.png" alt="" width={300} height={200} className={styles.guestCtaImage} />
					<div className={styles.guestCtaCopy}><h2>{t("emptyTitle")}</h2><p>{t("guestEmptyBody")}</p><small className={styles.guestSampleHint}>{t("guestYourWords")}</small></div>
					<div className={styles.guestCtaActions}>
						<Link className={styles.primary} href="/dialogue"><MessageCircle size={18} aria-hidden="true" />{t("learnFirstDialogue")}</Link>
						<Link className={styles.secondary} href="/login">{t("signInOrCreateAccount")}</Link>
					</div>
				</div>
			</div>
		</section>
	);
}
