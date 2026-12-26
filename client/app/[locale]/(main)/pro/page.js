"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { Check, Sparkles } from "lucide-react";
import { useAuth } from "@/app/_contexts/AuthContext";
import { PRO_PLANS, formatVnd, isProActive } from "@/app/_lib/pro.mjs";
import ProAdminPanel from "./ProAdminPanel";
import ProPayment from "./ProPayment";

const COMPARE = ["lessons", "speaking", "badge", "renewal"];
const FAQ = ["progress", "stack", "charge"];

async function loadAdminData() {
	const response = await fetch("/api/v1/users/pro-interest", { credentials: "include", cache: "no-store" });
	if (!response.ok) throw new Error("proAdmin");
	return (await response.json()).data;
}

function AdminSection() {
	const [data, setData] = useState(null);
	useEffect(() => {
		let active = true;
		loadAdminData().then(result => { if (active) setData(result); }).catch(() => {});
		return () => { active = false; };
	}, []);
	return data?.pros ? <ProAdminPanel data={data} onChanged={() => loadAdminData().then(setData).catch(() => {})} /> : null;
}

export default function ProPage() {
	const t = useTranslations("Pro");
	const locale = useLocale();
	const { user, loading } = useAuth();
	const [planId, setPlanId] = useState(null);
	const paymentRef = useRef(null);
	const plan = PRO_PLANS.find(item => item.id === planId);

	useEffect(() => {
		if (!planId) return;
		const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
		paymentRef.current?.focus({ preventScroll: true });
		paymentRef.current?.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
	}, [planId]);

	return (
		<main className="mx-auto w-full max-w-3xl px-4 py-6 sm:py-8">
			<div className="overflow-clip rounded-3xl border border-app bg-surface shadow-xl">
				<div className="relative aspect-[4/3] bg-slate-900 sm:aspect-[5/2]">
					<Image src="/home/hero.png" alt="" fill priority sizes="(max-width: 800px) 100vw, 768px" className="object-cover object-[center_25%]" />
					<div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950 via-slate-950/75 to-transparent px-5 pb-5 pt-16 sm:px-8">
						<h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl" style={{ color: "#fff" }}>{t("title")}</h1>
						<p className="mt-1 text-sm sm:text-base" style={{ color: "#e2e8f0" }}>{t("intro")}</p>
					</div>
				</div>

				<div className="p-4 sm:p-8">
					{isProActive(user) && (
						<div className="mb-6 flex items-start gap-3 rounded-xl border border-app bg-surface-muted px-4 py-4 text-sm text-main">
							<Sparkles size={20} aria-hidden="true" className="mt-px shrink-0 text-amber-500" />
							<div><p className="font-semibold">{t("active", { date: new Date(user.proUntil).toLocaleDateString(locale) })}</p><p className="mt-1 text-secondary">{t("extend")}</p></div>
						</div>
					)}

					<h2 className="text-lg font-bold text-main">{t("choose")}</h2>
					<div className="mt-4 grid gap-4 sm:grid-cols-2">
						{PRO_PLANS.map(item => (
							<button key={item.id} type="button" aria-pressed={planId === item.id}
								onClick={() => {
									if (planId === item.id) paymentRef.current?.scrollIntoView({ block: "start" });
									setPlanId(item.id);
								}}
								className={`flex cursor-pointer flex-col rounded-2xl border-2 p-5 text-left transition hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 ${planId === item.id ? "border-primary bg-primary/10" : "border-app bg-surface"}`}>
								<span className="flex min-h-7 flex-wrap items-center justify-between gap-2">
									<strong className="text-main">{t(`plans.${item.id}`)}</strong>
									{item.savePercent && <span className="rounded-full px-2.5 py-1 text-xs font-bold" style={{ backgroundColor: "#fbbf24", color: "#0f172a" }}>{t("save", { percent: item.savePercent })}</span>}
								</span>
								<span className="mt-3 text-3xl font-extrabold text-main">{formatVnd(item.price, locale)}</span>
								<span className="mt-1 text-sm text-secondary">{item.perMonth ? t("perMonth", { price: formatVnd(item.perMonth, locale), days: item.days }) : t("days", { days: item.days })}</span>
								<span className="mb-4 mt-1 text-sm text-secondary">{t("oneTime")}</span>
								<span className="mt-auto flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2 font-semibold text-white">
									{planId === item.id && <Check size={18} aria-hidden="true" />}{t(planId === item.id ? "chosen" : "pick")}
								</span>
							</button>
						))}
					</div>

					{plan && !loading && <ProPayment ref={paymentRef} plan={plan} user={user} />}

					<h2 id="pro-compare-title" className="mt-10 text-lg font-bold text-main">{t("compare.title")}</h2>
					<table aria-labelledby="pro-compare-title" className="mt-4 w-full table-fixed border-collapse text-sm">
						<thead><tr className="border-b border-app text-main">
							<th scope="col" className="w-[42%] py-3 pr-2 text-left font-semibold">{t("compare.benefit")}</th>
							<th scope="col" className="px-2 py-3 text-center font-semibold">{t("compare.free")}</th>
							<th scope="col" className="rounded-t-xl bg-primary/10 px-2 py-3 text-center font-bold">Pro</th>
						</tr></thead>
						<tbody>
							{COMPARE.map(row => (
								<tr key={row} className="border-b border-app">
									<th scope="row" className="py-3 pr-2 text-left font-medium text-main">{t(`compare.${row}.name`)}{row === "renewal" && <span className="mt-1 block text-xs font-normal text-secondary">{t("compare.renewal.note")}</span>}</th>
									<td className="px-2 py-3 text-center text-secondary">{t(`compare.${row}.free`)}</td>
									<td className="bg-primary/10 px-2 py-3 text-center font-semibold text-main">{t(`compare.${row}.pro`)}</td>
								</tr>
							))}
						</tbody>
					</table>

					<h2 className="mt-10 text-lg font-bold text-main">{t("faq.title")}</h2>
					<div className="mt-3 divide-y divide-[var(--sj-border)] border-y border-app">
						{FAQ.map(item => (
							<details key={item} className="py-1">
								<summary className="cursor-pointer py-3 text-sm font-semibold text-main">{t(`faq.${item}.question`)}</summary>
								<p className="pb-4 text-sm leading-relaxed text-secondary">{t(`faq.${item}.answer`)}</p>
							</details>
						))}
					</div>

					{!loading && user?.role === "admin" && <AdminSection key={user._id || user.id} />}
				</div>
			</div>
		</main>
	);
}
