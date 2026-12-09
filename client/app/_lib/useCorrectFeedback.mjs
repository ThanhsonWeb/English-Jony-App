"use client";

import { useEffect, useRef, useState } from "react";
import { startCorrectFeedbackTimer } from "./correctFeedbackTimer.mjs";

export function useCorrectFeedback(onAdvance) {
	const [pending, setPending] = useState(null);
	const [secondsLeft, setSecondsLeft] = useState(3);
	const [paused, setPaused] = useState(false);
	const pendingRef = useRef(null);
	const advanceRef = useRef(onAdvance);
	useEffect(() => { advanceRef.current = onAdvance; }, [onAdvance]);
	useEffect(() => {
		const onConfirm = event => setPaused(event.detail === true);
		window.addEventListener("studyjony-review-confirm", onConfirm);
		return () => window.removeEventListener("studyjony-review-confirm", onConfirm);
	}, []);
	function advance() {
		const next = pendingRef.current;
		if (!next) return;
		pendingRef.current = null;
		setPending(null);
		advanceRef.current(next);
	}
	function start(next) {
		pendingRef.current = next;
		setSecondsLeft(3);
		setPending(next);
	}
	useEffect(() => {
		if (!pending || paused) return;
		const cancelTimer = startCorrectFeedbackTimer(setSecondsLeft, advance);
		function onKey(event) {
			if (event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
			if (event.key === "Enter" || event.code === "Space") { event.preventDefault(); event.stopImmediatePropagation(); advance(); }
		}
		window.addEventListener("keydown", onKey, true);
		return () => { cancelTimer(); window.removeEventListener("keydown", onKey, true); };
	}, [pending, paused]);
	return { pending: Boolean(pending), secondsLeft, start, advance };
}
