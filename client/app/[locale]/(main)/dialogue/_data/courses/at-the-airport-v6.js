import atTheAirportV6Config from "@/scripts/config/dialogues/at-the-airport-v6.mjs";

import checkingIn from "../dialogues/at-the-airport-v6/checking-in.json";
import goingThroughSecurity from "../dialogues/at-the-airport-v6/going-through-security.json";
import findingTheGate from "../dialogues/at-the-airport-v6/finding-the-gate.json";
import findingYourSeat from "../dialogues/at-the-airport-v6/finding-your-seat.json";
import { atTheAirportV6Media } from "../dialogues/at-the-airport-v6/media";
import { buildGeneratedDialogue } from "../helpers/buildDialogue";

function buildCourseDialogue(draft) {
	if (
		atTheAirportV6Config?.courseId !== "at-the-airport-v6" ||
		!Array.isArray(atTheAirportV6Config.dialogues) ||
		!Array.isArray(atTheAirportV6Config.characters)
	) {
		throw new Error("At The Airport V6 course config is missing or invalid.");
	}

	const dialogueId = draft?.metadata?.dialogueId;
	if (!dialogueId) {
		throw new Error("At The Airport V6 dialogue is missing metadata.dialogueId.");
	}

	const config = atTheAirportV6Config.dialogues.find(
		(item) => item.dialogueId === dialogueId,
	);
	if (!config) {
		throw new Error(`Missing At The Airport V6 config for dialogue "${dialogueId}".`);
	}

	const media = atTheAirportV6Media[dialogueId];
	if (!media) {
		throw new Error(`Missing At The Airport V6 media for dialogue "${dialogueId}".`);
	}

	const speakers = new Set(draft.dialogue.map((line) => line.speaker));
	for (const speaker of speakers) {
		if (!atTheAirportV6Config.characters.includes(speaker)) {
			throw new Error(
				`Unknown At The Airport V6 character "${speaker}" in dialogue "${dialogueId}".`,
			);
		}

		if (!media.characters[speaker]) {
			throw new Error(
				`Missing At The Airport V6 image for character "${speaker}" in dialogue "${dialogueId}".`,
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

const atTheAirportV6Course = {
	id: "at-the-airport-v6",
	category: "travel",
	contentType: "dialogue",
	heroImage: checkingIn.metadata.scene,
	image: checkingIn.metadata.scene,
	title: "At The Airport V6",
	description: "Ben và Emma đến quầy làm thủ tục. Họ đưa hộ chiếu, gửi một túi lớn và nhận thẻ lên máy bay.",
	localized: {"title":{"vi":"Ở sân bay","en":"At the Airport"},"description":{"vi":"Học cách làm thủ tục, qua cửa an ninh, tìm cổng và lên máy bay bằng những câu tiếng Anh thật dùng được.","en":"Learn real English for checking in, going through security, finding your gate and boarding a plane."}},
	level: atTheAirportV6Config.level,
	dialogues: [buildCourseDialogue(checkingIn), buildCourseDialogue(goingThroughSecurity), buildCourseDialogue(findingTheGate), buildCourseDialogue(findingYourSeat)],
};

export default atTheAirportV6Course;
