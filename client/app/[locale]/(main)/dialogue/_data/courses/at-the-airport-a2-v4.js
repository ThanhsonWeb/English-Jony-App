import atTheAirportA2V4Config from "@/scripts/config/dialogues/at-the-airport-a2-v4.mjs";

import checkingIn from "../dialogues/at-the-airport-a2-v4/checking-in.json";
import goingThroughSecurity from "../dialogues/at-the-airport-a2-v4/going-through-security.json";
import findingTheGate from "../dialogues/at-the-airport-a2-v4/finding-the-gate.json";
import findingYourSeat from "../dialogues/at-the-airport-a2-v4/finding-your-seat.json";
import { atTheAirportA2V4Media } from "../dialogues/at-the-airport-a2-v4/media";
import { buildGeneratedDialogue } from "../helpers/buildDialogue";

function buildCourseDialogue(draft) {
	if (
		atTheAirportA2V4Config?.courseId !== "at-the-airport-a2-v4" ||
		!Array.isArray(atTheAirportA2V4Config.dialogues) ||
		!Array.isArray(atTheAirportA2V4Config.characters)
	) {
		throw new Error("At The Airport A2 V4 course config is missing or invalid.");
	}

	const dialogueId = draft?.metadata?.dialogueId;
	if (!dialogueId) {
		throw new Error("At The Airport A2 V4 dialogue is missing metadata.dialogueId.");
	}

	const config = atTheAirportA2V4Config.dialogues.find(
		(item) => item.dialogueId === dialogueId,
	);
	if (!config) {
		throw new Error(`Missing At The Airport A2 V4 config for dialogue "${dialogueId}".`);
	}

	const media = atTheAirportA2V4Media[dialogueId];
	if (!media) {
		throw new Error(`Missing At The Airport A2 V4 media for dialogue "${dialogueId}".`);
	}

	const speakers = new Set(draft.dialogue.map((line) => line.speaker));
	for (const speaker of speakers) {
		if (!atTheAirportA2V4Config.characters.includes(speaker)) {
			throw new Error(
				`Unknown At The Airport A2 V4 character "${speaker}" in dialogue "${dialogueId}".`,
			);
		}

		if (!media.characters[speaker]) {
			throw new Error(
				`Missing At The Airport A2 V4 image for character "${speaker}" in dialogue "${dialogueId}".`,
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

const atTheAirportA2V4Course = {
	id: "at-the-airport-a2-v4",
	category: "travel",
	contentType: "dialogue",
	heroImage: checkingIn.metadata.scene,
	image: checkingIn.metadata.scene,
	title: "At The Airport A2 V4",
	description: "Ben và Emma đến quầy làm thủ tục. Họ đưa hộ chiếu, gửi một túi lớn và nhận thẻ lên máy bay.",
	localized: {"title":{"vi":"Ở sân bay","en":"At the Airport"},"description":{"vi":"Học cách làm thủ tục, qua cửa an ninh, tìm cổng và lên máy bay bằng những câu tiếng Anh thật dùng được.","en":"Learn real English for checking in, going through security, finding your gate and boarding a plane."}},
	level: atTheAirportA2V4Config.level,
	dialogues: [buildCourseDialogue(checkingIn), buildCourseDialogue(goingThroughSecurity), buildCourseDialogue(findingTheGate), buildCourseDialogue(findingYourSeat)],
};

export default atTheAirportA2V4Course;
