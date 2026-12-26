const mongoose = require("mongoose");
const User = require("../models/userModel");
const Follow = require("../models/followModel");
const AppError = require("../utils/appError");

const transactionOptions = {
	readPreference: "primary",
	readConcern: { level: "snapshot" },
	writeConcern: { w: "majority" },
};
const DEFAULT_BATCH_SIZE = 100;
const MAX_BATCH_SIZE = 1000;

// Rows in both directions belong to the account: who it follows and who follows it.
const followsOf = userId => ({ $or: [{ user: userId }, { target: userId }] });

// Delete at most one batch; call again while hasMore is true.
async function deleteFollows(userId, { batchSize = DEFAULT_BATCH_SIZE } = {}) {
	if (!mongoose.isObjectIdOrHexString(userId)) throw new AppError("Invalid account", 400);
	if (!Number.isSafeInteger(batchSize) || batchSize < 1 || batchSize > MAX_BATCH_SIZE) {
		throw new AppError("Invalid follow deletion batch size", 400);
	}
	return mongoose.connection.transaction(async session => {
		const user = await User.findById(userId).select("+lifecycleState").session(session).lean();
		if (!user) throw new AppError("Account not found", 404);
		if (user.lifecycleState !== "deleting") throw new AppError("Account is not deleting", 409);

		const batch = await Follow.find(followsOf(userId)).select("_id").sort({ _id: 1 })
			.limit(batchSize).session(session).lean();
		if (batch.length === 0) return { deletedCount: 0, hasMore: false };

		const result = await Follow.deleteMany({ _id: { $in: batch.map(({ _id }) => _id) } }, { session });
		const hasMore = Boolean(await Follow.exists(followsOf(userId)).session(session));
		return { deletedCount: result.deletedCount, hasMore };
	}, transactionOptions);
}

module.exports = { deleteFollows, followsOf };
