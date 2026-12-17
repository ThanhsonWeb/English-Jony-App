// Asking for Directions course built on the A2 v4 rules.
import findingTheBusStop from "../dialogues/asking-for-directions-a2-v4/finding-the-bus-stop.json";
import goingToTheSupermarket from "../dialogues/asking-for-directions-a2-v4/going-to-the-supermarket.json";
import findingTheTrainStation from "../dialogues/asking-for-directions-a2-v4/finding-the-train-station.json";
import findingACafe from "../dialogues/asking-for-directions-a2-v4/finding-a-cafe.json";
import courseConfig from "@/scripts/config/dialogues/asking-for-directions-a2-v4.mjs";
import { askingForDirectionsMedia } from "../dialogues/asking-for-directions/media";
import { buildGeneratedDialogue } from "../helpers/buildDialogue";

const lessonDrafts = [findingTheBusStop, goingToTheSupermarket, findingTheTrainStation, findingACafe];

function buildLesson(draft) {
	return buildGeneratedDialogue(draft, askingForDirectionsMedia[draft.metadata.dialogueId].characters);
}

const directionsA2V4Course = {
	id: courseConfig.courseId,
	contentType: "dialogue",
	heroImage: lessonDrafts[0].metadata.scene,
	image: "/dialogue/asking-for-directions/thumbnails/asking-for-direction.webp",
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

export default directionsA2V4Course;
