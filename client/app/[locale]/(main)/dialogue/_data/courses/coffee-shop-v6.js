// Test course for the A1 v6 rules; registered only in development.
import orderingACoffee from "../dialogues/coffee-shop-v6/ordering-a-coffee.json";
import a1Course from "./coffee-shop";
import { coffeeShopMedia } from "../dialogues/coffee-shop/media";
import { buildGeneratedDialogue } from "../helpers/buildDialogue";

const characters = {
	...coffeeShopMedia["ordering-a-coffee"].characters,
	Alex: coffeeShopMedia["fixing-an-order"].characters.Alex,
};

const coffeeShopV6Course = {
	...a1Course,
	id: "coffee-shop-v6",
	level: "a1",
	localized: {
		title: orderingACoffee.metadata.localized.courseTitle,
		description: orderingACoffee.metadata.localized.courseDescription,
	},
	dialogues: [buildGeneratedDialogue(orderingACoffee, characters)],
};

export default coffeeShopV6Course;
