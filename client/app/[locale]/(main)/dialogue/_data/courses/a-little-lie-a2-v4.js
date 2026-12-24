// A Little Lie course built on the A2 v4 rules.
import theBrokenWindow from "../stories/a-little-lie-a2-v4/the-broken-window.json";
import aLittleLie from "../stories/a-little-lie-a2-v4/a-little-lie.json";
import theHeavyFeeling from "../stories/a-little-lie-a2-v4/the-heavy-feeling.json";
import tellingTheTruth from "../stories/a-little-lie-a2-v4/telling-the-truth.json";
import courseConfig from "@/scripts/config/stories/a-little-lie-a2-v4.mjs";
import { aLittleLieMedia } from "../stories/a-little-lie/media";
import { buildGeneratedDialogue } from "../helpers/buildDialogue";

const lessonDrafts = [theBrokenWindow, aLittleLie, theHeavyFeeling, tellingTheTruth];

function buildLesson(draft) {
	const media = { ...aLittleLieMedia[draft.metadata.dialogueId], scene: draft.metadata.scene };
	const speakers = new Set(draft.dialogue.map((line) => line.speaker));
	const characters = Object.fromEntries(Object.entries(media.characters).filter(([name]) => speakers.has(name)));
	return buildGeneratedDialogue(draft, characters, media);
}

const lieA2V4Course = {
	id: courseConfig.courseId,
	contentType: "story",
	heroImage: lessonDrafts[0].metadata.scene,
	image: "/stories/a-little-lie/thumbnails/the-broken-window.webp",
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

export default lieA2V4Course;
