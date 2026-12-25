"use client";

import { Check, ChevronDown, Coffee, Eclipse, MonitorCog, Moon, Sun } from "lucide-react";
import { useTheme } from "@/app/_contexts/ThemeContext";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

const themeOptions = [
	{
		value: "light",
		labelKey: "light",
		Icon: Sun,
		colors: ["#f4f7f6", "#ffffff", "#0f8f83"],
	},
	{
		value: "cream",
		labelKey: "cream",
		Icon: Coffee,
		colors: ["#f7f2e8", "#fffdf8", "#0f8f83"],
	},
	{
		value: "dark",
		labelKey: "dark",
		Icon: Moon,
		colors: ["#020617", "#1e293b", "#0f8f83"],
	},
	{
		value: "black",
		labelKey: "black",
		Icon: Eclipse,
		colors: ["#090a0c", "#25282e", "#0f8f83"],
	},
	{ value: "system", labelKey: "system", Icon: MonitorCog },
];

// showLabel: a roomy button that names the current theme (used in Profile settings); the default is the compact icon for the header.
export default function ThemeSelector({ borderless = false, showLabel = false }) {
	const { theme, setTheme, saveFailed, saveErrorCode } = useTheme();
	const t = useTranslations("Theme");
	const containerRef = useRef(null);
	const [isOpen, setIsOpen] = useState(false);
	const currentOption =
		themeOptions.find((option) => option.value === theme) || themeOptions[4];
	const ThemeIcon = currentOption.Icon;
	const currentLabel = t(currentOption.labelKey);

	useEffect(() => {
		if (!isOpen) return undefined;

		function handlePointerDown(event) {
			if (!containerRef.current?.contains(event.target)) setIsOpen(false);
		}

		function handleKeyDown(event) {
			if (event.key === "Escape") setIsOpen(false);
		}

		document.addEventListener("pointerdown", handlePointerDown);
		window.addEventListener("keydown", handleKeyDown);

		return () => {
			document.removeEventListener("pointerdown", handlePointerDown);
			window.removeEventListener("keydown", handleKeyDown);
		};
	}, [isOpen]);

	return (
		<div ref={containerRef} className="relative shrink-0">
			<button
				type="button"
				onClick={() => setIsOpen((open) => !open)}
				aria-label={showLabel ? `${t("choose")}: ${currentLabel}` : t("choose")}
				aria-expanded={isOpen}
				aria-haspopup="menu"
				title={currentLabel}
				className={showLabel ? "flex h-12 min-w-40 cursor-pointer items-center gap-2.5 rounded-xl border border-app bg-surface px-3.5 text-sm font-semibold text-main outline-none transition hover:border-primary/50 hover:bg-surface-muted focus-visible:ring-2 focus-visible:ring-primary/30" : `flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-secondary outline-none transition hover:bg-hover hover:text-main focus-visible:ring-2 focus-visible:ring-primary/20 ${borderless ? "bg-transparent" : "border border-app bg-surface focus-visible:border-primary"}`}
			>
				<ThemeIcon aria-hidden="true" className={showLabel ? "h-5 w-5 shrink-0 text-primary" : "h-[18px] w-[18px]"} />
				{showLabel && <span className="flex-1 whitespace-nowrap text-left">{currentLabel}</span>}
				{showLabel && <ChevronDown aria-hidden="true" className={`h-3.5 w-3.5 shrink-0 text-slate-400 transition ${isOpen ? "rotate-180" : ""}`} />}
			</button>

			{saveFailed && !isOpen && (
				<p role="status" className="absolute right-0 top-full z-[60] mt-2 w-52 rounded-lg border border-red-500/30 bg-elevated p-2 text-xs text-red-500 shadow-lg">
					{t(saveErrorCode || "saveFailed")}
				</p>
			)}
			{isOpen && (
				<div
					role="menu"
					aria-label={t("choose")}
					className={`sj-dropdown absolute right-0 z-[60] w-56 overflow-hidden rounded-xl border border-app bg-elevated p-1.5 shadow-xl ${showLabel ? "sj-dropdown-up bottom-full mb-2" : "top-full mt-2"}`}
				>
					{themeOptions.map((option) => {
						const OptionIcon = option.Icon;
						const isActive = theme === option.value;

						return (
							<button
								type="button"
								role="menuitemradio"
								aria-checked={isActive}
								key={option.value}
								onClick={() => {
									setTheme(option.value);
									setIsOpen(false);
								}}
								className={`flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition ${
									isActive
										? "bg-primary-soft font-semibold text-primary"
										: "text-secondary hover:bg-surface-muted hover:text-main"
								}`}
							>
								<OptionIcon aria-hidden="true" className="h-[18px] w-[18px]" />
								<span className="flex-1">{t(option.labelKey)}</span>
								{option.colors && (
									<span aria-hidden="true" className="flex -space-x-1">
										{option.colors.map((color) => (
											<span
												key={color}
												className="h-2.5 w-2.5 rounded-full border border-app"
												style={{ backgroundColor: color }}
											/>
										))}
									</span>
								)}
								{isActive && <Check aria-hidden="true" className="h-4 w-4" />}
							</button>
						);
					})}
				</div>
			)}
		</div>
	);
}
