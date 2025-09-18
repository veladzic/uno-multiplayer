import type { GameState, StartGamePayload } from '../engine/types.js';

export type RoomStatus = 'LOBBY' | 'IN_PROGRESS' | 'CLOSED';

export type RoomPlayer = {
  id: string;
  roomId: string;
  name: string;
  seat: number;
  isReady: boolean;
  connected: boolean;
  socketId?: string;
  lastSeenAt: Date;
};

export type Room = {
  id: string;
  code: string;
  name: string;
  status: RoomStatus;
  createdAt: Date;
  maxSeats: number;
  players: RoomPlayer[];
  game?: GameState;
  seed?: string;
};

export type CreateRoomInput = {
  name: string;
  maxSeats?: number;
};

export type JoinRoomInput = {
  roomId: string;
  name: string;
};

export type ReadyPayload = {
  roomId: string;
  playerId: string;
  isReady: boolean;
};

export type LeaveRoomInput = {
  roomId: string;
  playerId: string;
};

export type RoomSummary = {
  id: string;
  code: string;
  name: string;
  status: RoomStatus;
  maxSeats: number;
  createdAt: Date;
  players: Array<{
    id: string;
    name: string;
    seat: number;
    isReady: boolean;
    connected: boolean;
  }>;
};

export type StartGameContext = {
  room: Room;
  payload: StartGamePayload;
};
