// Ten Minutes a Day course built on the A1 v6 rules.
import theOldBook from "../stories/ten-minutes-a-day-v6/the-old-book.json";
import onlyTenMinutes from "../stories/ten-minutes-a-day-v6/only-ten-minutes.json";
import thePresentation from "../stories/ten-minutes-a-day-v6/the-presentation.json";
import theRealTreasure from "../stories/ten-minutes-a-day-v6/the-real-treasure.json";
import courseConfig from "@/scripts/config/stories/ten-minutes-a-day-v6.mjs";
import { tenMinutesADayMedia } from "../stories/ten-minutes-a-day/media";
import { buildGeneratedDialogue } from "../helpers/buildDialogue";

const lessonDrafts = [theOldBook, onlyTenMinutes, thePresentation, theRealTreasure];

function buildLesson(draft) {
	const media = { ...tenMinutesADayMedia[draft.metadata.dialogueId], scene: draft.metadata.scene };
	const speakers = new Set(draft.dialogue.map((line) => line.speaker));
	const characters = Object.fromEntries(Object.entries(media.characters).filter(([name]) => speakers.has(name)));
	return buildGeneratedDialogue(draft, characters, media);
}

const tenV6Course = {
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
	level: "a1",
	duration: "10 phút",
	dialogues: lessonDrafts.map(buildLesson),
};

export default tenV6Course;
