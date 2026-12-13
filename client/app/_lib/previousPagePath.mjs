import { routing } from "@/i18n/routing";

// The site path of the page before the current one in this tab, without a locale prefix ("/en/wordlist" -> "/wordlist").
// Returns null when the browser cannot tell (no Navigation API) or the previous page is not on this site.
// document.referrer cannot be used: it does not change on in-app navigation.
export function previousPagePath(win = globalThis.window) {
	const navigation = win?.navigation;
	const entries = navigation?.entries?.();
	if (!entries || !navigation.currentEntry) return null;
	const previous = entries[navigation.currentEntry.index - 1];
	if (!previous?.url) return null;
	try {
		const url = new URL(previous.url);
		if (url.origin !== win.location.origin) return null;
		const prefix = new RegExp(`^/(${routing.locales.join("|")})(?=/|$)`);
		return url.pathname.replace(prefix, "") || "/";
	} catch {
		return null;
	}
}

// True when going back stays on this site. Without the Navigation API, any earlier history entry counts.
export function canGoBackInSite(win = globalThis.window) {
	if (!win) return false;
	const navigation = win.navigation;
	if (navigation?.entries && navigation.currentEntry) return previousPagePath(win) !== null;
	return win.history.length > 1;
}
