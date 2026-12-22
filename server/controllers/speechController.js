const catchAsync = require("../utils/catchAsync");
const AppError = require("../utils/appError");
const speech = require("../services/speechTranscription");

// Replaceable in tests so no real provider call (and no real key) is needed.
const provider = { transcribeAudio: (...args) => speech.transcribeAudio(...args) };

exports.provider = provider;

exports.transcribeSpeech = catchAsync(async (req, res, next) => {
	const audio = req.body;
	if (!Buffer.isBuffer(audio) || audio.length === 0) {
		return next(new AppError("Send a short audio recording.", 400));
	}
	if (audio.length > speech.MAX_AUDIO_BYTES) {
		return next(new AppError("The recording is too long.", 413));
	}

	let text;
	try {
		text = await provider.transcribeAudio(audio, req.get("Content-Type"));
	} catch (error) {
		// Never echo provider details; they can contain request metadata.
		if (error instanceof speech.SpeechUnavailableError) {
			return res.status(503).json({ status: "error", code: "speechUnavailable", message: "Speaking practice is not available right now." });
		}
		return res.status(502).json({ status: "error", code: "speechFailed", message: "Could not understand the recording. Please try again." });
	}
	res.status(200).json({ status: "success", data: { text } });
});
