// Shared images live in public/dialogue/arriving-in-chicago-v6.
const images = "/dialogue/arriving-in-chicago-v6";
const characters = (...names) => Object.fromEntries(names.map(name => [name, `${images}/shared/${name.toLowerCase()}.webp`]));

export const arrivingInChicagoA2V4Media = {
	"following-the-signs": {
		scene: `${images}/following-the-signs/bg.webp`,
		characters: characters("Emma", "Ben", "Mark"),
	},
	"baggage-claim": {
		scene: `${images}/baggage-claim/bg.webp`,
		characters: characters("Emma", "Ben"),
	},
	"a-missing-bag": {
		scene: `${images}/a-missing-bag/bg.webp`,
		characters: characters("Ben", "Lisa", "Emma"),
	},
	"getting-a-taxi": {
		scene: `${images}/getting-a-taxi/bg.webp`,
		characters: characters("Emma", "Ben", "Leo"),
	},
};
