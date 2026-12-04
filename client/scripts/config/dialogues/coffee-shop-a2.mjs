import coffeeShop from "./coffee-shop.mjs";

const lessonIds = new Set([
	"ordering-a-coffee",
	"choosing-a-snack",
	"asking-about-the-wifi",
	"fixing-an-order",
]);

const coffeeShopA2 = {
	...coffeeShop,
	courseId: "coffee-shop-a2",
	level: "a2",
	dialogues: coffeeShop.dialogues
		.filter((dialogue) => lessonIds.has(dialogue.dialogueId))
		.map((dialogue) => ({
			...dialogue,
			scene: `/dialogue/coffee-shop/${dialogue.dialogueId}/bg.webp`,
		})),
};

export default coffeeShopA2;
