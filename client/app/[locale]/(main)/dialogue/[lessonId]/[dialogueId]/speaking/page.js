"use client";

import { useParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { getLocalizedDialogueValue } from "@/app/_lib/dialogue/localization";
import SpeakingPractice from "@/app/_components/SpeakingPractice";
import { isSpeakingEnabled } from "@/app/_lib/speakingEnabled";
import { lessonData } from "../../../_data/lessonData";

export default function DialogueSpeakingPage() {
	const { lessonId, dialogueId } = useParams();
	const router = useRouter();
	const locale = useLocale();
	const t = useTranslations("DialogueFeature");
	const dialogue = lessonData[lessonId]?.dialogues.find((item) => item.id === dialogueId);

	if (!dialogue?.dialogue?.length || !isSpeakingEnabled(lessonId)) {
		return <div className="p-8 text-white">{t("dialogueNotFound")}</div>;
	}

	return <SpeakingPractice lessonId={lessonId} dialogueId={dialogueId} lines={dialogue.dialogue} scene={dialogue.scene} characters={dialogue.characters} exercisesHref={dialogue.tasks?.[0] ? `/dialogue/${lessonId}/${dialogueId}/${dialogue.tasks[0].id}` : undefined} dialogueTitle={getLocalizedDialogueValue(dialogue, "title", locale)} onClose={() => router.push(`/dialogue/${lessonId}/${dialogueId}`)} />;
}
