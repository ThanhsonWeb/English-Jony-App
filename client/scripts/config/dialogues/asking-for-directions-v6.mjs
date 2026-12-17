// A1 v6 directions course. Reuses the Asking for Directions images;
// audio lives in its own folder.
export default {
	courseId: "asking-for-directions-v6",
	contentType: "dialogue",
	level: "a1",
	a1ContentRulesVersion: 6,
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
				"Ben mới đến thành phố và cần tìm trạm xe buýt. Emma chỉ đường cho Ben.",
		},
		{
			dialogueId: "going-to-the-supermarket",
			title: "Đi đến siêu thị",
			thumbnail: "/dialogue/asking-for-directions/thumbnails/going-to-the-supermarket.webp",
			scene: "/dialogue/asking-for-directions/going-to-the-supermarket/bg.webp",
			situation:
				"Ben gặp lại Emma và hỏi đường đến siêu thị có biển xanh.",
		},
		{
			dialogueId: "finding-the-train-station",
			title: "Tìm ga tàu",
			thumbnail: "/dialogue/asking-for-directions/thumbnails/finding-the-train-station.webp",
			scene: "/dialogue/asking-for-directions/finding-the-train-station/bg.webp",
			situation:
				"Ben đi Lakeside. Emma giúp mua vé và tìm đúng sân ga.",
		},
		{
			dialogueId: "finding-a-cafe",
			title: "Tìm quán cà phê",
			thumbnail: "/dialogue/asking-for-directions/thumbnails/finding-a-cafe.webp",
			scene: "/dialogue/asking-for-directions/finding-a-cafe/bg-ben.webp",
			situation:
				"Buổi tối, Ben gọi cho Emma vì không tìm thấy quán cà phê. Emma đang ở trong quán và chỉ đường qua điện thoại.",
		},
	],
};
