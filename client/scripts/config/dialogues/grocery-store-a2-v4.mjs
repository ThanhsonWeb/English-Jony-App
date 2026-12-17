// A2 v4 grocery course. Reuses the Grocery Store images;
// audio lives in its own folder.
export default {
	courseId: "grocery-store-a2-v4",
	contentType: "dialogue",
	level: "a2",
	a2ContentRulesVersion: 4,
	description: "Học cách lập danh sách mua sắm và giao tiếp trong những tình huống quen thuộc tại siêu thị.",
	localized: {
		description: {
			vi: "Học cách lập danh sách mua sắm và giao tiếp trong những tình huống quen thuộc tại siêu thị.",
			en: "Learn to make a shopping list and talk through everyday supermarket situations.",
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
		{
			dialogueId: "making-a-shopping-list",
			title: "Lập danh sách mua sắm",
			thumbnail: "/dialogue/grocery-store/thumbnails/making-a-shopping-list.webp",
			scene: "/dialogue/grocery-store/making-a-shopping-list/bg.webp",
			situation:
				"Ben và Emma chuẩn bị nấu ăn cho bạn bè vào cuối tuần. Họ xem nhà còn gì, ghi danh sách cần mua rồi chuẩn bị đi siêu thị.",
		},
		{
			dialogueId: "choosing-food",
			title: "Chọn đồ ăn",
			thumbnail: "/dialogue/grocery-store/thumbnails/choosing-food.webp",
			scene: "/dialogue/grocery-store/choosing-food/bg.webp",
			situation:
				"Ben và Emma so sánh hai loại phô mai, đọc nhãn rồi chọn cà chua. Emma đi hỏi về bánh mì tươi trong lúc Ben chờ với giỏ hàng.",
		},
		{
			dialogueId: "checking-out",
			title: "Thanh toán",
			thumbnail: "/dialogue/grocery-store/thumbnails/checking-out.webp",
			scene: "/dialogue/grocery-store/checking-out/bg.webp",
			situation:
				"Ben và Emma thanh toán ở quầy. Lee xin lỗi vì hết dầu ô liu, báo tổng tiền, hướng dẫn trả bằng thẻ hoặc điện thoại và nhắc giữ biên lai.",
		},
	],
};
