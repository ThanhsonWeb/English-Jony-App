const express = require("express");
const { rateLimit } = require("express-rate-limit");

const { protect } = require("../controllers/authController.js");
const { transcribeSpeech, getSpeakingProgress } = require("../controllers/speechController");
const { isPro } = require("../utils/pro");
const { SPEECH_AUDIO_TYPES, MAX_AUDIO_BYTES } = require("../services/speechTranscription");

const router = express.Router();

const userKey = req => String(req.user._id);
function limiter(windowMs, limit, code) {
	return rateLimit({
		windowMs,
		limit,
		keyGenerator: userKey,
		identifier: code,
		standardHeaders: "draft-8",
		legacyHeaders: false,
		message: { status: "fail", code, message: "Too many speaking attempts. Please try again later." },
	});
}
// Each recording costs money, so cap both bursts and the daily total per learner.
const perMinute = limiter(60 * 1000, 10, "speechRateLimited");
const FREE_DAILY = Number(process.env.SPEECH_DAILY_LIMIT) || 50;
const PRO_DAILY = Number(process.env.SPEECH_PRO_DAILY_LIMIT) || 150;
const perDay = limiter(24 * 60 * 60 * 1000, req => (isPro(req.user) ? PRO_DAILY : FREE_DAILY), "speechDailyLimit");

router.post(
	"/transcribe",
	protect,
	perMinute,
	perDay,
	express.raw({ type: SPEECH_AUDIO_TYPES, limit: MAX_AUDIO_BYTES + 1 }),
	transcribeSpeech,
);

// Cheap read, so it does not use up the paid transcription limits.
router.get("/progress", protect, getSpeakingProgress);

module.exports = router;
