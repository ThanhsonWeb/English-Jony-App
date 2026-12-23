import { CircleCheck, CircleX, RotateCcw } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import DialogueShortcutHint from "./DialogueShortcutHint";
import { DialogueTaskNavigation } from "./DialogueExerciseHeader";
import GrammarNote from "./GrammarNote";
import TaskAudioScene from "./TaskAudioScene";
import useDialogueAutoAdvance from "../_hooks/useDialogueAutoAdvance";
import useDialogueShortcuts from "../_hooks/useDialogueShortcuts";
import { useLocale, useTranslations } from "next-intl";
import { playPlaceSfx, QUIZ_SFX_MUTED_KEY } from "../_lib/quizSfx.mjs";

// The same soft blip as dropping a word into a blank, honouring the sound mute setting.
function playTapSfx() {
	try {
		if (localStorage.getItem(QUIZ_SFX_MUTED_KEY) === "1") return;
	} catch { /* Storage is optional. */ }
	void playPlaceSfx();
}

function getAnswerText(answer) {
	return Array.isArray(answer) ? answer.join(" ") : String(answer || "");
}

// Each tile keeps a stable id so it survives reordering while being dragged.
function toTiles(words) {
	return words.map((word, index) => ({ id: `${index}-${word}`, word }));
}

function moveItem(items, from, to) {
	const next = [...items];
	const [item] = next.splice(from, 1);
	next.splice(to, 0, item);
	return next;
}

const DRAG_THRESHOLD = 6;

function normalizeAnswer(answer) {
	return getAnswerText(answer)
		.toLowerCase()
		.replace(/[.,!?;:]/g, "")
		.replace(/\s+/g, " ")
		.trim();
}

function shuffleWords(words) {
	const shuffled = [...words];

	for (let index = shuffled.length - 1; index > 0; index -= 1) {
		const randomIndex = Math.floor(Math.random() * (index + 1));
		[shuffled[index], shuffled[randomIndex]] = [
			shuffled[randomIndex],
			shuffled[index],
		];
	}

	if (
		shuffled.length > 1 &&
		shuffled.every((word, index) => word === words[index])
	) {
		[shuffled[0], shuffled[1]] = [shuffled[1], shuffled[0]];
	}

	return shuffled;
}

function mixWordsForInitialRender(words) {
	const oddWords = words.filter((_, index) => index % 2 === 1);
	const evenWords = words.filter((_, index) => index % 2 === 0);
	const mixed = [...oddWords, ...evenWords];

	if (
		mixed.length > 1 &&
		mixed.every((word, index) => word === words[index])
	) {
		[mixed[0], mixed[1]] = [mixed[1], mixed[0]];
	}

	return mixed;
}

function ArrangeWordsTask({
	task,
	dialogueLine,
	lessonId,
	dialogueId,
	previousTask,
	nextTask,
	completionHref,
	onComplete,
	totalTasks,
}) {
	const t = useTranslations("DialogueFeature");
	const locale = useLocale();
	const lineTranslation = dialogueLine?.localized?.translation?.vi ?? dialogueLine?.localized?.vi ?? dialogueLine?.translation ?? task.translation;
	const shownTranslation = locale === "vi" && typeof lineTranslation === "string" ? lineTranslation.trim() : "";
	const [availableWords, setAvailableWords] = useState(() =>
		mixWordsForInitialRender(toTiles(task.words || [])),
	);
	const [selectedWords, setSelectedWords] = useState([]);
	const [drag, setDrag] = useState(null);
	const dragRef = useRef(null);
	const suppressClickRef = useRef(false);
	const [result, setResult] = useState(null);
	const [hadWrong, setHadWrong] = useState(false);
	const autoAdvance = useDialogueAutoAdvance({
		onComplete,
		// The learner reads the translation first and moves on with Continue, like Fill Blank.
		manual: true,
		href: nextTask ? `/dialogue/${lessonId}/${dialogueId}/${nextTask.id}` : completionHref || `/dialogue/${lessonId}`,
	});
	const actionRef = useRef(null);
	const audioSceneRef = useRef(null);
	const rootRef = useRef(null);
	const flipRef = useRef(null);

	useDialogueShortcuts({
		onEnter: () => actionRef.current?.click(),
		onReplay: () => audioSceneRef.current?.replay(),
	});
	const hasMedia = Boolean(
		task.audioUrl || task.scene || task.character?.image,
	);

	// FLIP: remember where every tile is now, so tiles glide to their new place after the state change.
	function captureTilePositions() {
		if (!rootRef.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
		const positions = new Map();
		rootRef.current.querySelectorAll("[data-tile-id]").forEach((element) => positions.set(element.dataset.tileId, element.getBoundingClientRect()));
		flipRef.current = positions;
	}

	useLayoutEffect(() => {
		const before = flipRef.current;
		flipRef.current = null;
		if (!before || !rootRef.current) return;
		rootRef.current.querySelectorAll("[data-tile-id]").forEach((element) => {
			const from = before.get(element.dataset.tileId);
			if (!from) return;
			const to = element.getBoundingClientRect();
			const dx = from.left - to.left;
			const dy = from.top - to.top;
			if (!dx && !dy) return;
			element.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "translate(0, 0)" }], { duration: 300, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
		});
	}, [selectedWords, availableWords]);

	function selectWord(tile, index) {
		if (autoAdvance.isSubmitted()) return;
		playTapSfx();
		captureTilePositions();
		setSelectedWords((previous) => [...previous, tile]);
		setAvailableWords((previous) =>
			previous.filter((_, wordIndex) => wordIndex !== index),
		);
		setResult(null);
	}

	function removeWord(tile, index) {
		if (autoAdvance.isSubmitted() || suppressClickRef.current) {
			suppressClickRef.current = false;
			return;
		}
		playTapSfx();
		captureTilePositions();
		setAvailableWords((previous) => [...previous, tile]);
		setSelectedWords((previous) =>
			previous.filter((_, wordIndex) => wordIndex !== index),
		);
		setResult(null);
	}

	function checkAnswer() {
		if (autoAdvance.isSubmitted()) return;
		const isCorrect =
			normalizeAnswer(selectedWords.map((tile) => tile.word)) === normalizeAnswer(task.answer);

		setResult(isCorrect ? "correct" : "wrong");
		if (!isCorrect) setHadWrong(true);
		if (isCorrect) autoAdvance.complete({ answers: [selectedWords.map((tile) => tile.word).join(" ")] });
		else autoAdvance.incorrect();
	}

	function resetAnswer() {
		if (autoAdvance.isSubmitted()) return;
		setAvailableWords(shuffleWords(toTiles(task.words || [])));
		setSelectedWords([]);
		setResult(null);
	}

	// Drag a chosen word to a new place; a tap without movement still removes it.
	function startDrag(event, tile) {
		if (autoAdvance.isSubmitted() || event.button > 0) return;
		dragRef.current = { id: tile.id, word: tile.word, startX: event.clientX, startY: event.clientY, active: false };
		event.currentTarget.setPointerCapture?.(event.pointerId);
	}

	function moveDrag(event) {
		const current = dragRef.current;
		if (!current) return;
		const { clientX: x, clientY: y } = event;
		if (!current.active) {
			if (Math.hypot(x - current.startX, y - current.startY) < DRAG_THRESHOLD) return;
			current.active = true;
		}
		setDrag({ id: current.id, word: current.word, x, y });
		const target = document.elementFromPoint(x, y)?.closest("[data-answer-tile]");
		const targetId = target?.getAttribute("data-answer-tile");
		if (!targetId || targetId === current.id) return;
		const rect = target.getBoundingClientRect();
		setSelectedWords((previous) => {
			const from = previous.findIndex((item) => item.id === current.id);
			const to = previous.findIndex((item) => item.id === targetId);
			if (from < 0 || to < 0) return previous;
			// Wait until the pointer passes the middle of the neighbour, so tiles of different widths do not flicker.
			const sameRow = y >= rect.top && y <= rect.bottom;
			const passedMiddle = to > from ? x > rect.left + rect.width / 2 : x < rect.left + rect.width / 2;
			return sameRow && !passedMiddle ? previous : moveItem(previous, from, to);
		});
		setResult(null);
	}

	function endDrag() {
		if (dragRef.current?.active) {
			// The click that ends a drag must not remove the word; clear the flag even if no click follows.
			suppressClickRef.current = true;
			setTimeout(() => { suppressClickRef.current = false; }, 80);
		}
		dragRef.current = null;
		setDrag(null);
	}

	function moveWithKeyboard(event, index) {
		if (autoAdvance.isSubmitted()) return;
		const offset = event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : 0;
		const to = index + offset;
		if (!offset || to < 0 || to >= selectedWords.length) return;
		event.preventDefault();
		setSelectedWords((previous) => moveItem(previous, index, to));
		setResult(null);
	}

	return (
		<div className="px-4 py-3 max-sm:py-2 text-white sm:px-8">
			<div ref={rootRef} className="mx-auto max-w-7xl">
				<h1 className="sr-only">{task.title}</h1>
				{drag && (
					<div
						aria-hidden="true"
						className="pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-1/2 rounded-xl border border-primary bg-surface px-4 py-2 font-medium text-main shadow-lg ring-2 ring-primary/40"
						style={{ left: drag.x, top: drag.y }}
					>
						{drag.word}
					</div>
				)}

				<div
					className={`grid gap-2 sm:gap-8 lg:items-start ${
						hasMedia ? "lg:grid-cols-[0.8fr_1.2fr]" : ""
					}`}
				>
					{hasMedia && (
						<div><TaskAudioScene ref={audioSceneRef} key={task.audioUrl} task={task} autoPlay />
							<DialogueShortcutHint belowPlayer /></div>
					)}

					<div>
						<DialogueTaskNavigation
							lessonId={lessonId}
							dialogueId={dialogueId}
							taskId={task.id}
							previousTask={previousTask}
							nextTask={nextTask}
							totalTasks={totalTasks}
						/>
						<p className="mt-2 text-slate-400">
							{task.instruction || t("arrangeWordsFallback")}
						</p>

						<div className={`mt-4 min-h-[4.5rem] max-sm:min-h-14 rounded-2xl border-2 border-b-[6px] sm:mt-6 border-slate-600 bg-slate-900/60 p-4 max-sm:p-3 sm:p-6`}>
							{selectedWords.length === 0 ? (
								<p className="text-sm text-slate-500">{t("chooseWordsPrompt")}</p>
							) : (
								<>
								<div className="flex flex-wrap gap-2">
									{selectedWords.map((tile, index) => (
										<button
											key={tile.id}
											type="button"
											data-answer-tile={tile.id}
											data-tile-id={tile.id}
											disabled={result === "correct"}
											onClick={() => removeWord(tile, index)}
											onPointerDown={(event) => startDrag(event, tile)}
											onPointerMove={moveDrag}
											onPointerUp={endDrag}
											onPointerCancel={endDrag}
											data-arrow-keys
											onKeyDown={(event) => moveWithKeyboard(event, index)}
											className={`touch-none select-none rounded-xl border border-b-4 border-primary/60 bg-primary/15 px-4 py-2 max-sm:px-3 max-sm:py-1 max-sm:text-base sm:text-lg font-medium text-main transition duration-150 hover:bg-primary/25 ${result === "correct" ? "" : "hover:-translate-y-0.5 hover:shadow-lg hover:shadow-black/25 motion-reduce:transform-none"} ${result === "correct" ? "" : "cursor-grab active:cursor-grabbing"} ${drag?.id === tile.id ? "opacity-30" : ""}`}
										>
											{tile.word}
										</button>
									))}
								</div>
								{selectedWords.length > 1 && result !== "correct" && (
									<p className="mt-3 text-xs text-slate-500">{t("arrangeWordsDragHint")}</p>
								)}
								</>
							)}
						</div>

						<div className="mt-4 max-sm:mt-3 flex flex-wrap gap-3 max-sm:gap-2">
							{availableWords.map((tile, index) => (
								<button
									key={tile.id}
									data-tile-id={tile.id}
									type="button"
									disabled={result === "correct"}
									onClick={() => selectWord(tile, index)}
									className="cursor-pointer rounded-xl border border-b-4 border-slate-700 bg-slate-900 px-4 py-2 max-sm:px-3 max-sm:py-1 max-sm:text-base sm:text-lg text-slate-200 transition duration-150 hover:-translate-y-0.5 hover:border-blue-500 hover:text-white hover:shadow-lg hover:shadow-black/25 active:translate-y-0 active:scale-95 motion-reduce:transform-none"
								>
									{tile.word}
								</button>
							))}
						</div>

						{result === "wrong" && (
							<div className="mt-3" role="status">
								<p className="flex items-center gap-2 text-base text-red-400"><CircleX size={15} aria-hidden="true" />{t("wrongTryAgain")}</p>
								{task.explanation && (
									<p className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-200">{task.explanation.replace(/`/g, "")}</p>
								)}
							</div>
						)}

						<div role="status" aria-live="polite">
							{result === "correct" && <div className="mt-5 max-sm:hidden"><p className="font-semibold text-green-600 dark:text-green-400">{t("correct")}</p>{shownTranslation && <p className="mt-1.5 text-lg leading-relaxed text-emerald-900/90 dark:text-emerald-100/90">{shownTranslation}</p>}</div>}
						</div>
						{!hasMedia && <DialogueShortcutHint showReplay={false} />}
						<div className="mt-5 flex items-center justify-between gap-4 max-sm:contents">
							<div className="flex items-center gap-4 max-sm:mt-5">
								{result !== "correct" && (
								<button
									type="button"
									onClick={resetAnswer}
									className="inline-flex cursor-pointer items-center gap-1.5 py-2 text-sm text-slate-400 underline-offset-4 transition hover:text-white hover:underline disabled:cursor-not-allowed disabled:opacity-50 disabled:no-underline"
								>
									<RotateCcw size={14} aria-hidden="true" />{t("tryAgain")}
								</button>
								)}
								{result && <GrammarNote grammar={task.grammar} autoOpen={hadWrong} hideTip={result !== "wrong"} />}
							</div>

							<div className="ml-auto shrink-0 max-sm:sticky max-sm:bottom-0 max-sm:z-20 max-sm:-mx-4 max-sm:mt-3 max-sm:flex max-sm:flex-col max-sm:gap-2 max-sm:border-t max-sm:border-app max-sm:bg-page max-sm:px-4 max-sm:py-2 max-sm:pb-[calc(0.5rem+env(safe-area-inset-bottom))]">
							{result === "correct" ? (
								<>
									<div className="sm:hidden">
										<p className="flex items-center gap-2 text-lg font-bold text-green-600 dark:text-green-400"><CircleCheck size={22} aria-hidden="true" />{t("correct")}</p>
										{shownTranslation && <p className="mt-1 text-base leading-snug text-emerald-900/90 dark:text-emerald-100/90">{shownTranslation}</p>}
									</div>
									<button
										ref={actionRef}
										type="button"
										onClick={() => autoAdvance.continue()}
										disabled={!autoAdvance.canContinue}
										className="max-sm:w-full max-sm:justify-center sj-next-ready rounded-xl bg-blue-600 px-6 py-3 font-semibold hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer transition duration-150 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-black/25 active:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none motion-reduce:transform-none"
									>
										{t("continue")}
									</button>
								</>
							) : (
								<button
									ref={actionRef}
									type="button"
									onClick={checkAnswer}
									disabled={selectedWords.length === 0}
									className="max-sm:w-full max-sm:justify-center rounded-xl bg-blue-600 px-6 py-3 font-semibold hover:bg-blue-500 disabled:cursor-not-allowed disabled:border-app disabled:bg-surface-muted disabled:text-muted cursor-pointer transition duration-150 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-black/25 active:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none motion-reduce:transform-none"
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

export default ArrangeWordsTask;
