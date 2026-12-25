"use client";

import { useCallback, useEffect, useLayoutEffect, useReducer, useRef, useState } from "react";
import { useDelayedFinish } from "@/app/_lib/useDelayedFinish.mjs";
import { useParams, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { loadVocabulary, isReviewDue, speakWord, vocabularyKey } from "@/app/_lib/vocabulary.mjs";
import { practiceCandidates } from "@/app/_lib/wordlistSourceFilter.mjs";
import { isFreePractice, makePracticeBatch, practiceSize } from "@/app/_lib/notebookPractice.mjs";
import { useCorrectFeedback } from "@/app/_lib/useCorrectFeedback.mjs";
import { resourceCache } from "@/app/_lib/resourceCache.mjs";
import { useAuth } from "@/app/_contexts/AuthContext";
import { createMistakeReviewSession } from "@/app/_lib/mistakeReviewSession.mjs";
import { createReviewQuestionState, reviewQuestionReducer } from "@/app/_lib/reviewQuestionState.mjs";
import { submitQuizletReviewAnswer } from "@/app/_lib/quizletReviewAction.mjs";
import { useBackgroundReviewSave } from "@/app/_lib/useBackgroundReviewSave.mjs";
import { buildQuestions, eligibleQuizWords, getUniqueTranslations, normalizeText } from "@/app/_lib/quizQuestions.mjs";
import { playQuizSfx, QUIZ_SFX_MUTED_KEY } from "@/app/_lib/quizSfx.mjs";
import { reviewScheduleLabel } from "@/app/_lib/reviewScheduleLabel.mjs";
import { ReviewFeedbackBanner } from "@/app/_components/review/ReviewFeedbackBanner";
import {
	Brain,
	Check,
	CheckCircle2,
	Volume2,
	X,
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
	const batchSize = practiceSize(searchParams.get("limit"));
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
	const [finishing, finishSession] = useDelayedFinish(useCallback(() => setSessionFinished(true), []));
	const [practiceMode, setPracticeMode] = useState(false);
	const [notEnoughChoices, setNotEnoughChoices] = useState(false);

	const currentIndex = sessionState?.currentIndex ?? 0;
	const questionNumber = sessionState?.current;
	const waitingForContinue = sessionState?.waitingForContinue ?? false;
	const currentQuestion = questions[currentIndex];
	const correctFeedback = useCorrectFeedback(state => {
		if (state.finished) finishSession();
		else dispatchQuestionState({ type: "session-changed", sessionState: state });
	});

	useEffect(() => {
		try { const saved = localStorage.getItem(QUIZ_SFX_MUTED_KEY) === "1"; queueMicrotask(() => setMuted(saved)); } catch { /* Storage is optional. */ }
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
		try { localStorage.setItem(QUIZ_SFX_MUTED_KEY, next ? "1" : "0"); } catch { /* Storage is optional. */ }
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
			const batch = makePracticeBatch(reviewWords, dueOnly, batchSize);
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
			setPracticeMode(isFreePractice(reviewWords, dueOnly));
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
	}, [topicId, dueOnly, userId, authLoading, reviewKey, filterQuery, resetAnswers, loadRetryCount, batchSize]);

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
		if (nextSession.state.finished) finishSession();
		else dispatchQuestionState({ type: "session-changed", sessionState: nextSession.state });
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
			if (waitingForContinue && event.key === "Enter") { event.preventDefault(); const next = sessionRef.current?.continueAfterWrong(); if (next?.accepted) { if (next.state.finished) finishSession(); else dispatchQuestionState({ type: "session-changed", sessionState: next.state }); } return; }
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
	}, [currentQuestion, waitingForContinue, sessionFinished, playWord, correctFeedback.pending, finishSession]);

	if (authLoading || (userId && (loading || loadedUserId !== reviewKey))) return <Loading />;

	if (error || !userId) {
		return (
			<ReviewStatus
				icon={<XCircle className="h-12 w-12 text-red-400" />}
				signIn={!userId}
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


	if (sessionFinished) {
		const total = results.correct + results.wrong;
		const accuracy = total > 0 ? Math.round((results.correct / total) * 100) : 0;

		return <>
			<ReviewCompletion
				onContinue={remainingWords.some(word => isReviewDue(word)) ? () => {
					const batch = makePracticeBatch(remainingWords, dueOnly, batchSize);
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
			<ReviewSaveNotice pending={pending} failed={failed} />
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

	const originalTotal = sessionState?.originalTotal ?? questions.length;
	const progressText = sessionState?.phase === "mistakes"
		? t("common.retryProgress", { count: sessionState.remaining })
		: t("common.progress", { current: Math.min((sessionState?.firstPassDone ?? 0) + 1, originalTotal), total: originalTotal });

	return (
		<>
		<ReviewShell
			started={!sessionFinished && (results.correct + results.wrong > 0)}
			savePending={pending}
			saveFailed={failed}
			headerAction={<SfxToggleButton muted={muted} onToggle={toggleSfx} />}
			title={sessionState?.phase === "mistakes" ? t("common.mistakesTitle") : t("quiz.title")}
			description={sessionState?.phase === "mistakes" ? t("common.mistakesDescription") : t("quiz.description")}
			icon={<Brain size={21} />}
			practiceMode={practiceMode}
			progressText={progressText}
			current={sessionState?.current ?? 1}
			total={sessionState?.total ?? questions.length}
			remaining={sessionState?.remaining}
			completed={finishing ? sessionState?.total : Math.max(0, (sessionState?.current ?? 1) - 1)}
			onBack={() => router.push(topicId ? `/wordlist/${topicId}` : "/wordlist")}
		>

			<form ref={formRef} onSubmit={handleSubmit} onClickCapture={event => { if (correctFeedback.pending && !event.target.closest("button")) correctFeedback.advance(); }} className={lastFeedback ? "pb-52 sm:pb-44" : ""}>
				<div className="quiz-review-card relative overflow-hidden rounded-[28px] border border-b-[6px] border-primary/30 bg-gradient-to-br from-surface via-surface-muted to-surface p-5 max-sm:p-4 sm:p-8">
						<div className="relative">
							<button type="button" onClick={playWord} aria-label={t("flashcard.playAudio", { word: currentQuestion.listening && !lastFeedback ? t("quiz.audioWord") : currentQuestion.word.english })} className={`${currentQuestion.listening && !lastFeedback ? "mx-auto mb-4 flex h-24 w-24 items-center justify-center" : "absolute right-0 top-0"} rounded-full bg-primary-soft p-3 text-brand-text transition hover:bg-primary/20 focus-visible:outline-2 focus-visible:outline-brand-text`}><Volume2 size={currentQuestion.listening && !lastFeedback ? 44 : 20} aria-hidden="true" /></button>
							<p className="text-center text-sm font-semibold text-brand-text">
								{t(currentQuestion.listening && !lastFeedback ? "quiz.listenPrompt" : "quiz.englishWord")}
							</p>
							{audioFailed && currentQuestion.listening && <p role="status" className="mt-2 text-center text-sm text-secondary">{t("quiz.audioBlocked")}</p>}
							{(!currentQuestion.listening || lastFeedback) && <>
							<h2 className="mt-4 break-words text-center text-4xl font-bold tracking-tight max-sm:mt-8 max-sm:text-3xl sm:text-5xl">
								{currentQuestion.word.english}
							</h2>
							{currentQuestion.word.pronunciation && (
								<p className="mt-3 text-center font-mono text-sm text-brand-text max-sm:mt-1 sm:text-base">
									{currentQuestion.word.pronunciation}
								</p>
							)}
							</>}

							<div className="mt-8 grid gap-3 max-sm:mt-4 max-sm:gap-2 sm:grid-cols-2">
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
								className="mt-6 w-full rounded-xl bg-primary px-6 py-4 text-lg font-semibold max-sm:mt-4 max-sm:py-3 text-white transition hover:bg-primary-hover active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40"
							>
								{waitingForContinue ? t("common.continue") : t("common.check")}
							</button>
							<p className="mt-3 hidden text-center text-xs text-slate-400 sm:block">
								{t("quiz.shortcuts")}
							</p>
							</>}
						</div>
				</div>
			</form>
			{lastFeedback && <ReviewFeedbackBanner
				correct={lastFeedback.type === "correct"}
				srText={lastFeedback.type === "correct" ? t("common.correct") : t("common.incorrect", { answer: currentQuestion.correctAnswer })}
				onReplay={playWord}
				audioLabel={t("flashcard.playAudio", { word: currentQuestion.word.english })}
				scheduleLabel={reviewScheduleLabel({ feedback: lastFeedback, practiceMode, schedule, word: currentQuestion.word, pending, failed, t, locale })}
				continueLabel={`${t("common.continue")}${lastFeedback.type === "correct" ? ` (${correctFeedback.secondsLeft}s)` : ""}`}
				onContinue={lastFeedback.type === "correct" ? correctFeedback.advance : continueAfterWrong}
			>
				<div className="grid min-w-0 flex-1 gap-x-5 gap-y-1 break-words sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
					<div className="min-w-0">
						<p className="text-base sm:text-lg"><span className="font-medium text-[#ffffff]">{t("quiz.feedbackWord")}: </span><strong className="text-lg font-bold sm:text-2xl">{currentQuestion.word.english}</strong></p>
						{currentQuestion.word.pronunciation && <p className="text-sm italic text-[#ffffff] sm:mt-1 sm:text-base">{currentQuestion.word.pronunciation}</p>}
					</div>
					<div className="min-w-0">
						<p className="text-sm sm:text-lg"><strong>{t("quiz.feedbackMeaning")}: </strong>{currentQuestion.correctAnswer}</p>
						{currentQuestion.word.example && <p className="text-sm italic text-[#ffffff] sm:mt-1 sm:text-base"><strong className="not-italic">{t("quiz.feedbackExample")}: </strong>{currentQuestion.word.example}</p>}
					</div>
				</div>
			</ReviewFeedbackBanner>}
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
			className={`flex min-h-16 items-center gap-3 rounded-2xl border border-b-4 px-4 py-4 max-sm:min-h-12 max-sm:py-2.5 text-left font-medium transition duration-150 hover:-translate-y-0.5 active:translate-y-0.5 active:border-b disabled:cursor-default focus-visible:outline-2 focus-visible:outline-brand-text ${stateClass}`}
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
