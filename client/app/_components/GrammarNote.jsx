"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { getLocalizedDialogueValue } from "@/app/_lib/dialogue/localization";

export function renderKeywords(text) {
	return String(text || "").split(/(`[^`]+`|__[^_\n]+__|<u>[^<\n]+<\/u>)/g).map((part, index) =>
		part.startsWith("`") && part.endsWith("`")
			? <code key={index} className="rounded-md border border-slate-300 bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-slate-900 sm:text-sm dark:border-white/20 dark:bg-white/10 dark:text-slate-100">{part.slice(1, -1)}</code>
			: part.startsWith("__") && part.endsWith("__")
				? <span key={index} className="font-medium underline decoration-teal-500/80 underline-offset-4">{part.slice(2, -2)}</span>
				: part.startsWith("<u>") && part.endsWith("</u>")
					? <span key={index} className="font-medium underline decoration-teal-500/80 underline-offset-4">{part.slice(3, -4)}</span>
					: part,
	);
}

// One short sentence per line in a readable size, then the example on a single row.
export function GrammarExplanation({ explanation, exampleEn, exampleVi, locale }) {
	return (
		<div className="space-y-2 text-base leading-relaxed">
			{String(explanation || "").split(/(?<=[.!?])\s+/).filter(Boolean).map((sentence, index) => <p key={index}>{renderKeywords(sentence)}</p>)}
			{exampleEn && (
				<p className="mt-3 border-l-2 border-teal-500/60 pl-3">
					<span className="font-semibold">{locale === "vi" ? "Ví dụ: " : "Example: "}</span>
					<span>{renderKeywords(exampleEn)}</span>
					{exampleVi && <span className="text-muted-foreground"> ({renderKeywords(exampleVi)})</span>}
				</p>
			)}
		</div>
	);
}

// The first sentence of the explanation, shown as a short tip while the note is closed.
function getShortTip(explanation) {
	const plain = String(explanation || "").replace(/\s+/g, " ").trim();
	const firstSentence = plain.match(/^.+?[.!?](?=\s|$)/)?.[0] || plain;
	return firstSentence.length > 160 ? "" : firstSentence;
}

// autoOpen opens the note by itself (after a wrong answer); the learner can still close it.
// hideTip hides the one-line hint under the closed note (used after a correct answer).
function GrammarNote({ grammar, compact = false, autoOpen = false, hideTip = false }) {
	const [manualOpen, setManualOpen] = useState(null);
	const isOpen = manualOpen ?? autoOpen;
	const locale = useLocale();
	const t = useTranslations("DialogueFeature");

	if (!grammar) return null;
	const explanation = grammar.localized?.explanation ? getLocalizedDialogueValue(grammar, "explanation", locale) : locale === "vi" ? grammar.explanation : t("grammarExampleInstruction");
	const shortTip = getShortTip(explanation);
	return (
		<div className={compact ? "contents" : undefined}>
			<button
				type="button"
				onClick={() => setManualOpen(!isOpen)}
				aria-expanded={isOpen}
				className="inline-flex items-center gap-2 rounded-lg border border-primary/20 bg-primary/5 px-3 py-2 text-sm font-semibold text-primary transition hover:border-primary/40 hover:bg-primary/10"
			>
				<span>📘 {t("grammar")}</span>
				<ChevronDown
					size={16}
					className={`transition-transform ${isOpen ? "rotate-180" : ""}`}
				/>
			</button>

			{!isOpen && !hideTip && shortTip && (
				<p className={`${compact ? "order-3 w-full" : "max-w-xl"} mt-3 text-sm leading-relaxed text-muted-foreground`}>
					💡 {renderKeywords(shortTip)}
				</p>
			)}

			{isOpen && (
				<div className={`${compact ? "order-3 max-h-72 w-full overflow-y-auto" : "max-w-xl"} mt-3 border-t border-slate-200/70 pt-3 text-card-foreground dark:border-white/10`}>
					<GrammarExplanation
						explanation={explanation}
						exampleEn={grammar.localized?.extraExample?.en || grammar.extraExample}
						exampleVi={locale === "vi" ? grammar.localized?.extraExample?.vi : ""}
						locale={locale}
					/>
				</div>
			)}
		</div>
	);
}

export default GrammarNote;
