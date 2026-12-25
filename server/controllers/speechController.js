const catchAsync = require("../utils/catchAsync");
const AppError = require("../utils/appError");
const speech = require("../services/speechTranscription");
const { parseSpeakingQuery, awardSpeakingXp, speakingProgress } = require("../services/speakingXp");
const { claimQuestBonus } = require("../services/learnerGoals");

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
	// Only lesson sentences open to speaking practice are sent to the paid provider.
	const sentence = parseSpeakingQuery(req.query);
	if (!sentence) {
		return next(new AppError("Choose a sentence from a speaking lesson.", 400));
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
	let xp;
	try {
		xp = await awardSpeakingXp(req.user._id, sentence, text);
	} catch {
		xp = { awarded: 0, reason: "error" };
	}
	// Any passed sentence, replayed ones too, can finish the last quest.
	if (xp.total !== undefined) xp.total += await claimQuestBonus(req.user._id);
	res.status(200).json({ status: "success", data: { text, xp } });
});

// Which sentences of a speaking dialogue this learner has already passed, so a return visit
// can carry on from the first one still to do.
exports.getSpeakingProgress = catchAsync(async (req, res, next) => {
	const passed = await speakingProgress(req.user._id, req.query.lessonId, req.query.dialogueId);
	if (!passed) return next(new AppError("Choose a speaking lesson.", 400));
	res.status(200).json({ status: "success", data: { passed } });
});
