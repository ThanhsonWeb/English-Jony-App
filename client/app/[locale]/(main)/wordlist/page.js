"use client";

import { DEFAULT_PRACTICE_SIZE, PRACTICE_SIZES } from "@/app/_lib/notebookPractice.mjs";
import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import {
	BookOpen,
	GraduationCap,
	CalendarDays,
	CheckCircle2,
	Plus,
	Search,
	Volume2,
	Pencil,
	Trash2,
	X,
	Check,
	ChevronDown,
	ChevronRight,
	Clock3,
	Filter,
	Sparkles,
	MessageCircle,
	MoreVertical,
	Languages,
	Grid2X2,
	Sun,
	Plane,
	Clapperboard,
	Briefcase,
	Utensils,
	Folder, Brain,
} from "lucide-react";

// One icon per topic, matching the dialogue catalogue where a topic exists there.
const topicIcons = { all: Grid2X2, daily: Sun, travel: Plane, anime: Clapperboard, story: BookOpen, office: Briefcase, food: Utensils, custom: Pencil, other: Folder };
import { Link } from "@/i18n/navigation";
import { useAuth } from "@/app/_contexts/AuthContext";
import {
	getWordStatus,
	matchesWordStatus,
	selectReviewWords,
	speakWord,
} from "@/app/_lib/vocabulary.mjs";
import { mutateVocabulary } from "@/app/_lib/vocabularyMutation.mjs";
import { WordDialog, DeleteDialog } from "./_components/WordDialogs";
import WordlistGuestPreview from "./_components/WordlistGuestPreview";
import styles from "./wordlist.module.css";
import { splitExample } from "@/app/_lib/exampleHighlight.mjs";
import { useVocabularyResource } from "@/app/_lib/useStudyResources";
import { resolveWordlistFilter } from "@/app/_lib/wordlistFilter.mjs";
import { sourceKey, selectFilteredReviewWords } from "@/app/_lib/wordlistSourceFilter.mjs";

const statuses = ["all", "new", "learning", "review", "mastered"];
// Words to study first come first: due, then new, then learning, then mastered.
const statusPriority = { review: 0, new: 1, learning: 2, mastered: 3 };
const WORDS_PER_PAGE = 10;
const EXAMPLE_TRANSLATION_KEY = "studyjony-notebook-example-translation-v2";
const reviewModes = [
	{ value: "flashcard", Icon: BookOpen },
	{ value: "quiz", Icon: GraduationCap },
	{ value: "write", Icon: Pencil },
];
const statusIcons = {
	new: Sparkles,
	learning: GraduationCap,
	review: Clock3,
	mastered: Check,
};

function ExampleCell({ word, t, playing, onPlay, showTranslation }) {
	return (
		<>
			<button type="button" className={styles.exampleButton} data-playing={playing} onClick={onPlay} aria-label={t("audio", { word: word.example })} title={t("audio", { word: word.example })}>
				<span>
					{splitExample(word.example, word.english).map((part, index) => (
						part.matched ? <span key={index} className={styles.exampleMatch}>{part.text}</span> : part.text
					))}
				</span>
			</button>
			{showTranslation && word.exampleVietnamese && <p className={styles.exampleTranslation}>({word.exampleVietnamese})</p>}
		</>
	);
}

function StatusFilter({ value, onChange, t, options }) {
	const [isOpen, setIsOpen] = useState(false);
	const filterRef = useRef(null);

	useEffect(() => {
		if (!isOpen) return undefined;

		function closeOnPointerDown(event) {
			if (!filterRef.current?.contains(event.target)) setIsOpen(false);
		}

		function closeOnEscape(event) {
			if (event.key === "Escape") setIsOpen(false);
		}

		document.addEventListener("pointerdown", closeOnPointerDown);
		window.addEventListener("keydown", closeOnEscape);
		return () => {
			document.removeEventListener("pointerdown", closeOnPointerDown);
			window.removeEventListener("keydown", closeOnEscape);
		};
	}, [isOpen]);

	return (
		<div ref={filterRef} className={styles.statusFilter}>
			<button
				type="button"
				className={styles.statusTrigger}
				data-filtered={value !== "all"}
				onClick={() => setIsOpen((open) => !open)}
				aria-expanded={isOpen}
				aria-haspopup="listbox"
				aria-label={t("topicFilter")}
			>
				{(() => { const TopicIcon = topicIcons[value] || Filter; return <TopicIcon aria-hidden="true" size={18} />; })()}
				<strong>{options.find(option => option.value === value)?.label || t("allTopics")}{value !== "all" && <em>{options.find(option => option.value === value)?.count}</em>}</strong>
				<ChevronDown
					aria-hidden="true"
					size={17}
					className={isOpen ? styles.chevronOpen : ""}
				/>
			</button>
			{isOpen && (
				<div
					className={`sj-dropdown ${styles.statusMenu}`}
					role="listbox"
					aria-label={t("topicFilter")}
				>
					{options.map(({ value: status, label, count }) => {
						const TopicIcon = topicIcons[status] || Filter;
						return (
						<button
							type="button"
							role="option"
							aria-selected={value === status}
							key={status}
							onClick={() => {
								onChange(status);
								setIsOpen(false);
							}}
						>
							<TopicIcon aria-hidden="true" size={17} className={styles.topicIcon} />
							<span>{label}</span>
							{count !== undefined && <em>{count}</em>}
						</button>
						);
					})}
				</div>
			)}
		</div>
	);
}

export default function WordlistPage() {
	const t = useTranslations("Notebook");
	const tDialogue = useTranslations("DialogueLanding");
	const locale = useLocale();
	const { user, loading: authLoading } = useAuth();
	const userId = user?._id || user?.id;
	const { data: cachedWords, error: loadError, loading: queryLoading, refresh } = useVocabularyResource(userId, undefined, !authLoading);
	const [search, setSearch] = useState("");
	const searchParams = useSearchParams();
	function setFilter(status) {
		const params = new URLSearchParams(searchParams.toString());
		params.set("status", status);
		window.history.replaceState(null, "", `?${params}${window.location.hash}`);
		setPage(1);
	}
	const [editor, setEditor] = useState(null);
	const [deleting, setDeleting] = useState(null);
	const [openWordMenu, setOpenWordMenu] = useState(null);
	const wordMenuRef = useRef(null);
	useEffect(() => {
		if (!openWordMenu) return undefined;
		function onPointerDown(event) {
			if (!wordMenuRef.current?.contains(event.target)) setOpenWordMenu(null);
		}
		function onKeyDown(event) {
			if (event.key === "Escape") {
				wordMenuRef.current?.querySelector("button")?.focus();
				setOpenWordMenu(null);
			}
		}
		document.addEventListener("pointerdown", onPointerDown);
		window.addEventListener("keydown", onKeyDown);
		return () => {
			document.removeEventListener("pointerdown", onPointerDown);
			window.removeEventListener("keydown", onKeyDown);
		};
	}, [openWordMenu]);
	const [masteredPending, setMasteredPending] = useState({});
	const [masteredError, setMasteredError] = useState(false);
	const masteredErrorTimer = useRef(null);
	useEffect(() => () => clearTimeout(masteredErrorTimer.current), []);
	// A short notice after a word is deleted.
	const [deletedWord, setDeletedWord] = useState(null);
	const deletedTimer = useRef(null);
	useEffect(() => () => clearTimeout(deletedTimer.current), []);
	const [audioError, setAudioError] = useState(false);
	const [playingExample, setPlayingExample] = useState(null);
	// Learners who do not want the Vietnamese example translations can hide them; the choice is remembered.
	const [showExampleTranslations, setShowExampleTranslations] = useState(true);
	useEffect(() => {
		try { if (localStorage.getItem(EXAMPLE_TRANSLATION_KEY) === "hidden") queueMicrotask(() => setShowExampleTranslations(false)); } catch { /* Storage is optional. */ }
	}, []);
	function toggleExampleTranslations() {
		const next = !showExampleTranslations;
		setShowExampleTranslations(next);
		try { localStorage.setItem(EXAMPLE_TRANSLATION_KEY, next ? "shown" : "hidden"); } catch { /* Storage is optional. */ }
	}
	const exampleUtteranceRef = useRef(null);
	useEffect(() => () => {
		if (exampleUtteranceRef.current) {
			exampleUtteranceRef.current.onend = null;
			exampleUtteranceRef.current.onerror = null;
		}
	}, []);
	function playExample(word) {
		if (!("speechSynthesis" in window)) { setAudioError(true); return; }
		window.speechSynthesis.cancel();
		const utterance = new SpeechSynthesisUtterance(word.example);
		utterance.lang = "en-US";
		exampleUtteranceRef.current = utterance;
		utterance.onstart = () => { if (exampleUtteranceRef.current === utterance) setPlayingExample(word._id); };
		utterance.onend = utterance.onerror = () => { if (exampleUtteranceRef.current === utterance) { exampleUtteranceRef.current = null; setPlayingExample(null); } };
		setPlayingExample(null);
		setAudioError(false);
		window.speechSynthesis.speak(utterance);
	}
	const [practiceOpen, setPracticeOpen] = useState(false);
	// The dictionary is large, so it loads after the page.
	const [getPartsOfSpeech, setGetPartsOfSpeech] = useState(null);
	useEffect(() => {
		import("@/app/_lib/dictionary/lookupWord.js")
			.then((module) => setGetPartsOfSpeech(() => module.partsOfSpeech))
			.catch(() => {});
	}, []);
	const practiceRef = useRef(null);
	const practiceDialogRef = useRef(null);
	const [page, setPage] = useState(1);
	const [justAddedId, setJustAddedId] = useState(null);
	useEffect(() => {
		const dialog = practiceDialogRef.current;
		if (!dialog) return;
		if (practiceOpen && !dialog.open) dialog.showModal();
		if (!practiceOpen && dialog.open) dialog.close();
	}, [practiceOpen]);
	const loading = authLoading || (Boolean(user) && queryLoading);
	const error = !loading && Boolean(user && loadError && cachedWords === undefined);
	const words = user ? cachedWords || [] : [];
	const now = new Date();
	const counts = Object.fromEntries(
		statuses.map((status) => [
			status,
			status === "all"
				? words.length
				: words.filter((word) => matchesWordStatus(word, status, now)).length,
		]),
	);
	const totalWords = counts.all;
	const activeFilter = resolveWordlistFilter(searchParams.get("status"), counts, loading);
	const [selectedSource, setSelectedSource] = useState("all");
	// Status numbers follow the chosen topic, so a count never promises words that the topic filter hides.
	const scopedWords = selectedSource === "all" ? words : words.filter((word) => sourceKey(word) === selectedSource);
	const scopedCounts = selectedSource === "all" ? counts : Object.fromEntries(
		statuses.map((status) => [status, status === "all" ? scopedWords.length : scopedWords.filter((word) => matchesWordStatus(word, status, now)).length]),
	);
	// Phones scroll the filter row sideways, so keep the selected filter in view.
	const filtersRef = useRef(null);
	useEffect(() => {
		const row = filtersRef.current;
		const selected = row?.querySelector('[aria-pressed="true"]');
		if (!selected) return;
		const rowBox = row.getBoundingClientRect(), box = selected.getBoundingClientRect();
		if (box.right > rowBox.right) row.scrollLeft += box.right - rowBox.right;
		if (box.left < rowBox.left) row.scrollLeft -= rowBox.left - box.left;
	}, [activeFilter, totalWords]);
	const sourceGroups = new Map();
	for (const word of words) {
		const key = sourceKey(word);
		const group = sourceGroups.get(key) || { count: 0, source: word.source };
		group.count++;
		sourceGroups.set(key, group);
	}
	const sourceOptions = [{ value: "all", label: t("allTopics") }, ...Array.from(sourceGroups, ([key, group]) => {
		const title = key === "custom" ? t("customWords") : tDialogue.has(`categories.${key}`) ? tDialogue(`categories.${key}`) : key;
		return { value: key, label: title, count: group.count };
	})];
	// Topics a learner can file their own words under (lesson-only groups like "other" are left out).
	const categoryOptions = ["daily", "travel", "story", "anime", "office", "food"]
		.filter((key) => tDialogue.has(`categories.${key}`))
		.map((key) => ({ value: key, label: tDialogue(`categories.${key}`) }));
	// With nothing due, "practice" must still work: drop the empty "due" filter and keep the topic.
	const practiceStatus = activeFilter === "review" && scopedCounts.review === 0 ? "all" : activeFilter;
	const reviewFilters = { status: practiceStatus, ...(selectedSource === "custom" ? { sourceType: "custom" } : selectedSource !== "all" ? { category: selectedSource } : {}) };
	const explicitFilters = searchParams.has("status") || selectedSource !== "all";
	const selectedReviewWords = explicitFilters ? selectFilteredReviewWords(words, {}, reviewFilters) : null;
	const queue = selectReviewWords(words, { global: true, now });
	const [wordsPerSession, setWordsPerSession] = useState(DEFAULT_PRACTICE_SIZE);
	const practiceCount = selectedReviewWords ? selectedReviewWords.length : counts.review > 0
		? selectReviewWords(words, { global: true, dueOnly: true, now }).length
		: queue.length;
	const canQuiz =
		new Set(words.map((word) => word.vietnamese.trim().toLowerCase())).size >=
		4;
	const query = search.trim().toLocaleLowerCase();
	const filtered = words.filter(
		(word) =>
		matchesWordStatus(word, activeFilter, now) && (selectedSource === "all" || sourceKey(word) === selectedSource) &&
			[word.english, word.vietnamese, word.example, word.exampleVietnamese, word.pronunciation].some(
				(value) => value?.toLocaleLowerCase().includes(query),
			),
	).sort((a, b) => (b._id === justAddedId) - (a._id === justAddedId)
		|| statusPriority[getWordStatus(a, now)] - statusPriority[getWordStatus(b, now)]
		// Within the same status the newest words come first, so just-saved words are on top.
		|| String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
	const pages = Math.max(1, Math.ceil(filtered.length / WORDS_PER_PAGE));
	const currentPage = Math.min(page, pages);
	const firstVisiblePage = Math.max(1, Math.min(currentPage - 2, pages - 4));
	const pageNumbers = Array.from({ length: Math.min(pages, 5) }, (_, index) => firstVisiblePage + index);
	const firstMobilePage = Math.max(1, Math.min(currentPage - 1, pages - 2));
	const mobilePageNumbers = Array.from({ length: Math.min(pages, 3) }, (_, index) => firstMobilePage + index);
	if (!loading && !error && user && page > pages) setPage(pages);
	const visible = filtered.slice((currentPage - 1) * WORDS_PER_PAGE, currentPage * WORDS_PER_PAGE);
	async function saveWord(body) {
		const word = editor.word;
		// Only words the learner added themselves carry a picked topic; lesson words keep their lesson's topic.
		if (word?.source?.lessonId) delete body.category;
		const saved = await mutateVocabulary({ userId, id: word?._id, method: word ? "PATCH" : "POST", body,
			topicId: word?.topic?._id || word?.topic });
		// Show a word that was just added at the very top, so the learner sees it was saved.
		if (!word && saved?._id) {
			setJustAddedId(saved._id);
			setPage(1);
		}
	}
	// The switch flips at once; it goes back and shows a notice if the save fails.
	async function toggleMastered(word) {
		if (masteredPending[word._id] !== undefined) return;
		const next = !(word.status === true);
		setMasteredPending(previous => ({ ...previous, [word._id]: next }));
		setMasteredError(false);
		try {
			await mutateVocabulary({ userId, id: word._id, method: "PATCH", body: { status: next },
				topicId: word.topic?._id || word.topic });
		} catch {
			setMasteredError(true);
			clearTimeout(masteredErrorTimer.current);
			masteredErrorTimer.current = setTimeout(() => setMasteredError(false), 5000);
		} finally {
			setMasteredPending(previous => { const { [word._id]: _done, ...rest } = previous; return rest; });
		}
	}
	async function deleteWord(id) {
		const oldWord = words.find(word => word._id === id);
		await mutateVocabulary({ userId, id, method: "DELETE", topicId: oldWord?.topic?._id || oldWord?.topic });
		setDeletedWord(oldWord?.english || "");
		clearTimeout(deletedTimer.current);
		deletedTimer.current = setTimeout(() => setDeletedWord(null), 3500);
	}
	return (
		<main className={styles.page}>
			<div className={styles.container}>
				<header className={styles.heroHeader} data-guest={!user && !loading ? "true" : undefined} data-linked={(user && totalWords > 0) || (!user && !loading) ? "true" : undefined}>
					<div className={styles.heroCopy}>
						{user && totalWords > 0 ? (
							<h1>
								<button type="button" className={`${styles.titleWide} ${styles.totalNode}`} title={t("viewAllWords", { count: totalWords })} aria-pressed={activeFilter === "all"} onClick={() => setFilter("all")}>
									{t.rich("wordCount", { count: totalWords, num: chunks => <strong>{chunks}</strong> })}
								</button>
								<span className={styles.titlePhone}>{t("title")}</span>
							</h1>
						) : !user && !loading ? (
							// Guests see sample rows, so the banner shows the page title, not a "0 saved words" count.
							<h1 className={styles.guestTitle}>{t("title")}</h1>
						) : <h1>{t("title")}</h1>}
						{!totalWords && <p>{t("subtitle")}</p>}
					</div>
					{totalWords > 0 && (
						<button type="button" className={styles.headerAdd} aria-label={t("addWord")} disabled={!user || loading || Boolean(error)} onClick={() => setEditor({ word: null })}>
							<Plus size={22} aria-hidden="true" />
						</button>
					)}
					{!user && !loading && (
						<div className={`${styles.stats} ${styles.guestStats}`}>
							{[["learning", GraduationCap], ["mastered", CheckCircle2], ["dueToday", CalendarDays]].map(([label, Icon]) => (
								<div key={label} className={styles.stat}>
									<svg className={styles.statWave} data-wave={label} viewBox="0 0 220 90" preserveAspectRatio="none" aria-hidden="true">
										<path d="M0 90C45 90 40 60 95 55S150 5 220 25V90Z" fill="currentColor" fillOpacity=".10" stroke="currentColor" strokeOpacity=".25" />
									</svg>
									<span className={styles.statIcon} data-tone={label}><Icon size={24} /></span>
									<span><span className={styles.statLabel}>{t(label)}</span><strong>—</strong></span>
								</div>
							))}
						</div>
					)}
					{(user || loading) && (
						<div className={styles.stats}>
							{[
								["learning", scopedCounts.learning, GraduationCap, "learning"],
								["mastered", scopedCounts.mastered, CheckCircle2, "mastered"],
								["dueToday", scopedCounts.review, CalendarDays, "review"],
							].map(([label, count, Icon, filter]) => (
								<button type="button" key={label} className={styles.stat} style={!loading && !error && user && count === 0 ? { opacity: 0.55 } : undefined} aria-pressed={activeFilter === filter} onClick={() => setFilter(filter)}>
									<svg className={styles.statWave} data-wave={label} viewBox="0 0 220 90" preserveAspectRatio="none" aria-hidden="true">
										<path d="M0 90C45 90 40 60 95 55S150 5 220 25V90Z" fill="currentColor" fillOpacity=".10" stroke="currentColor" strokeOpacity=".25" />
									</svg>
									<span className={styles.statIcon} data-tone={label}><Icon size={24} /></span>
									<span>
										<span className={styles.statLabel}>{t(label)}</span>
										<strong>{loading || error || !user ? "—" : count}</strong>
									</span>
								</button>
							))}
						</div>
					)}
				</header>
				<div className={styles.content}>
					<div className={styles.mainColumn}>
						{totalWords > 0 && (
						<div className={styles.toolbar}>
							<div className={styles.search}>
								<Search size={21} />
								<input
									aria-label={t("search")}
									placeholder={t("search")}
									value={search}
									onChange={(event) => {
										setSearch(event.target.value);
										setPage(1);
									}}
								/>
								{search && (
									<button onClick={() => setSearch("")} aria-label={t("clear")}>
										<X size={17} />
									</button>
								)}
							</div>
							<StatusFilter
								value={selectedSource}
								t={t}
								options={sourceOptions}
								onChange={(source) => {
									setSelectedSource(source);
									if (source !== "all") setFilter("all");
									setPage(1);
								}}
							/>
							<div ref={filtersRef} className={styles.mobileFilters} aria-label={t("status")}>
								{statuses.map((status) => (
									<button key={status} type="button" aria-pressed={activeFilter === status}
										onClick={() => { setFilter(status); setPage(1); }}>
										{t(status)}
										<span className={styles.filterCount}>{scopedCounts[status]}</span>
									</button>
								))}
							</div>
							<button
								className={`${styles.secondary} ${styles.addButton}`}
								disabled={!user || loading || Boolean(error)}
								onClick={() => setEditor({ word: null })}
							>
								<Plus size={18} /> {t("addWord")}
							</button>
							<div ref={practiceRef} className={styles.practiceControl}>
								<button
									type="button"
									className={styles.practiceTrigger}
									aria-expanded={practiceOpen}
									aria-controls="wordlist-practice-menu"
									onClick={() => setPracticeOpen((open) => !open)}
								>
									<Sparkles size={18} aria-hidden="true" />
									{t("practice")}
								</button>
								<dialog ref={practiceDialogRef} id="wordlist-practice-menu" className={styles.practiceMenu} aria-labelledby="practice-title" onClose={() => { setPracticeOpen(false); practiceRef.current?.querySelector("button")?.focus(); }} onClick={(event) => { if (event.target === event.currentTarget) event.currentTarget.close(); }} onKeyDown={(event) => {
									if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.repeat || event.target.closest("input, textarea, select, [contenteditable='true']")) return;
									const mode = reviewModes[Number(event.key) - 1];
									if (!mode || !/^[1-3]$/.test(event.key)) return;
									const link = event.currentTarget.querySelector(`a[data-mode="${mode.value}"]`);
									if (link) { event.preventDefault(); link.click(); }
								}}>
										<div className={styles.practiceHeader}>
											<div><h2 id="practice-title">{t("practiceHeadline")} <Brain aria-hidden="true" size={26} className={styles.practiceIcon} /></h2>
												{/* Only offer sizes that make sense for the words that are ready. */}
												{practiceCount > PRACTICE_SIZES[0] ? (
													<div className={styles.practiceSizes} role="group" aria-label={t("wordsPerSession")}>
														<span>{t("wordsPerSession")}</span>
														{PRACTICE_SIZES.filter((size) => size === "all" || size < practiceCount).map((size) => (
															<button key={size} type="button" aria-pressed={size === "all" ? wordsPerSession === "all" || wordsPerSession >= practiceCount : wordsPerSession === size} onClick={() => setWordsPerSession(size)}>
																{size === "all" ? `${t("allSizes")} (${practiceCount})` : size}
															</button>
														))}
													</div>
												) : (
													<div className={styles.practiceSizes}><span>{t("wordsThisRound", { count: practiceCount })}</span></div>
												)}</div>
											<button type="button" aria-label={t("close")} onClick={() => setPracticeOpen(false)}><X size={20} /></button>
										</div>
										<div className={styles.practiceGrid}>{reviewModes.map(({ value, Icon }) => {
											const available = practiceCount > 0 && (value !== "quiz" || canQuiz);
											const params = new URLSearchParams();
											if (wordsPerSession !== DEFAULT_PRACTICE_SIZE) params.set("limit", wordsPerSession);
											if (explicitFilters) {
												if (practiceStatus !== "all") params.set("status", practiceStatus);
												if (reviewFilters.sourceType) params.set("sourceType", reviewFilters.sourceType);
												if (reviewFilters.category) params.set("category", reviewFilters.category);
											} else if (counts.review > 0) params.set("reviewMode", "due");
											const href = `/wordlist/review/${value}${params.size ? `?${params}` : ""}`;
											const contents = (
												<>
														<span className={styles.practicePreview} aria-hidden="true">
															{value === "flashcard" ? <span className={styles.previewFlash}><small>ENGLISH</small><b>same team</b><small>{t("previewFlip")}</small></span> : value === "quiz" ? <span className={styles.previewQuiz}><b>same team</b><span>✓ {t("previewAnswer")}</span><span>○ {t("previewOther")}</span><span>○ {t("previewHome")}</span></span> : <span className={styles.previewWrite}><small>{t("previewMeaning")}</small><b>{t("previewAnswer")}</b><span>đ　 ộ　 i</span></span>}
														</span>
														<span className={styles.reviewModeIcon} aria-hidden="true"><Icon size={21} strokeWidth={1.9} /></span>
														<span className={styles.reviewModeCopy}><strong>{t(value)}</strong></span>
												</>
											);
											return available ? (
												<Link key={value} href={href} className={styles.reviewMode} data-mode={value} onClick={() => setPracticeOpen(false)}>
													{contents}
												</Link>
											) : (
												<div key={value} className={`${styles.reviewMode} ${styles.reviewModeDisabled}`} data-mode={value} aria-disabled="true">
													{contents}
												</div>
											);
										})}</div>
										{queue.length > 0 && !canQuiz && <small className={styles.reviewHint}>{t("quizHelp")}</small>}
								</dialog>
							</div>
						</div>
						)}
						{audioError && <p role="alert">{t("audioError")}</p>}
						{masteredError && <p role="alert" className={styles.inlineError}>{t("masteredError")}</p>}
						{loading ? (
							<div className={styles.empty} role="status">
								{t("loading")}
							</div>
						) : !user || error === "unauthorized" ? (
							<>
							<WordlistGuestPreview t={t} />
							<div className={`${styles.empty} ${styles.firstWordEmpty} ${styles.guestEmpty}`}>
								<Image src="/wordlist-hero-2.png" alt="" width={300} height={200} className={styles.emptyImage} />
								<h2>{t("emptyTitle")}</h2>
								<p>{t("guestEmptyBody")}</p>
								<Link className={styles.primary} href="/dialogue"><MessageCircle size={18} />{t("learnFirstDialogue")}</Link>
								<Link className={styles.secondary} href="/login">{t("signInOrCreateAccount")}</Link>
							</div>
							</>
						) : error ? (
							<div className={styles.empty} role="alert">
								<p>{t("loadError")}</p>
								<button
									className={styles.secondary}
									onClick={() => void refresh(true).catch(() => {})}
								>
									{t("retry")}
								</button>
							</div>
						) : !words.length ? (
							<div className={`${styles.empty} ${styles.firstWordEmpty} ${styles.emptyNotebook}`}>
								<Image src="/wordlist-hero-2.png" alt="" width={300} height={200} className={styles.emptyImage} />
								<h2><span className={styles.desktopEmptyCopy}>{t("emptyTitle")}</span><span className={styles.mobileEmptyCopy}>{locale === "en" ? "Your notebook is ready for its first word!" : t("emptyTitle")}</span></h2>
								<p>{t("emptyBody")}</p>
								<Link className={styles.primary} href="/dialogue"><MessageCircle size={18} />{t("learnFirstDialogue")}</Link>
								<button
									className={styles.manualAdd}
									onClick={() => setEditor({ word: null })}
								>
									<span aria-hidden="true">+ </span>{t("addManually")}
								</button>
							</div>
						) : !filtered.length ? (
							<div className={`${styles.empty} ${styles.filteredEmpty}`} role="status">
								<span className={styles.filteredEmptyIcon}><Sparkles size={24} aria-hidden="true" /></span>
								{selectedSource !== "all" && activeFilter !== "all" && !query ? (
									<>
										<h2>{t("noTopicStatusWords", { status: t(activeFilter), topic: sourceOptions.find((option) => option.value === selectedSource)?.label || "" })}</h2>
										<p>{t("noTopicStatusDescription")}</p>
									</>
								) : (
									<>
										<h2>{t(activeFilter === "review" && !query ? "noDueWords" : "noResults")}</h2>
										<p>{t(activeFilter === "review" && !query ? "noDueWordsDescription" : "noResultsDescription")}</p>
									</>
								)}
								<div className={styles.filteredEmptyActions}>
									{selectedSource !== "all" && activeFilter !== "all" && !query
										? <button className={styles.secondary} onClick={() => { setFilter("all"); setPage(1); }}>{t("viewTopicWords", { count: scopedWords.length })}</button>
										: <button className={styles.secondary} onClick={() => { setSearch(""); setFilter("all"); setSelectedSource("all"); }}>{t("clear")}</button>}
									<button className={styles.primary} onClick={() => { setSearch(""); setFilter("all"); setSelectedSource("all"); }}>{t("viewAllWords", { count: totalWords })}</button>
								</div>
							</div>
						) : (
							<>
								<div className={styles.tableWrap}>
									<table className={styles.table}>
										<caption className="sr-only">{t("title")}</caption>
										<thead>
											<tr>
												{[
													"word",
													"meaning",
													"example",
													"status",
													"actions",
												].map((label) => (
													<th key={label} scope="col">
														{t(label)}
														{label === "example" && words.some((word) => word.exampleVietnamese) && (
															<button type="button" className={styles.exampleHeadToggle} aria-pressed={showExampleTranslations} aria-label={t(showExampleTranslations ? "hideExampleTranslations" : "showExampleTranslations")} title={t(showExampleTranslations ? "hideExampleTranslations" : "showExampleTranslations")} onClick={toggleExampleTranslations}>
																<Languages size={16} aria-hidden="true" />
															</button>
														)}
													</th>
												))}
											</tr>
										</thead>
										<tbody>
											{visible.map((word) => {
												const status = getWordStatus(word, now);
												const Icon = statusIcons[status];
												const isMastered = (masteredPending[word._id] ?? (word.status === true)) === true;
												const wordParts = getPartsOfSpeech?.(word.english) || [];
												return (
													<tr key={word._id}>
														<th scope="row">
															<div className={styles.word}>
																<strong>{word.english}</strong>
																<span className={styles.statusDot} data-status={status} role="img" aria-label={t(status)} />
																<button
																	onClick={() =>
																		setAudioError(!speakWord(word.english))
																	}
																	aria-label={t("audio", {
																		word: word.english,
																	})}
																>
																	<Volume2 size={19} />
																</button>
															</div>
																	{(word.pronunciation?.trim() || wordParts.length > 0) && <div className={styles.mobileMetadata}>
																		{word.pronunciation?.trim() && <span>{word.pronunciation}</span>}
																		{wordParts.length > 0 && <span className={styles.posChip}>{wordParts.map((pos) => t(`partOfSpeech.${pos}`)).join(", ")}</span>}
																	</div>}
														</th>
														<td className={styles.meaning}>
															{word.vietnamese}
														</td>
														<td className={styles.example}>
															{word.example && <ExampleCell word={word} t={t} playing={playingExample === word._id} onPlay={() => playExample(word)} showTranslation={showExampleTranslations} />}
														</td>
														<td className={styles.statusCell}>
															<span
																className={styles.badge}
																data-status={status}
															>
																<Icon size={14} />
																{t(status)}
															</span>
														</td>
																	<td className={styles.actions}>
																		<div className={styles.desktopActions}>
															<button
																type="button"
																className={styles.masteredButton}
																aria-pressed={isMastered}
																aria-label={t(isMastered ? "masteredToggleOn" : "masteredToggleOff", { word: word.english })}
																title={t(isMastered ? "masteredTipOn" : "masteredTipOff")}
																disabled={masteredPending[word._id] !== undefined}
																onClick={() => void toggleMastered(word)}
															>
																<CheckCircle2 size={17} />
															</button>
															<button
																onClick={() => setEditor({ word })}
																aria-label={`${t("edit")} ${word.english}`}
															>
																<Pencil size={17} />
															</button>
															<button
																onClick={() => setDeleting(word)}
																aria-label={`${t("remove")} ${word.english}`}
															>
																<Trash2 size={17} />
															</button>
																		</div>
																		<div className={styles.mobileActions} ref={openWordMenu === word._id ? wordMenuRef : null}>
																			<button type="button" aria-label={t("wordActions", { word: word.english })} aria-expanded={openWordMenu === word._id} aria-haspopup="true" onClick={() => setOpenWordMenu(openWordMenu === word._id ? null : word._id)}><MoreVertical size={20} aria-hidden="true" /></button>
																			{openWordMenu === word._id && <div className={`sj-dropdown ${styles.wordMenu}`}>
																				<button type="button" disabled={masteredPending[word._id] !== undefined} onClick={() => { setOpenWordMenu(null); void toggleMastered(word); }}><CheckCircle2 size={17} aria-hidden="true" />{t(isMastered ? "menuUnmaster" : "menuMaster")}</button>
																				<button type="button" onClick={() => { setOpenWordMenu(null); setEditor({ word }); }}><Pencil size={17} aria-hidden="true" />{t("menuEdit")}</button>
																				<button type="button" onClick={() => { setOpenWordMenu(null); setDeleting(word); }}><Trash2 size={17} aria-hidden="true" />{t("remove")}</button>
																			</div>}
																		</div>
														</td>
													</tr>
												);
											})}
										</tbody>
									</table>
								<nav className={styles.pagination} aria-label={t("paginationLabel")}>
									<div className={styles.paginationControls}>
										<button type="button" className={styles.paginationCircle} aria-label={t("firstPage")} disabled={currentPage === 1} onClick={() => setPage(1)}>«</button>
										<button type="button" className={styles.paginationText} disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>{t("previous")}</button>
										{pageNumbers.map(number => (
											<button key={number} type="button" className={`${styles.paginationCircle} ${styles.desktopPageNumber}`} aria-label={t("pageNumber", { number })} aria-current={number === currentPage ? "page" : undefined} onClick={() => setPage(number)}>{number}</button>
										))}
										{mobilePageNumbers.map(number => (
											<button key={`mobile-${number}`} type="button" className={`${styles.paginationCircle} ${styles.mobilePageNumber}`} aria-label={t("pageNumber", { number })} aria-current={number === currentPage ? "page" : undefined} onClick={() => setPage(number)}>{number}</button>
										))}
										<button type="button" className={styles.paginationText} disabled={currentPage === pages} onClick={() => setPage(currentPage + 1)}>{t("next")}</button>
										<button type="button" className={styles.paginationCircle} aria-label={t("lastPage")} disabled={currentPage === pages} onClick={() => setPage(pages)}>»</button>
									</div>
									<span className={styles.paginationSummary} aria-live="polite">{t("pageSummary", { current: currentPage, total: pages, count: filtered.length })}</span>
								</nav>
								</div>
							</>
						)}
					</div>
				</div>
			</div>
			{editor && (
				<WordDialog
					word={editor.word}
					t={t}
					onClose={() => setEditor(null)}
					onSave={saveWord}
					categoryOptions={categoryOptions}
					defaultCategory={categoryOptions.some((option) => option.value === selectedSource) ? selectedSource : ""}
				/>
			)}
			{deletedWord !== null && (
				<div role="status" aria-live="polite" className={styles.deletedToast}>
					<CheckCircle2 size={20} aria-hidden="true" />
					<span>{t("deleteSuccess", { word: deletedWord })}</span>
				</div>
			)}
			{deleting && (
				<DeleteDialog
					word={deleting}
					t={t}
					onClose={() => setDeleting(null)}
					onDelete={deleteWord}
				/>
			)}
		</main>
	);
}
