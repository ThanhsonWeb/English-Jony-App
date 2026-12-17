// A2 v4 restaurant course. Reuses the Restaurant images;
// audio lives in its own folder.
export default {
	courseId: "restaurant-a2-v4",
	contentType: "dialogue",
	level: "a2",
	a2ContentRulesVersion: 4,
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
				"Ben và Emma đến nhà hàng mà chưa đặt bàn. Trong lúc chờ, hai bạn được xếp một bàn yên tĩnh và Alex giúp Emma đỡ lạnh.",
		},
		{
			dialogueId: "reading-the-menu",
			title: "Xem thực đơn",
			thumbnail: "/dialogue/restaurant/thumbnails/reading-the-menu.webp",
			scene: "/dialogue/restaurant/reading-the-menu/bg.webp",
			situation:
				"Ben đói vì bỏ bữa trưa. Hai bạn so giá các món, còn Emma cần hỏi xem nước sốt có hạt không.",
		},
		{
			dialogueId: "ordering-food",
			title: "Gọi món",
			thumbnail: "/dialogue/restaurant/thumbnails/ordering-food.webp",
			scene: "/dialogue/restaurant/ordering-food/bg.webp",
			situation:
				"Emma hỏi nước sốt có hạt không trước khi gọi. Ben gọi mì Ý ít phô mai và hai ly nước chanh.",
		},
		{
			dialogueId: "during-the-meal",
			title: "Trong bữa ăn",
			thumbnail: "/dialogue/restaurant/thumbnails/during-the-meal.webp",
			scene: "/dialogue/restaurant/during-the-meal/bg.webp",
			situation:
				"Mì của Ben bị nguội nên Alex mang đi hâm lại và tặng món tráng miệng. Hai bạn khen quán phục vụ tốt.",
		},
	],
};
