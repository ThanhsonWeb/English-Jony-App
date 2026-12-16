import { DialogueProgressLink as Link } from "./DialogueProgressSave";
import { useRef } from "react";
import DialogueShortcutHint from "./DialogueShortcutHint";
import { DialogueTaskNavigation } from "./DialogueExerciseHeader";
import useDialogueShortcuts from "../_hooks/useDialogueShortcuts";
import { useTranslations } from "next-intl";

function DialogueReviewTask({
	task,
	lessonId,
	dialogueId,
	previousTask,
	nextTask,
	completionHref,
	totalTasks,
	onComplete,
}) {
	const t = useTranslations("DialogueFeature");
	const actionRef = useRef(null);

	useDialogueShortcuts({
		onEnter: () => actionRef.current?.click(),
	});

	return (
		<div className="min-h-screen px-4 py-8 text-white sm:px-8">
			<div className="mx-auto max-w-3xl">
				<h1 className="sr-only">{task.title}</h1>

				<DialogueTaskNavigation
					lessonId={lessonId}
					dialogueId={dialogueId}
					taskId={task.id}
					previousTask={previousTask}
					nextTask={nextTask}
					totalTasks={totalTasks}
				/>
				<p className="mt-2 text-slate-400">
					{task.instruction || t("reviewBeforeContinue")}
				</p>

				<div className="mt-8 space-y-4">
					{task.items ? task.items.map((item, index) => (
						<div key={index} className="rounded-xl border border-slate-800 bg-slate-900/50 p-4">
							<p className="font-semibold text-green-400">{item.phrase}</p>
							<p className="mt-1 text-slate-200">{item.meaning}</p>
							<p className="mt-2 text-slate-400">{item.example}</p>
						</div>
					)) : (task.dialogue || []).map((line, index) => (
						<div
							key={index}
							className="rounded-xl border border-slate-800 bg-slate-900/50 p-4"
						>
							<p
								className={
									line.speaker === "Maria"
										? "font-semibold text-blue-400"
										: "font-semibold text-green-400"
								}
							>
								{line.speaker}
							</p>

							<p className="mt-1 text-slate-200">{line.text}</p>
						</div>
					))}
				</div>

				<DialogueShortcutHint showReplay={false} />
				<div className="mt-4 flex justify-end">
					<Link
						ref={actionRef}
						href={
							nextTask
								? `/dialogue/${lessonId}/${dialogueId}/${nextTask.id}`
									: completionHref || `/dialogue/${lessonId}`
						}
						onClick={() => onComplete?.({ acknowledged: true })}
						className="rounded-xl bg-blue-600 px-6 py-3 font-semibold hover:bg-blue-500 cursor-pointer transition duration-150 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-black/25 active:translate-y-0 disabled:hover:translate-y-0 disabled:hover:shadow-none motion-reduce:transform-none"
					>
						{nextTask ? t("continueArrow") : t("completeDialogue")}
					</Link>
				</div>
			</div>
		</div>
	);
}

export default DialogueReviewTask;
