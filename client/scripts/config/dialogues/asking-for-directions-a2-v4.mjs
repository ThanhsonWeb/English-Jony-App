// A2 v4 directions course. Reuses the Asking for Directions images;
// audio lives in its own folder.
export default {
	courseId: "asking-for-directions-a2-v4",
	contentType: "dialogue",
	level: "a2",
	a2ContentRulesVersion: 4,
	title: "Hỏi đường",
	description: "Học cách hỏi và chỉ đường qua những tình huống thực tế.",
	localized: {
		description: {
			vi: "Học cách hỏi và chỉ đường qua những tình huống thực tế.",
			en: "Learn to ask for and give directions in everyday situations.",
		},
	},
	characters: ["Ben", "Emma"],
	dialogues: [
		{
			dialogueId: "finding-the-bus-stop",
			title: "Tìm trạm xe buýt",
			thumbnail: "/dialogue/asking-for-directions/thumbnails/finding-the-bus-stop.webp",
			scene: "/dialogue/asking-for-directions/finding-the-bus-stop/bg.webp",
			situation:
				"Ben bị lạc và phải đến trung tâm trước giờ học. Emma chỉ Ben bắt đúng xe buýt.",
		},
		{
			dialogueId: "going-to-the-supermarket",
			title: "Đi đến siêu thị",
			thumbnail: "/dialogue/asking-for-directions/thumbnails/going-to-the-supermarket.webp",
			scene: "/dialogue/asking-for-directions/going-to-the-supermarket/bg.webp",
			situation:
				"Ben gặp lại Emma khi cần mua đồ ăn tối. Emma chỉ đường đến siêu thị còn mở cửa.",
		},
		{
			dialogueId: "finding-the-train-station",
			title: "Tìm ga tàu",
			thumbnail: "/dialogue/asking-for-directions/thumbnails/finding-the-train-station.webp",
			scene: "/dialogue/asking-for-directions/finding-the-train-station/bg.webp",
			situation:
				"Ben đi thăm người họ hàng ở Lakeside nhưng thấy nhà ga rối quá. Emma giúp mua vé và tìm sân ga.",
		},
		{
			dialogueId: "finding-a-cafe",
			title: "Tìm quán cà phê",
			thumbnail: "/dialogue/asking-for-directions/thumbnails/finding-a-cafe.webp",
			scene: "/dialogue/asking-for-directions/finding-a-cafe/bg-ben.webp",
			situation:
				"Trời tối, Ben đi quá quán cà phê và gọi cho Emma. Emma chỉ đường quay lại và đã gọi sẵn đồ uống.",
		},
	],
};
