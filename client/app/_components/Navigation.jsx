"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { Link, usePathname } from "@/i18n/navigation";
import AuthButtons from "./AuthButtons";
import Logo from "./Logo";
import { useAuth } from "../_contexts/AuthContext";
import { useTranslations } from "next-intl";
import styles from "./Navigation.module.css";
import {
	BookOpen,
	House,
	Menu,
	X,
} from "lucide-react";

const desktopLinks = [
	{ key: "dialogue", href: "/dialogue", image: "/icons/nav/dialogue.webp" },
	{ key: "wordlist", href: "/wordlist", image: "/icons/nav/notebook.webp" },
	{ key: "rank", href: "/rank", image: "/icons/nav/leaderboard.webp" },
];

const mobileLinks = [
	{ key: "home", href: "/", icon: House },
	{ key: "dialogue", href: "/dialogue", image: "/icons/nav/dialogue.webp" },
	{ key: "stories", href: "/dialogue?category=story", icon: BookOpen },
	{ key: "vocabulary", href: "/wordlist", image: "/icons/nav/notebook.webp" },
	{ key: "rank", href: "/rank", image: "/icons/nav/leaderboard.webp" },
];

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
					{desktopLinks.map(({ key, href, image }) => {
						const isActive = activePathname === href || activePathname.startsWith(`${href}/`);
						return (
							<li key={key}>
								<Link
									href={href}
									aria-current={isActive ? "page" : undefined}
									className={`group inline-flex h-10 items-center gap-2.5 whitespace-nowrap rounded-xl border-0 px-3 text-base transition-all duration-200 ease-out active:scale-[0.98] motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 xl:px-4 ${isActive ? "bg-primary/12 font-semibold text-primary dark:bg-primary/15" : "bg-transparent font-medium text-secondary hover:bg-slate-100/80 hover:text-main dark:hover:bg-white/5"}`}
								>
									<Image src={image} alt="" width={28} height={28} className={`h-7 w-7 shrink-0 object-contain transition-all ${isActive ? "opacity-100" : "opacity-80 group-hover:opacity-100"}`} aria-hidden="true" />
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
							{mobileLinks.map(({ key, href, icon: Icon, image }) => {
								const isActive = key === "home"
									? activePathname === "/"
									: key === "stories"
										? false
										: activePathname === href || activePathname.startsWith(`${href}/`);
								return (
									<Link
										key={key}
										href={href}
										onClick={closeDrawer}
										aria-current={isActive ? "page" : undefined}
										className={`group flex min-h-12 items-center ${image ? "gap-2.5" : "gap-3"} rounded-xl px-3.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 ${image ? `border-0 transition-all duration-200 active:scale-[0.98] motion-reduce:transition-none ${isActive ? "bg-primary/12 font-semibold text-primary dark:bg-primary/15" : "bg-transparent font-medium text-secondary hover:bg-slate-100/80 hover:text-main dark:hover:bg-white/5"}` : `border font-medium transition-colors ${isActive ? navItemActive : navItemInactive}`}`}
									>
										{image ? <Image src={image} alt="" width={28} height={28} className={`h-7 w-7 shrink-0 object-contain transition-all ${isActive ? "opacity-100" : "opacity-80 group-hover:opacity-100"}`} aria-hidden="true" /> : <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />}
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
