import { CheckCircle2, Circle, XCircle } from "lucide-react";
import { useRef, useState } from "react";
import DialogueShortcutHint from "./DialogueShortcutHint";
import { DialogueTaskNavigation } from "./DialogueExerciseHeader";
import GrammarNote, { GrammarExplanation, renderKeywords } from "./GrammarNote";
import TaskAudioScene from "./TaskAudioScene";
import useDialogueAutoAdvance from "../_hooks/useDialogueAutoAdvance";
import useDialogueShortcuts from "../_hooks/useDialogueShortcuts";
import { useLocale, useTranslations } from "next-intl";
import { DialogueProgressLink } from "./DialogueProgressSave";

function GrammarHint({ grammar, locale }) {
	return (
		<div className="mt-3 text-secondary">
			<GrammarExplanation
				explanation={grammar.localized?.explanation?.[locale] ?? (locale === "vi" ? grammar.explanation : "")}
				exampleEn={grammar.localized?.extraExample?.en || grammar.extraExample}
				exampleVi={locale === "vi" ? grammar.localized?.extraExample?.vi : ""}
				locale={locale}
			/>
		</div>
	);
}

function MultipleChoiceTask({
	task,
	lessonId,
	dialogueId,
	previousTask,
	nextTask,
	completionHref,
	onComplete,
	totalTasks,
	confirmedCompleted = false,
}) {
	const t = useTranslations("DialogueFeature");
	const locale = useLocale();
	const [selected, setSelected] = useState("");
	const [result, setResult] = useState(null);
	const [showHint, setShowHint] = useState(false);
	const [hadWrong, setHadWrong] = useState(false);
	const [started, setStarted] = useState(false);
	const review = confirmedCompleted && !started && !result;
	const autoAdvance = useDialogueAutoAdvance({
		onComplete,
		manual: true,
		href: nextTask ? `/dialogue/${lessonId}/${dialogueId}/${nextTask.id}` : completionHref || `/dialogue/${lessonId}`,
	});
	const actionRef = useRef(null);
	const audioSceneRef = useRef(null);

	useDialogueShortcuts({
		onEnter: () => actionRef.current?.click(),
		onReplay: () => audioSceneRef.current?.replay(),
		onNumber: (optionIndex) => {
			const option = task.options[optionIndex];
			if (option && !result && !review) { setStarted(true); setSelected(option); }
		},
		numberShortcutsDisabled: Boolean(result || review),
	});

	function checkAnswer() {
		if (autoAdvance.isSubmitted() || review) return;
		const isCorrect = selected === task.answer;

		setResult(isCorrect ? "correct" : "wrong");
		if (!isCorrect) setHadWrong(true);
		if (isCorrect) autoAdvance.complete({ optionIndex: task.options.indexOf(selected) });
		else autoAdvance.incorrect();
	}

	return (
		<div className="px-4 py-3 max-sm:py-2 text-main sm:px-8">
			<div className="mx-auto max-w-7xl">

				<h1 className="sr-only">{task.title}</h1>

				<div className="grid gap-2 sm:gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:items-start">
					<div><TaskAudioScene ref={audioSceneRef} key={task.audioUrl} task={task} />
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
						<h2 className="mt-2 text-lg font-semibold leading-relaxed text-main max-sm:leading-snug">
							{renderKeywords(task.question)}
						</h2>
						{locale === "en" && !task.localizedOptions && <p className="mt-2 text-sm text-secondary">{t("vietnameseChoices")}</p>}

						{task.context && (
							<div className="mt-4 max-sm:mt-2 rounded-xl border border-b-4 border-app bg-surface px-5 py-4 max-sm:px-4 max-sm:py-2.5">
								<p className="text-sm text-secondary">{t("inDialogue")}</p>
								<p className="mt-2 max-sm:mt-1 text-lg font-medium text-main">
									“{task.context}”
								</p>
							</div>
						)}

						<div className="mt-6 max-sm:mt-3 overflow-hidden rounded-2xl border border-b-[6px] border-app">
							{task.options.map((option, optionIndex) => {
								const isSelected = review ? option === task.answer : selected === option;
								const isCorrectAnswer =
									(result === "correct" || review) && option === task.answer;
								const isWrongSelection = result === "wrong" && isSelected;
								const feedbackState = isWrongSelection
									? "wrong"
									: isCorrectAnswer
										? "correct"
										: null;
								const optionFeedback = task.localized?.optionFeedback?.[optionIndex]?.[locale] ??
									(locale === "vi" ? task.optionFeedback?.[optionIndex] : undefined);

								return (
									<button
										key={option}
										type="button"
										disabled={result === "correct" || review}
										onClick={(event) => {
											if (autoAdvance.isSubmitted() || review) return;
											setStarted(true);
											setSelected(option);
											setResult(null);
											if (event.detail > 0) event.currentTarget.blur();
										}}
										className={`flex w-full cursor-pointer items-start gap-3 max-sm:gap-2.5 border-b border-app px-5 py-4 max-sm:px-4 max-sm:py-2.5 text-left text-main transition last:border-b-0 disabled:cursor-default ${
											isWrongSelection
												? "bg-rose-500/[0.06]"
												: isCorrectAnswer
												? "bg-emerald-500/[0.08]"
												: isSelected
													? "bg-violet-500/10 ring-1 ring-inset ring-violet-500/30"
													: "bg-surface hover:bg-hover"
										}`}
									>
										{isWrongSelection ? (
											<XCircle size={20} className="mt-0.5 shrink-0 text-rose-600 dark:text-rose-400" />
										) : isSelected ? (
											<CheckCircle2
												size={20}
												className={`mt-0.5 shrink-0 ${isCorrectAnswer ? "text-emerald-600 dark:text-emerald-400" : "text-violet-600 dark:text-violet-400"}`}
											/>
										) : (
											<Circle
												size={20}
												className="mt-0.5 shrink-0 text-secondary"
											/>
										)}
										<div className="min-w-0 flex-1">
											<p className="leading-relaxed">{renderKeywords(task.localizedOptions?.[optionIndex] || option)}</p>
											{feedbackState && (
												<div
													role="status"
													aria-live="polite"
													className={`mt-3 border-l-2 py-1 pl-3 ${
														feedbackState === "wrong"
															? "border-rose-400"
															: "border-emerald-400"
													}`}
												>
													<p className={`font-semibold ${feedbackState === "wrong" ? "text-rose-600 dark:text-rose-400" : "text-emerald-600 dark:text-emerald-400"}`}>
														{t(feedbackState === "wrong" ? "wrongTryAgain" : "correct")}
													</p>
													{optionFeedback && <p className="mt-1 leading-relaxed text-slate-700 dark:text-slate-200">{optionFeedback}</p>}
												</div>
											)}
										</div>
										{optionIndex < 4 && (
											<kbd className="ml-auto hidden h-6 min-w-6 shrink-0 items-center justify-center rounded border border-app bg-hover px-1.5 font-mono text-xs text-secondary sm:flex">
												{optionIndex + 1}
											</kbd>
										)}
									</button>
								);
							})}
						</div>
						<div className="mt-4 flex flex-wrap items-start justify-between gap-4 max-sm:contents">
							{/* The hint sits by the Check button, closed, so it never pushes the question or choices around. */}
							{!result && !review && task.showGrammarBeforeQuestion && task.instructionGrammar && (
								<>
									<button type="button" onClick={() => setShowHint((current) => !current)} aria-expanded={showHint} className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-b-4 border-primary/20 bg-primary/5 px-3 py-2 text-sm font-semibold text-primary transition hover:border-primary/40 hover:bg-primary/10">
										💡 {t("hint")}
									</button>
									{showHint && <div className="order-3 w-full"><GrammarHint grammar={task.instructionGrammar} locale={locale} /></div>}
								</>
							)}
							{(result || review) && <div className="max-sm:mt-4 sm:contents"><GrammarNote grammar={task.grammar} autoOpen={hadWrong} hideTip={result !== "wrong"} /></div>}
							<div className="ml-auto shrink-0 max-sm:sticky max-sm:bottom-0 max-sm:z-20 max-sm:-mx-4 max-sm:mt-3 max-sm:flex max-sm:flex-col max-sm:gap-2 max-sm:border-t max-sm:border-app max-sm:bg-page max-sm:px-4 max-sm:py-2 max-sm:pb-[calc(0.5rem+env(safe-area-inset-bottom))]">
								{review ? (
									<DialogueProgressLink ref={actionRef} requireSave={false} href={nextTask ? `/dialogue/${lessonId}/${dialogueId}/${nextTask.id}` : completionHref || `/dialogue/${lessonId}`} className="max-sm:w-full max-sm:justify-center inline-flex rounded-xl border-b-4 border-black/25 bg-violet-600 px-6 py-3 font-semibold text-white hover:bg-violet-500 cursor-pointer transition duration-150 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-black/25 active:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none motion-reduce:transform-none">{t("continue")}</DialogueProgressLink>
								) : result === "correct" ? (
									<button
										ref={actionRef}
										type="button"
										onClick={() => autoAdvance.continue()}
										disabled={!autoAdvance.canContinue}
										className="max-sm:w-full max-sm:justify-center sj-next-ready rounded-xl border-b-4 border-black/25 bg-violet-600 px-6 py-3 font-semibold text-white hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer transition duration-150 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-black/25 active:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none motion-reduce:transform-none"
									>
										{t("continue")}
									</button>
								) : (
									<button
									ref={actionRef}
									type="button"
									onClick={checkAnswer}
									disabled={!selected}
									className="max-sm:w-full max-sm:justify-center rounded-xl border-b-4 border-black/25 bg-violet-600 px-6 py-3 font-semibold text-white hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer transition duration-150 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-black/25 active:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none motion-reduce:transform-none"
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

export default MultipleChoiceTask;
