import SignUpForm from "@/app/_components/auth/SignupForm";

// Full sign-up page: direct visits and reloads. In-app links open the popup in @modal instead.
export default function SignUpPage() {
	return <SignUpForm variant="page" />;
}
