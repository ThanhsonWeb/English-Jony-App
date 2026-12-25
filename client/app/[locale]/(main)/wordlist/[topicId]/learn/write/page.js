"use client";

import { useCallback, useEffect, useLayoutEffect, useReducer, useRef, useState } from "react";
import { useDelayedFinish } from "@/app/_lib/useDelayedFinish.mjs";
import { useParams, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { loadVocabulary, isReviewDue, vocabularyKey } from "@/app/_lib/vocabulary.mjs";
import { practiceCandidates } from "@/app/_lib/wordlistSourceFilter.mjs";
import { isFreePractice, makePracticeBatch, practiceSize, normalizeWritingAnswer } from "@/app/_lib/notebookPractice.mjs";
import { useCorrectFeedback } from "@/app/_lib/useCorrectFeedback.mjs";
import { resourceCache } from "@/app/_lib/resourceCache.mjs";
import { useAuth } from "@/app/_contexts/AuthContext";
import { createMistakeReviewSession } from "@/app/_lib/mistakeReviewSession.mjs";
import { createReviewQuestionState, reviewQuestionReducer } from "@/app/_lib/reviewQuestionState.mjs";
import { submitQuizletReviewAnswer } from "@/app/_lib/quizletReviewAction.mjs";
import { useBackgroundReviewSave } from "@/app/_lib/useBackgroundReviewSave.mjs";
import { playQuizSfx, QUIZ_SFX_MUTED_KEY } from "@/app/_lib/quizSfx.mjs";
import { useWordPronunciation } from "@/app/_lib/useWordPronunciation.mjs";
import { reviewScheduleLabel } from "@/app/_lib/reviewScheduleLabel.mjs";
import { ReviewFeedbackBanner } from "@/app/_components/review/ReviewFeedbackBanner";
import {
	CheckCircle2,
	PenLine,
	Volume2,
	XCircle,
} from "lucide-react";

import Loading from "@/app/_components/loading";
import { ReviewSaveNotice } from "@/app/_components/review/BackgroundReviewSave";
import {
	ReviewCompletion,
	SfxToggleButton,
	ReviewShell,
	ReviewStatus,
} from "@/app/_components/review/ReviewLayout";

export default function WriteReviewPage() {
	const t = useTranslations("WordlistReview");
	const tError = useTranslations("ErrorPages");
	const locale = useLocale();
	const { topicId } = useParams();
	const { user, loading: authLoading } = useAuth();
	const userId = user?._id || user?.id;
	const searchParams = useSearchParams();
	const dueOnly = searchParams.get("reviewMode") === "due" || searchParams.get("status") === "review";
	const filterQuery = searchParams.toString();
	const batchSize = practiceSize(searchParams.get("limit"));
	const reviewKey = `${userId}:${topicId}:${filterQuery}`;
	const router = useRouter();
	const inputRef = useRef(null);
	const sessionRef = useRef(null);
	const originalWordsRef = useRef([]);
	const [remainingWords, setRemainingWords] = useState([]);
	const [words, setWords] = useState([]);
	const [missedWords, setMissedWords] = useState([]);
	const [questionState, dispatchQuestionState] = useReducer(reviewQuestionReducer, null, createReviewQuestionState);
	const sessionState = questionState.sessionState;
	const answer = questionState.answer;
	const lastFeedback = questionState.feedback;
	const [results, setResults] = useState({ correct: 0, wrong: 0 });
	const [loading, setLoading] = useState(true);
	const [loadedUserId, setLoadedUserId] = useState(null);
	const [error, setError] = useState("");
	const [loadRetryCount, setLoadRetryCount] = useState(0);
	const [schedule, setSchedule] = useState(null);
	const [muted, setMuted] = useState(false);
	const onReviewSaved = useCallback((wordId, word, input) => {
		if (word?.nextReview && Number.isFinite(new Date(word.nextReview).getTime())) setSchedule({ wordId, nextReview: word.nextReview, lastReviewedAt: word.lastReviewedAt, practice: input.practice });
	}, []);
	const reviewSave = useBackgroundReviewSave(onReviewSaved);
	const { resetAnswers, pending, failed } = reviewSave;
	const [sessionFinished, setSessionFinished] = useState(false);
	const [finishing, finishSession] = useDelayedFinish(useCallback(() => setSessionFinished(true), []));
	const [practiceMode, setPracticeMode] = useState(false);
	const [showHint, setShowHint] = useState(false);

	const currentIndex = sessionState?.currentIndex ?? 0;
	const questionNumber = sessionState?.current;
	const questionPhase = sessionState?.phase;
	const waitingForContinue = sessionState?.waitingForContinue ?? false;
	const currentWord = words[currentIndex];
	const correctFeedback = useCorrectFeedback(state => {
		if (state.finished) finishSession();
		else dispatchQuestionState({ type: "session-changed", sessionState: state });
	});

	useEffect(() => {
		try { const saved = localStorage.getItem(QUIZ_SFX_MUTED_KEY) === "1"; queueMicrotask(() => setMuted(saved)); } catch { /* Storage is optional. */ }
	}, []);

	function toggleSfx() {
		const next = !muted;
		setMuted(next);
		try { localStorage.setItem(QUIZ_SFX_MUTED_KEY, next ? "1" : "0"); } catch { /* Storage is optional. */ }
	}

	const { play: playPronunciation, stop: stopPronunciation } = useWordPronunciation();

	// Stop the previous word's audio when the question changes or the page closes.
	useEffect(() => stopPronunciation, [currentIndex, questionNumber, questionPhase, stopPronunciation]);

	const showingResult = waitingForContinue || correctFeedback.pending;
	useEffect(() => {
		if (!showingResult) return;
		function onKeyDown(event) {
			if (document.querySelector("dialog[open]")) return;
			if (event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.key?.toLowerCase() !== "r") return;
			if (event.target instanceof HTMLElement && (event.target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(event.target.tagName))) return;
			event.preventDefault();
			playPronunciation(currentWord);
		}
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, [showingResult, currentWord, playPronunciation]);

	useLayoutEffect(() => {
		if (authLoading) return;
		if (!userId) return;
		let cancelled = false;
		const cached = resourceCache.read(userId, vocabularyKey(topicId), true).data;
		function installWords(vocabulary) {
			const candidates = practiceCandidates(vocabulary, { topicId, dueOnly, filters: Object.fromEntries(new URLSearchParams(filterQuery)) });
			const batch = makePracticeBatch(candidates, dueOnly, batchSize);
			setPracticeMode(isFreePractice(batch.selected, dueOnly));
			setRemainingWords(batch.remaining);
			originalWordsRef.current = batch.selected;
			sessionRef.current = createMistakeReviewSession(batch.selected.length);
			dispatchQuestionState({ type: "session-changed", sessionState: sessionRef.current.getSnapshot() });
			setWords(batch.selected);
		}
		if (Array.isArray(cached)) {
			queueMicrotask(() => {
				if (cancelled) return;
				installWords(cached);
				setLoadedUserId(reviewKey);
				setLoading(false);
			});
		}

		async function fetchWords() {
			try {
				const vocabulary = await loadVocabulary(userId, topicId);
				if (!cancelled && !Array.isArray(cached)) {
					installWords(vocabulary);
				}
			} catch (fetchError) {
				if (!cancelled && !Array.isArray(cached)) {
					setError(fetchError.message === "unauthorized" ? "signInError" : "loadError");
				}
			} finally {
				if (!cancelled) { setLoadedUserId(reviewKey); setLoading(false); }
			}
		}

		fetchWords();

		return () => {
			cancelled = true;
		};
	}, [topicId, dueOnly, userId, authLoading, reviewKey, filterQuery, loadRetryCount, batchSize]);

	function retryVocabularyLoad() {
		if (!userId) return;
		setError("");
		setLoading(true);
		setLoadedUserId(null);
		setLoadRetryCount(count => count + 1);
	}

	useEffect(() => {
		if (navigator.maxTouchPoints > 0 || window.matchMedia("(max-width: 767px), (any-pointer: coarse)").matches) return;
		if (!loading && !sessionFinished && !waitingForContinue) {
			inputRef.current?.focus();
		}
	}, [currentIndex, loading, sessionFinished, waitingForContinue]);

	useEffect(() => {
		if (!waitingForContinue) return;
		function onKeyDown(event) {
			if (document.querySelector("dialog[open]")) return;
			if (event.key !== "Enter" || event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
			event.preventDefault();
			const next = sessionRef.current?.continueAfterWrong();
			if (!next?.accepted) return;
			if (next.state.finished) finishSession();
			else dispatchQuestionState({ type: "session-changed", sessionState: next.state });
		}
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, [waitingForContinue, finishSession]);

	function checkAnswer() {
		if (!currentWord || !answer.trim() || correctFeedback.pending || sessionRef.current?.getSnapshot().waitingForContinue) return;
		setShowHint(false);
		const submittedAnswer = answer;
		const isCorrect =
			normalizeWritingAnswer(submittedAnswer) === normalizeWritingAnswer(currentWord.english);
		const step = submitQuizletReviewAnswer({
			reviewSave, session: sessionRef.current, index: currentIndex,
			wordId: currentWord._id, mode: "writing", answer: isCorrect ? currentWord.english : submittedAnswer,
			correctAnswer: currentWord.english,
			practice: practiceMode, correct: isCorrect,
		});
		if (!step.accepted) return;
		setSchedule(null);
		if (!muted) void playQuizSfx(isCorrect);
		// Let the short effect sound finish before reading the word aloud.
		playPronunciation(currentWord, muted ? 0 : 300);
		if (step.firstAttempt) {
			if (!isCorrect) setMissedWords(previous => [...previous, currentWord]);
			setResults((previous) => ({
				...previous,
				[isCorrect ? "correct" : "wrong"]:
					previous[isCorrect ? "correct" : "wrong"] + 1,
			}));
		}
		if (!isCorrect) {
			dispatchQuestionState({ type: "feedback", value: { ...step.feedback, firstAttempt: step.firstAttempt, example: currentWord.example, pronunciation: currentWord.pronunciation } });
			dispatchQuestionState({ type: "session-changed", sessionState: step.state });
			return;
		}
		dispatchQuestionState({ type: "feedback", value: { ...step.feedback, firstAttempt: step.firstAttempt, example: currentWord.example } });
		correctFeedback.start(step.state);
	}

	function continueAfterWrong() {
		const nextSession = sessionRef.current?.continueAfterWrong();
		if (!nextSession?.accepted) return;
		if (nextSession.state.finished) finishSession();
		else dispatchQuestionState({ type: "session-changed", sessionState: nextSession.state });
	}

	function handleSubmit(event) {
		event.preventDefault();
		if (correctFeedback.pending) correctFeedback.advance();
		else if (waitingForContinue) continueAfterWrong();
		else checkAnswer();
	}

	function restartReview(retryWords = originalWordsRef.current, practice = true) {
		setShowHint(false);
		setSchedule(null);
		resetAnswers();
		setWords(retryWords);
		setMissedWords([]);
		sessionRef.current = createMistakeReviewSession(retryWords.length);
		dispatchQuestionState({ type: "reset" });
		dispatchQuestionState({ type: "session-changed", sessionState: sessionRef.current.getSnapshot() });
		setPracticeMode(practice);
		setResults({ correct: 0, wrong: 0 });
		setSessionFinished(false);
	}

	if (authLoading || (userId && (loading || loadedUserId !== reviewKey))) return <Loading />;

	if (error || !userId) {
		return (
			<ReviewStatus
				icon={<XCircle className="h-12 w-12 text-red-400" />}
				signIn={!userId}
				title={t("common.openError")}
				message={t(`common.${error || "signInError"}`)}
				actionLabel={!topicId && userId && error && error !== "signInError" ? tError("retry") : undefined}
				onAction={!topicId && userId && error && error !== "signInError" ? retryVocabularyLoad : undefined}
				onBack={() => router.push(topicId ? `/wordlist/${topicId}` : "/wordlist")}
			/>
		);
	}


	if (sessionFinished) {
		const total = results.correct + results.wrong;
		const accuracy = total > 0 ? Math.round((results.correct / total) * 100) : 0;

		return <>
			<ReviewCompletion
				onContinue={remainingWords.some(word => isReviewDue(word)) ? () => {
					const batch = makePracticeBatch(remainingWords, dueOnly, batchSize);
					setRemainingWords(batch.remaining);
					originalWordsRef.current = batch.selected;
					restartReview(batch.selected, false);
				} : undefined}
				message={t("writing.completion", { count: total })}
				note={t("common.reviewMistakesNote")}
				retryLabel={t("common.retryMistakes", { count: missedWords.length })}
				onRetry={missedWords.length ? () => restartReview(missedWords) : undefined}
				stats={[
					{ label: t("common.correctStat"), value: results.correct, tone: "emerald" },
					{ label: t("common.wrongStat"), value: results.wrong, tone: "red" },
					{ label: t("common.accuracy"), value: `${accuracy}%`, tone: "blue" },
				]}
				onRestart={() => restartReview()}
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
				message={t("common.emptyMessage")}
				onBack={() => router.push(topicId ? `/wordlist/${topicId}` : "/wordlist")}
			/>
		);
	}

	const scheduleLabel = reviewScheduleLabel({ feedback: lastFeedback, practiceMode, schedule, word: currentWord, pending, failed, t, locale });

	const originalTotal = sessionState?.originalTotal ?? words.length;
	const progressText = sessionState?.phase === "mistakes"
		? t("common.retryProgress", { count: sessionState.remaining })
		: t("common.progress", { current: Math.min((sessionState?.firstPassDone ?? 0) + 1, originalTotal), total: originalTotal });

	return (
		<>
		<ReviewShell
			started={!sessionFinished && (results.correct + results.wrong > 0)}
			savePending={pending}
			saveFailed={failed}
			title={sessionState?.phase === "mistakes" ? t("common.mistakesTitle") : t("writing.title")}
			description={sessionState?.phase === "mistakes" ? t("common.mistakesDescription") : t("writing.description")}
			icon={<PenLine size={21} />}
			practiceMode={practiceMode}
			progressText={progressText}
			current={sessionState?.current ?? 1}
			total={sessionState?.total ?? words.length}
			remaining={sessionState?.remaining}
			completed={finishing ? sessionState?.total : Math.max(0, (sessionState?.current ?? 1) - 1)}
			onBack={() => router.push(topicId ? `/wordlist/${topicId}` : "/wordlist")}
			headerAction={<SfxToggleButton muted={muted} onToggle={toggleSfx} />}
		>

			<form onSubmit={handleSubmit} className={lastFeedback ? "pb-52 sm:pb-44" : ""} onClickCapture={() => { if (correctFeedback.pending) correctFeedback.advance(); }}>
				<div className="relative overflow-hidden rounded-[28px] border border-b-[6px] border-primary/30 bg-gradient-to-br from-surface via-surface-muted to-surface p-6 max-sm:p-4 sm:p-10">
						<div className="relative">
							<p className="text-sm font-semibold text-brand-text">
								{t("writing.vietnameseMeaning")}
							</p>
							<h2 className="mt-4 max-w-2xl break-words text-4xl font-bold leading-tight tracking-tight max-sm:mt-2 max-sm:text-3xl sm:text-6xl">
								{currentWord.vietnamese}
							</h2>

							<div className="mt-9 flex flex-col items-start gap-1 max-sm:mt-4 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
								<label htmlFor="write-answer" className="text-sm font-medium text-slate-400">{t("writing.answerLabel")}</label>
								{!showingResult && <div className="flex max-w-full flex-wrap items-center gap-x-3 sm:shrink-0">
									<button type="button" onClick={() => playPronunciation(currentWord)} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-medium text-slate-300 hover:bg-primary-soft hover:text-brand-text focus-visible:outline-2 focus-visible:outline-brand-text sm:min-h-0"><Volume2 size={16} aria-hidden="true" />{t("writing.listenHint")}</button>
									<button type="button" onClick={() => setShowHint(true)} className="min-h-11 rounded-lg px-2 py-1.5 text-sm font-medium text-slate-300 hover:bg-primary-soft hover:text-amber-400 focus-visible:outline-2 focus-visible:outline-brand-text sm:min-h-0">💡 {t("writing.hint")}</button>
								</div>}
							</div>
							<input
								ref={inputRef}
								id="write-answer"
								type="text"
								value={answer}
								onChange={(event) => dispatchQuestionState({ type: "answer", value: event.target.value })}
								disabled={waitingForContinue || correctFeedback.pending}
								autoComplete="off"
								spellCheck="false"
								autoCapitalize="none"
								autoCorrect="off"
								placeholder={t("writing.placeholder")}
								className={`mt-2 w-full rounded-2xl border border-b-4 bg-input px-5 py-4 max-sm:py-3 text-xl font-semibold text-main outline-none transition placeholder:font-normal placeholder:text-muted focus:ring-4 sm:px-6 sm:py-5 sm:text-2xl ${lastFeedback?.type === "wrong" ? "border-red-500/60" : lastFeedback?.type === "correct" ? "border-emerald-500/60" : "border-app focus:border-primary focus:ring-primary/15"}`}
							/>
							{lastFeedback?.type === "wrong" && <p className="mt-3 text-lg font-semibold text-emerald-300" aria-hidden="true">✓ {t("quiz.correctAnswer", { answer: currentWord.english })}</p>}
							{showHint && !waitingForContinue && <p className="mt-2 text-sm tracking-wider text-amber-300" aria-live="polite">{currentWord.english.replace(/[\p{L}\p{N}]+/gu, (part) => Array.from(part).map((character, index) => index === 0 ? character : "_").join(" "))}</p>}
							
							{!lastFeedback && <>
							<button
								type="submit"
								disabled={!answer.trim()}
								className="mt-6 w-full rounded-xl bg-primary px-6 py-4 text-lg font-semibold max-sm:mt-4 max-sm:py-3 text-white transition hover:bg-primary-hover active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40"
							>
								{t("common.check")}
							</button>
							<p className="mt-2 hidden text-center text-xs text-slate-400 sm:block">{t("writing.keyboardHint")}</p>
							</>}
						</div>
				</div>
			</form>
			{lastFeedback && <ReviewFeedbackBanner
				correct={lastFeedback.type === "correct"}
				srText={lastFeedback.type === "correct" ? t("common.correct") : t("common.incorrect", { answer: currentWord.english })}
				onReplay={() => playPronunciation(currentWord)}
				audioLabel={t("flashcard.playAudio", { word: currentWord.english })}
				continueLabel={`${t("common.continue")}${lastFeedback.type === "correct" ? ` (${correctFeedback.secondsLeft}s)` : ""}`}
				scheduleLabel={scheduleLabel}
				onContinue={lastFeedback.type === "correct" ? correctFeedback.advance : continueAfterWrong}
			>
				<div className="grid min-w-0 flex-1 gap-x-5 gap-y-1 break-words sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
					<div className="min-w-0">
						<p className="text-base sm:text-lg"><span className="font-medium text-[#ffffff]">{t("quiz.feedbackWord")}: </span><strong className="text-lg font-bold sm:text-2xl">{currentWord.english}</strong></p>
						{currentWord.pronunciation && <p className="text-sm italic text-[#ffffff] sm:mt-1 sm:text-base">{currentWord.pronunciation}</p>}
					</div>
					<div className="min-w-0">
						<p className="text-sm sm:text-lg"><strong>{t("quiz.feedbackMeaning")}: </strong>{currentWord.vietnamese}</p>
						{currentWord.example && <p className="text-sm italic text-[#ffffff] sm:mt-1 sm:text-base"><strong className="not-italic">{t("quiz.feedbackExample")}: </strong>{currentWord.example}</p>}
					</div>
				</div>
			</ReviewFeedbackBanner>}
		</ReviewShell>
		<ReviewSaveNotice pending={0} failed={failed} />
		</>
	);
}
