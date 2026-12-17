// Test course for the A2 v4 rules; registered only in development.
import orderingACoffee from "../dialogues/coffee-shop-a2-v4/ordering-a-coffee.json";
import choosingASnack from "../dialogues/coffee-shop-a2-v4/choosing-a-snack.json";
import askingAboutTheWifi from "../dialogues/coffee-shop-a2-v4/asking-about-the-wifi.json";
import fixingAnOrder from "../dialogues/coffee-shop-a2-v4/fixing-an-order.json";
import a1Course from "./coffee-shop";
import { coffeeShopMedia } from "../dialogues/coffee-shop/media";
import { buildGeneratedDialogue } from "../helpers/buildDialogue";

// Each lesson keeps its own background and shows only the people who speak in it.
function buildLesson(draft) {
	const media = coffeeShopMedia[draft.metadata.dialogueId];
	const portraits = { ...media.characters, Alex: coffeeShopMedia["fixing-an-order"].characters.Alex };
	const speakers = new Set(draft.dialogue.map((line) => line.speaker));
	const characters = Object.fromEntries(Object.entries(portraits).filter(([name]) => speakers.has(name)));
	return buildGeneratedDialogue(draft, characters, media);
}

const coffeeShopA2V4Course = {
	...a1Course,
	id: "coffee-shop-a2-v4",
	level: "a2",
	localized: {
		title: orderingACoffee.metadata.localized.courseTitle,
		description: orderingACoffee.metadata.localized.courseDescription,
	},
	dialogues: [buildLesson(orderingACoffee), buildLesson(choosingASnack), buildLesson(askingAboutTheWifi), buildLesson(fixingAnOrder)],
};

export default coffeeShopA2V4Course;
