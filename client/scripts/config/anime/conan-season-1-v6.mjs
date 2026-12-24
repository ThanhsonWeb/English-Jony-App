// Detective Conan – Season 1 on the A1 v6 rules with short present-tense sentences. Reuses the existing images;
// audio lives in its own folder.
export default {
	courseId: "conan-season-1-v6",
	contentType: "story",
	level: "a1",
	a1ContentRulesVersion: 6,
	category: "anime",
	title: "Thám tử Conan – Mùa 1",
	description: "Shinichi theo dõi hai kẻ mặc đồ đen, bị teo nhỏ và trở thành cậu bé Conan.",
	localized: { description: {"vi":"Shinichi theo dõi hai kẻ mặc đồ đen, bị teo nhỏ và trở thành cậu bé Conan.","en":"Shinichi follows two men in black, shrinks into a child and becomes Conan."} },
	characters: ["Ran","Shinichi","Vodka","Gin","Conan","Agasa"],
	voiceIds: {"Ran":"ur0MtycxCulNrunXsdLx","Shinichi":"s3TPKV1kjDlVtZbl4Ksh","Vodka":"oF10V53nXu6mNLtJLgko","Gin":"oflxQzyUUjpgLlEYlSq2","Conan":"HJdgjMBpPzwZ2VRzSTbw","Agasa":"oF10V53nXu6mNLtJLgko"},
	dialogues: [
		{ dialogueId: "the-roller-coaster", title: "Tàu lượn bí ẩn", thumbnail: "/stories/conan-season-1/thumbnails/the-roller-coaster.webp", situation: "After a roller coaster ride, Shinichi notices two suspicious men." },
		{ dialogueId: "the-men-in-black", title: "Hai người đàn ông mặc đồ đen", thumbnail: "/stories/conan-season-1/thumbnails/the-men-in-black.webp", situation: "Shinichi secretly follows two men in black, is caught and is forced to take a strange pill." },
		{ dialogueId: "a-small-body", title: "Cơ thể nhỏ bé", thumbnail: "/stories/conan-season-1/thumbnails/a-small-body.webp", situation: "Shinichi wakes up in a child's body and asks Dr. Agasa for help." },
		{ dialogueId: "a-boy-named-conan", title: "Cậu bé tên Conan", thumbnail: "/stories/conan-season-1/thumbnails/a-boy-named-conan.webp", situation: "Ran looks for Shinichi but only meets Conan, and takes him home." },
	],
};
