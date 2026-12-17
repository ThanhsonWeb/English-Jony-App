// Grateful course built on the A1 v6 rules.
import aBusyMorning from "../stories/grateful-v6/a-busy-morning.json";
import aSmallActOfKindness from "../stories/grateful-v6/a-small-act-of-kindness.json";
import sayingThankYou from "../stories/grateful-v6/saying-thank-you.json";
import helpingInReturn from "../stories/grateful-v6/helping-in-return.json";
import courseConfig from "@/scripts/config/stories/grateful-v6.mjs";
import { gratefulMedia } from "../stories/grateful/media";
import { buildGeneratedDialogue } from "../helpers/buildDialogue";

const lessonDrafts = [aBusyMorning, aSmallActOfKindness, sayingThankYou, helpingInReturn];

function buildLesson(draft) {
	const media = gratefulMedia[draft.metadata.dialogueId];
	const speakers = new Set(draft.dialogue.map((line) => line.speaker));
	const characters = Object.fromEntries(Object.entries(media.characters).filter(([name]) => speakers.has(name)));
	return buildGeneratedDialogue(draft, characters, media);
}

const gratefulV6Course = {
	id: courseConfig.courseId,
	contentType: "story",
	heroImage: lessonDrafts[0].metadata.scene,
	image: "/stories/grateful/thumbnails/grateful.webp",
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

export default gratefulV6Course;
