"use client";

import { ArrowLeft, ChevronsLeft, ChevronsRight, Mic, MessagesSquare, X } from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { DialogueProgressLink, useDialogueProgress } from "./DialogueProgressSave";
import { preloadTaskImages } from "@/app/_lib/dialogue/preloadImages";

export default function DialogueExerciseHeader({
	lessonId,
	lessonTitle,
	dialogueTitle,
	compact = false,
	speakingHref,
}) {
	const router = useRouter();
	const t = useTranslations("DialogueFeature");
	const continueButtonRef = useRef(null);
	const [isExitOpen, setIsExitOpen] = useState(false);
	const progress = useDialogueProgress();

	useEffect(() => {
		if (!isExitOpen) return;

		continueButtonRef.current?.focus();
		function handleKeyDown(event) {
			if (event.key === "Escape") setIsExitOpen(false);
		}

		window.addEventListener("keydown", handleKeyDown);
		return () => window.removeEventListener("keydown", handleKeyDown);
	}, [isExitOpen]);

	return (
		<>
			<header className={`w-full px-4 pb-4 max-sm:pb-3 sm:px-8 ${compact ? "pt-4" : "pt-6"} max-sm:pt-2`}>
				<div className="mx-auto max-w-7xl">
				<div className="flex min-w-0 items-center gap-3">
				<button
					type="button"
					onClick={() => setIsExitOpen(true)}
					className="-ml-2 inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-lg px-2 text-sm font-semibold text-secondary transition hover:bg-surface-muted hover:text-main"
				>
					<ArrowLeft size={18} />
					{t("exit")}
				</button>
				<div className="flex min-w-0 items-center gap-2 text-sm sm:text-base">
					<MessagesSquare size={20} className="shrink-0 text-muted" />
					<span className="hidden truncate text-muted sm:inline">{lessonTitle}</span>
					<span className="hidden text-muted sm:inline">/</span>
					<span className="truncate font-bold text-main">{dialogueTitle}</span>
				</div>
				{speakingHref && (
					<DialogueProgressLink href={speakingHref} requireSave={false} aria-label={t("speaking.open")} title={t("speaking.open")} className="ml-auto inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-2 rounded-full border-2 border-b-4 border-primary/40 bg-primary-soft px-3.5 text-sm font-semibold text-brand-text transition duration-150 hover:-translate-y-0.5 hover:bg-hover active:translate-y-0 active:scale-95 motion-reduce:transform-none">
						<Mic size={17} aria-hidden="true" /><span className="max-sm:hidden">{t("speaking.open")}</span>
					</DialogueProgressLink>
				)}
				</div>
				</div>
			</header>

			{isExitOpen && (
				<div
					className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
					role="presentation"
					onMouseDown={(event) => {
						if (event.target === event.currentTarget) setIsExitOpen(false);
					}}
				>
					<section
						role="dialog"
						aria-modal="true"
						aria-labelledby="exit-dialogue-title"
						aria-describedby="exit-dialogue-description"
						className="max-h-[95dvh] w-full max-w-xl overflow-y-auto text-main"
					>
						<Image src="/practice-leave-boy-cat-2.png" alt="" width={1507} height={1044} className="relative z-10 mx-auto -mb-8 h-[clamp(7rem,23dvh,12rem)] w-auto object-contain sm:-mb-10" />
						<div className="relative rounded-3xl border border-app bg-surface px-6 pb-7 pt-12 shadow-xl sm:px-10 sm:pb-9 sm:pt-14">
						<button type="button" onClick={() => setIsExitOpen(false)} aria-label={t("keepLearning")} className="absolute right-4 top-4 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-surface-muted text-secondary hover:text-main focus-visible:outline-2 focus-visible:outline-brand-text"><X size={22} /></button>
						<h2 id="exit-dialogue-title" className="sr-only">
							{t("leaveLesson")}
						</h2>
						<p
							id="exit-dialogue-description"
							className="whitespace-pre-line text-center text-base leading-relaxed text-main"
						>
							{t(progress && !progress.canLeave ? "progressStorageUnavailable" : progress?.pendingCount ? "leaveUnsavedProgress" : "leaveConfirmation")}
						</p>

						<div className="mx-auto mt-6 flex w-full max-w-xs flex-col gap-3">
							<button
								ref={continueButtonRef}
								type="button"
								onClick={() => setIsExitOpen(false)}
								className="min-h-12 cursor-pointer rounded-full bg-primary px-5 py-3 font-bold text-white hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-text"
							>
								{t("keepLearning")}
							</button>
							<button
								type="button"
								onClick={() => router.push(`/dialogue/${lessonId}`)}
								disabled={progress && !progress.canLeave}
								className="min-h-12 cursor-pointer rounded-full border border-b-4 border-app bg-surface px-5 py-3 font-bold text-main hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-text disabled:cursor-not-allowed disabled:opacity-50"
							>
								{t("exit")}
							</button>
						</div>
						</div>
					</section>
				</div>
			)}
		</>
	);
}

export function DialogueTaskNavigation({
	lessonId,
	dialogueId,
	taskId,
	previousTask,
	nextTask,
	totalTasks,
	compact = false,
}) {
	const t = useTranslations("DialogueFeature");
	const taskHref = (id) => `/dialogue/${lessonId}/${dialogueId}/${id}`;
	const navRef = useRef(null);
	const hasPrevious = Boolean(previousTask);
	const hasNext = Boolean(nextTask);

	// Left / Right arrow keys move between exercises, unless the learner is typing or moving a word tile.
	useEffect(() => {
		function handleKeyDown(event) {
			if (event.repeat || event.defaultPrevented) return;
			if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
			if (event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
			const target = event.target;
			if (target instanceof Element && target.closest("input, textarea, select, [contenteditable]:not([contenteditable=\"false\"]), [data-arrow-keys]")) return;
			if (document.querySelector("[aria-modal=\"true\"]")) return;
			const wanted = event.key === "ArrowLeft" ? "prev" : "next";
			if ((wanted === "prev" && !hasPrevious) || (wanted === "next" && !hasNext)) return;
			const link = navRef.current?.querySelector(`a[data-task-nav="${wanted}"]`);
			if (!link) return;
			event.preventDefault();
			link.click();
		}
		window.addEventListener("keydown", handleKeyDown);
		return () => window.removeEventListener("keydown", handleKeyDown);
	}, [hasPrevious, hasNext]);

	useEffect(() => {
		if (!nextTask) return;
		const timer = window.setTimeout(() => {
			void preloadTaskImages(nextTask);
		}, 1000);
		return () => window.clearTimeout(timer);
	}, [nextTask]);

	return (
		<nav
			ref={navRef}
			className={compact ? "grid w-full grid-cols-[2rem_1fr_2rem] items-center gap-1" : "mb-4 grid w-full grid-cols-[2.5rem_1fr_2.5rem] items-center gap-3 max-sm:mb-1 max-sm:grid-cols-[2rem_1fr_2rem]"}
			aria-label={t("exerciseNavigation")}
		>
			{previousTask ? (
				<DialogueProgressLink requireSave={false}
					href={taskHref(previousTask.id)}
					aria-label={t("previousExercise")}
					data-task-nav="prev"
					className={`${compact ? "h-8 w-8" : "h-10 w-10 max-sm:h-8 max-sm:w-8"} flex items-center justify-center rounded-xl border border-b-4 border-app bg-surface text-secondary group transition duration-150 hover:-translate-y-0.5 hover:border-primary hover:bg-hover hover:text-primary hover:shadow-md hover:shadow-black/20 active:translate-y-0 active:scale-90 motion-reduce:transform-none`}
				>
					<ChevronsLeft size={18} className="group-hover:-translate-x-0.5 transition-transform duration-150 motion-reduce:transform-none" />
				</DialogueProgressLink>
			) : (
				<span className={`${compact ? "h-8 w-8" : "h-10 w-10 max-sm:h-8 max-sm:w-8"} flex items-center justify-center rounded-xl border border-b-4 border-app bg-surface text-secondary opacity-30`} aria-hidden="true"><ChevronsLeft size={18} /></span>
			)}

			<span className={`${compact ? "text-xs sm:text-sm" : "text-base"} whitespace-nowrap text-center font-semibold text-main`}>
				{t("exercisePosition", { current: taskId, total: totalTasks })}
			</span>

			{nextTask ? (
				<DialogueProgressLink requireSave={false}
					href={taskHref(nextTask.id)}
					onPointerEnter={() => void preloadTaskImages(nextTask)}
					onFocus={() => void preloadTaskImages(nextTask)}
					aria-label={t("nextExercise")}
					data-task-nav="next"
					className={`${compact ? "h-8 w-8" : "h-10 w-10 max-sm:h-8 max-sm:w-8"} flex items-center justify-center rounded-xl border border-b-4 border-app bg-surface text-secondary group transition duration-150 hover:-translate-y-0.5 hover:border-primary hover:bg-hover hover:text-primary hover:shadow-md hover:shadow-black/20 active:translate-y-0 active:scale-90 motion-reduce:transform-none`}
				>
					<ChevronsRight size={18} className="group-hover:translate-x-0.5 transition-transform duration-150 motion-reduce:transform-none" />
				</DialogueProgressLink>
			) : (
				<span className={`${compact ? "h-8 w-8" : "h-10 w-10 max-sm:h-8 max-sm:w-8"} flex items-center justify-center rounded-xl border border-b-4 border-app bg-surface text-secondary opacity-30`} aria-hidden="true"><ChevronsRight size={18} /></span>
			)}
		</nav>
	);
}
