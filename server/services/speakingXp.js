const mongoose = require("mongoose");
const User = require("../models/userModel");
const XPEvent = require("../models/xpEventModel");
const StudyActivity = require("../models/studyActivityModel");
const awardXp = require("./awardXp");
const { markQualifiedStudy, vietnamDay } = require("./studyStreak");
const { fillBlankAnswersMatch } = require("../utils/fillBlankAnswer");
const { fenceActiveAccountWrite } = require("../utils/accountLifecycle");

const SPEAKING_XP = 10;
const SPEAKING_DAILY_XP_CAP = 200;
const PASS_RATIO = 0.8;
const MAX_TARGET_LENGTH = 300;

function normalize(value) {
	return String(value ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
		.replace(/[’‘]/g, "'").replace(/'/g, "").replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
}

// Same idea as the client: share of the sentence's words said in order (LCS).
function speakingPassed(target, heard) {
	const targetWords = normalize(target).split(" ").filter(Boolean);
	const heardWords = normalize(heard).split(" ").filter(Boolean);
	if (!targetWords.length || !heardWords.length) return false;
	const rows = targetWords.length;
	const cols = heardWords.length;
	const table = Array.from({ length: rows + 1 }, () => new Array(cols + 1).fill(0));
	for (let i = rows - 1; i >= 0; i -= 1) {
		for (let j = cols - 1; j >= 0; j -= 1) {
			table[i][j] = fillBlankAnswersMatch(heardWords[j], targetWords[i])
				? table[i + 1][j + 1] + 1
				: Math.max(table[i + 1][j], table[i][j + 1]);
		}
	}
	return table[0][0] / rows >= PASS_RATIO;
}

// Returns null when the request has no valid sentence info (plain transcription only).
function parseSpeakingQuery(query) {
	const { lessonId, dialogueId, line, target } = query || {};
	const index = Number(line);
	if ([lessonId, dialogueId, target].some(v => typeof v !== "string" || !v.trim()) ||
		lessonId.length > 80 || dialogueId.length > 80 || target.length > MAX_TARGET_LENGTH ||
		!Number.isInteger(index) || index < 0 || index > 200) return null;
	return { lessonId, dialogueId, index, target };
}

async function awardSpeakingXp(userId, { lessonId, dialogueId, index, target }, heard, now = new Date()) {
	if (!speakingPassed(target, heard)) return { awarded: 0, reason: "not_passed" };
	const awardKey = `speaking:${[lessonId, dialogueId, index].map(encodeURIComponent).join(":")}`;
	const dayKey = vietnamDay(now);
	await Promise.all([XPEvent.init(), StudyActivity.init()]);
	for (let attempt = 0; attempt < 3; attempt += 1) {
		try {
			return await mongoose.connection.transaction(async session => {
				await fenceActiveAccountWrite(userId, session);
				const user = await User.findById(userId).select("totalXp").session(session).lean();
				if (!user) return { awarded: 0, reason: "no_user" };
				if (await XPEvent.exists({ user: userId, awardKey }).session(session)) {
					return { awarded: 0, total: user.totalXp ?? 0, reason: "already_awarded" };
				}
				// Reading the daily total after the shared daily write keeps parallel requests honest.
				await markQualifiedStudy(userId, { session, now });
				const [daily] = await XPEvent.aggregate([
					{ $match: { user: new mongoose.Types.ObjectId(String(userId)), sourceType: "speaking_practice", dayKey } },
					{ $group: { _id: null, total: { $sum: "$amount" } } },
				]).session(session);
				if ((daily?.total ?? 0) + SPEAKING_XP > SPEAKING_DAILY_XP_CAP) {
					return { awarded: 0, total: user.totalXp ?? 0, reason: "daily_cap" };
				}
				const result = await awardXp({
					userId, awardKey, sourceType: "speaking_practice",
					sourceId: [lessonId, dialogueId, index].map(encodeURIComponent).join("/"), amount: SPEAKING_XP,
				}, { session, now });
				return { awarded: result.awarded, total: result.totalXp, reason: result.reason };
			}, { readPreference: "primary", readConcern: { level: "snapshot" }, writeConcern: { w: "majority" } });
		} catch (error) {
			if (error.code !== 11000 || attempt === 2) throw error;
		}
	}
}

module.exports = { SPEAKING_XP, SPEAKING_DAILY_XP_CAP, speakingPassed, parseSpeakingQuery, awardSpeakingXp };
