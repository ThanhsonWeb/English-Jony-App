const mongoose = require("mongoose");
const Follow = require("../models/followModel");
const AppError = require("../utils/appError");
const { fenceActiveAccountWrite } = require("../utils/accountLifecycle");

const transactionOptions = {
	readPreference: "primary",
	readConcern: { level: "snapshot" },
	writeConcern: { w: "majority" },
};

// Counts only: names of followers are never returned.
async function getFollowStats({ viewerId, userId }) {
	const [followers, following, mine] = await Promise.all([
		Follow.countDocuments({ target: userId }),
		Follow.countDocuments({ user: userId }),
		Follow.exists({ user: viewerId, target: userId }),
	]);
	return { followers, following, isFollowing: Boolean(mine) };
}

async function followUser({ viewerId, userId }) {
	if (String(viewerId) === String(userId).toLowerCase()) throw new AppError("You cannot follow yourself", 400);
	await Follow.init();
	try {
		await mongoose.connection.transaction(async session => {
			await fenceActiveAccountWrite(viewerId, session);
			// Fencing the target too stops a new row from slipping in while that account is being deleted.
			await fenceActiveAccountWrite(userId, session).catch(error => {
				throw error.statusCode === 401 ? new AppError("User not found", 404) : error;
			});
			const pair = { user: viewerId, target: userId };
			if (!(await Follow.exists(pair).session(session))) await Follow.create([pair], { session });
		}, transactionOptions);
	} catch (error) {
		// Another tab saved the same pair first, so the learner already follows this user.
		if (error.code !== 11000) throw error;
	}
}

async function unfollowUser({ viewerId, userId }) {
	await mongoose.connection.transaction(async session => {
		await fenceActiveAccountWrite(viewerId, session);
		await Follow.deleteOne({ user: viewerId, target: userId }, { session });
	}, transactionOptions);
}

module.exports = { getFollowStats, followUser, unfollowUser };
