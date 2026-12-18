// A2 v4 park course. Reuses the Walk in the Park images;
// audio lives in its own folder.
export default {
	courseId: "walk-in-the-park-a2-v4",
	contentType: "dialogue",
	level: "a2",
	a2ContentRulesVersion: 4,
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
				"Ben và Emma bất ngờ gặp nhau ở công viên. Trời nóng nên hai bạn đi lối ven hồ cho mát.",
		},
		{
			dialogueId: "talking-about-work",
			title: "Nói về công việc",
			thumbnail: "/dialogue/walk-in-the-park/thumbnails/talking-about-work.webp",
			scene: "/dialogue/walk-in-the-park/talking-about-work/bg.webp",
			situation:
				"Máy pha cà phê hỏng làm Ben có một buổi sáng vất vả. Hai bạn kể chuyện công việc và hẹn đi dạo mỗi tuần.",
		},
		{
			dialogueId: "talking-about-themselves",
			title: "Tìm hiểu về nhau",
			thumbnail: "/dialogue/walk-in-the-park/thumbnails/talking-about-themselves.webp",
			scene: "/dialogue/walk-in-the-park/talking-about-themselves/bg.webp",
			situation:
				"Ben và Emma kể về sở thích hồi nhỏ và bây giờ, rồi rủ nhau tập vẽ bên hồ.",
		},
		{
			dialogueId: "weekend-plans",
			title: "Kế hoạch cuối tuần",
			thumbnail: "/dialogue/walk-in-the-park/thumbnails/weekend-plans.webp",
			scene: "/dialogue/walk-in-the-park/weekend-plans/bg.webp",
			situation:
				"Lúc hoàng hôn bên hồ, Ben và Emma hẹn đi chợ ẩm thực thứ Bảy và tính sẵn phương án khi trời mưa.",
		},
	],
};
