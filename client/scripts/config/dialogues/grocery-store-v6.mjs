// Test course for the A1 v6 content rules. Reuses the Grocery Store images;
// audio lives in its own folder. Shown only in development (see lessonData.js).
export default {
	courseId: "grocery-store-v6",
	contentType: "dialogue",
	level: "a1",
	a1ContentRulesVersion: 6,
	description: "Bài thử nghiệm luật A1 v6: tìm đồ trong siêu thị.",
	localized: {
		description: {
			vi: "Bài thử nghiệm luật A1 v6: tìm đồ trong siêu thị.",
			en: "A1 v6 rules test: finding items in a grocery store.",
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
				"Ben và Emma đi siêu thị với một danh sách mua sắm. Họ hỏi nhân viên Lee chỗ để sữa và bánh mì, rồi chọn thêm trái cây và ra quầy thanh toán.",
		},
	],
};
