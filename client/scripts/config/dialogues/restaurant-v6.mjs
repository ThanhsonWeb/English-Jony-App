// A1 v6 restaurant course. Reuses the Restaurant images;
// audio lives in its own folder.
export default {
	courseId: "restaurant-v6",
	contentType: "dialogue",
	level: "a1",
	a1ContentRulesVersion: 6,
	title: "Nhà hàng",
	description: "Học cách xin bàn, xem thực đơn, gọi món và trò chuyện trong bữa ăn ở nhà hàng.",
	localized: {
		description: {
			vi: "Học cách xin bàn, xem thực đơn, gọi món và trò chuyện trong bữa ăn ở nhà hàng.",
			en: "Learn to get a table, read the menu, order food and chat during a meal.",
		},
	},
	characters: ["Ben", "Emma", "Alex"],
	dialogues: [
		{
			dialogueId: "getting-a-table",
			title: "Xin bàn tại nhà hàng",
			thumbnail: "/dialogue/restaurant/thumbnails/getting-a-table.webp",
			scene: "/dialogue/restaurant/getting-a-table/bg.webp",
			situation:
				"Buổi tối, Ben và Emma đến nhà hàng mà chưa đặt bàn. Alex tìm cho hai người một bàn cạnh cửa sổ.",
		},
		{
			dialogueId: "reading-the-menu",
			title: "Xem thực đơn",
			thumbnail: "/dialogue/restaurant/thumbnails/reading-the-menu.webp",
			scene: "/dialogue/restaurant/reading-the-menu/bg.webp",
			situation:
				"Ben và Emma xem thực đơn, hỏi giá và quyết định gọi hai món ăn chung.",
		},
		{
			dialogueId: "ordering-food",
			title: "Gọi món",
			thumbnail: "/dialogue/restaurant/thumbnails/ordering-food.webp",
			scene: "/dialogue/restaurant/ordering-food/bg.webp",
			situation:
				"Alex đến nhận món. Emma gọi salad, để riêng nước sốt, còn Ben gọi mì Ý nấm.",
		},
		{
			dialogueId: "during-the-meal",
			title: "Trong bữa ăn",
			thumbnail: "/dialogue/restaurant/thumbnails/during-the-meal.webp",
			scene: "/dialogue/restaurant/during-the-meal/bg.webp",
			situation:
				"Ben và Emma đang ăn. Hai bạn nói về món ăn, xin thêm nĩa và nước từ Alex.",
		},
	],
};
