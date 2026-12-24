// A1 v6 A Little Lie course. Reuses the A Little Lie story images;
// audio lives in its own folder.
export default {
	courseId: "a-little-lie-v6",
	contentType: "story",
	level: "a1",
	a1ContentRulesVersion: 6,
	category: "story-of-life",
	title: "Lời nói dối nhỏ",
	description: "Noah học được rằng nói thật và nhận lỗi quan trọng hơn che giấu.",
	localized: { description: {"vi":"Noah học được rằng nói thật và nhận lỗi quan trọng hơn che giấu.","en":"Noah learns that telling the truth matters more than hiding a mistake."} },
	characters: ["Noah", "Mom"],
	voiceIds: { Noah: "HJdgjMBpPzwZ2VRzSTbw", Mom: "LOM9LeWY0TSi7lJaGWjz" },
	dialogues: [
		{ dialogueId: "the-broken-window", title: "Ô cửa sổ bị vỡ", thumbnail: "/stories/a-little-lie/thumbnails/the-broken-window.webp", situation: "Noah's ball breaks a window. Mom comes to check, but Noah is too scared to explain." },
		{ dialogueId: "a-little-lie", title: "Lời nói dối nhỏ", thumbnail: "/stories/a-little-lie/thumbnails/a-little-lie.webp", situation: "Mom sees the broken window and asks Noah. He is scared and says he does not know." },
		{ dialogueId: "the-heavy-feeling", title: "Cảm giác day dứt", thumbnail: "/stories/a-little-lie/thumbnails/the-heavy-feeling.webp", situation: "At dinner, Noah sees that Mom is worried. He feels bad and wants to tell her." },
		{ dialogueId: "telling-the-truth", title: "Nói ra sự thật", thumbnail: "/stories/a-little-lie/thumbnails/telling-the-truth.webp", situation: "Noah tells Mom the truth, and they plan how to fix the window together." },
	],
};
