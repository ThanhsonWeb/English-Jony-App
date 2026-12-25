"use client";

import { useParams } from "next/navigation";
import { useTranslations } from "next-intl";
import CourseListenPlayer from "@/app/_components/CourseListenPlayer";
import { lessonData } from "../../_data/lessonData";
import { levelPairs } from "../../_data/levelPairs";

export default function CourseListenAllPage() {
	const { lessonId } = useParams();
	const t = useTranslations("DialogueFeature");
	const lesson = lessonData[lessonId];

	if (!lesson?.dialogues.some((item) => item.dialogue?.length > 0)) {
		return <div className="p-8 text-main">{t("courseNotFound")}</div>;
	}

	const levelPair = levelPairs.find((pair) => pair.includes(lessonId) && pair.every((id) => lessonData[id]?.dialogues.some((item) => item.dialogue?.length > 0))) || null;

	return <CourseListenPlayer key={lessonId} lesson={lesson} lessonId={lessonId} levelPair={levelPair} />;
}
