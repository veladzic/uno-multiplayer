import type { LeaderboardEntry, LobbyRoom, RoomPlayerSummary } from '../types';
import { API_BASE_URL } from '../config';

type CreateRoomInput = {
  name: string;
  maxSeats?: number;
};

type JoinRoomResponse = {
  room: LobbyRoom;
  player: RoomPlayerSummary;
};

const jsonHeaders = {
  'Content-Type': 'application/json'
};

const buildUrl = (path: string) => API_BASE_URL + path;

const request = async <T>(path: string, init?: RequestInit): Promise<T> => {
  const response = await fetch(buildUrl(path), init);
  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    throw new Error(payload.error ?? 'Request failed (' + response.status + ')');
  }
  return response.json();
};

export const fetchRooms = async (): Promise<LobbyRoom[]> => {
  const payload = await request<{ rooms: LobbyRoom[] }>('/api/rooms');
  return payload.rooms;
};

export const fetchRoomByCode = async (code: string): Promise<LobbyRoom> => {
  const normalized = code.trim().toUpperCase();
  if (!normalized) {
    throw new Error('Room code is required');
  }

  const payload = await request<{ room: LobbyRoom }>(
    '/api/rooms/code/' + encodeURIComponent(normalized)
  );
  return payload.room;
};

export const createRoom = async (input: CreateRoomInput): Promise<LobbyRoom> => {
  const payload = await request<{ room: LobbyRoom }>('/api/rooms', {
    method: 'POST',
    headers: jsonHeaders,
    body: JSON.stringify(input)
  });
  return payload.room;
};

export const joinRoom = async (
  roomId: string,
  name: string
): Promise<JoinRoomResponse> => {
  return request('/api/rooms/' + roomId + '/join', {
    method: 'POST',
    headers: jsonHeaders,
    body: JSON.stringify({ name })
  });
};

export const leaveRoom = async (roomId: string, playerId: string): Promise<void> => {
  await request('/api/rooms/' + roomId + '/leave', {
    method: 'POST',
    headers: jsonHeaders,
    body: JSON.stringify({ playerId })
  });
};

export const toggleReady = async (
  roomId: string,
  playerId: string,
  isReady: boolean
): Promise<LobbyRoom> => {
  const payload = await request<{ room: LobbyRoom }>('/api/rooms/' + roomId + '/ready', {
    method: 'POST',
    headers: jsonHeaders,
    body: JSON.stringify({ playerId, isReady })
  });
  return payload.room;
};

export const reconnect = async (roomId: string, playerId: string): Promise<LobbyRoom> => {
  const payload = await request<{ room: LobbyRoom }>('/api/rooms/' + roomId + '/reconnect', {
    method: 'POST',
    headers: jsonHeaders,
    body: JSON.stringify({ playerId })
  });
  return payload.room;
};

export const fetchLeaderboard = async (): Promise<LeaderboardEntry[]> => {
  const payload = await request<{ leaderboard: LeaderboardEntry[] }>('/api/leaderboard');
  return payload.leaderboard;
};
