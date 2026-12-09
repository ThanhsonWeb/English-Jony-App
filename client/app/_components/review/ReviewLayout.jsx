"use client";

import { ArrowLeft, RotateCcw } from "lucide-react";
import Image from "next/image";
import { useTranslations } from "next-intl";

export function ReviewShell({
	title,
	description,
	icon,
	practiceMode,
	current,
	total,
	remaining,
	completed = current,
	onBack,
	children,
}) {
	const t = useTranslations("WordlistReview.common");
	const progress = total > 0 ? (completed / total) * 100 : 0;

	return (
		<main className="min-h-[calc(100vh-80px)] bg-page px-4 py-6 text-main sm:px-6 sm:py-9">
			<div className="mx-auto w-full max-w-4xl">
				<header className="mb-7">
					<div className="flex items-center gap-3 sm:gap-4">
						<button
							type="button"
							onClick={onBack}
							aria-label={t("back")}
							className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-app bg-surface text-secondary transition hover:border-primary/50 hover:bg-primary-soft hover:text-brand-text"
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
								<p className="mt-0.5 hidden truncate text-sm text-slate-400 sm:block">
									{description}
								</p>
							</div>
						</div>

						<div className="flex shrink-0 flex-col items-end gap-1.5">
							{practiceMode && (
								<span className="rounded-full border border-primary/25 bg-primary-soft px-2.5 py-1 text-[11px] font-semibold text-brand-text sm:text-xs">
									{t("practice")}
								</span>
							)}
							<p className="text-sm font-semibold text-secondary sm:text-base">
								{t("remaining", { count: remaining ?? Math.max(0, total - current + 1) })}
							</p>
						</div>
					</div>

					<p className="mt-3 text-sm text-secondary sm:hidden">{description}</p>

					<div className="mt-4 h-2 overflow-hidden rounded-full bg-surface-muted">
						<div
							className="h-full rounded-full bg-primary transition-all duration-500"
							style={{ width: `${progress}%` }}
						/>
					</div>
				</header>

				{children}
			</div>
		</main>
	);
}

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
	const primaryAction = onContinue || onRetry || onBack;
	const primaryLabel = onContinue ? t("continueReview") : onRetry ? retryLabel : t("back");

	return (
		<main className="flex min-h-[calc(100dvh-80px)] items-center justify-center bg-page px-4 py-4 text-main">
			<section className="relative w-full max-w-2xl overflow-hidden rounded-[28px] border border-app bg-surface p-4 sm:p-6">
				<div className="relative text-center">
						<Image src="/dialogue-completion-boy-cat.png" alt="" width={200} height={160} className="mx-auto h-[clamp(4rem,14dvh,7rem)] w-auto object-contain" />
					<h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
						{completionTitle}
					</h1>
					{message && <p className="mt-1 text-secondary">{message}</p>}
					{recallRate != null && <p className="mt-2 inline-flex rounded-full border border-teal-500/25 bg-teal-500/10 px-3 py-1 text-sm font-semibold text-teal-300">{t("recallRate", { rate: recallRate })}</p>}

					<div className="mt-5 flex flex-wrap justify-center gap-x-8 gap-y-3 border-y border-app py-4 sm:gap-x-12">
						{stats.map((stat) => (
							<div key={stat.label} className="min-w-16">
								<p className="text-xs font-medium text-secondary">{stat.label}</p>
								<p className="mt-1 text-2xl font-bold text-main sm:text-3xl">{stat.value}</p>
							</div>
						))}
					</div>

					{note && (
						<p className="mt-3 text-xs leading-relaxed text-secondary">
							{note}
						</p>
					)}

					<button type="button" onClick={primaryAction} className="mx-auto mt-5 block min-h-11 w-full max-w-sm rounded-xl bg-primary px-4 py-3 font-semibold text-white transition hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-text">{primaryLabel}</button>
					<div className="mt-2 flex flex-wrap items-center justify-center gap-x-5">
						{onContinue && onRetry && <button type="button" onClick={onRetry} className="min-h-11 text-sm font-medium text-brand-text hover:underline focus-visible:outline-2 focus-visible:outline-brand-text">{retryLabel}</button>}
						{(onContinue || onRetry) && <button type="button" onClick={onBack} className="min-h-11 text-sm font-medium text-secondary hover:text-main hover:underline focus-visible:outline-2 focus-visible:outline-brand-text">{t("back")}</button>}
						<button type="button" onClick={onRestart} className="flex min-h-11 items-center gap-1.5 text-sm text-secondary hover:text-main hover:underline focus-visible:outline-2 focus-visible:outline-brand-text"><RotateCcw size={14} aria-hidden="true" />{t(recallRate != null ? "restartAll" : "restartAllQuestions")}</button>
					</div>
				</div>
			</section>
		</main>
	);
}

export function ReviewStatus({ icon, title, message, onBack, actionLabel, onAction }) {
	const t = useTranslations("WordlistReview.common");

	return (
		<main className="flex min-h-[calc(100vh-80px)] items-center justify-center bg-page px-4 py-10 text-main">
			<section className="relative w-full max-w-lg overflow-hidden rounded-[28px] border border-app bg-surface p-8 text-center">
				<div className="relative">
					<div className="flex justify-center">{icon}</div>
					<h1 className="mt-5 text-2xl font-bold tracking-tight">{title}</h1>
					<p className="mt-3 leading-relaxed text-secondary">{message}</p>
					{onAction && <button
						type="button"
						onClick={onAction}
						className="mt-7 w-full rounded-xl bg-primary px-5 py-3.5 font-semibold text-white transition hover:bg-primary-hover active:scale-[0.98]"
					>{actionLabel}</button>}
					<button
						type="button"
						onClick={onBack}
						className="mt-7 w-full rounded-xl bg-primary px-5 py-3.5 font-semibold text-white transition hover:bg-primary-hover active:scale-[0.98]"
					>
						{t("back")}
					</button>
				</div>
			</section>
		</main>
	);
}
