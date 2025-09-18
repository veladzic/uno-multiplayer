import { Router } from 'express';
import { scoreboardService } from '../services/scoreboardService.js';

export const leaderboardRouter = Router();

leaderboardRouter.get('/', (_req, res) => {
  const entries = scoreboardService.list();
  res.json({ leaderboard: entries });
});
