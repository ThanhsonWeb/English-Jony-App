// Greetings course built on the A1 v6 rules.
import meetingForTheFirstTime from "../dialogues/greetings-and-introductions-v6/meeting-for-the-first-time.json";
import askingNamesAndCountries from "../dialogues/greetings-and-introductions-v6/asking-names-and-countries.json";
import talkingAboutYourJob from "../dialogues/greetings-and-introductions-v6/talking-about-your-job.json";
import sayingGoodbye from "../dialogues/greetings-and-introductions-v6/saying-goodbye.json";
import courseConfig from "@/scripts/config/dialogues/greetings-and-introductions-v6.mjs";
import { buildGeneratedDialogue } from "../helpers/buildDialogue";

const coverImage = "/dialogue/greetings-and-introductions/thumbnails/greetings-and-introductions.webp";
const characterImages = {
	Emma: "/dialogue/coffee-shop/shared/emma.webp",
	Ben: "/dialogue/coffee-shop/shared/ben.webp",
};

const lessonDrafts = [meetingForTheFirstTime, askingNamesAndCountries, talkingAboutYourJob, sayingGoodbye];

const greetingsV6Course = {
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
	level: "a1",
	duration: "10 phút",
	dialogues: lessonDrafts.map((draft) => buildGeneratedDialogue(draft, characterImages)),
};

export default greetingsV6Course;
