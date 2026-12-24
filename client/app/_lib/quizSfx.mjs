export const QUIZ_SFX_MUTED_KEY = "studyjony-quiz-sfx-muted";

// The two-note right/wrong beep on an audio context that is already running.
// `onEnd` runs once it has finished (used to close a one-off context).
export function playQuizTones(context, correct, onEnd) {
	const oscillator = context.createOscillator();
	const gain = context.createGain();
	const now = context.currentTime;
	oscillator.type = "triangle";
	oscillator.frequency.setValueAtTime(correct ? 523.25 : 329.63, now);
	oscillator.frequency.setValueAtTime(correct ? 783.99 : 261.63, now + 0.125);
	gain.gain.setValueAtTime(0.0001, now);
	gain.gain.exponentialRampToValueAtTime(0.5, now + 0.02);
	gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
	oscillator.connect(gain); gain.connect(context.destination);
	if (onEnd) oscillator.onended = onEnd;
	oscillator.start(now); oscillator.stop(now + 0.25);
}

export async function playQuizSfx(correct) {
	let context;
	try {
		const AudioContext = window.AudioContext || window.webkitAudioContext;
		if (!AudioContext) return;
		context = new AudioContext();
		if (context.state === "suspended") await context.resume();
		playQuizTones(context, correct, () => { void context.close().catch(() => {}); });
	} catch {
		if (context) void context.close().catch(() => {});
	}
}

// Browsers keep an AudioContext suspended until the page has had a click or key press.
// Wait briefly for it to start; if it does not, play on the learner's next interaction.
async function startContext(context) {
	if (context.state === "running") return true;
	await Promise.race([context.resume().catch(() => {}), new Promise((resolve) => setTimeout(resolve, 250))]);
	return context.state === "running";
}

export function playCelebrationNotes(context, close = true) {
	const start = context.currentTime;
	const notes = [783.99, 987.77, 1174.66, 1567.98];
	notes.forEach((frequency, index) => {
		const at = start + index * 0.11;
		const last = index === notes.length - 1;
		const oscillator = context.createOscillator();
		const gain = context.createGain();
		oscillator.type = "sine";
		oscillator.frequency.setValueAtTime(frequency, at);
		gain.gain.setValueAtTime(0.0001, at);
		gain.gain.exponentialRampToValueAtTime(0.35, at + 0.015);
		gain.gain.exponentialRampToValueAtTime(0.0001, at + (last ? 0.7 : 0.28));
		oscillator.connect(gain); gain.connect(context.destination);
		oscillator.start(at); oscillator.stop(at + (last ? 0.72 : 0.3));
		if (last && close) oscillator.onended = () => { void context.close().catch(() => {}); };
	});
}

// A short bright "ting ting" arpeggio for finishing something, e.g. saving words.
export async function playCelebrationSfx() {
	let context;
	try {
		const AudioContext = window.AudioContext || window.webkitAudioContext;
		if (!AudioContext) return;
		context = new AudioContext();
		if (await startContext(context)) {
			playCelebrationNotes(context);
			return;
		}
		const events = ["pointerdown", "keydown", "touchstart"];
		const retry = async () => {
			events.forEach((name) => window.removeEventListener(name, retry, true));
			try {
				await context.resume();
				if (context.state === "running") playCelebrationNotes(context);
				else void context.close().catch(() => {});
			} catch { void context.close().catch(() => {}); }
		};
		events.forEach((name) => window.addEventListener(name, retry, true));
	} catch {
		if (context) void context.close().catch(() => {});
	}
}

// A tiny soft blip for dropping a word into a blank, before anything has been checked.
export async function playPlaceSfx() {
	let context;
	try {
		const AudioContext = window.AudioContext || window.webkitAudioContext;
		if (!AudioContext) return;
		context = new AudioContext();
		if (context.state === "suspended") await context.resume();
		const oscillator = context.createOscillator();
		const gain = context.createGain();
		const now = context.currentTime;
		oscillator.type = "sine";
		oscillator.frequency.setValueAtTime(660, now);
		oscillator.frequency.exponentialRampToValueAtTime(880, now + 0.06);
		gain.gain.setValueAtTime(0.0001, now);
		gain.gain.exponentialRampToValueAtTime(0.18, now + 0.01);
		gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
		oscillator.connect(gain); gain.connect(context.destination);
		oscillator.onended = () => { void context.close().catch(() => {}); };
		oscillator.start(now); oscillator.stop(now + 0.13);
	} catch {
		if (context) void context.close().catch(() => {});
	}
}
