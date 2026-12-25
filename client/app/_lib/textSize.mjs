export const TEXT_SIZE_STORAGE_KEY = "studyjony-text-size";
export const TEXT_SIZE_VALUES = ["medium", "large"];
export const DEFAULT_TEXT_SIZE = "medium";
// Share of the browser's own font size; everything sized in rem follows it.
export const TEXT_SIZE_PERCENT = { medium: 100, large: 112.5 };

export function normalizeTextSize(value) {
	return TEXT_SIZE_VALUES.includes(value) ? value : DEFAULT_TEXT_SIZE;
}

// Self-contained so the same function can run before React and during updates.
export function applyTextSize(size) {
	const percent = { medium: 100, large: 112.5 }[size] ?? 100;
	const root = document.documentElement;
	root.dataset.textSize = size;
	root.style.fontSize = percent === 100 ? "" : percent + "%";
}

export const textSizeScript = `(() => {
	let size = ${JSON.stringify(DEFAULT_TEXT_SIZE)};
	try {
		const saved = localStorage.getItem(${JSON.stringify(TEXT_SIZE_STORAGE_KEY)});
		if (${JSON.stringify(TEXT_SIZE_VALUES)}.includes(saved)) size = saved;
	} catch {}
	(${applyTextSize.toString()})(size);
})();`;
