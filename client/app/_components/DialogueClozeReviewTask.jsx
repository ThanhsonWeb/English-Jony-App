import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Volume2 } from "lucide-react";
import DialogueShortcutHint from "./DialogueShortcutHint";
import { DialogueTaskNavigation } from "./DialogueExerciseHeader";
import useDialogueAutoAdvance from "../_hooks/useDialogueAutoAdvance";
import useDialogueShortcuts from "../_hooks/useDialogueShortcuts";
import { useTranslations } from "next-intl";
import { a2LocalFallback } from "@/app/_lib/dialogue/a2R2Media.mjs";
import { QUIZ_SFX_MUTED_KEY, playPlaceSfx } from "@/app/_lib/quizSfx.mjs";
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

const SPEAKER_STYLES = {
	emma: "text-teal-700 dark:text-teal-300",
	ben: "text-amber-700 dark:text-amber-300",
};
const FALLBACK_SPEAKER_STYLES = [
	"text-sky-700 dark:text-sky-300",
	"text-rose-700 dark:text-rose-300",
	"text-violet-700 dark:text-violet-300",
];

// The same speaker always gets the same name colour.
function getSpeakerStyle(speaker) {
	const key = String(speaker || "?").toLocaleLowerCase("en");
	const hash = [...key].reduce((total, character) => total + character.charCodeAt(0), 0);
	return SPEAKER_STYLES[key] || FALLBACK_SPEAKER_STYLES[hash % FALLBACK_SPEAKER_STYLES.length];
}

function DialogueClozeReviewTask({
	task,
	lessonId,
	dialogueId,
	dialogueLines = [],
	level = "",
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
	// A1 learners always pick words instead of typing them.
	const tapToFill = isPhone || level === "a1" || level === "beginner";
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
	// Tapping a word fills a blank at once; when typing, a blank only counts as filled once the word is as long as the answer, so one stray letter does not move the progress.
	function isBlankFilled(value, index) {
		const text = String(value ?? "").trim();
		return tapToFill ? text !== "" : text.length >= String(expectedAnswers[index] ?? "").trim().length && text !== "";
	}
	const filledCount = answers.filter((answer, index) => isBlankFilled(answer, index)).length;

	function getLineSource(line) {
		const text = line.parts.map((part) => (typeof part === "string" ? part : part.blank)).join("");
		return line.dialogueLineId != null
			? dialogueLines.find((item) => String(item.id) === String(line.dialogueLineId))
			: dialogueLines.find((item) => item.speaker === line.speaker && item.text === text);
	}

	function playLine(lineIndex) {
		const source = getLineSource(task.lines[lineIndex]);
		const audio = audioRef.current;
		if (!source?.audioUrl || !audio) return;
		setAudioError(false);
		audio.pause();
		audio.src = source.audioUrl;
		void audio.play().catch(() => setAudioError(true));
	}

	// Play the dialogue line that holds this blank.
	function playBlankLine(blankIndex) {
		let seen = 0;
		for (let lineIndex = 0; lineIndex < task.lines.length; lineIndex += 1) {
			seen += task.lines[lineIndex].parts.filter((part) => typeof part === "object").length;
			if (blankIndex < seen) return playLine(lineIndex);
		}
	}

	// Ctrl replays the line that holds the blank the learner is working on.
	function replayCurrentLine() {
		const focusedBlank = blankRefs.current.indexOf(document.activeElement);
		const blankIndex = focusedBlank !== -1 ? focusedBlank : tapToFill && activeBlank !== -1 ? activeBlank : answers.findIndex((answer, index) => blankResults[index] !== "correct" && answer.trim() === "");
		playBlankLine(blankIndex);
	}

	useDialogueShortcuts({
		onEnter: () => actionRef.current?.click(),
		onReplay: replayCurrentLine,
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
		// A soft blip when a blank gets its first word, so filling feels rewarding.
		if (!isBlankFilled(answers[index], index) && isBlankFilled(value, index) && window.localStorage.getItem(QUIZ_SFX_MUTED_KEY) !== "1") void playPlaceSfx();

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
		// A1: hear the next sentence right away, without reaching for the speaker button.
		if (level === "a1" || level === "beginner") playBlankLine(next);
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
		} else {
			autoAdvance.incorrect();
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
			<div className="mx-auto max-w-3xl lg:max-w-6xl">
				<h1 className="sr-only">{task.title || t("dialogueClozeTitle")}</h1>
				<p className="sr-only">{task.instruction || t("dialogueClozeInstruction")}</p>

				<div className="mx-auto w-52 sm:w-60 [&>nav]:mb-2"><DialogueTaskNavigation lessonId={lessonId} dialogueId={dialogueId} taskId={task.id} previousTask={previousTask} nextTask={nextTask} totalTasks={totalTasks} /></div>

				<div className="mt-5 flex flex-col gap-2 lg:grid lg:grid-cols-[minmax(0,1.7fr)_minmax(320px,1fr)] lg:items-start lg:gap-x-6 lg:gap-y-3">


					<div className="relative order-1 lg:col-start-1 lg:row-start-1">
						{/* Progress as a glowing strip on the left edge of the dialogue box; it fills from the top as blanks are filled. */}
						<div aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 z-10 w-1.5 bg-slate-700/60">
							<div
								className={`w-full transition-[height,background-color,box-shadow] duration-500 ease-out motion-reduce:transition-none ${filledCount === answers.length ? "bg-emerald-400 shadow-[0_0_16px_3px] shadow-emerald-400/60" : "bg-primary shadow-[0_0_14px_3px] shadow-primary/60"}`}
								style={{ height: `${answers.length ? (filledCount / answers.length) * 100 : 0}%` }}
							/>
						</div>
						<span className="sr-only" role="status" aria-live="polite">{t("clozeProgress", { filled: filledCount, total: answers.length })}</span>
					<section
						className={`${styles.dialogueScroll} rounded-lg rounded-l-none border border-l-0 border-border-strong/60 bg-surface shadow-lg shadow-black/10 p-4 pl-5 sm:p-6 sm:pl-7 lg:max-h-[calc(100dvh-23.5rem)] lg:overflow-y-auto`}
						aria-label={t("reviewDialogue")}
					>
						<div className="space-y-7">
							{task.lines.map((line, lineIndex) => (
								<div key={`${line.speaker}-${lineIndex}`} data-cloze-line className={task.lines[0]?.speaker !== line.speaker ? "ml-auto max-w-[90%] text-right max-sm:ml-0 max-sm:max-w-full max-sm:text-left" : "max-w-[90%] max-sm:max-w-full"}>
									<div className={`flex items-center gap-2 text-sm font-semibold ${task.lines[0]?.speaker !== line.speaker ? "justify-end max-sm:justify-start" : ""} ${getSpeakerStyle(line.speaker)}`}>
										<span>{line.speaker}</span>
										{(() => {
											const text = line.parts.map(part => typeof part === "string" ? part : part.blank).join("");
											const source = line.dialogueLineId != null ? dialogueLines.find(item => String(item.id) === String(line.dialogueLineId)) : dialogueLines.find(item => item.speaker === line.speaker && item.text === text);
											return source?.audioUrl ? <button type="button" tabIndex={-1} aria-label={t("playDialogueLine", { number: lineIndex + 1 })} title={t("playDialogueLine", { number: lineIndex + 1 })} onClick={() => { setAudioError(false); const audio = audioRef.current; audio.pause(); audio.src = source.audioUrl; void audio.play().catch(() => setAudioError(true)); }} className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-secondary hover:bg-surface-muted hover:text-main"><Volume2 size={16} /></button> : null;
										})()}
									</div>
									<div className={`mt-1.5 block text-base leading-10 text-slate-200 sm:text-lg`}>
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
											// The dashes are spaced out, so size the box from the font size (em) instead of letter widths.
											const width = tapToFill
												? `calc(${Math.max(part.blank.trim().length, 3)} * 0.6em + 2rem)`
												: `calc(${Math.max(part.blank.trim().length, 3)} * 0.78em + 1.5rem)`;

												const filled = isBlankFilled(answers[blankIndex], blankIndex);
												const remaining = Math.max(part.blank.trim().length - String(answers[blankIndex] ?? "").length, 0);
												const textColor = blankResults[blankIndex] === "correct" ? "text-emerald-300" : blankResults[blankIndex] === "wrong" ? "text-rose-300" : "text-main";

												return (
													<span key={`blank-${lineIndex}-${partIndex}`} className={`relative mx-2 inline-block max-w-full align-middle text-lg ${filled && !blankResults[blankIndex] ? "sj-blank-pop" : ""}`} style={{ width }}>
														<input
															type="text"
															value={answers[blankIndex]}
															onChange={(event) =>
																handleTypedAnswerChange(
																	blankIndex,
																	event.target.value,
																)
															}
															disabled={blankResults[blankIndex] === "correct"}
															// Moving into a blank (Tab or click) plays its line; coming back to the window does not, because then there is no previous element.
															onFocus={(event) => { if (event.relatedTarget) playLine(lineIndex); }}
															ref={(element) => { blankRefs.current[blankIndex] = element; }}
															readOnly={tapToFill}
															inputMode={tapToFill ? "none" : undefined}
															onClick={tapToFill ? () => chooseBlank(blankIndex) : undefined}
															data-active={tapToFill && activeBlank === blankIndex}
															autoComplete="off"
															spellCheck="false"
															aria-label={t("blankNumber", { number: blankIndex + 1 })}
															className={`block h-10 w-full rounded-md border px-3 text-left text-lg font-semibold tracking-wide text-transparent outline-none transition scroll-mb-72 data-[active=true]:ring-2 data-[active=true]:ring-teal-400 ${tapToFill ? "cursor-pointer caret-transparent" : "caret-[var(--sj-text)]"} ${
																blankResults[blankIndex] === "correct"
																	? "border-emerald-500"
																	: blankResults[blankIndex] === "wrong"
																		? "border-rose-500 bg-rose-500/10"
																		: `${filled ? "border-teal-400/70" : "border-slate-500"} bg-slate-950/40 focus:border-teal-400`
															}`}
														/>
														{/* What was typed; only the typing mode (A2 on desktop) also shows a dash for every letter still missing. */}
														<span aria-hidden="true" className={`pointer-events-none absolute inset-0 flex items-center overflow-hidden whitespace-pre border border-transparent px-3 text-lg font-semibold tracking-wide ${textColor}`}>
															{answers[blankIndex]}
															{!tapToFill && <span className="tracking-[0.2em] text-slate-500/60">{"_".repeat(remaining)}</span>}
														</span>
													</span>
												);

										})}
									</div>
								</div>
							))}
						</div>
					</section>
					</div>

					<div className="order-2 sticky bottom-0 z-20 bg-page pb-2 lg:sticky lg:bottom-auto lg:top-4 lg:col-start-2 lg:row-start-1 lg:bg-transparent lg:pb-0">
						<aside className="relative rounded-lg rounded-t-none border border-t-0 border-border-strong/60 bg-surface shadow-lg shadow-black/10 p-4 pt-5 max-sm:p-3 max-sm:pt-4">
							{/* Mirror of the left strip: this glowing top edge shrinks as blanks get filled and is gone when none are left. */}
							<div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 z-10 h-1.5">
								<div
									className="h-full bg-primary shadow-[0_0_14px_3px] shadow-primary/60 transition-[width,opacity] duration-500 ease-out motion-reduce:transition-none"
									style={{ width: `${answers.length ? ((answers.length - filledCount) / answers.length) * 100 : 0}%`, opacity: filledCount === answers.length ? 0 : 1 }}
								/>
							</div>
							<div className="flex flex-wrap items-center justify-between gap-3 max-sm:hidden">
								<h2 className="text-base font-semibold text-main">{t("suggestedWords")}</h2>
								<button type="button" disabled={isComplete} onClick={resetAnswers} className="cursor-pointer rounded-lg px-2 py-1 text-base font-semibold text-primary hover:bg-surface-muted disabled:opacity-40">{t("resetCloze")}</button>
							</div>
							<div className="mt-3 flex max-h-32 flex-wrap gap-2 overflow-y-auto lg:max-h-72 max-sm:mt-0 max-sm:max-h-[24dvh] max-sm:justify-center max-sm:gap-1.5">
								{wordBank.map((item) => {
									const chip = "min-h-11 max-sm:min-h-10 rounded-lg border border-b-4 border-slate-700 bg-slate-950/40 px-4 py-2 text-lg font-medium text-slate-200 max-sm:px-3 max-sm:py-1 max-sm:text-base";
									return tapToFill ? (
										<button key={item.id} type="button" disabled={isComplete || spentWords.has(item.id)} onClick={() => placeWord(item.word)} className={`${chip} cursor-pointer disabled:cursor-default disabled:opacity-30`}>
											{item.word}
										</button>
									) : (
										// When typing, a word that is already in a blank disappears from the list, so only the words still to use remain.
										spentWords.has(item.id) ? null : <div key={item.id} className={chip}>{item.word}</div>
									);
								})}
							</div>
						</aside>

				<audio ref={audioRef} onError={(event) => { const audio = event.currentTarget; const fallback = a2LocalFallback(audio.src); if (fallback) { audio.src = fallback; void audio.play().catch(() => setAudioError(true)); } else setAudioError(true); }} />
				{audioError && <p role="alert" className="mt-2 text-sm text-rose-400">{t("dialogueAudioPlaybackFailed")}</p>}
				<div className="mt-4 flex flex-wrap items-center justify-between gap-3 max-sm:mt-2">
				<button type="button" disabled={isComplete} onClick={resetAnswers} className="min-h-11 cursor-pointer rounded-lg px-2 text-sm font-semibold text-primary hover:bg-surface-muted disabled:opacity-40 sm:hidden">{t("resetCloze")}</button>
				<div className="text-sm" role="status" aria-live="polite">
					{isComplete && <p className="font-semibold text-emerald-400">{t(nextTask ? "clozeCorrect" : "clozeCorrectFinish")}</p>}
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
							className="sj-next-ready rounded-xl bg-primary px-6 py-3 font-semibold text-white hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer transition duration-150 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-black/25 active:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none motion-reduce:transform-none"
						>
							{nextTask ? t("continue") : t("completeDialogue")}
						</button>
					) : (
						<button
							ref={actionRef}
							type="button"
							onClick={checkAnswers}
							disabled={!allFilled}
							className="rounded-xl bg-primary px-6 py-3 font-semibold text-white hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer transition duration-150 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-black/25 active:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none motion-reduce:transform-none"
						>
							{t("check")}
						</button>
					)}
				</div>
				</div>
					</div>
				</div>
				<DialogueShortcutHint />
			</div>
		</div>
	);
}

export default DialogueClozeReviewTask;
