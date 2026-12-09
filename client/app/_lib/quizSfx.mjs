export const QUIZ_SFX_MUTED_KEY = "studyjony-quiz-sfx-muted";

export async function playQuizSfx(correct) {
	let context;
	try {
		const AudioContext = window.AudioContext || window.webkitAudioContext;
		if (!AudioContext) return;
		context = new AudioContext();
		if (context.state === "suspended") await context.resume();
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
		oscillator.onended = () => { void context.close().catch(() => {}); };
		oscillator.start(now); oscillator.stop(now + 0.25);
	} catch {
		if (context) void context.close().catch(() => {});
	}
}
