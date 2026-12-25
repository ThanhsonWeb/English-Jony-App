"use client";

import { ArrowLeft, BellOff, BellRing, LogIn, RotateCcw, X } from "lucide-react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { useEffect, useRef, useState } from "react";
import { playCelebrationSfx, QUIZ_SFX_MUTED_KEY } from "@/app/_lib/quizSfx.mjs";

// Sound-effects toggle shown in the header of Quiz and Writing.
export function SfxToggleButton({ muted, onToggle }) {
	const t = useTranslations("WordlistReview.quiz");
	const label = t(muted ? "unmuteSfx" : "muteSfx");
	return <button type="button" onClick={onToggle} aria-label={label} title={label} aria-pressed={!muted} className={`cursor-pointer flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-b-4 border-app bg-surface transition hover:border-primary/50 hover:bg-primary-soft hover:text-brand-text focus-visible:outline-2 focus-visible:outline-brand-text ${muted ? "text-secondary" : "text-brand-text"}`}>{muted ? <BellOff size={20} /> : <BellRing size={20} />}</button>;
}

export function ReviewShell({
	title,
	description,
	icon,
	practiceMode,
	current,
	total,
	remaining,
	headerAction,
	progressLabelKey = "progress",
	progressText,
	started = false,
	savePending = 0,
	saveFailed = 0,
	completed = current,
	onBack,
	children,
}) {
	const t = useTranslations("WordlistReview.common");
	const progress = total > 0 ? (completed / total) * 100 : 0;
	const [confirming, setConfirming] = useState(false);
	const dialogRef = useRef(null);
	useEffect(() => {
		if (!started) return;
		function onBeforeUnload(event) { event.preventDefault(); event.returnValue = ""; }
		window.addEventListener("beforeunload", onBeforeUnload);
		return () => window.removeEventListener("beforeunload", onBeforeUnload);
	}, [started]);
	useEffect(() => {
		if (!confirming) return;
		const dialog = dialogRef.current;
		dialog?.showModal();
		window.dispatchEvent(new CustomEvent("studyjony-review-confirm", { detail: true }));
		return () => { if (dialog?.open) dialog.close(); window.dispatchEvent(new CustomEvent("studyjony-review-confirm", { detail: false })); };
	}, [confirming]);

	return (
		<main className="min-h-[calc(100vh-80px)] bg-page px-4 py-6 text-main max-sm:py-3 sm:px-6 sm:py-9">
			<div className="mx-auto w-full max-w-4xl">
				<header className="mb-7 max-sm:mb-3">
					<div className="flex items-center gap-3 sm:gap-4">
						<button
							type="button"
							onClick={() => started ? setConfirming(true) : onBack()}
							aria-label={t("back")}
							className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-b-4 border-app bg-surface text-secondary transition hover:border-primary/50 hover:bg-primary-soft hover:text-brand-text"
						>
							<ArrowLeft size={21} />
						</button>

						<div className="flex min-w-0 flex-1 items-center gap-3">
							<div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-primary/25 bg-primary-soft text-brand-text">
								{icon}
							</div>
							<div className="min-w-0">
								<h1 className="truncate text-xl font-bold tracking-tight sm:text-2xl">
									{title}
								</h1>
								<p className="mt-0.5 hidden truncate text-sm text-secondary sm:block">
									{description}
								</p>
							</div>
						</div>

						<div className="flex shrink-0 items-center gap-2">
							{practiceMode && (
								<span className="rounded-full border border-primary/25 bg-primary-soft px-2.5 py-1 text-[0.6875rem] font-semibold text-brand-text sm:text-xs">
									{t("practice")}
								</span>
							)}
							{headerAction}
						</div>
					</div>

					<p className="sr-only">{description}</p>

					<div className="mt-4 flex items-center gap-3">
						<div className="h-3.5 flex-1 overflow-hidden rounded-full bg-surface-muted">
							<div
								className="h-full rounded-full bg-primary transition-all duration-500"
								style={{ width: `${progress}%` }}
							/>
						</div>
						<p className="shrink-0 text-sm font-semibold tabular-nums text-secondary sm:text-base" aria-label={t("remaining", { count: remaining ?? Math.max(0, total - current + 1) })}>
							{progressText ?? t(progressLabelKey, { current: Math.min(current, total), total })}
						</p>
					</div>
				</header>

				{children}
				<dialog ref={dialogRef} aria-labelledby="review-leave-title" aria-describedby="review-leave-description" onCancel={event => { event.preventDefault(); setConfirming(false); }} className="m-auto max-h-[95dvh] w-[min(92vw,36rem)] overflow-y-auto border-0 bg-transparent p-0 text-main backdrop:bg-black/55 backdrop:backdrop-blur-xs">
					<Image src="/practice-leave-boy-cat.png" alt="" width={1402} height={1122} className="relative z-10 mx-auto -mb-8 h-[clamp(7rem,23dvh,12rem)] w-auto object-contain sm:-mb-10" />
					<div className="relative rounded-3xl border border-app bg-surface px-6 pb-7 pt-12 shadow-xl sm:px-10 sm:pb-9 sm:pt-14">
					<button type="button" onClick={() => setConfirming(false)} aria-label={t("keepLearning")} className="absolute right-4 top-4 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-surface-muted text-secondary hover:text-main focus-visible:outline-2 focus-visible:outline-brand-text"><X size={22} /></button>
					<h2 id="review-leave-title" className="sr-only">{t("leaveTitle")}</h2>
					<p id="review-leave-description" className="text-center text-base leading-relaxed text-main">{t(saveFailed ? "leaveFailed" : savePending ? "leavePending" : "leaveDescription", { count: remaining ?? Math.max(0, total - current + 1) })}</p>
					<div className="mx-auto mt-6 flex w-full max-w-xs flex-col gap-3"><button type="button" autoFocus onClick={() => setConfirming(false)} className="min-h-12 cursor-pointer rounded-full bg-primary px-5 py-3 font-bold text-white hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-text">{t("keepLearning")}</button><button type="button" onClick={onBack} className="min-h-12 cursor-pointer rounded-full border border-b-4 border-app bg-surface px-5 py-3 font-bold text-main hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-text">{t("leaveAction")}</button></div>
					</div>
				</dialog>
			</div>
		</main>
	);
}

const statTone = {
	emerald: "text-emerald-400",
	red: "text-red-400",
	orange: "text-orange-400",
	blue: "text-blue-400",
};

export function ReviewCompletion({
	title,
	message,
	stats,
	note,
	onRestart,
	onBack,
	recallRate,
	retryLabel,
	onRetry,
	onContinue,
}) {
	const t = useTranslations("WordlistReview.common");
	const completionTitle = title || t("completionTitle");
	const celebratedRef = useRef(false);
	// Finishing a practice session plays the same chime as finishing a dialogue, unless muted.
	useEffect(() => {
		if (celebratedRef.current) return;
		celebratedRef.current = true;
		try {
			if (localStorage.getItem(QUIZ_SFX_MUTED_KEY) === "1") return;
		} catch { /* Storage is optional. */ }
		void playCelebrationSfx();
	}, []);
	// Mistakes come first: fixing them now helps memory more than moving on.
	const primaryAction = onRetry || onContinue || onBack;
	const primaryLabel = onRetry ? retryLabel : onContinue ? t("continueReview") : t("back");

	return (
		<main className="flex min-h-[calc(100dvh-80px)] items-center justify-center bg-page px-4 py-4 text-main">
			<section className="relative w-full max-w-2xl overflow-hidden rounded-[28px] border border-primary/40 bg-surface p-4 shadow-[0_0_56px_-14px] shadow-primary/50 ring-1 ring-primary/15 sm:p-6">
				<div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-0 h-44 w-80 -translate-x-1/2 rounded-full bg-primary/25 blur-3xl" />
				<div className="relative text-center">
						<Image src="/dialogue-completion-boy-cat.png" alt="" width={200} height={160} className="mx-auto h-[clamp(4rem,14dvh,7rem)] w-auto object-contain" />
					<h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
						{completionTitle}
					</h1>
					{message && <p className="mt-1 text-secondary">{message}</p>}
					{recallRate != null && <p className="mt-2 inline-flex rounded-full border border-teal-500/25 bg-teal-500/10 px-3 py-1 text-sm font-semibold text-teal-300">{t("recallRate", { rate: recallRate })}</p>}

					<div className="mt-5 flex flex-wrap justify-center gap-2.5 sm:gap-3">
						{stats.map((stat) => (
							<div key={stat.label} className="min-w-24 flex-1 rounded-2xl border border-app bg-surface-muted px-4 py-3 sm:flex-none sm:min-w-28">
								<p className="text-xs font-medium text-secondary">{stat.label}</p>
								<p className={`mt-1 text-2xl font-bold sm:text-3xl ${statTone[stat.tone] || "text-main"}`}>{stat.value}</p>
							</div>
						))}
					</div>

					{note && (
						<p className="mt-3 text-xs leading-relaxed text-secondary">
							{note}
						</p>
					)}

					<button type="button" onClick={primaryAction} className="cursor-pointer mx-auto mt-5 block min-h-11 w-full max-w-sm rounded-xl bg-primary px-4 py-3 font-semibold text-white transition hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-text">{primaryLabel}</button>
					{onContinue && onRetry && <button type="button" onClick={onContinue} className="cursor-pointer mx-auto mt-2 block min-h-11 w-full max-w-sm rounded-xl border border-b-4 border-primary/40 bg-transparent px-4 py-3 font-semibold text-brand-text transition hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-text">{t("continueReview")}</button>}
					<div className="mt-2 flex flex-wrap items-center justify-center gap-x-5">
						{(onContinue || onRetry) && <button type="button" onClick={onBack} className="cursor-pointer min-h-11 text-sm font-medium text-secondary hover:text-main hover:underline focus-visible:outline-2 focus-visible:outline-brand-text">{t("back")}</button>}
						<button type="button" onClick={onRestart} className="cursor-pointer flex min-h-11 items-center gap-1.5 text-sm text-secondary hover:text-main hover:underline focus-visible:outline-2 focus-visible:outline-brand-text"><RotateCcw size={14} aria-hidden="true" />{t(recallRate != null ? "restartAll" : "restartAllQuestions")}</button>
					</div>
				</div>
			</section>
		</main>
	);
}

// `signIn` is for guests: it shows a sign-in invitation instead of an error.
export function ReviewStatus({ icon, title, message, onBack, actionLabel, onAction, signIn = false }) {
	const t = useTranslations("WordlistReview.common");

	return (
		<main className="flex min-h-[calc(100vh-80px)] items-center justify-center bg-page px-4 py-10 text-main">
			<section className="relative w-full max-w-lg overflow-hidden rounded-[28px] border border-primary/40 bg-surface p-8 text-center shadow-[0_0_56px_-14px] shadow-primary/50 ring-1 ring-primary/15">
				<div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-0 h-40 w-72 -translate-x-1/2 rounded-full bg-primary/25 blur-3xl" />
				<div className="relative">
					<div className="flex justify-center">{signIn ? <LogIn aria-hidden="true" className="h-12 w-12 text-brand-text" /> : icon}</div>
					<h1 className="mt-5 text-2xl font-bold tracking-tight">{signIn ? t("signInTitle") : title}</h1>
					<p className="mt-3 leading-relaxed text-secondary">{signIn ? t("signInError") : message}</p>
					{signIn && <Link href="/login" className="mt-7 block w-full rounded-xl bg-primary px-5 py-3.5 font-semibold text-white transition hover:bg-primary-hover active:scale-[0.98]">{t("signInAction")}</Link>}
					{onAction && <button
						type="button"
						onClick={onAction}
						className="cursor-pointer mt-7 w-full rounded-xl bg-primary px-5 py-3.5 font-semibold text-white transition hover:bg-primary-hover active:scale-[0.98]"
					>{actionLabel}</button>}
					<button
						type="button"
						onClick={onBack}
						className={`cursor-pointer w-full rounded-xl px-5 py-3.5 font-semibold transition active:scale-[0.98] ${onAction || signIn ? "mt-3 border border-primary/40 text-brand-text hover:bg-primary-soft" : "mt-7 bg-primary text-white hover:bg-primary-hover"}`}
					>
						{t("back")}
					</button>
				</div>
			</section>
		</main>
	);
}
