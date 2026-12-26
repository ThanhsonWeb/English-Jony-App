const mongoose = require("mongoose");

const studyActivitySchema = new mongoose.Schema(
	{
		user: {
			type: mongoose.Schema.ObjectId,
			ref: "User",
			required: true,
		},
		date: {
			type: String, // Example: "2026-08-23"
			required: true,
		},
		count: {
			type: Number,
			default: 0,
		},
		hasQualifiedStudy: { type: Boolean, default: false },
		firstStudyAt: Date,
		lastStudyAt: Date,
		// What was practised today for the daily quests, replays included. Each item counts once.
		questDialogues: { type: [String], default: undefined, select: false },
		questSentences: { type: [String], default: undefined, select: false },
		questBuilds: { type: [String], default: undefined, select: false },
		questQuiz: { type: [String], default: undefined, select: false },
		questWriting: { type: [String], default: undefined, select: false },
		// Internal serialization counter for the daily vocabulary XP cap.
		vocabularyReviewVersion: { type: Number, default: 0, select: false },
	},
	{ timestamps: true },
);

studyActivitySchema.index({ user: 1, date: 1 }, { unique: true });

module.exports = mongoose.model("StudyActivity", studyActivitySchema);
