"use client";

import { Volume2 } from "lucide-react";

// Bottom feedback banner shared by the Quiz and Writing review pages.
export function ReviewFeedbackBanner({ correct, srText, onReplay, audioLabel, scheduleLabel, continueLabel, onContinue, children }) {
	return <div aria-live="polite" className={`fixed inset-x-0 bottom-0 z-50 max-h-[50dvh] overflow-y-auto text-[#ffffff] shadow-2xl motion-safe:animate-[reviewFeedbackIn_0.2s_ease-out] ${correct ? "bg-emerald-700" : "bg-[#a63a44]"}`}>
		<span className="sr-only">{srText}</span>
		<div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-5 gap-y-3 px-4 py-6 sm:flex-nowrap sm:gap-6 sm:py-8">
			<div className="flex min-w-0 flex-1 items-center gap-3 sm:gap-4">
				<button type="button" onClick={onReplay} aria-label={audioLabel} className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white shadow-md transition hover:bg-white/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${correct ? "text-emerald-700" : "text-rose-600"}`}><Volume2 size={22} aria-hidden="true" /></button>
				{children}
			</div>
			<div className="flex max-w-full shrink-0 flex-col items-center gap-1.5">
				{scheduleLabel !== undefined && <p className="min-h-5 text-center text-sm text-[#ffffff]">{scheduleLabel}</p>}
				<button type="button" onClick={onContinue} className={`min-h-12 shrink-0 rounded-full border-4 border-white/40 bg-white px-6 py-2 font-bold shadow-sm transition hover:bg-white/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${correct ? "text-emerald-700" : "text-rose-700"}`}>{continueLabel}</button>
			</div>
		</div>
		<style jsx>{`@keyframes reviewFeedbackIn { from { transform: translateY(100%); } to { transform: translateY(0); } }`}</style>
	</div>;
}
