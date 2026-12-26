const mongoose = require("mongoose");

const count = { type: Number, default: 0, min: 0, validate: Number.isSafeInteger };

// The first kind is the default. The client draws each one, so add new kinds there too.
const TREE_KINDS = ["peach", "orange", "sunflower", "cactus"];

// One growing tree per learner. Finished quests give water; watering turns one drop into growth.
const studyTreeSchema = new mongoose.Schema(
	{
		user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, immutable: true },
		water: count,
		growth: count,
		kind: { type: String, enum: TREE_KINDS, default: TREE_KINDS[0] },
		// Fully grown trees, oldest first.
		garden: {
			type: [{
				_id: false,
				kind: { type: String, enum: TREE_KINDS, required: true },
				finishedAt: { type: Date, required: true },
			}],
			default: [],
		},
		// The last Vietnam day that gave water, and which of its quests were already paid.
		day: { type: String, match: /^\d{4}-\d{2}-\d{2}$/ },
		paidQuests: { type: [String], default: [] },
	},
	{ versionKey: false, timestamps: true },
);

studyTreeSchema.index({ user: 1 }, { unique: true });

module.exports = mongoose.model("StudyTree", studyTreeSchema);
module.exports.TREE_KINDS = TREE_KINDS;
