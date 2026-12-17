// A2 v4 coffee shop course. Reuses the Coffee Shop images;
// audio lives in its own folder.
export default {
	courseId: "coffee-shop-a2-v4",
	contentType: "dialogue",
	level: "a2",
	a2ContentRulesVersion: 4,
	description: "Học cách gọi đồ uống và giao tiếp trong những tình huống quen thuộc tại quán cà phê.",
	localized: {
		description: {
			vi: "Học cách gọi đồ uống và giao tiếp trong những tình huống quen thuộc tại quán cà phê.",
			en: "Learn to order drinks and talk in everyday coffee shop situations.",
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
		{
			dialogueId: "choosing-a-snack",
			title: "Chọn đồ ăn nhẹ",
			thumbnail: "/dialogue/coffee-shop/thumbnails/choosing-a-snack.webp",
			scene: "/dialogue/coffee-shop/choosing-a-snack/bg.webp",
			situation:
				"Ben ăn trưa ít nên đói. Ben và Emma so sánh các loại bánh, hỏi về bánh không có hạt rồi chọn bánh quy.",
		},
		{
			dialogueId: "asking-about-the-wifi",
			title: "Hỏi mật khẩu Wi-Fi",
			thumbnail: "/dialogue/coffee-shop/thumbnails/asking-about-the-wifi.webp",
			scene: "/dialogue/coffee-shop/asking-about-the-wifi/bg.webp",
			situation:
				"Ben cần gửi bài tập nhưng điện thoại không có sóng. Emma chỉ Wi-Fi của quán, rồi giúp Ben khi mạng chậm.",
		},
		{
			dialogueId: "fixing-an-order",
			title: "Sửa món đã gọi",
			thumbnail: "/dialogue/coffee-shop/thumbnails/fixing-an-order.webp",
			scene: "/dialogue/coffee-shop/fixing-an-order/bg.webp",
			situation:
				"Ben gọi latte nóng nhưng nhận ly đá và có đường. Alex xin lỗi, giải thích và làm lại ly mới.",
		},
	],
};
