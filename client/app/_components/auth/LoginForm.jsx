"use client";

import { useAuth } from "@/app/_contexts/AuthContext";
import Image from "next/image";
import { Link, getPathname, useRouter } from "@/i18n/navigation";
import { useSearchParams } from "next/navigation";
import { useState, useEffect, useRef } from "react";
import { useLocale, useTranslations } from "next-intl";
import { loginWithPassword } from "@/app/_lib/passwordLogin.mjs";
import GoogleSignInButton from "@/app/_components/GoogleSignInButton";
import AuthOverlay from "@/app/_components/AuthOverlay";
import AuthModal from "@/app/_components/auth/AuthModal";
import { previousPagePath } from "@/app/_lib/previousPagePath.mjs";
import {
	getSafeAuthReturnPath,
	saveGoogleOAuthReturnPath,
} from "@/app/_lib/authReturnPath.mjs";
import { localizedValidityProps } from "@/app/_lib/fieldValidity.mjs";

// variant "page": the full /login page (direct visit, reload, Google error return).
// variant "modal": the same form over the page the visitor came from (in-app navigation to /login).
function LoginForm({ variant = "page" }) {
	const isModal = variant === "modal";
	const t = useTranslations("Auth");
	const { beginCredentialAttempt, isCurrentCredentialAttempt, commitCredentialAttempt,
		cancelCredentialAttempt, discardCredentialAttempt, invalidateCredentialAttempts,
		captureSession, isCurrentSession } = useAuth();
	const attemptRef = useRef(null);
	const mountedRef = useRef(false);
	useEffect(() => {
		mountedRef.current = true;
		return () => { mountedRef.current = false; cancelCredentialAttempt(attemptRef.current); };
	}, [cancelCredentialAttempt]);
	const googleClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
	const locale = useLocale();
	const searchParams = useSearchParams();
	const requestedReturn = getSafeAuthReturnPath(searchParams.get("returnTo"));
	// In the popup, signing in returns to the page underneath unless a return path was given.
	const [pageUnderneath] = useState(() => (isModal && typeof window !== "undefined" ? getSafeAuthReturnPath(previousPagePath()) : null));
	const returnTo = requestedReturn ?? pageUnderneath;
	const authError = searchParams.get("error");
	const callbackError =
		authError === "google_account_conflict"
			? t("googleAccountConflict")
			: authError === "google_session_failed"
				? t("googleSessionFailed")
				: authError === "google_oauth_failed"
					? t("googleOAuthFailed")
					: "";

	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");
	const [showPassword, setShowPassword] = useState(false);
	const [loading, setIsLoading] = useState(false);
	const [error, setError] = useState("");

	const router = useRouter();
	const validityProps = localizedValidityProps(t, locale);

	// load Google Sign-In system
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

	async function handleSubmit(e) {
		e.preventDefault();
		const attempt = beginCredentialAttempt();
		attemptRef.current = attempt;
		let succeeded = false;
		try {
			setIsLoading(true);
			setError("");
			const result = await loginWithPassword({ email, password }, t, attempt);
			if (!isCurrentCredentialAttempt(attempt)) return;
			if (result.error) {
				setError(result.error);
				return;
			}
			if (!commitCredentialAttempt(attempt, result)) {
				setError(t("loginFailed"));
				return;
			}
			succeeded = true;
			// The popup closes onto the page underneath, which now shows the signed-in view.
			if (isModal && (!requestedReturn || requestedReturn === pageUnderneath)) router.back();
			else router.push(returnTo || "/wordlist");
		} catch (error) {
			if (isCurrentCredentialAttempt(attempt)) setError(t("loginFailed"));
		} finally {
			if (!succeeded) {
				cancelCredentialAttempt(attempt);
				discardCredentialAttempt(attempt.id);
				if (mountedRef.current && attemptRef.current === attempt) setIsLoading(false);
			}
		}
	}
	function closeModal() {
		cancelCredentialAttempt(attemptRef.current);
		router.back();
	}

	const form = (
		<form
			method="post" // A submit before hydration must not put the password in the URL.
			onSubmit={handleSubmit}
			className="relative z-10 flex w-full max-w-md flex-col rounded-3xl border border-slate-800/80 bg-slate-900/80 p-6 text-slate-100 shadow-2xl backdrop-blur-xl sm:p-8"
		>
			{/* Close Button */}
			{isModal ? (
				<button type="button" onClick={closeModal} aria-label={t("close")} className="absolute top-3 right-3 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full text-3xl leading-none text-slate-400 outline-none transition hover:text-white focus-visible:text-white">&times;</button>
			) : (
				<Link
					href={returnTo || "/"}
					onClick={() => cancelCredentialAttempt(attemptRef.current)}
					aria-label={t("close")}
					className="absolute top-3 right-3 flex h-11 w-11 items-center justify-center rounded-full text-3xl leading-none text-slate-400 outline-none transition hover:text-white focus-visible:text-white"
				>
					&times;
				</Link>
			)}

			{/* Logo + Title */}
			<div className="mb-6 flex flex-col items-center">
				<Image
					src="/jony.png"
					height={56}
					width={56}
					quality={75}
					priority
					alt={t("logoAlt")}
					className="h-14 w-14 rounded-2xl"
				/>

				<h1 id="auth-login-title" className="mt-4 text-2xl font-bold text-white">{t("login")}</h1>

				<p className="mt-1 text-sm text-slate-400">
					{t("loginSubtitle")} 🚀
				</p>
			</div>

			{/* Google */}
			<GoogleSignInButton
				onClick={openGoogleSignIn}
				disabled={!googleClientId}
				text={t("googleLogin")}
			/>

			{/* Divider */}
			<div className="my-6 flex items-center gap-4">
				<div className="h-px flex-1 bg-slate-800" />
				<span className="text-xs font-medium text-slate-500 dark:text-secondary">{t("or")}</span>
				<div className="h-px flex-1 bg-slate-800" />
			</div>

			{/* Error */}
			{(error || callbackError || !googleClientId) && (
				<div role="alert" className="mb-4 rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-400">
					{error ||
						callbackError ||
						t("googleUnavailable")}
				</div>
			)}

			{/* Email */}
			<div className="mb-4 flex flex-col gap-1.5">
				<label htmlFor="login-email" className="text-sm font-medium text-slate-300">{t("email")}</label>

				<input
					id="login-email"
					name="email"
					autoComplete="username"
					type="email"
					value={email}
					onChange={(e) => setEmail(e.target.value)}
					placeholder={t("emailPlaceholder")}
					{...validityProps}
					className="w-full rounded-xl border border-slate-700/80 bg-slate-950/60 px-4 py-3.5 text-slate-100 placeholder:text-slate-600 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/10"
					required
				/>
			</div>

			{/* Password */}
			<div className="flex flex-col gap-1.5">
				<label htmlFor="login-password" className="text-sm font-medium text-slate-300">
					{t("password")}
				</label>

				<div className="relative">
					<input
						id="login-password"
						name="password"
						autoComplete="current-password"
						type={showPassword ? "text" : "password"}
						value={password}
						onChange={(e) => setPassword(e.target.value)}
						placeholder="••••••••"
						{...validityProps}
						className="w-full rounded-xl border border-slate-700/80 bg-slate-950/60 px-4 py-3.5 pr-12 text-slate-100 placeholder:text-slate-600 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/10"
						required
					/>
					<button
						type="button"
						onClick={() => setShowPassword((visible) => !visible)}
						aria-label={t(showPassword ? "hidePassword" : "showPassword")}
						aria-pressed={showPassword}
						className="absolute inset-y-0 right-0 flex w-11 cursor-pointer items-center justify-center text-slate-400 transition hover:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
					>
						<svg
							aria-hidden="true"
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							strokeWidth="1.8"
							className="h-5 w-5"
						>
							{showPassword ? (
								<>
									<path d="M3 3l18 18" />
									<path d="M10.6 10.6a2 2 0 002.8 2.8" />
									<path d="M9.9 5.2A10.8 10.8 0 0112 5c5 0 8.5 4.2 9.5 7-.4 1.1-1.2 2.3-2.3 3.4M6.2 6.2C4.2 7.5 2.9 9.5 2.5 12c1 2.8 4.5 7 9.5 7 1 0 1.9-.2 2.8-.5" />
								</>
							) : (
								<>
									<path d="M2.5 12s3.5-7 9.5-7 9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7Z" />
									<circle cx="12" cy="12" r="3" />
								</>
							)}
						</svg>
					</button>
				</div>
			</div>

			{/* Submit */}
			<button
				type="submit"
				disabled={loading}
				className="mt-6 cursor-pointer rounded-xl bg-blue-600 px-4 py-3.5 text-base font-semibold text-white shadow-lg shadow-blue-600/20 transition hover:bg-blue-500 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
			>
				{t(loading ? "loggingIn" : "login")}
			</button>

			{/* Signup */}
			<p className="mt-5 text-center text-sm text-slate-400">
				{t("noAccount")}{" "}
				{isModal ? (
					// Swap the popup in place, so closing it still returns to the page underneath.
					<Link href={returnTo ? `/signup?returnTo=${encodeURIComponent(returnTo)}` : "/signup"} replace onClick={() => cancelCredentialAttempt(attemptRef.current)} className="relative inline-flex items-center font-semibold text-blue-400 hover:text-blue-300 hover:underline after:absolute after:left-1/2 after:top-1/2 after:z-10 after:h-11 after:w-11 after:-translate-x-1/2 after:-translate-y-1/2 after:content-[''] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900">
						{t("signup")}
					</Link>
				) : (
					// A full load keeps the sign-up page as a page instead of opening the popup over this one.
					<a href={getPathname({ href: returnTo ? { pathname: "/signup", query: { returnTo } } : "/signup", locale })} className="relative inline-flex items-center font-semibold text-blue-400 hover:text-blue-300 hover:underline after:absolute after:left-1/2 after:top-1/2 after:z-10 after:h-11 after:w-11 after:-translate-x-1/2 after:-translate-y-1/2 after:content-[''] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900">
						{t("signup")}
					</a>
				)}
			</p>
		</form>
	);

	if (isModal) return <AuthModal onClose={closeModal} labelledBy="auth-login-title">{form}</AuthModal>;
	return (
		<div className="relative min-h-[calc(100vh-80px)] flex items-center justify-center bg-slate-950 px-4 overflow-hidden">
			<AuthOverlay>{form}</AuthOverlay>
		</div>
	);
}

export default LoginForm;
