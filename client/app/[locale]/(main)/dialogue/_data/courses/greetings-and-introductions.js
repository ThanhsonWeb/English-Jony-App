import meetingForTheFirstTime from "../dialogues/greetings-and-introductions/meeting-for-the-first-time.json";
import askingNamesAndCountries from "../dialogues/greetings-and-introductions/asking-names-and-countries.json";
import talkingAboutYourJob from "../dialogues/greetings-and-introductions/talking-about-your-job.json";
import sayingGoodbye from "../dialogues/greetings-and-introductions/saying-goodbye.json";
import greetingsAndIntroductionsConfig from "@/scripts/config/dialogues/greetings-and-introductions.mjs";
import { buildGeneratedDialogue } from "../helpers/buildDialogue";

const coverImage =
	"/dialogue/greetings-and-introductions/thumbnails/greetings-and-introductions.webp";
const characterImages = {
	Emma: "/dialogue/coffee-shop/shared/emma.webp",
	Ben: "/dialogue/coffee-shop/shared/ben.webp",
};

const lessonDrafts = [
	meetingForTheFirstTime,
	askingNamesAndCountries,
	talkingAboutYourJob,
	sayingGoodbye,
];

const dialogues = lessonDrafts.map((lessonDraft) => {
	const config = greetingsAndIntroductionsConfig.dialogues.find(
		(item) => item.dialogueId === lessonDraft.metadata.dialogueId,
	);

	if (!config) {
		throw new Error(
			`Missing dialogue configuration for ${lessonDraft.metadata.dialogueId}.`,
		);
	}

	return {
		...buildGeneratedDialogue(lessonDraft, characterImages),
		title: config.title,
		description: config.situation,
		thumbnail: config.thumbnail,
		scene: config.scene,
	};
});

const firstLesson = lessonDrafts[0];

const greetingsAndIntroductionsCourse = {
	id: greetingsAndIntroductionsConfig.courseId,
	contentType: "dialogue",
	heroImage: coverImage,
	image: coverImage,
	title: greetingsAndIntroductionsConfig.title,
	description: greetingsAndIntroductionsConfig.description,
	localized: {
		title: firstLesson.metadata.localized.courseTitle,
		description: firstLesson.metadata.localized.courseDescription,
	},
	level: "a1",
	duration: "10 phút",
	dialogues,
};

export default greetingsAndIntroductionsCourse;
