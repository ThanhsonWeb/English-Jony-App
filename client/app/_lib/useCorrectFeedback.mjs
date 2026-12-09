"use client";

import { useEffect, useRef, useState } from "react";

export function useCorrectFeedback(onAdvance) {
	const [pending, setPending] = useState(null);
	const pendingRef = useRef(null);
	const advanceRef = useRef(onAdvance);
	useEffect(() => { advanceRef.current = onAdvance; }, [onAdvance]);
	function advance() {
		const next = pendingRef.current;
		if (!next) return;
		pendingRef.current = null;
		setPending(null);
		advanceRef.current(next);
	}
	function start(next) {
		pendingRef.current = next;
		setPending(next);
	}
	useEffect(() => {
		if (!pending) return;
		const timer = setTimeout(advance, 1500);
		function onKey(event) {
			if (event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
			if (event.key === "Enter" || event.code === "Space") { event.preventDefault(); event.stopImmediatePropagation(); advance(); }
		}
		window.addEventListener("keydown", onKey, true);
		return () => { clearTimeout(timer); window.removeEventListener("keydown", onKey, true); };
	}, [pending]);
	return { pending: Boolean(pending), start, advance };
}
