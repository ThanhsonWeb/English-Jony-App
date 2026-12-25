import { Analytics } from "@vercel/analytics/next";
import { Inter } from "next/font/google";
import { getLocale } from "next-intl/server";

import "./_styles/globals.css";

import { AuthProvider } from "./_contexts/AuthContext";
import { ThemeProvider } from "./_contexts/ThemeContext";
import { themeScript } from "./_lib/theme.mjs";
import { textSizeScript } from "./_lib/textSize.mjs";

const inter = Inter({
	subsets: ["latin", "vietnamese"],
	display: "swap",
});

export const metadata = {
	title: {
		default: "StudyJony",
		template: "StudyJony | %s",
	},
	description: "Học tiếng Anh cùng StudyJony",
};

// On Android the keyboard shrinks the page, so a bottom-stuck button stays above it.
export const viewport = {
	width: "device-width",
	initialScale: 1,
	interactiveWidget: "resizes-content",
};

export default async function RootLayout({ children }) {
	const locale = await getLocale();
	return (
		<html lang={locale} className={inter.className} suppressHydrationWarning>
			<head>
				{/* Runs before first paint so the page never shows the wrong theme. */}
				<script dangerouslySetInnerHTML={{ __html: themeScript }} />
				<script dangerouslySetInnerHTML={{ __html: textSizeScript }} />
			</head>
			<body className="flex min-h-full flex-col bg-page text-main">
				<AuthProvider>
					<ThemeProvider>
						<Analytics />
						{children}
					</ThemeProvider>
				</AuthProvider>
			</body>
		</html>
	);
}
