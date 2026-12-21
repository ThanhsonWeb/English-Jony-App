import arrivingInChicagoV6Config from "@/scripts/config/dialogues/arriving-in-chicago-v6.mjs";

import followingTheSigns from "../dialogues/arriving-in-chicago-v6/following-the-signs.json";
import baggageClaim from "../dialogues/arriving-in-chicago-v6/baggage-claim.json";
import aMissingBag from "../dialogues/arriving-in-chicago-v6/a-missing-bag.json";
import gettingATaxi from "../dialogues/arriving-in-chicago-v6/getting-a-taxi.json";
import { arrivingInChicagoV6Media } from "../dialogues/arriving-in-chicago-v6/media";
import { buildGeneratedDialogue } from "../helpers/buildDialogue";

function buildCourseDialogue(draft) {
	if (
		arrivingInChicagoV6Config?.courseId !== "arriving-in-chicago-v6" ||
		!Array.isArray(arrivingInChicagoV6Config.dialogues) ||
		!Array.isArray(arrivingInChicagoV6Config.characters)
	) {
		throw new Error("Arriving In Chicago V6 course config is missing or invalid.");
	}

	const dialogueId = draft?.metadata?.dialogueId;
	if (!dialogueId) {
		throw new Error("Arriving In Chicago V6 dialogue is missing metadata.dialogueId.");
	}

	const config = arrivingInChicagoV6Config.dialogues.find(
		(item) => item.dialogueId === dialogueId,
	);
	if (!config) {
		throw new Error(`Missing Arriving In Chicago V6 config for dialogue "${dialogueId}".`);
	}

	const media = arrivingInChicagoV6Media[dialogueId];
	if (!media) {
		throw new Error(`Missing Arriving In Chicago V6 media for dialogue "${dialogueId}".`);
	}

	const speakers = new Set(draft.dialogue.map((line) => line.speaker));
	for (const speaker of speakers) {
		if (!arrivingInChicagoV6Config.characters.includes(speaker)) {
			throw new Error(
				`Unknown Arriving In Chicago V6 character "${speaker}" in dialogue "${dialogueId}".`,
			);
		}

		if (!media.characters[speaker]) {
			throw new Error(
				`Missing Arriving In Chicago V6 image for character "${speaker}" in dialogue "${dialogueId}".`,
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

const arrivingInChicagoV6Course = {
	id: "arriving-in-chicago-v6",
	category: "travel",
	contentType: "dialogue",
	heroImage: followingTheSigns.metadata.scene,
	image: followingTheSigns.metadata.scene,
	title: "Arriving In Chicago V6",
	description: "Ben và Emma vừa đến Chicago. Họ theo biển chỉ dẫn, lấy hành lý, báo mất hành lý và đi taxi về khách sạn.",
	localized: {"title":{"vi":"Đến Chicago","en":"Arriving in Chicago"},"description":{"vi":"Học cách theo biển chỉ dẫn ở sân bay, lấy hành lý, báo mất hành lý và đi taxi về khách sạn bằng những câu tiếng Anh thật dùng được.","en":"Learn real English for following airport signs, collecting your bags, reporting a missing bag and taking a taxi to your hotel."}},
	level: arrivingInChicagoV6Config.level,
	dialogues: [buildCourseDialogue(followingTheSigns), buildCourseDialogue(baggageClaim), buildCourseDialogue(aMissingBag), buildCourseDialogue(gettingATaxi)],
};

export default arrivingInChicagoV6Course;
