// Test course for the A2 v4 rules; registered only in development.
import orderingACoffee from "../dialogues/coffee-shop-a2-v4/ordering-a-coffee.json";
import a1Course from "./coffee-shop";
import { coffeeShopMedia } from "../dialogues/coffee-shop/media";
import { buildGeneratedDialogue } from "../helpers/buildDialogue";

const characters = {
	...coffeeShopMedia["ordering-a-coffee"].characters,
	Alex: coffeeShopMedia["fixing-an-order"].characters.Alex,
};

const coffeeShopA2V4Course = {
	...a1Course,
	id: "coffee-shop-a2-v4",
	level: "a2",
	localized: {
		title: orderingACoffee.metadata.localized.courseTitle,
		description: orderingACoffee.metadata.localized.courseDescription,
	},
	dialogues: [buildGeneratedDialogue(orderingACoffee, characters)],
};

export default coffeeShopA2V4Course;
