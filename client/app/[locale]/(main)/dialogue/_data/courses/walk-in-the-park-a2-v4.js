// Walk in the Park course built on the A2 v4 rules.
import meetingAtThePark from "../dialogues/walk-in-the-park-a2-v4/meeting-at-the-park.json";
import talkingAboutWork from "../dialogues/walk-in-the-park-a2-v4/talking-about-work.json";
import talkingAboutThemselves from "../dialogues/walk-in-the-park-a2-v4/talking-about-themselves.json";
import weekendPlans from "../dialogues/walk-in-the-park-a2-v4/weekend-plans.json";
import courseConfig from "@/scripts/config/dialogues/walk-in-the-park-a2-v4.mjs";
import { walkInTheParkMedia } from "../dialogues/walk-in-the-park/media";
import { buildGeneratedDialogue } from "../helpers/buildDialogue";

const lessonDrafts = [meetingAtThePark, talkingAboutWork, talkingAboutThemselves, weekendPlans];

function buildLesson(draft) {
	return buildGeneratedDialogue(draft, walkInTheParkMedia[draft.metadata.dialogueId].characters);
}

const parkA2V4Course = {
	id: courseConfig.courseId,
	contentType: "dialogue",
	heroImage: lessonDrafts[0].metadata.scene,
	image: "/dialogue/walk-in-the-park/thumbnails/walk-in-the-park.webp",
	title: courseConfig.title,
	description: courseConfig.description,
	localized: {
		title: lessonDrafts[0].metadata.localized.courseTitle,
		description: lessonDrafts[0].metadata.localized.courseDescription,
	},
	level: "a2",
	duration: "10 phút",
	dialogues: lessonDrafts.map(buildLesson),
};

export default parkA2V4Course;
