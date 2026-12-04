import a1Course from "./coffee-shop";
import orderingACoffee from "../dialogues/coffee-shop-a2/ordering-a-coffee.json";
import choosingASnack from "../dialogues/coffee-shop-a2/choosing-a-snack.json";
import askingWifi from "../dialogues/coffee-shop-a2/asking-about-the-wifi.json";
import fixingOrder from "../dialogues/coffee-shop-a2/fixing-an-order.json";
import { coffeeShopMedia } from "../dialogues/coffee-shop/media";
import { buildGeneratedDialogue } from "../helpers/buildDialogue";

const drafts = [orderingACoffee, choosingASnack, askingWifi, fixingOrder];
const coffeeShopA2Course = {
	...a1Course,
	id: "coffee-shop-a2",
	level: "a2",
	localized: {
		title: orderingACoffee.metadata.localized.courseTitle,
		description: orderingACoffee.metadata.localized.courseDescription,
	},
	dialogues: drafts.map((draft) => {
		const media = coffeeShopMedia[draft.metadata.dialogueId];
		if (!media) throw new Error(`Missing Coffee Shop media for ${draft.metadata.dialogueId}`);
		return buildGeneratedDialogue(draft, media.characters);
	}),
};

export default coffeeShopA2Course;
