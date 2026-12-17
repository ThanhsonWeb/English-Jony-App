// Restaurant course built on the A1 v6 rules.
import gettingATable from "../dialogues/restaurant-v6/getting-a-table.json";
import readingTheMenu from "../dialogues/restaurant-v6/reading-the-menu.json";
import orderingFood from "../dialogues/restaurant-v6/ordering-food.json";
import duringTheMeal from "../dialogues/restaurant-v6/during-the-meal.json";
import courseConfig from "@/scripts/config/dialogues/restaurant-v6.mjs";
import { restaurantMedia } from "../dialogues/restaurant/media";
import { buildGeneratedDialogue } from "../helpers/buildDialogue";

const lessonDrafts = [gettingATable, readingTheMenu, orderingFood, duringTheMeal];

// Each lesson keeps its own background and shows only the people who speak in it.
function buildLesson(draft) {
	const media = restaurantMedia[draft.metadata.dialogueId];
	const portraits = { ...restaurantMedia["getting-a-table"].characters, ...media.characters };
	const speakers = new Set(draft.dialogue.map((line) => line.speaker));
	const characters = Object.fromEntries(Object.entries(portraits).filter(([name]) => speakers.has(name)));
	return buildGeneratedDialogue(draft, characters, media);
}

const restaurantV6Course = {
	id: courseConfig.courseId,
	contentType: "dialogue",
	heroImage: lessonDrafts[0].metadata.scene,
	image: "/dialogue/restaurant/thumbnails/restaurant.webp",
	title: courseConfig.title,
	description: courseConfig.description,
	localized: {
		title: lessonDrafts[0].metadata.localized.courseTitle,
		description: lessonDrafts[0].metadata.localized.courseDescription,
	},
	level: "a1",
	duration: "10 phút",
	dialogues: lessonDrafts.map(buildLesson),
};

export default restaurantV6Course;
