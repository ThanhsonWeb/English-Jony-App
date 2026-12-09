export const THEME_STORAGE_KEY = "studyjony-theme";
// Theme shown last time (guest or account), so the first paint can match it.
// Kept apart so an account theme never overwrites the guest's own choice.
export const LAST_THEME_STORAGE_KEY = "studyjony-last-theme";
export const THEME_VALUES = ["light", "cream", "dark", "black", "system"];

export function getThemePreference(user, guestTheme) {
	if (!user) return guestTheme;
	return THEME_VALUES.includes(user.theme) ? user.theme : "light";
}

// Self-contained so the same function can run before React and during updates.
export function applyTheme(preference) {
	const resolved = preference === "system"
		? (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")
		: preference;
	const root = document.documentElement;
	root.dataset.theme = resolved;
	root.dataset.themePreference = preference;
	root.style.colorScheme = resolved === "dark" || resolved === "black" ? "dark" : "light";
}

export const themeScript = `(() => {
	let preference = "light";
	try {
		const saved = [${JSON.stringify(LAST_THEME_STORAGE_KEY)}, ${JSON.stringify(THEME_STORAGE_KEY)}]
			.map(key => localStorage.getItem(key))
			.find(value => ${JSON.stringify(THEME_VALUES)}.includes(value));
		if (saved) preference = saved;
	} catch {}
	(${applyTheme.toString()})(preference);
})();`;
