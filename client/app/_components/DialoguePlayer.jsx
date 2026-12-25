"use client";

import { useEffect, useRef, useState } from "react";
import { Link, usePathname } from "@/i18n/navigation";
import Image from "next/image";
import A2MediaImage from "./A2MediaImage";
import { mediaFallback } from "../_lib/media.mjs";
import { Languages, ArrowLeft, ArrowRight, Mic } from "lucide-react";
import { findLessonLookup } from "@/app/_lib/dictionary/findLessonLookup";
import useDialogueShortcuts from "@/app/_hooks/useDialogueShortcuts";
import { useTranslations } from "next-intl";
import useDialoguePlaybackRate from "@/app/_hooks/useDialoguePlaybackRate";
import styles from "./DialoguePlayer.module.css";
import { useAuth } from "@/app/_contexts/AuthContext";
import { useLessonProgressResource } from "@/app/_lib/useStudyResources";
import DialogueWordPopup from "./DialogueWordPopup";
import renderSubtitleTokens from "./renderSubtitleTokens";
import {
	PLAYBACK_RATES,
	saveDialoguePlaybackRate,
} from "@/app/_lib/dialogue/playbackRate.mjs";
import { getCharacterHeightStyle } from "@/app/_lib/dialogue/characterHeight.mjs";
import { getDialogueAudioFailureKind } from "@/app/_lib/dialogue/dialogueAudioFailure.mjs";
import {
	CHARACTER_IMAGE_SIZES,
	DIALOGUE_IMAGE_QUALITY,
	SCENE_IMAGE_SIZES,
	preloadDialogueImage,
	preloadTaskImages,
} from "@/app/_lib/dialogue/preloadImages";

import {
	Play,
	Pause,
	LoaderCircle,
	ChevronDown,
	MessageSquareText,
	Captions,
	Volume2,
	SkipBack,
	SkipForward,
} from "lucide-react";

const CHARACTER_ENTRY_DELAY = 700;
const DIALOGUE_LINE_DELAY = 300;
export default function DialoguePlayer({
	task,
	lessonId,
	dialogueId,
	nextTask,
	speakingHref,
}) {
	const t = useTranslations("DialogueFeature");
	const pathname = usePathname();
	const { user, loading: authLoading } = useAuth();
	const userId = user?._id || user?.id || null;
	const {
		data: progressSnapshot,
		loading: progressLoading,
		error: progressError,
		refresh: refreshProgress,
	} = useLessonProgressResource(userId, lessonId, !authLoading);
	const isProgressLoading = authLoading || Boolean(userId && progressLoading);
	const hasConfirmedProgress = !isProgressLoading && (!userId || progressSnapshot !== undefined);
	const progressUnavailable = Boolean(userId && progressError && progressSnapshot === undefined);
	const progressRefreshFailed = Boolean(userId && progressError && progressSnapshot !== undefined);
	const completedTaskIds = new Set(
		(progressSnapshot || [])
			.find((entry) => entry.dialogueId === dialogueId)
			?.completedTaskIds?.map(String) || [],
	);
	const firstIncompleteTask = (task.tasks || []).find(
		(item) => !completedTaskIds.has(String(item.id)),
	);
	const continueTask = userId && hasConfirmedProgress
		? firstIncompleteTask || nextTask
		: nextTask;
	const canContinueToPractice = !authLoading && (!userId || hasConfirmedProgress);
	const [currentLine, setCurrentLine] = useState(0);
	const [isPlaying, setIsPlaying] = useState(false);
	const [isPreparing, setIsPreparing] = useState(false);
	const [showTranslation, setShowTranslation] = useState(false);
	const [isTranscriptOpen, setIsTranscriptOpen] = useState(false);
	const [hasStarted, setHasStarted] = useState(false);
	const [charactersReady, setCharactersReady] = useState(false);
	const [dialogueFinished, setDialogueFinished] = useState(false);
	const playbackRate = useDialoguePlaybackRate();
	const [showSpeedMenu, setShowSpeedMenu] = useState(false);
	const [showSubtitles, setShowSubtitles] = useState(true);
	const [selectedLookup, setSelectedLookup] = useState(null);

	const audioRef = useRef(null);
	const playbackRateRef = useRef(playbackRate);
	const startTimeoutRef = useRef(null);
	const lineTimeoutRef = useRef(null);
	const pendingLineRef = useRef(null);
	const dictionaryPopupRef = useRef(null);
	const preparationRef = useRef(false);
	const preparationIdRef = useRef(0);
	const entryFrameRef = useRef(null);
	const playbackAttemptRef = useRef(0);
	const activeAudioUrlRef = useRef(null);
	const [audioError, setAudioError] = useState(null);

	useEffect(() => () => { preparationIdRef.current += 1; }, []);

	useEffect(() => {
		playbackRateRef.current = playbackRate;
		if (audioRef.current) audioRef.current.playbackRate = playbackRate;
	}, [playbackRate]);

	const activeLine = task.dialogue[currentLine];
	const characters = Object.entries(task.characters || {});
	const characterCount = characters.length;
	const activeScene = activeLine?.scene || task.scene;
	const usesSpeakerSpecificScenes =
		new Set(
			task.dialogue.map((line) => line.scene || task.scene).filter(Boolean),
		).size > 1;

	// Keep the old background under the new one while it fades in, so a scene change never shows an empty frame.
	const [sceneLayers, setSceneLayers] = useState({ current: activeScene, previous: null });
	if (sceneLayers.current !== activeScene) {
		setSceneLayers({ current: activeScene, previous: sceneLayers.current });
	}
	useEffect(() => {
		if (!sceneLayers.previous) return;
		const timer = setTimeout(() => setSceneLayers((layers) => ({ ...layers, previous: null })), 700);
		return () => clearTimeout(timer);
	}, [sceneLayers]);

	useEffect(() => {
		if (!activeScene || !hasStarted) return;

		const nextSceneStart = task.dialogue.findIndex(
			(line, index) =>
				index > currentLine && (line.scene || task.scene) !== activeScene,
		);
		if (nextSceneStart === -1 || nextSceneStart > currentLine + 2) return;

		const nextScene = task.dialogue[nextSceneStart].scene || task.scene;
		const nextAssets = new Set([nextScene]);

		for (let index = nextSceneStart; index < task.dialogue.length; index += 1) {
			const line = task.dialogue[index];
			if ((line.scene || task.scene) !== nextScene) break;

			nextAssets.add(task.characters?.[line.speaker]);
		}

		nextAssets.forEach((src) => {
			if (src) void preloadDialogueImage(
				src,
				src === nextScene ? SCENE_IMAGE_SIZES : CHARACTER_IMAGE_SIZES,
			);
		});
	}, [
		activeLine?.speaker,
		activeScene,
		currentLine,
		hasStarted,
		task.characters,
		task.dialogue,
		task.scene,
		usesSpeakerSpecificScenes,
	]);

	function getCharacterPosition(characterIndex) {
		if (characterCount === 1) return "left-1/2 -translate-x-1/2";
		if (characterCount === 2) {
			return characterIndex === 0
				? "left-0 sm:left-[16%]"
				: "right-0 sm:right-[16%]";
		}

		if (characterIndex === 0) return "left-[2%] sm:left-[4%]";
		if (characterIndex === characterCount - 1) {
			return "right-[3%] sm:right-[6%]";
		}

		return characterIndex % 2 === 1
			? "left-[25%] sm:left-[28%]"
			: "right-[25%] sm:right-[28%]";
	}

	function isRightSideSpeaker(speaker) {
		const characterIndex = characters.findIndex(([name]) => name === speaker);

		return characterCount > 1 && characterIndex === characterCount - 1;
	}

	function clearStartTimeout() {
		if (!startTimeoutRef.current) return;

		clearTimeout(startTimeoutRef.current);
		startTimeoutRef.current = null;
	}

	function clearLineTimeout() {
		if (!lineTimeoutRef.current) return;

		clearTimeout(lineTimeoutRef.current);
		lineTimeoutRef.current = null;
	}

	useEffect(() => {
		return () => {
			clearStartTimeout();
			clearLineTimeout();
			if (entryFrameRef.current) cancelAnimationFrame(entryFrameRef.current);
		};
	}, []);

	useEffect(() => {
		if (!selectedLookup) return;

		function handlePointerDown(event) {
			if (
				dictionaryPopupRef.current?.contains(event.target) ||
				event.target.closest?.('[data-dictionary-token="true"]')
			) {
				return;
			}

			setSelectedLookup(null);
		}

		function handleKeyDown(event) {
			if (event.key === "Escape") setSelectedLookup(null);
		}

		function handleViewportChange() {
			setSelectedLookup(null);
		}

		document.addEventListener("pointerdown", handlePointerDown);
		document.addEventListener("keydown", handleKeyDown);
		window.addEventListener("resize", handleViewportChange);
		window.addEventListener("scroll", handleViewportChange, true);

		return () => {
			document.removeEventListener("pointerdown", handlePointerDown);
			document.removeEventListener("keydown", handleKeyDown);
			window.removeEventListener("resize", handleViewportChange);
			window.removeEventListener("scroll", handleViewportChange, true);
		};
	}, [selectedLookup]);

	function handleSubtitleWordClick(wordIndex, event) {
		const lookup = findLessonLookup({
			lessonId,
			dialogueId,
			line: activeLine,
			clickedWordIndex: wordIndex,
		});
		if (!lookup) {
			setSelectedLookup(null);
			return;
		}

		const wordBounds = event.currentTarget.getBoundingClientRect();
		// Phones use the same small card next to the tapped word, so it never covers the controls.
		const isMobile = false;
		const popupWidth = window.innerWidth < 640 ? 208 : 256;
		const viewportPadding = 12;
		const opensAbove = wordBounds.top >= 180;
		const left = Math.min(
			Math.max(
				wordBounds.left + wordBounds.width / 2 - popupWidth / 2,
				viewportPadding,
			),
			window.innerWidth - popupWidth - viewportPadding,
		);
		setSelectedLookup({
			lineIndex: currentLine,
			...lookup,
			phraseLookup: lookup.wordLookup ? lookup : null,
			result: lookup.result,
			isMobile,
			position: {
				left,
				top: opensAbove ? wordBounds.top - 10 : wordBounds.bottom + 10,
				opensAbove,
			},
		});
	}

	function handlePronounceLookup() {
		if (!selectedLookup || !("speechSynthesis" in window)) return;

		window.speechSynthesis.cancel();
		const utterance = new SpeechSynthesisUtterance(selectedLookup.result.text);
		utterance.lang = "en-US";
		utterance.rate = 0.9;
		window.speechSynthesis.speak(utterance);
	}

	// Play one dialogue line
	function playCurrentLine(index = currentLine) {
		const line = task.dialogue[index];
		if (!audioRef.current) return;

		const audio = audioRef.current;
		const attempt = ++playbackAttemptRef.current;
		clearLineTimeout();
		pendingLineRef.current = null;

		setCurrentLine(index);
		if (index !== currentLine) setAudioError(null);
		if (getDialogueAudioFailureKind(line) === "missing") {
			activeAudioUrlRef.current = null;
			audio.pause();
			audio.removeAttribute("src");
			audio.load();
			setIsPlaying(false);
			setAudioError("missing");
			return;
		}

		audio.pause();
		audio.src = line.audioUrl;
		activeAudioUrlRef.current = audio.src;
		audio.currentTime = 0;
		audio.playbackRate = playbackRateRef.current;

		audio.play().catch((error) => {
			const failure = getDialogueAudioFailureKind(line, error);
			if (!failure || attempt !== playbackAttemptRef.current) return;
			console.error("Audio play failed:", error);
			setIsPlaying(false);
			setAudioError(failure);
		});
	}

	function startDialogueAfterCharacters(index = currentLine) {
		clearStartTimeout();
		clearLineTimeout();
		pendingLineRef.current = null;

		if (audioRef.current) {
			playbackAttemptRef.current += 1;
			activeAudioUrlRef.current = null;
			audioRef.current.pause();
		}

		setCurrentLine(index);
		setHasStarted(true);
		setDialogueFinished(false);

		startTimeoutRef.current = setTimeout(() => {
			startTimeoutRef.current = null;
			playCurrentLine(index);
		}, CHARACTER_ENTRY_DELAY);
	}

	function enterCharacters(index) {
		setCharactersReady(true);
		// Let the hidden images paint before changing their transition classes.
		entryFrameRef.current = requestAnimationFrame(() => {
			entryFrameRef.current = requestAnimationFrame(() => {
				entryFrameRef.current = null;
				startDialogueAfterCharacters(index);
			});
		});
	}

	function prepareCharacters(index) {
		if (preparationRef.current) return;
		preparationRef.current = true;
		setIsPreparing(true);
		const preparationId = ++preparationIdRef.current;
		const neededCharacters = usesSpeakerSpecificScenes
			? [task.characters?.[task.dialogue[index]?.speaker]]
			: Object.values(task.characters || {});
		void Promise.all(neededCharacters.map((src) =>
			preloadDialogueImage(src, CHARACTER_IMAGE_SIZES),
		)).then(() => {
			if (preparationId !== preparationIdRef.current) return;
			preparationRef.current = false;
			setIsPreparing(false);
			enterCharacters(index);
		});
	}

	// Play / pause
	function handlePlayPause() {
		const audio = audioRef.current;

		if (!audio) return;
		if (preparationRef.current) return;

		if (startTimeoutRef.current) {
			clearStartTimeout();
			return;
		}

		if (lineTimeoutRef.current) {
			clearLineTimeout();
			setIsPlaying(false);
			return;
		}

		// Currently playing → pause
		if (isPlaying) {
			playbackAttemptRef.current += 1;
			setIsPlaying(false);
			audio.pause();
			return;
		}

		if (pendingLineRef.current !== null) {
			playCurrentLine(pendingLineRef.current);
			return;
		}

		// First start / restart after characters have left the scene
		if (!hasStarted || dialogueFinished) {
			prepareCharacters(currentLine);
			return;
		}

		// Characters are already visible, so start immediately
		if (!audio.src) {
			setDialogueFinished(false);
			playCurrentLine(currentLine);
			return;
		}

		// Current line finished
		if (audio.ended) {
			setDialogueFinished(false);
			playCurrentLine(currentLine);
			return;
		}

		const attempt = ++playbackAttemptRef.current;
		const line = task.dialogue[currentLine];
		audio.play().catch((error) => {
			const failure = getDialogueAudioFailureKind(line, error);
			if (!failure || attempt !== playbackAttemptRef.current) return;
			console.error("Audio resume failed:", error);
			setIsPlaying(false);
			setAudioError(failure);
		});
	}

	useDialogueShortcuts({ onReplay: handlePlayPause });

	function handlePlaybackRateChange(newRate) {
		saveDialoguePlaybackRate(newRate, window.localStorage, userId);
		playbackRateRef.current = newRate;
		setShowSpeedMenu(false);

		if (audioRef.current) {
			audioRef.current.playbackRate = newRate;
		}
	}

	function handleTranscriptClick(index) {
		if (index !== currentLine) setAudioError(null);
		if (!hasStarted || dialogueFinished) {
			prepareCharacters(index);
			return;
		}
		if (startTimeoutRef.current) {
			enterCharacters(index);
			return;
		}

		playCurrentLine(index);
	}

	// Automatically continue through each dialogue line.
	function handleEnded() {
		const nextIndex = currentLine + 1;

		// Continue to next dialogue line
		if (nextIndex < task.dialogue.length) {
			pendingLineRef.current = nextIndex;
			setCurrentLine(nextIndex);
			lineTimeoutRef.current = setTimeout(() => {
				lineTimeoutRef.current = null;
				playCurrentLine(nextIndex);
			}, DIALOGUE_LINE_DELAY);
			return;
		}

		// Whole dialogue finished
		setIsPlaying(false);
		setHasStarted(false);
		setDialogueFinished(true);
		setCurrentLine(0);
		pendingLineRef.current = null;

		if (audioRef.current) {
			audioRef.current.removeAttribute("src");
			audioRef.current.load();
		}
	}

	// Phones use one captions button: English, then both languages, then hidden.
	const captionsMode = !showSubtitles ? "captionsOff" : showTranslation ? "captionsBoth" : "captionsEnglish";
	const [captionsNotice, setCaptionsNotice] = useState("");
	const captionsNoticeTimer = useRef(null);
	useEffect(() => () => clearTimeout(captionsNoticeTimer.current), []);
	function cycleCaptions() {
		const next = captionsMode === "captionsEnglish" ? "captionsBoth" : captionsMode === "captionsBoth" ? "captionsOff" : "captionsEnglish";
		setShowSubtitles(next !== "captionsOff");
		setShowTranslation(next === "captionsBoth");
		setCaptionsNotice(next);
		clearTimeout(captionsNoticeTimer.current);
		captionsNoticeTimer.current = setTimeout(() => setCaptionsNotice(""), 1500);
	}

	const handleTranslate = async () => {
		if (showTranslation) {
			setShowTranslation(false);
			return;
		}

		setShowTranslation(true);
	};

	return (
		<div className="min-h-screen px-4 pb-8 pt-4 text-white md:px-8">
			<div className="md:mx-auto md:max-w-4xl">
				{/* Header */}
				<div className="max-sm:flex max-sm:items-center max-sm:gap-1">
					<Link
							href={`/dialogue/${lessonId}`}
							className="-ml-2 mb-3 inline-flex items-center gap-2 rounded-lg px-2 py-1 font-medium text-secondary transition hover:bg-hover hover:text-main max-sm:mb-0 max-sm:min-h-11"
						>
							<ArrowLeft size={18} />
							<span className="max-sm:sr-only">{t("back")}</span>
					</Link>

					<h1 className=" text-2xl font-bold max-sm:min-w-0 max-sm:text-xl sm:text-3xl">{task.title} 🎧</h1>

					<p className="mt-2 hidden text-slate-400 sm:block">{task.description}</p>
				</div>

				{/* Player */}
				<div className="mt-5 overflow-hidden rounded-2xl border border-slate-800 bg-[#0b1020] shadow-xl max-sm:mt-3 md:mt-8">
					{/* Scene */}
					<div className="relative h-[360px] bg-cover bg-center max-sm:h-auto sm:h-[440px] md:h-[540px]">
						<div className={styles.stage}>
						{[sceneLayers.previous, sceneLayers.current].filter(Boolean).map((src) => (
							<A2MediaImage
								key={src}
								src={src}
								alt=""
								fill
								priority
								quality={DIALOGUE_IMAGE_QUALITY}
								sizes={SCENE_IMAGE_SIZES}
								aria-hidden="true"
								className="object-cover"
								style={src === activeScene ? {
									animation: "dialogue-scene-fade-in 500ms ease-out both",
								} : undefined}
							/>
						))}

						{/* Small overlay */}
						<div className="absolute inset-0 bg-black/5" />

						{charactersReady && characters.map(([characterName, imageUrl], characterIndex) => {
							if (
								usesSpeakerSpecificScenes &&
								activeLine?.speaker !== characterName
							) {
								return null;
							}

							const isRightSide =
								characterCount > 1 && characterIndex === characterCount - 1;
							const isActive = activeLine?.speaker === characterName;
							const characterSize =
								characterCount > 2
									? isActive
										? "h-[300px] scale-105 brightness-110 sm:h-[370px] md:h-[400px]"
										: "h-[280px] scale-100 brightness-75 sm:h-[350px] md:h-[380px]"
									: isActive
										? "h-[68vw] max-h-[290px] scale-100 brightness-110 sm:h-[420px] sm:max-h-none sm:scale-105"
										: "h-[66vw] max-h-[280px] scale-100 brightness-75 sm:h-[395px] sm:max-h-none";

							return (
								<Image
									key={characterName}
									data-active={isActive}
									data-solo={characterCount === 1}
									src={imageUrl}
									alt={characterName}
									width={400}
									height={520}
									sizes={CHARACTER_IMAGE_SIZES}
									quality={DIALOGUE_IMAGE_QUALITY}
									style={{
										"--slot": `${((characterIndex + 0.5) / characterCount) * 100}%`,
										...getCharacterHeightStyle(characterName, characters.map(([name]) => name)),
										...(usesSpeakerSpecificScenes && hasStarted && !dialogueFinished
											? { animation: "dialogue-speaker-fade-in 450ms ease-out both" }
											: {}),
									}}
									className={`${styles.character} absolute bottom-0 w-auto sm:bottom-[88px] object-contain transition-all duration-700 ease-out ${getCharacterPosition(characterIndex)} ${
										hasStarted && !dialogueFinished
											? "translate-x-0 opacity-100"
											: isRightSide
												? "translate-x-24 opacity-0"
												: "-translate-x-24 opacity-0"
									} ${characterSize}`}
								/>
							);
						})}

						</div>

						{/* Subtitle + controls */}
						<div className={`player-overlay absolute inset-x-0 bottom-0 z-20 bg-black/55 backdrop-blur-md ${styles.panel}`}>
							{/* The reserved caption space only exists while captions are showing, so there is no empty black gap. */}
							<div className={hasStarted && showSubtitles && !dialogueFinished ? `${styles.captions} ${showTranslation ? "" : styles.captionsEnglishOnly}` : undefined}>
							{/* Subtitle - only visible while playing */}
							{hasStarted && showSubtitles && !dialogueFinished && (
								<div
									className={`px-4 py-2 md:px-12 md:pb-3 md:pt-3 lg:px-16 ${
										isRightSideSpeaker(activeLine?.speaker)
											? "text-right"
											: "text-left"
									}`}
								>
									{/* Speaker */}
									<p
										className="dialogue-subtitle-speaker text-base font-bold md:text-sm"
									>
										{activeLine?.speaker}
									</p>

									{/* Sentence + translate */}
									<div
										className={`mt-0.5 flex items-start gap-2 md:mt-1 md:px-4 ${
											isRightSideSpeaker(activeLine?.speaker)
												? "justify-end"
												: "justify-start"
										}`}
									>
										<p className="dialogue-subtitle-text text-[1.125rem] leading-[1.45] text-white md:max-w-2xl md:text-xl md:leading-relaxed">
											{activeLine?.text &&
												renderSubtitleTokens(
													activeLine.text,
													handleSubtitleWordClick,
													selectedLookup?.lineIndex === currentLine
														? selectedLookup
														: null,
												)}
										</p>
									</div>

									{/* Translation */}
									{showTranslation && activeLine?.translation && (
										<p className="dialogue-subtitle-translation mt-1 text-base leading-normal opacity-80 md:mt-2 md:px-4 md:opacity-100">
											{activeLine.translation}
										</p>
									)}
								</div>
							)}

							</div>
							{captionsNotice && <p role="status" className="py-1 text-center text-xs text-secondary sm:hidden">{t(captionsNotice)}</p>}

							{/* Controls */}
							<div className={`relative flex items-center justify-between border-t border-white/10 bg-player-toolbar px-3 py-1.5 max-sm:border-t-0 md:px-5 md:py-2 ${styles.toolbar}`}>
								{/* Phones: lesson progress is the thin line on top of the controls. */}
								<div className="absolute inset-x-0 top-0 h-0.5 bg-white/10 sm:hidden" aria-hidden="true"><div className="h-full bg-emerald-500 transition-[width]" style={{ width: `${((currentLine + 1) / task.dialogue.length) * 100}%` }} /></div>
								<div className="flex items-center gap-2 max-sm:contents">
									<button type="button" onClick={() => handleTranscriptClick(currentLine - 1)} data-slot="previous" disabled={isPreparing || currentLine === 0} aria-label={t("previousDialogueLine")} title={t("previousDialogueLine")} className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-slate-400 transition hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-40">
										<SkipBack size={18} />
									</button>
									{/* Play */}
									<button
										type="button"
										onClick={handlePlayPause}
										aria-label={isPlaying ? t("pause") : t("play")}
										aria-busy={isPreparing}
										data-slot="play"
										title={`Ctrl: ${t("play")} / ${t("pause")}`}
										className="relative z-30 flex h-11 w-11 items-center justify-center rounded-full border border-slate-700 bg-[#111827] text-slate-100 shadow-md transition hover:border-violet-500/50 hover:bg-[#1a2235] hover:text-violet-300 active:scale-95 cursor-pointer md:h-12 md:w-12"
									>
										{isPreparing ? (
											<LoaderCircle size={18} className="animate-spin" />
										) : isPlaying ? (
											<Pause size={18} fill="currentColor" />
										) : (
											<Play size={18} fill="currentColor" className="ml-0.5" />
										)}
									</button>

									<button type="button" onClick={() => handleTranscriptClick(currentLine + 1)} data-slot="next" disabled={isPreparing || currentLine >= task.dialogue.length - 1} aria-label={t("nextDialogueLine")} title={t("nextDialogueLine")} className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-slate-400 transition hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-40">
										<SkipForward size={18} />
									</button>

									<div className="relative sm:hidden" data-slot="speed">
										<button
											type="button"
											onClick={() => setShowSpeedMenu((current) => !current)}
											aria-label={t("choosePlaybackSpeed", { rate: playbackRate })}
											aria-expanded={showSpeedMenu}
											title={t("playbackSpeed")}
											className={`${styles.touchTarget} flex h-9 min-w-14 cursor-pointer items-center justify-center gap-1 rounded-full px-2 text-xs font-semibold text-slate-400 transition hover:bg-white/10 hover:text-white`}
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
											<div className="absolute bottom-full left-1/2 z-30 mb-2 w-20 -translate-x-1/2 overflow-hidden rounded-lg border border-slate-700 bg-player-control py-1 shadow-xl">
												{PLAYBACK_RATES.map((rate) => (
													<button
														key={rate}
														type="button"
														onClick={() => handlePlaybackRateChange(rate)}
														className={`block min-h-11 w-full cursor-pointer px-3 py-2 text-center text-xs font-semibold transition hover:bg-white/10 ${
															playbackRate === rate
																? "bg-player-selected text-player-selected-text"
																: "text-slate-400"
														}`}
													>
														{rate}x
													</button>
												))}
											</div>
										)}
									</div>

									<div
										className="hidden h-8 w-52 items-center rounded-lg bg-player-control p-1 sm:flex"
										aria-label={t("playbackSpeed")}
									>
										{PLAYBACK_RATES.map((rate) => (
											<button
												key={rate}
												type="button"
												onClick={() => handlePlaybackRateChange(rate)}
												aria-pressed={playbackRate === rate}
												className={`flex h-6 flex-1 cursor-pointer items-center justify-center rounded-md text-xs font-medium transition ${
													playbackRate === rate
														? "bg-player-selected text-player-selected-text shadow-sm"
														: "text-slate-400 hover:bg-slate-700/60 hover:text-slate-200"
												}`}
											>
												{rate}x
											</button>
										))}
									</div>
								</div>

								<div className="flex items-center gap-1 max-sm:contents sm:gap-3">
									<button type="button" onClick={cycleCaptions} data-slot="captions" aria-label={t("captionsButton", { mode: t(captionsMode) })} title={t(captionsMode)} className={`flex h-11 w-11 cursor-pointer items-center justify-center rounded-full transition sm:hidden ${showSubtitles ? "bg-violet-500/15 text-violet-400" : "text-slate-400"}`}>
										<Captions size={26} />
									</button>
									<button type="button" onClick={handleTranslate} aria-label={t("translateSentence")} title={t("translateSentence")} className={`${styles.touchTarget} flex h-9 w-9 cursor-pointer items-center justify-center rounded-full transition max-sm:hidden ${showTranslation ? "bg-violet-500/15 text-violet-400" : "text-slate-400 hover:bg-white/10 hover:text-white"}`}>
										<Languages size={16} />
									</button>
									<button
										type="button"
										onClick={() => setShowSubtitles((current) => !current)}
										aria-label={showSubtitles ? t("hideSubtitles") : t("showSubtitles")}
										title={showSubtitles ? t("hideSubtitles") : t("showSubtitles")}
										className={`flex h-10 w-10 cursor-pointer items-center justify-center rounded-full transition max-sm:hidden md:h-11 md:w-11 ${
											showSubtitles
												? "bg-violet-500/15 text-violet-400"
												: "text-slate-400 hover:bg-white/10 hover:text-white"
										}`}
									>
										<Captions size={26} />
									</button>

									{speakingHref && (
										<Link href={speakingHref} aria-label={t("speaking.open")} title={t("speaking.open")} className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-slate-400 transition hover:bg-white/10 hover:text-white md:h-11 md:w-11">
											<Mic size={22} aria-hidden="true" />
										</Link>
									)}

									<p className="text-xs text-slate-400 max-sm:hidden">
										{currentLine + 1} / {task.dialogue.length}
									</p>
								</div>
							</div>
						</div>
					</div>
				</div>

				{/* IMPORTANT: actual audio player */}
				<audio
					ref={audioRef}
					preload="auto"
					onEnded={handleEnded}
					onPlay={() => {
						setAudioError(null);
						setIsPlaying(true);
					}}
					onError={(event) => {
						if (!activeAudioUrlRef.current || event.currentTarget.src !== activeAudioUrlRef.current) return;
						const fallback = mediaFallback(event.currentTarget.src);
						if (fallback) {
							const audio = event.currentTarget;
							playbackAttemptRef.current += 1;
							audio.src = fallback;
							activeAudioUrlRef.current = audio.src;
							void audio.play().catch(() => { setIsPlaying(false); setAudioError("failed"); });
							return;
						}
						setIsPlaying(false);
						setAudioError("failed");
					}}
				/>
				{audioError && <p role="alert" aria-live="assertive" aria-atomic="true" className="mt-3 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-2 text-sm text-red-300">
					{t(audioError === "missing" ? "dialogueAudioMissing" : "dialogueAudioPlaybackFailed")}
				</p>}

				{/* Transcript */}
				<div className="mt-5 overflow-hidden rounded-xl border border-slate-800 bg-slate-900/40">
					<button
						type="button"
						onClick={() => setIsTranscriptOpen((current) => !current)}
						aria-expanded={isTranscriptOpen}
						aria-controls="dialogue-transcript-panel"
						className="flex w-full items-center justify-between px-5 py-4 text-left transition hover:bg-slate-800/40"
					>
						<div className="flex items-center gap-2">
							<MessageSquareText size={18} className="text-violet-400" />

							<span className="font-semibold">{t("transcript")}</span>
						</div>

						<ChevronDown
							size={18}
							className={`text-slate-500 transition-transform duration-200 ${
								isTranscriptOpen ? "rotate-180" : ""
							}`}
						/>
					</button>

					<div id="dialogue-transcript-panel" hidden={!isTranscriptOpen}
						className="space-y-1 border-t border-slate-800 p-3">
							{task.dialogue.map((line, index) => (
								<button
									key={index}
									type="button"
									onClick={() => handleTranscriptClick(index)}
									className={`group flex w-full cursor-pointer items-center justify-between gap-3 rounded-lg p-3 text-left transition ${
										index === currentLine
											? "bg-violet-500/10"
											: "hover:bg-slate-800/50"
									}`}
								>
									<span className="min-w-0">
										<span className={`block text-sm font-semibold ${["text-emerald-600 dark:text-emerald-400", "text-blue-600 dark:text-blue-300", "text-amber-700 dark:text-amber-300"][Array.from(new Set(task.dialogue.map((item) => item.speaker))).indexOf(line.speaker) % 3]}`}>
											{line.speaker}
										</span>
										<span className="mt-1 block text-sm leading-6 text-slate-300">{line.text}</span>
									</span>
									<Volume2 size={16} aria-hidden="true" className="shrink-0 text-slate-500 transition-colors group-hover:text-emerald-400" />
								</button>
							))}
					</div>
				</div>

				{isProgressLoading && (
					<div role="status" aria-live="polite" className="mt-6 flex items-center gap-2 text-sm text-secondary">
						<LoaderCircle size={17} aria-hidden="true" className="animate-spin text-brand-text" />
						{t("progressLoading")}
					</div>
				)}
				{(progressUnavailable || progressRefreshFailed) && (
					<div role="alert" className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/25 bg-amber-500/5 px-4 py-3 text-sm text-main">
						<p>{t(progressRefreshFailed ? "progressRefreshFailed" : "progressUnavailable")}</p>
						<button type="button" onClick={() => { void refreshProgress(true).catch(() => {}); }} className="min-h-11 rounded-lg border border-app bg-surface px-4 py-2 font-semibold text-main transition hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
							{t("retryProgressLoad")}
						</button>
					</div>
				)}
				{canContinueToPractice && (
					<div className="mt-8 space-y-3">
						{!userId && <p role="note" className="rounded-xl border border-app bg-surface/60 px-4 py-3 text-sm leading-5 text-secondary">
							{t.rich("practicePreview", { count: task.tasks?.length ?? 0, signIn: (chunks) => <Link href={`/login?returnTo=${encodeURIComponent(pathname)}`} className="font-semibold text-brand-text underline underline-offset-2 hover:text-main focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">{chunks}</Link> })}
						</p>}
						<div className="flex justify-end">
							<Link
								href={continueTask ? `/dialogue/${lessonId}/${dialogueId}/${continueTask.id}` : `/dialogue/${lessonId}`}
								onPointerEnter={() => { if (continueTask) void preloadTaskImages(continueTask, task.scene); }}
								onFocus={() => { if (continueTask) void preloadTaskImages(continueTask, task.scene); }}
								className="group inline-flex w-full items-center justify-center gap-2 rounded-xl border-b-4 border-black/25 bg-emerald-700 px-6 py-3 font-semibold text-white shadow-md shadow-emerald-600/25 transition duration-200 hover:-translate-y-0.5 hover:bg-emerald-600 hover:shadow-lg hover:shadow-emerald-500/40 active:translate-y-0 active:scale-[0.98] motion-reduce:transition-none motion-reduce:hover:translate-y-0 sm:w-auto"
							>
								{continueTask ? t("continueToPractice") : t("completeDialogue")}
								<ArrowRight size={18} aria-hidden="true" className="transition-transform duration-200 group-hover:translate-x-1 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0" />
							</Link>
						</div>
					</div>
				)}

				<style jsx global>{`
					@keyframes dialogue-scene-fade-in {
						from {
							opacity: 0.35;
						}
						to {
							opacity: 1;
						}
					}

					@keyframes dialogue-speaker-fade-in {
						from {
							opacity: 0;
						}
						to {
							opacity: 1;
						}
					}
				`}</style>

				<DialogueWordPopup
					lookup={selectedLookup?.lineIndex === currentLine ? selectedLookup : null}
					popupRef={dictionaryPopupRef}
					onPronounce={handlePronounceLookup}
					onSwitch={(switchTo) => setSelectedLookup((current) => ({ ...current, ...switchTo }))}
					example={{ english: activeLine?.text, vietnamese: activeLine?.translation }}
					source={{ lessonId, dialogueId }}
				/>
			</div>
		</div>
	);
}
