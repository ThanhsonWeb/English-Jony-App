const catchAsync = require("../utils/catchAsync");
const AppError = require("../utils/appError");
const follows = require("../services/follows");

// Every action answers with the fresh counts, so the page never has to guess them.
const respond = action => catchAsync(async (req, res) => {
	const { userId } = req.params;
	if (!/^[a-f\d]{24}$/i.test(userId)) throw new AppError("Invalid user ID", 400);
	const input = { viewerId: req.user._id, userId };
	if (action) await action(input);
	const data = await follows.getFollowStats(input);
	res.set("Cache-Control", "private, no-store");
	res.status(200).json({ status: "success", data });
});

exports.getFollow = respond();
exports.follow = respond(follows.followUser);
exports.unfollow = respond(follows.unfollowUser);
