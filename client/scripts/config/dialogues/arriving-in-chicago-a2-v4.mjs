// A2 v4 arrival course. A1 and A2 share the images in public/dialogue/arriving-in-chicago-v6;
// audio lives in its own folder.
export default {
	courseId: "arriving-in-chicago-a2-v4",
	contentType: "dialogue",
	category: "travel",
	level: "a2",
	a2ContentRulesVersion: 4,
	description: "Học cách theo biển chỉ dẫn ở sân bay, lấy hành lý, báo mất hành lý và đi taxi về khách sạn bằng những câu tiếng Anh thật dùng được.",
	localized: {
		description: {
			vi: "Học cách theo biển chỉ dẫn ở sân bay, lấy hành lý, báo mất hành lý và đi taxi về khách sạn bằng những câu tiếng Anh thật dùng được.",
			en: "Learn real English for following airport signs, collecting your bags, reporting a missing bag and taking a taxi to your hotel.",
		},
	},
	characters: ["Ben", "Emma", "Mark", "Lisa", "Leo"],
	// Staff reuse existing ElevenLabs voices; swap an ID here to give someone a new voice.
	voiceIds: { Mark: "oflxQzyUUjpgLlEYlSq2", Lisa: "xHKaiky3urvwNvwRMmgo", Leo: "s3TPKV1kjDlVtZbl4Ksh" },
	dialogues: [
		{
			dialogueId: "following-the-signs",
			title: "Theo biển chỉ dẫn",
			thumbnail: "/dialogue/arriving-in-chicago-v6/thumbnails/following-the-signs.webp",
			scene: "/dialogue/arriving-in-chicago-v6/following-the-signs/bg.webp",
			situation:
				"Ben và Emma vừa đáp xuống Chicago. Ben biết rõ sân bay nên dẫn Emma theo biển chỉ dẫn, rồi hỏi nhân viên Mark số băng chuyền hành lý.",
		},
		{
			dialogueId: "baggage-claim",
			title: "Chờ lấy hành lý",
			thumbnail: "/dialogue/arriving-in-chicago-v6/thumbnails/baggage-claim.webp",
			scene: "/dialogue/arriving-in-chicago-v6/baggage-claim/bg.webp",
			situation:
				"Ben và Emma chờ lấy hành lý ở băng chuyền số sáu. Ben kiểm tra thẻ hành lý nhưng vali của anh ấy mãi chưa ra.",
		},
		{
			dialogueId: "a-missing-bag",
			title: "Hành lý bị lạc",
			thumbnail: "/dialogue/arriving-in-chicago-v6/thumbnails/a-missing-bag.webp",
			scene: "/dialogue/arriving-in-chicago-v6/a-missing-bag/bg.webp",
			situation:
				"Vali của Ben không ra. Ben đến quầy hãng hàng không, tả chiếc vali và điền đơn để nhân viên Lisa tìm giúp.",
		},
		{
			dialogueId: "getting-a-taxi",
			title: "Đi taxi về khách sạn",
			thumbnail: "/dialogue/arriving-in-chicago-v6/thumbnails/getting-a-taxi.webp",
			scene: "/dialogue/arriving-in-chicago-v6/getting-a-taxi/bg.webp",
			situation:
				"Ben và Emma ra bãi taxi. Tài xế Leo chở họ vào trung tâm Chicago, nói giá tiền và cho họ xuống trước khách sạn.",
		},
	],
};
