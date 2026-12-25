"use client";

import { Volume2 } from "lucide-react";

// Bottom feedback banner shared by the Quiz and Writing review pages.
export function ReviewFeedbackBanner({ correct, srText, onReplay, audioLabel, scheduleLabel, continueLabel, onContinue, children }) {
	return <div aria-live="polite" className={`fixed inset-x-0 bottom-0 z-50 overflow-hidden text-[#ffffff] shadow-2xl motion-safe:animate-[reviewFeedbackIn_0.2s_ease-out] ${correct ? "bg-emerald-700" : "bg-[#a63a44]"}`}>
		<span className="sr-only">{srText}</span>
		<div className="mx-auto flex max-h-[50dvh] max-w-5xl flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:gap-6 sm:py-5">
			<div className="flex min-h-0 min-w-0 flex-1 items-center gap-3 overflow-y-auto sm:gap-4">
				<button type="button" onClick={onReplay} aria-label={audioLabel} className={`cursor-pointer flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white shadow-md transition hover:bg-white/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${correct ? "text-emerald-700" : "text-rose-600"}`}><Volume2 size={22} aria-hidden="true" /></button>
				{children}
			</div>
			<div className="flex max-w-full shrink-0 items-center justify-between gap-2 pr-12 sm:flex-col sm:justify-center sm:gap-1.5 sm:pr-0">
				{scheduleLabel !== undefined && <p className="min-h-5 text-center text-sm text-[#ffffff]">{scheduleLabel}</p>}
				<button type="button" onClick={onContinue} className={`cursor-pointer min-h-12 shrink-0 rounded-xl border-b-4 border-black/25 bg-white px-6 py-2 font-bold shadow-sm transition hover:bg-white/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${correct ? "text-emerald-700" : "text-rose-700"}`}>{continueLabel}</button>
			</div>
		</div>
		<style jsx>{`@keyframes reviewFeedbackIn { from { transform: translateY(100%); } to { transform: translateY(0); } }`}</style>
	</div>;
}
