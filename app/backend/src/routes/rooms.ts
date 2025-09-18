import { Router } from 'express';
import { z } from 'zod';
import { roomService } from '../services/roomService.js';
import { gameService } from '../services/gameService.js';

const createRoomSchema = z.object({
  name: z.string().min(1).max(32),
  maxSeats: z.number().int().min(2).max(6).optional()
});

const joinRoomSchema = z.object({
  name: z.string().min(1).max(24)
});

const playerActionSchema = z.object({
  playerId: z.string().min(1)
});

const readySchema = playerActionSchema.extend({
  isReady: z.boolean()
});

const maybeStartGame = (roomId: string) => {
  const room = roomService.getRoom(roomId);
  if (!room) {
    return;
  }

  if (room.status !== 'LOBBY') {
    return;
  }

  if (room.players.length < 2) {
    return;
  }

  const allReady = room.players.every((player) => player.isReady && player.connected);
  if (!allReady) {
    return;
  }

  const { payload } = roomService.getStartGamePayload(roomId);
  const state = gameService.startGame(roomId, {
    roomId,
    playerOrder: payload
  });

  roomService.updateGame(roomId, (current) => {
    current.status = 'IN_PROGRESS';
    current.players = current.players.map((player) => ({
      ...player,
      isReady: false
    }));
    current.game = state;
    return current;
  });
};

export const roomsRouter = Router();

roomsRouter.get('/', (_req, res) => {
  const rooms = roomService.listRooms();
  res.json({ rooms });
});

roomsRouter.get('/code/:code', (req, res) => {
  const room = roomService.getRoomByCode(req.params.code);
  if (!room) {
    res.status(404).json({ error: 'Room not found' });
    return;
  }

  res.json({ room });
});

roomsRouter.post('/', (req, res) => {
  try {
    const body = createRoomSchema.parse(req.body ?? {});
    const room = roomService.createRoom(body);
    res.status(201).json({ room });
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Invalid request' });
  }
});

roomsRouter.get('/:roomId', (req, res) => {
  const room = roomService.getRoom(req.params.roomId);
  if (!room) {
    res.status(404).json({ error: 'Room not found' });
    return;
  }

  res.json({ room });
});

roomsRouter.post('/:roomId/join', (req, res) => {
  try {
    const body = joinRoomSchema.parse(req.body ?? {});
    const { room, player } = roomService.joinRoom({
      roomId: req.params.roomId,
      name: body.name
    });

    res.status(201).json({ room, player });
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Unable to join room' });
  }
});

roomsRouter.post('/:roomId/leave', (req, res) => {
  try {
    const body = playerActionSchema.parse(req.body ?? {});
    roomService.leaveRoom({
      roomId: req.params.roomId,
      playerId: body.playerId
    });

    gameService.updateConnection(req.params.roomId, body.playerId, false);

    res.json({ ok: true });
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Unable to leave room' });
  }
});

roomsRouter.post('/:roomId/ready', (req, res) => {
  try {
    const body = readySchema.parse(req.body ?? {});
    const room = roomService.setReady({
      roomId: req.params.roomId,
      playerId: body.playerId,
      isReady: body.isReady
    });

    maybeStartGame(room.id);

    res.json({ room });
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Unable to update ready state' });
  }
});

roomsRouter.post('/:roomId/reconnect', (req, res) => {
  try {
    const body = playerActionSchema.parse(req.body ?? {});
    const room = roomService.markConnected(req.params.roomId, body.playerId);
    if (!room) {
      res.status(404).json({ error: 'Room not found' });
      return;
    }

    res.json({ room });
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Unable to reconnect' });
  }
});
