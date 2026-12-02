import a1Course from "./greetings-and-introductions.js";
import a2Config from "@/scripts/config/dialogues/greetings-and-introductions-a2.mjs";
import meetingForTheFirstTime from "../dialogues/greetings-and-introductions-a2/meeting-for-the-first-time.json";
import askingNamesAndCountries from "../dialogues/greetings-and-introductions-a2/asking-names-and-countries.json";
import talkingAboutYourJob from "../dialogues/greetings-and-introductions-a2/talking-about-your-job.json";
import sayingGoodbye from "../dialogues/greetings-and-introductions-a2/saying-goodbye.json";
import { buildGeneratedDialogue } from "../helpers/buildDialogue";

const lessons = [
	meetingForTheFirstTime,
	askingNamesAndCountries,
	talkingAboutYourJob,
	sayingGoodbye,
];
const characterImages = {
	Emma: "/dialogue/coffee-shop/shared/emma.webp",
	Ben: "/dialogue/coffee-shop/shared/ben.webp",
};

const dialogues = lessons.map((lesson) => {
	const config = a2Config.dialogues.find(
		(item) => item.dialogueId === lesson.metadata.dialogueId,
	);
	if (!config) throw new Error(`Missing A2 dialogue config: ${lesson.metadata.dialogueId}`);
	return {
		...buildGeneratedDialogue(lesson, characterImages),
		title: config.title,
		description: config.situation,
		thumbnail: config.thumbnail,
		scene: config.scene,
	};
});

export default {
	...a1Course,
	id: a2Config.courseId,
	level: "a2",
	dialogues,
};
