// A1 v6 greetings course. Reuses the Greetings images;
// audio lives in its own folder.
export default {
	courseId: "greetings-and-introductions-v6",
	contentType: "dialogue",
	level: "a1",
	a1ContentRulesVersion: 6,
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
				"Emma mới vào lớp tiếng Tây Ban Nha buổi tối. Ben chào đón, hỏi quê và chỉ chỗ ngồi cho Emma.",
		},
		{
			dialogueId: "asking-names-and-countries",
			title: "Hỏi tên và quê quán",
			thumbnail: "/dialogue/greetings-and-introductions/thumbnails/asking-names-and-countries.webp",
			scene: "/dialogue/greetings-and-introductions/asking-names-and-countries/bg-v2.webp",
			situation:
				"Emma làm thẻ tên cho mọi người. Ben và Emma đánh vần tên rồi kể về thành phố của mình.",
		},
		{
			dialogueId: "talking-about-your-job",
			title: "Nói về công việc",
			thumbnail: "/dialogue/greetings-and-introductions/thumbnails/talking-about-your-job.webp",
			scene: "/dialogue/greetings-and-introductions/talking-about-your-job/bg-v2.webp",
			situation:
				"Ben và Emma hỏi nhau làm nghề gì. Emma dạy tiếng Anh, còn Ben làm ở quán cà phê.",
		},
		{
			dialogueId: "saying-goodbye",
			title: "Chào tạm biệt",
			thumbnail: "/dialogue/greetings-and-introductions/thumbnails/saying-goodbye.webp",
			scene: "/dialogue/greetings-and-introductions/saying-goodbye/bg-v2.webp",
			situation:
				"Trời đã muộn. Ben và Emma cảm ơn nhau, hẹn tuần sau gặp lại rồi chào tạm biệt.",
		},
	],
};
