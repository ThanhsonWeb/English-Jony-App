const mongoose = require("mongoose");

// One row per pair: `user` follows `target`.
const followSchema = new mongoose.Schema(
	{
		user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, immutable: true },
		target: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, immutable: true },
	},
	{ versionKey: false, timestamps: { createdAt: true, updatedAt: false } },
);

followSchema.index({ user: 1, target: 1 }, { unique: true, name: "follow_once" });
followSchema.index({ target: 1 });

module.exports = mongoose.model("Follow", followSchema);
