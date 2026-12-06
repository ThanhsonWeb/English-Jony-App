const coffeeShop = {
	courseId: "coffee-shop",
	contentType: "dialogue",

	level: "a1",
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
			situation:
				"Ben và Emma đến quầy gọi cà phê. Emma giúp Ben chọn đồ uống và Alex nhận order.",
		},
		{
			dialogueId: "choosing-a-snack",
			title: "Chọn đồ ăn nhẹ",
			thumbnail: "/dialogue/coffee-shop/thumbnails/choosing-a-snack.webp",
			situation:
				"Ben và Emma đang ngồi ở quán cà phê. Ben muốn gọi thêm một món ăn nhẹ và hỏi Emma xem món nào nghe ngon hoặc phù hợp.",
		},
		{
			dialogueId: "asking-about-the-wifi",
			title: "Hỏi mật khẩu Wi-Fi",
			thumbnail: "/dialogue/coffee-shop/thumbnails/asking-about-the-wifi.webp",
			situation: "Ben muốn sử dụng Wi-Fi của quán và hỏi Emma cách kết nối.",
		},
		{
			dialogueId: "fixing-an-order",
			title: "Sửa món đã gọi",
			thumbnail: "/dialogue/coffee-shop/thumbnails/fixing-an-order.webp",
			situation:
				"Ben nhận ra đồ uống của mình không đúng và lịch sự nhờ Alex, nhân viên của quán, kiểm tra lại.",
		},
		{
			dialogueId: "paying-at-the-counter",
			title: "Thanh toán tại quầy",
			thumbnail: "/dialogue/coffee-shop/thumbnails/paying-at-the-counter.png",
			situation:
				"Ben thanh toán tại quầy và hỏi Alex về giá tiền và cách thanh toán.",
		},
	],
};

export default coffeeShop;
