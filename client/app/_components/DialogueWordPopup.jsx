"use client";

import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { BookmarkPlus, Check, LoaderCircle, LogIn, Volume2 } from "lucide-react";
import { useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";
import { useAuth } from "@/app/_contexts/AuthContext";
import { cacheVocabularyChange } from "@/app/_lib/vocabulary.mjs";
import { useVocabularyResource } from "@/app/_lib/useStudyResources";

const normalizeWord = (value = "") => value.trim().toLocaleLowerCase("en");

// example: { english, vietnamese } is the dialogue line being heard, saved as the word's example sentence.
// source: { lessonId, dialogueId } tells the notebook which dialogue the word came from.
export default function DialogueWordPopup({ lookup, popupRef, onPronounce, onSwitch, example, source, compact = false }) {
	const t = useTranslations("DialogueFeature");
	const { user, loading: authLoading, captureSession, isCurrentSession } = useAuth();
	const userId = user?._id || user?.id;
	// The notebook is only fetched once a word is open, so lesson pages do not load it for nothing.
	const { data: libraryWords = [] } = useVocabularyResource(userId, undefined, !authLoading && Boolean(lookup));
	const [save, setSave] = useState({ key: "", status: "idle" });
	const [justSaved, setJustSaved] = useState(() => new Set());
	const submittingRef = useRef(false);
	if (!lookup) return null;
	const wordKey = normalizeWord(lookup.result.text);
	const meaning = lookup.result.displayMeaning || "";
	const isSaved = justSaved.has(wordKey) || libraryWords.some((item) => normalizeWord(item.english) === wordKey);
	const status = save.key === wordKey ? save.status : "idle";

	async function saveWord() {
		if (submittingRef.current || !userId || !meaning) return;
		submittingRef.current = true;
		const session = captureSession();
		setSave({ key: wordKey, status: "saving" });
		try {
			const response = await fetch("/api/v1/vocab", {
				method: "POST",
				credentials: "include",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					english: lookup.result.text,
					vietnamese: meaning,
					pronunciation: lookup.result.pron?.join(", ") || "",
					example: example?.english || "",
					exampleVietnamese: example?.vietnamese || "",
					...(source?.lessonId && source?.dialogueId ? { source: { type: "dialogue", lessonId: source.lessonId, dialogueId: source.dialogueId } } : {}),
				}),
			});
			if (!isCurrentSession(session)) return;
			if (!response.ok) throw new Error("save failed");
			const payload = await response.json();
			cacheVocabularyChange(userId, { word: payload.data?.newVocab });
			setJustSaved((current) => new Set(current).add(wordKey));
			setSave({ key: wordKey, status: "idle" });
		} catch {
			setSave({ key: wordKey, status: "error" });
		} finally {
			submittingRef.current = false;
		}
	}
	const switchTo = lookup.result.source === "phrase"
		? lookup.phraseLookup?.wordLookup
		: lookup.phraseLookup;

	return createPortal(
		<div
			ref={popupRef}
			role="dialog"
			aria-label={t("meaningOf", { word: lookup.result.text })}
			className={lookup.isMobile
				? "dialogue-word-popup fixed inset-x-3 bottom-3 z-[100] rounded-2xl border border-stone-200 bg-[#FFFDF9] px-3.5 py-3 text-left text-sm text-stone-800 shadow-lg backdrop-blur-md dark:border-slate-700/80 dark:bg-slate-950/95 dark:text-slate-200 dark:shadow-2xl"
				: `dialogue-word-popup fixed z-[100] ${compact ? "w-48 max-sm:w-48 rounded-lg px-2.5 py-2 text-[0.8125rem]" : "w-64 max-sm:w-52 rounded-xl px-3.5 py-3 max-sm:px-2.5 max-sm:py-2 text-sm max-sm:text-[0.8125rem]"} border border-stone-200 bg-[#FFFDF9] text-left text-stone-800 shadow-lg backdrop-blur-md dark:border-slate-700/80 dark:bg-slate-950/95 dark:text-slate-200 dark:shadow-2xl ${lookup.position.opensAbove ? "-translate-y-full" : ""}`}
			style={lookup.isMobile ? undefined : { left: lookup.position.left, top: lookup.position.top }}
		>
			<div className="flex flex-wrap items-center gap-x-2 gap-y-1">
				<div className="flex items-center gap-1.5">
					<strong className={`text-white ${compact ? "text-[0.9375rem]" : "text-base max-sm:text-[0.9375rem]"}`}>{lookup.result.text}</strong>
					<button type="button" onClick={onPronounce}
						aria-label={t("pronounceWord", { word: lookup.result.text })}
						className="inline-flex h-7 w-7 max-sm:h-6 max-sm:w-6 cursor-pointer items-center justify-center rounded-full text-cyan-300 transition hover:bg-cyan-400/15 hover:text-cyan-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300/70">
						<Volume2 size={15} />
					</button>
				</div>
				<span className="text-emerald-300">{lookup.result.source === "phrase" ? lookup.result.type : lookup.result.pos?.join(", ")}</span>
				{lookup.result.pron?.length > 0 && <span className="text-slate-400 sm:hidden">{lookup.result.pron.join(", ")}</span>}
			</div>
			{lookup.result.pron?.length > 0 && <p className="mt-1 text-slate-300 max-sm:hidden">{lookup.result.pron.join(", ")}</p>}
			<p className={`${compact ? "mt-1" : "mt-2 max-sm:mt-1"} leading-relaxed text-slate-200`}>{lookup.result.displayMeaning}</p>
			<div className={`${compact ? "mt-1.5" : "mt-2.5"} flex items-center justify-between gap-3`}>
				<div className="min-w-0">
					{switchTo && <button type="button" data-dictionary-switch="true"
						aria-label={t("meaningOf", { word: switchTo.result.text })}
						onClick={() => onSwitch(switchTo)}
						className="cursor-pointer truncate text-sm text-cyan-300 underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300/70">
						{switchTo.result.text}
					</button>}
				</div>
				{meaning && !authLoading && (user ? (
					isSaved ? (
						<p className="flex shrink-0 items-center gap-1 text-xs font-semibold text-emerald-300">
							<Check size={14} aria-hidden="true" /> {t("saved")}
						</p>
					) : (
						<button type="button" onClick={saveWord} disabled={status === "saving"}
							className="ml-auto inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-300 ring-1 ring-inset ring-emerald-400/30 transition hover:bg-emerald-500/25 hover:text-emerald-200 disabled:cursor-default disabled:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300/70 motion-reduce:transition-none">
							{status === "saving"
								? <LoaderCircle size={14} className="animate-spin" aria-hidden="true" />
								: <BookmarkPlus size={14} aria-hidden="true" />}
							{status === "saving" ? t("savingWord") : t("saveToNotebook")}
						</button>
					)
				) : (
					<Link href="/login" className="ml-auto inline-flex shrink-0 cursor-pointer items-center gap-1 text-xs font-semibold text-cyan-300 underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300/70">
						<LogIn size={14} aria-hidden="true" /> {t("signIn")}
					</Link>
				))}
			</div>
			{status === "error" && !isSaved && <p role="alert" className="mt-1.5 text-xs text-red-300">{t("wordSaveError", { word: lookup.result.text })}</p>}
		</div>,
		document.body,
	);
}
