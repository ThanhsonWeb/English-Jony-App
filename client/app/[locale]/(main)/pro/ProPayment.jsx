"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Check, Copy, Download, Maximize2, MessageSquare } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { OPEN_FEEDBACK_EVENT } from "@/app/_components/FeedbackWidget";
import { PRO_ACCOUNT, PRO_QR, formatVnd, plainMemo } from "@/app/_lib/pro.mjs";

const smallButton = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-app px-4 py-2 text-sm font-semibold text-main transition hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50";

function CopyButton({ value, label }) {
	const t = useTranslations("Pro.payment");
	const [copied, setCopied] = useState(false);

	async function copy() {
		try {
			await navigator.clipboard.writeText(value);
			setCopied(true);
			window.setTimeout(() => setCopied(false), 2000);
		} catch { /* The text stays on screen to copy by hand. */ }
	}

	return (
		<button type="button" onClick={copy} className={smallButton}>
			{copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
			<span aria-live="polite">{t(copied ? "copied" : "copy")}</span><span className="sr-only"> {label}</span>
		</button>
	);
}

export default function ProPayment({ ref, plan, user }) {
	const t = useTranslations("Pro.payment");
	const locale = useLocale();
	const [qrMissing, setQrMissing] = useState(false);
	const price = formatVnd(plan.price, locale);

	return (
		<section ref={ref} tabIndex={-1} aria-labelledby="pro-payment-title" className="mt-6 scroll-mt-24 rounded-2xl border border-app bg-surface-muted/50 p-4 outline-none sm:p-6">
			<h2 id="pro-payment-title" className="text-lg font-bold text-main">{t(`title.${plan.id}`)}</h2>
			<div className="mt-4 grid gap-6 sm:grid-cols-[240px_1fr]">
				<div>
					{qrMissing ? (
						<p role="alert" className="rounded-2xl border border-app bg-surface p-4 text-sm text-main">{t("qrMissing")}</p>
					) : (
						<>
							<div className="mx-auto max-w-60 rounded-2xl p-3 shadow-lg" style={{ backgroundColor: "#fff", border: "2px solid #fbbf24" }}>
								{/* A plain image keeps the code sharp and lets a missing file be handled. */}
								{/* eslint-disable-next-line @next/next/no-img-element */}
								<img src={PRO_QR} alt={t("qrAlt")} onError={() => setQrMissing(true)} className="block h-auto w-full" />
							</div>
							<div className="mt-3 flex flex-wrap justify-center gap-2">
								<a href={PRO_QR} download="studyjony-pro-qr.png" className={smallButton}><Download size={16} aria-hidden="true" />{t("download")}</a>
								<a href={PRO_QR} target="_blank" rel="noopener" className={smallButton}><Maximize2 size={16} aria-hidden="true" />{t("zoom")}</a>
							</div>
						</>
					)}
				</div>

				<div className="min-w-0">
					<p className="text-sm text-secondary">{t("amount")}</p>
					<p className="text-3xl font-extrabold text-main">{price}</p>

					<p className="mt-4 text-sm text-secondary">{t("account")}</p>
					<p className="text-sm text-main">{PRO_ACCOUNT.bank} · {PRO_ACCOUNT.name}</p>
					<div className="mt-1 flex flex-wrap items-center gap-2">
						<strong className="text-xl tracking-wide text-main">{PRO_ACCOUNT.number}</strong>
						<CopyButton value={PRO_ACCOUNT.number} label={t("account")} />
					</div>

					<p className="mt-4 text-sm text-secondary">{t("memo")}</p>
					{user ? (
						<>
							<div className="mt-1 flex flex-wrap items-center gap-2">
								<code className="min-w-0 rounded-lg border border-app bg-surface px-3 py-2 text-sm font-semibold text-main [overflow-wrap:anywhere]">{user.email}</code>
								<CopyButton value={user.email} label={t("memo")} />
							</div>
							<p className="mt-2 text-xs leading-relaxed text-secondary [overflow-wrap:anywhere]">{t("noAt", { memo: plainMemo(user.email) })}</p>
						</>
					) : (
						<p className="mt-1 text-sm text-main">{t.rich("guest", { login: text => <Link href="/login" className="font-semibold underline underline-offset-2">{text}</Link> })}</p>
					)}
				</div>
			</div>

			<ol className="mt-6 space-y-3">
				{["scan", "note", "wait"].map((step, index) => (
					<li key={step} className="flex gap-3 text-sm leading-relaxed text-main">
						<span aria-hidden="true" className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-primary text-xs font-bold text-white">{index + 1}</span>
						<span className="pt-0.5">{t(`steps.${step}`, { price })}</span>
					</li>
				))}
			</ol>
			<button type="button" aria-haspopup="dialog" onClick={() => window.dispatchEvent(new Event(OPEN_FEEDBACK_EVENT))} className={`${smallButton} mt-4`}>
				<MessageSquare size={16} aria-hidden="true" />{t("support")}
			</button>
		</section>
	);
}
