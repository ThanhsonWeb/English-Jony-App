// A2 v4 A Little Lie course. Reuses the A Little Lie story images;
// audio lives in its own folder.
export default {
	courseId: "a-little-lie-a2-v4",
	contentType: "story",
	level: "a2",
	a2ContentRulesVersion: 4,
	category: "story-of-life",
	title: "Lời nói dối nhỏ",
	description: "Noah học được rằng nói thật và nhận lỗi quan trọng hơn che giấu.",
	localized: { description: {"vi":"Noah học được rằng nói thật và nhận lỗi quan trọng hơn che giấu.","en":"Noah learns that telling the truth matters more than hiding a mistake."} },
	characters: ["Noah", "Mom"],
	voiceIds: { Noah: "HJdgjMBpPzwZ2VRzSTbw", Mom: "LOM9LeWY0TSi7lJaGWjz" },
	dialogues: [
		{ dialogueId: "the-broken-window", title: "Ô cửa sổ bị vỡ", thumbnail: "/stories/a-little-lie/thumbnails/the-broken-window.webp", situation: "Noah kicks the ball too hard and breaks a window. Mom hears it, but he is not ready to tell." },
		{ dialogueId: "a-little-lie", title: "Lời nói dối nhỏ", thumbnail: "/stories/a-little-lie/thumbnails/a-little-lie.webp", situation: "Mom finds the broken window and asks him directly. Noah denies it because he is scared." },
		{ dialogueId: "the-heavy-feeling", title: "Cảm giác day dứt", thumbnail: "/stories/a-little-lie/thumbnails/the-heavy-feeling.webp", situation: "Noah cannot eat at dinner. Seeing Mom worry about the window, he wants to speak up." },
		{ dialogueId: "telling-the-truth", title: "Nói ra sự thật", thumbnail: "/stories/a-little-lie/thumbnails/telling-the-truth.webp", situation: "Noah confesses. Mom is sad about the lie but calls him brave, and they plan how to make it right." },
	],
};
