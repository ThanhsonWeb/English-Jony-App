import SignUpForm from "@/app/_components/auth/SignupForm";

// In-app navigation to /signup: the form opens over the current page.
export default function SignUpModal() {
	return <SignUpForm variant="modal" />;
}
