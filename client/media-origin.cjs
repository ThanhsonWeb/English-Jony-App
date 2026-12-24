// Origin of the lesson media host (Cloudflare R2 behind our own domain), such as
// "https://media.example.com", or "" while media is served from /public.
// Shared by next.config.js and the CSP. A set but invalid value stops the build,
// so a typo cannot ship a site whose images and audio silently break.
function mediaOrigin(value = process.env.NEXT_PUBLIC_MEDIA_BASE_URL) {
	if (!value) return "";
	let url;
	try {
		url = new URL(value);
	} catch {
		throw new Error("NEXT_PUBLIC_MEDIA_BASE_URL must be a full https URL, such as https://media.example.com");
	}
	if (url.protocol !== "https:" || url.username || url.password || (url.pathname !== "/" && url.pathname !== "")) {
		throw new Error("NEXT_PUBLIC_MEDIA_BASE_URL must be an https origin with no path or credentials");
	}
	return url.origin;
}

module.exports = { mediaOrigin };
