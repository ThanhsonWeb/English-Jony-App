const mongoose = require("mongoose");
const User = require("../models/userModel");
const XPEvent = require("../models/xpEventModel");
const StudyActivity = require("../models/studyActivityModel");
const awardXp = require("./awardXp");
const { recordQuestActivity } = require("./learnerGoals");
const { markQualifiedStudy, vietnamDay } = require("./studyStreak");
const { fenceActiveAccountWrite } = require("../utils/accountLifecycle");
const { scoreSpeaking } = require("../utils/speakingScore");
const speakingLines = new Map(require("../data/speakingLines.json").map(entry => [JSON.stringify(entry.ids), entry.lines]));

const SPEAKING_XP = 10;
const SPEAKING_DAILY_XP_CAP = 200;

// Same scoring as the client, so a line the learner sees as passed also earns XP.
function speakingPassed(target, heard) {
	return scoreSpeaking(target, heard).passed;
}

// The sentence comes from the lesson data, never from the request, so XP needs the real line.
// Returns null for anything that is not a speaking-practice sentence.
function parseSpeakingQuery(query) {
	const { lessonId, dialogueId, line } = query || {};
	if (typeof lessonId !== "string" || typeof dialogueId !== "string" || typeof line !== "string" || !/^\d{1,3}$/.test(line)) return null;
	const index = Number(line);
	const target = speakingLines.get(JSON.stringify([lessonId, dialogueId]))?.[index];
	return target ? { lessonId, dialogueId, index, target } : null;
}

function speakingAwardKey(lessonId, dialogueId, index) {
	return `speaking:${[lessonId, dialogueId, index].map(encodeURIComponent).join(":")}`;
}

// Line numbers of a dialogue the learner has already said right (each pass is one XP event).
async function speakingProgress(userId, lessonId, dialogueId) {
	if (typeof lessonId !== "string" || typeof dialogueId !== "string") return null;
	const lines = speakingLines.get(JSON.stringify([lessonId, dialogueId]));
	if (!lines) return null;
	const keys = lines.map((_, index) => speakingAwardKey(lessonId, dialogueId, index));
	const events = await XPEvent.find({ user: userId, awardKey: { $in: keys } }).select("awardKey").lean();
	const found = new Set(events.map(event => event.awardKey));
	return keys.flatMap((key, index) => (found.has(key) ? [index] : []));
}

async function awardSpeakingXp(userId, { lessonId, dialogueId, index, target }, heard, now = new Date()) {
	if (!speakingPassed(target, heard)) return { awarded: 0, reason: "not_passed" };
	const awardKey = speakingAwardKey(lessonId, dialogueId, index);
	const dayKey = vietnamDay(now);
	await Promise.all([XPEvent.init(), StudyActivity.init()]);
	for (let attempt = 0; attempt < 3; attempt += 1) {
		try {
			return await mongoose.connection.transaction(async session => {
				await fenceActiveAccountWrite(userId, session);
				const user = await User.findById(userId).select("totalXp").session(session).lean();
				if (!user) return { awarded: 0, reason: "no_user" };
				await recordQuestActivity(userId, "questSentences",
					[lessonId, dialogueId, index].map(encodeURIComponent).join("/"), { session, now });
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

module.exports = { SPEAKING_XP, SPEAKING_DAILY_XP_CAP, speakingPassed, parseSpeakingQuery, awardSpeakingXp, speakingProgress };
