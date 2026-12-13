const express = require("express");
const { protect } = require("../controllers/authController");
const { getLeaderboard, getPublicProfile, getPreview } = require("../controllers/leaderboardController");

const router = express.Router();
// Public on purpose: masked top 3 for the signed-out Rank page. Everything below needs a login.
router.get("/preview", getPreview);
router.use(protect);
router.get("/", getLeaderboard);
router.get("/users/:userId", getPublicProfile);

module.exports = router;
