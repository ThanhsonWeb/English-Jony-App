// A1 v6 park course. Reuses the Walk in the Park images;
// audio lives in its own folder.
export default {
	courseId: "walk-in-the-park-v6",
	contentType: "dialogue",
	level: "a1",
	a1ContentRulesVersion: 6,
	title: "Đi dạo công viên",
	description: "Học cách bắt chuyện, nói về công việc, sở thích và kế hoạch cuối tuần khi đi dạo.",
	localized: {
		description: {
			vi: "Học cách bắt chuyện, nói về công việc, sở thích và kế hoạch cuối tuần khi đi dạo.",
			en: "Learn to start a chat and talk about work, hobbies and weekend plans on a walk.",
		},
	},
	characters: ["Ben", "Emma"],
	dialogues: [
		{
			dialogueId: "meeting-at-the-park",
			title: "Gặp nhau ở công viên",
			thumbnail: "/dialogue/walk-in-the-park/thumbnails/meeting-at-the-park.webp",
			scene: "/dialogue/walk-in-the-park/meeting-at-the-park/bg.webp",
			situation:
				"Ben và Emma tình cờ gặp nhau ở công viên, cùng đi dạo quanh hồ rồi ngồi nghỉ.",
		},
		{
			dialogueId: "talking-about-work",
			title: "Nói về công việc",
			thumbnail: "/dialogue/walk-in-the-park/thumbnails/talking-about-work.webp",
			scene: "/dialogue/walk-in-the-park/talking-about-work/bg.webp",
			situation:
				"Đi dạo sau giờ làm, Ben và Emma kể cho nhau nghe tuần này ở lớp và ở quán cà phê.",
		},
		{
			dialogueId: "talking-about-themselves",
			title: "Tìm hiểu về nhau",
			thumbnail: "/dialogue/walk-in-the-park/thumbnails/talking-about-themselves.webp",
			scene: "/dialogue/walk-in-the-park/talking-about-themselves/bg.webp",
			situation:
				"Ngồi bên hồ, Ben và Emma nói về sở thích lúc rảnh, từ nấu ăn, đọc sách đến chụp ảnh.",
		},
		{
			dialogueId: "weekend-plans",
			title: "Kế hoạch cuối tuần",
			thumbnail: "/dialogue/walk-in-the-park/thumbnails/weekend-plans.webp",
			scene: "/dialogue/walk-in-the-park/weekend-plans/bg.webp",
			situation:
				"Lúc hoàng hôn, Ben và Emma nói về cuối tuần rồi hẹn nhau uống cà phê chiều thứ Bảy.",
		},
	],
};
