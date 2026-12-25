"use client";

import { useParams, useRouter } from "next/navigation";
import {
	ArrowRight,
	Brain,
	Clock3,
	Layers3,
	PenLine,
	Sparkles,
	X,
} from "lucide-react";
import { useTranslations } from "next-intl";

const learningModes = [
	{
		id: "write",
		Icon: PenLine,
		accent: "purple",
	},
	{
		id: "flashcard",
		Icon: Layers3,
		accent: "emerald",
		recommended: true,
	},
	{
		id: "quiz",
		Icon: Brain,
		accent: "cyan",
	},
];

const modeStyles = {
	purple: {
		card: "hover:border-purple-400/45 hover:shadow-purple-950/25",
		icon: "border-purple-400/20 bg-purple-500/10 text-purple-300",
		glow: "bg-purple-500/10",
		cta: "text-purple-300 group-hover:bg-purple-400 group-hover:text-purple-950",
	},
	emerald: {
		card: "border-emerald-500/30 hover:border-emerald-400/60 hover:shadow-emerald-950/30",
		icon: "border-emerald-400/25 bg-emerald-500/10 text-emerald-300",
		glow: "bg-emerald-500/10",
		cta: "text-emerald-300 group-hover:bg-emerald-400 group-hover:text-emerald-950",
	},
	cyan: {
		card: "hover:border-cyan-400/45 hover:shadow-cyan-950/25",
		icon: "border-cyan-400/20 bg-cyan-500/10 text-cyan-300",
		glow: "bg-cyan-500/10",
		cta: "text-cyan-300 group-hover:bg-cyan-400 group-hover:text-cyan-950",
	},
};

export default function LearnPage() {
	const t = useTranslations("WordlistLearn");
	const { topicId } = useParams();
	const router = useRouter();

	return (
		<main className="min-h-[calc(100vh-80px)] bg-[#030616] px-4 py-5 text-white sm:px-6 sm:py-12">
			<div className="mx-auto w-full max-w-6xl">
				<header className="relative mx-auto max-w-3xl text-center">
					<button
						type="button"
						onClick={() => router.back()}
						aria-label={t("close")}
						className="absolute right-0 top-0 grid h-10 w-10 place-items-center rounded-full border border-slate-800 bg-slate-900/60 text-slate-500 transition hover:border-slate-700 hover:bg-slate-800 hover:text-white sm:-right-12"
					>
						<X className="h-5 w-5" />
					</button>

					<div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl border border-emerald-400/20 bg-emerald-500/10 text-emerald-300">
						<Sparkles className="h-5 w-5" />
					</div>
					<p className="mt-4 text-xs font-semibold uppercase tracking-[0.18em] text-emerald-400">
						{t("eyebrow")}
					</p>
					<h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
						{t("title")}
					</h1>
					<p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-slate-400 sm:text-base">
						{t("subtitle")}
					</p>
				</header>

				<section className="mt-6 grid gap-3 sm:mt-10 sm:gap-4 md:grid-cols-3" aria-label={t("modesLabel")}>
					{learningModes.map((mode) => {
						const styles = modeStyles[mode.accent];
						const Icon = mode.Icon;

						return (
							<button
								key={mode.id}
								type="button"
								onClick={() =>
									router.push(`/wordlist/${topicId}/learn/${mode.id}`)
								}
								className={`group relative overflow-hidden rounded-3xl border border-slate-800 bg-[#0c1423] p-4 text-left shadow-2xl transition duration-300 hover:-translate-y-1 sm:p-6 ${styles.card}`}
							>
								<div
									className={`pointer-events-none absolute -right-16 -top-16 h-40 w-40 rounded-full blur-3xl ${styles.glow}`}
								/>

								<div className="relative flex flex-col sm:min-h-64">
									<div className="flex items-start justify-between gap-3">
										<div className={`grid h-14 w-14 place-items-center rounded-2xl border ${styles.icon}`}>
											<Icon className="h-6 w-6" />
										</div>
										{mode.recommended && (
											<span className="rounded-full border border-emerald-400/20 bg-emerald-500/10 px-2.5 py-1 text-[0.6875rem] font-semibold text-emerald-300">
												{t("recommended")}
											</span>
										)}
									</div>

									<h2 className="mt-3 text-xl font-bold sm:mt-7 sm:text-2xl">{t(`modes.${mode.id}.title`)}</h2>
									<p className="mt-1 text-sm leading-5 text-slate-400 sm:mt-2 sm:min-h-12 sm:leading-6">
										{t(`modes.${mode.id}.description`)}
									</p>

									<div className="mt-3 flex items-center gap-4 border-t border-slate-800 pt-2 text-xs text-slate-500 sm:mt-5 sm:pt-4">
										<span>{t(`modes.${mode.id}.detail`)}</span>
										<span className="inline-flex items-center gap-1.5">
											<Clock3 className="h-3.5 w-3.5" />
											{t(`modes.${mode.id}.time`)}
										</span>
									</div>

									<div className="mt-auto flex items-center justify-between pt-2 text-sm font-semibold text-slate-200 sm:pt-7">
										<span>{t("start")}</span>
										<span className={`grid h-9 w-9 place-items-center rounded-full bg-slate-800 transition duration-300 group-hover:translate-x-1 ${styles.cta}`}>
											<ArrowRight className="h-4 w-4" />
										</span>
									</div>
								</div>
							</button>
						);
					})}
				</section>

				<p className="mt-7 text-center text-xs text-slate-600">
					{t("changeAnytime")}
				</p>
			</div>
		</main>
	);
}
