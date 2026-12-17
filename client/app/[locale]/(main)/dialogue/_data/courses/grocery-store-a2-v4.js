// Test course for the A2 v4 rules; registered only in development.
import findingItems from "../dialogues/grocery-store-a2-v4/finding-items.json";
import a1Course from "./grocery-store";
import { groceryStoreMedia } from "../dialogues/grocery-store/media";
import { buildGeneratedDialogue } from "../helpers/buildDialogue";

const groceryStoreA2V4Course = {
	...a1Course,
	id: "grocery-store-a2-v4",
	level: "a2",
	localized: {
		title: findingItems.metadata.localized.courseTitle,
		description: findingItems.metadata.localized.courseDescription,
	},
	dialogues: [
		buildGeneratedDialogue(findingItems, groceryStoreMedia["finding-items"].characters, groceryStoreMedia["finding-items"]),
	],
};

export default groceryStoreA2V4Course;
