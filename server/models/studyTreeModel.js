const mongoose = require("mongoose");

const count = { type: Number, default: 0, min: 0, validate: Number.isSafeInteger };

// One tree per learner. Finished quests give water; watering turns one drop into growth.
const studyTreeSchema = new mongoose.Schema(
	{
		user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, immutable: true },
		water: count,
		growth: count,
		// The last Vietnam day that gave water, and which of its quests were already paid.
		day: { type: String, match: /^\d{4}-\d{2}-\d{2}$/ },
		paidQuests: { type: [String], default: [] },
	},
	{ versionKey: false, timestamps: true },
);

studyTreeSchema.index({ user: 1 }, { unique: true });

module.exports = mongoose.model("StudyTree", studyTreeSchema);
