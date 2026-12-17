// Test course for the A2 v4 rules; registered only in development.
import makingAShoppingList from "../dialogues/grocery-store-a2-v4/making-a-shopping-list.json";
import choosingFood from "../dialogues/grocery-store-a2-v4/choosing-food.json";
import checkingOut from "../dialogues/grocery-store-a2-v4/checking-out.json";
import findingItems from "../dialogues/grocery-store-a2-v4/finding-items.json";
import a1Course from "./grocery-store";
import { groceryStoreMedia } from "../dialogues/grocery-store/media";
import { buildGeneratedDialogue } from "../helpers/buildDialogue";

function buildLesson(draft) {
	const media = groceryStoreMedia[draft.metadata.dialogueId];
	return buildGeneratedDialogue(draft, media.characters, media);
}

const groceryStoreA2V4Course = {
	...a1Course,
	id: "grocery-store-a2-v4",
	level: "a2",
	localized: {
		title: findingItems.metadata.localized.courseTitle,
		description: findingItems.metadata.localized.courseDescription,
	},
	dialogues: [buildLesson(makingAShoppingList), buildLesson(findingItems), buildLesson(choosingFood), buildLesson(checkingOut)],
};

export default groceryStoreA2V4Course;
