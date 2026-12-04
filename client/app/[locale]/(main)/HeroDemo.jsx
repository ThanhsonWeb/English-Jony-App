"use client";

import { useRef, useState } from "react";
import { Pause, Play, Volume2, VolumeX } from "lucide-react";
import styles from "./home.module.css";

export default function HeroDemo({ labels }) {
	const videoRef = useRef(null);
	const [playing, setPlaying] = useState(false);
	const [muted, setMuted] = useState(true);
	const [unavailable, setUnavailable] = useState(false);

	function togglePlayback() {
		const video = videoRef.current;
		if (!video) return;
		if (video.paused) video.play().catch(() => setPlaying(false));
		else video.pause();
	}

	function toggleMute() {
		const video = videoRef.current;
		if (!video) return;
		video.muted = !video.muted;
		setMuted(video.muted);
	}

	return (
		<div className={styles.browserFrame}>
			<div className={styles.browserBar} aria-hidden="true">
				<span className={styles.browserDots}><i /><i /><i /></span>
				<span className={styles.browserAddress}>studyjony.com</span>
			</div>
			<div className={styles.videoArea}>
				<video ref={videoRef} className={styles.heroVideo} src="/videos/hero-demo.mp4" poster="/home/hero.png" autoPlay muted loop playsInline preload="metadata" aria-label={labels.video} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onVolumeChange={(event) => setMuted(event.currentTarget.muted)} onError={() => setUnavailable(true)} />
				{!unavailable && <div className={styles.videoControls}>
					<button type="button" onClick={togglePlayback} aria-label={playing ? labels.pause : labels.play} title={playing ? labels.pause : labels.play}>{playing ? <Pause size={17} /> : <Play size={17} />}</button>
					<button type="button" onClick={toggleMute} aria-label={muted ? labels.unmute : labels.mute} title={muted ? labels.unmute : labels.mute}>{muted ? <VolumeX size={17} /> : <Volume2 size={17} />}</button>
				</div>}
			</div>
		</div>
	);
}
