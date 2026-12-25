"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { ArrowLeft, MessagesSquare, Pause, Play, SkipBack, SkipForward, Volume1, Volume2, VolumeX } from "lucide-react";
import styles from "./DialoguePlayer.module.css";
import A2MediaImage from "./A2MediaImage";
import DialogueWordPopup from "./DialogueWordPopup";
import renderSubtitleTokens from "./renderSubtitleTokens";
import { findLessonLookup } from "@/app/_lib/dictionary/findLessonLookup";
import { mediaFallback } from "../_lib/media.mjs";
import { buildSpeakerColors, getSpeakerColor } from "@/app/_lib/dialogue/speakerColor.mjs";
import { getCharacterHeightStyle } from "@/app/_lib/dialogue/characterHeight.mjs";
import { getLocalizedDialogueValue } from "@/app/_lib/dialogue/localization";
import { getDialogueAudioFailureKind } from "@/app/_lib/dialogue/dialogueAudioFailure.mjs";
import { PLAYBACK_RATES, saveDialoguePlaybackRate } from "@/app/_lib/dialogue/playbackRate.mjs";
import useDialoguePlaybackRate from "@/app/_hooks/useDialoguePlaybackRate";
import { useAuth } from "@/app/_contexts/AuthContext";
import { CHARACTER_IMAGE_SIZES, DIALOGUE_IMAGE_QUALITY, SCENE_IMAGE_SIZES } from "@/app/_lib/dialogue/preloadImages";

const LINE_GAP_MS = 300;
const DIALOGUE_GAP_MS = 900;
const CAPTION_MODES = [
	{ value: "off", labelKey: "listenAllCaptionsOff" },
	{ value: "english", labelKey: "listenAllCaptionsEnglish" },
	{ value: "both", labelKey: "listenAllCaptionsBoth" },
];

// Plays every dialogue of a course one after another, reusing the lines' own audio files.
export default function CourseListenPlayer({ lesson, lessonId, levelPair = null }) {
	const t = useTranslations("DialogueFeature");
	const locale = useLocale();
	const { user } = useAuth();
	const userId = user?._id || user?.id || null;
	const playbackRate = useDialoguePlaybackRate();

	const dialogues = useMemo(() => lesson.dialogues.filter((item) => item.dialogue?.length > 0), [lesson]);
	const speakerColors = useMemo(() => buildSpeakerColors(dialogues.flatMap((item) => item.dialogue.map((line) => line.speaker))), [dialogues]);
	const queue = useMemo(
		() => dialogues.flatMap((dialogue, di) => dialogue.dialogue.map((line, li) => ({ di, li, line }))),
		[dialogues],
	);
	const firstIndexOf = useMemo(() => dialogues.map((_, di) => queue.findIndex((item) => item.di === di)), [dialogues, queue]);

	const [cursor, setCursor] = useState(0);
	const [isPlaying, setIsPlaying] = useState(false);
	const [captionMode, setCaptionMode] = useState("english");
	const showTranslation = captionMode === "both";
	const [audioError, setAudioError] = useState(null);
	const [hasStarted, setHasStarted] = useState(false);
	const [sideView, setSideView] = useState("playlist");
	const transcriptRef = useRef(null);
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
		setLineTime(0);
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
		setLineTime(0);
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

	// Keep the spoken line in view by scrolling only the transcript, never the page.
	useEffect(() => {
		const list = transcriptRef.current;
		const active = list?.querySelector('[aria-current="true"]');
		if (!active) return;
		const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
		list.scrollTo({ top: active.offsetTop - (list.clientHeight - active.offsetHeight) / 2, behavior: reduceMotion ? "auto" : "smooth" });
	}, [cursor, sideView]);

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

	// Time already listened in this dialogue: finished lines and their pauses, plus the line playing now.
	const dialogueElapsed = queue
		.slice(firstIndexOf[current.di], cursor)
		.reduce((sum, _, offset) => sum + (lineSeconds[firstIndexOf[current.di] + offset] || 0) + LINE_GAP_MS / 1000, 0) + (hasStarted ? lineTime : 0);
	const elapsedSeconds = dialogueSeconds.slice(0, current.di).reduce((sum, value) => sum + (value || 0) + DIALOGUE_GAP_MS / 1000, 0) + dialogueElapsed;
	// Until the audio lengths are known, fall back to counting finished lines.
	const dialogueProgress = dialogueSeconds[current.di]
		? Math.min(100, (dialogueElapsed / dialogueSeconds[current.di]) * 100)
		: (current.li / currentDialogue.dialogue.length) * 100;

	return (
		<div data-keep-text-size data-listen-level={lesson.level?.toLowerCase()} className="min-h-screen px-4 pb-12 pt-3 text-main sm:px-10">
			<div className="mx-auto flex max-w-[1800px] flex-col gap-3">
				{/* Same breadcrumb as the exercise pages. */}
				<div className="flex min-w-0 items-center gap-3">
					<Link href={`/dialogue/${lessonId}`} className="-ml-2 inline-flex min-h-10 shrink-0 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-secondary transition hover:bg-surface-muted hover:text-main">
						<ArrowLeft size={18} aria-hidden="true" />
						{t("exit")}
					</Link>
					<div className="flex min-w-0 items-center gap-2 text-sm sm:text-base">
						<MessagesSquare size={20} className="shrink-0 text-muted" aria-hidden="true" />
						<span className="hidden truncate text-muted sm:inline">{getLocalizedDialogueValue(lesson, "title", locale)}</span>
						<span className="hidden text-muted sm:inline">/</span>
						<h1 className="m-0 truncate text-sm font-bold text-main sm:text-base">{t("listenAllTitle")}</h1>
						{/* The level switch on the picture already names the level; show it here only without one. */}
						{!levelPair && ["a1", "a2"].includes(lesson.level?.toLowerCase()) && <span className="shrink-0 text-muted">· {lesson.level.toUpperCase()}</span>}
					</div>
				</div>

				<div className="flex flex-wrap items-start gap-6">
					<div className="flex min-w-0 flex-[1.7_1_560px] flex-col gap-4">
					{/* Player */}
					<div className="overflow-hidden rounded-2xl border border-app bg-surface shadow-xl">
					<div className="theme-dark-overlay overflow-hidden bg-[#0b1020]">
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
									<span className="text-[color:var(--listen-counter,#6ee7b7)]">{current.di + 1}/{dialogues.length}</span><span className="sr-only"> · {dialogueTitle(currentDialogue)}</span>
								</div>
	
								{/* Level switch on the picture, mirroring the counter on the other corner. */}
								{levelPair && (
									<nav aria-label={t("levelNavLabel")} onClick={(event) => event.stopPropagation()} className="absolute right-3 top-3 z-30 flex gap-1 rounded-full bg-black/70 p-1 text-sm font-semibold backdrop-blur-sm">
										{levelPair.map((id, index) => (
											<Link key={id} href={`/dialogue/${id}/listen-all`} aria-label={index === 0 ? t("levelBasic") : t("levelExtended")} title={index === 0 ? t("levelBasic") : t("levelExtended")} aria-current={lessonId === id ? "page" : undefined} className={`grid h-9 min-w-11 place-items-center rounded-full px-3 transition-colors focus-visible:outline-2 focus-visible:outline-white ${lessonId !== id ? "text-white hover:bg-white/15" : index === 1 ? "bg-[#c4b5fd] !text-[#1e1240]" : "bg-[#34d399] !text-[#062a21]"}`}>
												{index === 0 ? "A1" : "A2"}
											</Link>
										))}
									</nav>
								)}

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
							{hasStarted && captionMode !== "off" && (
								<div className="theme-dark-overlay absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/90 via-black/75 to-transparent px-4 pb-3 pt-16 text-center text-white [text-shadow:0_2px_8px_rgba(0,0,0,0.85)] md:px-12">
									<p className={`text-sm font-bold uppercase tracking-wide ${getSpeakerColor(activeLine.speaker, speakerColors).onImage}`}>{activeLine.speaker}</p>
									<p className="dialogue-subtitle-text mt-0.5 text-lg font-semibold leading-snug md:text-2xl">{activeLine.text && renderSubtitleTokens(activeLine.text, handleSubtitleWordClick, selectedLookup?.lineIndex === cursor ? selectedLookup : null)}</p>
									{showTranslation && activeLine.translation && <p className="mt-1 text-base leading-snug text-white md:text-lg">{activeLine.translation}</p>}
								</div>
							)}
						</div>
					</div>

						{/* Progress and controls */}
						<div className="flex flex-col gap-1 px-4 pb-3 pt-1.5 sm:px-5">
							<div className="flex gap-1">
								{dialogues.map((dialogue, di) => {
									const done = di < current.di ? 100 : di === current.di ? dialogueProgress : 0;
									return (
										<button
											key={dialogue.id}
											type="button"
											onClick={() => goToDialogue(di)}
											aria-label={`${di + 1}. ${dialogueTitle(dialogue)}`}
											className="group/bar flex h-5 min-w-0 flex-1 cursor-pointer items-center rounded-full focus-visible:outline-2 focus-visible:outline-primary"
											style={{ flexGrow: dialogue.dialogue.length }}
										>
											<span className="relative block h-1 w-full overflow-hidden rounded-full bg-slate-500/25 transition-[height] group-hover/bar:h-1.5 motion-reduce:transition-none">
												<span className="absolute inset-y-0 left-0 rounded-full bg-emerald-500 transition-[width] duration-300 motion-reduce:transition-none dark:bg-[var(--listen-accent,#34e0b0)]" style={{ width: `${done}%` }} />
											</span>
										</button>
									);
								})}
							</div>
							<div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 max-sm:justify-center lg:grid lg:grid-cols-[1fr_auto_1fr]">
								<div className="flex items-center gap-1.5 text-sm tabular-nums text-secondary">
									<div className="group flex items-center gap-1" >
										<button
											type="button"
											onClick={() => setMuted((value) => !value)}
											aria-pressed={muted}
											aria-label={t("listenAllVolume")}
											title={t("listenAllVolume")}
											className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-secondary transition hover:text-main hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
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
											className="hidden h-1.5 w-0 cursor-pointer opacity-0 accent-emerald-500 transition-all duration-300 group-focus-within:w-20 group-focus-within:opacity-100 group-hover:w-20 group-hover:opacity-100 motion-reduce:transition-none sm:block dark:accent-[var(--listen-accent,#34e0b0)]"
										/>
									</div>
									<span>{totalSeconds !== null ? `${formatTime(Math.min(elapsedSeconds, totalSeconds))} / ${formatTime(totalSeconds)}` : null}</span>
								</div>
								<div className="flex items-center gap-2">
									<button type="button" onClick={handlePrevious} disabled={cursor === 0} aria-label={t("previousDialogueLine")} title={t("previousDialogueLine")} className="grid h-11 w-11 place-items-center rounded-full text-main transition hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-40">
										<SkipBack size={20} fill="currentColor" aria-hidden="true" />
									</button>
									<button type="button" onClick={togglePlay} aria-label={t(isPlaying ? "listenAllPause" : "listenAllPlay")} className="grid h-[52px] w-[52px] place-items-center rounded-full bg-emerald-500 text-[color:var(--listen-on-accent,#062a21)] transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary dark:bg-[var(--listen-accent,#34e0b0)]">
										{isPlaying ? <Pause size={22} fill="currentColor" aria-hidden="true" /> : <Play size={22} fill="currentColor" aria-hidden="true" className="ml-0.5" />}
									</button>
									<button type="button" onClick={handleNext} disabled={cursor >= queue.length - 1} aria-label={t("nextDialogueLine")} title={t("nextDialogueLine")} className="grid h-11 w-11 place-items-center rounded-full text-main transition hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-40">
										<SkipForward size={20} fill="currentColor" aria-hidden="true" />
									</button>
								</div>
								<div className="flex items-center justify-end gap-2">
									<button
										type="button"
										onClick={cycleSpeed}
										aria-label={t("listenAllSpeed")}
										className="min-h-11 min-w-11 rounded-full px-2 text-sm font-semibold tabular-nums text-secondary transition hover:bg-hover hover:text-main focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
									>
										{playbackRate}x
									</button>
									<div role="group" aria-label={t("listenAllCaptions")} className="inline-flex rounded-full bg-surface-muted p-0.5 text-xs font-semibold">
										{CAPTION_MODES.map(({ value, labelKey }) => (
											<button
												key={value}
												type="button"
												onClick={() => {
													setCaptionMode(value);
													// Show the text in one place only: the transcript column takes over when captions are off.
													setSideView(value === "off" ? "transcript" : "playlist");
												}}
												aria-pressed={captionMode === value}
												className={`min-h-9 whitespace-nowrap rounded-full px-2.5 transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${captionMode === value ? "bg-primary-soft text-brand-text" : "text-secondary hover:text-main"}`}
											>
												{t(labelKey)}
											</button>
										))}
									</div>
								</div>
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
						<div className="overflow-hidden rounded-2xl border border-app bg-surface">
							<div className="grid grid-cols-2 border-b border-app text-base font-semibold">
								{[["playlist", "listenAllPlaylist"], ["transcript", "listenAllTranscript"]].map(([value, labelKey]) => (
									<button
										key={value}
										type="button"
										onClick={() => setSideView(value)}
										aria-pressed={sideView === value}
										className={`-mb-px min-h-12 border-b-2 px-3 transition focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary ${sideView === value ? "border-primary text-brand-text" : "border-transparent text-secondary hover:text-main"}`}
									>
										{t(labelKey)}
									</button>
								))}
							</div>
							{sideView === "transcript" ? (
								<ol ref={transcriptRef} className="relative m-0 flex max-h-[60svh] list-none flex-col overflow-y-auto p-0 [scrollbar-color:rgb(100_116_139/0.4)_transparent] [scrollbar-width:thin]">
									{currentDialogue.dialogue.map((line, li) => {
										const active = li === current.li;
										return (
											<li key={`${current.di}-${li}`} className="border-b border-app last:border-b-0">
												<button
													type="button"
													onClick={() => playAt(firstIndexOf[current.di] + li)}
													aria-current={active ? "true" : undefined}
													className={`flex w-full flex-col gap-0.5 px-4 py-3 text-left transition-colors duration-300 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none ${active ? "bg-primary-soft text-main" : "text-secondary hover:bg-[color-mix(in_srgb,var(--sj-primary)_7%,transparent)] hover:text-main"}`}
												>
													<span className={`text-[0.8125rem] font-medium ${getSpeakerColor(line.speaker, speakerColors).text}`}>{line.speaker}</span>
													<span className="text-base font-normal leading-normal">{line.text}</span>
													{showTranslation && line.translation && <span className="text-sm leading-snug text-secondary">{line.translation}</span>}
												</button>
											</li>
										);
									})}
								</ol>
							) : (
								<ul className="m-0 flex list-none flex-col p-0">
									{dialogues.map((dialogue, di) => {
										const active = di === current.di;
										return (
											<li key={dialogue.id} className="border-b border-app last:border-b-0">
												<button
													type="button"
													onClick={() => goToDialogue(di)}
													aria-current={active ? "true" : undefined}
													className={`flex min-h-16 w-full items-center gap-4 px-4 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary ${active ? "bg-primary-soft text-brand-text" : "text-main hover:bg-[color-mix(in_srgb,var(--sj-primary)_7%,transparent)]"}`}
												>
													<span className={`w-5 shrink-0 text-center text-base font-semibold tabular-nums ${active ? "" : "text-secondary"}`}>{di + 1}</span>
													<span className="min-w-0 flex-1 truncate text-lg font-semibold">{dialogueTitle(dialogue)}</span>
													{active && isPlaying && <span className="shrink-0 text-sm font-semibold">{t("listenAllNowPlaying")}</span>}
													<span className="shrink-0 text-sm tabular-nums text-secondary">{dialogueSeconds[di] !== null ? formatTime(dialogueSeconds[di]) : t("listenAllLineCount", { count: dialogue.dialogue.length })}</span>
												</button>
											</li>
										);
									})}
								</ul>
							)}
						</div>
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
