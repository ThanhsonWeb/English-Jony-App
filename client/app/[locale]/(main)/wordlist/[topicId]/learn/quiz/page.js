"use client";

import { useEffect, useLayoutEffect, useReducer, useRef, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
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
import {
	Brain,
	Check,
	CheckCircle2,
	Volume2,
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
	const reviewSave = useBackgroundReviewSave();
	const { resetAnswers, pending, failed } = reviewSave;
	const [sessionFinished, setSessionFinished] = useState(false);
	const [practiceMode, setPracticeMode] = useState(false);
	const [notEnoughChoices, setNotEnoughChoices] = useState(false);

	const currentIndex = sessionState?.currentIndex ?? 0;
	const waitingForContinue = sessionState?.waitingForContinue ?? false;
	const currentQuestion = questions[currentIndex];
	const correctFeedback = useCorrectFeedback(state => {
		dispatchQuestionState({ type: "session-changed", sessionState: state });
		if (state.finished) setSessionFinished(true);
	});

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
		if (step.firstAttempt) {
			if (!isCorrect) setMissedWords(previous => [...previous, currentQuestion.word]);
			setResults((previous) => ({
				...previous,
				[isCorrect ? "correct" : "wrong"]:
					previous[isCorrect ? "correct" : "wrong"] + 1,
			}));
		}
		dispatchQuestionState({ type: "feedback", value: { ...step.feedback, example: currentQuestion.word.example } });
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
			const target = event.target;
			if (sessionFinished || !currentQuestion || event.repeat || event.altKey || event.metaKey || event.shiftKey) return;
			if (target instanceof HTMLElement && target.closest("input, textarea, select, [contenteditable='true']")) return;
			if (event.key === "Control" || (event.key.toLowerCase() === "r" && !event.ctrlKey)) {
				speakWord(currentQuestion.word.english);
				return;
			}
			if (event.ctrlKey) return;
			if (
				target instanceof HTMLElement &&
				target.closest("input, textarea, select, button, [contenteditable='true']")
			) {
				return;
			}

			if (!currentQuestion) return;

			if (["1", "2", "3", "4"].includes(event.key) && !waitingForContinue) {
				const choice = currentQuestion.choices[Number(event.key) - 1];
				if (choice) {
					event.preventDefault();
					dispatchQuestionState({ type: "selected-answer", value: choice });
				}
			}

			if (event.key === "Enter") {
				event.preventDefault();
				formRef.current?.requestSubmit();
			}
		}

		window.addEventListener("keydown", handleKeyDown);
		return () => window.removeEventListener("keydown", handleKeyDown);
	}, [currentQuestion, waitingForContinue, sessionFinished]);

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
		return <ReviewPendingCompletion pending={pending} failed={failed} onBack={() => router.push(topicId ? `/wordlist/${topicId}` : "/wordlist")} />;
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

	return (
		<>
		<ReviewShell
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

			<form ref={formRef} onSubmit={handleSubmit} onClickCapture={() => { if (correctFeedback.pending) correctFeedback.advance(); }}>
				<div className="quiz-review-card relative overflow-hidden rounded-[28px] border border-primary/30 bg-gradient-to-br from-surface via-surface-muted to-surface p-5 sm:p-8">
						<div className="relative">
							<button type="button" onClick={() => speakWord(currentQuestion.word.english)} aria-label={t("flashcard.playAudio", { word: currentQuestion.word.english })} className="absolute right-0 top-0 rounded-full bg-slate-800/80 p-2 text-teal-400 transition hover:bg-teal-500/20"><Volume2 size={20} aria-hidden="true" /></button>
							<p className="text-center text-sm font-semibold text-brand-text">
								{t("quiz.englishWord")}
							</p>
							<h2 className="mt-4 break-words text-center text-4xl font-bold tracking-tight sm:text-5xl">
								{currentQuestion.word.english}
							</h2>
							{currentQuestion.word.pronunciation && (
								<p className="mt-3 text-center font-mono text-sm text-brand-text sm:text-base">
									{currentQuestion.word.pronunciation}
								</p>
							)}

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

							{lastFeedback && (
								<p aria-live="polite" className={`mt-5 rounded-xl px-3 py-2 text-sm ${lastFeedback.type === "correct" ? "bg-emerald-500/10 text-emerald-300" : "bg-red-500/10 text-red-300"}`}>
									{lastFeedback.type === "correct" ? t("common.correct") : <>{t("common.incorrect", { answer: lastFeedback.answer })}</>}
									{lastFeedback.example && <span className="mt-1 block text-slate-300">“{lastFeedback.example}”</span>}
								</p>
							)}

							<button
								type="submit"
								disabled={!waitingForContinue && !selectedChoice}
								className="mt-6 w-full rounded-xl bg-primary px-6 py-4 text-lg font-semibold text-white transition hover:bg-primary-hover active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40"
							>
								{waitingForContinue ? t("common.continue") : t("common.check")}
							</button>
							<p className="mt-3 text-center text-xs text-slate-400">
								{waitingForContinue ? t("quiz.continueHint") : t("quiz.chooseHint")}
							</p>
						</div>
				</div>
			</form>
		</ReviewShell>
		<ReviewSaveNotice pending={pending} failed={failed} />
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
		stateClass = "border-emerald-500 bg-emerald-500/15 text-emerald-100";
	} else if (reveal && isSelected) {
		stateClass = "border-red-500 bg-red-500/15 text-red-100";
	} else if (isSelected) {
		stateClass = "border-primary bg-primary-soft text-main ring-2 ring-primary/20";
	}

	return (
		<button
			type="button"
			onClick={() => onSelect(choice)}
			disabled={reveal}
			className={`flex min-h-16 items-center gap-3 rounded-2xl border px-4 py-4 text-left font-medium transition active:scale-[0.99] disabled:cursor-default ${stateClass}`}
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
