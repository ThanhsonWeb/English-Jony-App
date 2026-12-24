// Staged CSP: static hydration/theme scripts and inline styles need unsafe-inline.
// Production has no eval, wildcard hosts, or general https: allowance.
const { mediaOrigin } = require("./media-origin.cjs");

function securityHeaders(development = process.env.NODE_ENV === "development") {
	// Lesson images and audio may come from our media host (Cloudflare R2).
	const media = mediaOrigin();
	const mediaSource = media ? ` ${media}` : "";
	const csp = [
		"default-src 'self'",
		`script-src 'self' 'unsafe-inline'${development ? " 'unsafe-eval'" : ""} https://accounts.google.com/gsi/client https://va.vercel-scripts.com`,
		"style-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/style",
		`img-src 'self' data: blob: https://res.cloudinary.com https://lh3.googleusercontent.com https://lh4.googleusercontent.com https://lh5.googleusercontent.com https://lh6.googleusercontent.com${process.env.NEXT_PUBLIC_A2_R2_MEDIA === "1" ? " https://pub-a0c593a050834420b5faa3e260029a02.r2.dev" : ""}${mediaSource}`,
		"font-src 'self'",
		`connect-src 'self' https://accounts.google.com/gsi/ https://vitals.vercel-insights.com${development ? " ws://localhost:* ws://127.0.0.1:*" : ""}`,
		`media-src 'self' blob: https://api.dictionaryapi.dev https://ssl.gstatic.com${process.env.NEXT_PUBLIC_A2_R2_MEDIA === "1" ? " https://pub-a0c593a050834420b5faa3e260029a02.r2.dev" : ""}${mediaSource}`,
		"frame-src https://accounts.google.com/gsi/",
		"object-src 'none'",
		"base-uri 'self'",
		"form-action 'self'",
		"frame-ancestors 'none'",
	].join("; ");
	return [
		{ key: "Content-Security-Policy", value: csp },
		{ key: "X-Frame-Options", value: "DENY" },
		{ key: "X-Content-Type-Options", value: "nosniff" },
		{ key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
		// Speaking practice records from the microphone; nothing else needs device access.
		{ key: "Permissions-Policy", value: "camera=(), microphone=(self), geolocation=(), payment=(), usb=()" },
	];
}

module.exports = { securityHeaders };
