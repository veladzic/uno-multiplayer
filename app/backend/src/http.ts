import express from 'express';
import cors from 'cors';
import type { Express } from 'express';
import { roomsRouter } from './routes/rooms.js';
import { leaderboardRouter } from './routes/leaderboard.js';
import { env } from './lib/env.js';

export const createHttpApp = (): Express => {
  const app = express();

  app.use(
    cors({
      origin: env.CLIENT_ORIGIN ?? true,
      credentials: true
    })
  );
  app.use(express.json());

  app.get('/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.use('/api/rooms', roomsRouter);
  app.use('/api/leaderboard', leaderboardRouter);

  return app;
};
