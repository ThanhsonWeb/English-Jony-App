"use client";

import { useParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { ArrowLeft } from "lucide-react";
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
		return (
			<div className="mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-16 text-center">
				<p role="alert" className="text-lg font-semibold text-main">{t("dialogueNotFound")}</p>
				<Link href={dialogue?.dialogue?.length ? `/dialogue/${lessonId}/${dialogueId}` : "/dialogue"} className="inline-flex items-center gap-2 rounded-lg border border-app bg-surface px-4 py-2 font-medium text-main transition hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current">
					<ArrowLeft size={18} aria-hidden="true" />
					{t("back")}
				</Link>
			</div>
		);
	}

	return <SpeakingPractice lessonId={lessonId} dialogueId={dialogueId} lines={dialogue.dialogue} scene={dialogue.scene} characters={dialogue.characters} exercisesHref={dialogue.tasks?.[0] ? `/dialogue/${lessonId}/${dialogueId}/${dialogue.tasks[0].id}` : undefined} dialogueTitle={getLocalizedDialogueValue(dialogue, "title", locale)} onClose={() => router.push(`/dialogue/${lessonId}/${dialogueId}`)} />;
}
