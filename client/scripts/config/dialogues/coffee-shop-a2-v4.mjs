// Test course for the A2 v4 content rules. Reuses the Coffee Shop images;
// audio lives in its own folder. Shown only in development (see lessonData.js).
export default {
	courseId: "coffee-shop-a2-v4",
	contentType: "dialogue",
	level: "a2",
	a2ContentRulesVersion: 4,
	description: "Bài thử nghiệm luật A2 v4: gọi đồ uống ở quán cà phê.",
	localized: {
		description: {
			vi: "Bài thử nghiệm luật A2 v4: gọi đồ uống ở quán cà phê.",
			en: "A2 v4 rules test: ordering drinks at a café.",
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
				"Ben và Emma gọi đồ uống buổi sáng. Emma muốn thử món mới nên hỏi Alex về trà đá và nước chanh, còn Ben trả tiền vì lần trước Emma đã trả.",
		},
	],
};
