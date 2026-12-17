// A1 v6 grocery course. Reuses the Grocery Store images;
// audio lives in its own folder.
export default {
	courseId: "grocery-store-v6",
	contentType: "dialogue",
	level: "a1",
	a1ContentRulesVersion: 6,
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
			dialogueId: "making-a-shopping-list",
			title: "Lập danh sách mua sắm",
			thumbnail: "/dialogue/grocery-store/thumbnails/making-a-shopping-list.webp",
			scene: "/dialogue/grocery-store/making-a-shopping-list/bg.webp",
			situation:
				"Ben và Emma kiểm tra tủ lạnh trước khi đi siêu thị. Họ xem nhà còn gì, ghi những món cần mua vào danh sách rồi chuẩn bị ra cửa hàng.",
		},
		{
			dialogueId: "choosing-food",
			title: "Chọn đồ ăn",
			thumbnail: "/dialogue/grocery-store/thumbnails/choosing-food.webp",
			scene: "/dialogue/grocery-store/choosing-food/bg.webp",
			situation:
				"Ben và Emma đứng trước hai loại phô mai trong siêu thị. Họ hỏi giá, chọn loại nhỏ, rồi chọn thêm cà chua tươi và chuẩn bị trả tiền.",
		},
		{
			dialogueId: "finding-items",
			title: "Tìm đồ trong siêu thị",
			thumbnail: "/dialogue/grocery-store/thumbnails/finding-items.webp",
			scene: "/dialogue/grocery-store/finding-items/bg.webp",
			situation:
				"Ben và Emma đi siêu thị với một danh sách mua sắm. Họ hỏi nhân viên Lee chỗ để sữa và bánh mì, rồi chọn thêm trái cây và ra quầy thanh toán.",
		},
		{
			dialogueId: "checking-out",
			title: "Thanh toán",
			thumbnail: "/dialogue/grocery-store/thumbnails/checking-out.webp",
			scene: "/dialogue/grocery-store/checking-out/bg.webp",
			situation:
				"Ben và Emma mang đồ đến quầy thanh toán. Lee cho biết tổng tiền, Ben trả bằng thẻ và họ lấy một cái túi.",
		},
	],
};
