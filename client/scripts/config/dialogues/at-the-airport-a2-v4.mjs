// A2 v4 airport course. A1 and A2 share the images in public/dialogue/at-the-airport-v6;
// audio lives in its own folder.
export default {
	courseId: "at-the-airport-a2-v4",
	contentType: "dialogue",
	category: "travel",
	level: "a2",
	a2ContentRulesVersion: 4,
	description: "Học cách làm thủ tục, qua cửa an ninh, tìm cổng và lên máy bay bằng những câu tiếng Anh thật dùng được.",
	localized: {
		description: {
			vi: "Học cách làm thủ tục, qua cửa an ninh, tìm cổng và lên máy bay bằng những câu tiếng Anh thật dùng được.",
			en: "Learn real English for checking in, going through security, finding your gate and boarding a plane.",
		},
	},
	characters: ["Ben", "Emma", "Nina", "Jack", "Sara", "Kate"],
	// Staff reuse existing ElevenLabs voices; swap an ID here to give someone a new voice.
	voiceIds: { Nina: "xHKaiky3urvwNvwRMmgo", Jack: "s3TPKV1kjDlVtZbl4Ksh", Sara: "ur0MtycxCulNrunXsdLx", Kate: "xHKaiky3urvwNvwRMmgo" },
	dialogues: [
		{
			dialogueId: "checking-in",
			title: "Làm thủ tục và gửi hành lý",
			thumbnail: "/dialogue/at-the-airport-v6/thumbnails/checking-in.webp",
			scene: "/dialogue/at-the-airport-v6/checking-in/bg.webp",
			situation:
				"Ben và Emma đến quầy làm thủ tục. Họ đưa hộ chiếu, gửi một túi lớn và nhận thẻ lên máy bay.",
		},
		{
			dialogueId: "going-through-security",
			title: "Qua cửa an ninh",
			thumbnail: "/dialogue/at-the-airport-v6/thumbnails/going-through-security.webp",
			scene: "/dialogue/at-the-airport-v6/going-through-security/bg.webp",
			situation:
				"Ben và Emma xếp hàng ở cửa an ninh. Nhân viên nhắc họ bỏ đồ vào khay và Ben quên chiếc đồng hồ trong túi.",
		},
		{
			dialogueId: "finding-the-gate",
			title: "Tìm cổng lên máy bay",
			thumbnail: "/dialogue/at-the-airport-v6/thumbnails/finding-the-gate.webp",
			scene: "/dialogue/at-the-airport-v6/finding-the-gate/bg.webp",
			situation:
				"Ben và Emma nhìn bảng chuyến bay nhưng không thấy cổng. Họ hỏi nhân viên quầy thông tin và biết cổng đã đổi.",
		},
		{
			dialogueId: "finding-your-seat",
			title: "Lên máy bay và tìm chỗ ngồi",
			thumbnail: "/dialogue/at-the-airport-v6/thumbnails/finding-your-seat.webp",
			scene: "/dialogue/at-the-airport-v6/finding-your-seat/bg.webp",
			situation:
				"Ben và Emma lên máy bay. Tiếp viên Kate chỉ chỗ ngồi và giúp Ben cất túi lên khoang hành lý.",
		},
	],
};
