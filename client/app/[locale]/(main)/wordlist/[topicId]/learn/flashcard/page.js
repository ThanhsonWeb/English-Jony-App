"use client";

import { useCallback, useEffect, useLayoutEffect, useReducer, useRef, useState } from "react";
import { useDelayedFinish } from "@/app/_lib/useDelayedFinish.mjs";
import { useParams, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import styles from "./flashcard.module.css";
import { loadVocabulary, isReviewDue, vocabularyKey } from "@/app/_lib/vocabulary.mjs";
import { practiceCandidates } from "@/app/_lib/wordlistSourceFilter.mjs";
import { isFreePractice, makePracticeBatch, practiceSize } from "@/app/_lib/notebookPractice.mjs";
import { resourceCache } from "@/app/_lib/resourceCache.mjs";
import { useAuth } from "@/app/_contexts/AuthContext";
import { getFlashcardFaceContent } from "@/app/_lib/flashcardFace.mjs";
import { createReviewQuestionState, reviewQuestionReducer } from "@/app/_lib/reviewQuestionState.mjs";
import { playQuizSfx, QUIZ_SFX_MUTED_KEY } from "@/app/_lib/quizSfx.mjs";
import { useWordPronunciation } from "@/app/_lib/useWordPronunciation.mjs";
import { CheckCircle2, Layers3, Volume2 } from "lucide-react";
import Loading from "@/app/_components/loading";
import { ReviewSaveNotice, useBackgroundReviewSave } from "@/app/_components/review/BackgroundReviewSave";
import {
	ReviewCompletion,
	ReviewShell,
	ReviewStatus,
	SfxToggleButton,
} from "@/app/_components/review/ReviewLayout";

function Page() {
	const t = useTranslations("WordlistReview");
	const tError = useTranslations("ErrorPages");
	const { topicId } = useParams();
	const { user, loading: authLoading } = useAuth();
	const userId = user?._id || user?.id;
	const searchParams = useSearchParams();
	const dueOnly = searchParams.get("reviewMode") === "due" || searchParams.get("status") === "review";
	const filterQuery = searchParams.toString();
	const batchSize = practiceSize(searchParams.get("limit"));
	const reviewKey = `${userId}:${topicId}:${filterQuery}`;
	const router = useRouter();
	const [practiceMode, setPracticeMode] = useState(false);
	const [loading, setLoading] = useState(true);
	const [loadedUserId, setLoadedUserId] = useState(null);
	const [error, setError] = useState("");
	const [loadRetryCount, setLoadRetryCount] = useState(0);
	const [words, setWords] = useState([]);
	const originalWords = useRef([]);
	const [remainingWords, setRemainingWords] = useState([]);
	const [questionState, dispatchQuestionState] = useReducer(
		reviewQuestionReducer,
		{ currentIndex: 0 },
		createReviewQuestionState,
	);
	const currentIndex = questionState.sessionState.currentIndex;
	const showAnswer = questionState.revealed;
	const [sessionFinished, setSessionFinished] = useState(false);
	const [finishing, finishSession] = useDelayedFinish(useCallback(() => setSessionFinished(true), []));
	const [hasFlipped, setHasFlipped] = useState(false);
	const [uncertainWords, setUncertainWords] = useState([]);
	const [results, setResults] = useState({
		forgot: 0,
		hard: 0,
		medium: 0,
		easy: 0,
	});

	const currentWord = words[currentIndex];
	const frontContent = currentWord ? getFlashcardFaceContent(currentWord, "front") : null;
	const backContent = currentWord ? getFlashcardFaceContent(currentWord, "back") : null;
	const { submitAnswer, resetAnswers, pending, failed } = useBackgroundReviewSave();
	const { play: playPronunciation, stop: stopPronunciation } = useWordPronunciation();
	const [muted, setMuted] = useState(false);
	useEffect(() => {
		try { const saved = localStorage.getItem(QUIZ_SFX_MUTED_KEY) === "1"; queueMicrotask(() => setMuted(saved)); } catch { /* Storage is optional. */ }
	}, []);
	useEffect(() => stopPronunciation, [currentIndex, stopPronunciation]);

	function toggleSfx() {
		const next = !muted;
		setMuted(next);
		try { localStorage.setItem(QUIZ_SFX_MUTED_KEY, next ? "1" : "0"); } catch { /* Storage is optional. */ }
	}

	function revealCard() {
		setHasFlipped(true);
		dispatchQuestionState({ type: "reveal", value: true });
		playPronunciation(currentWord);
	}
	// get all word of that topic
	useLayoutEffect(() => {
		if (authLoading) return;
		if (!userId) return;
		const controller = new AbortController();
		function installBatch(vocabulary) {
			const candidates = practiceCandidates(vocabulary, { topicId, dueOnly, filters: Object.fromEntries(new URLSearchParams(filterQuery)) });
			const batch = makePracticeBatch(candidates, dueOnly, batchSize);
			setPracticeMode(isFreePractice(batch.selected, dueOnly));
			setRemainingWords(batch.remaining);
			originalWords.current = batch.selected;
			setWords(batch.selected);
		}
		const cached = resourceCache.read(userId, vocabularyKey(topicId), true).data;
		if (Array.isArray(cached)) {
			queueMicrotask(() => {
				if (controller.signal.aborted) return;
				installBatch(cached);
				setLoadedUserId(reviewKey);
				setLoading(false);
			});
		}
		async function fetchWords() {
			try {
				const vocabulary = await loadVocabulary(userId, topicId);
				if (!controller.signal.aborted && !Array.isArray(cached)) {
					installBatch(vocabulary);
				}
			} catch {
				if (!controller.signal.aborted && !Array.isArray(cached)) setError("loadError");
			} finally {
				if (!controller.signal.aborted) { setLoadedUserId(reviewKey); setLoading(false); }
			}
		}

		fetchWords();
		return () => controller.abort();
	}, [topicId, dueOnly, userId, authLoading, reviewKey, filterQuery, loadRetryCount, batchSize]);

	function retryVocabularyLoad() {
		if (!userId) return;
		setError("");
		setLoading(true);
		setLoadedUserId(null);
		setLoadRetryCount(count => count + 1);
	}

	function handleAnswer(level) {
		if (!currentWord || !showAnswer) return;
		const word = words[currentIndex];
		if (!submitAnswer(currentIndex, word._id, { mode: "flashcard", rating: ["again", "hard", "medium", "easy"][level], practice: practiceMode })) return;
		if (!muted) void playQuizSfx(level >= 2);
		if (level < 2) setUncertainWords(previous => [...previous, word]);
		const outcome = ["forgot", "hard", "medium", "easy"][level];
		setResults(previous => ({ ...previous, [outcome]: previous[outcome] + 1 }));
		if (currentIndex === words.length - 1) finishSession();
		else dispatchQuestionState({ type: "question-changed", index: currentIndex + 1 });
	}

	useEffect(() => {
		if (!currentWord || sessionFinished || loading || authLoading || !userId || error || loadedUserId !== reviewKey) return;
		function onKeyDown(event) {
			if (document.querySelector("dialog[open]")) return;
			if (event.repeat || event.altKey || event.metaKey || event.shiftKey || event.target.closest("input, textarea, select, [contenteditable='true']")) return;
			if ((event.key.toLowerCase() === "r" && !event.ctrlKey) || event.key === "Control") {
				playPronunciation(currentWord);
			} else if (!event.ctrlKey && event.code === "Space" && !showAnswer && !event.target.closest("button, a")) {
				event.preventDefault();
				revealCard();
			} else if (!event.ctrlKey && showAnswer && /^[1-4]$/.test(event.key)) {
				event.preventDefault();
				handleAnswer(Number(event.key) - 1);
			}
		}
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	});

	if (authLoading || (userId && (loading || loadedUserId !== reviewKey))) return <Loading />;
	if (error || !userId) return <ReviewStatus
		title={t("common.openError")}
		signIn={!userId}
		message={t(`flashcard.${error || "loadError"}`)}
		actionLabel={!topicId && userId && error ? tError("retry") : undefined}
		onAction={!topicId && userId && error ? retryVocabularyLoad : undefined}
		onBack={() => router.push(topicId ? `/wordlist/${topicId}` : "/wordlist")}
	/>;
	if (sessionFinished) {
		const total = results.forgot + results.hard + results.medium + results.easy;

		return <>
			<ReviewCompletion
				onContinue={remainingWords.some(word => isReviewDue(word)) ? () => {
					const batch = makePracticeBatch(remainingWords, dueOnly, batchSize);
					setRemainingWords(batch.remaining);
					originalWords.current = batch.selected;
					resetAnswers(); setHasFlipped(false); setWords(batch.selected); setUncertainWords([]); setPracticeMode(false);
					dispatchQuestionState({ type: "question-changed", index: 0 }); setSessionFinished(false);
					setResults({ forgot: 0, hard: 0, medium: 0, easy: 0 });
				} : undefined}
				message={t("flashcard.completion", { count: total })}
				recallRate={total ? Math.round((results.medium + results.easy) / total * 100) : 0}
				retryLabel={t("flashcard.retryUncertain", { count: uncertainWords.length })}
				onRetry={uncertainWords.length > 0 ? () => {
					resetAnswers();
					setHasFlipped(false);
					setWords(uncertainWords);
					setUncertainWords([]);
					setPracticeMode(true);
					dispatchQuestionState({ type: "question-changed", index: 0 });
					setSessionFinished(false);
					setResults({ forgot: 0, hard: 0, medium: 0, easy: 0 });
				} : undefined}
				stats={[
					{ label: t("flashcard.forgot"), value: results.forgot, tone: "red" },
					{ label: t("flashcard.hard"), value: results.hard, tone: "orange" },
					{ label: t("flashcard.remembered"), value: results.medium, tone: "blue" },
					{ label: t("flashcard.easy"), value: results.easy, tone: "emerald" },
				]}
				note={t("flashcard.note")}
				onRestart={() => {
					resetAnswers();
					setHasFlipped(false);
					setWords(originalWords.current);
					setUncertainWords([]);
					setPracticeMode(true);
					dispatchQuestionState({ type: "question-changed", index: 0 });
					setSessionFinished(false);
					setResults({ forgot: 0, hard: 0, medium: 0, easy: 0 });
				}}
				onBack={() => router.push(topicId ? `/wordlist/${topicId}` : "/wordlist")}
			/>
			<ReviewSaveNotice pending={pending} failed={failed} />
		</>;
	}

	if (!currentWord) {
		return (
			<ReviewStatus
				icon={<CheckCircle2 className="h-14 w-14 text-emerald-400" />}
				title={t("common.emptyTitle")}
				message={t("flashcard.emptyMessage")}
				onBack={() => router.push(topicId ? `/wordlist/${topicId}` : "/wordlist")}
			/>
		);
	}
	return (
		<>
		<ReviewShell
			started={!sessionFinished && (hasFlipped || currentIndex > 0)}
			savePending={pending}
			saveFailed={failed}
			title={t("flashcard.title")}
			description={t("flashcard.description")}
			icon={<Layers3 size={21} />}
			practiceMode={practiceMode}
			progressLabelKey="progressCard"
			headerAction={<SfxToggleButton muted={muted} onToggle={toggleSfx} />}
			current={currentIndex + 1}
			total={words.length}
			completed={finishing ? words.length : currentIndex}
			onBack={() => router.push(topicId ? `/wordlist/${topicId}` : "/wordlist")}
		>

				{/* ================= FLASHCARD ================= */}
				<div className={`${styles.scene} relative`}>
					<span className="pointer-events-none absolute left-5 top-5 z-10 rounded-full bg-primary-soft px-3 py-1 text-xs font-semibold text-brand-text">{t(showAnswer ? "flashcard.backLabel" : "flashcard.frontLabel")}</span>
					<button type="button" className="absolute right-5 top-5 z-10 rounded-full bg-primary-soft p-3 text-brand-text transition hover:bg-primary/20 focus-visible:outline-2 focus-visible:outline-brand-text" aria-label={t("flashcard.playAudio", { word: currentWord.english })} onClick={(event) => { event.stopPropagation(); playPronunciation(currentWord); }}><Volume2 size={20} aria-hidden="true" /></button>
					<button
						type="button"
						aria-pressed={showAnswer}
						aria-label={t(showAnswer ? "flashcard.flipBack" : "flashcard.reveal")}
						onClick={() => { if (showAnswer) dispatchQuestionState({ type: "reveal", value: false }); else revealCard(); }}
		className={`${styles.card} ${showAnswer ? styles.flipped : ""} relative w-full select-none rounded-[28px] border border-b-[6px] border-primary/30 bg-gradient-to-br from-surface via-surface-muted to-surface text-center shadow-md shadow-primary/10 transition-colors hover:border-primary/50 hover:shadow-lg hover:shadow-primary/15`}
					>
			<span className={`${styles.flipper} ${showAnswer ? styles.flipperFlipped : ""}`} data-visible-face={showAnswer ? "back" : "front"}>
			<span className={`${styles.face} ${styles.front} px-5 py-8 sm:px-10 sm:py-10`} aria-hidden={showAnswer}>
							<span className="absolute left-6 top-6 h-2 w-2 rounded-full bg-primary/40" />
							<span className="absolute right-8 top-8 h-1.5 w-1.5 rounded-full bg-primary/30" />
							<span className="flex w-full flex-col items-center justify-center">
								<span className="max-w-full break-words text-5xl font-bold tracking-tight text-main sm:text-6xl">
									{frontContent.primary}
								</span>
								{frontContent.pronunciation && (
									<span className="mt-3 break-words font-mono text-sm text-brand-text sm:text-base">
										{frontContent.pronunciation}
									</span>
								)}
							</span>
			</span>

			<span className={`${styles.face} ${styles.back} px-5 pb-8 pt-14 sm:px-10 sm:py-10`} aria-hidden={!showAnswer}>
							<span className="absolute left-6 top-6 h-2 w-2 rounded-full bg-primary/40" />
							<span className="absolute right-8 top-8 h-1.5 w-1.5 rounded-full bg-primary/30" />
							<span className="flex w-full flex-col items-center justify-center">
								<span className="mb-3 text-sm font-medium text-brand-text">{backContent.context}</span>
								<span className="max-w-full break-words text-4xl font-bold tracking-tight text-main max-sm:text-3xl sm:text-5xl">
									{backContent.primary}
								</span>
								{backContent.example && (
									<span className="mt-6 max-w-xl border-t border-primary/20 px-4 pt-5 text-sm italic leading-relaxed text-secondary">
										“{backContent.example}”
									</span>
								)}
								<span className="mt-6 text-xs text-secondary">{t("flashcard.flipBack")}</span>
							</span>
			</span>
			</span>
					</button>
				</div>
				{/* ================= ANSWER SECTION ================= */}
				{!showAnswer ? <div className="mt-4"><button type="button" className={`${styles.flipAction} w-full rounded-xl bg-primary px-6 py-4 text-lg font-semibold text-white transition hover:bg-primary-hover active:scale-[0.99]`} onClick={revealCard}><span className="sm:hidden">{t("flashcard.flipActionMobile")}</span><span className="hidden sm:inline">{t("flashcard.flipAction")}</span></button></div> : <div className="mt-4">
					<div className="mb-2 flex items-center justify-between">
						<p className="text-sm font-medium text-secondary">
							{t("flashcard.recallQuestion")}
						</p>

						<p className="hidden text-xs text-muted sm:block">
							{t("flashcard.chooseLevel")}
						</p>
					</div>

					<div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
						{/* Forgot */}
						<button
							onClick={() => handleAnswer(0)}
							className="
							relative flex min-w-0 cursor-pointer flex-col items-center justify-center
							rounded-xl border border-b-4 border-red-500/20
							bg-red-500/5
							px-2 py-3
							text-red-400
							transition-all duration-200
							hover:-translate-y-0.5
							hover:border-red-500/40
							hover:bg-red-500/10
							active:scale-[0.97]
						"
						>
							<kbd aria-hidden="true" className="absolute right-2 top-1.5 hidden h-5 min-w-5 items-center justify-center rounded border border-current/40 px-1 font-sans text-xs font-semibold opacity-80 sm:flex">1</kbd><span className="text-sm font-medium sm:text-base">
								😵 {t("flashcard.forgot")}
							</span>

						</button>

						{/* Hard */}
						<button
							onClick={() => handleAnswer(1)}
							className="
							relative flex min-w-0 cursor-pointer flex-col items-center justify-center
							rounded-xl border border-b-4 border-orange-500/20
							bg-orange-500/5
							px-2 py-3
							text-orange-400
							transition-all duration-200
							hover:-translate-y-0.5
							hover:border-orange-500/40
							hover:bg-orange-500/10
							active:scale-[0.97]
						"
						>
							<kbd aria-hidden="true" className="absolute right-2 top-1.5 hidden h-5 min-w-5 items-center justify-center rounded border border-current/40 px-1 font-sans text-xs font-semibold opacity-80 sm:flex">2</kbd><span className="text-sm font-medium sm:text-base">😓 {t("flashcard.hard")}</span>

						</button>

						{/* Medium */}
						<button
							onClick={() => handleAnswer(2)}
							className="
							relative flex min-w-0 cursor-pointer flex-col items-center justify-center
							rounded-xl border border-b-4 border-primary/20
							bg-primary-soft
							px-2 py-3
							text-brand-text
							transition-all duration-200
							hover:-translate-y-0.5
							hover:border-primary/50
							hover:bg-primary/15
							active:scale-[0.97]
						"
						>
							<kbd aria-hidden="true" className="absolute right-2 top-1.5 hidden h-5 min-w-5 items-center justify-center rounded border border-current/40 px-1 font-sans text-xs font-semibold opacity-80 sm:flex">3</kbd><span className="text-sm font-medium sm:text-base">
								🙂 {t("flashcard.remembered")}
							</span>

						</button>

						{/* Easy */}
						<button
							onClick={() => handleAnswer(3)}
							className="
							relative flex min-w-0 cursor-pointer flex-col items-center justify-center
							rounded-xl border border-b-4 border-emerald-500/20
							bg-emerald-500/5
							px-2 py-3
							text-emerald-400
							transition-all duration-200
							hover:-translate-y-0.5
							hover:border-emerald-500/40
							hover:bg-emerald-500/10
							active:scale-[0.97]
						"
						>
							<kbd aria-hidden="true" className="absolute right-2 top-1.5 hidden h-5 min-w-5 items-center justify-center rounded border border-current/40 px-1 font-sans text-xs font-semibold opacity-80 sm:flex">4</kbd><span className="text-sm font-medium sm:text-base">✅ {t("flashcard.easy")}</span>

						</button>
					</div>
				</div>}
		</ReviewShell>
		<ReviewSaveNotice pending={0} failed={failed} />
		</>
	);
}

export default Page;
