import { a2LocalFallback } from "./dialogue/a2R2Media.mjs";

// Lesson images and audio can be served from our media host (Cloudflare R2) instead of /public,
// which keeps the Git repository and the Vercel build small as courses are added.
//
// Two switches, both needed:
// - NEXT_PUBLIC_MEDIA_BASE_URL: the media host, e.g. https://media.example.com (unset = everything local);
// - REMOTE_MEDIA_FOLDERS: course folders whose files are already uploaded, e.g. "dialogue/restaurant-v6".
// Courses move one folder at a time; anything not listed keeps its /public path.
export const REMOTE_MEDIA_FOLDERS = new Set(["dialogue/restaurant", "dialogue/restaurant-v6"]);

// Only real media files under the lesson folders; page links like "/dialogue/x" never change.
const MEDIA_FILE = /^\/(dialogue|stories)\/([^/?#]+)\/[^?#]+\.(?:webp|png|jpe?g|gif|avif|mp3|m4a|ogg|wav)$/i;

function originOf(value) {
	if (!value) return "";
	try {
		const url = new URL(value);
		return url.protocol === "https:" && !url.username && !url.password ? url.origin : "";
	} catch {
		return "";
	}
}

// Written out in full so Next.js inlines it in the browser bundle. The server's catalogue
// script runs without any environment, so lesson data there always keeps local paths.
const ENV_ORIGIN = originOf(process.env.NEXT_PUBLIC_MEDIA_BASE_URL);

export function remoteMediaUrl(value, { origin = ENV_ORIGIN, folders = REMOTE_MEDIA_FOLDERS } = {}) {
	if (!origin || typeof value !== "string") return value;
	const match = MEDIA_FILE.exec(value);
	return match && folders.has(`${match[1]}/${match[2]}`) ? origin + value : value;
}

// Plain data objects only (also ones made in another JavaScript realm, such as parsed JSON).
function isPlainObject(value) {
	if (!value || typeof value !== "object") return false;
	const proto = Object.getPrototypeOf(value);
	return proto === null || Object.getPrototypeOf(proto) === null;
}

// Rewrites every media path inside lesson data (scenes, characters, audio, thumbnails…).
// With no media host or no moved folder, the data is returned untouched.
export function withRemoteMedia(data, { origin = ENV_ORIGIN, folders = REMOTE_MEDIA_FOLDERS } = {}) {
	if (!origin || !folders.size) return data;
	const visit = (value) => {
		if (typeof value === "string") return remoteMediaUrl(value, { origin, folders });
		if (Array.isArray(value)) return value.map(visit);
		if (isPlainObject(value)) {
			return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, visit(item)]));
		}
		return value;
	};
	return visit(data);
}

// The /public copy of a remote media file, used when the media host cannot be reached.
// Also covers the older R2 trial lesson. Returns null for anything else.
export function mediaFallback(value, origin = ENV_ORIGIN) {
	if (typeof value !== "string") return null;
	if (origin && value.startsWith(`${origin}/`)) {
		const local = value.slice(origin.length);
		if (MEDIA_FILE.test(local)) return local;
	}
	return a2LocalFallback(value);
}
