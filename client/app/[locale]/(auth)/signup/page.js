import { redirect } from "@/i18n/navigation";
import { getSafeAuthReturnPath } from "@/app/_lib/authReturnPath.mjs";

// Google creates the account on first sign-in, so old /signup links go to login.
export default async function SignUpPage({ params, searchParams }) {
	const { locale } = await params;
	const returnTo = getSafeAuthReturnPath((await searchParams).returnTo);
	redirect({ href: returnTo ? { pathname: "/login", query: { returnTo } } : "/login", locale });
}
