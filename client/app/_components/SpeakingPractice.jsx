"use client";

import Image from "next/image";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ArrowLeft, ClipboardList, X, Eye, EyeOff, ChevronsLeft, ChevronsRight, Check, TriangleAlert, CircleCheck, CircleX, LoaderCircle, MessagesSquare, Mic, Play, RotateCcw, Square, Volume2 } from "lucide-react";
import { Link, usePathname } from "@/i18n/navigation";
import A2MediaImage from "@/app/_components/A2MediaImage";
import { useAuth } from "@/app/_contexts/AuthContext";
import useDialogueShortcuts from "@/app/_hooks/useDialogueShortcuts";
import { scoreSpeaking } from "@/app/_lib/speakingScore.mjs";
import { mediaFallback } from "@/app/_lib/media.mjs";
import { useWordPronunciation } from "@/app/_lib/useWordPronunciation.mjs";
import { playCelebrationNotes, playCelebrationSfx, playQuizSfx, playQuizTones, QUIZ_SFX_MUTED_KEY } from "@/app/_lib/quizSfx.mjs";

const MAX_RECORDING_MS = 12000;
const MAX_ATTEMPTS = 3;
const RECORDER_TYPES = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];
// Speech only needs a small file: faster upload and cheaper transcription.
const RECORDER_BITRATE = 32000;
// The mic level is checked a few times a second: recording stops by itself once the learner
// has spoken and then been quiet for a moment, and a take with no voice is not sent at all.
const LEVEL_CHECK_MS = 50;
const VOICE_LEVEL = 0.02;
const VOICE_MIN_MS = 150;
const SILENCE_STOP_MS = 1500;
const MIN_RECORDING_MS = 600;
// Below this loudness for the whole take, nothing was said (kept lower than VOICE_LEVEL for soft voices).
const SILENT_PEAK = 0.008;

// Same right/wrong sounds as the other exercises, honouring their mute setting.
function soundsMuted() {
	try { return localStorage.getItem(QUIZ_SFX_MUTED_KEY) === "1"; } catch { return false; }
}

// "Chicago." -> "Chicago", for playing and naming a single word.
function spokenWord(word) {
	return word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
}

// Plays lesson audio, switching once to the /public copy if the media host fails.
function playLessonAudio(url, onEnded) {
	const player = new Audio(url);
	player.onended = onEnded;
	player.onerror = () => {
		const local = mediaFallback(player.src);
		if (!local) return;
		player.onerror = null;
		player.src = local;
		player.play().catch(() => {});
	};
	return player;
}

function pickRecorderType() {
	if (typeof MediaRecorder === "undefined") return null;
	return RECORDER_TYPES.find((type) => MediaRecorder.isTypeSupported(type)) ?? "";
}

// Follows the mic loudness. `works` stays false when the browser gives no level readings
// (for example a suspended audio context); then the take is handled exactly as before.
function watchLevel(source, onSilence) {
	const state = { works: false, voice: false, peak: 0, timer: null, context: null };
	const AudioContextClass = typeof window === "undefined" ? null : window.AudioContext || window.webkitAudioContext;
	if (!AudioContextClass) return state;
	try {
		const context = new AudioContextClass();
		state.context = context;
		context.resume?.().catch(() => {});
		const analyser = context.createAnalyser();
		analyser.fftSize = 1024;
		context.createMediaStreamSource(source).connect(analyser);
		const samples = new Float32Array(analyser.fftSize);
		let loudSince = 0;
		let quietSince = 0;
		state.timer = setInterval(() => {
			analyser.getFloatTimeDomainData(samples);
			let sum = 0;
			for (const value of samples) sum += value * value;
			const level = Math.sqrt(sum / samples.length);
			const now = Date.now();
			if (level > 0.0005) state.works = true;
			state.peak = Math.max(state.peak, level);
			if (level >= VOICE_LEVEL) {
				quietSince = 0;
				loudSince ||= now;
				if (now - loudSince >= VOICE_MIN_MS) state.voice = true;
			} else {
				loudSince = 0;
				quietSince ||= now;
				if (state.voice && now - quietSince >= SILENCE_STOP_MS) onSilence();
			}
		}, LEVEL_CHECK_MS);
	} catch {
		// No level meter: record until the learner taps stop, as before.
	}
	return state;
}

// One sentence at a time: hear the model, say it, see which words were right.
export default function SpeakingPractice({ lessonId, dialogueId, lines, scene, characters = {}, dialogueTitle, exercisesHref, onClose }) {
	const tAll = useTranslations("DialogueFeature");
	const t = useTranslations("DialogueFeature.speaking");
	const locale = useLocale();
	const pathname = usePathname();
	const { user, loading: authLoading } = useAuth();
	const userId = user?._id || user?.id;
	const sentences = useMemo(() => lines.filter((line) => line.text?.trim()), [lines]);
	const [index, setIndex] = useState(0);
	const [phase, setPhase] = useState("idle"); // idle | recording | checking | result
	const [result, setResult] = useState(null);
	const [heard, setHeard] = useState("");
	const [attempts, setAttempts] = useState(0);
	const [error, setError] = useState("");
	const [showText, setShowText] = useState(true);
	const [showTranslation, setShowTranslation] = useState(false);
	// Per sentence: true passed, false skipped, undefined not done yet. Drives the segmented progress bar.
	const [outcomes, setOutcomes] = useState([]);
	// XP the server gave for each sentence (only a first pass counts).
	const [xpByLine, setXpByLine] = useState({});
	const [finished, setFinished] = useState(false);
	// Which learner's saved progress has been loaded; until then the first model line waits,
	// so a return visit does not play sentence 1 and then jump.
	const [progressFor, setProgressFor] = useState(null);
	// After "practise again" every sentence is visited in order, passed ones included.
	const [reviewAll, setReviewAll] = useState(false);
	const [countdown, setCountdown] = useState(false);
	const [seconds, setSeconds] = useState(0);
	// The character shows up with each new sentence and steps away once the model line has been played.
	const [characterVisible, setCharacterVisible] = useState(true);
	const [isExitOpen, setIsExitOpen] = useState(false);
	const keepButtonRef = useRef(null);
	const recorder = useRef(null);
	const stream = useRef(null);
	const stopTimer = useRef(null);
	const meter = useRef(null);
	const audio = useRef(null);
	const sfx = useRef(null);
	const actionRef = useRef(null);
	const { play: playWord } = useWordPronunciation();
	const line = sentences[index];
	const passedCount = outcomes.filter(Boolean).length;
	const progressReady = !authLoading && (!userId || progressFor === userId);

	// Sentences already said right on an earlier visit: shown green, and the practice starts
	// at the first one still to do. If they are all done, the summary shows straight away.
	useEffect(() => {
		if (authLoading || !userId) return undefined;
		let active = true;
		fetch(`/api/v1/speech/progress?${new URLSearchParams({ lessonId, dialogueId })}`, { credentials: "include", cache: "no-store" })
			.then((response) => (response.ok ? response.json() : null))
			.then((json) => {
				if (!active) return;
				const passed = new Set((json?.data?.passed ?? []).filter((value) => Number.isInteger(value) && value >= 0 && value < sentences.length));
				if (passed.size) {
					setOutcomes(sentences.map((_, i) => (passed.has(i) ? true : undefined)));
					const first = sentences.findIndex((_, i) => !passed.has(i));
					if (first === -1) setFinished(true);
					else setIndex(first);
				}
			})
			.catch(() => {})
			.finally(() => { if (active) setProgressFor(userId); });
		return () => { active = false; };
	}, [authLoading, userId, lessonId, dialogueId, sentences]);

	// Sounds play on one audio context started during the learner's tap. A context created later
	// (after the network answer) can stay silent, above all on iPhone.
	function unlockSounds() {
		if (soundsMuted()) return;
		try {
			const AudioContextClass = window.AudioContext || window.webkitAudioContext;
			if (!AudioContextClass) return;
			if (!sfx.current || sfx.current.state === "closed") sfx.current = new AudioContextClass();
			if (sfx.current.state !== "running") sfx.current.resume().catch(() => {});
		} catch { /* Sounds are optional. */ }
	}
	function playSound(kind) {
		if (soundsMuted()) return;
		const context = sfx.current;
		if (context?.state === "running") {
			try {
				if (kind === "finish") playCelebrationNotes(context, false);
				else playQuizTones(context, kind === "correct");
				return;
			} catch { /* Fall back to a one-off context below. */ }
		}
		if (kind === "finish") void playCelebrationSfx();
		else void playQuizSfx(kind === "correct");
	}
	useEffect(() => () => { sfx.current?.close().catch(() => {}); }, []);
	const totalXp = Object.values(xpByLine).reduce((sum, value) => sum + value, 0);

	useEffect(() => {
		if (!isExitOpen) return;
		keepButtonRef.current?.focus();
		const onKeyDown = (event) => { if (event.key === "Escape") setIsExitOpen(false); };
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, [isExitOpen]);

	// On a phone the result can push the main button below the fold; bring it back into view.
	useEffect(() => {
		if (phase === "result") actionRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
	}, [phase]);

	const releaseMic = useCallback(() => {
		clearTimeout(stopTimer.current);
		clearInterval(meter.current?.timer);
		meter.current?.context?.close().catch(() => {});
		meter.current = null;
		stream.current?.getTracks().forEach((track) => track.stop());
		stream.current = null;
	}, []);
	// Whole seconds spoken so far, shown next to the time bar while recording.
	useEffect(() => {
		if (phase !== "recording") return undefined;
		const started = Date.now();
		const timer = setInterval(() => setSeconds(Math.min(MAX_RECORDING_MS / 1000, Math.floor((Date.now() - started) / 1000))), 250);
		return () => clearInterval(timer);
	}, [phase]);

	useEffect(() => () => {
		releaseMic();
		audio.current?.pause();
	}, [releaseMic]);

	function playModel() {
		if (!line?.audioUrl) return;
		audio.current?.pause();
		audio.current = playLessonAudio(line.audioUrl, () => setCharacterVisible(false));
		const current = audio.current;
		current.play().then(() => setCharacterVisible(true)).catch(() => {});
	}

	// Every new sentence starts by playing the model line on its own (the browser may block the very first one).
	const modelUrl = line?.audioUrl;
	useEffect(() => {
		if (!modelUrl || finished || !progressReady) return;
		audio.current?.pause();
		const current = playLessonAudio(modelUrl, () => setCharacterVisible(false));
		audio.current = current;
		current.play().catch(() => {});
	}, [modelUrl, index, finished, progressReady]);

	async function send(blob) {
		setPhase("checking");
		try {
			const response = await fetch(`/api/v1/speech/transcribe?${new URLSearchParams({ lessonId, dialogueId, line: String(index) })}`, {
				method: "POST",
				credentials: "include",
				headers: { "Content-Type": blob.type || "audio/webm" },
				body: blob,
			});
			if (!response.ok) {
				const code = (await response.json().catch(() => null))?.code;
				setError(response.status === 429 || code === "speechDailyLimit" ? "tooMany" : response.status === 503 ? "unavailable" : response.status === 401 ? "login" : "failed");
				setPhase("idle");
				return;
			}
			const data = (await response.json()).data;
			const text = data?.text ?? "";
			if (data?.xp?.awarded > 0) setXpByLine((current) => ({ ...current, [index]: data.xp.awarded }));
			const score = scoreSpeaking(line.text, text);
			setHeard(text);
			setResult(score);
			setAttempts((count) => count + 1);
			if (score.passed) setOutcomes((current) => Object.assign([...current], { [index]: true }));
			setPhase("result");
			playSound(score.passed ? "correct" : "wrong");
		} catch {
			setError("failed");
			setPhase("idle");
		}
	}

	async function startRecording() {
		setError("");
		if (!user) { setError("login"); return; }
		const type = pickRecorderType();
		if (type === null || !navigator.mediaDevices?.getUserMedia) {
			setError("unsupported");
			return;
		}
		audio.current?.pause();
		try {
			stream.current = await navigator.mediaDevices.getUserMedia({ audio: true });
		} catch {
			setError("micDenied");
			return;
		}
		const chunks = [];
		let media;
		try {
			media = new MediaRecorder(stream.current, { ...(type ? { mimeType: type } : {}), audioBitsPerSecond: RECORDER_BITRATE });
		} catch {
			media = new MediaRecorder(stream.current, type ? { mimeType: type } : undefined);
		}
		recorder.current = media;
		const level = watchLevel(stream.current, () => media.state === "recording" && media.stop());
		meter.current = level;
		let startedAt = 0;
		media.onstart = (event) => { startedAt = event.timeStamp; };
		media.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
		media.onstop = (event) => {
			const silent = level.works && level.peak < SILENT_PEAK;
			releaseMic();
			setCountdown(false);
			const blob = new Blob(chunks, { type: media.mimeType || type || "audio/webm" });
			if (blob.size === 0) { setPhase("idle"); setError("failed"); return; }
			// A slip of the finger or a take with no voice is not worth a paid transcription.
			if (silent || event.timeStamp - startedAt < MIN_RECORDING_MS) { setPhase("idle"); setError("nothingHeard"); return; }
			send(blob);
		};
		media.start();
		setSeconds(0);
		setPhase("recording");
		// Start the time bar on the next frame so its width transition actually runs.
		requestAnimationFrame(() => setCountdown(true));
		stopTimer.current = setTimeout(() => media.state === "recording" && media.stop(), MAX_RECORDING_MS);
	}

	function stopRecording() {
		if (recorder.current?.state === "recording") recorder.current.stop();
	}

	function resetLine() {
		setCharacterVisible(true);
		setPhase("idle");
		setResult(null);
		setHeard("");
		setAttempts(0);
		setError("");
	}
	function goNext() {
		setOutcomes((current) => (current[index] ? current : Object.assign([...current], { [index]: false })));
		if (nextIndex === -1) {
			setFinished(true);
			playSound("finish");
			return;
		}
		setIndex(nextIndex);
		resetLine();
	}
	function goTo(target) {
		if (target < 0 || target >= sentences.length || phase === "recording" || phase === "checking") return;
		setIndex(target);
		resetLine();
	}
	// Back to the sentences not passed yet, starting with the first one.
	function practiseMissed() {
		const first = sentences.findIndex((_, i) => outcomes[i] !== true);
		if (first === -1) return;
		setOutcomes((current) => current.map((value) => (value === true ? true : undefined)));
		setReviewAll(false);
		setFinished(false);
		setIndex(first);
		resetLine();
	}
	function restart() {
		setIndex(0);
		// Keep the green of sentences already passed; only this round's skips are cleared.
		setOutcomes((current) => current.map((value) => (value === true ? true : undefined)));
		setReviewAll(true);
		setFinished(false);
		resetLine();
	}

	// Same shortcuts as the other exercises: Ctrl replays the model, Enter does the main action.
	useDialogueShortcuts({ onEnter: () => { if (!isExitOpen) actionRef.current?.click(); }, onReplay: playModel });

	if (!line) return null;
	// Next sentence still to do (or simply the next one when practising everything again).
	const nextIndex = reviewAll
		? (index + 1 < sentences.length ? index + 1 : -1)
		: sentences.findIndex((_, i) => i > index && !outcomes[i]);

	const total = sentences.length;
	const shell = "px-4 py-3 max-sm:py-2 text-white sm:px-8";

	const header = (
		<header className="pb-4 pt-3 max-sm:pb-3">
			<div className="flex min-w-0 items-center gap-3">
				<button type="button" onClick={() => setIsExitOpen(true)} className="-ml-2 inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-lg px-2 text-sm font-semibold text-secondary transition hover:bg-surface-muted hover:text-main">
					<ArrowLeft size={18} aria-hidden="true" />{tAll("exit")}
				</button>
				<div className="flex min-w-0 items-center gap-2 text-sm sm:text-base">
					<MessagesSquare size={20} className="shrink-0 text-muted" aria-hidden="true" />
					<span className="truncate font-bold text-main">{dialogueTitle}</span>
				</div>
				{exercisesHref && (
					<Link href={exercisesHref} className="ml-auto inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full border-2 border-b-4 border-primary/40 bg-primary-soft px-3.5 text-sm font-semibold text-brand-text transition duration-150 hover:-translate-y-0.5 hover:bg-hover active:translate-y-0 active:scale-95 motion-reduce:transform-none">
						<ClipboardList size={17} aria-hidden="true" /><span className="max-sm:sr-only">{t("doExercises")}</span>
					</Link>
				)}
			</div>
		</header>
	);


	const exitDialog = isExitOpen && (
		<div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setIsExitOpen(false); }}>
			<section role="dialog" aria-modal="true" aria-labelledby="exit-speaking-title" aria-describedby="exit-speaking-description" className="max-h-[95dvh] w-full max-w-xl overflow-y-auto text-main">
				<Image src="/practice-leave-boy-cat-2.png" alt="" width={1507} height={1044} className="relative z-10 mx-auto -mb-8 h-[clamp(7rem,23dvh,12rem)] w-auto object-contain sm:-mb-10" />
				<div className="relative rounded-3xl border border-app bg-surface px-6 pb-7 pt-12 shadow-xl sm:px-10 sm:pb-9 sm:pt-14">
					<button type="button" onClick={() => setIsExitOpen(false)} aria-label={tAll("keepLearning")} className="absolute right-4 top-4 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-surface-muted text-secondary hover:text-main focus-visible:outline-2 focus-visible:outline-brand-text"><X size={22} /></button>
					<h2 id="exit-speaking-title" className="sr-only">{tAll("leaveLesson")}</h2>
					<p id="exit-speaking-description" className="text-center text-base leading-relaxed text-main">{tAll("leaveConfirmation")}</p>
					<div className="mx-auto mt-6 flex w-full max-w-xs flex-col gap-3">
						<button ref={keepButtonRef} type="button" onClick={() => setIsExitOpen(false)} className="min-h-12 cursor-pointer rounded-full bg-primary px-5 py-3 font-bold text-white hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-text">{tAll("keepLearning")}</button>
						<button type="button" onClick={onClose} className="min-h-12 cursor-pointer rounded-full border border-b-4 border-app bg-surface px-5 py-3 font-bold text-main hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-text">{tAll("exit")}</button>
					</div>
				</div>
			</section>
		</div>
	);

	if (finished) {
		return (
			<div className={shell}>
				<div className="mx-auto max-w-7xl">
					{/* Same look as the finish screen of flashcard and quiz review; no top bar, the card has its own way back. */}
					<div className="flex min-h-[calc(100dvh-110px)] items-center justify-center py-2">
					<section className="relative w-full max-w-2xl overflow-hidden rounded-[28px] border border-primary/40 bg-surface p-4 text-main shadow-[0_0_56px_-14px] shadow-primary/50 ring-1 ring-primary/15 sm:p-6">
						<div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-0 h-44 w-80 -translate-x-1/2 rounded-full bg-primary/25 blur-3xl" />
						<div className="relative text-center">
							<Image src="/dialogue-completion-boy-cat.png" alt="" width={200} height={160} className="mx-auto h-[clamp(4rem,14dvh,7rem)] w-auto object-contain" />
							<h2 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">{t("doneTitle")}</h2>
							<p className="mt-1 text-secondary">{t("doneSummary", { passed: passedCount, total })}</p>
							<div className="mt-5 flex flex-wrap justify-center gap-2.5 sm:gap-3">
								{[
									{ label: t("statPassed"), value: passedCount, tone: "text-emerald-400" },
									{ label: t("statLeft"), value: total - passedCount, tone: "text-orange-400" },
									...(totalXp > 0 ? [{ label: t("statXp"), value: `+${totalXp}`, tone: "text-amber-400" }] : []),
								].map((stat) => (
									<div key={stat.label} className="min-w-24 flex-1 rounded-2xl border border-app bg-surface-muted px-4 py-3 sm:min-w-28 sm:flex-none">
										<p className="text-xs font-medium text-secondary">{stat.label}</p>
										<p className={`mt-1 text-2xl font-bold sm:text-3xl ${stat.tone}`}>{stat.value}</p>
									</div>
								))}
							</div>
							{/* Sentences still to pass come first; once all are done, the exercises are next. */}
							{passedCount < total ? (
								<button type="button" onClick={practiseMissed} className="mx-auto mt-5 block min-h-11 w-full max-w-sm cursor-pointer rounded-xl bg-primary px-4 py-3 font-semibold text-white transition hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-text">{t("practiseMissed")}</button>
							) : exercisesHref ? (
								<Link href={exercisesHref} className="mx-auto mt-5 flex min-h-11 w-full max-w-sm items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 font-semibold text-white transition hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-text"><ClipboardList size={18} aria-hidden="true" />{t("doExercises")}</Link>
							) : null}
							{passedCount < total && exercisesHref && (
								<Link href={exercisesHref} className="mx-auto mt-2 flex min-h-11 w-full max-w-sm items-center justify-center gap-2 rounded-xl border border-b-4 border-primary/40 px-4 py-3 font-semibold text-brand-text transition hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-text"><ClipboardList size={18} aria-hidden="true" />{t("doExercises")}</Link>
							)}
							<div className="mt-2 flex flex-wrap items-center justify-center gap-x-5">
								<button type="button" onClick={onClose} className="min-h-11 cursor-pointer text-sm font-medium text-secondary hover:text-main hover:underline focus-visible:outline-2 focus-visible:outline-brand-text">{t("back")}</button>
								<button type="button" onClick={restart} className="flex min-h-11 cursor-pointer items-center gap-1.5 text-sm text-secondary hover:text-main hover:underline focus-visible:outline-2 focus-visible:outline-brand-text"><RotateCcw size={14} aria-hidden="true" />{t("practiceAll")}</button>
							</div>
						</div>
					</section>
					</div>
				</div>
			</div>
		);
	}

	const passed = result?.passed;
	const outOfTries = phase === "result" && !passed && attempts >= MAX_ATTEMPTS;
	const sentenceVisible = showText || phase === "result";
	const translation = locale === "vi" ? line.translation : "";
	const sceneUrl = line.scene || scene;
	const speakerImage = characters[line.speaker];
	const words = result?.words ?? line.text.split(/\s+/).filter(Boolean).map((word) => ({ word }));
	const isLast = nextIndex === -1;
	const alreadyPassed = outcomes[index] === true;

	// One big button drives the whole line: speak, stop, try again, then next.
	let action;
	if (phase === "result" && (passed || outOfTries)) action = { mode: "next", label: isLast ? t("finish") : outOfTries ? t("skip") : t("next"), icon: null };
	else if (phase === "result") action = { mode: "retry", label: t("retry"), icon: Mic };
	else if (phase === "recording") action = { mode: "stop", label: t("recording"), icon: Square, recording: true };
	else if (phase === "checking") action = { mode: "wait", label: t("checking"), icon: LoaderCircle, busy: true };
	else action = { mode: "speak", label: t("tapToSpeak"), icon: Mic };
	const ActionIcon = action.icon;
	function runAction() {
		unlockSounds();
		if (action.mode === "next") goNext();
		// Trying again starts the microphone at once, no second tap.
		else if (action.mode === "retry") { setPhase("idle"); setResult(null); startRecording(); }
		else if (action.mode === "stop") stopRecording();
		else if (action.mode === "speak") startRecording();
	}

	return (
		<div className={shell}>
			<div className="mx-auto max-w-7xl">
				{header}
				{exitDialog}
				<div className="grid gap-2 sm:gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:items-start">
					<div>
						<div className="overflow-hidden rounded-2xl border border-b-4 border-slate-800 bg-slate-950">
							<div className="relative aspect-[4/3] w-full bg-slate-900">
								{sceneUrl && <A2MediaImage src={sceneUrl} alt="" fill priority sizes="(min-width: 1024px) 40vw, 100vw" aria-hidden="true" className="object-cover" />}
								{speakerImage && <span key={index} aria-hidden={!characterVisible} className={`absolute inset-x-0 bottom-0 flex h-[92%] justify-center ${characterVisible ? "sj-char-in" : "sj-char-out pointer-events-none"}`}><A2MediaImage src={speakerImage} alt={line.speaker} width={400} height={520} sizes="260px" className="h-full w-auto object-contain drop-shadow-2xl" /></span>}
							</div>
							<div className="flex items-center justify-between bg-slate-950 px-4 py-3 max-sm:px-3 max-sm:py-1.5">
								<div className="flex items-center gap-3">
									{line.audioUrl && (
										<button type="button" onClick={playModel} aria-label={t("listenModel")} title={t("listenModel")} className="flex h-10 w-10 max-sm:h-9 max-sm:w-9 cursor-pointer items-center justify-center rounded-full bg-white text-slate-950 transition hover:bg-slate-200">
											<Play size={18} fill="currentColor" aria-hidden="true" />
										</button>
									)}
									<span className="text-sm font-semibold text-slate-300">{t("listenModel")}</span>
								</div>
								{line.speaker && <span className="text-sm font-semibold text-slate-400">{line.speaker}</span>}
							</div>
						</div>
						<div className="mt-2 hidden flex-wrap justify-center gap-x-6 gap-y-1 text-sm text-secondary sm:flex">
							<span><kbd className="font-mono font-semibold text-main">Ctrl</kbd> {tAll("replayShortcut")}</span>
							<span><kbd className="font-mono font-semibold text-main">↵ Enter</kbd> {t("enterShortcut")}</span>
						</div>
					</div>

					<div>
						<nav className="mb-4 grid w-full grid-cols-[2.5rem_1fr_2.5rem] items-center gap-3 max-sm:mb-1 max-sm:grid-cols-[2rem_1fr_2rem]" aria-label={tAll("exerciseNavigation")}>
							<button type="button" onClick={() => goTo(index - 1)} disabled={index === 0} aria-label={tAll("previousExercise")} className="flex h-10 w-10 max-sm:h-8 max-sm:w-8 cursor-pointer items-center justify-center rounded-xl border border-b-4 border-app bg-surface text-secondary transition group transition duration-150 hover:-translate-y-0.5 hover:bg-hover hover:shadow-md hover:shadow-black/20 active:translate-y-0 active:scale-90 motion-reduce:transform-none hover:border-primary hover:text-primary disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:cursor-default disabled:opacity-30 disabled:hover:border-app disabled:hover:text-secondary"><ChevronsLeft size={18} className="transition-transform duration-150 group-enabled:group-hover:-translate-x-0.5 motion-reduce:transform-none" /></button>
							<p className="text-center text-base font-semibold text-main">{t("progress", { current: index + 1, total })}</p>
							<button type="button" onClick={() => goTo(index + 1)} disabled={index + 1 >= total} aria-label={tAll("nextExercise")} className="flex h-10 w-10 max-sm:h-8 max-sm:w-8 cursor-pointer items-center justify-center rounded-xl border border-b-4 border-app bg-surface text-secondary transition group transition duration-150 hover:-translate-y-0.5 hover:bg-hover hover:shadow-md hover:shadow-black/20 active:translate-y-0 active:scale-90 motion-reduce:transform-none hover:border-primary hover:text-primary disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:cursor-default disabled:opacity-30 disabled:hover:border-app disabled:hover:text-secondary"><ChevronsRight size={18} className="transition-transform duration-150 group-enabled:group-hover:translate-x-0.5 motion-reduce:transform-none" /></button>
						</nav>
						{/* One segment per sentence: green said right, amber skipped, outlined the current one. */}
						<div className="mb-3 flex gap-1 max-sm:mb-2" aria-hidden="true">
							{sentences.map((_, i) => (
								<span key={i} className={`h-1.5 flex-1 rounded-full ${outcomes[i] ? "bg-emerald-500" : outcomes[i] === false ? "bg-amber-500" : "bg-slate-600/40"} ${i === index ? "ring-2 ring-primary" : ""}`} />
							))}
						</div>

						<div className="mt-2 flex items-center justify-between gap-3 max-sm:flex-col max-sm:items-start max-sm:gap-1">
							<p className="text-slate-400">{t("instruction")}</p>
							<div className="flex shrink-0 gap-4 text-sm font-semibold">
								<button type="button" role="switch" aria-checked={showText} onClick={() => setShowText((value) => !value)} className="group inline-flex cursor-pointer items-center gap-2 rounded-lg py-1 text-slate-300 transition hover:text-white">{t("sentenceLabel")}<span className={`relative h-6 w-10 rounded-full transition-colors duration-200 ${showText ? "bg-primary" : "bg-slate-600"}`}><span className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform duration-200 motion-reduce:transition-none ${showText ? "translate-x-4" : ""}`} /></span></button>
								{translation && <button type="button" role="switch" aria-checked={showTranslation} onClick={() => setShowTranslation((value) => !value)} className="group inline-flex cursor-pointer items-center gap-2 rounded-lg py-1 text-slate-300 transition hover:text-white">{t("translationLabel")}<span className={`relative h-6 w-10 rounded-full transition-colors duration-200 ${showTranslation ? "bg-primary" : "bg-slate-600"}`}><span className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform duration-200 motion-reduce:transition-none ${showTranslation ? "translate-x-4" : ""}`} /></span></button>}
							</div>
						</div>

						<div className="mt-4 min-w-0 rounded-2xl border-2 border-b-[6px] border-slate-600 bg-slate-900/60 p-6 max-sm:mt-2 max-sm:p-4 sm:mt-6">
							{sentenceVisible ? (
								phase === "result" ? (
									<p className="flex flex-wrap gap-1.5 text-base font-semibold sm:gap-2 sm:text-xl">
										{words.map((item, i) => item.ok ? (
											<span key={i} className="inline-flex items-center gap-1 rounded-xl border border-b-4 border-emerald-500/60 bg-emerald-500/10 px-2.5 py-1 text-emerald-400 sm:gap-1.5 sm:px-3 sm:py-1.5">
												{item.word}
												<Check size={16} aria-label={t("wordOk")} />
											</span>
										) : (
											// A missed word can be tapped to hear how it is said.
											<button key={i} type="button" onClick={() => { audio.current?.pause(); playWord({ english: spokenWord(item.word) }); }} aria-label={t("hearWord", { word: spokenWord(item.word) })} title={t("hearWord", { word: spokenWord(item.word) })} className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-b-4 border-amber-500/60 bg-amber-500/10 px-2.5 py-1 text-amber-400 transition hover:bg-amber-500/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current sm:gap-1.5 sm:px-3 sm:py-1.5">
												{item.word}
												<Volume2 size={16} aria-hidden="true" />
											</button>
										))}
									</p>
								) : (
									<p className="text-xl leading-relaxed sm:text-2xl">
										{words.map((item, i) => <span key={i} className="mr-2 inline-block">{item.word}</span>)}
									</p>
								)
							) : <p className="text-2xl tracking-[0.3em] text-slate-500">• • • • •</p>}
							{showTranslation && translation && <p className="mt-3 text-base leading-relaxed text-slate-400">({translation})</p>}
						</div>

						<div className="min-h-[3.5rem]" role="status" aria-live="polite">
							{phase === "result" && (
								<div className="mt-3">
									<p className={`flex items-center gap-2 text-base font-semibold ${passed ? "text-emerald-400" : "text-red-400"}`}>
										{passed ? <CircleCheck size={17} aria-hidden="true" /> : <CircleX size={17} aria-hidden="true" />}
										{passed ? t("correct") : t("tryAgain")}
										<span className="font-medium text-slate-400">· {t("wordsCorrect", { correct: result.words.filter((item) => item.ok).length, total: result.words.length })}</span>
										{passed && xpByLine[index] > 0 && <span className="rounded-full bg-amber-400/15 px-2 py-0.5 text-sm font-bold text-amber-400">{t("xpGained", { xp: xpByLine[index] })}</span>}
									</p>
									{!passed && result.words.some((item) => !item.ok) && <p className="mt-1 text-sm text-slate-400">{t("missedHint")}</p>}
									{result.heardAnything ? (
										<div className="mt-3 rounded-2xl border border-b-4 border-slate-600 bg-slate-900/60 px-4 py-3 max-sm:mt-2 max-sm:py-2">
											<p className="text-xs text-slate-400">{t("youSaidLabel")}</p>
											<p className="mt-1 italic text-slate-200">“{heard}”</p>
										</div>
									) : <p className="mt-1.5 text-sm text-slate-400">{t("nothingHeard")}</p>}
								</div>
							)}
							{phase === "idle" && alreadyPassed && !error && (
								<p className="mt-3 flex items-center gap-2 text-sm text-slate-400"><CircleCheck size={16} className="shrink-0 text-emerald-400" aria-hidden="true" />{t("alreadyPassed")}</p>
							)}
							{phase === "recording" && (
								<div className="mx-auto mt-5 w-full max-w-md text-center" aria-hidden="true">
									<p className="mb-2 text-base font-bold tabular-nums text-main">{seconds}s / {MAX_RECORDING_MS / 1000}s</p>
									<div className="h-3 w-full overflow-hidden rounded-full bg-emerald-500/15"><div className="h-full rounded-full bg-emerald-500" style={{ width: countdown ? "100%" : "0%", transition: `width ${MAX_RECORDING_MS}ms linear` }} /></div>
									<p className="mt-2 text-sm text-slate-400">{t("autoStop")}</p>
								</div>
							)}
							{error && (
								<p className="mt-3 flex items-center gap-2 text-base text-red-400"><CircleX size={15} aria-hidden="true" />
									{error === "login" ? <>{t("loginNeeded")} <Link href={`/login?returnTo=${encodeURIComponent(pathname)}`} className="font-semibold underline underline-offset-4">{t("login")}</Link></> : t(error)}
								</p>
							)}
						</div>

						<div className="mt-6 flex flex-wrap items-center justify-center gap-3">
							{phase === "result" && !passed && !outOfTries && attempts >= 2 && <button type="button" onClick={goNext} className="cursor-pointer rounded-xl px-4 py-3 font-semibold text-slate-400 transition hover:bg-white/5 hover:text-white">{t("skip")}</button>}
							<button
								ref={actionRef}
								type="button"
								onClick={runAction}
								disabled={action.busy || authLoading}
								className={`inline-flex cursor-pointer items-center gap-2 rounded-xl px-6 py-3 font-semibold transition duration-150 disabled:cursor-wait disabled:opacity-60 ${action.recording ? "border-b-4 border-red-800 bg-red-600 hover:bg-red-500" : "bg-blue-600 hover:bg-blue-500 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-black/25 active:translate-y-0 motion-reduce:transform-none"}`}
							>
								{ActionIcon && <ActionIcon size={18} className={action.busy ? "animate-spin" : ""} aria-hidden="true" />}{action.label}
							</button>
						</div>
					</div>
				</div>
			</div>
		</div>
	);
}
