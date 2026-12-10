"use client";

import { useCallback, useEffect, useState } from "react";

// A little longer than the progress bar's 500ms transition.
const FINISH_DELAY = 800;

// Lets the progress bar visibly fill up before the completion screen replaces it.
export function useDelayedFinish(onFinish) {
	const [finishing, setFinishing] = useState(false);
	useEffect(() => {
		if (!finishing) return;
		const timer = setTimeout(() => { setFinishing(false); onFinish(); }, FINISH_DELAY);
		return () => clearTimeout(timer);
	}, [finishing, onFinish]);
	const finish = useCallback(() => setFinishing(true), []);
	return [finishing, finish];
}
