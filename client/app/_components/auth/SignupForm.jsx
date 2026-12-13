"use client";

import { useAuth } from "@/app/_contexts/AuthContext";
import Image from "next/image";
import { Link, getPathname, useRouter } from "@/i18n/navigation";
import { useSearchParams } from "next/navigation";
import { useState, useEffect, useRef } from "react";
import { useLocale, useTranslations } from "next-intl";
import GoogleSignInButton from "@/app/_components/GoogleSignInButton";
import AuthOverlay from "@/app/_components/AuthOverlay";
import AuthModal from "@/app/_components/auth/AuthModal";
import { getSafeAuthReturnPath, saveGoogleOAuthReturnPath } from "@/app/_lib/authReturnPath.mjs";
import { canGoBackInSite, previousPagePath } from "@/app/_lib/previousPagePath.mjs";

const closeClass = "absolute top-3 right-3 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full text-slate-400 outline-none hover:text-white focus-visible:text-white text-3xl leading-none";

// variant "page": the full /signup page (direct visit or reload).
// variant "modal": the same card over the page the visitor came from (in-app navigation to /signup).
function SignUpForm({ variant = "page" }) {
	const isModal = variant === "modal";
	const t = useTranslations("Auth");
	const router = useRouter();
	const { invalidateCredentialAttempts, captureSession, isCurrentSession } = useAuth();
	const mountedRef = useRef(false);
	useEffect(() => {
		mountedRef.current = true;
		return () => { mountedRef.current = false; };
	}, []);
	const googleClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
	const locale = useLocale();
	const searchParams = useSearchParams();
	// In the popup, Google sign-up returns to the page underneath unless a return path was given.
	const [pageUnderneath] = useState(() => (isModal && typeof window !== "undefined" ? previousPagePath() : null));
	const returnTo = getSafeAuthReturnPath(searchParams.get("returnTo")) ?? getSafeAuthReturnPath(pageUnderneath);

	const [error, setError] = useState("");
	const [showAppleNotice, setShowAppleNotice] = useState(false);

	// Page close goes back to the previous page of this site; with none (direct visit, other site) the home link works as before.
	function closePage(event) {
		if (!canGoBackInSite()) return;
		event.preventDefault();
		router.back();
	}

	useEffect(() => {
		if (!googleClientId) {
			return;
		}

		if (window.google) return;

		const script = document.createElement("script");
		script.src = "https://accounts.google.com/gsi/client";
		script.async = true;
		script.defer = true;

		script.onerror = () => {
			setError(t("googleLoadFailed"));
		};

		document.body.appendChild(script);
	}, [googleClientId, t]);

	async function openGoogleSignIn() {
		invalidateCredentialAttempts();
		const session = captureSession();
		if (!window.google) {
			setError(t("googleLoading"));
			return;
		}

		setError("");
		try {
			saveGoogleOAuthReturnPath(window.sessionStorage, returnTo);
			const response = await fetch(
				`/api/v1/auth/google/state?locale=${encodeURIComponent(locale)}`,
				{ credentials: "include" },
			);
			const data = await response.json();
			if (!mountedRef.current || !isCurrentSession(session)) return;

			if (!response.ok) {
				setError(t("googleStartFailed"));
				return;
			}

			const codeClient = window.google.accounts.oauth2.initCodeClient({
				client_id: data.data.clientId,
				scope: "openid email profile",
				ux_mode: "redirect",
				redirect_uri: data.data.redirectUri,
				state: data.data.state,
			});
			codeClient.requestCode();
		} catch (error) {
			if (mountedRef.current && isCurrentSession(session)) setError(t("googleStartFailed"));
		}
	}

	const loginHref = returnTo ? `/login?returnTo=${encodeURIComponent(returnTo)}` : "/login";
	const card = (
		<div className="relative z-10 flex flex-col bg-slate-900/60 backdrop-blur-md text-slate-100 w-full max-w-md px-8 py-10 sm:py-12 rounded-2xl border border-slate-800/80 shadow-2xl">
			{isModal ? (
				<button type="button" onClick={() => router.back()} aria-label={t("close")} className={closeClass}>&times;</button>
			) : (
				<Link href="/" onClick={closePage} aria-label={t("close")} className={closeClass}>&times;</Link>
			)}

			<div className="mb-6 flex flex-col items-center">
				<Image
					src="/jony.png"
					height={56}
					width={56}
					quality={75}
					alt={t("logoAlt")}
					className="h-14 w-14 rounded-2xl"
				/>
				<h1 id="auth-signup-title" className="mt-4 text-2xl font-bold text-white">{t("signup")}</h1>
				<p className="mt-1 text-center text-sm text-slate-400">{t("signupSubtitle")} 🚀</p>
			</div>

			<GoogleSignInButton
				onClick={openGoogleSignIn}
				disabled={!googleClientId}
				text={t("googleSignup")}
			/>

			{(error || !googleClientId) && (
				<div role="alert" className="mt-4 rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-400">{error || t("googleUnavailable")}</div>
			)}
			<button type="button" onClick={() => setShowAppleNotice(true)} className="mt-5 inline-flex min-h-12 cursor-pointer items-center justify-center gap-3 rounded-xl border border-slate-700 px-4 py-3 text-sm font-semibold transition hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-blue-500">
				<svg aria-hidden="true" viewBox="7 4 12 15" className="h-5 w-5 shrink-0" fill="currentColor">
					<path d="M17.05 12.54c.02 2.03 1.78 2.71 1.8 2.72-.02.05-.28.98-.93 1.94-.56.84-1.15 1.68-2.08 1.7-.91.02-1.2-.54-2.24-.54s-1.37.52-2.23.56c-.89.03-1.57-.91-2.14-1.74-1.17-1.69-2.06-4.78-.86-6.87a3.32 3.32 0 0 1 2.82-1.71c.87-.02 1.69.6 2.23.6.53 0 1.54-.74 2.6-.63.44.02 1.68.18 2.47 1.34-.06.04-1.47.86-1.44 2.63ZM15.45 6.4c.47-.58.8-1.37.71-2.17-.69.03-1.52.46-2.01 1.04-.44.5-.83 1.31-.72 2.08.77.06 1.56-.39 2.02-.95Z" />
				</svg>
				{t("appleContinue")}
			</button>
			{showAppleNotice && <p role="status" className="mt-2 text-center text-sm text-slate-400">{t("appleComingSoon")}</p>}
			<p className="mt-8 text-center text-sm text-slate-400">
				{t("hasAccount")}{" "}
				{isModal ? (
					// Swap the popup in place, so closing it still returns to the page underneath.
					<Link href={loginHref} replace className="font-semibold text-blue-400 hover:underline">{t("login")}</Link>
				) : (
					// A full load keeps the sign-in page as a page instead of opening the popup over this one.
					<a href={getPathname({ href: returnTo ? { pathname: "/login", query: { returnTo } } : "/login", locale })} className="font-semibold text-blue-400 hover:underline">{t("login")}</a>
				)}
			</p>
		</div>
	);

	if (isModal) return <AuthModal onClose={() => router.back()} labelledBy="auth-signup-title">{card}</AuthModal>;
	return (
		<div className="relative min-h-[calc(100vh-80px)] flex items-center justify-center bg-slate-950 px-4 overflow-hidden">
			<AuthOverlay>{card}</AuthOverlay>
		</div>
	);
}

export default SignUpForm;
