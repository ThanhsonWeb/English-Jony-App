import LoginForm from "@/app/_components/auth/LoginForm";

// Full sign-in page: direct visits, reloads and Google error returns. In-app links open the popup in @modal instead.
export default function LoginPage() {
	return <LoginForm variant="page" />;
}
