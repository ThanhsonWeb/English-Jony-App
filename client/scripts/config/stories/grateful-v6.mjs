// A1 v6 Grateful course. Reuses the Grateful story images;
// audio lives in its own folder.
export default {
	courseId: "grateful-v6",
	contentType: "story",
	level: "a1",
	a1ContentRulesVersion: 6,
	category: "story-of-life",
	title: "Biết ơn",
	description: "Lily học cách nói lời cảm ơn với những người giúp mình.",
	localized: { description: {"vi":"Lily học cách nói lời cảm ơn với những người giúp mình.","en":"Lily learns to thank the people who help her."} },
	characters: ["Lily", "Sam", "Mom"],
	dialogues: [
		{ dialogueId: "a-busy-morning", title: "Một buổi sáng bận rộn", thumbnail: "/stories/grateful/thumbnails/a-busy-morning.webp", situation: "Lily is late for school. Mom makes breakfast and finds her bag, but Lily leaves without saying thank you." },
		{ dialogueId: "a-small-act-of-kindness", title: "Một việc tốt nhỏ", thumbnail: "/stories/grateful/thumbnails/a-small-act-of-kindness.webp", situation: "Lily does not have her lunch. Sam shares his sandwiches, and Lily thinks about how Mom helps her." },
		{ dialogueId: "saying-thank-you", title: "Nói lời cảm ơn", thumbnail: "/stories/grateful/thumbnails/saying-thank-you.webp", situation: "Back at home, Lily thanks Sam again and then thanks Mom for breakfast every morning." },
		{ dialogueId: "helping-in-return", title: "Đáp lại bằng việc tốt", thumbnail: "/stories/grateful/thumbnails/helping-in-return.webp", situation: "In the evening, Lily helps Mom cook and offers to help Sam with his homework after dinner." },
	],
};
