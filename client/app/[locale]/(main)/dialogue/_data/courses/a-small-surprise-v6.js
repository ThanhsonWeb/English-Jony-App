// A Small Surprise course built on the A1 v6 rules.
import aSpecialDay from "../stories/a-small-surprise-v6/a-special-day.json";
import aSecretPlan from "../stories/a-small-surprise-v6/a-secret-plan.json";
import theBrokenCake from "../stories/a-small-surprise-v6/the-broken-cake.json";
import theBestGift from "../stories/a-small-surprise-v6/the-best-gift.json";
import courseConfig from "@/scripts/config/stories/a-small-surprise-v6.mjs";
import { aSmallSurpriseMedia } from "../stories/a-small-surprise/media";
import { buildGeneratedDialogue } from "../helpers/buildDialogue";

const lessonDrafts = [aSpecialDay, aSecretPlan, theBrokenCake, theBestGift];

function buildLesson(draft) {
	const media = { ...aSmallSurpriseMedia[draft.metadata.dialogueId], scene: draft.metadata.scene };
	const speakers = new Set(draft.dialogue.map((line) => line.speaker));
	const characters = Object.fromEntries(Object.entries(media.characters).filter(([name]) => speakers.has(name)));
	return buildGeneratedDialogue(draft, characters, media);
}

const surpriseV6Course = {
	id: courseConfig.courseId,
	contentType: "story",
	heroImage: lessonDrafts[0].metadata.scene,
	image: "/stories/a-small-surprise/thumbnails/a-small-surprise.webp",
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

export default surpriseV6Course;
