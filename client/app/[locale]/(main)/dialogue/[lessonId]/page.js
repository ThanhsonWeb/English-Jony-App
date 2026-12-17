"use client";

import { useState } from "react";
import { Link } from "@/i18n/navigation";
import { useParams } from "next/navigation";
import {
	ArrowLeft,
	BookOpen,
	CheckCircle2,
	ChevronDown,
	Headphones,
	LoaderCircle,
} from "lucide-react";
import { lessonData } from "../_data/lessonData";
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
	const levelPairs = [
		["greetings-and-introductions", "greetings-and-introductions-a2"],
		["coffee-shop", "coffee-shop-a2"],
		["coffee-shop-v6", "coffee-shop-a2-v4"],
		["walk-in-the-park-v6", "walk-in-the-park-a2-v4"],
		["a-small-surprise-v6", "a-small-surprise-a2-v4"],
		["a-little-lie-v6", "a-little-lie-a2-v4"],
		["ten-minutes-a-day-v6", "ten-minutes-a-day-a2-v4"],
		["grateful-v6", "grateful-a2-v4"],
		["asking-for-directions-v6", "asking-for-directions-a2-v4"],
		["restaurant-v6", "restaurant-a2-v4"],
		["greetings-and-introductions-v6", "greetings-and-introductions-a2-v4"],
		["grocery-store-v6", "grocery-store-a2-v4"],
	];
	const levelPair = levelPairs.find((pair) => pair.includes(lessonId) && pair.every((id) => lessonData[id]));
	const [openDialogueId, setOpenDialogueId] = useState(null);
	// Phones show one line of the course description until it is tapped.
	const [showDescription, setShowDescription] = useState(false);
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
	const completedDialogueCount =
		lesson?.dialogues.filter((dialogue) => {
			const completedIds = new Set(progress[lessonId]?.[dialogue.id] || []);
			return dialogue.tasks.length > 0 && dialogue.tasks.every((task) => completedIds.has(task.id));
		}).length || 0;
	const progressPercent = totalDialogueCount
		? Math.round((completedDialogueCount / totalDialogueCount) * 100)
		: 0;

	if (!lesson) {
		return (
			<div className="p-8 text-white">{t("courseNotFound")}</div>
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
				<div role="status" aria-live="polite" className="mx-auto mt-4 flex max-w-6xl items-center gap-2 rounded-xl border border-app bg-surface px-4 py-3 text-sm text-secondary">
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
					<div className="absolute inset-y-0 right-0 hidden w-[58%] md:block">
						<A2MediaImage
							src={lesson.heroImage}
							alt={getLocalizedDialogueValue(lesson, "title", locale)}
							fill
							priority
							className="object-cover object-center"
							sizes="58vw"
						/>

						{/* Fade image into background */}
						<div className="absolute inset-0 bg-gradient-to-r from-hero via-hero/40 to-transparent" />
					</div>

					{/* Mobile background decoration */}
					<div className="absolute inset-0 bg-gradient-to-br from-blue-500/5 to-transparent max-sm:hidden md:hidden" />

					{/* Content */}
					<div className="relative z-10 flex min-h-[290px] max-w-2xl flex-col justify-center p-6 max-sm:min-h-0 max-sm:p-0 sm:p-8">
						<div className="flex flex-wrap items-center gap-3 max-sm:flex-nowrap max-sm:gap-2">
							<Link href="/dialogue" aria-label={t("back")} className="-ml-2 grid h-11 w-9 shrink-0 place-items-center rounded-lg text-secondary sm:hidden">
								<ArrowLeft size={20} aria-hidden="true" />
							</Link>
							<h1 className="text-2xl font-bold text-white max-sm:min-w-0 max-sm:flex-1 max-sm:text-xl sm:text-3xl">
								{getLocalizedDialogueValue(lesson, "title", locale)}
							</h1>

							<span className="rounded-full bg-primary-soft px-3 py-1 text-xs font-semibold text-brand-text max-sm:shrink-0">
								{["a1", "a2"].includes(lesson.level?.toLowerCase()) ? lesson.level.toUpperCase() : t.has(`level.${lesson.level}`) ? t(`level.${lesson.level}`) : lesson.level}
							</span>
						</div>
						{levelPair && (
							<nav aria-label="Chọn cấp độ hội thoại" className="mt-4 inline-flex w-fit items-center rounded-full border border-app bg-surface p-1 text-sm max-sm:mt-1">
								{levelPair.map((id, index) => (
									<Link key={id} href={`/dialogue/${id}`} aria-current={lessonId === id ? "page" : undefined} className={`whitespace-nowrap rounded-full px-4 py-2 font-semibold transition ${lessonId === id ? "bg-primary text-white" : "text-secondary hover:bg-hover hover:text-main"}`}>
										{index === 0 ? "Cơ bản (A1)" : "Mở rộng (A2)"}
									</Link>
								))}
							</nav>
						)}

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
							<span className="order-2 shrink-0 text-sm text-secondary sm:hidden">{t("dialoguesProgressShort", { completed: completedDialogueCount, total: totalDialogueCount })}</span>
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
					<h2 className="text-xl font-semibold max-sm:sr-only">{t("dialoguesHeading")}</h2>

					<div className="mt-4 space-y-3 max-sm:mt-0">
						{lesson.dialogues.map((dialogue, index) => {
							const isOpen = openDialogueId === dialogue.id;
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
								? "bg-success-soft text-success"
								: isInProgress
									? "bg-primary-soft text-brand-text"
									: "bg-hover text-secondary";
							const thumbnail = dialogue.thumbnail;

							return (
								<div
									key={dialogue.id}
									className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/50"
								>
									<button
										type="button"
										onClick={() =>
											setOpenDialogueId(isOpen ? null : dialogue.id)
										}
										aria-expanded={isOpen}
										className="flex w-full items-center gap-3 p-3 text-left transition hover:bg-slate-800/40 sm:gap-4"
									>
										{/* Thumbnail */}
										{thumbnail && (
											<span className="relative h-16 w-24 shrink-0 overflow-hidden rounded-xl border border-slate-700 max-sm:h-[72px] max-sm:w-[88px] sm:h-20 sm:w-32">
												<A2MediaImage
													src={thumbnail}
													alt={getLocalizedDialogueValue(dialogue, "title", locale)}
													fill
													className="object-cover"
													sizes="(max-width: 640px) 96px, 128px"
												/>
											</span>
										)}

										{/* Number */}
										<span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-800 text-sm font-semibold text-slate-300 max-sm:hidden">
											{index + 1}
										</span>

										{/* Information */}
										<span className="min-w-0 flex-1">
											<span className="block truncate font-semibold text-white max-sm:line-clamp-2 max-sm:whitespace-normal max-sm:leading-6">
												<span className="sm:hidden">{index + 1}. </span>
												{getLocalizedDialogueValue(dialogue, "title", locale)}
											</span>
											<span className="mt-1 hidden truncate text-sm text-slate-500 sm:block">
												{getLocalizedDialogueValue(dialogue, "description", locale)}
											</span>
										</span>

										{/* Status */}
										{hasConfirmedProgress && <span
											data-testid="dialogue-progress-status"
											className={`hidden shrink-0 rounded-full px-3 py-1 text-xs font-medium sm:inline-flex ${statusTone}`}
										>
											{t(statusKey)}
											</span>}

										{hasConfirmedProgress && <span data-testid="dialogue-progress-status" className="shrink-0 text-sm font-semibold sm:hidden">
											{isCompleted && <CheckCircle2 size={22} aria-hidden="true" className="text-success" />}
											{isInProgress && <span className="text-brand-text">{completedCount}/{totalTasks}</span>}
											<span className="sr-only">{t(statusKey)}</span>
										</span>}

										<ChevronDown
											size={20}
											className={`shrink-0 text-slate-500 transition-transform ${
												isOpen ? "rotate-180" : ""
											}`}
										/>
									</button>

									{isOpen && (
										<div className="space-y-4 border-t border-slate-800 px-4 py-4 max-sm:space-y-3 max-sm:p-3 sm:px-5">
											{dialogue.dialogue?.length > 0 && (
												<Link
													href={`/dialogue/${lessonId}/${dialogue.id}`}
													className="inline-flex items-center gap-2 rounded-xl border border-violet-500/40 bg-violet-500/10 px-4 py-2.5 text-sm font-semibold text-violet-300 transition hover:bg-violet-500/20 hover:text-white max-sm:flex max-sm:min-h-11 max-sm:justify-center"
												>
													<Headphones size={17} />
													{t("listenDialogue")}
												</Link>
											)}
											{dialogue.tasks.length > 0 ? (
												<div className="grid grid-cols-3 gap-2 max-sm:grid-cols-7 max-sm:gap-1.5 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-10">
													{dialogue.tasks.map((task) => {
															const isCompleted = hasConfirmedProgress && completedTaskIds.has(task.id);
																			const isCurrent = isInProgress && currentTask?.id === task.id;

														return (
															<Link
																key={task.id}
																href={`/dialogue/${lessonId}/${dialogue.id}/${task.id}`}
																className={`flex min-h-10 items-center justify-center rounded-lg border px-2 py-2 text-center text-xs font-semibold transition max-sm:aspect-square max-sm:min-h-0 max-sm:rounded-full max-sm:p-0 sm:text-sm ${
																	isCompleted
																		? "border-green-500/40 bg-green-500/10 text-green-400 hover:bg-green-500/20"
																		: isCurrent
																					? "border-emerald-400 bg-emerald-500/10 text-emerald-300 ring-1 ring-emerald-400/30 hover:bg-emerald-500/20"
																			: "border-slate-700 bg-slate-950/40 text-slate-400 hover:border-slate-600 hover:text-white"
																}`}
															>
																<span className="max-sm:sr-only">{isCompleted ? "✓ " : ""}{t("exerciseNumber", { number: task.id })}</span>
																<span aria-hidden="true" className="sm:hidden">{task.id}</span>
															</Link>
														);
													})}
												</div>
											) : (
												<p className="text-sm text-slate-500">
													{t("contentUpdating")}
												</p>
											)}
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
