// Test course for the A2 v4 content rules. Reuses the Grocery Store images;
// audio lives in its own folder. Shown only in development (see lessonData.js).
export default {
	courseId: "grocery-store-a2-v4",
	contentType: "dialogue",
	level: "a2",
	a2ContentRulesVersion: 4,
	description: "Bài thử nghiệm luật A2 v4: mua sắm trong siêu thị.",
	localized: {
		description: {
			vi: "Bài thử nghiệm luật A2 v4: mua sắm trong siêu thị.",
			en: "A2 v4 rules test: shopping in a grocery store.",
		},
	},
	characters: ["Ben", "Emma", "Lee"],
	dialogues: [
		{
			dialogueId: "finding-items",
			title: "Tìm đồ trong siêu thị",
			thumbnail: "/dialogue/grocery-store/thumbnails/finding-items.webp",
			scene: "/dialogue/grocery-store/finding-items/bg.webp",
			situation:
				"Ben và Emma mua đồ cho bữa tối. Họ hỏi Lee về bánh mì, so sánh dâu tây với táo rồi ra quầy thanh toán và hẹn nấu ăn cùng nhau.",
		},
	],
};
