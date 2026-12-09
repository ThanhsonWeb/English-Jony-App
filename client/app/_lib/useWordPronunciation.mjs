"use client";

import { useCallback, useEffect, useRef } from "react";
import { speakWord } from "./vocabulary.mjs";

// Plays a word's audio file when it has one, otherwise the browser voice.
export function useWordPronunciation() {
	const audioRef = useRef(null);
	const timerRef = useRef(null);

	const stop = useCallback(() => {
		clearTimeout(timerRef.current);
		audioRef.current?.pause();
		audioRef.current = null;
		if ("speechSynthesis" in window) window.speechSynthesis.cancel();
	}, []);

	const play = useCallback((word, delay = 0) => {
		if (!word) return;
		stop();
		timerRef.current = setTimeout(() => {
			if (!word.audioUrl) { speakWord(word.english); return; }
			const audio = new Audio(word.audioUrl);
			audioRef.current = audio;
			audio.play().catch(() => { if (audioRef.current === audio) speakWord(word.english); });
		}, delay);
	}, [stop]);

	useEffect(() => stop, [stop]);
	return { play, stop };
}
