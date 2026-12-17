// Ten Minutes a Day course built on the A2 v4 rules.
import theOldBook from "../stories/ten-minutes-a-day-a2-v4/the-old-book.json";
import onlyTenMinutes from "../stories/ten-minutes-a-day-a2-v4/only-ten-minutes.json";
import thePresentation from "../stories/ten-minutes-a-day-a2-v4/the-presentation.json";
import theRealTreasure from "../stories/ten-minutes-a-day-a2-v4/the-real-treasure.json";
import courseConfig from "@/scripts/config/stories/ten-minutes-a-day-a2-v4.mjs";
import { tenMinutesADayMedia } from "../stories/ten-minutes-a-day/media";
import { buildGeneratedDialogue } from "../helpers/buildDialogue";

const lessonDrafts = [theOldBook, onlyTenMinutes, thePresentation, theRealTreasure];

function buildLesson(draft) {
	const media = { ...tenMinutesADayMedia[draft.metadata.dialogueId], scene: draft.metadata.scene };
	const speakers = new Set(draft.dialogue.map((line) => line.speaker));
	const characters = Object.fromEntries(Object.entries(media.characters).filter(([name]) => speakers.has(name)));
	return buildGeneratedDialogue(draft, characters, media);
}

const tenA2V4Course = {
	id: courseConfig.courseId,
	contentType: "story",
	heroImage: lessonDrafts[0].metadata.scene,
	image: "/stories/ten-minutes-a-day/thumbnails/ten-minutes-a-day.webp",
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

export default tenA2V4Course;
