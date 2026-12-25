"use client";

import { useTranslations } from "next-intl";
import { useEffect, useSyncExternalStore } from "react";
import { applyTextSize, normalizeTextSize, TEXT_SIZE_STORAGE_KEY } from "@/app/_lib/textSize.mjs";

const TEXT_SIZE_EVENT = "studyjony-text-size-change";
let temporarySize = null;

function getSavedSize() {
	if (temporarySize) return temporarySize;
	try {
		return normalizeTextSize(window.localStorage.getItem(TEXT_SIZE_STORAGE_KEY));
	} catch {
		return "medium";
	}
}

function subscribe(callback) {
	window.addEventListener("storage", callback);
	window.addEventListener(TEXT_SIZE_EVENT, callback);
	return () => {
		window.removeEventListener("storage", callback);
		window.removeEventListener(TEXT_SIZE_EVENT, callback);
	};
}

function useTextSize() {
	const size = useSyncExternalStore(subscribe, getSavedSize, () => "medium");

	function setSize(next) {
		const value = normalizeTextSize(next);
		applyTextSize(value);
		try {
			window.localStorage.setItem(TEXT_SIZE_STORAGE_KEY, value);
			temporarySize = null;
		} catch {
			temporarySize = value;
		}
		window.dispatchEvent(new Event(TEXT_SIZE_EVENT));
	}

	// Keep the page in step when another tab changes the size.
	useEffect(() => {
		applyTextSize(size);
	}, [size]);

	return [size, setSize];
}

// An on/off switch for large text across the whole site.
export default function TextSizeSelector() {
	const t = useTranslations("TextSize");
	const [size, setSize] = useTextSize();
	const isLarge = size === "large";

	return (
		<button
			type="button"
			role="switch"
			aria-checked={isLarge}
			aria-label={t("largeText")}
			onClick={() => setSize(isLarge ? "medium" : "large")}
			className={`relative h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none ${isLarge ? "bg-primary" : "bg-slate-400/50"}`}
		>
			<span aria-hidden="true" className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform duration-200 motion-reduce:transition-none ${isLarge ? "translate-x-5" : "translate-x-0"}`} />
		</button>
	);
}
