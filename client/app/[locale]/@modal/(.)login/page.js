import LoginForm from "@/app/_components/auth/LoginForm";

// In-app navigation to /login: the form opens over the current page.
export default function LoginModal() {
	return <LoginForm variant="modal" />;
}
