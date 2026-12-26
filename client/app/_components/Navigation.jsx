"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, usePathname } from "@/i18n/navigation";
import AuthButtons from "./AuthButtons";
import Logo from "./Logo";
import { useAuth } from "../_contexts/AuthContext";
import { useTranslations } from "next-intl";
import styles from "./Navigation.module.css";
import {
	House,
	Menu,
	X,
} from "lucide-react";

const desktopLinks = [
	{ key: "dialogue", href: "/dialogue", icon: "dialogue" },
	{ key: "wordlist", href: "/wordlist", icon: "notebook" },
	{ key: "rank", href: "/rank", icon: "rank" },
];

const mobileLinks = [
	{ key: "dialogue", href: "/dialogue", icon: "dialogue" },
	{ key: "vocabulary", href: "/wordlist", icon: "notebook" },
	{ key: "rank", href: "/rank", icon: "rank" },
];

const iconColors = {
	dialogue: "text-teal-500 dark:text-teal-400",
	notebook: "text-sky-500 dark:text-sky-400",
	rank: "text-amber-500 dark:text-amber-400",
};

function NavigationIcon({ icon, active }) {
	return (
		<svg viewBox="0 0 24 24" className={`h-[30px] w-[30px] shrink-0 transition-[filter] ${iconColors[icon]} ${active ? "brightness-110" : "group-hover:brightness-110"}`} fill="currentColor" aria-hidden="true">
			{icon === "dialogue" && <>
				<path className="fill-emerald-400/50" d="M10 3h7a4 4 0 0 1 4 4v4.3a4 4 0 0 1-1.5 3.1v2.1a.75.75 0 0 1-1.2.6l-2.3-1.8H10a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4Z" />
				<path fillRule="evenodd" d="M6 8h7a4 4 0 0 1 4 4v3a4 4 0 0 1-4 4H8l-2.8 1.9A.75.75 0 0 1 4 20.3v-1.8A4 4 0 0 1 2 15v-3a4 4 0 0 1 4-4Zm.5 4.5a1 1 0 1 0 0 2 1 1 0 0 0 0-2Zm3 0a1 1 0 1 0 0 2 1 1 0 0 0 0-2Zm3 0a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z" clipRule="evenodd" />
			</>}
			{icon === "notebook" && <>
				<path className="fill-indigo-400" d="M15 2h3v5l-1.5-1L15 7z" />
				<path opacity="0.5" d="M5 3h2v18H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" />
				<path fillRule="evenodd" d="M8.5 3H19a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H8.5V3Zm3.5 5a.8.8 0 0 0 0 1.6h5a.8.8 0 0 0 0-1.6h-5Zm0 4a.8.8 0 0 0 0 1.6h5a.8.8 0 0 0 0-1.6h-5Z" clipRule="evenodd" />
			</>}
			{icon === "rank" && <>
				<path opacity="0.5" d="M3 5h3v2H5v1a3 3 0 0 0 2.5 3L8 13a5 5 0 0 1-5-5V5Zm15 0h3v3a5 5 0 0 1-5 5l.5-2A3 3 0 0 0 19 8V7h-1V5ZM11 14h2v4h-2z" />
				<path fillRule="evenodd" d="M6 3h12v5.2C18 12.8 15.6 15 12 15s-6-2.2-6-6.8V3Zm6 2.6-.9 1.9-2.1.3 1.5 1.5-.4 2.1 1.9-1 1.9 1-.4-2.1L15 7.8l-2.1-.3L12 5.6Z" clipRule="evenodd" />
				<path className="fill-amber-600/70 dark:fill-amber-500/70" d="M8 18h8a1 1 0 0 1 1 1v2H7v-2a1 1 0 0 1 1-1Z" />
			</>}
		</svg>
	);
}

const navItemActive =
	"border-primary/25 bg-primary-soft text-brand-text shadow-sm shadow-primary/10 ring-1 ring-primary/10";
const navItemInactive =
	"border-transparent bg-transparent text-secondary hover:border-app hover:bg-hover hover:text-main";

function Navigation() {
	const t = useTranslations("Navigation");
	const pathname = usePathname();
	const activePathname = pathname.replace(/^\/(en|vi)(?=\/|$)/, "") || "/";
	const [isOpen, setIsOpen] = useState(false);
	const triggerRef = useRef(null);
	const closeRef = useRef(null);
	const drawerRef = useRef(null);
	const { user } = useAuth();

	useEffect(() => {
		if (!isOpen) return undefined;

		const previousFocus = document.activeElement;
		const previousOverflow = document.body.style.overflow;
		document.body.style.overflow = "hidden";
		closeRef.current?.focus();

		function handleKeyDown(event) {
			if (event.key === "Escape") {
				event.preventDefault();
				setIsOpen(false);
				return;
			}

			if (event.key !== "Tab") return;
			const focusable = drawerRef.current?.querySelectorAll(
				'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
			);
			if (!focusable?.length) {
				event.preventDefault();
				return;
			}

			const first = focusable[0];
			const last = focusable[focusable.length - 1];
			if (event.shiftKey && (document.activeElement === first || !drawerRef.current?.contains(document.activeElement))) {
				event.preventDefault();
				last.focus();
			} else if (!event.shiftKey && (document.activeElement === last || !drawerRef.current?.contains(document.activeElement))) {
				event.preventDefault();
				first.focus();
			}
		}

		document.addEventListener("keydown", handleKeyDown);
		return () => {
			document.removeEventListener("keydown", handleKeyDown);
			document.body.style.overflow = previousOverflow;
			if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus();
		};
	}, [isOpen]);

	function closeDrawer() {
		setIsOpen(false);
	}

	return (
		<div className="relative">
			<nav aria-label={t("desktopLabel")} className="hidden lg:block">
				<ul className={styles.desktopTray}>
					{desktopLinks.map(({ key, href, icon }) => {
						const isActive = activePathname === href || activePathname.startsWith(`${href}/`);
						return (
							<li key={key}>
								<Link
									href={href}
									aria-current={isActive ? "page" : undefined}
									data-tab={icon}
									className={`${styles.navLink} group inline-flex h-10 items-center gap-2.5 whitespace-nowrap rounded-xl border-0 px-3 text-base transition-all duration-200 ease-out active:scale-[0.98] motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 xl:px-4 ${isActive ? "bg-primary/12 font-semibold text-primary dark:bg-primary/15" : "bg-transparent font-medium text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/5 dark:hover:text-white"}`}
								>
									<NavigationIcon icon={icon} active={isActive} />
									<span>{t(key)}</span>
								</Link>
							</li>
						);
					})}
				</ul>
			</nav>

			<button
				ref={triggerRef}
				type="button"
				onClick={() => setIsOpen(true)}
				aria-label={t("openMenu")}
				aria-expanded={isOpen}
				aria-controls={isOpen ? "mobile-navigation-drawer" : undefined}
				aria-haspopup="dialog"
				className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-secondary transition hover:bg-hover hover:text-main focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 lg:hidden"
			>
				<Menu className="h-6 w-6" aria-hidden="true" />
			</button>

			{isOpen && createPortal(
				<div
					className="fixed inset-0 z-[100] bg-black/50 backdrop-blur-[2px] lg:hidden"
					onClick={(event) => {
						if (event.target === event.currentTarget) closeDrawer();
					}}
				>
					<section
						ref={drawerRef}
						id="mobile-navigation-drawer"
						role="dialog"
						aria-modal="true"
						aria-labelledby="mobile-navigation-title"
						className={`${styles.drawerPanel} fixed inset-y-0 left-0 flex w-[min(20rem,calc(100vw-3rem))] max-w-[85vw] flex-col border-r border-app bg-surface px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-[calc(1rem+env(safe-area-inset-top))] text-main shadow-2xl`}
					>
						<div className="mb-5 flex items-center justify-between border-b border-app pb-4">
							<h2 id="mobile-navigation-title" className="sr-only">
								{t("menuTitle")}
							</h2>
							<Logo mobileDrawer />
							<button
								ref={closeRef}
								type="button"
								onClick={closeDrawer}
								aria-label={t("closeMenu")}
								className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-secondary transition hover:bg-hover hover:text-main focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
							>
								<X className="h-5 w-5" aria-hidden="true" />
							</button>
						</div>

						<nav aria-label={t("mobileLabel")} className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto overscroll-contain">
							{mobileLinks.map(({ key, href, icon }) => {
								const isActive = key === "home"
									? activePathname === "/"
									: activePathname === href || activePathname.startsWith(`${href}/`);
								return (
									<Link
										key={key}
										href={href}
										onClick={closeDrawer}
										aria-current={isActive ? "page" : undefined}
										className={`group flex min-h-12 items-center ${key !== "home" ? "gap-2.5" : "gap-3"} rounded-xl px-3.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 ${key !== "home" ? `border-0 transition-all duration-200 active:scale-[0.98] motion-reduce:transition-none ${isActive ? "bg-primary/12 font-semibold text-primary dark:bg-primary/15" : "bg-transparent font-medium text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/5 dark:hover:text-white"}` : `border font-medium transition-colors ${isActive ? navItemActive : navItemInactive}`}`}
									>
										{key === "home" ? <House className="h-5 w-5 shrink-0" strokeWidth={1.8} aria-hidden="true" /> : <NavigationIcon icon={icon} active={isActive} />}
										<span>{t(key)}</span>
									</Link>
								);
							})}
						</nav>

						{!user && (
							<div className="mt-4 border-t border-app pt-4 sm:hidden">
								<AuthButtons onNavigate={closeDrawer} />
							</div>
						)}
					</section>
				</div>,
				document.body,
			)}
		</div>
	);
}

export default Navigation;
