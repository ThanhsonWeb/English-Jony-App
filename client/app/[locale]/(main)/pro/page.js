"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { BookOpen, Check, Mic, Sparkles } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { useAuth } from "@/app/_contexts/AuthContext";

const BENEFITS = [
	{ icon: BookOpen, title: "lessonsTitle", text: "lessonsText", tone: "bg-teal-500/15 text-teal-500" },
	{ icon: Mic, title: "speakingTitle", text: "speakingText", tone: "bg-amber-500/15 text-amber-500" },
];
const button = "flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 font-semibold text-white shadow-lg shadow-teal-900/25 transition hover:-translate-y-0.5 hover:bg-primary-hover motion-reduce:transform-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 disabled:opacity-60";

async function request(method) {
	const response = await fetch("/api/v1/users/pro-interest", { method, credentials: "include", cache: "no-store" });
	if (!response.ok) throw new Error("proInterest");
	return (await response.json()).data;
}

// Keyed by account, so one learner's answer is never shown to the next.
function InterestPanel({ isAdmin, note }) {
	const t = useTranslations("Pro");
	const locale = useLocale();
	const [data, setData] = useState(null);
	const [saving, setSaving] = useState(false);
	const [failed, setFailed] = useState(false);

	useEffect(() => {
		let active = true;
		// A failed check still leaves the button usable; saving is safe to repeat.
		request("GET").then(result => { if (active) setData(result); })
			.catch(() => { if (active) setData({ interested: false }); });
		return () => { active = false; };
	}, []);

	async function join() {
		setSaving(true);
		setFailed(false);
		try {
			await request("POST");
			setData(await request("GET"));
		} catch {
			setFailed(true);
		}
		setSaving(false);
	}

	return (
		<>
			{data?.interested ? (
				<p role="status" className="flex items-start gap-3 rounded-xl border border-app bg-surface-muted px-4 py-4 text-sm font-medium text-main">
					<Check size={20} aria-hidden="true" className="mt-px shrink-0 text-emerald-600" />{t("thanks")}
				</p>
			) : (
				<button type="button" className={button} disabled={!data || saving} onClick={join}>
					<Sparkles size={18} aria-hidden="true" />{saving ? t("saving") : t("interested")}
				</button>
			)}
			{failed && <p role="alert" className="mt-3 text-center text-sm text-rose-500">{t("failed")}</p>}
			{note}

			{isAdmin && data?.users && (
				<section className="mt-6 border-t border-app pt-5" aria-labelledby="pro-interest-title">
					<h2 id="pro-interest-title" className="text-sm font-bold text-main">{t("adminTotal", { count: data.total })}</h2>
					<ul className="mt-3 space-y-2">
						{data.users.map(person => (
							<li key={person.email} className="flex items-baseline justify-between gap-3 text-sm">
								<span className="min-w-0 truncate text-main">{person.name} <span className="text-secondary">{person.email}</span></span>
								<time dateTime={person.at} className="shrink-0 text-xs text-secondary">{new Date(person.at).toLocaleDateString(locale)}</time>
							</li>
						))}
					</ul>
				</section>
			)}
		</>
	);
}

export default function ProPage() {
	const t = useTranslations("Pro");
	const { user, loading } = useAuth();
	const note = <p className="mt-3 text-center text-xs text-secondary">{t("noCharge")}</p>;

	return (
		<main className="mx-auto w-full max-w-2xl px-4 py-6 sm:py-8">
			<div className="overflow-hidden rounded-3xl border border-app bg-surface shadow-xl">
				<div className="relative aspect-[4/3] bg-slate-900 sm:aspect-[2/1]">
					<Image src="/home/hero.png" alt="" fill priority sizes="(max-width: 704px) 100vw, 672px" className="object-cover object-[center_45%]" />
					<div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950 via-slate-950/75 to-transparent px-5 pb-5 pt-16 sm:px-8">
						<p className="inline-flex items-center gap-1.5 rounded-full bg-amber-400 px-3 py-1 text-xs font-bold text-slate-900">
							<Sparkles size={13} aria-hidden="true" />{t("comingSoon")}
						</p>
						<h1 className="mt-2 text-3xl font-extrabold tracking-tight text-[#fff] sm:text-4xl">{t("title")}</h1>
					</div>
				</div>

				<div className="p-5 sm:p-8">
					<p className="text-sm leading-relaxed text-secondary sm:text-base">{t("intro")}</p>

					<ul className="my-6 grid gap-3 sm:grid-cols-2">
						{BENEFITS.map(({ icon: Icon, title, text, tone }) => (
							<li key={title} className="flex gap-4 rounded-2xl border border-app bg-surface-muted/50 p-4 sm:block">
								<span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${tone}`}><Icon size={22} aria-hidden="true" /></span>
								<span className="block sm:mt-3">
									<strong className="block text-sm font-bold text-main">{t(title)}</strong>
									<span className="mt-1 block text-sm leading-relaxed text-secondary">{t(text)}</span>
								</span>
							</li>
						))}
					</ul>

					{loading ? (
						<div className="h-12 animate-pulse rounded-xl bg-surface-muted" />
					) : user ? (
						<InterestPanel key={user._id || user.id} isAdmin={user.role === "admin"} note={note} />
					) : (
						<>
							<Link href="/login" className={button}>{t("signIn")}</Link>
							{note}
						</>
					)}
				</div>
			</div>
		</main>
	);
}
