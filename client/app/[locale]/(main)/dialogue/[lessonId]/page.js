"use client";

import { useEffect, useState } from "react";
import { Link } from "@/i18n/navigation";
import { useParams } from "next/navigation";
import {
	ArrowLeft,
	BookOpen,
	CheckCircle2,
	ChevronDown,
	Headphones,
	ListChecks,
	LoaderCircle,
	Play,
} from "lucide-react";
import { lessonData } from "../_data/lessonData";
import { levelPairs } from "../_data/levelPairs";
import { getLocalizedDialogueValue } from "@/app/_lib/dialogue/localization";
import { useLocale, useTranslations } from "next-intl";
import { useAuth } from "@/app/_contexts/AuthContext";
import { useLessonProgressResource } from "@/app/_lib/useStudyResources";

import A2MediaImage from "@/app/_components/A2MediaImage";

export default function DialogueLessonPage() {
	const locale = useLocale();
	const t = useTranslations("DialogueFeature");
	const { lessonId } = useParams();
	const lesson = lessonData[lessonId];
	const levelPair = levelPairs.find((pair) => pair.includes(lessonId) && pair.every((id) => lessonData[id]));
	// Phones show one line of the course description until it is tapped.
	const [showDescription, setShowDescription] = useState(false);
	const levelKey = levelPair ? levelPair.join("|") : null;
	const levelIndex = levelPair ? levelPair.indexOf(lessonId) : -1;
	// Each level is its own page, so the previous level is kept in sessionStorage
	// to let the A1/A2 switch slide from where the learner was.
	const [indicatorIndex, setIndicatorIndex] = useState(() => {
		if (typeof window === "undefined" || levelIndex < 0) return levelIndex;
		try {
			const previous = JSON.parse(sessionStorage.getItem("sj-dialogue-level") || "null");
			return previous?.key === levelKey ? previous.index : levelIndex;
		} catch {
			return levelIndex;
		}
	});
	useEffect(() => {
		if (levelIndex < 0) return undefined;
		try {
			sessionStorage.setItem("sj-dialogue-level", JSON.stringify({ key: levelKey, index: levelIndex }));
		} catch {}
		let frame = requestAnimationFrame(() => {
			frame = requestAnimationFrame(() => setIndicatorIndex(levelIndex));
		});
		return () => cancelAnimationFrame(frame);
	}, [levelIndex, levelKey]);
	const [openDialogueIds, setOpenDialogueIds] = useState([]);
	const { user, loading: authLoading } = useAuth();
	const userId = user?._id || user?.id;
	const {
		data: progressSnapshot,
		loading: progressLoading,
		error: progressError,
		refresh: refreshProgress,
	} = useLessonProgressResource(userId, lessonId, !authLoading);
	const progressEntries = progressSnapshot || [];
	const isProgressLoading = authLoading || Boolean(userId && progressLoading);
	const hasConfirmedProgress = Boolean(userId) && !isProgressLoading && progressSnapshot !== undefined;
	const progressUnavailable = Boolean(userId && progressError && progressSnapshot === undefined);
	const progressRefreshFailed = Boolean(userId && progressError && progressSnapshot !== undefined);
	const progress = { [lessonId]: Object.fromEntries(progressEntries.map(item => [item.dialogueId, item.completedTaskIds || []])) };

	const totalDialogueCount = lesson?.dialogues.length || 0;
	// The picture button needs a wide screen; phones get a button next to the level switch instead.
	const canListenAll = (lesson?.dialogues.filter((item) => item.dialogue?.length > 0).length || 0) > 1;
	const completedDialogueCount =
		lesson?.dialogues.filter((dialogue) => {
			const completedIds = new Set(progress[lessonId]?.[dialogue.id] || []);
			return dialogue.tasks.length > 0 && dialogue.tasks.every((task) => completedIds.has(task.id));
		}).length || 0;
	// The course bar counts finished exercises, so it moves as soon as a learner starts.
	const totalTaskCount = lesson?.dialogues.reduce((total, dialogue) => total + dialogue.tasks.length, 0) || 0;
	const completedTaskCount = lesson?.dialogues.reduce((total, dialogue) => {
		const completedIds = new Set(progress[lessonId]?.[dialogue.id] || []);
		return total + dialogue.tasks.filter((task) => completedIds.has(task.id)).length;
	}, 0) || 0;
	const progressPercent = totalTaskCount
		? Math.round((completedTaskCount / totalTaskCount) * 100)
		: 0;

	if (!lesson) {
		return (
			<div className="mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-16 text-center">
				<p role="alert" className="text-lg font-semibold text-main">{t("courseNotFound")}</p>
				<Link href="/dialogue" className="inline-flex items-center gap-2 rounded-lg border border-app bg-surface px-4 py-2 font-medium text-main transition hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current">
					<ArrowLeft size={18} aria-hidden="true" />
					{t("back")}
				</Link>
			</div>
		);
	}

	return (
		<div className="min-h-screen px-4 pb-20 pt-2 text-white sm:px-8">
			<div className="mx-auto mt-4 max-w-6xl max-sm:hidden">
				<Link
					href="/dialogue"
					className="inline-flex items-center gap-2 rounded-lg px-2 py-1 text-base font-medium text-secondary transition hover:text-main focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current"
				>
					<ArrowLeft size={20} aria-hidden="true" />
					{t("back")} 
				</Link>
			</div>
			{isProgressLoading && (
				<div role="status" aria-live="polite" className="sr-only">
					<LoaderCircle size={17} aria-hidden="true" className="shrink-0 animate-spin text-brand-text" />
					{t("progressLoading")}
				</div>
			)}
			{(progressUnavailable || progressRefreshFailed) && (
				<div role="alert" className="mx-auto mt-4 flex max-w-6xl flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/25 bg-amber-500/5 px-4 py-3 text-sm text-main">
					<p>{t(progressRefreshFailed ? "progressRefreshFailed" : "progressUnavailable")}</p>
					<button type="button" onClick={() => { void refreshProgress(true).catch(() => {}); }} className="min-h-11 rounded-lg border border-app bg-surface px-4 py-2 font-semibold text-main transition hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
						{t("retryProgressLoad")}
					</button>
				</div>
			)}
				{/* Hero */}
				<div className="relative mx-auto mt-4 min-h-[290px] max-w-6xl overflow-hidden rounded-sm border border-app bg-hero max-sm:mt-1 max-sm:min-h-0 max-sm:border-0 max-sm:bg-transparent">
					{/* Hero image */}
					<div className="absolute inset-y-0 right-0 hidden w-1/2 md:block" style={{ maskImage: "linear-gradient(90deg, transparent, black 16%)", WebkitMaskImage: "linear-gradient(90deg, transparent, black 16%)" }}>
						<A2MediaImage
							src={lesson.heroImage}
							alt={getLocalizedDialogueValue(lesson, "title", locale)}
							fill
							priority
							className="object-cover object-[50%_10%]"
							sizes="50vw"
						/>
						{canListenAll && (
							<Link
								href={`/dialogue/${lessonId}/listen-all`}
								aria-label={t("listenAllButton")}
								className="group absolute inset-0 z-10 flex items-center justify-center bg-gradient-to-t from-black/45 via-transparent to-black/10 transition-colors hover:bg-black/20 focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white"
							>
								<span className="grid h-[84px] w-[84px] place-items-center rounded-full bg-white/95 text-slate-900 shadow-2xl shadow-black/40 transition duration-200 group-hover:scale-110 group-active:scale-95 motion-reduce:transition-none">
									<Play size={36} fill="currentColor" aria-hidden="true" className="ml-1.5" />
								</span>
								<span className="absolute bottom-4 right-6 inline-flex items-center gap-2 rounded-lg bg-black/75 px-3 py-1.5 text-sm font-semibold text-white">
									<Headphones size={16} aria-hidden="true" />
									{t("listenAllButton")}
								</span>
							</Link>
						)}

						{/* The edge fades with a mask, so the picture keeps its own colours (no cream layer on top) */}
						
					</div>

					{/* Mobile background decoration */}
					<div className="absolute inset-0 bg-gradient-to-br from-blue-500/5 to-transparent max-sm:hidden md:hidden" />

					{/* Content */}
					<div className="relative z-10 flex min-h-[290px] max-w-xl flex-col justify-center p-6 max-sm:min-h-0 max-sm:p-0 sm:p-8">
						<div className="flex flex-wrap items-center gap-3 max-sm:flex-nowrap max-sm:gap-2">
							<Link href="/dialogue" aria-label={t("back")} className="-ml-2 grid h-11 w-9 shrink-0 place-items-center rounded-lg text-secondary sm:hidden">
								<ArrowLeft size={20} aria-hidden="true" />
							</Link>
							<h1 className="text-2xl font-bold text-white max-sm:min-w-0 max-sm:flex-1 max-sm:text-xl sm:text-3xl">
								{getLocalizedDialogueValue(lesson, "title", locale)}
							</h1>

							<span className={`rounded-full border px-3 py-0.5 text-sm font-bold tracking-wide max-sm:shrink-0 ${lesson.level?.toLowerCase() === "a2" ? "border-violet-500/60 bg-violet-500/10 text-violet-700 dark:text-violet-300" : "border-emerald-500/60 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"}`}>
								{["a1", "a2"].includes(lesson.level?.toLowerCase()) ? lesson.level.toUpperCase() : t.has(`level.${lesson.level}`) ? t(`level.${lesson.level}`) : lesson.level}
							</span>
						</div>

						<p className="mt-3 max-w-xl leading-relaxed text-slate-400 max-sm:hidden">
							{getLocalizedDialogueValue(lesson, "description", locale)}
						</p>
						<button type="button" aria-expanded={showDescription} onClick={() => setShowDescription(open => !open)} className="mt-1 min-h-8 w-full text-left text-base leading-6 text-slate-400 sm:hidden">
							<span className={showDescription ? "block" : "line-clamp-1"}>{getLocalizedDialogueValue(lesson, "description", locale)}</span>
						</button>

						<div className="mt-6 flex flex-wrap gap-x-6 gap-y-3 text-sm text-slate-400 max-sm:hidden">
							<span className="flex items-center gap-2">
								<BookOpen size={16} />
								{t("dialoguesCount", { count: lesson.dialogues.length })}
							</span>

							{hasConfirmedProgress && <span className="flex items-center gap-2">
								<CheckCircle2 size={16} />
								{t("dialoguesCompleted", { completed: completedDialogueCount, total: totalDialogueCount })}
							</span>}
						</div>

						{/* Progress */}
						{hasConfirmedProgress && <div className="mt-6 max-w-xl max-sm:mt-2 max-sm:flex max-sm:items-center max-sm:gap-3">
							<span className="order-2 shrink-0 text-sm text-secondary sm:hidden">{progressPercent}%</span>
							<div className="mb-2 flex items-center justify-between text-xs max-sm:hidden">
								<span className="text-slate-500">{t("courseProgress")}</span>
								<span className="font-semibold text-emerald-400">
									{progressPercent}%
								</span>
							</div>

							<div className="h-2 overflow-hidden rounded-full bg-slate-800 max-sm:flex-1">
								<div
									className="h-full rounded-full bg-emerald-500 transition-all duration-500"
									style={{ width: `${progressPercent}%` }}
								/>
							</div>
						</div>}
						{!authLoading && !userId && (
							<p role="note" className="mt-3 max-w-xl text-sm font-medium leading-relaxed text-main">
								{t("guestProgressNotSaved")}
							</p>
						)}
					</div>
				</div>
			<div className="mx-auto max-w-5xl">
				{/* Dialogues */}
				<section className="mt-10 max-sm:mt-4">
					<div className="flex flex-wrap items-center justify-between gap-3 max-sm:mb-3">
						<h2 className="text-xl font-semibold max-sm:sr-only">{t("dialoguesHeading")}</h2>
						<div className="flex flex-wrap items-center gap-3 max-sm:w-full max-sm:justify-between">
						{canListenAll && (
							<Link
								href={`/dialogue/${lessonId}/listen-all`}
								className="inline-flex min-h-11 items-center gap-2 md:hidden rounded-full border border-primary/50 bg-primary-soft px-4 text-sm font-semibold text-brand-text transition hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
							>
								<Headphones size={18} aria-hidden="true" />
								{t("listenAllButton")}
							</Link>
						)}
						{levelPair && (
							<nav aria-label={t("levelNavLabel")} className="relative inline-grid shrink-0 grid-cols-2 items-center rounded-full border border-app bg-surface p-1 text-sm">
								<span aria-hidden="true" suppressHydrationWarning className={`absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-full transition-all duration-300 ease-out motion-reduce:transition-none ${indicatorIndex === 1 ? "translate-x-full bg-violet-500/15 ring-1 ring-inset ring-violet-500/40" : "translate-x-0 bg-primary/15 ring-1 ring-inset ring-primary/40"}`} />
								{levelPair.map((id, index) => (
									<Link key={id} suppressHydrationWarning href={`/dialogue/${id}`} aria-current={lessonId === id ? "page" : undefined} className={`relative z-10 whitespace-nowrap rounded-full px-4 py-2 text-center font-semibold transition-colors duration-300 ${indicatorIndex === index ? (index === 1 ? "text-violet-700 dark:text-violet-300" : "text-primary") : "text-secondary hover:text-main"}`}>
										{index === 0 ? t("levelBasic") : t("levelExtended")}
									</Link>
								))}
							</nav>
						)}
						</div>
					</div>

					<div className="mt-4 space-y-3 max-sm:mt-0">
						{lesson.dialogues.map((dialogue, index) => {
							const completedTaskIds = new Set(
								progress[lessonId]?.[dialogue.id] || [],
							);
							const completedCount = dialogue.tasks.filter((task) =>
								completedTaskIds.has(task.id),
							).length;
							const currentTask = hasConfirmedProgress && dialogue.tasks.find(
								(task) => !completedTaskIds.has(task.id),
							);
							const totalTasks = dialogue.tasks.length;

							const isCompleted = hasConfirmedProgress &&
								totalTasks > 0 && completedCount === totalTasks;

							const isInProgress = hasConfirmedProgress && completedCount > 0 && !isCompleted;
							const statusKey = isCompleted ? "completed" : isInProgress ? "continue" : "notStarted";
							const statusTone = isCompleted
								? "text-success"
								: isInProgress
									? "text-brand-text"
									: "text-secondary";
							const thumbnail = dialogue.thumbnail;
							const isOpen = openDialogueIds.includes(dialogue.id);
							const hasListen = dialogue.dialogue?.length > 0;
							const listenHref = `/dialogue/${lessonId}/${dialogue.id}`;
							const taskHref = (task) => `/dialogue/${lessonId}/${dialogue.id}/${task.id}`;
							let ctaHref = hasListen ? listenHref : dialogue.tasks[0] ? taskHref(dialogue.tasks[0]) : null;
							let ctaLabel = t(hasListen ? "startListenFirst" : "startLearning");
							if (isCompleted) {
								ctaLabel = t("reviewAgain");
							} else if (isInProgress && currentTask) {
								ctaHref = taskHref(currentTask);
								ctaLabel = t("continueTask", { number: currentTask.id });
							}

							return (
								<div
									key={dialogue.id}
									className="group relative rounded-2xl border border-b-4 border-slate-800 bg-slate-900/50 transition duration-200 hover:border-slate-600 hover:bg-slate-800/40 hover:shadow-lg hover:shadow-black/20 motion-safe:hover:-translate-y-0.5"
								>
									<div className="flex items-center gap-1 pr-3 sm:gap-2">
								<Link
									href={ctaHref || "#"}
									aria-label={`${getLocalizedDialogueValue(dialogue, "title", locale)} — ${ctaLabel}`}
									aria-disabled={!ctaHref || undefined}
									className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl p-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:gap-4"
								>
									{/* Thumbnail */}
									{thumbnail && (
										<span className="relative h-[68px] w-[84px] shrink-0 overflow-hidden rounded-xl border border-slate-700 sm:h-[88px] sm:w-36">
											<A2MediaImage
												src={thumbnail}
												alt={getLocalizedDialogueValue(dialogue, "title", locale)}
												fill
												className="object-cover"
												sizes="(max-width: 640px) 84px, 144px"
											/>
										</span>
									)}

									{/* Number */}
									<span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-800 text-sm font-semibold text-slate-300 max-sm:hidden">
										{index + 1}
									</span>

									{/* Information */}
									<span className="min-w-0 flex-1">
										<span className="block truncate text-base font-semibold text-white sm:text-lg max-sm:line-clamp-2 max-sm:whitespace-normal max-sm:leading-6">
											<span className="sm:hidden">{index + 1}. </span>
											{getLocalizedDialogueValue(dialogue, "title", locale)}
										</span>
										<span className="mt-1 hidden truncate text-sm text-slate-500 sm:block">
											{getLocalizedDialogueValue(dialogue, "description", locale)}
										</span>
									</span>

									{/* Status */}

									{hasConfirmedProgress && <span data-testid="dialogue-progress-status" className="shrink-0 text-sm font-semibold sm:hidden">
										{isCompleted && <CheckCircle2 size={22} aria-hidden="true" className="text-success" />}
										<span className="sr-only">{t(statusKey)}</span>
									</span>}

									</Link>
										{dialogue.tasks.length > 0 && (
											<button type="button" aria-expanded={isOpen} aria-label={`${t("taskList")}: ${getLocalizedDialogueValue(dialogue, "title", locale)}`} onClick={() => setOpenDialogueIds((ids) => (ids.includes(dialogue.id) ? ids.filter((id) => id !== dialogue.id) : [...ids, dialogue.id]))} className={`inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-2 rounded-xl border border-b-4 px-3 text-sm font-semibold transition min-w-10 justify-center gap-1.5 max-sm:px-0 ${isOpen ? "border-slate-500 bg-slate-800 text-white" : "border-slate-700 text-secondary"} hover:border-slate-500 hover:bg-slate-800 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary`}>
												<ListChecks size={17} aria-hidden="true" className="sm:hidden" />
												<span aria-hidden="true" className={`text-sm font-semibold sm:hidden ${isInProgress ? "text-brand-text" : ""}`}>{isInProgress ? `${completedCount}/${totalTasks}` : totalTasks}</span>
												<span className="sr-only">{t("taskList")}</span>
												<span className={`text-sm font-medium max-sm:hidden ${statusTone}`}>{hasConfirmedProgress && completedCount > 0 ? t("tasksProgress", { completed: completedCount, total: totalTasks }) : t("taskCountOnly", { total: totalTasks })}</span>
												<ChevronDown size={16} aria-hidden="true" className={`transition-transform max-sm:hidden ${isOpen ? "rotate-180" : ""}`} />
											</button>
										)}
									</div>
									{isOpen && dialogue.tasks.length > 0 && (
										<div className="flex flex-wrap items-center gap-2 border-t border-slate-800 px-4 py-3 max-sm:grid max-sm:grid-cols-6 max-sm:gap-1.5 max-sm:px-3">
											{hasListen && (
												<Link href={listenHref} className={`flex h-10 items-center justify-center gap-1.5 rounded-lg border border-b-4 ${lesson.level?.toLowerCase() === "a2" ? "border-violet-500/40 bg-violet-500/10 text-violet-700 hover:border-violet-500 dark:text-violet-300" : "border-primary/40 bg-primary-soft text-brand-text hover:border-primary"} px-3 text-sm font-semibold transition max-sm:col-span-full max-sm:h-10 max-sm:px-2.5`}>
												<Headphones size={16} aria-hidden="true" />
												{t("listenShort")}
											</Link>
											)}
											{dialogue.tasks.map((task) => {
												const isTaskCompleted = hasConfirmedProgress && completedTaskIds.has(task.id);
												const isCurrent = isInProgress && currentTask?.id === task.id;
												const label = t("exerciseNumber", { number: task.id });
												return (
													<Link key={task.id} href={taskHref(task)} aria-label={isTaskCompleted ? `✓ ${label}` : label} title={label} className={`flex h-10 w-10 items-center justify-center rounded-lg border border-b-4 text-sm font-semibold transition max-sm:h-10 max-sm:w-full ${isTaskCompleted ? "border-green-500/40 bg-green-500/10 text-green-400 hover:bg-green-500/20" : isCurrent ? "border-emerald-400 bg-emerald-500/10 text-emerald-300 ring-1 ring-emerald-400/30 hover:bg-emerald-500/20" : "border-slate-700 bg-slate-950/40 text-slate-400 hover:border-slate-600 hover:text-white"}`}>
														{isTaskCompleted ? "✓" : task.id}
													</Link>
												);
											})}
										</div>
									)}
								</div>
							);
						})}
					</div>
				</section>
			</div>
		</div>
	);
}
