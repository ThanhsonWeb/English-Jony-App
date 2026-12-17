// A2 v4 Grateful course. Reuses the Grateful story images;
// audio lives in its own folder.
export default {
	courseId: "grateful-a2-v4",
	contentType: "story",
	level: "a2",
	a2ContentRulesVersion: 4,
	category: "story-of-life",
	title: "Biết ơn",
	description: "Lily học cách nói lời cảm ơn với những người giúp mình.",
	localized: { description: {"vi":"Lily học cách nói lời cảm ơn với những người giúp mình.","en":"Lily learns to thank the people who help her."} },
	characters: ["Lily", "Sam", "Mom"],
	dialogues: [
		{ dialogueId: "a-busy-morning", title: "Một buổi sáng bận rộn", thumbnail: "/stories/grateful/thumbnails/a-busy-morning.webp", situation: "Lily wakes up late and rushes to school. Her family helps, but she forgets to say thank you." },
		{ dialogueId: "a-small-act-of-kindness", title: "Một việc tốt nhỏ", thumbnail: "/stories/grateful/thumbnails/a-small-act-of-kindness.webp", situation: "Lily forgets her lunch. Sam shares his sandwiches, and Lily realises she did not thank Mom." },
		{ dialogueId: "saying-thank-you", title: "Nói lời cảm ơn", thumbnail: "/stories/grateful/thumbnails/saying-thank-you.webp", situation: "Back home, Lily talks about her day, says sorry and thanks Mom." },
		{ dialogueId: "helping-in-return", title: "Đáp lại bằng việc tốt", thumbnail: "/stories/grateful/thumbnails/helping-in-return.webp", situation: "In the evening, Lily helps Mom cook, gets Sam to set the table and offers to help with his maths." },
	],
};
