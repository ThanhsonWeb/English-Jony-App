const DialogueProgress = require("../models/dialogueProgressModel.js");
const catchAsync = require("../utils/catchAsync.js");
const mongoose = require("mongoose");
const User = require("../models/userModel.js");
const XPEvent = require("../models/xpEventModel.js");
const awardXp = require("../services/awardXp.js");
const { claimQuestBonus, recordQuestActivity } = require("../services/learnerGoals.js");
const AppError = require("../utils/appError.js");
const StudyActivity = require("../models/studyActivityModel");
const { markQualifiedStudy } = require("../services/studyStreak");
const { isKnownDialogueTask, getDialogueTaskRule } = require("../utils/dialogueCatalogue");
const DialogueAttempt = require("../models/dialogueAttemptModel");
const { startDialogueAttempt, claimDialogueAttempt } = require("../services/dialogueAttempt");
const { fenceActiveAccountWrite } = require("../utils/accountLifecycle");

// A queued completion must never follow a cookie switch into another account.
function checkProgressAccount(req) {
	const expectedUser = req.get("X-StudyJony-Progress-User");
	if (expectedUser && expectedUser !== String(req.user._id)) throw new AppError("Progress belongs to another account. Sign in to that account to retry.", 403);
}

exports.startTask = catchAsync(async (req, res) => {
	checkProgressAccount(req);
	const { lessonId, dialogueId, taskId } = req.params;
	const attempt = await startDialogueAttempt(req.user._id, [lessonId, dialogueId, taskId]);
	res.status(200).json({ status: "success", data: attempt });
});

// GET /api/v1/dialogue-progress/:lessonId
exports.getLessonProgress = catchAsync(async (req, res, next) => {
	const progress = await DialogueProgress.find({
		user: req.user._id, // protect middleware
		lessonId: req.params.lessonId,
	}).sort({ updatedAt: -1 });

	res.status(200).json({
		status: "success",
		data: {
			progress,
		},
	});
});

exports.getLatestProgress = catchAsync(async (req, res, next) => {
	const progress = await DialogueProgress.findOne({
		user: req.user._id,
	}).sort({ updatedAt: -1 });

	res.status(200).json({
		status: "success",
		data: {
			progress,
		},
	});
});

// PATCH /api/v1/dialogue-progress/:lessonId/:dialogueId/tasks/:taskId
const DIALOGUE_TASK_XP = 20;
// Exercises where the learner builds the sentence: the "fill in or order words" quest.
const BUILD_TASK_TYPES = ["fillBlank", "arrangeWords", "dialogueCloze"];

exports.completeTask = catchAsync(async (req, res, next) => {
	checkProgressAccount(req);
	const { lessonId, dialogueId, taskId } = req.params;
	if (!isKnownDialogueTask(lessonId, dialogueId, taskId)) {
		throw new AppError("Dialogue task not found", 404);
	}
	const filter = { user: req.user._id, lessonId, dialogueId };
	const awardKey = `dialogue:${[lessonId, dialogueId, taskId].map(encodeURIComponent).join(":")}`;
	const studiedAt = new Date();
	await Promise.all([DialogueProgress.init(), XPEvent.init(), StudyActivity.init(), DialogueAttempt.init()]);

	let result;
	for (let attempt = 0; attempt < 3; attempt += 1) {
		try {
			result = await mongoose.connection.transaction(async (session) => {
				await fenceActiveAccountWrite(req.user._id, session);
				const claim = await claimDialogueAttempt(req.user._id, [lessonId, dialogueId, taskId], req.body || {}, session, studiedAt);
				const previous = await DialogueProgress.findOne(filter).session(session).lean();
				const alreadyCompleted = previous?.completedTaskIds.includes(taskId) ?? false;
				const progress = await DialogueProgress.findOneAndUpdate(filter,
					{ $addToSet: { completedTaskIds: taskId } },
					{ returnDocument: "after", upsert: true, runValidators: true, session });

				// A lost-response retry is not new activity, including after midnight.
				if (claim.fresh) {
					await markQualifiedStudy(req.user._id, { session, now: studiedAt });
					const item = [lessonId, dialogueId, taskId].map(encodeURIComponent).join("/");
					await recordQuestActivity(req.user._id, "questDialogues", item, { session, now: studiedAt });
					if (BUILD_TASK_TYPES.includes(getDialogueTaskRule(lessonId, dialogueId, taskId)?.type)) {
						await recordQuestActivity(req.user._id, "questBuilds", item, { session, now: studiedAt });
					}
				}
				if (alreadyCompleted) {
					// Old completions with no XP event are replays, not new rewards.
					const user = await User.findById(req.user._id).select("totalXp").session(session).lean();
					if (!user) throw new AppError("User not found", 404);
					return { progress, xp: { awarded: 0, total: user.totalXp ?? 0, reason: "already_completed" } };
				}

				// An award made under an older reward amount still counts; it is never paid twice.
				if (await XPEvent.exists({ user: req.user._id, awardKey }).session(session)) {
					const user = await User.findById(req.user._id).select("totalXp").session(session).lean();
					if (!user) throw new AppError("User not found", 404);
					return { progress, xp: { awarded: 0, total: user.totalXp ?? 0, reason: "already_awarded" } };
				}

				const xp = await awardXp({
					userId: req.user._id,
					awardKey,
					sourceType: "dialogue_task",
					sourceId: [lessonId, dialogueId, taskId].map(encodeURIComponent).join("/"),
					amount: DIALOGUE_TASK_XP,
				}, { session, now: studiedAt });
				return { progress, xp: { awarded: xp.awarded, total: xp.totalXp, reason: xp.reason } };
			}, { readPreference: "primary", readConcern: { level: "snapshot" }, writeConcern: { w: "majority" } });
			break;
		} catch (error) {
			if (["studyAttemptExpired", "studyAttemptNotReady"].includes(error.code)) {
				return res.status(409).json({ status: "fail", code: error.code, message: error.message, retryAfterMs: error.retryAfterMs });
			}
			// A racing first upsert can hit a unique index instead of a transient
			// write conflict. Restart the entire transaction to read the winner.
			const progressCollision = error.keyPattern?.user && error.keyPattern?.lessonId && error.keyPattern?.dialogueId;
			const awardCollision = error.keyPattern?.user && error.keyPattern?.awardKey;
			const activityCollision = error.keyPattern?.user && error.keyPattern?.date;
			if (error.code !== 11000 || (!progressCollision && !awardCollision && !activityCollision) || attempt === 2) throw error;
		}
	}

	// A replay earns no XP but can still finish the last quest.
	result.xp.total += await claimQuestBonus(req.user._id, { now: studiedAt });

	res.status(200).json({
		status: "success",
		data: result,
	});
});
