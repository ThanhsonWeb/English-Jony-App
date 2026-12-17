// Greetings course built on the A2 v4 rules.
import meetingForTheFirstTime from "../dialogues/greetings-and-introductions-a2-v4/meeting-for-the-first-time.json";
import askingNamesAndCountries from "../dialogues/greetings-and-introductions-a2-v4/asking-names-and-countries.json";
import talkingAboutYourJob from "../dialogues/greetings-and-introductions-a2-v4/talking-about-your-job.json";
import sayingGoodbye from "../dialogues/greetings-and-introductions-a2-v4/saying-goodbye.json";
import courseConfig from "@/scripts/config/dialogues/greetings-and-introductions-a2-v4.mjs";
import { buildGeneratedDialogue } from "../helpers/buildDialogue";

const coverImage = "/dialogue/greetings-and-introductions/thumbnails/greetings-and-introductions.webp";
const characterImages = {
	Emma: "/dialogue/coffee-shop/shared/emma.webp",
	Ben: "/dialogue/coffee-shop/shared/ben.webp",
};

const lessonDrafts = [meetingForTheFirstTime, askingNamesAndCountries, talkingAboutYourJob, sayingGoodbye];

const greetingsA2V4Course = {
	id: courseConfig.courseId,
	contentType: "dialogue",
	heroImage: lessonDrafts[0].metadata.scene,
	image: coverImage,
	title: courseConfig.title,
	description: courseConfig.description,
	localized: {
		title: lessonDrafts[0].metadata.localized.courseTitle,
		description: lessonDrafts[0].metadata.localized.courseDescription,
	},
	level: "a2",
	duration: "10 phút",
	dialogues: lessonDrafts.map((draft) => buildGeneratedDialogue(draft, characterImages)),
};

export default greetingsA2V4Course;
