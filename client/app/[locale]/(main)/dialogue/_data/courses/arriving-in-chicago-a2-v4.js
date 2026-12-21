import arrivingInChicagoA2V4Config from "@/scripts/config/dialogues/arriving-in-chicago-a2-v4.mjs";

import followingTheSigns from "../dialogues/arriving-in-chicago-a2-v4/following-the-signs.json";
import baggageClaim from "../dialogues/arriving-in-chicago-a2-v4/baggage-claim.json";
import aMissingBag from "../dialogues/arriving-in-chicago-a2-v4/a-missing-bag.json";
import gettingATaxi from "../dialogues/arriving-in-chicago-a2-v4/getting-a-taxi.json";
import { arrivingInChicagoA2V4Media } from "../dialogues/arriving-in-chicago-a2-v4/media";
import { buildGeneratedDialogue } from "../helpers/buildDialogue";

function buildCourseDialogue(draft) {
	if (
		arrivingInChicagoA2V4Config?.courseId !== "arriving-in-chicago-a2-v4" ||
		!Array.isArray(arrivingInChicagoA2V4Config.dialogues) ||
		!Array.isArray(arrivingInChicagoA2V4Config.characters)
	) {
		throw new Error("Arriving In Chicago A2 V4 course config is missing or invalid.");
	}

	const dialogueId = draft?.metadata?.dialogueId;
	if (!dialogueId) {
		throw new Error("Arriving In Chicago A2 V4 dialogue is missing metadata.dialogueId.");
	}

	const config = arrivingInChicagoA2V4Config.dialogues.find(
		(item) => item.dialogueId === dialogueId,
	);
	if (!config) {
		throw new Error(`Missing Arriving In Chicago A2 V4 config for dialogue "${dialogueId}".`);
	}

	const media = arrivingInChicagoA2V4Media[dialogueId];
	if (!media) {
		throw new Error(`Missing Arriving In Chicago A2 V4 media for dialogue "${dialogueId}".`);
	}

	const speakers = new Set(draft.dialogue.map((line) => line.speaker));
	for (const speaker of speakers) {
		if (!arrivingInChicagoA2V4Config.characters.includes(speaker)) {
			throw new Error(
				`Unknown Arriving In Chicago A2 V4 character "${speaker}" in dialogue "${dialogueId}".`,
			);
		}

		if (!media.characters[speaker]) {
			throw new Error(
				`Missing Arriving In Chicago A2 V4 image for character "${speaker}" in dialogue "${dialogueId}".`,
			);
		}
	}

	const dialogue = buildGeneratedDialogue(draft, media.characters, media);

	return {
		...dialogue,
		title: config.title?.trim() ?? dialogue.title,
		description: config.situation ?? dialogue.description,
		thumbnail: config.thumbnail ?? dialogue.thumbnail,
	};
}

const arrivingInChicagoA2V4Course = {
	id: "arriving-in-chicago-a2-v4",
	category: "travel",
	contentType: "dialogue",
	heroImage: followingTheSigns.metadata.scene,
	image: followingTheSigns.metadata.scene,
	title: "Arriving In Chicago A2 V4",
	description: "Ben và Emma vừa đến Chicago. Họ theo biển chỉ dẫn, lấy hành lý, báo mất hành lý và đi taxi về khách sạn.",
	localized: {"title":{"vi":"Đến Chicago","en":"Arriving in Chicago"},"description":{"vi":"Học cách theo biển chỉ dẫn ở sân bay, lấy hành lý, báo mất hành lý và đi taxi về khách sạn bằng những câu tiếng Anh thật dùng được.","en":"Learn real English for following airport signs, collecting your bags, reporting a missing bag and taking a taxi to your hotel."}},
	level: arrivingInChicagoA2V4Config.level,
	dialogues: [buildCourseDialogue(followingTheSigns), buildCourseDialogue(baggageClaim), buildCourseDialogue(aMissingBag), buildCourseDialogue(gettingATaxi)],
};

export default arrivingInChicagoA2V4Course;
