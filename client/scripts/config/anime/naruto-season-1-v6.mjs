// Naruto – Season 1 on the A1 v6 rules with short present-tense sentences. Reuses the existing images;
// audio lives in its own folder.
export default {
	courseId: "naruto-season-1-v6",
	contentType: "story",
	level: "a1",
	a1ContentRulesVersion: 6,
	category: "anime",
	title: "Naruto – Mùa 1",
	description: "Naruto từ cậu bé cô đơn trở thành ninja và học cách làm việc cùng đội.",
	localized: { description: {"vi":"Naruto từ cậu bé cô đơn trở thành ninja và học cách làm việc cùng đội.","en":"Naruto goes from a lonely boy to a ninja and learns to work in a team."} },
	characters: ["Iruka","Naruto","Mizuki","Konohamaru"],
	voiceIds: {"Iruka":"oflxQzyUUjpgLlEYlSq2","Naruto":"HJdgjMBpPzwZ2VRzSTbw","Mizuki":"oF10V53nXu6mNLtJLgko","Konohamaru":"HJdgjMBpPzwZ2VRzSTbw"},
	dialogues: [
		{ dialogueId: "the-lonely-boy", title: "Cậu bé cô đơn", thumbnail: "/stories/naruto-season-1/thumbnails/the-lonely-boy.webp", situation: "Naruto sits alone because nobody talks to him. Iruka listens to his dream." },
		{ dialogueId: "the-ninja-test", title: "Bài kiểm tra ninja", thumbnail: "/stories/naruto-season-1/thumbnails/the-ninja-test.webp", situation: "Naruto takes the graduation test, cannot make a good clone and fails." },
		{ dialogueId: "the-forbidden-scroll", title: "Cuộn giấy cấm", thumbnail: "/stories/naruto-season-1/thumbnails/the-forbidden-scroll.webp", situation: "Mizuki tells Naruto to take a forbidden scroll to pass, and to keep it secret." },
		{ dialogueId: "someone-believes-in-him", title: "Người tin tưởng Naruto", thumbnail: "/stories/naruto-season-1/thumbnails/someone-believes-in-him.webp", situation: "Naruto learns Mizuki lied. Iruka protects him, and Naruto beats Mizuki and becomes a ninja." },
		{ dialogueId: "a-new-friend", title: "Người bạn mới", thumbnail: "/stories/naruto-season-1/thumbnails/a-new-friend.webp", situation: "Young Konohamaru admires Naruto's headband and wants to train with him." },
	],
};
