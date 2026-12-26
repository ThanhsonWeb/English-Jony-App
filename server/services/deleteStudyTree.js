const mongoose = require("mongoose");
const User = require("../models/userModel");
const StudyTree = require("../models/studyTreeModel");
const AppError = require("../utils/appError");

// Each account has at most one tree, so this never needs a second batch.
async function deleteStudyTree(userId) {
	if (!mongoose.isObjectIdOrHexString(userId)) throw new AppError("Invalid account", 400);
	return mongoose.connection.transaction(async session => {
		const user = await User.findById(userId).select("+lifecycleState").session(session).lean();
		if (!user) throw new AppError("Account not found", 404);
		if (user.lifecycleState !== "deleting") throw new AppError("Account is not deleting", 409);
		const { deletedCount } = await StudyTree.deleteMany({ user: userId }, { session });
		return { deletedCount, hasMore: false };
	}, { readPreference: "primary", readConcern: { level: "snapshot" }, writeConcern: { w: "majority" } });
}

module.exports = { deleteStudyTree };
