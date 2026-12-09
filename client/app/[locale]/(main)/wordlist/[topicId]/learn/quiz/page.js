"use client";

import { useCallback, useEffect, useLayoutEffect, useReducer, useRef, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { loadVocabulary, isReviewDue, speakWord, vocabularyKey } from "@/app/_lib/vocabulary.mjs";
import { practiceCandidates } from "@/app/_lib/wordlistSourceFilter.mjs";
import { makePracticeBatch } from "@/app/_lib/notebookPractice.mjs";
import { useCorrectFeedback } from "@/app/_lib/useCorrectFeedback.mjs";
import { resourceCache } from "@/app/_lib/resourceCache.mjs";
import { useAuth } from "@/app/_contexts/AuthContext";
import { isReviewCompletionReady } from "@/app/_lib/reviewSaveController.mjs";
import { createMistakeReviewSession } from "@/app/_lib/mistakeReviewSession.mjs";
import { createReviewQuestionState, reviewQuestionReducer } from "@/app/_lib/reviewQuestionState.mjs";
import { submitQuizletReviewAnswer } from "@/app/_lib/quizletReviewAction.mjs";
import { useBackgroundReviewSave } from "@/app/_lib/useBackgroundReviewSave.mjs";
import { buildQuestions, eligibleQuizWords, getUniqueTranslations, normalizeText } from "@/app/_lib/quizQuestions.mjs";
import { playQuizSfx } from "@/app/_lib/quizSfx.mjs";
import {
	Brain,
	Check,
	CheckCircle2,
	Volume2,
	VolumeX,
	X,
	XCircle,
} from "lucide-react";

import Loading from "@/app/_components/loading";
import { ReviewPendingCompletion, ReviewSaveNotice } from "@/app/_components/review/BackgroundReviewSave";
import {
	ReviewCompletion,
	ReviewShell,
	ReviewStatus,
} from "@/app/_components/review/ReviewLayout";

export default function QuizReviewPage() {
	const t = useTranslations("WordlistReview");
	const locale = useLocale();
	const tError = useTranslations("ErrorPages");
	const { topicId } = useParams();
	const { user, loading: authLoading } = useAuth();
	const userId = user?._id || user?.id;
	const searchParams = useSearchParams();
	const dueOnly = searchParams.get("reviewMode") === "due" || searchParams.get("status") === "review";
	const filterQuery = searchParams.toString();
	const reviewKey = `${userId}:${topicId}:${filterQuery}`;
	const router = useRouter();
	const reviewWordsRef = useRef([]);
	const [remainingWords, setRemainingWords] = useState([]);
	const vocabularyPoolRef = useRef([]);
	const formRef = useRef(null);
	const sessionRef = useRef(null);
	const [questions, setQuestions] = useState([]);
	const [questionState, dispatchQuestionState] = useReducer(reviewQuestionReducer, null, createReviewQuestionState);
	const sessionState = questionState.sessionState;
	const selectedChoice = questionState.selectedAnswer;
	const lastFeedback = questionState.feedback;
	const [results, setResults] = useState({ correct: 0, wrong: 0 });
	const [missedWords, setMissedWords] = useState([]);
	const [loading, setLoading] = useState(true);
	const [loadedUserId, setLoadedUserId] = useState(null);
	const [error, setError] = useState("");
	const [loadRetryCount, setLoadRetryCount] = useState(0);
	const [schedule, setSchedule] = useState(null);
	const [muted, setMuted] = useState(false);
	const [audioFailed, setAudioFailed] = useState(false);
	const audioRef = useRef(null);
	const reviewSave = useBackgroundReviewSave((wordId, word, input) => {
		if (word?.nextReview && Number.isFinite(new Date(word.nextReview).getTime())) setSchedule({ wordId, nextReview: word.nextReview, lastReviewedAt: word.lastReviewedAt, practice: input.practice });
	});
	const { resetAnswers, pending, failed } = reviewSave;
	const [sessionFinished, setSessionFinished] = useState(false);
	const [practiceMode, setPracticeMode] = useState(false);
	const [notEnoughChoices, setNotEnoughChoices] = useState(false);

	const currentIndex = sessionState?.currentIndex ?? 0;
	const questionNumber = sessionState?.current;
	const waitingForContinue = sessionState?.waitingForContinue ?? false;
	const currentQuestion = questions[currentIndex];
	const correctFeedback = useCorrectFeedback(state => {
		dispatchQuestionState({ type: "session-changed", sessionState: state });
		if (state.finished) setSessionFinished(true);
	});

	useEffect(() => {
		try { const saved = localStorage.getItem("studyjony-quiz-sfx-muted") === "1"; queueMicrotask(() => setMuted(saved)); } catch { /* Storage is optional. */ }
	}, []);

	useEffect(() => {
		if (!currentQuestion?.listening || sessionFinished || loading) return;
		// A repeated word is a new question even when it remains the queue head.
		if (!questionNumber) return;
		const audio = new Audio(currentQuestion.word.audioUrl);
		audioRef.current = audio;
		audio.play().then(() => setAudioFailed(false)).catch(() => setAudioFailed(true));
		return () => { audio.pause(); audioRef.current = null; };
	}, [currentQuestion, questionNumber, sessionFinished, loading]);

	const playWord = useCallback(() => {
		if (currentQuestion?.listening && audioRef.current) {
			audioRef.current.currentTime = 0;
			audioRef.current.play().then(() => setAudioFailed(false)).catch(() => setAudioFailed(true));
		} else if (currentQuestion) speakWord(currentQuestion.word.english);
	}, [currentQuestion]);

	function toggleSfx() {
		const next = !muted;
		setMuted(next);
		try { localStorage.setItem("studyjony-quiz-sfx-muted", next ? "1" : "0"); } catch { /* Storage is optional. */ }
	}

	useLayoutEffect(() => {
		if (authLoading) return;
		if (!userId) return;
		let cancelled = false;
		const cached = resourceCache.read(userId, vocabularyKey(topicId), true).data;
		const cachedAll = topicId ? resourceCache.read(userId, vocabularyKey(), true).data : cached;
		const cachedReviewWords = Array.isArray(cached)
			? practiceCandidates(cached, { topicId, dueOnly, filters: Object.fromEntries(new URLSearchParams(filterQuery)) }) : [];
		const needsAll = topicId && cachedReviewWords.length > 0 && getUniqueTranslations(cached).length < 4;
		const usableCached = Array.isArray(cached) && (!needsAll || Array.isArray(cachedAll));
		function installQuestions(reviewWords, vocabularyPool) {
			const batch = makePracticeBatch(reviewWords, dueOnly);
			setRemainingWords(batch.remaining);
			reviewWords = batch.selected;
			reviewWordsRef.current = reviewWords;
			vocabularyPoolRef.current = vocabularyPool;
			const nextQuestions = buildQuestions(reviewWords, vocabularyPool);
			setNotEnoughChoices(reviewWords.length > 0 && nextQuestions.length === 0);
			setError("");
			setSessionFinished(false);
			setResults({ correct: 0, wrong: 0 });
			setMissedWords([]);
			setPracticeMode(false);
			resetAnswers();
			sessionRef.current = createMistakeReviewSession(nextQuestions.length);
			dispatchQuestionState({ type: "session-changed", sessionState: sessionRef.current.getSnapshot() });
			setQuestions(nextQuestions);
		}
		if (usableCached) {
			queueMicrotask(() => {
				if (cancelled) return;
				installQuestions(cachedReviewWords, needsAll ? cachedAll.filter(word => word.vietnamese?.trim()) : cached);
				setLoadedUserId(reviewKey);
				setLoading(false);
			});
		}

		async function loadReviewWords() {
			try {
				const vocabulary = await loadVocabulary(userId, topicId);
				const topicWords = eligibleQuizWords(vocabulary);
				const reviewWords = practiceCandidates(topicWords, { topicId, dueOnly, filters: Object.fromEntries(new URLSearchParams(filterQuery)) });
				let vocabularyPool = topicWords;

				if (topicId && reviewWords.length > 0 && getUniqueTranslations(topicWords).length < 4) {
					try {
						vocabularyPool = eligibleQuizWords(await loadVocabulary(userId));
					} catch (fetchError) {
						if (fetchError.message === "unauthorized") throw fetchError;
						throw new Error("choiceLoadError");
					}
				}

				if (cancelled || usableCached) return;
				installQuestions(reviewWords, vocabularyPool);
			} catch (fetchError) {
				if (!cancelled && !usableCached) {
					setError(fetchError.message === "unauthorized" ? "signInError" : fetchError.message === "choiceLoadError" ? "choiceLoadError" : "loadError");
				}
			} finally {
				if (!cancelled) { setLoadedUserId(reviewKey); setLoading(false); }
			}
		}

		loadReviewWords();

		return () => {
			cancelled = true;
		};
	}, [topicId, dueOnly, userId, authLoading, reviewKey, filterQuery, resetAnswers, loadRetryCount]);

	function retryVocabularyLoad() {
		if (!userId) return;
		setError("");
		setLoading(true);
		setLoadedUserId(null);
		setLoadRetryCount(count => count + 1);
	}

	function checkAnswer() {
		if (!currentQuestion || !selectedChoice || correctFeedback.pending || sessionRef.current?.getSnapshot().waitingForContinue) return;

		const answer = selectedChoice;
		const isCorrect =
			normalizeText(answer) ===
			normalizeText(currentQuestion.correctAnswer);
		const step = submitQuizletReviewAnswer({
			reviewSave, session: sessionRef.current, index: currentIndex,
			wordId: currentQuestion.word._id, mode: "quiz", answer,
			correctAnswer: currentQuestion.correctAnswer,
			practice: practiceMode, correct: isCorrect,
		});
		if (!step.accepted) return;
		setSchedule(null);
		if (!muted) void playQuizSfx(isCorrect);
		if (step.firstAttempt) {
			if (!isCorrect) setMissedWords(previous => [...previous, currentQuestion.word]);
			setResults((previous) => ({
				...previous,
				[isCorrect ? "correct" : "wrong"]:
					previous[isCorrect ? "correct" : "wrong"] + 1,
			}));
		}
		dispatchQuestionState({ type: "feedback", value: { ...step.feedback, example: currentQuestion.word.example, firstAttempt: step.firstAttempt } });
		if (isCorrect) correctFeedback.start(step.state);
		else dispatchQuestionState({ type: "session-changed", sessionState: step.state });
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

	function restartQuiz(retryWords = reviewWordsRef.current, practice = true) {
		const nextQuestions = buildQuestions(
			retryWords,
			vocabularyPoolRef.current,
		);

		resetAnswers();
		sessionRef.current = createMistakeReviewSession(nextQuestions.length);
		dispatchQuestionState({ type: "reset" });
		dispatchQuestionState({ type: "session-changed", sessionState: sessionRef.current.getSnapshot() });
		setQuestions(nextQuestions);
		setResults({ correct: 0, wrong: 0 });
		setMissedWords([]);
		setSessionFinished(false);
		setPracticeMode(practice);
	}

	useEffect(() => {
		function handleKeyDown(event) {
			if (document.querySelector("dialog[open]")) return;
			const target = event.target;
			if (sessionFinished || !currentQuestion || event.repeat || event.altKey || event.metaKey || event.shiftKey) return;
			if (waitingForContinue && event.key === "Enter") { event.preventDefault(); const next = sessionRef.current?.continueAfterWrong(); if (next?.accepted) { dispatchQuestionState({ type: "session-changed", sessionState: next.state }); if (next.state.finished) setSessionFinished(true); } return; }
			if (target instanceof HTMLElement && target.closest("input, textarea, select, [contenteditable='true']")) return;
			if (event.key === "Control" || (event.key.toLowerCase() === "r" && !event.ctrlKey)) {
				playWord();
				return;
			}
			if (event.ctrlKey) return;
			if (["1", "2", "3", "4"].includes(event.key) && !waitingForContinue && !correctFeedback.pending) {
				const choice = currentQuestion.choices[Number(event.key) - 1];
				if (choice) { event.preventDefault(); dispatchQuestionState({ type: "selected-answer", value: choice }); }
				return;
			}
			if (
				target instanceof HTMLElement &&
				target.closest("input, textarea, select, button, [contenteditable='true']")
			) {
				return;
			}

			if (!currentQuestion) return;

			if (event.key === "Enter") {
				event.preventDefault();
				formRef.current?.requestSubmit();
			}
		}

		window.addEventListener("keydown", handleKeyDown);
		return () => window.removeEventListener("keydown", handleKeyDown);
	}, [currentQuestion, waitingForContinue, sessionFinished, playWord, correctFeedback.pending]);

	if (authLoading || (userId && (loading || loadedUserId !== reviewKey))) return <Loading />;

	if (error || !userId) {
		return (
			<ReviewStatus
				icon={<XCircle className="h-12 w-12 text-red-400" />}
				title={t("common.openError")}
				message={error === "choiceLoadError" ? t("quiz.choiceLoadError") : t(`common.${error || "signInError"}`)}
				actionLabel={!topicId && userId && error && error !== "signInError" ? tError("retry") : undefined}
				onAction={!topicId && userId && error && error !== "signInError" ? retryVocabularyLoad : undefined}
				onBack={() => router.push(topicId ? `/wordlist/${topicId}` : "/wordlist")}
			/>
		);
	}

	if (notEnoughChoices) {
		return (
			<ReviewStatus
				icon={<Brain className="h-12 w-12 text-cyan-400" />}
				title={t("quiz.notEnoughTitle")}
				message={t("quiz.notEnoughMessage")}
				actionLabel={t("quiz.flashcardAction")}
				onAction={() => router.push(`${topicId ? `/wordlist/${topicId}/learn` : "/wordlist/review"}/flashcard${filterQuery ? `?${filterQuery}` : ""}`)}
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
					reviewWordsRef.current = batch.selected;
					restartQuiz(batch.selected, false);
				} : undefined}
				title={t("quiz.completionTitle")}
				message={t("quiz.completion", { count: total })}
				note={t("common.reviewMistakesNote")}
				retryLabel={t("common.retryMistakes", { count: missedWords.length })}
				onRetry={missedWords.length ? () => restartQuiz(missedWords) : undefined}
				stats={[
					{ label: t("common.correctStat"), value: results.correct, tone: "emerald" },
					{ label: t("common.wrongStat"), value: results.wrong, tone: "red" },
					{ label: t("common.accuracy"), value: `${accuracy}%`, tone: "blue" },
				]}
				onRestart={() => restartQuiz()}
				onBack={() => router.push(topicId ? `/wordlist/${topicId}` : "/wordlist")}
			/>
			<ReviewSaveNotice pending={0} failed={failed} />
		</>;
	}

	if (!currentQuestion) {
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
			headerAction={<button type="button" onClick={toggleSfx} aria-label={t(muted ? "quiz.unmuteSfx" : "quiz.muteSfx")} aria-pressed={!muted} className="rounded-full p-2 text-secondary hover:bg-primary-soft hover:text-brand-text focus-visible:outline-2 focus-visible:outline-brand-text">{muted ? <VolumeX size={19} /> : <Volume2 size={19} />}</button>}
			title={sessionState?.phase === "mistakes" ? t("common.mistakesTitle") : t("quiz.title")}
			description={sessionState?.phase === "mistakes" ? t("common.mistakesDescription") : t("quiz.description")}
			icon={<Brain size={21} />}
			practiceMode={practiceMode}
			current={sessionState?.current ?? 1}
			total={sessionState?.total ?? questions.length}
			remaining={sessionState?.remaining}
			completed={Math.max(0, (sessionState?.current ?? 1) - 1)}
			onBack={() => router.push(topicId ? `/wordlist/${topicId}` : "/wordlist")}
		>

			<form ref={formRef} onSubmit={handleSubmit} onClickCapture={event => { if (correctFeedback.pending && !event.target.closest("button")) correctFeedback.advance(); }} className={lastFeedback ? "pb-52 sm:pb-44" : ""}>
				<div className="quiz-review-card relative overflow-hidden rounded-[28px] border border-primary/30 bg-gradient-to-br from-surface via-surface-muted to-surface p-5 sm:p-8">
						<div className="relative">
							<button type="button" onClick={playWord} aria-label={t("flashcard.playAudio", { word: currentQuestion.listening && !lastFeedback ? t("quiz.audioWord") : currentQuestion.word.english })} className={`${currentQuestion.listening && !lastFeedback ? "mx-auto mb-4 flex h-24 w-24 items-center justify-center" : "absolute right-0 top-0"} rounded-full bg-primary-soft p-3 text-brand-text transition hover:bg-primary/20 focus-visible:outline-2 focus-visible:outline-brand-text`}><Volume2 size={currentQuestion.listening && !lastFeedback ? 44 : 20} aria-hidden="true" /></button>
							<p className="text-center text-sm font-semibold text-brand-text">
								{t(currentQuestion.listening && !lastFeedback ? "quiz.listenPrompt" : "quiz.englishWord")}
							</p>
							{audioFailed && currentQuestion.listening && <p role="status" className="mt-2 text-center text-sm text-secondary">{t("quiz.audioBlocked")}</p>}
							{(!currentQuestion.listening || lastFeedback) && <>
							<h2 className="mt-4 break-words text-center text-4xl font-bold tracking-tight sm:text-5xl">
								{currentQuestion.word.english}
							</h2>
							{currentQuestion.word.pronunciation && (
								<p className="mt-3 text-center font-mono text-sm text-brand-text sm:text-base">
									{currentQuestion.word.pronunciation}
								</p>
							)}
							</>}

							<div className="mt-8 grid gap-3 sm:grid-cols-2">
								{currentQuestion.choices.map((choice, index) => (
									<ChoiceButton
										key={normalizeText(choice)}
										choice={choice}
										index={index}
										selectedChoice={selectedChoice}
										correctAnswer={currentQuestion.correctAnswer}
										reveal={questionState.revealed || correctFeedback.pending}
									onSelect={(choice) => dispatchQuestionState({ type: "selected-answer", value: choice })}
									/>
								))}
							</div>

							{!lastFeedback && <>
							<button
								type="submit"
								disabled={!waitingForContinue && !selectedChoice}
								className="mt-6 w-full rounded-xl bg-primary px-6 py-4 text-lg font-semibold text-white transition hover:bg-primary-hover active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40"
							>
								{waitingForContinue ? t("common.continue") : t("common.check")}
							</button>
							<p className="mt-3 text-center text-xs text-slate-400">
								{t("quiz.shortcuts")}
							</p>
							</>}
						</div>
				</div>
			</form>
			{lastFeedback && <div aria-live="polite" className={`fixed inset-x-0 bottom-0 z-50 max-h-[50dvh] overflow-y-auto text-[#ffffff] shadow-2xl motion-safe:animate-[quizFeedbackIn_0.2s_ease-out] ${lastFeedback.type === "correct" ? "bg-emerald-700" : "bg-[#c04e57]"}`}>
				<span className="sr-only">{lastFeedback.type === "correct" ? t("common.correct") : t("common.incorrect", { answer: currentQuestion.correctAnswer })}</span>
				<div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-5 gap-y-3 px-4 py-6 sm:flex-nowrap sm:gap-6 sm:py-8">
					<div className="flex min-w-0 flex-1 items-center gap-3 sm:gap-4">
						<button type="button" onClick={playWord} aria-label={t("flashcard.playAudio", { word: currentQuestion.word.english })} className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white shadow-md transition hover:bg-white/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${lastFeedback.type === "correct" ? "text-emerald-700" : "text-rose-600"}`}><Volume2 size={22} /></button>
						<div className="grid min-w-0 flex-1 gap-x-5 gap-y-1 break-words sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
							<div className="min-w-0">
								<p className="text-lg"><span className="font-medium text-white/90">{t("quiz.feedbackWord")}: </span><strong className="text-2xl font-bold">{currentQuestion.word.english}</strong></p>
								{currentQuestion.word.pronunciation && <p className="mt-1 text-base italic text-white/90">{currentQuestion.word.pronunciation}</p>}
							</div>
							<div className="min-w-0">
								<p className="text-lg"><strong>{t("quiz.feedbackMeaning")}: </strong>{currentQuestion.correctAnswer}</p>
								{currentQuestion.word.example && <p className="mt-1 text-base italic text-white/95"><strong className="not-italic">{t("quiz.feedbackExample")}: </strong>{currentQuestion.word.example}</p>}
							</div>
						</div>
					</div>
					<div className="flex max-w-full shrink-0 flex-col items-center gap-1.5">
						<p className="min-h-5 text-center text-sm text-white/85">{!lastFeedback.firstAttempt || practiceMode ? t("quiz.scheduleUnchanged") : schedule?.wordId === currentQuestion.word._id ? (new Date(schedule.nextReview).getTime() === new Date(currentQuestion.word.nextReview).getTime() ? t("quiz.scheduleUnchanged") : lastFeedback.type === "wrong" && new Date(schedule.nextReview).getTime() - new Date(schedule.lastReviewedAt).getTime() === 3600000 ? t("quiz.scheduleHour") : t("quiz.scheduleAt", { date: new Date(schedule.nextReview).toLocaleString(locale) })) : !pending && failed ? t("quiz.scheduleUnavailable") : ""}</p>
						<button type="button" onClick={lastFeedback.type === "correct" ? correctFeedback.advance : continueAfterWrong} className={`min-h-12 shrink-0 rounded-full border-4 border-white/40 bg-white px-6 py-2 font-bold shadow-sm transition hover:bg-white/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${lastFeedback.type === "correct" ? "text-emerald-700" : "text-rose-700"}`}>{t("common.continue")}{lastFeedback.type === "correct" && ` (${correctFeedback.secondsLeft}s)`}</button>
					</div>
				</div>
			</div>}
			<style jsx>{`@keyframes quizFeedbackIn { from { transform: translateY(100%); } to { transform: translateY(0); } }`}</style>
		</ReviewShell>
		<ReviewSaveNotice pending={0} failed={failed} />
		</>
	);
}

function ChoiceButton({
	choice,
	index,
	selectedChoice,
	correctAnswer,
	reveal,
	onSelect,
}) {
	const isSelected = normalizeText(choice) === normalizeText(selectedChoice);
	const isCorrect = normalizeText(choice) === normalizeText(correctAnswer);
	let stateClass =
		"border-app bg-surface text-main hover:border-primary/50 hover:bg-primary-soft";

	if (reveal && isCorrect) {
		stateClass = "border-emerald-500 bg-emerald-500/15 text-emerald-950 dark:text-emerald-100";
	} else if (reveal && isSelected) {
		stateClass = "border-red-500 bg-red-500/15 text-red-950 dark:text-red-100";
	} else if (isSelected) {
		stateClass = "border-primary bg-primary-soft text-main ring-2 ring-primary/20";
	}

	return (
		<button
			type="button"
			onClick={() => onSelect(choice)}
			disabled={reveal}
			className={`flex min-h-16 items-center gap-3 rounded-2xl border border-b-4 px-4 py-4 text-left font-medium transition duration-150 hover:-translate-y-0.5 active:translate-y-0.5 active:border-b disabled:cursor-default focus-visible:outline-2 focus-visible:outline-brand-text ${stateClass}`}
		>
			<span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-current/20 bg-black/10 text-xs font-bold opacity-80">
				{index + 1}
			</span>
			<span className="min-w-0 flex-1 break-words">{choice}</span>
			{reveal && isCorrect && <Check size={20} className="shrink-0 text-emerald-400" aria-hidden="true" />}
			{reveal && isSelected && !isCorrect && <X size={20} className="shrink-0 text-red-400" aria-hidden="true" />}
		</button>
	);
}
