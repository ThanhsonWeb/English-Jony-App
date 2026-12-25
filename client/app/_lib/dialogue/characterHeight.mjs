// Height of each character relative to an adult (1 = adult). Unknown names count as adults.
export const CHARACTER_HEIGHTS = {
	// Naruto (the students are about 12, their teachers are adults)
	Kakashi: 1,
	Iruka: 0.98,
	Mizuki: 0.98,
	Naruto: 0.9,
	Sakura: 0.89,
	Sasuke: 0.91,
	Konohamaru: 0.7,
	// Conan
	Conan: 0.7,
	Shinichi: 0.97,
	Ran: 0.92,
	Agasa: 0.92,
	Gin: 1.03,
	Vodka: 1.06,
	// Family stories
	Mom: 0.95,
	Dad: 1.02,
	"Mr. Daniel": 1,
	Noah: 0.8,
	Lily: 0.78,
	Sam: 0.8,
};

// Scale for one character, measured against the tallest character in the same scene,
// so a scene with only kids is not shrunk.
export function getCharacterHeightScale(name, sceneNames = [name]) {
	const heightOf = (n) => CHARACTER_HEIGHTS[n] ?? 1;
	const tallest = Math.max(...sceneNames.map(heightOf), heightOf(name));
	return heightOf(name) / tallest;
}

// Inline style that shrinks a character from its feet so it keeps standing on the floor.
export function getCharacterHeightStyle(name, sceneNames) {
	const scale = getCharacterHeightScale(name, sceneNames);
	return scale >= 0.995 ? {} : { scale, transformOrigin: "bottom" };
}
