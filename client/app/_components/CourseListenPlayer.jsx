"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { ArrowLeft, Captions, Pause, Play, SkipBack, SkipForward, Volume1, Volume2, VolumeX } from "lucide-react";
import styles from "./DialoguePlayer.module.css";
import A2MediaImage from "./A2MediaImage";
import DialogueWordPopup from "./DialogueWordPopup";
import renderSubtitleTokens from "./renderSubtitleTokens";
import { findLessonLookup } from "@/app/_lib/dictionary/findLessonLookup";
import { mediaFallback } from "../_lib/media.mjs";
import { getCharacterHeightStyle } from "@/app/_lib/dialogue/characterHeight.mjs";
import { getLocalizedDialogueValue } from "@/app/_lib/dialogue/localization";
import { getDialogueAudioFailureKind } from "@/app/_lib/dialogue/dialogueAudioFailure.mjs";
import { PLAYBACK_RATES, saveDialoguePlaybackRate } from "@/app/_lib/dialogue/playbackRate.mjs";
import useDialoguePlaybackRate from "@/app/_hooks/useDialoguePlaybackRate";
import { useAuth } from "@/app/_contexts/AuthContext";
import { CHARACTER_IMAGE_SIZES, DIALOGUE_IMAGE_QUALITY, SCENE_IMAGE_SIZES } from "@/app/_lib/dialogue/preloadImages";

const LINE_GAP_MS = 300;
const DIALOGUE_GAP_MS = 900;

// Plays every dialogue of a course one after another, reusing the lines' own audio files.
export default function CourseListenPlayer({ lesson, lessonId, levelPair = null }) {
	const t = useTranslations("DialogueFeature");
	const locale = useLocale();
	const { user } = useAuth();
	const userId = user?._id || user?.id || null;
	const playbackRate = useDialoguePlaybackRate();

	const dialogues = useMemo(() => lesson.dialogues.filter((item) => item.dialogue?.length > 0), [lesson]);
	const queue = useMemo(
		() => dialogues.flatMap((dialogue, di) => dialogue.dialogue.map((line, li) => ({ di, li, line }))),
		[dialogues],
	);
	const firstIndexOf = useMemo(() => dialogues.map((_, di) => queue.findIndex((item) => item.di === di)), [dialogues, queue]);

	const [cursor, setCursor] = useState(0);
	const [isPlaying, setIsPlaying] = useState(false);
	const [showTranslation, setShowTranslation] = useState(false);
	const [audioError, setAudioError] = useState(null);
	const [hasStarted, setHasStarted] = useState(false);
	const [showLowerSubtitles, setShowLowerSubtitles] = useState(false);
	const [volume, setVolume] = useState(1);
	const [muted, setMuted] = useState(false);
	const [lineTime, setLineTime] = useState(0);
	const [selectedLookup, setSelectedLookup] = useState(null);
	const dictionaryPopupRef = useRef(null);
	// Line lengths come from the audio files' metadata (index -> seconds, 0 when a file cannot be read).
	const [lineSeconds, setLineSeconds] = useState({});

	const audioRef = useRef(null);
	const timerRef = useRef(null);
	const cursorRef = useRef(0);
	const attemptRef = useRef(0);
	const activeUrlRef = useRef(null);
	useEffect(() => {
		if (!audioRef.current) return;
		audioRef.current.volume = volume;
		audioRef.current.muted = muted;
	}, [volume, muted]);

	const rateRef = useRef(playbackRate);

	useEffect(() => {
		rateRef.current = playbackRate;
		if (audioRef.current) audioRef.current.playbackRate = playbackRate;
	}, [playbackRate]);

	useEffect(() => {
		let cancelled = false;
		let next = 0;
		const probes = [];
		const probeNext = () => {
			if (cancelled || next >= queue.length) return;
			const index = next++;
			const url = queue[index].line.audioUrl;
			const settle = (seconds) => {
				if (cancelled) return;
				setLineSeconds((previous) => ({ ...previous, [index]: seconds }));
				probeNext();
			};
			if (!url) {
				settle(0);
				return;
			}
			const probe = new Audio();
			probe.preload = "metadata";
			probe.onloadedmetadata = () => settle(Number.isFinite(probe.duration) ? probe.duration : 0);
			probe.onerror = () => settle(0);
			probe.src = url;
			probes.push(probe);
		};
		for (let worker = 0; worker < 4; worker += 1) probeNext();
		return () => {
			cancelled = true;
			probes.forEach((probe) => {
				probe.onloadedmetadata = null;
				probe.onerror = null;
				probe.removeAttribute("src");
			});
		};
	}, [queue]);

	useEffect(() => () => {
		clearTimeout(timerRef.current);
		attemptRef.current += 1;
		audioRef.current?.pause();
	}, []);

	function finish() {
		clearTimeout(timerRef.current);
		attemptRef.current += 1;
		activeUrlRef.current = null;
		const audio = audioRef.current;
		if (audio) {
			audio.pause();
			audio.removeAttribute("src");
			audio.load();
		}
		cursorRef.current = 0;
		setCursor(0);
		setIsPlaying(false);
		setHasStarted(false);
	}

	function playAt(startIndex) {
		const audio = audioRef.current;
		if (!audio) return;
		clearTimeout(timerRef.current);
		// A line without audio is skipped so one gap does not stop the whole course.
		let index = startIndex;
		while (index < queue.length && getDialogueAudioFailureKind(queue[index].line) === "missing") index += 1;
		if (index >= queue.length) {
			finish();
			return;
		}
		const attempt = ++attemptRef.current;
		cursorRef.current = index;
		setCursor(index);
		setHasStarted(true);
		setAudioError(null);
		audio.pause();
		audio.src = queue[index].line.audioUrl;
		activeUrlRef.current = audio.src;
		audio.currentTime = 0;
		audio.playbackRate = rateRef.current;
		audio.play().catch((error) => {
			const failure = getDialogueAudioFailureKind(queue[index].line, error);
			if (!failure || attempt !== attemptRef.current) return;
			setIsPlaying(false);
			setAudioError(failure);
		});
	}

	function handleEnded() {
		const index = cursorRef.current;
		const gap = queue[index + 1] && queue[index + 1].di !== queue[index].di ? DIALOGUE_GAP_MS : LINE_GAP_MS;
		timerRef.current = setTimeout(() => playAt(index + 1), gap);
	}

	function togglePlay() {
		const audio = audioRef.current;
		if (!audio) return;
		if (isPlaying) {
			clearTimeout(timerRef.current);
			audio.pause();
			setIsPlaying(false);
			return;
		}
		if (!audio.src || activeUrlRef.current === null) {
			playAt(cursorRef.current);
		} else if (audio.ended) {
			playAt(cursorRef.current + 1);
		} else {
			setIsPlaying(true);
			audio.play().catch(() => {
				setIsPlaying(false);
				setAudioError("failed");
			});
		}
	}

	const current = queue[cursor];
	const currentDialogue = dialogues[current.di];

	function goToDialogue(di) {
		if (di < 0 || di >= dialogues.length) return;
		playAt(firstIndexOf[di]);
	}

	// The arrows move one sentence at a time; a whole dialogue is picked from the playlist or the progress bar.
	function handlePrevious() {
		if (cursor > 0) playAt(cursor - 1);
	}

	function handleNext() {
		if (cursor < queue.length - 1) playAt(cursor + 1);
	}

	// Close the word card on outside click, Escape, resize or scroll, like the single-dialogue page.
	useEffect(() => {
		if (!selectedLookup) return undefined;
		const close = () => setSelectedLookup(null);
		const onPointerDown = (event) => {
			if (dictionaryPopupRef.current?.contains(event.target) || event.target.closest?.('[data-dictionary-token="true"]')) return;
			close();
		};
		const onKeyDown = (event) => { if (event.key === "Escape") close(); };
		document.addEventListener("pointerdown", onPointerDown);
		document.addEventListener("keydown", onKeyDown);
		window.addEventListener("resize", close);
		window.addEventListener("scroll", close, true);
		return () => {
			document.removeEventListener("pointerdown", onPointerDown);
			document.removeEventListener("keydown", onKeyDown);
			window.removeEventListener("resize", close);
			window.removeEventListener("scroll", close, true);
		};
	}, [selectedLookup]);

	function handleSubtitleWordClick(wordIndex, event) {
		const lookup = findLessonLookup({
			lessonId,
			dialogueId: dialogues[queue[cursor].di].id,
			line: queue[cursor].line,
			clickedWordIndex: wordIndex,
		});
		if (!lookup) {
			setSelectedLookup(null);
			return;
		}
		const wordBounds = event.currentTarget.getBoundingClientRect();
		const popupWidth = window.innerWidth < 640 ? 208 : 256;
		const viewportPadding = 12;
		const opensAbove = wordBounds.top >= 180;
		const left = Math.min(Math.max(wordBounds.left + wordBounds.width / 2 - popupWidth / 2, viewportPadding), window.innerWidth - popupWidth - viewportPadding);
		setSelectedLookup({
			lineIndex: cursor,
			...lookup,
			phraseLookup: lookup.wordLookup ? lookup : null,
			result: lookup.result,
			isMobile: false,
			position: { left, top: opensAbove ? wordBounds.top - 10 : wordBounds.bottom + 10, opensAbove },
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

	function cycleSpeed() {
		const next = PLAYBACK_RATES[(PLAYBACK_RATES.indexOf(playbackRate) + 1) % PLAYBACK_RATES.length];
		saveDialoguePlaybackRate(next, window.localStorage, userId);
	}

	const scene = current.line.scene || currentDialogue.scene;
	const dialogueTitle = (dialogue) => getLocalizedDialogueValue(dialogue, "title", locale);

	// A dialogue's length counts its lines plus the short pauses between them; null until every file has answered.
	const dialogueSeconds = dialogues.map((dialogue, di) => {
		const indexes = queue.map((item, index) => (item.di === di ? index : -1)).filter((index) => index >= 0);
		if (indexes.some((index) => lineSeconds[index] === undefined)) return null;
		return indexes.reduce((sum, index) => sum + lineSeconds[index], 0) + (LINE_GAP_MS / 1000) * (indexes.length - 1);
	});
	const totalSeconds = dialogueSeconds.every((value) => value !== null)
		? dialogueSeconds.reduce((sum, value) => sum + value, 0) + (DIALOGUE_GAP_MS / 1000) * (dialogues.length - 1)
		: null;
	const formatTime = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.round(seconds % 60) % 60).padStart(2, "0")}`;
	const characters = Object.entries(currentDialogue.characters || {});
	const characterCount = characters.length;
	const activeLine = current.line;
	const usesSpeakerSpecificScenes = new Set(currentDialogue.dialogue.map((line) => line.scene || currentDialogue.scene).filter(Boolean)).size > 1;

	// Same character placement as the single-dialogue listening page.
	function getCharacterPosition(characterIndex) {
		if (characterCount === 1) return "left-1/2 -translate-x-1/2";
		if (characterCount === 2) return characterIndex === 0 ? "left-0 sm:left-[16%]" : "right-0 sm:right-[16%]";
		if (characterCount >= 4) {
			// With four or more characters, spread them out so they do not touch.
			if (characterIndex === 0) return "left-[1%] sm:left-[2%]";
			if (characterIndex === characterCount - 1) return "right-[1%] sm:right-[2%]";
			return characterIndex % 2 === 1 ? "left-[20%] sm:left-[21%]" : "right-[20%] sm:right-[23%]";
		}
		if (characterIndex === 0) return "left-[2%] sm:left-[4%]";
		if (characterIndex === characterCount - 1) return "right-[3%] sm:right-[6%]";
		return characterIndex % 2 === 1 ? "left-[25%] sm:left-[28%]" : "right-[25%] sm:right-[28%]";
	}
	// Three subtitle lines at a time, with the one being spoken highlighted.
	const lines = currentDialogue.dialogue;
	const windowStart = Math.min(Math.max(0, current.li - 1), Math.max(0, lines.length - 3));
	const visibleLines = lines.slice(windowStart, windowStart + 3).map((line, offset) => ({ line, index: windowStart + offset }));

	// Time already listened: finished lines and their pauses, plus the line playing now.
	const elapsedSeconds = queue.slice(0, cursor).reduce((sum, _, index) => sum + (lineSeconds[index] || 0) + LINE_GAP_MS / 1000, 0) + (hasStarted ? lineTime : 0);

	return (
		<div data-keep-text-size className="min-h-screen px-4 pb-12 pt-6 text-main sm:px-10">
			<div className="mx-auto flex max-w-[1800px] flex-col gap-6">
				<div className="flex flex-wrap items-center gap-3.5">
					<Link href={`/dialogue/${lessonId}`} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-app bg-surface px-4 text-base font-semibold text-main transition hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
						<ArrowLeft size={20} aria-hidden="true" />
						{t("back")}
					</Link>
					<h1 className="m-0 text-2xl font-bold sm:text-[1.875rem] sm:leading-tight">{t("listenAllTitle")}</h1>
					{["a1", "a2"].includes(lesson.level?.toLowerCase()) && (
						<span className={`rounded-full px-3 py-0.5 text-sm font-bold ${lesson.level.toLowerCase() === "a2" ? "bg-violet-500/15 text-violet-700 dark:text-violet-300" : "bg-emerald-500/15 text-emerald-700 dark:bg-[#0f3d33] dark:text-[#34e0b0]"}`}>
							{lesson.level.toUpperCase()}
						</span>
					)}
					<span className="text-sm text-secondary sm:text-base">
						{getLocalizedDialogueValue(lesson, "title", locale)} · {t("listenAllSubtitle", { count: dialogues.length })}
					</span>
					{levelPair && (
						<nav aria-label={t("levelNavLabel")} className="relative ml-auto inline-grid shrink-0 grid-cols-2 items-center rounded-full border border-app bg-surface p-1 text-sm">
							<span aria-hidden="true" className={`absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-full transition-all duration-300 ease-out motion-reduce:transition-none ${levelPair[1] === lessonId ? "translate-x-full bg-violet-500/15 ring-1 ring-inset ring-violet-500/40" : "translate-x-0 bg-primary/15 ring-1 ring-inset ring-primary/40"}`} />
							{levelPair.map((id, index) => (
								<Link key={id} href={`/dialogue/${id}/listen-all`} aria-current={lessonId === id ? "page" : undefined} className={`relative z-10 whitespace-nowrap rounded-full px-4 py-2 text-center font-semibold transition-colors duration-300 ${lessonId === id ? (index === 1 ? "text-violet-700 dark:text-violet-300" : "text-primary") : "text-secondary hover:text-main"}`}>
									{index === 0 ? t("levelBasic") : t("levelExtended")}
								</Link>
							))}
						</nav>
					)}
				</div>

				<div className="flex flex-wrap items-start gap-6">
					<div className="flex min-w-0 flex-[1.7_1_560px] flex-col gap-4">
					{/* Player */}
					<div className="theme-dark-overlay overflow-hidden rounded-2xl border border-app bg-[#0b1020] shadow-xl">
						<div onClick={(event) => { if (!event.target.closest?.('[data-dictionary-token="true"]')) togglePlay(); }} className="relative h-[360px] cursor-pointer bg-cover bg-center max-sm:h-auto md:h-[460px] xl:aspect-video xl:h-auto xl:max-h-[72svh]">
							<div className={styles.stage}>
								{scene && (
									<A2MediaImage
										key={scene}
										src={scene}
										alt=""
										fill
										priority
										quality={DIALOGUE_IMAGE_QUALITY}
										sizes={SCENE_IMAGE_SIZES}
										aria-hidden="true"
										className="object-cover"
										style={{ animation: "dialogue-scene-fade-in 500ms ease-out both" }}
									/>
								)}
								<div className="absolute inset-0 bg-black/5" />
								<div className="absolute left-3 top-3 z-10 max-w-[calc(100%-1.5rem)] truncate rounded-full bg-black/70 px-3.5 py-1.5 text-base font-semibold text-white sm:text-lg">
									<span className="text-[#6ee7b7]">{current.di + 1}/{dialogues.length}</span><span className="sr-only"> · {dialogueTitle(currentDialogue)}</span>
								</div>
	
								{characters.map(([characterName, imageUrl], characterIndex) => {
									if (usesSpeakerSpecificScenes && activeLine.speaker !== characterName) return null;
									const isRightSide = characterCount > 1 && characterIndex === characterCount - 1;
									const isActive = activeLine.speaker === characterName;
									const isCrowded = characterCount >= 4;
									const characterSize =
										isCrowded
											? isActive
												? "h-[290px] scale-105 brightness-110 sm:h-[350px] xl:h-[min(50svh,480px)]"
												: "h-[275px] scale-100 brightness-75 sm:h-[335px] xl:h-[min(47svh,455px)]"
											: characterCount > 2
												? isActive
													? "h-[300px] scale-105 brightness-110 sm:h-[360px] xl:h-[min(52svh,500px)]"
													: "h-[280px] scale-100 brightness-75 sm:h-[340px] xl:h-[min(49svh,470px)]"
												: isActive
													? "h-[68vw] max-h-[290px] scale-100 brightness-110 sm:h-[420px] sm:max-h-none sm:scale-105 xl:h-[min(58svh,560px)]"
													: "h-[66vw] max-h-[280px] scale-100 brightness-75 sm:h-[395px] sm:max-h-none xl:h-[min(55svh,530px)]";
									return (
										<A2MediaImage
											key={characterName}
											data-active={isActive}
											data-solo={characterCount === 1}
											src={imageUrl}
											alt={characterName}
											width={400}
											height={520}
											sizes={CHARACTER_IMAGE_SIZES}
											quality={DIALOGUE_IMAGE_QUALITY}
											style={{ "--slot": `${((characterIndex + 0.5) / characterCount) * 100}%`, ...getCharacterHeightStyle(characterName, characters.map(([name]) => name)) }}
											className={`${styles.character} absolute bottom-0 w-auto object-contain transition-all duration-700 ease-out motion-reduce:transition-none ${getCharacterPosition(characterIndex)} ${hasStarted ? "translate-x-0 opacity-100" : isRightSide ? "translate-x-24 opacity-0" : "-translate-x-24 opacity-0"} ${characterSize}`}
										/>
									);
								})}
							</div>
	
							{/* Subtitle on the picture, shown once playback has started */}
							{hasStarted && (
								<div className="theme-dark-overlay absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/90 via-black/75 to-transparent px-4 pb-3 pt-16 text-center text-white [text-shadow:0_2px_8px_rgba(0,0,0,0.85)] md:px-12">
									<p className="text-sm font-bold uppercase tracking-wide text-[#34d399]">{activeLine.speaker}</p>
									<p className="dialogue-subtitle-text mt-0.5 text-lg font-semibold leading-snug md:text-2xl">{activeLine.text && renderSubtitleTokens(activeLine.text, handleSubtitleWordClick, selectedLookup?.lineIndex === cursor ? selectedLookup : null)}</p>
									{showTranslation && activeLine.translation && <p className="mt-1 text-base leading-snug text-white md:text-lg">{activeLine.translation}</p>}
								</div>
							)}
						</div>
					</div>

						{/* Subtitle card */}
						{showLowerSubtitles && (
							<div className="flex flex-col gap-3.5 rounded-2xl border border-app bg-surface px-6 py-5">
								{visibleLines.map(({ line, index }) => {
									const active = index === current.li;
									return (
										<div key={`${current.di}-${index}`} className={`flex flex-col gap-1 rounded-[10px] px-3.5 py-2.5 transition-[background-color,opacity] duration-500 ease-in-out motion-reduce:transition-none ${active ? "bg-primary-soft opacity-100" : "bg-transparent opacity-[.62]"}`}>
											<span className="text-xs font-bold uppercase tracking-[0.04em] text-emerald-700 dark:text-[#34e0b0]">{line.speaker}</span>
											<span className="text-xl font-semibold leading-[1.4] text-main">{line.text}</span>
											{showTranslation && line.translation && <span className="text-base leading-[1.4] text-secondary">{line.translation}</span>}
										</div>
									);
								})}
							</div>
						)}

						{/* Progress and controls */}
						<div className="flex flex-col gap-4 rounded-2xl border border-app bg-surface px-6 py-[18px]">
							<div className="flex gap-1">
								{dialogues.map((dialogue, di) => {
									const done = di < current.di ? 100 : di === current.di ? Math.round(((current.li + 1) / dialogue.dialogue.length) * 100) : 0;
									return (
										<button
											key={dialogue.id}
											type="button"
											onClick={() => goToDialogue(di)}
											aria-label={`${di + 1}. ${dialogueTitle(dialogue)}`}
											className="relative h-3 min-w-0 flex-1 overflow-hidden rounded-md bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
											style={{ flexGrow: dialogue.dialogue.length }}
										>
											<span className="absolute inset-y-0 left-0 bg-emerald-500 transition-[width] duration-300 motion-reduce:transition-none dark:bg-[#34e0b0]" style={{ width: `${done}%` }} />
										</button>
									);
								})}
							</div>
							<div className="flex flex-wrap items-center justify-between gap-4">
								<div className="flex min-w-[110px] items-center gap-3 text-sm text-secondary">
									<div className="group flex items-center gap-1" >
										<button
											type="button"
											onClick={() => setMuted((value) => !value)}
											aria-pressed={muted}
											aria-label={t("listenAllVolume")}
											title={t("listenAllVolume")}
											className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-app text-main transition hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
										>
											{muted || volume === 0 ? <VolumeX size={18} aria-hidden="true" /> : volume < 0.5 ? <Volume1 size={18} aria-hidden="true" /> : <Volume2 size={18} aria-hidden="true" />}
										</button>
										<input
											type="range"
											min="0"
											max="1"
											step="0.05"
											value={muted ? 0 : volume}
											onChange={(event) => {
												const next = Number(event.target.value);
												setVolume(next);
												setMuted(next === 0);
											}}
											aria-label={t("listenAllVolume")}
											className="hidden h-1.5 w-0 cursor-pointer opacity-0 accent-emerald-500 transition-all duration-300 group-focus-within:w-20 group-focus-within:opacity-100 group-hover:w-20 group-hover:opacity-100 motion-reduce:transition-none sm:block dark:accent-[#34e0b0]"
										/>
									</div>
									<span>{totalSeconds !== null ? `${formatTime(Math.min(elapsedSeconds, totalSeconds))} / ${formatTime(totalSeconds)}` : null}</span>
								</div>
								<div className="flex items-center gap-[18px]">
									<button type="button" onClick={handlePrevious} disabled={cursor === 0} aria-label={t("previousDialogueLine")} title={t("previousDialogueLine")} className="grid h-11 w-11 place-items-center rounded-full border border-app text-main transition hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-40">
										<SkipBack size={20} fill="currentColor" aria-hidden="true" />
									</button>
									<button type="button" onClick={togglePlay} aria-label={t(isPlaying ? "listenAllPause" : "listenAllPlay")} className="grid h-[60px] w-[60px] place-items-center rounded-full bg-emerald-500 text-[#062a21] transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary dark:bg-[#34e0b0]">
										{isPlaying ? <Pause size={26} fill="currentColor" aria-hidden="true" /> : <Play size={26} fill="currentColor" aria-hidden="true" />}
									</button>
									<button type="button" onClick={handleNext} disabled={cursor >= queue.length - 1} aria-label={t("nextDialogueLine")} title={t("nextDialogueLine")} className="grid h-11 w-11 place-items-center rounded-full border border-app text-main transition hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-40">
										<SkipForward size={20} fill="currentColor" aria-hidden="true" />
									</button>
								</div>
								<div className="flex min-w-[110px] items-center justify-end gap-2.5">
									<button
										type="button"
										onClick={cycleSpeed}
										aria-label={t("listenAllSpeed")}
										className="min-h-11 rounded-full border border-app px-4 text-sm font-semibold text-main transition hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
									>
										{playbackRate}x
									</button>
									<button
										type="button"
										onClick={() => setShowLowerSubtitles((open) => !open)}
										aria-pressed={showLowerSubtitles}
										aria-label={t("listenAllLowerCaptions")}
										title={t("listenAllLowerCaptions")}
										className={`grid h-11 w-11 place-items-center rounded-full border transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${showLowerSubtitles ? "border-emerald-500 bg-emerald-500 text-[#062a21] dark:border-[#34e0b0] dark:bg-[#34e0b0]" : "border-app text-main hover:bg-hover"}`}
									>
										<Captions size={18} aria-hidden="true" />
									</button>
									<button
										type="button"
										onClick={() => setShowTranslation((open) => !open)}
										aria-pressed={showTranslation}
										className={`min-h-11 rounded-full border px-4 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${showTranslation ? "border-emerald-500 bg-emerald-500 text-[#062a21] dark:border-[#34e0b0] dark:bg-[#34e0b0]" : "border-app text-main hover:bg-hover"}`}
									>
										{t("listenAllTranslation")}
									</button>
								</div>
							</div>
						</div>

					<audio
						ref={audioRef}
						preload="auto"
						onEnded={handleEnded}
						onTimeUpdate={(event) => setLineTime(event.currentTarget.currentTime)}
						onPlay={() => {
							setAudioError(null);
							setIsPlaying(true);
						}}
						onError={(event) => {
							if (!activeUrlRef.current || event.currentTarget.src !== activeUrlRef.current) return;
							const fallback = mediaFallback(event.currentTarget.src);
							if (fallback) {
								const audio = event.currentTarget;
								attemptRef.current += 1;
								audio.src = fallback;
								activeUrlRef.current = audio.src;
								void audio.play().catch(() => {
									setIsPlaying(false);
									setAudioError("failed");
								});
								return;
							}
							setIsPlaying(false);
							setAudioError("failed");
						}}
					/>
						{audioError && (
							<p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-2 text-sm text-main">
								{t("dialogueAudioPlaybackFailed")}
							</p>
						)}
					</div>

					{/* Playlist */}
					<div className="flex min-w-0 flex-[1_1_320px] flex-col gap-3">
						<h2 className="m-0 text-xl font-bold text-main">{t("listenAllPlaylist")}</h2>
						<ul className="m-0 flex list-none flex-col gap-3 p-0">
							{dialogues.map((dialogue, di) => {
								const active = di === current.di;
								const done = di < current.di;
								return (
									<li key={dialogue.id}>
										<button
											type="button"
											onClick={() => goToDialogue(di)}
											aria-current={active ? "true" : undefined}
											className={`flex min-h-16 w-full items-center gap-3.5 rounded-[14px] border px-4 py-3.5 text-left text-main transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${active ? "border-emerald-500 bg-primary-soft dark:border-[#34e0b0]" : "border-app bg-surface hover:bg-hover"}`}
										>
											<span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full text-base font-bold ${done ? "bg-emerald-500 text-[#062a21] dark:bg-[#34e0b0]" : "bg-surface-muted text-main"}`}>{di + 1}</span>
											<span className="flex min-w-0 flex-1 flex-col gap-1">
												<span className="truncate text-lg font-semibold">{dialogueTitle(dialogue)}</span>
												<span className="text-sm text-secondary">{dialogueSeconds[di] !== null ? formatTime(dialogueSeconds[di]) : t("listenAllLineCount", { count: dialogue.dialogue.length })}</span>
											</span>
											{active && isPlaying && <span className="shrink-0 text-sm font-semibold text-emerald-700 dark:text-[#34e0b0]">{t("listenAllNowPlaying")}</span>}
										</button>
									</li>
								);
							})}
						</ul>
						<p className="m-0 px-0.5 py-1 text-sm leading-normal text-secondary">{t("listenAllHint")}</p>
					</div>
				</div>

				<DialogueWordPopup
					lookup={selectedLookup?.lineIndex === cursor ? selectedLookup : null}
					popupRef={dictionaryPopupRef}
					onPronounce={handlePronounceLookup}
					onSwitch={(switchTo) => setSelectedLookup((previous) => ({ ...previous, ...switchTo }))}
					example={{ english: activeLine.text, vietnamese: activeLine.translation }}
					source={{ lessonId, dialogueId: currentDialogue.id }}
				/>

				<style jsx global>{`
					@keyframes dialogue-scene-fade-in {
						from { opacity: 0.35; }
						to { opacity: 1; }
					}
				`}</style>
			</div>
		</div>
	);
}
