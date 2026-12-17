// Test course for the A1 v6 rules; registered only in development.
import findingItems from "../dialogues/grocery-store-v6/finding-items.json";
import a1Course from "./grocery-store";
import { groceryStoreMedia } from "../dialogues/grocery-store/media";
import { buildGeneratedDialogue } from "../helpers/buildDialogue";

const groceryStoreV6Course = {
	...a1Course,
	id: "grocery-store-v6",
	level: "a1",
	localized: {
		title: findingItems.metadata.localized.courseTitle,
		description: findingItems.metadata.localized.courseDescription,
	},
	dialogues: [
		buildGeneratedDialogue(findingItems, groceryStoreMedia["finding-items"].characters, groceryStoreMedia["finding-items"]),
	],
};

export default groceryStoreV6Course;
