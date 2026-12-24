"use client";

import Image from "next/image";
import A2MediaImage from "./A2MediaImage";
import { a2LocalFallback } from "../_lib/dialogue/a2R2Media.mjs";
import {
	CHARACTER_IMAGE_SIZES,
	DIALOGUE_IMAGE_QUALITY,
	SCENE_IMAGE_SIZES,
	preloadDialogueImage,
} from "@/app/_lib/dialogue/preloadImages";
import { Captions, ChevronDown, Languages, Pause, Play } from "lucide-react";
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import useDialoguePlaybackRate from "@/app/_hooks/useDialoguePlaybackRate";
import { createTaskAudioPlayback } from "@/app/_lib/dialogue/taskAudioPlayback.mjs";
import { useAuth } from "@/app/_contexts/AuthContext";
import { findLessonLookup } from "@/app/_lib/dictionary/findLessonLookup";
import DialogueWordPopup from "./DialogueWordPopup";
import renderSubtitleTokens from "./renderSubtitleTokens";
import {
	PLAYBACK_RATES,
	saveDialoguePlaybackRate,
} from "@/app/_lib/dialogue/playbackRate.mjs";

const TaskAudioScene = forwardRef(function TaskAudioScene({ task, autoPlay = false, lessonId, dialogueId, dialogueLine }, ref) {
	const t = useTranslations("DialogueFeature");
	const { user } = useAuth();
	const userId = user?._id || user?.id || null;
	const audioRef = useRef(null);
	const playbackRef = useRef(null);
	const startSpeakingRef = useRef(null);
	const dictionaryPopupRef = useRef(null);
	const speedMenuRef = useRef(null);

	const [isPlaying, setIsPlaying] = useState(false);
	const [showCaptions, setShowCaptions] = useState(false);
	const [selectedLookup, setSelectedLookup] = useState(null);
	const [isBlinking, setIsBlinking] = useState(false);
	const [showCharacter, setShowCharacter] = useState(false);
	const playbackRate = useDialoguePlaybackRate();
	const [showSpeedMenu, setShowSpeedMenu] = useState(false);
	const [showTranslation, setShowTranslation] = useState(false);
	const [isAudioFinished, setIsAudioFinished] = useState(false);
	const [hasAudioStarted, setHasAudioStarted] = useState(false);
	const [showFinishedCaptionBackground, setShowFinishedCaptionBackground] =
		useState(false);
	const playbackRateRef = useRef(playbackRate);
	// A task may play 2-3 dialogue lines in a row (task.clips); otherwise just its own line.
	const [clipIndex, setClipIndex] = useState(0);
	const playClipRef = useRef(null);
	// When the next clip has another speaker, the old character fades out while the new one slides in.
	const [leavingCharacter, setLeavingCharacter] = useState(null);
	const [animateEnter, setAnimateEnter] = useState(false);
	const leaveTimer = useRef(null);
	const clips = task.clips;
	const clip = clips?.[clipIndex] ?? { audioUrl: task.audioUrl, transcript: task.transcript,
		translation: task.translation, character: task.character, line: dialogueLine };

	useEffect(() => {
		if (!showSpeedMenu) return;
		function handleOutsideClick(event) {
			if (!speedMenuRef.current?.contains(event.target)) setShowSpeedMenu(false);
		}
		document.addEventListener("pointerdown", handleOutsideClick);
		return () => document.removeEventListener("pointerdown", handleOutsideClick);
	}, [showSpeedMenu]);

	useEffect(() => {
		playbackRateRef.current = playbackRate;
		if (audioRef.current) audioRef.current.playbackRate = playbackRate;
	}, [playbackRate]);

	const characterImage = clip.character?.image;
	const hasScene = Boolean(task.scene);
	const hasAudio = Boolean(clip.audioUrl);

	const characterDirectory = characterImage
		? characterImage.slice(0, characterImage.lastIndexOf("/") + 1)
		: "";

	const isMaria = clip.character?.name?.toLowerCase() === "maria";
	const canBlink = Boolean(isMaria && characterImage);
	const eyesClosed = canBlink
		? `${characterDirectory}eyes-closed.png`
		: null;

	// Load every speaker of a multi-line task up front so a change of character never waits for an image.
	useEffect(() => {
		for (const item of clips ?? []) {
			if (item.character?.image) void preloadDialogueImage(item.character.image, CHARACTER_IMAGE_SIZES);
		}
		return () => window.clearTimeout(leaveTimer.current);
	}, [clips]);

	// Preload blink image
	useEffect(() => {
		if (!canBlink) return;

		void preloadDialogueImage(eyesClosed, CHARACTER_IMAGE_SIZES);
	}, [canBlink, eyesClosed]);

	// Random blinking every 2.5–5.5 seconds
	useEffect(() => {
		if (!canBlink) return;

		let blinkTimer;
		let reopenTimer;

		function scheduleBlink() {
			const delay = 2500 + Math.random() * 3000;

			blinkTimer = window.setTimeout(() => {
				setIsBlinking(true);

				reopenTimer = window.setTimeout(() => {
					setIsBlinking(false);
					scheduleBlink();
				}, 130);
			}, delay);
		}

		scheduleBlink();

		return () => {
			window.clearTimeout(blinkTimer);
			window.clearTimeout(reopenTimer);
		};
	}, [canBlink]);

	// The new clip only has its audio source after React renders, so play it from the effect below.
	function goToClip(index, delay, instant = false) {
		const nextImage = clips?.[index]?.character?.image;
		if (!instant && characterImage && nextImage && nextImage !== characterImage) {
			setLeavingCharacter({ image: characterImage, name: clip.character?.name });
			setAnimateEnter(true);
			window.clearTimeout(leaveTimer.current);
			leaveTimer.current = window.setTimeout(() => setLeavingCharacter(null), 450);
			// The new speaker only slides in once the old one has gone, and the voice waits for it.
			delay = Math.max(delay, 850);
		}
		// A restart shows the first speaker straight away, with no old character fading out.
		if (instant) {
			window.clearTimeout(leaveTimer.current);
			setLeavingCharacter(null);
			setAnimateEnter(false);
		}
		playClipRef.current = delay;
		setClipIndex(index);
		setSelectedLookup(null);
		setShowCharacter(true);
		setIsAudioFinished(false);
		setShowFinishedCaptionBackground(false);
		setIsPlaying(true);
	}

	useEffect(() => {
		const delay = playClipRef.current;
		if (delay === null) return;
		playClipRef.current = null;
		void playbackRef.current?.play(delay);
	}, [clipIndex]);

	async function startSpeaking() {
		const audio = audioRef.current;
		if (!audio) return;

		if (clipIndex > 0 && audio.ended) return goToClip(0, 0, true);

		const delay = showCharacter ? 0 : 450;
		setShowCharacter(true);

		if (audio.ended || audio.currentTime >= audio.duration) {
			audio.currentTime = 0;
		}

		audio.playbackRate = playbackRateRef.current;
		setIsAudioFinished(false);
		setShowFinishedCaptionBackground(false);
		setIsPlaying(true);

		await playbackRef.current?.play(delay);
	}

	async function toggleAudio() {
		const audio = audioRef.current;
		if (!audio) return;

		if (!isPlaying) {
			await startSpeaking();
		} else {
			playbackRef.current?.pause();
			setIsPlaying(false);
		}
	}

	async function replayAudio() {
		const audio = audioRef.current;
		if (!audio) return;

		if (clipIndex > 0) return goToClip(0, 0, true);

		audio.currentTime = 0;
		audio.playbackRate = playbackRateRef.current;
		setShowCharacter(true);
		setIsAudioFinished(false);
		setShowFinishedCaptionBackground(false);
		setIsPlaying(true);

		await playbackRef.current?.play();
	}

	useEffect(() => { startSpeakingRef.current = startSpeaking; });
	useEffect(() => {
		const audio = audioRef.current;
		if (!audio) return;
		const playback = createTaskAudioPlayback(audio, () => playbackRateRef.current, () => setIsPlaying(false), a2LocalFallback);
		playbackRef.current = playback;
		// A preload error can occur before React attaches its event handler.
		if (audio.error) playback.handleError();
		// Defer one tick so Strict Mode cleanup can cancel its first setup.
		const timer = autoPlay ? window.setTimeout(() => startSpeakingRef.current?.(), 0) : null;
		return () => {
			window.clearTimeout(timer);
			playback.dispose();
			if (playbackRef.current === playback) playbackRef.current = null;
		};
	}, [autoPlay, task.id, task.audioUrl]);

	useImperativeHandle(ref, () => ({ replay: replayAudio }));

	function handlePlaybackRateChange(newRate) {
		saveDialoguePlaybackRate(newRate, window.localStorage, userId);
		playbackRateRef.current = newRate;
		setShowSpeedMenu(false);

		if (audioRef.current) {
			audioRef.current.playbackRate = newRate;
		}
	}

	function handleTranslate() {
		if (!clip.translation) return;

		setShowTranslation((current) => !current);
	}

	function handleCaptionsClick() {
		if (!isAudioFinished) {
			if (showCaptions) setSelectedLookup(null);
			setShowCaptions((current) => !current);
			return;
		}

		if (!showCaptions) {
			setShowCaptions(true);
			setShowFinishedCaptionBackground(true);
			return;
		}

		setShowFinishedCaptionBackground((current) => !current);
	}

	const showSubtitleBackground =
		showCaptions &&
		hasAudioStarted &&
		(!isAudioFinished || showFinishedCaptionBackground);
	const showSubtitleText =
		showCaptions && hasAudioStarted && !isAudioFinished;

	useEffect(() => {
		if (!showSubtitleText || !selectedLookup) return;
		function dismiss(event) {
			if (dictionaryPopupRef.current?.contains(event.target) ||
				event.target.closest?.('[data-dictionary-token="true"]')) return;
			setSelectedLookup(null);
		}
		function dismissOnEscape(event) {
			if (event.key === "Escape") setSelectedLookup(null);
		}
		document.addEventListener("pointerdown", dismiss);
		document.addEventListener("keydown", dismissOnEscape);
		window.addEventListener("resize", dismissOnEscape);
		window.addEventListener("scroll", dismissOnEscape, true);
		return () => {
			document.removeEventListener("pointerdown", dismiss);
			document.removeEventListener("keydown", dismissOnEscape);
			window.removeEventListener("resize", dismissOnEscape);
			window.removeEventListener("scroll", dismissOnEscape, true);
		};
	}, [selectedLookup, showSubtitleText]);

	function handleSubtitleWordClick(clickedWordIndex, event) {
		const line = clip.line?.text === clip.transcript
			? clip.line : { text: clip.transcript };
		const lookup = findLessonLookup({ lessonId, dialogueId, line, clickedWordIndex });
		if (!lookup) { setSelectedLookup(null); return; }
		const bounds = event.currentTarget.getBoundingClientRect();
		const popupWidth = 192;
		setSelectedLookup({ ...lookup, phraseLookup: lookup.wordLookup ? lookup : null,
			isMobile: window.innerWidth < 640,
			position: {
				left: Math.min(Math.max(bounds.left + bounds.width / 2 - popupWidth / 2, 12), window.innerWidth - popupWidth - 12),
				top: bounds.top >= 180 ? bounds.top - 10 : bounds.bottom + 10,
				opensAbove: bounds.top >= 180,
			},
		});
	}

	function pronounceLookup() {
		if (!selectedLookup || !("speechSynthesis" in window)) return;
		window.speechSynthesis.cancel();
		const utterance = new SpeechSynthesisUtterance(selectedLookup.result.text);
		utterance.lang = "en-US";
		utterance.rate = 0.9;
		window.speechSynthesis.speak(utterance);
	}

	return (
		<div>
			<div className="overflow-hidden rounded-2xl border border-b-4 border-slate-800 bg-slate-950">
				{/* Scene */}
				<div className="sj-scene-media relative aspect-[4/3] overflow-hidden max-sm:aspect-[2/1] max-sm:[@media(max-height:700px)]:aspect-[3/1]">
					{hasScene && (
						<A2MediaImage
							src={task.scene}
							alt={t("sceneAlt", { character: clip.character?.name || t("sceneCharacter") })}
							fill
							priority
							quality={DIALOGUE_IMAGE_QUALITY}
							className="object-cover"
							sizes={SCENE_IMAGE_SIZES}
						/>
					)}

					{/* Character */}
					{characterImage && (
						<div
							className={`absolute bottom-0 left-1/2 z-10 h-[94%] w-[70%] -translate-x-1/2 transition-all duration-500 ease-out ${
								showCharacter
									? "translate-y-0 opacity-100"
									: "translate-y-8 opacity-0 max-sm:translate-y-0 max-sm:opacity-100"
							}`}
						>
							{leavingCharacter && (
								<div className="sj-char-out pointer-events-none absolute inset-0" aria-hidden="true">
									<Image
										src={leavingCharacter.image}
										alt=""
										fill
										quality={DIALOGUE_IMAGE_QUALITY}
										className="object-contain object-bottom"
										sizes={CHARACTER_IMAGE_SIZES}
									/>
								</div>
							)}
							{/* Original character; a new speaker remounts it so it slides in */}
							<div key={characterImage} className={`absolute inset-0 ${animateEnter ? "sj-char-in" : ""}`} style={animateEnter ? { animationDelay: "0.4s" } : undefined}>
								<Image
									src={characterImage}
									alt={clip.character.name}
									fill
									priority
									quality={DIALOGUE_IMAGE_QUALITY}
									className="object-contain object-bottom"
									sizes={CHARACTER_IMAGE_SIZES}
								/>
							</div>

							{/* Closed-eye overlay */}
							{canBlink && isBlinking && (
								<Image
									src={eyesClosed}
									alt=""
									fill
									aria-hidden="true"
									quality={DIALOGUE_IMAGE_QUALITY}
									className="pointer-events-none object-contain object-bottom"
									sizes={CHARACTER_IMAGE_SIZES}
								/>
							)}
						</div>
					)}

					{/* Subtitle */}
					{showSubtitleBackground && (
						<div className="sj-caption-panel absolute inset-x-0 bottom-0 z-20 bg-black/55 px-4 py-3 text-center backdrop-blur-md sm:px-6">
							<div key={showSubtitleText ? "visible" : "hidden"} className={showSubtitleText ? "sj-caption-text" : "invisible"}>
								<p className="dialogue-subtitle-speaker text-sm font-bold">
									{clip.character?.name}
								</p>

								<p className="dialogue-subtitle-text mt-1 text-sm font-medium text-white sm:text-lg">
									{lessonId && dialogueId && clip.transcript
										? renderSubtitleTokens(clip.transcript, handleSubtitleWordClick, selectedLookup)
										: clip.transcript}
								</p>

								{showTranslation && clip.translation && (
									<p className="dialogue-subtitle-translation sj-caption-text mt-2 text-sm">
										{clip.translation}
									</p>
								)}
							</div>
						</div>
					)}
				</div>

				{hasAudio && (
					<audio
						ref={audioRef}
						src={clip.audioUrl}
						preload="metadata"
					onError={() => playbackRef.current?.handleError()}
						onLoadedMetadata={(event) => {
							event.currentTarget.playbackRate = playbackRateRef.current;
						}}
						onPlay={() => {
							setIsPlaying(true);
							setHasAudioStarted(true);
							setIsAudioFinished(false);
						}}
						onPause={() => setIsPlaying(false)}
						onEnded={() => {
							if (clips && clipIndex < clips.length - 1) return goToClip(clipIndex + 1, 300);
							playbackRef.current?.finish();
							setIsPlaying(false);
							setIsAudioFinished(true);
							setSelectedLookup(null);
							setShowFinishedCaptionBackground(false);
							setShowCharacter(false);
						}}
					/>
				)}

				{/* Controls */}
				{/* Pressing a control must not blur the blank, or the keyboard closes and the layout jumps under the finger. */}
				<div onMouseDown={(event) => { if (event.target.closest("button")) event.preventDefault(); }} className="flex items-center justify-between bg-slate-950 px-4 py-3 max-sm:px-3 max-sm:py-1.5">
					<div className="flex shrink-0 items-center gap-2">
						<button
							type="button"
							onClick={toggleAudio}
							aria-label={isPlaying ? t("pause") : t("play")}
							className="flex h-10 w-10 max-sm:h-9 max-sm:w-9 cursor-pointer items-center justify-center rounded-full bg-white text-slate-950 transition hover:bg-slate-200"
						>
							{isPlaying ? (
								<Pause size={18} fill="currentColor" />
							) : (
								<Play size={18} fill="currentColor" />
							)}
						</button>

						<div ref={speedMenuRef} className="relative">
							<button
								type="button"
								onClick={() => setShowSpeedMenu((current) => !current)}
								aria-label={t("choosePlaybackSpeed", { rate: playbackRate })}
								aria-expanded={showSpeedMenu}
								title={t("playbackSpeed")}
								className="flex h-9 min-w-14 cursor-pointer items-center justify-center gap-1 rounded-full px-2 text-xs font-semibold text-slate-400 transition hover:bg-white/10 hover:text-white"
							>
								{playbackRate}x
								<ChevronDown
									size={14}
									className={`transition-transform ${
										showSpeedMenu ? "rotate-180" : ""
									}`}
								/>
							</button>

							{showSpeedMenu && (
								<div className="absolute bottom-full left-1/2 z-30 mb-2 w-20 -translate-x-1/2 overflow-hidden rounded-lg border border-slate-700 bg-slate-900 py-1 shadow-xl">
									{[...PLAYBACK_RATES].reverse().map((rate) => (
										<button
											key={rate}
											type="button"
											onClick={() => handlePlaybackRateChange(rate)}
											className={`block w-full cursor-pointer px-3 py-2 text-center text-xs font-semibold transition hover:bg-white/10 ${
												playbackRate === rate
													? "text-violet-400"
													: "text-slate-300"
											}`}
										>
											{rate}x
										</button>
									))}
								</div>
							)}
						</div>
					</div>
					<div className="flex shrink-0 items-center gap-2">
						{/* Translate only makes sense once subtitles are on; keep it while a translation is showing so it can be turned off. */}
						{(showCaptions || showTranslation) && (
							<button
								type="button"
								onClick={handleTranslate}
								aria-label={t("translateSentence")}
								aria-pressed={showTranslation}
								title={t("translateSentence")}
								className={`flex h-11 w-11 max-sm:h-9 max-sm:w-9 cursor-pointer items-center justify-center rounded-full transition ${
									showTranslation
										? "text-brand-text"
										: "text-slate-500 hover:text-white"
								}`}
							>
								<Languages size={24} />
							</button>
						)}
						<button
							type="button"
							onClick={handleCaptionsClick}
							aria-label={t("toggleSubtitles")}
							aria-pressed={showCaptions}
							title={t("toggleSubtitles")}
							className={`flex h-11 w-11 max-sm:h-9 max-sm:w-9 cursor-pointer items-center justify-center rounded-full transition ${
								showCaptions
									? "text-brand-text"
									: "text-slate-500 hover:text-white"
							}`}
						>
							<Captions size={28} />
						</button>
					</div>
				</div>
			</div>
			<DialogueWordPopup compact lookup={showSubtitleText ? selectedLookup : null}
				popupRef={dictionaryPopupRef} onPronounce={pronounceLookup}
				onSwitch={(switchTo) => setSelectedLookup((current) => ({ ...current, ...switchTo }))}
				example={{ english: clip.transcript, vietnamese: clip.translation }}
				source={{ lessonId, dialogueId }} />
		</div>
	);
});

TaskAudioScene.displayName = "TaskAudioScene";

export default TaskAudioScene;
