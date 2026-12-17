// A2 v4 greetings course. Reuses the Greetings images;
// audio lives in its own folder.
export default {
	courseId: "greetings-and-introductions-a2-v4",
	contentType: "dialogue",
	level: "a2",
	a2ContentRulesVersion: 4,
	title: "Giới thiệu bản thân",
	description: "Học cách chào hỏi, giới thiệu bản thân, hỏi những câu đơn giản và chào tạm biệt.",
	localized: {
		description: {
			vi: "Học cách chào hỏi, giới thiệu bản thân, hỏi những câu đơn giản và chào tạm biệt.",
			en: "Learn to greet people, introduce yourself, ask simple questions and say goodbye.",
		},
	},
	characters: ["Emma", "Ben"],
	voiceIds: {
		Emma: "Cy8NxOxWnzsargZaVHUo",
		Ben: "oF10V53nXu6mNLtJLgko",
	},
	dialogues: [
		{
			dialogueId: "meeting-for-the-first-time",
			title: "Gặp nhau lần đầu",
			thumbnail: "/dialogue/greetings-and-introductions/thumbnails/meeting-for-the-first-time.webp",
			scene: "/dialogue/greetings-and-introductions/meeting-for-the-first-time/bg-v2.webp",
			situation:
				"Emma mới vào lớp tiếng Tây Ban Nha buổi tối nên còn hơi ngại. Ben chào đón, trò chuyện và giới thiệu Emma với cả lớp.",
		},
		{
			dialogueId: "asking-names-and-countries",
			title: "Hỏi tên và quê quán",
			thumbnail: "/dialogue/greetings-and-introductions/thumbnails/asking-names-and-countries.webp",
			scene: "/dialogue/greetings-and-introductions/asking-names-and-countries/bg-v2.webp",
			situation:
				"Ben cần điền phiếu đăng ký và nhờ Emma giúp. Hai bạn đánh vần tên rồi kể về Đà Nẵng.",
		},
		{
			dialogueId: "talking-about-your-job",
			title: "Nói về công việc",
			thumbnail: "/dialogue/greetings-and-introductions/thumbnails/talking-about-your-job.webp",
			scene: "/dialogue/greetings-and-introductions/talking-about-your-job/bg-v2.webp",
			situation:
				"Emma mệt sau một ngày dạy dài. Ben và Emma kể về công việc, rồi hẹn gặp ở quán của Ben.",
		},
		{
			dialogueId: "saying-goodbye",
			title: "Chào tạm biệt",
			thumbnail: "/dialogue/greetings-and-introductions/thumbnails/saying-goodbye.webp",
			scene: "/dialogue/greetings-and-introductions/saying-goodbye/bg-v2.webp",
			situation:
				"Buổi tiệc sắp tan. Emma phải về cho kịp xe buýt, hai bạn hẹn thứ Bảy tuần sau rồi chào nhau.",
		},
	],
};
