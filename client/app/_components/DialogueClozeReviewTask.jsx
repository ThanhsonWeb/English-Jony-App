import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Volume2 } from "lucide-react";
import DialogueShortcutHint from "./DialogueShortcutHint";
import { DialogueTaskNavigation } from "./DialogueExerciseHeader";
import useDialogueAutoAdvance from "../_hooks/useDialogueAutoAdvance";
import useDialogueShortcuts from "../_hooks/useDialogueShortcuts";
import { useTranslations } from "next-intl";
import { a2LocalFallback } from "@/app/_lib/dialogue/a2R2Media.mjs";
import styles from "./DialogueClozeReviewTask.module.css";

const PHONE_QUERY = "(max-width: 639px)";

function subscribeToPhoneWidth(onChange) {
	const query = window.matchMedia(PHONE_QUERY);
	query.addEventListener("change", onChange);
	return () => query.removeEventListener("change", onChange);
}

function shuffleItems(items, seed) {
	const shuffled = [...items];
	// A stable exercise seed gives server and browser the same shuffled order.
	let state = 2166136261;
	for (const character of seed) {
		state = Math.imul(state ^ character.charCodeAt(0), 16777619) >>> 0;
	}

	for (let index = shuffled.length - 1; index > 0; index -= 1) {
		state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
		const randomIndex = Math.floor((state / 4294967296) * (index + 1));
		[shuffled[index], shuffled[randomIndex]] = [
			shuffled[randomIndex],
			shuffled[index],
		];
	}

	const stayedInDialogueOrder = shuffled.every(
		(item, index) => item.id === items[index].id,
	);

	if (stayedInDialogueOrder && shuffled.length > 1) {
		shuffled.push(shuffled.shift());
	}

	return shuffled;
}

function normalizeAnswer(value = "") {
	return value.trim().toLocaleLowerCase("en");
}

function getBlankIndex(lines, lineIndex, partIndex) {
	const previousLineBlanks = lines
		.slice(0, lineIndex)
		.flatMap((line) => line.parts)
		.filter((part) => typeof part === "object").length;

	const previousPartBlanks = lines[lineIndex].parts
		.slice(0, partIndex)
		.filter((part) => typeof part === "object").length;

	return previousLineBlanks + previousPartBlanks;
}

function DialogueClozeReviewTask({
	task,
	lessonId,
	dialogueId,
	dialogueLines = [],
	previousTask,
	nextTask,
	completionHref,
	totalTasks,
	onComplete,
}) {
	const t = useTranslations("DialogueFeature");
	const expectedAnswers = useMemo(
		() =>
			task.lines.flatMap((line) =>
				line.parts
					.filter((part) => typeof part === "object")
					.map((part) => part.blank),
			),
		[task.lines],
	);
	const [wordBank] = useState(() =>
		shuffleItems(
			[...expectedAnswers, ...(Array.isArray(task.distractors) ? task.distractors.filter((word) => typeof word === "string" && word.trim()) : [])].map((word, index) => ({
				id: `word-${index}`,
				word,
			})),
			`${lessonId}/${dialogueId}/${task.id}/${JSON.stringify(task.distractors?.length ? [expectedAnswers, task.distractors] : expectedAnswers)}`,
		),
	);
	const [answers, setAnswers] = useState(() =>
		Array(expectedAnswers.length).fill(""),
	);
	const [blankResults, setBlankResults] = useState(() =>
		Array(expectedAnswers.length).fill(null),
	);
	const audioRef = useRef(null);
	const [audioError, setAudioError] = useState(false);
	const autoAdvance = useDialogueAutoAdvance({
		onComplete,
		manual: true,
		href: nextTask ? `/dialogue/${lessonId}/${dialogueId}/${nextTask.id}` : completionHref || `/dialogue/${lessonId}`,
	});
	const actionRef = useRef(null);
	// Phones fill blanks by tapping words, so no keyboard covers the dialogue.
	const isPhone = useSyncExternalStore(subscribeToPhoneWidth, () => window.matchMedia(PHONE_QUERY).matches, () => false);
	const [selectedBlank, setSelectedBlank] = useState(0);
	const blankRefs = useRef([]);
	const activeBlank = answers[selectedBlank] === "" ? selectedBlank : answers.indexOf("");

	// A word that is in a blank is spent; repeated words are counted one by one.
	const spentWords = new Set();
	const unmatched = answers.map(normalizeAnswer);
	for (const item of wordBank) {
		const index = unmatched.indexOf(normalizeAnswer(item.word));
		if (index === -1) continue;
		unmatched.splice(index, 1);
		spentWords.add(item.id);
	}

	const isComplete =
		blankResults.length > 0 &&
		blankResults.every((blankResult) => blankResult === "correct");
	const allFilled = answers.every((answer) => answer.trim() !== "");

	useDialogueShortcuts({
		onEnter: () => actionRef.current?.click(),
	});

	useEffect(() => () => { audioRef.current?.pause(); }, []);

	function resetBlankResult(index) {
		setBlankResults((previous) => {
			if (previous[index] !== "wrong") return previous;
			const updated = [...previous];
			updated[index] = null;
			return updated;
		});
	}

	function handleTypedAnswerChange(index, value) {
		if (blankResults[index] === "correct") return;

		setAnswers((previous) => {
			const updated = [...previous];
			updated[index] = value;
			return updated;
		});
		resetBlankResult(index);
	}

	function placeWord(word) {
		if (activeBlank === -1) return;
		handleTypedAnswerChange(activeBlank, word);
		const empty = answers.map((answer, index) => (answer === "" && index !== activeBlank ? index : -1)).filter((index) => index !== -1);
		const next = empty.find((index) => index > activeBlank) ?? empty[0];
		if (next === undefined) return;
		setSelectedBlank(next);
		blankRefs.current[next]?.scrollIntoView({ block: "nearest", behavior: "smooth" });
	}

	function chooseBlank(index) {
		if (blankResults[index] === "correct") return;
		if (answers[index]) handleTypedAnswerChange(index, "");
		setSelectedBlank(index);
	}

	function checkAnswers() {
		if (autoAdvance.isSubmitted()) return;
		const nextResults = expectedAnswers.map((expected, index) =>
			normalizeAnswer(answers[index]) === normalizeAnswer(expected)
				? "correct"
				: "wrong",
		);
		const allCorrect = nextResults.every((result) => result === "correct");

		setBlankResults(nextResults);

		if (allCorrect) {
			autoAdvance.complete({ answers });
		}
	}

	function resetAnswers() {
		if (isComplete || autoAdvance.isSubmitted()) return;
		setAnswers(Array(expectedAnswers.length).fill(""));
		setBlankResults(Array(expectedAnswers.length).fill(null));
		setSelectedBlank(0);
	}

	return (
		<div className="px-4 pb-3 pt-1 text-main sm:px-8">
			<div className="mx-auto max-w-3xl">
				<h1 className="sr-only">{task.title || t("dialogueClozeTitle")}</h1>
				<p className="sr-only">{task.instruction || t("dialogueClozeInstruction")}</p>
				<div className="mx-auto w-28 sm:w-40"><DialogueTaskNavigation compact lessonId={lessonId} dialogueId={dialogueId} taskId={task.id} previousTask={previousTask} nextTask={nextTask} totalTasks={totalTasks} /></div>

				<div className="mt-2 flex flex-col gap-2">

					<section
						className={`${styles.dialogueScroll} order-1 rounded-2xl border border-app bg-surface/70 p-4 sm:max-h-[min(45vh,max(8rem,calc(100dvh-25rem)))] sm:overflow-y-auto sm:overscroll-contain sm:p-6`}
						aria-label={t("reviewDialogue")}
					>
						<div className="space-y-5">
							{task.lines.map((line, lineIndex) => (
								<div key={`${line.speaker}-${lineIndex}`} data-cloze-line>
									<div className="flex items-center gap-2 text-sm font-semibold text-primary">
										<span>{line.speaker}</span>
										{(() => {
											const text = line.parts.map(part => typeof part === "string" ? part : part.blank).join("");
											const source = line.dialogueLineId != null ? dialogueLines.find(item => String(item.id) === String(line.dialogueLineId)) : dialogueLines.find(item => item.speaker === line.speaker && item.text === text);
											return source?.audioUrl ? <button type="button" aria-label={t("playDialogueLine", { number: lineIndex + 1 })} title={t("playDialogueLine", { number: lineIndex + 1 })} onClick={() => { setAudioError(false); const audio = audioRef.current; audio.pause(); audio.src = source.audioUrl; void audio.play().catch(() => setAudioError(true)); }} className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-secondary hover:bg-surface-muted hover:text-main"><Volume2 size={16} /></button> : null;
										})()}
									</div>
									<div className="mt-1.5 flex flex-wrap items-center gap-y-2 text-[15px] leading-8 text-slate-200 sm:text-base">
										{line.parts.map((part, partIndex) => {
											if (typeof part === "string") {
												return (
													<span
														key={`text-${lineIndex}-${partIndex}`}
														className="whitespace-pre-wrap"
													>
														{part}
													</span>
												);
											}

											const blankIndex = getBlankIndex(
												task.lines,
												lineIndex,
												partIndex,
											);
											const width = `${Math.max(part.blank.length + 2, 4)}ch`;

												return (
													<input
														key={`blank-${lineIndex}-${partIndex}`}
														type="text"
														value={answers[blankIndex]}
														onChange={(event) =>
															handleTypedAnswerChange(
																blankIndex,
																event.target.value,
															)
														}
														disabled={blankResults[blankIndex] === "correct"}
														ref={(element) => { blankRefs.current[blankIndex] = element; }}
														readOnly={isPhone}
														inputMode={isPhone ? "none" : undefined}
														onClick={isPhone ? () => chooseBlank(blankIndex) : undefined}
														data-active={isPhone && activeBlank === blankIndex}
														autoComplete="off"
														spellCheck="false"
																aria-label={t("blankNumber", { number: blankIndex + 1 })}
														style={{ width }}
															className={`mx-1 inline-block h-8 max-w-full rounded-md border px-1 text-center font-semibold outline-none transition max-sm:scroll-mb-72 max-sm:data-[active=true]:ring-2 max-sm:data-[active=true]:ring-teal-400 ${
															blankResults[blankIndex] === "correct"
																? "border-emerald-500 text-emerald-300"
																: blankResults[blankIndex] === "wrong"
																			? "border-rose-500 bg-rose-500/10 text-rose-300 focus-visible:outline-2 focus-visible:outline-rose-500"
																			: "border-slate-500 bg-slate-950/40 text-main focus:border-teal-400 focus-visible:outline-2 focus-visible:outline-teal-400"
														}`}
													/>
												);

										})}
									</div>
								</div>
							))}
						</div>
					</section>

					<div className="order-2 max-sm:sticky max-sm:bottom-0 max-sm:z-20 max-sm:bg-page max-sm:pb-2">
						<aside className="rounded-2xl border border-app bg-surface p-4 max-sm:p-3">
							<div className="flex flex-wrap items-center justify-between gap-3 max-sm:hidden">
								<h2 className="text-sm font-semibold text-main">{t("suggestedWords")}</h2>
								<button type="button" disabled={isComplete} onClick={resetAnswers} className="cursor-pointer rounded-lg px-2 py-1 text-sm font-semibold text-primary hover:bg-surface-muted disabled:opacity-40">{t("resetCloze")}</button>
							</div>
							<div className="mt-3 flex max-h-32 flex-wrap gap-2 overflow-y-auto max-sm:mt-0 max-sm:max-h-[30dvh] max-sm:justify-center max-sm:gap-1.5">
								{wordBank.map((item) => {
									const chip = "min-h-10 rounded-lg border border-slate-700 bg-slate-950/40 px-3 py-2 text-sm font-medium text-slate-200 max-sm:px-2.5";
									return isPhone ? (
										<button key={item.id} type="button" disabled={isComplete || spentWords.has(item.id)} onClick={() => placeWord(item.word)} className={`${chip} cursor-pointer disabled:cursor-default disabled:opacity-30`}>
											{item.word}
										</button>
									) : (
										<div key={item.id} className={chip}>{item.word}</div>
									);
								})}
							</div>
						</aside>

				<audio ref={audioRef} onError={(event) => { const audio = event.currentTarget; const fallback = a2LocalFallback(audio.src); if (fallback) { audio.src = fallback; void audio.play().catch(() => setAudioError(true)); } else setAudioError(true); }} />
				{audioError && <p role="alert" className="mt-2 text-sm text-rose-400">{t("dialogueAudioPlaybackFailed")}</p>}
				<div className="mt-4 flex flex-wrap items-center justify-between gap-3 max-sm:mt-2">
				<button type="button" disabled={isComplete} onClick={resetAnswers} className="min-h-11 cursor-pointer rounded-lg px-2 text-sm font-semibold text-primary hover:bg-surface-muted disabled:opacity-40 sm:hidden">{t("resetCloze")}</button>
				<div className="text-sm" role="status" aria-live="polite">
					{isComplete && <p className="font-semibold text-emerald-400">{t("clozeCorrect")}</p>}
					{blankResults.includes("wrong") && (
						<p className="font-medium text-red-400">
							✕ {t("clozeWrong")}
						</p>
					)}
				</div>

				<div className="ml-auto flex justify-end">
					{isComplete ? (
						<button
							ref={actionRef}
							type="button"
							onClick={() => autoAdvance.continue()}
							disabled={!autoAdvance.canContinue}
							className="rounded-xl bg-primary px-6 py-3 font-semibold text-white transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-40"
						>
							{nextTask ? t("continue") : t("completeDialogue")}
						</button>
					) : (
						<button
							ref={actionRef}
							type="button"
							onClick={checkAnswers}
							disabled={!allFilled}
							className="rounded-xl bg-primary px-6 py-3 font-semibold text-white transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-40"
						>
							{t("check")}
						</button>
					)}
				</div>
				</div>
					</div>
				</div>
				<DialogueShortcutHint showReplay={false} />
			</div>
		</div>
	);
}

export default DialogueClozeReviewTask;
