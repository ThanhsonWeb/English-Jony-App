// Test course for the A1 v6 rules; registered only in development.
import makingAShoppingList from "../dialogues/grocery-store-v6/making-a-shopping-list.json";
import choosingFood from "../dialogues/grocery-store-v6/choosing-food.json";
import checkingOut from "../dialogues/grocery-store-v6/checking-out.json";
import findingItems from "../dialogues/grocery-store-v6/finding-items.json";
import a1Course from "./grocery-store";
import { groceryStoreMedia } from "../dialogues/grocery-store/media";
import { buildGeneratedDialogue } from "../helpers/buildDialogue";

function buildLesson(draft) {
	const media = groceryStoreMedia[draft.metadata.dialogueId];
	return buildGeneratedDialogue(draft, media.characters, media);
}

const groceryStoreV6Course = {
	...a1Course,
	id: "grocery-store-v6",
	level: "a1",
	localized: {
		title: findingItems.metadata.localized.courseTitle,
		description: findingItems.metadata.localized.courseDescription,
	},
	dialogues: [buildLesson(makingAShoppingList), buildLesson(findingItems), buildLesson(choosingFood), buildLesson(checkingOut)],
};

export default groceryStoreV6Course;
