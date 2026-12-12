"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { createReviewSaveController } from "./reviewSaveController.mjs";
import { mutateVocabulary } from "./vocabularyMutation.mjs";
import { resourceCache } from "./resourceCache.mjs";

export function useBackgroundReviewSave(onSaved) {
	// Each review keeps the account that answered it; mutateVocabulary refuses to send it
	// once another account is active.
	const [controller] = useState(() => createReviewSaveController(
		(wordId, input, owner) => mutateVocabulary({ userId: owner, id: wordId, method: "POST", body: input, review: true }),
		undefined,
		{ getOwner: () => resourceCache.captureActiveSession().userId },
	));
	useEffect(() => onSaved ? controller.subscribeSaved(onSaved) : undefined, [controller, onSaved]);
	// Reviews that ran out of retries go out again when the device is back online.
	useEffect(() => {
		window.addEventListener("online", controller.retryQueued);
		return () => window.removeEventListener("online", controller.retryQueued);
	}, [controller]);
	const { pending, failed } = useSyncExternalStore(
		controller.subscribe,
		controller.getSnapshot,
		controller.getSnapshot,
	);
	// Every queue change also changes the snapshot, so this value is current on each render.
	const queued = controller.getQueuedCount();
	const unsaved = pending > 0 || queued > 0;
	// Leaving now would drop reviews that are still sending or waiting in the queue.
	useEffect(() => {
		if (!unsaved) return;
		function onBeforeUnload(event) { event.preventDefault(); event.returnValue = ""; }
		window.addEventListener("beforeunload", onBeforeUnload);
		return () => window.removeEventListener("beforeunload", onBeforeUnload);
	}, [unsaved]);
	return { ...controller, pending, failed, queued };
}
