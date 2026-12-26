const express = require("express");
const { rateLimit } = require("express-rate-limit");
const { protect } = require("../controllers/authController");
const { getLeaderboard, getPublicProfile, getPreview, getGoals, getGarden, plantTree, waterTree } = require("../controllers/leaderboardController");
const { getFollow, follow, unfollow } = require("../controllers/followController");

// Enough for normal use, too little to spam follows.
const followLimiter = rateLimit({
	windowMs: 10 * 60 * 1000,
	limit: 60,
	keyGenerator: req => String(req.user._id),
	identifier: "follow-user",
	standardHeaders: "draft-8",
	legacyHeaders: false,
	message: { status: "fail", code: "followRateLimited", message: "Too many follow requests. Please wait and try again." },
});

const router = express.Router();
// Public on purpose: masked top 3 for the signed-out Rank page. Everything below needs a login.
router.get("/preview", getPreview);
router.use(protect);
router.get("/", getLeaderboard);
router.get("/goals", getGoals);
router.get("/tree", getGarden);
router.post("/tree/water", waterTree);
router.post("/tree/plant", plantTree);
router.get("/users/:userId", getPublicProfile);
router.route("/users/:userId/follow")
	.get(getFollow)
	.put(followLimiter, follow)
	.delete(followLimiter, unfollow);

module.exports = router;
