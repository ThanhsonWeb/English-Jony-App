// Turns a short learner recording into English text with OpenAI.
// The audio is only forwarded for this one request: it is never written to disk or the database.

const OPENAI_TRANSCRIPTION_URL = "https://api.openai.com/v1/audio/transcriptions";
const DEFAULT_MODEL = "gpt-4o-mini-transcribe";
const REQUEST_TIMEOUT_MS = 15000;
const MAX_TEXT_LENGTH = 1000;

const AUDIO_TYPES = new Map([
	["audio/webm", "webm"],
	["audio/ogg", "ogg"],
	["audio/mp4", "mp4"],
	["audio/x-m4a", "m4a"],
	["audio/mpeg", "mp3"],
	["audio/wav", "wav"],
	["audio/x-wav", "wav"],
]);

const SPEECH_AUDIO_TYPES = [...AUDIO_TYPES.keys()];
// A 10 second phone recording is well under this; it also caps what one request can cost.
const MAX_AUDIO_BYTES = 600 * 1024;

class SpeechUnavailableError extends Error {
	constructor(message) {
		super(message);
		this.code = "speechUnavailable";
	}
}

// "audio/webm;codecs=opus" -> "audio/webm"
function baseAudioType(contentType) {
	return String(contentType || "").split(";")[0].trim().toLowerCase();
}

async function transcribeAudio(audio, contentType, { env = process.env, fetchImpl = fetch } = {}) {
	const apiKey = env.OPENAI_API_KEY;
	if (!apiKey) throw new SpeechUnavailableError("Speech recognition is not configured.");
	const type = baseAudioType(contentType);
	const extension = AUDIO_TYPES.get(type);
	if (!extension) throw new Error("Unsupported audio type");

	const form = new FormData();
	form.append("file", new Blob([audio], { type }), `speech.${extension}`);
	form.append("model", env.OPENAI_TRANSCRIBE_MODEL || DEFAULT_MODEL);
	form.append("language", "en");
	form.append("response_format", "json");
	// No "prompt" with the expected sentence: it would nudge the result toward the right answer.

	const response = await fetchImpl(OPENAI_TRANSCRIPTION_URL, {
		method: "POST",
		headers: { Authorization: `Bearer ${apiKey}` },
		body: form,
		signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
	});
	if (!response.ok) throw new Error(`Transcription provider answered ${response.status}`);
	const data = await response.json();
	return typeof data?.text === "string" ? data.text.trim().slice(0, MAX_TEXT_LENGTH) : "";
}

module.exports = {
	transcribeAudio,
	baseAudioType,
	SpeechUnavailableError,
	SPEECH_AUDIO_TYPES,
	MAX_AUDIO_BYTES,
};
