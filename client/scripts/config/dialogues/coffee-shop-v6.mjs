// Test course for the A1 v6 content rules. Reuses the Coffee Shop images;
// audio lives in its own folder. Shown only in development (see lessonData.js).
export default {
	courseId: "coffee-shop-v6",
	contentType: "dialogue",
	level: "a1",
	a1ContentRulesVersion: 6,
	description: "Bài thử nghiệm luật A1 v6: gọi đồ uống ở quán cà phê.",
	localized: {
		description: {
			vi: "Bài thử nghiệm luật A1 v6: gọi đồ uống ở quán cà phê.",
			en: "A1 v6 rules test: ordering drinks at a café.",
		},
	},
	characters: ["Ben", "Emma", "Alex"],
	dialogues: [
		{
			dialogueId: "ordering-a-coffee",
			title: "Gọi cà phê",
			thumbnail: "/dialogue/coffee-shop/thumbnails/ordering-a-coffee.webp",
			scene: "/dialogue/coffee-shop/ordering-a-coffee/bg.webp",
			situation:
				"Trời nóng, Ben và Emma vào quán gọi cà phê đá. Quán hết cà phê đá nên hai bạn đổi món, rồi Ben trả tiền.",
		},
	],
};
