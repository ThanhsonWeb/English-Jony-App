// Detective Conan – Season 1 course on the A2 v4 rules.
import theRollerCoaster from "../stories/conan-season-1-a2-v4/the-roller-coaster.json";
import theMenInBlack from "../stories/conan-season-1-a2-v4/the-men-in-black.json";
import aSmallBody from "../stories/conan-season-1-a2-v4/a-small-body.json";
import aBoyNamedConan from "../stories/conan-season-1-a2-v4/a-boy-named-conan.json";
import courseConfig from "@/scripts/config/anime/conan-season-1-a2-v4.mjs";
import { conanSeason1Media } from "../stories/conan-season-1/media";
import { buildGeneratedDialogue } from "../helpers/buildDialogue";

const lessonDrafts = [theRollerCoaster, theMenInBlack, aSmallBody, aBoyNamedConan];

function buildLesson(draft) {
	const media = { ...conanSeason1Media[draft.metadata.dialogueId], scene: draft.metadata.scene };
	const speakers = new Set(draft.dialogue.map((line) => line.speaker));
	const characters = Object.fromEntries(Object.entries(media.characters).filter(([name]) => speakers.has(name)));
	return buildGeneratedDialogue(draft, characters, media);
}

const conanV4Course = {
	id: courseConfig.courseId,
	contentType: "story",
	category: courseConfig.category,
	heroImage: lessonDrafts[0].metadata.scene,
	image: "/stories/conan-season-1/thumbnails/conan-season-1.png",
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

export default conanV4Course;
