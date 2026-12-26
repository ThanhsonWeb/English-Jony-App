"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";

const action = "min-h-11 rounded-xl px-4 py-2 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 disabled:opacity-60";

function PeopleList({ id, title, people, date, onPick }) {
	const locale = useLocale();
	return (
		<section className="mt-6" aria-labelledby={id}>
			<h3 id={id} className="text-sm font-bold text-main">{title}</h3>
			<ul className="mt-2">
				{people.map(person => (
					<li key={person.email}>
						<button type="button" onClick={() => onPick(person.email)} className="flex min-h-11 w-full items-center justify-between gap-3 rounded-lg px-2 text-left text-sm transition hover:bg-hover">
							<span className="min-w-0 truncate text-main">{person.name} <span className="text-secondary">{person.email}</span></span>
							<time dateTime={person[date]} className="shrink-0 text-xs text-secondary">{new Date(person[date]).toLocaleDateString(locale)}</time>
						</button>
					</li>
				))}
			</ul>
		</section>
	);
}

// Admin only: switch Pro on after a payment arrives. The server checks the admin role again.
export default function ProAdminPanel({ data, onChanged }) {
	const t = useTranslations("Pro.admin");
	const locale = useLocale();
	const [email, setEmail] = useState("");
	const [saving, setSaving] = useState(false);
	const [result, setResult] = useState(null);

	async function save(plan) {
		const target = email.trim();
		if (!target) return setResult({ error: true, text: t("needEmail") });
		if (!window.confirm(t(`confirm.${plan}`, { email: target }))) return;
		setSaving(true);
		setResult(null);
		try {
			const response = await fetch("/api/v1/users/pro", {
				method: "PATCH", credentials: "include", cache: "no-store",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ email: target, plan }),
			});
			if (!response.ok) setResult({ error: true, text: t(response.status === 404 ? "notFound" : "failed") });
			else {
				const { proUntil } = (await response.json()).data;
				setResult({ text: proUntil ? t("turnedOn", { email: target, date: new Date(proUntil).toLocaleDateString(locale) }) : t("turnedOff", { email: target }) });
				setEmail("");
				onChanged();
			}
		} catch {
			setResult({ error: true, text: t("failed") });
		}
		setSaving(false);
	}

	return (
		<section className="mt-8 border-t border-app pt-6" aria-labelledby="pro-admin-title">
			<h2 id="pro-admin-title" className="text-lg font-bold text-main">{t("title")}</h2>
			<label htmlFor="pro-email" className="mt-3 block text-sm text-secondary">{t("email")}</label>
			<input id="pro-email" type="email" autoComplete="off" value={email} onChange={event => setEmail(event.target.value)}
				className="mt-1 min-h-11 w-full rounded-xl border border-app bg-input px-4 text-main focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50" />
			<div className="mt-3 flex flex-wrap gap-2">
				<button type="button" disabled={saving} onClick={() => save("month")} className={`${action} bg-primary text-white hover:bg-primary-hover`}>{t("month")}</button>
				<button type="button" disabled={saving} onClick={() => save("year")} className={`${action} bg-primary text-white hover:bg-primary-hover`}>{t("year")}</button>
				<button type="button" disabled={saving} onClick={() => save("off")} className={`${action} border border-app text-main hover:bg-hover`}>{t("off")}</button>
			</div>
			{result && <p role={result.error ? "alert" : "status"} className={`mt-3 break-words text-sm ${result.error ? "text-rose-500" : "text-main"}`}>{result.text}</p>}

			<PeopleList id="pro-active-title" title={t("active", { count: data.pros.length })} people={data.pros} date="until" onPick={setEmail} />
			<PeopleList id="pro-interest-title" title={t("interested", { count: data.total })} people={data.users} date="at" onPick={setEmail} />
		</section>
	);
}
