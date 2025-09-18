import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import type { Socket } from 'socket.io-client';
import {
  createRoom as apiCreateRoom,
  fetchLeaderboard,
  fetchRooms,
  fetchRoomByCode,
  joinRoom,
  leaveRoom,
  toggleReady,
  reconnect
} from '../lib/api';
import type { LeaderboardEntry, LobbyRoom, PrivateGamePayload, PublicGameState } from '../types';

export type Notification = {
  id: string;
  message: string;
  level: 'info' | 'error' | 'success';
};

type GameStoreState = {
  socket: Socket | null;
  connected: boolean;
  rooms: LobbyRoom[];
  leaderboard: LeaderboardEntry[];
  currentRoom?: LobbyRoom;
  playerId?: string;
  playerName?: string;
  roomId?: string;
  game?: PrivateGamePayload;
  notifications: Notification[];
  unoAnnouncements: { id: string; playerId: string; playerName: string }[];
  lastError?: string;
  celebration?: {
    winnerName: string;
  };
  actions: {
    setSocket: (socket: Socket) => void;
    ensureLobbySubscription: () => void;
    refreshRooms: () => Promise<void>;
    refreshLeaderboard: () => Promise<void>;
    setPlayerName: (name: string) => void;
    createRoom: (name: string, maxSeats?: number) => Promise<void>;
    joinRoomByCode: (code: string, name: string) => Promise<void>;
    joinRoom: (roomId: string, name: string) => Promise<void>;
    leaveRoom: () => Promise<void>;
    toggleReady: (isReady: boolean) => Promise<void>;
    playCard: (cardId: string, color?: string) => void;
    drawCard: () => void;
    passTurn: () => void;
    callUno: () => void;
    counterUno: (targetId: string) => void;
    challenge: () => void;
    acceptDrawFour: () => void;
    pushNotification: (message: string, level?: Notification['level']) => void;
    clearNotifications: () => void;
    enqueueUnoAnnouncement: (playerId: string, playerName: string) => void;
    restoreSession: (playerId: string, roomId: string) => Promise<void>;
    clearCelebration: () => void;
  };
};

const persistSession = (playerId?: string, roomId?: string) => {
  if (playerId && roomId) {
    localStorage.setItem('uno-session', JSON.stringify({ playerId, roomId }));
  } else {
    localStorage.removeItem('uno-session');
  }
};

const createNotification = (message: string, level: Notification['level']): Notification => ({
  id: Date.now().toString(36) + Math.random().toString(36).slice(2),
  message,
  level
});

const PLAYER_NAME_COOKIE = 'uno-player-name';

const readPlayerNameFromCookie = (): string | undefined => {
  if (typeof document === 'undefined') {
    return undefined;
  }
  const cookies = document.cookie.split(';').map((part) => part.trim());
  const entry = cookies.find((part) => part.startsWith(PLAYER_NAME_COOKIE + '='));
  if (!entry) {
    return undefined;
  }
  const value = entry.substring(PLAYER_NAME_COOKIE.length + 1);
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
};

const writePlayerNameCookie = (name: string) => {
  if (typeof document === 'undefined') {
    return;
  }
  const expires = new Date();
  if (!name.trim()) {
    expires.setFullYear(1970);
  } else {
    expires.setFullYear(expires.getFullYear() + 1);
  }
  document.cookie =
    PLAYER_NAME_COOKIE +
    '=' +
    encodeURIComponent(name.trim()) +
    '; path=/; expires=' +
    expires.toUTCString() +
    '; SameSite=Lax';
};

export const useGameStore = create<GameStoreState>()(
  devtools((set, get) => ({
    socket: null,
    connected: false,
    rooms: [],
    leaderboard: [],
    playerName: readPlayerNameFromCookie(),
    notifications: [],
    unoAnnouncements: [],
    celebration: undefined,
    actions: {
      setSocket: (socket) => {
        const existing = get().socket;
        if (existing && existing.id === socket.id) {
          return;
        }

        set({ socket });

        socket.on('connect', () => {
          set({ connected: true });
          socket.emit('lobby:subscribe');
          const { playerId, roomId } = get();
          if (playerId && roomId) {
            socket.emit('room:subscribe', { roomId });
            socket.emit('player:register', { roomId, playerId });
          }
        });

        socket.on('disconnect', () => {
          set({ connected: false });
        });

        socket.on('lobby:rooms', ({ rooms }: { rooms: LobbyRoom[] }) => {
          set({ rooms });
        });

        socket.on('room:state', (room: LobbyRoom) => {
          const { playerId } = get();
          if (!playerId) {
            set({ currentRoom: room, roomId: room.id });
            return;
          }
          set({ currentRoom: room, roomId: room.id });
        });

        socket.on('game:state', (payload: PrivateGamePayload) => {
          set({ game: payload });
        });

        socket.on('game:state:public', (publicState: PublicGameState) => {
          set((state) => {
            if (!state.game) {
              return state;
            }
            return {
              ...state,
              game: {
                ...state.game,
                state: publicState
              }
            };
          });
        });

        socket.on('game:error', ({ message }: { message: string }) => {
          get().actions.pushNotification(message, 'error');
        });

        socket.on('game:uno', ({ playerId }: { playerId: string }) => {
          const state = get();
          const fromGame = state.game?.state.players.find((player) => player.id === playerId)?.name;
          const fromRoom = state.currentRoom?.players.find((player) => player.id === playerId)?.name;
          const selfName = playerId === state.playerId ? state.playerName ?? 'You' : undefined;
          const displayName = fromGame ?? fromRoom ?? selfName ?? playerId;
          state.actions.enqueueUnoAnnouncement(playerId, displayName);
        });

        socket.on('game:ended', ({ roomId, winnerId }: { roomId: string; winnerId: string | null }) => {
          const { playerId, game, currentRoom } = get();
          const winnerFromGame = game?.state.players.find((player) => player.id === winnerId)?.name;
          const winnerFromRoom = currentRoom?.players.find((player) => player.id === winnerId)?.name;
          const winnerName = winnerFromGame ?? winnerFromRoom ?? (winnerId ?? '');

          if (winnerId) {
            if (winnerId === playerId) {
              set((state) => ({ ...state, celebration: { winnerName: winnerName || 'You' } }));
            } else {
              const message = (winnerName || 'Another player') + ' won the round.';
              get().actions.pushNotification(message, 'info');
            }
          }

          if (get().roomId === roomId) {
            set((state) => ({ ...state, game: undefined }));
          }

          void get().actions.refreshLeaderboard().catch(() => undefined);
        });
      },
      ensureLobbySubscription: () => {
        const socket = get().socket;
        if (socket) {
          socket.emit('lobby:subscribe');
        }
      },
      refreshRooms: async () => {
        const rooms = await fetchRooms();
        set({ rooms });
      },
      refreshLeaderboard: async () => {
        const leaderboard = await fetchLeaderboard();
        set({ leaderboard });
      },
      setPlayerName: (name) => {
        set({ playerName: name });
        writePlayerNameCookie(name);
      },
      createRoom: async (name, maxSeats) => {
        const room = await apiCreateRoom({ name, maxSeats });
        set({ currentRoom: room, roomId: room.id });
        const playerName = get().playerName;
        if (!playerName) {
          throw new Error('Set your name before creating a room');
        }
        await get().actions.joinRoom(room.id, playerName);
      },
      joinRoomByCode: async (code, name) => {
        const room = await fetchRoomByCode(code);
        await get().actions.joinRoom(room.id, name);
      },
      joinRoom: async (roomId, name) => {
        const result = await joinRoom(roomId, name);
        persistSession(result.player.id, roomId);
        set({
          currentRoom: result.room,
          roomId,
          playerId: result.player.id,
          playerName: result.player.name
        });
        const socket = get().socket;
        if (socket) {
          socket.emit('room:subscribe', { roomId });
          socket.emit('player:register', { roomId, playerId: result.player.id });
        }
      },
      leaveRoom: async () => {
        const { roomId, currentRoom, playerId } = get();
        const targetRoomId = roomId ?? currentRoom?.id;
        if (!targetRoomId || !playerId) {
          return;
        }
        const socket = get().socket;
        if (socket) {
          socket.emit('room:leave', { roomId: targetRoomId, playerId });
        }
        try {
          await leaveRoom(targetRoomId, playerId);
        } catch (error) {
          console.warn('Failed to leave room', error);
        }
        persistSession(undefined, undefined);
        set({ currentRoom: undefined, game: undefined, roomId: undefined, playerId: undefined });
      },
      toggleReady: async (isReady) => {
        const { roomId, playerId } = get();
        if (!roomId || !playerId) {
          throw new Error('Not in a room');
        }
        const room = await toggleReady(roomId, playerId, isReady);
        set({ currentRoom: room });
      },
      playCard: (cardId, color) => {
        const { socket, roomId, playerId } = get();
        if (!socket || !roomId || !playerId) {
          return;
        }
        socket.emit('game:play', { roomId, playerId, cardId, color });
      },
      drawCard: () => {
        const { socket, roomId, playerId } = get();
        if (!socket || !roomId || !playerId) {
          return;
        }
        socket.emit('game:draw', { roomId, playerId });
      },
      passTurn: () => {
        const { socket, roomId, playerId } = get();
        if (!socket || !roomId || !playerId) {
          return;
        }
        socket.emit('game:pass', { roomId, playerId });
      },
      callUno: () => {
        const { socket, roomId, playerId } = get();
        if (!socket || !roomId || !playerId) {
          return;
        }
        socket.emit('game:callUno', { roomId, playerId });
      },
      counterUno: (targetId) => {
        const { socket, roomId, playerId } = get();
        if (!socket || !roomId || !playerId) {
          return;
        }
        socket.emit('game:counterUno', { roomId, playerId, targetId });
      },
      challenge: () => {
        const { socket, roomId, playerId } = get();
        if (!socket || !roomId || !playerId) {
          return;
        }
        socket.emit('game:challenge', { roomId, playerId });
      },
      acceptDrawFour: () => {
        const { socket, roomId } = get();
        if (!socket || !roomId) {
          return;
        }
        socket.emit('game:acceptDrawFour', { roomId });
      },
      pushNotification: (message, level = 'info') => {
        set((state) => ({ notifications: [...state.notifications, createNotification(message, level)] }));
      },
      clearNotifications: () => set({ notifications: [] }),
      enqueueUnoAnnouncement: (playerId, playerName) => {
        const id = playerId + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
        const name = (playerName ?? '').trim() || playerId;
        set((state) => ({
          unoAnnouncements: [...state.unoAnnouncements, { id, playerId, playerName: name }]
        }));
        if (typeof window !== 'undefined') {
          window.setTimeout(() => {
            set((state) => ({
              unoAnnouncements: state.unoAnnouncements.filter((item) => item.id !== id)
            }));
          }, 1000);
        }
      },
      restoreSession: async (playerId, roomId) => {
        const room = await reconnect(roomId, playerId);
        set({ playerId, roomId, currentRoom: room });
        persistSession(playerId, roomId);
        const socket = get().socket;
        if (socket) {
          socket.emit('room:subscribe', { roomId });
          socket.emit('player:register', { roomId, playerId });
        }
      },
      clearCelebration: () => {
        set({ celebration: undefined });
      }
    }
  }))
);

export const useGameActions = () => useGameStore((state) => state.actions);
