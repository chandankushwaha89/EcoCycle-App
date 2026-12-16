import express from "express";
import { getLeaderboardByCity, getGlobalLeaderboard } from "../controllers/leaderboardController.js";
import auth from "../middleware/auth.js";

const router = express.Router();

// Get leaderboard data grouped by city
router.get("/city", auth, getLeaderboardByCity);

// Get global leaderboard (top performers across all cities)
router.get("/global", auth, getGlobalLeaderboard);

export default router;
