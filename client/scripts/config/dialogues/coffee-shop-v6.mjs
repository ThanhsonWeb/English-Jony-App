// A1 v6 coffee shop course. Reuses the Coffee Shop images;
// audio lives in its own folder.
export default {
	courseId: "coffee-shop-v6",
	contentType: "dialogue",
	level: "a1",
	a1ContentRulesVersion: 6,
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
				"Trời nóng, Ben và Emma vào quán gọi cà phê đá. Quán hết cà phê đá nên hai bạn đổi món, rồi Ben trả tiền.",
		},
		{
			dialogueId: "choosing-a-snack",
			title: "Chọn đồ ăn nhẹ",
			thumbnail: "/dialogue/coffee-shop/thumbnails/choosing-a-snack.webp",
			scene: "/dialogue/coffee-shop/choosing-a-snack/bg.webp",
			situation:
				"Ben và Emma ngồi ở quán cà phê và hơi đói. Hai bạn xem bánh, hỏi nhau loại nào ngon rồi gọi món ăn chung.",
		},
		{
			dialogueId: "asking-about-the-wifi",
			title: "Hỏi mật khẩu Wi-Fi",
			thumbnail: "/dialogue/coffee-shop/thumbnails/asking-about-the-wifi.webp",
			scene: "/dialogue/coffee-shop/asking-about-the-wifi/bg.webp",
			situation:
				"Ben cần Wi-Fi cho điện thoại. Emma chỉ tên mạng và đọc mật khẩu, rồi nhờ Ben gửi ảnh.",
		},
		{
			dialogueId: "fixing-an-order",
			title: "Sửa món đã gọi",
			thumbnail: "/dialogue/coffee-shop/thumbnails/fixing-an-order.webp",
			scene: "/dialogue/coffee-shop/fixing-an-order/bg.webp",
			situation:
				"Ben nhận nhầm đồ uống và nhờ Alex kiểm tra lại. Alex tìm đúng đơn và làm ly latte mới.",
		},
	],
};
