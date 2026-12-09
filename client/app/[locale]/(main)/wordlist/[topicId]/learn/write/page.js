"use client";

import { useEffect, useLayoutEffect, useReducer, useRef, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { loadVocabulary, isReviewDue, speakWord, vocabularyKey } from "@/app/_lib/vocabulary.mjs";
import { practiceCandidates } from "@/app/_lib/wordlistSourceFilter.mjs";
import { makePracticeBatch, normalizeWritingAnswer } from "@/app/_lib/notebookPractice.mjs";
import { useCorrectFeedback } from "@/app/_lib/useCorrectFeedback.mjs";
import { resourceCache } from "@/app/_lib/resourceCache.mjs";
import { useAuth } from "@/app/_contexts/AuthContext";
import { isReviewCompletionReady } from "@/app/_lib/reviewSaveController.mjs";
import { createMistakeReviewSession } from "@/app/_lib/mistakeReviewSession.mjs";
import { createReviewQuestionState, reviewQuestionReducer } from "@/app/_lib/reviewQuestionState.mjs";
import { submitQuizletReviewAnswer } from "@/app/_lib/quizletReviewAction.mjs";
import { useBackgroundReviewSave } from "@/app/_lib/useBackgroundReviewSave.mjs";
import {
	CheckCircle2,
	PenLine,
	Volume2,
	XCircle,
} from "lucide-react";

import Loading from "@/app/_components/loading";
import { ReviewPendingCompletion, ReviewSaveNotice } from "@/app/_components/review/BackgroundReviewSave";
import {
	ReviewCompletion,
	ReviewShell,
	ReviewStatus,
} from "@/app/_components/review/ReviewLayout";

export default function WriteReviewPage() {
	const t = useTranslations("WordlistReview");
	const tError = useTranslations("ErrorPages");
	const { topicId } = useParams();
	const { user, loading: authLoading } = useAuth();
	const userId = user?._id || user?.id;
	const searchParams = useSearchParams();
	const dueOnly = searchParams.get("reviewMode") === "due" || searchParams.get("status") === "review";
	const filterQuery = searchParams.toString();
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
	const reviewSave = useBackgroundReviewSave();
	const { resetAnswers, pending, failed } = reviewSave;
	const [sessionFinished, setSessionFinished] = useState(false);
	const [practiceMode, setPracticeMode] = useState(false);
	const [showHint, setShowHint] = useState(false);

	const currentIndex = sessionState?.currentIndex ?? 0;
	const waitingForContinue = sessionState?.waitingForContinue ?? false;
	const currentWord = words[currentIndex];
	const correctFeedback = useCorrectFeedback(state => {
		dispatchQuestionState({ type: "session-changed", sessionState: state });
		if (state.finished) setSessionFinished(true);
	});

	useLayoutEffect(() => {
		if (authLoading) return;
		if (!userId) return;
		let cancelled = false;
		const cached = resourceCache.read(userId, vocabularyKey(topicId), true).data;
		function installWords(vocabulary) {
			const candidates = practiceCandidates(vocabulary, { topicId, dueOnly, filters: Object.fromEntries(new URLSearchParams(filterQuery)) });
			const batch = makePracticeBatch(candidates, dueOnly);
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
	}, [topicId, dueOnly, userId, authLoading, reviewKey, filterQuery, loadRetryCount]);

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
			dispatchQuestionState({ type: "session-changed", sessionState: next.state });
			if (next.state.finished) setSessionFinished(true);
		}
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, [waitingForContinue]);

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
		if (step.firstAttempt) {
			if (!isCorrect) setMissedWords(previous => [...previous, currentWord]);
			setResults((previous) => ({
				...previous,
				[isCorrect ? "correct" : "wrong"]:
					previous[isCorrect ? "correct" : "wrong"] + 1,
			}));
		}
		if (!isCorrect) {
			dispatchQuestionState({ type: "feedback", value: { ...step.feedback, example: currentWord.example, pronunciation: currentWord.pronunciation } });
			dispatchQuestionState({ type: "session-changed", sessionState: step.state });
			return;
		}
		dispatchQuestionState({ type: "feedback", value: { ...step.feedback, example: currentWord.example } });
		correctFeedback.start(step.state);
	}

	function continueAfterWrong() {
		const nextSession = sessionRef.current?.continueAfterWrong();
		if (!nextSession?.accepted) return;
		dispatchQuestionState({ type: "session-changed", sessionState: nextSession.state });
		if (nextSession.state.finished) setSessionFinished(true);
	}

	function handleSubmit(event) {
		event.preventDefault();
		if (correctFeedback.pending) correctFeedback.advance();
		else if (waitingForContinue) continueAfterWrong();
		else checkAnswer();
	}

	function restartReview(retryWords = originalWordsRef.current, practice = true) {
		setShowHint(false);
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
				title={t("common.openError")}
				message={t(`common.${error || "signInError"}`)}
				actionLabel={!topicId && userId && error && error !== "signInError" ? tError("retry") : undefined}
				onAction={!topicId && userId && error && error !== "signInError" ? retryVocabularyLoad : undefined}
				onBack={() => router.push(topicId ? `/wordlist/${topicId}` : "/wordlist")}
			/>
		);
	}

	if (sessionFinished && !isReviewCompletionReady(sessionFinished, pending)) {
		return <ReviewPendingCompletion pending={pending} failed={failed} showSavingNotice={false} onBack={() => router.push(topicId ? `/wordlist/${topicId}` : "/wordlist")} />;
	}

	if (sessionFinished) {
		const total = results.correct + results.wrong;
		const accuracy = total > 0 ? Math.round((results.correct / total) * 100) : 0;

		return <>
			<ReviewCompletion
				onContinue={remainingWords.some(word => isReviewDue(word)) ? () => {
					const batch = makePracticeBatch(remainingWords, dueOnly);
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
			<ReviewSaveNotice pending={0} failed={failed} />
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
			current={sessionState?.current ?? 1}
			total={sessionState?.total ?? words.length}
			remaining={sessionState?.remaining}
			completed={Math.max(0, (sessionState?.current ?? 1) - 1)}
			onBack={() => router.push(topicId ? `/wordlist/${topicId}` : "/wordlist")}
		>

			<form onSubmit={handleSubmit} onClickCapture={() => { if (correctFeedback.pending) correctFeedback.advance(); }}>
				<div className="relative overflow-hidden rounded-[28px] border border-primary/30 bg-gradient-to-br from-surface via-surface-muted to-surface p-6 sm:p-10">
						<div className="relative">
							<p className="text-sm font-semibold text-brand-text">
								{t("writing.vietnameseMeaning")}
							</p>
							<h2 className="mt-4 max-w-2xl break-words text-4xl font-bold leading-tight tracking-tight sm:text-6xl">
								{currentWord.vietnamese}
							</h2>

							<div className="mt-9 flex items-center justify-between gap-3">
								<label htmlFor="write-answer" className="text-sm font-medium text-slate-400">{t("writing.answerLabel")}</label>
								{!waitingForContinue && <button type="button" onClick={() => setShowHint(true)} className="text-xs text-slate-400 hover:text-amber-400">💡 {t("writing.hint")}</button>}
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
								placeholder={t("writing.placeholder")}
								className={`mt-2 w-full rounded-2xl border bg-input px-5 py-4 text-xl font-semibold text-main outline-none transition placeholder:font-normal placeholder:text-muted focus:ring-4 sm:px-6 sm:py-5 sm:text-2xl ${waitingForContinue ? "border-red-500/60" : "border-app focus:border-primary focus:ring-primary/15"}`}
							/>
							{showHint && !waitingForContinue && <p className="mt-2 text-sm tracking-wider text-amber-300" aria-live="polite">{currentWord.english.replace(/[\p{L}\p{N}]+/gu, (part) => Array.from(part).map((character, index) => index === 0 ? character : "_").join(" "))}</p>}
							{lastFeedback && (
								<div aria-live="polite" className={`mt-4 flex items-start justify-between gap-3 rounded-xl px-3 py-2 text-sm ${lastFeedback.type === "correct" ? "bg-emerald-500/10 text-emerald-300" : "bg-red-500/10 text-red-300"}`}>
									<div>{lastFeedback.type === "correct" ? t("common.correct") : t("common.incorrect", { answer: lastFeedback.answer })}
									{lastFeedback.type === "wrong" && lastFeedback.pronunciation && <span className="mt-1 block font-mono text-slate-300">{lastFeedback.pronunciation}</span>}
									{lastFeedback.example && <span className="mt-1 block text-slate-300">“{lastFeedback.example}”</span>}</div>
									<button type="button" onClick={() => speakWord(currentWord.english)} aria-label={t("flashcard.playAudio", { word: currentWord.english })} className="shrink-0 rounded-full p-2 text-teal-400 hover:bg-teal-500/20"><Volume2 size={18} aria-hidden="true" /></button>
								</div>
							)}

							<button
								type="submit"
								disabled={!waitingForContinue && !answer.trim()}
								className="mt-6 w-full rounded-xl bg-primary px-6 py-4 text-lg font-semibold text-white transition hover:bg-primary-hover active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40"
							>
								{waitingForContinue ? t("common.continue") : t("common.check")}
							</button>
							<p className="mt-2 text-center text-xs text-slate-400">{t("writing.keyboardHint")}</p>
						</div>
				</div>
			</form>
		</ReviewShell>
		<ReviewSaveNotice pending={0} failed={failed} />
		</>
	);
}
