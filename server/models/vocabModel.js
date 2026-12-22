const mongoose = require("mongoose");

const vocabSchema = new mongoose.Schema({
	user: {
		type: mongoose.Schema.Types.ObjectId,
		ref: "User",
		required: true,
	},
	topic: {
		type: mongoose.Schema.Types.ObjectId,
		ref: "Topic",
		// Optional for global notebook words; existing topic links remain valid.
	},
	source: {
		type: {
			type: String,
			enum: ["dialogue"],
		},
		lessonId: {
			type: String,
			trim: true,
		},
		dialogueId: {
			type: String,
			trim: true,
		},
		dialogueTitle: {
			type: String,
			trim: true,
		},
	},

	// Notebook topic chosen by the learner for a word they added themselves (words saved from a lesson use their lesson's topic).
	category: {
		type: String,
		enum: ["daily", "travel", "anime", "story", "office", "food"],
	},

	english: {
		type: String,
		required: true,
		trim: true,
	},
	vietnamese: {
		type: String,
		required: true,
		trim: true,
	},
	pronunciation: {
		type: String,
		default: "",
	},
	example: {
		type: String,
	},
	// Vietnamese translation of the example sentence, e.g. taken from the dialogue line.
	exampleVietnamese: {
		type: String,
		trim: true,
		maxlength: 2000,
	},
	learningLevel: {
		type: Number,
		default: 0,
	},

	nextReview: {
		type: Date,
		default: Date.now,
	},
	reviewCount: {
		type: Number,
		default: 0,
	},
	lastReviewedAt: Date,
	status: {
		type: Boolean,
		default: false,
	},
	createdAt: {
		type: Date,
		default: Date.now,
	},
});

vocabSchema.pre("save", function () {
	// Explicitly mark new words as never reviewed; leave legacy records distinguishable.
	if (this.isNew && this.lastReviewedAt === undefined) this.lastReviewedAt = null;
});

const Vocab = mongoose.model("Vocab", vocabSchema);

module.exports = Vocab;
