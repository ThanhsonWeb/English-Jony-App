// Shared images live in public/dialogue/at-the-airport-v6.
const images = "/dialogue/at-the-airport-v6";
const characters = (...names) => Object.fromEntries(names.map(name => [name, `${images}/shared/${name.toLowerCase()}.webp`]));

export const atTheAirportA2V4Media = {
	"checking-in": {
		scene: `${images}/checking-in/bg.webp`,
		characters: characters("Ben", "Nina", "Emma"),
	},
	"going-through-security": {
		scene: `${images}/going-through-security/bg.webp`,
		characters: characters("Jack", "Emma", "Ben"),
	},
	"finding-the-gate": {
		scene: `${images}/finding-the-gate/bg.webp`,
		characters: characters("Emma", "Ben", "Sara"),
	},
	"finding-your-seat": {
		scene: `${images}/finding-your-seat/bg.webp`,
		characters: characters("Kate", "Emma", "Ben"),
	},
};
