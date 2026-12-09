"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { createReviewSaveController } from "./reviewSaveController.mjs";
import { mutateVocabulary } from "./vocabularyMutation.mjs";

export function useBackgroundReviewSave(onSaved) {
	const [controller] = useState(() => createReviewSaveController((wordId, input) =>
		mutateVocabulary({ id: wordId, method: "POST", body: input, review: true })));
	useEffect(() => onSaved ? controller.subscribeSaved(onSaved) : undefined, [controller, onSaved]);
	const { pending, failed } = useSyncExternalStore(
		controller.subscribe,
		controller.getSnapshot,
		controller.getSnapshot,
	);
	return { ...controller, pending, failed };
}
