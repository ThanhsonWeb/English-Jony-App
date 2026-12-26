const catchAsync = require("../utils/catchAsync");
const AppError = require("../utils/appError");
const { getLeaderboard, getPublicPreview } = require("../services/leaderboard");
const mongoose = require("mongoose");
const { getBadges, getLearnerGoals } = require("../services/learnerGoals");
const { getGarden, getPublicTree, plantTree, waterTree } = require("../services/studyTree");

exports.getLeaderboard = catchAsync(async (req, res) => {
	const { period = "month", timeframe = "current", limit = "10" } = req.query;
	if (typeof limit !== "string" || !/^\d+$/.test(limit)) {
		throw new AppError("limit must be an integer from 1 to 100", 400);
	}
	const data = await getLeaderboard({ userId: req.user._id, period, timeframe, limit: Number(limit) });
	res.set("Cache-Control", "private, no-store");
	res.status(200).json({ status: "success", data });
});

exports.getPublicProfile = catchAsync(async (req, res) => {
	const { userId } = req.params;
	if (!/^[a-f\d]{24}$/i.test(userId)) throw new AppError("Invalid user ID", 400);
	const allTime = req.query?.period === "all";
	const { currentUser } = await getLeaderboard({ userId, period: allTime ? "all" : "month", timeframe: "current", limit: 1 });
	const { id, name, avatar, level, rank, periodXp, lifetimeXp, streakDays, isPro } = currentUser;
	// Only the profile popup asks for all time, and only it shows badges and the tree.
	const extras = allTime ? await Promise.all([getBadges(new mongoose.Types.ObjectId(userId)), getPublicTree(userId)])
		.then(([badges, plant]) => ({ badges, ...plant })) : {};
	res.set("Cache-Control", "private, no-store");
	res.status(200).json({ status: "success", data: { profile: {
		id, name, avatar, level, streakDays, isPro: Boolean(isPro),
		...(allTime ? { rank, lifetimeXp } : { monthlyRank: rank, monthlyXp: periodXp }),
		...extras,
	} } });
});

exports.getPreview = catchAsync(async (req, res) => {
	const leaderboard = await getPublicPreview({ limit: 3 });
	res.set("Cache-Control", "public, max-age=300");
	res.status(200).json({ status: "success", data: { leaderboard } });
});

exports.getGoals = catchAsync(async (req, res) => {
	const data = await getLearnerGoals({ userId: req.user._id });
	res.set("Cache-Control", "private, no-store");
	res.status(200).json({ status: "success", data });
});

exports.waterTree = catchAsync(async (req, res) => {
	const tree = await waterTree(req.user._id);
	res.set("Cache-Control", "private, no-store");
	res.status(200).json({ status: "success", data: { tree } });
});

exports.getGarden = catchAsync(async (req, res) => {
	const data = await getGarden(req.user._id);
	res.set("Cache-Control", "private, no-store");
	res.status(200).json({ status: "success", data });
});

exports.plantTree = catchAsync(async (req, res) => {
	const tree = await plantTree(req.user._id, req.body?.kind);
	res.set("Cache-Control", "private, no-store");
	res.status(200).json({ status: "success", data: { tree } });
});
