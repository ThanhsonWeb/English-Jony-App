"use client";

import { useEffect } from "react";
import { useTranslations } from "next-intl";

export { useBackgroundReviewSave } from "@/app/_lib/useBackgroundReviewSave.mjs";

export function ReviewSaveNotice({ pending, failed }) {
	const t = useTranslations("WordlistReview.common");
	// Leaving the page now would cancel in-flight saves.
	useEffect(() => {
		if (!(pending > 0)) return;
		function onBeforeUnload(event) { event.preventDefault(); event.returnValue = ""; }
		window.addEventListener("beforeunload", onBeforeUnload);
		return () => window.removeEventListener("beforeunload", onBeforeUnload);
	}, [pending]);
	const message = failed > 0
		? t("saveFailed", { count: failed })
		: pending > 0
			? t("savingNotice", { count: pending })
			: "";
	if (!message) return null;

	return (
		<div role="status" className="fixed bottom-4 left-4 right-4 z-50 mx-auto max-w-sm rounded-xl border border-slate-700 bg-[#101c38] px-4 py-2 text-sm text-slate-200 shadow-xl sm:left-auto sm:right-6">
			{message}
		</div>
	);
}
