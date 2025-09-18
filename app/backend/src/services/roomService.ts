import { generateId, generateRoomCode } from '../utils/id.js';
import type {
  CreateRoomInput,
  JoinRoomInput,
  LeaveRoomInput,
  ReadyPayload,
  Room,
  RoomPlayer,
  RoomStatus,
  RoomSummary
} from '../models/room.js';
import type { StartGamePlayer } from '../engine/types.js';

const MAX_SEATS_DEFAULT = 6;

export class RoomService {
  private rooms = new Map<string, Room>();

  private roomByCode = new Map<string, Room>();

  private listeners: Array<(room: Room) => void> = [];

  createRoom(input: CreateRoomInput): Room {
    const id = generateId();
    let code = generateRoomCode();

    while (this.roomByCode.has(code)) {
      code = generateRoomCode();
    }

    const now = new Date();
    const room: Room = {
      id,
      code,
      name: input.name,
      status: 'LOBBY',
      createdAt: now,
      maxSeats: input.maxSeats ?? MAX_SEATS_DEFAULT,
      players: []
    };

    this.rooms.set(id, room);
    this.roomByCode.set(code, room);
    this.emit(room);

    return room;
  }

  onRoomChange(listener: (room: Room) => void): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((existing) => existing !== listener);
    };
  }

  private emit(room: Room) {
    for (const listener of this.listeners) {
      listener(room);
    }
  }

  listRooms(): RoomSummary[] {
    return Array.from(this.rooms.values()).map((room) => this.toSummary(room));
  }

  getRoom(roomId: string): Room | undefined {
    return this.rooms.get(roomId);
  }

  getRoomByCode(code: string): Room | undefined {
    return this.roomByCode.get(code.toUpperCase());
  }

  joinRoom(input: JoinRoomInput): { room: Room; player: RoomPlayer } {
    const room = this.rooms.get(input.roomId);

    if (!room) {
      throw new Error('Room not found');
    }

    if (room.status !== 'LOBBY') {
      throw new Error('Room already in progress');
    }

    if (room.players.length >= room.maxSeats) {
      throw new Error('Room is full');
    }

    const seat = this.findOpenSeat(room);

    const player: RoomPlayer = {
      id: generateId(),
      roomId: room.id,
      name: input.name,
      seat,
      isReady: false,
      connected: true,
      lastSeenAt: new Date()
    };

    room.players.push(player);
    this.emit(room);

    return { room, player };
  }

  leaveRoom(input: LeaveRoomInput): Room {
    const room = this.rooms.get(input.roomId);
    if (!room) {
      throw new Error('Room not found');
    }

    const index = room.players.findIndex((player) => player.id === input.playerId);
    if (index === -1) {
      throw new Error('Player not found in room');
    }

    room.players.splice(index, 1);

    if (room.players.length === 0) {
      room.status = 'CLOSED';
      this.rooms.delete(room.id);
      this.roomByCode.delete(room.code);
    }

    this.emit(room);

    return room;
  }

  setReady(payload: ReadyPayload): Room {
    const room = this.rooms.get(payload.roomId);
    if (!room) {
      throw new Error('Room not found');
    }

    const player = room.players.find((item) => item.id === payload.playerId);
    if (!player) {
      throw new Error('Player not found in room');
    }

    player.isReady = payload.isReady;
    player.lastSeenAt = new Date();

    this.emit(room);
    return room;
  }

  markDisconnected(roomId: string, playerId: string): Room | undefined {
    const room = this.rooms.get(roomId);
    if (!room) {
      return undefined;
    }

    const player = room.players.find((item) => item.id === playerId);
    if (!player) {
      return room;
    }

    player.connected = false;
    player.lastSeenAt = new Date();
    this.emit(room);
    return room;
  }

  markConnected(roomId: string, playerId: string, socketId?: string): Room | undefined {
    const room = this.rooms.get(roomId);
    if (!room) {
      return undefined;
    }
    const player = room.players.find((item) => item.id === playerId);
    if (!player) {
      return room;
    }

    player.connected = true;
    player.socketId = socketId;
    player.lastSeenAt = new Date();
    this.emit(room);
    return room;
  }

  updateRoomStatus(roomId: string, status: RoomStatus): Room {
    const room = this.rooms.get(roomId);
    if (!room) {
      throw new Error('Room not found');
    }

    room.status = status;
    if (status === 'CLOSED') {
      this.rooms.delete(roomId);
      this.roomByCode.delete(room.code);
    }

    this.emit(room);

    return room;
  }

  updateGame(roomId: string, updater: (room: Room) => Room): Room | undefined {
    const room = this.rooms.get(roomId);
    if (!room) {
      return undefined;
    }

    const result = updater(room);
    this.emit(result);
    return result;
  }

  private findOpenSeat(room: Room): number {
    const taken = new Set(room.players.map((player) => player.seat));
    for (let seat = 0; seat < room.maxSeats; seat += 1) {
      if (!taken.has(seat)) {
        return seat;
      }
    }

    throw new Error('No seats available');
  }

  private toSummary(room: Room): RoomSummary {
    return {
      id: room.id,
      code: room.code,
      name: room.name,
      status: room.status,
      maxSeats: room.maxSeats,
      createdAt: room.createdAt,
      players: room.players
        .slice()
        .sort((a, b) => a.seat - b.seat)
        .map((player) => ({
          id: player.id,
          name: player.name,
          seat: player.seat,
          isReady: player.isReady,
          connected: player.connected
        }))
    };
  }

  getStartGamePayload(roomId: string): { payload: StartGamePlayer[]; room: Room } {
    const room = this.rooms.get(roomId);
    if (!room) {
      throw new Error('Room not found');
    }

    const payload = room.players
      .slice()
      .sort((a, b) => a.seat - b.seat)
      .map((player) => ({ id: player.id, name: player.name, seat: player.seat }));

    return { payload, room };
  }
}

export const roomService = new RoomService();
