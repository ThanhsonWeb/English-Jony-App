import { Fragment, useEffect, useLayoutEffect, useRef, useState } from "react";
import DialogueShortcutHint from "./DialogueShortcutHint";
import { DialogueTaskNavigation } from "./DialogueExerciseHeader";
import GrammarNote from "./GrammarNote";
import TaskAudioScene from "./TaskAudioScene";
import useDialogueAutoAdvance from "../_hooks/useDialogueAutoAdvance";
import useDialogueShortcuts from "../_hooks/useDialogueShortcuts";
import { fillBlankAnswersMatch } from "../_utils/fillBlankAnswer";
import { isUsefulBlankFeedback } from "../_utils/fillBlankFeedback.mjs";
import { useLocale, useTranslations } from "next-intl";
import { useAuth } from "../_contexts/AuthContext";
import { DialogueProgressLink } from "./DialogueProgressSave";
import { CircleCheck, CircleX } from "lucide-react";

function getExpectedAnswers(task) {
	return Array.isArray(task.answers) ? task.answers : [task.answer];
}

function getInputWidth(expectedAnswer, typedValue = "") {
	const answerLength = Math.max(String(expectedAnswer ?? "").trim().length, 3);
	const typedLength = String(typedValue ?? "").length;
	// Typed letters take their real width; only the letters still missing take the wider dotted-hint width.
	// Extra 0.75rem keeps room for the caret after the last letter so the text never scrolls inside the box.
	const missing = Math.max(answerLength - typedLength, 0);
	const hintWidth = `calc(${typedLength} * 0.7em + ${missing} * 0.76em + 2rem)`;

	return `clamp(64px, ${hintWidth}, 280px)`;
}


// Shows what the learner typed followed by one dot for every letter still missing.
// The words a grammar note teaches are marked __like this__ in its explanation.
// The note only opens by itself when a missed blank is one of those words (or when the note marks none).
function getGrammarKeywords(grammar) {
	const text = [grammar?.explanation, grammar?.localized?.explanation?.vi, grammar?.localized?.explanation?.en].filter(Boolean).join(" ");
	const words = new Set();
	for (const match of text.matchAll(/__([^_\n]+)__/g)) {
		for (const word of match[1].toLocaleLowerCase("en").split(/\s+/)) {
			const clean = word.replace(/[^\p{L}\p{N}']/gu, "");
			if (clean) words.add(clean);
		}
	}
	return words;
}

// Tabbing into a filled blank selects its whole text; put the caret after the text instead so typing does not wipe it.
function keepCaretAtEnd(event) {
	const input = event.currentTarget;
	const end = input.value.length;
	const collapse = () => {
		if (input.selectionStart === 0 && input.selectionEnd === end && end > 0) input.setSelectionRange(end, end);
	};
	collapse();
	requestAnimationFrame(collapse);
}

function BlankSlot({ value, expected, children }) {
	const wrapRef = useRef(null);
	const hintRef = useRef(null);
	const typedRef = useRef(null);
	const widestRef = useRef(0);
	const typed = String(value ?? "");
	// One dash per missing letter; a phrase keeps its gaps between words (e.g. "___ ___").
	const hint = String(expected ?? "").trim().slice(typed.length).replace(/\S/gu, "_");

	// Reserve the real width of the dashes on the right of the input, so the typed letters sit centred in the rest and the caret lands exactly on the first dash.
	useLayoutEffect(() => {
		const input = wrapRef.current?.querySelector("input");
		if (!input) return;
		const hintWidth = hintRef.current?.getBoundingClientRect().width ?? 0;
		const typedWidth = typedRef.current?.getBoundingClientRect().width ?? 0;
		input.style.paddingRight = `calc(${hintWidth}px + 0.375rem)`;
		// Never narrower than the typed letters + dashes + padding + a little room for the caret, so nothing is clipped.
		// Only ever grows, so the box keeps its size while the learner types instead of shrinking letter by letter.
		widestRef.current = Math.max(widestRef.current, typedWidth + hintWidth);
		input.style.minWidth = `calc(${widestRef.current}px + 1.5rem + 4px)`;
	}, [hint, typed]);

	return (
		<span ref={wrapRef} className="relative mx-1.5 my-1.5 inline-block max-w-[calc(100%-0.75rem)] align-baseline">
			{children}
			<span aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center overflow-hidden whitespace-pre border-2 justify-center border-transparent px-1.5 leading-snug tracking-wide text-white">
				<span ref={typedRef} className="text-transparent">{typed}</span>
				<span ref={hintRef} className="relative top-[0.2em] tracking-[0.22em] text-slate-500/60">{hint}</span>
			</span>
		</span>
	);
}

function FillBlankTask({
	task,
	dialogueLine,
	lessonId,
	dialogueId,
	previousTask,
	nextTask,
	completionHref,
	onComplete,
	totalTasks,
	confirmedCompleted = false,
	reviewLoading = false,
}) {
	const t = useTranslations("DialogueFeature");
	const locale = useLocale();
	const lineTranslation = dialogueLine?.localized?.translation?.vi ?? dialogueLine?.localized?.vi ?? dialogueLine?.translation ?? task.translation;
	const blankFeedback = task.localized?.blankFeedback?.[locale] ?? (locale === "vi" ? task.blankFeedback : undefined);
	const { loading: authLoading } = useAuth();
	const isMultiBlank = Array.isArray(task.parts) && Array.isArray(task.answers);
	const expectedAnswers = getExpectedAnswers(task);
	const [answerValues, setAnswerValues] = useState(() =>
		expectedAnswers.map(() => ""),
	);
	const [result, setResult] = useState(null);
	const [hadWrong, setHadWrong] = useState(false);
	// 1st miss: just "not quite"; 2nd: first-letter hint; 3rd (or the button): show the answer.
	const [wrongCount, setWrongCount] = useState(0);
	const [showAnswer, setShowAnswer] = useState(false);
	const revealAnswer = showAnswer || wrongCount >= 3;
	const [blankResults, setBlankResults] = useState(() => expectedAnswers.map(() => null));
	const firstWrongBlankIndex = blankResults.findIndex((value) => value === "wrong");
	const firstWrongFeedback = Array.isArray(blankFeedback) ? blankFeedback[firstWrongBlankIndex] : undefined;
	const revealsLaterAnswer = typeof firstWrongFeedback === "string" && expectedAnswers.some((answer, index) =>
		index > firstWrongBlankIndex && blankResults[index] === "wrong" && typeof answer === "string" && answer.trim() && firstWrongFeedback.toLocaleLowerCase().includes(answer.trim().toLocaleLowerCase()),
	);
	const [started, setStarted] = useState(false);
	const review = confirmedCompleted && !started && result === null;
	const autoAdvance = useDialogueAutoAdvance({
		onComplete,
		manual: true,
		href: nextTask ? `/dialogue/${lessonId}/${dialogueId}/${nextTask.id}` : completionHref || `/dialogue/${lessonId}`,
	});
	const actionRef = useRef(null);
	const audioSceneRef = useRef(null);
	const inputRefs = useRef([]);
	useEffect(() => {
		// Focus once the session is known, so the learner's own state is on screen.
		if (authLoading || task.completed || task.locked || review || reviewLoading || started) return;
		// On phones the keyboard would cover the scene and block replaying the audio; let the learner tap the blank instead.
		if (window.matchMedia("(pointer: coarse)").matches) return;

		const focusFrame = requestAnimationFrame(() =>
			inputRefs.current[0]?.focus({ preventScroll: true }),
		);
		return () => cancelAnimationFrame(focusFrame);
	}, [authLoading, task.completed, task.id, task.locked, review, reviewLoading, started]);

	useEffect(() => {
		if (review && inputRefs.current.includes(document.activeElement)) document.activeElement.blur();
	}, [review]);

	useDialogueShortcuts({
		onEnter: () => actionRef.current?.click(),
		onReplay: () => audioSceneRef.current?.replay(),
	});

	function updateAnswer(index, value) {
		if (autoAdvance.isSubmitted() || review || blankResults[index] === "correct") return;
		setStarted(true);
		setAnswerValues((current) =>
			current.map((answer, answerIndex) =>
				answerIndex === index ? value : answer,
			),
		);
		setResult(null);
		setBlankResults((current) => current.map((value, answerIndex) => answerIndex === index ? null : value));
	}

	function selectChoice(choice) {
		const emptyIndex = answerValues.findIndex((answer) => !answer.trim());
		if (emptyIndex === -1) return;

		updateAnswer(emptyIndex, choice);
	}

	function checkAnswer() {
		if (autoAdvance.isSubmitted() || review) return;
		const isCorrect = expectedAnswers.every(
			(expectedAnswer, index) =>
				fillBlankAnswersMatch(answerValues[index] || "", expectedAnswer),
		);

		setResult(isCorrect ? "correct" : "wrong");
		if (!isCorrect) {
			setWrongCount((count) => count + 1);
			const keywords = getGrammarKeywords(task.grammar);
			const missedGrammarWord = expectedAnswers.some((expectedAnswer, index) =>
				!fillBlankAnswersMatch(answerValues[index] || "", expectedAnswer)
				&& (keywords.size === 0 || keywords.has(String(expectedAnswer).trim().toLocaleLowerCase("en"))));
			if (missedGrammarWord) setHadWrong(true);
		}
		setBlankResults(expectedAnswers.map((expectedAnswer, index) =>
			fillBlankAnswersMatch(answerValues[index] || "", expectedAnswer) ? "correct" : "wrong",
		));
		if (!isCorrect) {
			const firstWrongIndex = expectedAnswers.findIndex((expectedAnswer, index) =>
				!fillBlankAnswersMatch(answerValues[index] || "", expectedAnswer),
			);
			inputRefs.current[firstWrongIndex]?.focus({ preventScroll: true });
			const input = inputRefs.current[firstWrongIndex];
			input?.setSelectionRange(input.value.length, input.value.length);
		}
		// A correct answer is final, so drop the text cursor from the blank.
		if (isCorrect && inputRefs.current.includes(document.activeElement)) document.activeElement.blur();
		if (isCorrect) autoAdvance.complete({ answers: answerValues });
		else autoAdvance.incorrect();
	}

	function getInputBorderColor(index) {
		if (review) return "#22c55e";
		if (blankResults[index] === "correct") return "#22c55e";
		if (blankResults[index] === "wrong") return "#ef4444";
		return undefined; // Untouched blanks use the class colours: muted, brand colour on focus.
	}

	function isWrongAnswer(index) {
		return blankResults[index] === "wrong";
	}

	function handleInputKeyDown(event, index) {
		const isPlainEnter =
			event.key === "Enter" &&
			!event.ctrlKey &&
			!event.altKey &&
			!event.metaKey &&
			!event.shiftKey;
		if (!isPlainEnter || event.repeat) return;

		event.preventDefault();
		event.stopPropagation();

		// After a check, skip blanks already marked correct so fixing the last wrong one checks right away.
		let nextIndex = index + 1;
		while (nextIndex < expectedAnswers.length && blankResults[nextIndex] === "correct") nextIndex += 1;
		if (nextIndex < expectedAnswers.length) {
			inputRefs.current[nextIndex]?.focus();
			return;
		}

		actionRef.current?.click();
	}

	// Keep phone keyboards from correcting, capitalising or suggesting the answer, and label the Enter key.
	function getTypingProps(index) {
		return {
			type: "text",
			autoComplete: "off",
			autoCorrect: "off",
			autoCapitalize: "off",
			spellCheck: false,
			enterKeyHint: index < expectedAnswers.length - 1 ? "next" : "done",
			onFocus: keepCaretAtEnd,
		};
	}

	return (
		<div className="px-4 py-3 max-sm:py-2 text-white sm:px-8">
			<div className="mx-auto max-w-7xl">
				<h1 className="sr-only">{task.title}</h1>

				<div className="grid gap-2 sm:gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:items-start">
					<div><TaskAudioScene ref={audioSceneRef} key={task.audioUrl} task={task}
						lessonId={lessonId} dialogueId={dialogueId} dialogueLine={dialogueLine} autoPlay />
						<DialogueShortcutHint belowPlayer /></div>

					<div>
						<DialogueTaskNavigation
							lessonId={lessonId}
							dialogueId={dialogueId}
							taskId={task.id}
							previousTask={previousTask}
							nextTask={nextTask}
							totalTasks={totalTasks}
						/>
						{review ? (
							<p role="status" className="mt-2 flex items-center gap-2 text-sm font-semibold text-emerald-400"><CircleCheck size={16} aria-hidden="true" />{t("completedCorrectAnswers")}</p>
						) : (
							<div className="mt-2 flex items-center justify-between gap-3">
								<p className="text-slate-400">{task.instruction || t("fillBlankFallback")}</p>
							</div>
						)}

						<div className="mt-4 min-w-0 rounded-2xl border-2 border-b-[6px] border-slate-600 bg-slate-900/60 p-4 max-sm:mt-2 max-sm:p-2.5 sm:mt-6 sm:p-6">
							<p className="min-w-0 max-w-full whitespace-normal break-words text-lg leading-10 max-sm:leading-9">
								{isMultiBlank ? (
									task.parts.map((part, index) => (
										<Fragment key={index}>
											{part}
											{index < expectedAnswers.length && (
												<BlankSlot value={review ? expectedAnswers[index] : answerValues[index] || ""} expected={expectedAnswers[index]}>
													<input
													{...getTypingProps(index)}
													ref={(input) => {
														inputRefs.current[index] = input;
													}}
															value={review ? expectedAnswers[index] : answerValues[index] || ""}
													onChange={(event) =>
														updateAnswer(index, event.target.value)
													}
													onKeyDown={(event) =>
														handleInputKeyDown(event, index)
													}
													aria-label={t("blankNumber", { number: index + 1 })}
													aria-invalid={isWrongAnswer(index)}
																	tabIndex={review ? -1 : undefined}
																	onMouseDown={review ? (event) => event.preventDefault() : undefined}
													readOnly={review || blankResults[index] === "correct"}
													placeholder=""
													style={{
														width: getInputWidth(expectedAnswers[index]),
												maxWidth: "calc(100% - 0.5rem)",
														borderColor: getInputBorderColor(index),
														outline: "none",
														boxShadow: "none",
																		transition: review ? "none" : undefined,
													}}
														className={`block rounded-md border-2 border-slate-500/50 bg-transparent px-1.5 py-2 max-sm:py-1 leading-snug text-center tracking-wide text-white outline-none transition-[border-color] focus:-m-px focus:border-[3px] focus:border-[var(--sj-primary)] focus:shadow-none focus:outline-none focus:ring-0 focus-visible:outline-none ${review ? "cursor-default caret-transparent" : "caret-[var(--sj-text)]"}`}
												/>
												</BlankSlot>
											)}
										</Fragment>
									))
								) : (
									<>
										{task.sentenceBefore || ""}{" "}
										<BlankSlot value={review ? expectedAnswers[0] : answerValues[0] || ""} expected={expectedAnswers[0]}>
											<input
											{...getTypingProps(0)}
											ref={(input) => {
												inputRefs.current[0] = input;
											}}
											value={review ? expectedAnswers[0] : answerValues[0] || ""}
											onChange={(event) => updateAnswer(0, event.target.value)}
											onKeyDown={(event) => handleInputKeyDown(event, 0)}
											aria-label={t("blankNumber", { number: 1 })}
											aria-invalid={isWrongAnswer(0)}
											tabIndex={review ? -1 : undefined}
											onMouseDown={review ? (event) => event.preventDefault() : undefined}
											readOnly={review || blankResults[0] === "correct"}
											placeholder=""
											style={{
												width: getInputWidth(expectedAnswers[0]),
												maxWidth: "100%",
												borderColor: getInputBorderColor(0),
												outline: "none",
												boxShadow: "none",
															transition: review ? "none" : undefined,
											}}
										className={`block rounded-md border-2 border-slate-500/50 bg-transparent px-1.5 py-2 max-sm:py-1 leading-snug text-center tracking-wide text-white outline-none transition-[border-color] focus:-m-px focus:border-[3px] focus:border-[var(--sj-primary)] focus:shadow-none focus:outline-none focus:ring-0 focus-visible:outline-none ${review ? "cursor-default caret-transparent" : "caret-[var(--sj-text)]"}`}
										/>
										</BlankSlot>{" "}
										{task.sentenceAfter || ""}
									</>
								)}
							</p>

							{isMultiBlank && Array.isArray(task.choices) && (
								<div className="mt-5 flex flex-wrap gap-2">
									{task.choices.map((choice) => {
										const isUsed = answerValues.includes(choice);

										return (
											<button
												key={choice}
												type="button"
												onClick={() => selectChoice(choice)}
												disabled={review || isUsed || result === "correct"}
												className="cursor-pointer rounded-lg border border-slate-700 bg-slate-950/60 px-4 py-2 text-sm font-medium text-slate-200 transition hover:border-violet-500 hover:bg-violet-500/10 disabled:cursor-not-allowed disabled:opacity-35"
											>
												{choice}
											</button>
										);
									})}
								</div>
							)}
						</div>

						{result === "wrong" && (
							<div className="mt-3" role="status"><p className="flex items-center gap-2 text-base text-red-400"><CircleX size={15} aria-hidden="true" />{t("fillBlankListenAgain")}</p>
								{firstWrongBlankIndex >= 0 && !revealAnswer && wrongCount === 2 && <p className="mt-2 text-base text-slate-700 dark:text-slate-200">💡 {t("fillBlankHint", { letter: String(expectedAnswers[firstWrongBlankIndex] ?? "").trim().charAt(0) })}</p>}
								{firstWrongBlankIndex >= 0 && !revealAnswer && <button type="button" onClick={() => setShowAnswer(true)} className="mt-2 cursor-pointer text-sm font-semibold text-emerald-600 underline underline-offset-4 dark:text-emerald-400">{t("fillBlankShowAnswer")}</button>}
								{firstWrongBlankIndex >= 0 && revealAnswer && <p data-answer-sentence className="mt-2 text-base leading-relaxed text-slate-700 dark:text-slate-200">{(isMultiBlank ? task.parts : [task.sentenceBefore ? `${task.sentenceBefore} ` : "", task.sentenceAfter ? ` ${task.sentenceAfter}` : ""]).map((part, index) => <Fragment key={index}>{part}{index < expectedAnswers.length && <span className={index === firstWrongBlankIndex ? "font-bold text-emerald-600 underline decoration-emerald-500/60 underline-offset-4 dark:text-emerald-400" : isWrongAnswer(index) ? "text-rose-500/80 dark:text-rose-300/80" : undefined}>{index === firstWrongBlankIndex || blankResults[index] === "correct" ? expectedAnswers[index] : answerValues[index]?.trim() || "____"}</span>}</Fragment>)}</p>}
								{firstWrongBlankIndex >= 0 && !revealsLaterAnswer && isUsefulBlankFeedback(firstWrongFeedback) && <p className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-200">{firstWrongFeedback}</p>}
							</div>
						)}

						<div role="status" aria-live="polite">
							{result === "correct" && <div className="mt-5 max-sm:hidden"><p className="font-semibold text-green-600 dark:text-green-400">{t("correct")}</p>{locale === "vi" && typeof lineTranslation === "string" && lineTranslation.trim() && <p className="mt-1.5 text-lg leading-relaxed text-emerald-900/90 dark:text-emerald-100/90">{lineTranslation}</p>}</div>}
						</div>
						<div className="mt-4 flex flex-wrap items-start justify-between gap-4 max-sm:contents">
							{(result || review) && <div className="max-sm:mt-4 sm:contents"><GrammarNote grammar={task.grammar} compact autoOpen={hadWrong} hideTip /></div>}
							<div className="ml-auto shrink-0 max-sm:sticky max-sm:bottom-0 max-sm:z-20 max-sm:-mx-4 max-sm:mt-3 max-sm:flex max-sm:flex-col max-sm:gap-2 max-sm:border-t max-sm:border-app max-sm:bg-page max-sm:px-4 max-sm:py-2 max-sm:pb-[calc(0.5rem+env(safe-area-inset-bottom))]">
								{result === "correct" && (
									<div className="sm:hidden">
										<p className="flex items-center gap-2 text-lg font-bold text-green-600 dark:text-green-400"><CircleCheck size={22} aria-hidden="true" />{t("correct")}</p>
										{locale === "vi" && typeof lineTranslation === "string" && lineTranslation.trim() && <p className="mt-1 text-base leading-snug text-emerald-900/90 dark:text-emerald-100/90">{lineTranslation}</p>}
									</div>
								)}
								{review ? (
									<DialogueProgressLink ref={actionRef} requireSave={false}
										href={nextTask ? `/dialogue/${lessonId}/${dialogueId}/${nextTask.id}` : completionHref || `/dialogue/${lessonId}`}
										className="max-sm:w-full max-sm:justify-center inline-flex rounded-xl bg-blue-600 px-6 py-3 font-semibold hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer transition duration-150 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-black/25 active:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none motion-reduce:transform-none">
										{t("continue")}
									</DialogueProgressLink>
								) : result === "correct" ? (
									<button
										ref={actionRef}
									type="button"
									onClick={() => autoAdvance.continue()}
									disabled={!autoAdvance.canContinue}
									className="max-sm:w-full max-sm:justify-center sj-next-ready rounded-xl bg-blue-600 px-6 py-3 font-semibold hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer transition duration-150 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-black/25 active:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none motion-reduce:transform-none"
								>
									{t("continue")}
								</button>
								) : (
									<button
									ref={actionRef}
									type="button"
									onClick={checkAnswer}
									className="max-sm:w-full max-sm:justify-center rounded-xl bg-blue-600 px-6 py-3 font-semibold hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer transition duration-150 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-black/25 active:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none motion-reduce:transform-none"
								>
									{t("check")}
									</button>
								)}
							</div>
						</div>
					</div>
				</div>
			</div>
		</div>
	);
}

export default FillBlankTask;
