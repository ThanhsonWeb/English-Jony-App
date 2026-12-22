"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useRouter } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import Image from "next/image";
import {
	AlertCircle,
	ArrowRight,
	BookmarkPlus,
	Check,
	LoaderCircle,
	LogIn,
	Mic,
	Volume2,
	X,
} from "lucide-react";

import { useAuth } from "@/app/_contexts/AuthContext";
import { playCelebrationSfx, QUIZ_SFX_MUTED_KEY } from "@/app/_lib/quizSfx.mjs";
import styles from "./DialogueUsefulWords.module.css";
import { cacheVocabularyChange } from "@/app/_lib/vocabulary.mjs";
import { useVocabularyResource } from "@/app/_lib/useStudyResources";

const normalizeWord = (value = "") => value.trim().toLocaleLowerCase("en");

function playCelebration() {
	try {
		if (localStorage.getItem(QUIZ_SFX_MUTED_KEY) === "1") return;
	} catch { /* Storage is optional. */ }
	void playCelebrationSfx();
}

export default function DialogueUsefulWords({
	words: sourceWords,
	lessonId,
	dialogueId,
	dialogueTitle,
	completionMessage,
	celebrate = false,
	nextDialogue,
	speakingHref,
}) {
	const router = useRouter();
	const t = useTranslations("DialogueFeature");
	const { user, loading: authLoading, captureSession, isCurrentSession } = useAuth();
	const userId = user?._id || user?.id;
	const isSubmittingRef = useRef(false);
	const words = useMemo(() => {
		const uniqueWords = new Map();

		for (const item of sourceWords || []) {
			const key = normalizeWord(item.word);
			if (key && !uniqueWords.has(key)) uniqueWords.set(key, item);
		}

		return [...uniqueWords.values()];
	}, [sourceWords]);
	const [selectedWords, setSelectedWords] = useState(
		() => new Set(words.map((item) => normalizeWord(item.word))),
	);
	const { data: libraryWords = [], loading: libraryLoading, error: libraryError } = useVocabularyResource(userId, undefined, !authLoading);
	const savedWords = useMemo(() => new Set(libraryWords.map(item => normalizeWord(item.english))), [libraryWords]);
	const [isSaving, setIsSaving] = useState(false);
	const [saveError, setError] = useState("");
	const error = saveError || (libraryError ? libraryError.message || t("notebookLoadError") : "");
	const [savedCount, setSavedCount] = useState(null);
	const [toastOpen, setToastOpen] = useState(false);
	const hasCelebratedRef = useRef(false);
	// The link from the last exercise carries ?completed=1; do not wait for progress to finish loading.
	const justFinished = celebrate || Boolean(completionMessage);
	// Arriving here right after the last exercise is the finish line: play the chime once.
	useEffect(() => {
		if (!justFinished || hasCelebratedRef.current) return;
		hasCelebratedRef.current = true;
		playCelebration();
	}, [justFinished]);
	const lessonHref = `/dialogue/${lessonId}`;
	useEffect(() => {
		if (!toastOpen) return;
		const timer = setTimeout(() => setToastOpen(false), 6000);
		return () => clearTimeout(timer);
	}, [toastOpen, savedCount]);
	const nextDialogueAction = nextDialogue && (
		<Link
			href={nextDialogue.href}
		className="group inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2 text-center font-semibold text-brand-text transition hover:bg-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current max-sm:text-sm max-sm:leading-5 lg:whitespace-nowrap"
		>
			{t("nextDialogue", { title: nextDialogue.title })} <ArrowRight size={18} aria-hidden="true" className="transition-transform duration-200 group-hover:translate-x-1 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0" />
		</Link>
	);

	// New words come first; words already in the notebook sink to the bottom under their own heading.
	const orderedWords = [...words.filter((item) => !savedWords.has(normalizeWord(item.word))), ...words.filter((item) => savedWords.has(normalizeWord(item.word)))];
	const firstSavedIndex = orderedWords.findIndex((item) => savedWords.has(normalizeWord(item.word)));
	const selectableWords = words.filter(
		(item) => !savedWords.has(normalizeWord(item.word)),
	);
	const selectedUnsavedWords = selectableWords.filter((item) =>
		selectedWords.has(normalizeWord(item.word)),
	);
	const allSelectableSelected = selectableWords.length > 0 && selectedUnsavedWords.length === selectableWords.length;
	const allWordsSaved =
		Boolean(user) && !libraryLoading && words.length > 0 && selectableWords.length === 0;

	function toggleWord(item) {
		const key = normalizeWord(item.word);
		if (savedWords.has(key) || isSaving) return;

		setSelectedWords((current) => {
			const next = new Set(current);
			if (next.has(key)) next.delete(key);
			else next.add(key);
			return next;
		});
	}

	function toggleAllWords() {
		setSelectedWords((current) => {
			const next = new Set(current);
			for (const item of selectableWords) {
				const key = normalizeWord(item.word);
				if (allSelectableSelected) next.delete(key);
				else next.add(key);
			}
			return next;
		});
	}

	function speakWord(word) {
		if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
		window.speechSynthesis.cancel();
		const utterance = new SpeechSynthesisUtterance(word);
		utterance.lang = "en-US";
		window.speechSynthesis.speak(utterance);
	}

	async function saveSelectedWords() {
		if (isSubmittingRef.current || isSaving) return;

		if (!user || selectedUnsavedWords.length === 0) {
			router.push(lessonHref);
			return;
		}

		isSubmittingRef.current = true;
		const session = captureSession();
		setIsSaving(true);
		setError("");

		try {
			const results = await Promise.allSettled(
				selectedUnsavedWords.map(async (item) => {
					const response = await fetch("/api/v1/vocab", {
						method: "POST",
						credentials: "include",
						headers: { "Content-Type": "application/json" },
						body: JSON.stringify({
							english: item.word,
							vietnamese: item.translation || item.meaning,
							pronunciation: item.pronunciation || "",
							example: item.example || "",
							exampleVietnamese: item.exampleVietnamese || "",
							source: {
								type: "dialogue",
								lessonId,
								dialogueId,
								dialogueTitle,
							},
						}),
					});

						if (!response.ok) throw new Error(t("wordSaveError", { word: item.word }));
					const payload = await response.json();
					return { key: normalizeWord(item.word), word: payload.data?.newVocab };
				}),
			);

			if (!isCurrentSession(session)) return;
			const savedItems = results
				.filter((result) => result.status === "fulfilled")
				.map((result) => result.value);
			const savedKeys = savedItems.map(item => item.key);
			const failedCount = results.length - savedKeys.length;

			for (const item of savedItems) {
				if (item.word?._id) cacheVocabularyChange(userId, { word: item.word });
			}

			if (failedCount > 0) {
				setError(
					t("partialSaveError", { saved: savedKeys.length, failed: failedCount }),
				);
			} else {
				setSavedCount(savedKeys.length);
				setToastOpen(true);
				playCelebration();
			}
		} finally {
			isSubmittingRef.current = false;
			setIsSaving(false);
		}
	}

	return (
		<main data-testid="dialogue-vocabulary-selection" className="bg-page px-4 py-5 pb-[calc(24px+env(safe-area-inset-bottom))] text-main max-sm:min-h-[calc(100vh-80px)] max-sm:pb-0 sm:flex sm:h-[calc(100dvh-84px)] sm:flex-col sm:overflow-y-auto sm:px-6 sm:pb-5 sm:pt-6">
			<div className="mx-auto w-full max-w-6xl sm:flex sm:min-h-0 sm:flex-1 sm:flex-col">
				<section className="flex items-center justify-between gap-3 sm:shrink-0 sm:grid sm:gap-2 md:grid-cols-[minmax(0,1.3fr)_minmax(260px,0.7fr)] md:gap-6 md:px-2">
					<div className="min-w-0 pb-2 max-sm:pb-0 md:pb-0">
						<p className="text-sm font-semibold text-brand-text sm:text-base">{dialogueTitle}</p>
						<h1 id="useful-words-heading" data-testid="useful-words-heading" className="mt-3 flex items-center gap-3 text-xl font-bold tracking-tight max-sm:mt-1 max-sm:text-lg sm:text-2xl lg:text-3xl">
							<BookmarkPlus size={27} aria-hidden="true" className="shrink-0 text-success" />
							{t("usefulWordsTitle")}
						</h1>
						<div className="mt-4 flex max-w-2xl flex-wrap max-sm:hidden items-center gap-x-3 gap-y-1">
							<p className="text-sm leading-6 text-secondary sm:text-base">{t("usefulWordsDescription").replace(/\s+🍀/u, "\u00a0🍀")}</p>
						</div>
					</div>
					<div data-testid="useful-words-illustration" className="relative h-20 w-20 shrink-0 max-sm:h-16 max-sm:w-16 sm:mx-auto sm:h-28 sm:w-full sm:max-w-sm md:mx-0 md:ml-0 md:h-28 md:max-w-xs lg:h-32">
						<Image
							src="/dialogue-completion-boy-cat.png"
							alt=""
							fill
							priority
							sizes="(max-width: 768px) 90vw, (max-width: 1280px) 42vw, 520px"
							className="object-contain object-bottom"
						/>
					</div>
				</section>
				<div className="mt-2 flex items-center justify-between gap-2 sm:hidden">
					<button type="button" onClick={toggleAllWords} disabled={isSaving || authLoading || libraryLoading || selectableWords.length === 0} className="min-h-9 cursor-pointer rounded-md text-sm font-semibold text-brand-text underline underline-offset-4 disabled:cursor-not-allowed disabled:opacity-40">{t(allSelectableSelected ? "deselectAllWords" : "selectAllWords")}</button>
					<div role="status" aria-live="polite" aria-atomic="true" className="order-first text-sm text-secondary">{t("selectedWordRatio", { count: selectedUnsavedWords.length, total: selectableWords.length })}</div>
				</div>
				{!authLoading && !user && (
					<div className="mt-6 flex flex-col gap-2 rounded-xl border border-app bg-surface-muted sm:shrink-0 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
						<p className="min-w-0 text-sm leading-5 text-secondary">
							<strong className="font-semibold text-main">{t("signInToSaveWords")}</strong>{" "}
							{t("canSkipWords")}
						</p>
						<Link
							href="/login"
							className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-lg px-3 text-sm font-semibold text-brand-text transition hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
						>
							<LogIn size={16} aria-hidden="true" /> {t("signIn")}
						</Link>
					</div>
				)}

				{error && (
					<div role="alert" className="mt-5 flex items-start gap-3 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-700 dark:text-red-300">
						<AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
						<p>{error}</p>
					</div>
				)}

				<div className="mt-5 hidden items-center justify-between gap-3 px-1 sm:flex sm:shrink-0">
					<div data-testid="dialogue-selected-word-count" role="status" aria-live="polite" aria-atomic="true" className="hidden min-h-9 items-center gap-1.5 rounded-lg border border-success/20 bg-success-soft px-3 py-1.5 text-sm font-semibold text-success shadow-sm sm:inline-flex">
							<Check size={16} aria-hidden="true" />
							{t("selectedWordCount", { count: selectedUnsavedWords.length })}
						</div>
					<button type="button" onClick={toggleAllWords} disabled={isSaving || authLoading || libraryLoading || selectableWords.length === 0} className="min-h-9 cursor-pointer rounded-md text-sm font-semibold text-brand-text underline underline-offset-4 hover:text-main focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-40 ">
								{t(allSelectableSelected ? "deselectAllWords" : "selectAllWords")}
							</button>
				</div>

				<div className="mt-2 rounded-3xl border border-app bg-surface p-3 shadow-sm max-sm:rounded-none max-sm:border-0 max-sm:bg-transparent max-sm:p-0 max-sm:shadow-none sm:flex sm:min-h-[200px] sm:flex-1 sm:flex-col sm:overflow-hidden sm:p-4">
					<div
						id="dialogue-useful-words-list"
						data-testid="dialogue-word-list"
						role="region"
						aria-labelledby="useful-words-heading"
						tabIndex={0}
						style={{ scrollbarWidth: "thin", scrollbarColor: "color-mix(in srgb, var(--sj-primary) 55%, transparent) transparent" }}
						className="h-[min(34vh,300px)] min-h-[220px] space-y-1.5 overflow-y-auto overscroll-contain pr-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 max-sm:h-auto max-sm:min-h-0 max-sm:overflow-visible max-sm:pr-0 sm:h-auto sm:min-h-0 sm:flex-1 sm:pr-2"
					>
						{orderedWords.map((item, index) => {
							const key = normalizeWord(item.word);
							const isSaved = savedWords.has(key);
							const isSelected = selectedWords.has(key);

							return (
								<div key={key} className={`relative ${isSaved ? "opacity-70" : ""}`}>
								{index === firstSavedIndex && index > 0 && (
									<p className="mb-1.5 mt-3 px-1 text-xs font-semibold uppercase tracking-wide text-secondary">{t("alreadyInNotebook")}</p>
								)}
								<button
									type="button"
									onClick={() => toggleWord(item)}
									disabled={isSaved || isSaving}
									aria-pressed={isSaved || isSelected}
									className={`grid min-h-16 w-full cursor-pointer grid-cols-[24px_minmax(0,1fr)] items-center gap-x-3 gap-y-1 rounded-xl border border-b-4 px-3 py-2.5 pr-14 text-left transition max-sm:flex max-sm:min-h-14 max-sm:flex-wrap max-sm:items-baseline max-sm:content-center max-sm:gap-x-2 max-sm:gap-y-0 max-sm:py-2 max-sm:pl-12 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 md:grid-cols-[28px_minmax(0,0.9fr)_minmax(110px,0.45fr)_minmax(0,1.1fr)] md:gap-x-4 md:px-5 md:pr-14 ${
										isSaved
											? "cursor-default border-success/20 bg-success-soft"
											: isSelected
												? "border-success/25 bg-success-soft"
												: "border-transparent bg-surface-muted/50 hover:bg-success-soft/50"
										}`}
								>
									<span
										aria-hidden="true"
										className={`row-span-2 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border max-sm:absolute max-sm:left-3 max-sm:top-1/2 max-sm:-translate-y-1/2 md:row-span-1 ${
											isSaved || isSelected
												? "border-primary bg-primary text-white"
												: "border-border-strong bg-input text-main"
										}`}
									>
										{(isSaved || isSelected) && <Check size={15} aria-hidden="true" />}
									</span>
									<strong className="min-w-0 break-words text-base font-semibold text-main md:col-start-2 md:text-lg">
										{item.word}
										{isSaved && <span className="ml-2 text-xs font-semibold text-success">{t("saved")}</span>}
									</strong>
									{item.pronunciation ? (
										<span className="min-w-0 font-mono text-xs text-secondary md:text-sm">
											{item.pronunciation}
										</span>
									) : <span className="hidden md:block" aria-hidden="true" />}
									<span className="col-start-2 min-w-0 text-sm leading-5 text-secondary max-sm:w-full md:col-start-4 md:text-base">
										{item.translation || item.meaning}
									</span>
								</button>
								<button type="button" aria-label={`Read ${item.word}`} onClick={(event) => { event.stopPropagation(); speakWord(item.word); }} className="absolute right-2 top-1/2 inline-flex -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg p-2.5 text-brand-text transition hover:scale-110 hover:bg-success-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50">
									<Volume2 size={17} aria-hidden="true" />
								</button>
								</div>
							);
						})}
					</div>
				</div>

				{(authLoading || libraryLoading) && user && (
					<div className="mt-5 flex items-center justify-center gap-2 text-sm text-secondary sm:shrink-0">
						<LoaderCircle className="h-4 w-4 animate-spin" /> {t("checkingNotebook")}
					</div>
				)}

				{allWordsSaved && (
					<p role="status" className="mt-5 rounded-xl border border-success/20 sm:shrink-0 bg-success-soft p-4 text-center text-sm text-success">
						✓ {t("allWordsSaved")}
					</p>
				)}

				{toastOpen && savedCount !== null && (
					<div role="status" aria-live="polite" data-testid="dialogue-saved-toast" className={`${styles.toast} fixed left-1/2 top-24 max-sm:bottom-28 max-sm:top-auto z-50 flex w-[min(22rem,calc(100vw-2rem))] -translate-x-1/2 items-center gap-3 rounded-2xl border border-success/30 bg-surface py-3 pl-3 pr-2 text-main shadow-2xl sm:left-auto sm:right-6 sm:translate-x-0`}>
						<span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-success-soft text-success">
							<Check size={20} />
						</span>
						<div className="min-w-0 flex-1">
							<p className="text-sm font-semibold leading-5">{t("savedWords", { count: savedCount })}</p>
							<Link href="/wordlist?status=new" className="text-sm font-medium text-brand-text hover:underline">
								{t("reviewWordsInNotebook")} →
							</Link>
						</div>
						<button type="button" onClick={() => setToastOpen(false)} aria-label={t("closeNotice")} className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-secondary hover:bg-hover hover:text-main">
							<X size={16} aria-hidden="true" />
						</button>
					</div>
				)}

				<div data-testid="dialogue-selection-actions" className="sticky bottom-0 z-20 mt-4 sm:shrink-0 rounded-2xl border border-app bg-surface/95 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-sm backdrop-blur-md max-sm:-mx-4 max-sm:mt-3 max-sm:rounded-none max-sm:border-x-0 max-sm:border-b-0 max-sm:bg-page/95 max-sm:shadow-none sm:static sm:p-4 lg:flex lg:items-center lg:justify-center lg:gap-12">
					<button
						type="button"
						onClick={saveSelectedWords}
						disabled={
							isSaving ||
							authLoading ||
							(Boolean(user) && libraryLoading)
						}
						className="mx-auto inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3 font-semibold text-white shadow-sm transition hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:ring-offset-2 focus-visible:ring-offset-surface disabled:cursor-not-allowed disabled:opacity-50 md:max-w-4xl lg:mx-0 lg:w-[28rem] lg:max-w-[40vw] lg:flex-none"
					>
						{isSaving ? (
							<>
								<LoaderCircle className="h-5 w-5 animate-spin" /> {t("saving")}
							</>
						) : selectedUnsavedWords.length > 0 && user ? (
							t("saveWords", { count: selectedUnsavedWords.length })
						) : (
							t(savedCount !== null || allWordsSaved ? "continue" : "continueWithoutSaving")
						)}
					</button>
					{speakingHref && (
						<Link href={speakingHref} className="mt-1 flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-b-4 border-app px-4 py-2.5 text-sm font-semibold text-brand-text transition duration-150 hover:-translate-y-0.5 hover:bg-hover active:translate-y-0 active:scale-95 motion-reduce:transform-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50">
							<Mic size={18} aria-hidden="true" />{t("speaking.practiceThis")}
						</Link>
					)}
					<div className={`mt-1 grid items-center gap-1 ${nextDialogue ? "grid-cols-2 sm:flex sm:justify-center sm:gap-6" : ""} lg:mt-0 lg:flex lg:items-center lg:justify-center lg:gap-6`}>
						<button
							type="button"
							onClick={() => router.push(lessonHref)}
							disabled={isSaving}
							className="min-h-11 w-full cursor-pointer rounded-lg px-2 py-2.5 text-sm font-semibold text-secondary transition hover:bg-hover hover:text-main focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 disabled:opacity-40 sm:w-auto sm:px-4 lg:whitespace-nowrap"
						>
							{t("skip")}
						</button>
						{nextDialogueAction && <div className="flex justify-center">{nextDialogueAction}</div>}
					</div>
				</div>
			</div>
		</main>
	);
}
