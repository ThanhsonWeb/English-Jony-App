// Name colours shared by the exercise and listening pages: the same speaker always gets the same colour.
// text: follows the theme. onImage: fixed light shade for names drawn over a picture.
const COLORS = {
	teal: { text: "text-teal-700 dark:text-teal-300", onImage: "text-[#5eead4]" },
	amber: { text: "text-amber-700 dark:text-amber-300", onImage: "text-[#fcd34d]" },
	sky: { text: "text-sky-700 dark:text-sky-300", onImage: "text-[#7dd3fc]" },
	rose: { text: "text-rose-700 dark:text-rose-300", onImage: "text-[#fda4af]" },
	violet: { text: "text-violet-700 dark:text-violet-300", onImage: "text-[#c4b5fd]" },
	lime: { text: "text-lime-700 dark:text-lime-300", onImage: "text-[#bef264]" },
	fuchsia: { text: "text-fuchsia-700 dark:text-fuchsia-300", onImage: "text-[#f0abfc]" },
	orange: { text: "text-orange-700 dark:text-orange-300", onImage: "text-[#fdba74]" },
};
const NAMED = { emma: COLORS.teal, ben: COLORS.amber };
const FALLBACK = [COLORS.sky, COLORS.rose, COLORS.violet, COLORS.lime, COLORS.fuchsia, COLORS.orange];

// Colours for a whole course: every speaker gets a different one (emma/ben keep theirs), in order of appearance.
export function buildSpeakerColors(speakers) {
	const map = new Map();
	let next = 0;
	for (const speaker of speakers) {
		const key = String(speaker || "?").toLocaleLowerCase("en");
		if (map.has(key)) continue;
		map.set(key, NAMED[key] || FALLBACK[next++ % FALLBACK.length]);
	}
	return map;
}

export function getSpeakerColor(speaker, colorMap) {
	const key = String(speaker || "?").toLocaleLowerCase("en");
	if (colorMap?.has(key)) return colorMap.get(key);
	const hash = [...key].reduce((total, character) => total + character.charCodeAt(0), 0);
	return NAMED[key] || FALLBACK[hash % FALLBACK.length];
}
