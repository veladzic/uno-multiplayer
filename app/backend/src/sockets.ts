import type { Server as HttpServer } from 'http';
import { Server } from 'socket.io';
import { env } from './lib/env.js';
import { roomService } from './services/roomService.js';
import { gameService } from './services/gameService.js';
import type { CardColor, GameState, PlayerState } from './engine/types.js';

const LOBBY_ROOM = 'lobby';

const sanitizePlayer = (player: PlayerState) => ({
  id: player.id,
  name: player.name,
  seat: player.seat,
  connected: player.connected,
  isReady: player.isReady,
  unoRequired: player.unoRequired,
  cardCount: player.hand.length
});

const sanitizeCard = (card: GameState['topCard']) => {
  if (!card) {
    return null;
  }

  if (card.kind === 'NUMBER') {
    return { id: card.id, kind: card.kind, color: card.color, value: card.value };
  }

  if (card.kind === 'ACTION') {
    return { id: card.id, kind: card.kind, color: card.color, action: card.action };
  }

  return { id: card.id, kind: card.kind, wild: card.wild };
};

const buildPublicState = (state: GameState) => ({
  id: state.id,
  roomId: state.roomId,
  phase: state.phase,
  direction: state.direction,
  currentTurn: state.currentTurn,
  currentColor: state.currentColor,
  topCard: sanitizeCard(state.topCard),
  discardCount: state.discardPile.length,
  drawCount: state.drawPile.length,
  pendingChallenge: state.pendingChallenge
    ? {
        playedBy: state.pendingChallenge.playedBy,
        targetId: state.pendingChallenge.targetId,
        cardId: state.pendingChallenge.cardId,
        previousColor: state.pendingChallenge.previousColor
      }
    : null,
  winnerId: state.winnerId,
  turnStartedAt: state.turnStartedAt,
  updatedAt: state.updatedAt,
  players: state.players.map((player) => sanitizePlayer(player))
});

const playerSockets = new Map<string, Set<string>>();

const registerSocketForPlayer = (playerId: string, socketId: string) => {
  const sockets = playerSockets.get(playerId) ?? new Set<string>();
  sockets.add(socketId);
  playerSockets.set(playerId, sockets);
};

const unregisterSocketForPlayer = (playerId: string, socketId: string) => {
  const sockets = playerSockets.get(playerId);
  if (!sockets) {
    return;
  }

  sockets.delete(socketId);
  if (sockets.size === 0) {
    playerSockets.delete(playerId);
  }
};

const emitGameState = (io: Server, state: GameState) => {
  const publicState = buildPublicState(state);
  io.to(state.roomId).emit('game:state:public', publicState);

  state.players.forEach((player) => {
    const sockets = playerSockets.get(player.id);
    if (!sockets) {
      return;
    }

    const payload = {
      state: publicState,
      hand: player.hand
    };

    sockets.forEach((socketId) => {
      io.to(socketId).emit('game:state', payload);
    });
  });
};

const sanitizeRoom = (room: ReturnType<typeof roomService.getRoom>) => {
  if (!room) {
    return null;
  }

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
        connected: player.connected,
        isReady: player.isReady
      }))
  };
};

export const createSocketServer = (server: HttpServer) => {
  const io = new Server(server, {
    cors: {
      origin: env.CLIENT_ORIGIN ?? true,
      credentials: true
    }
  });

  roomService.onRoomChange((room) => {
    const sanitized = sanitizeRoom(room);
    io.to(LOBBY_ROOM).emit('lobby:rooms', { rooms: roomService.listRooms() });
    if (sanitized) {
      io.to(room.id).emit('room:state', sanitized);
    }
  });

  gameService.on('game:state', (state) => {
    roomService.updateGame(state.roomId, (current) => {
      current.game = state;
      return current;
    });
    emitGameState(io, state);
  });

  gameService.on('game:draw', ({ roomId, playerId, cardCount }) => {
    io.to(roomId).emit('game:draw', { playerId, cardCount });
  });

  gameService.on('game:uno', ({ roomId, playerId }) => {
    io.to(roomId).emit('game:uno', { playerId });
  });

  gameService.on('game:counter-uno', ({ roomId, playerId, targetId }) => {
    io.to(roomId).emit('game:counter-uno', { playerId, targetId });
  });

  gameService.on('game:challenge', (payload) => {
    io.to(payload.roomId).emit('game:challenge', payload);
  });

  gameService.on('game:ended', (state) => {
    emitGameState(io, state);
    io.to(state.roomId).emit('game:ended', { roomId: state.roomId, winnerId: state.winnerId });
  });

  io.on('connection', (socket) => {
    socket.on('lobby:subscribe', () => {
      socket.join(LOBBY_ROOM);
      socket.emit('lobby:rooms', { rooms: roomService.listRooms() });
    });

    socket.on('room:subscribe', ({ roomId }: { roomId: string }) => {
      socket.join(roomId);
      const room = roomService.getRoom(roomId);
      if (room) {
        socket.emit('room:state', sanitizeRoom(room));
        if (room.game) {
          emitGameState(io, room.game);
        }
      }
    });

    socket.on('room:leave', ({ roomId, playerId }: { roomId: string; playerId: string }) => {
      socket.leave(roomId);
      if (socket.data.roomId === roomId) {
        delete socket.data.roomId;
      }
      if (socket.data.playerId === playerId) {
        unregisterSocketForPlayer(playerId, socket.id);
        delete socket.data.playerId;
      }
    });

    socket.on('player:register', ({ roomId, playerId }: { roomId: string; playerId: string }) => {
      socket.data.roomId = roomId;
      socket.data.playerId = playerId;
      registerSocketForPlayer(playerId, socket.id);
      socket.join(roomId);
      roomService.markConnected(roomId, playerId, socket.id);
      gameService.updateConnection(roomId, playerId, true);

      const state = gameService.getState(roomId);
      if (state) {
        emitGameState(io, state);
      }
    });

    socket.on(
      'game:play',
      ({ roomId, playerId, cardId, color }: { roomId: string; playerId: string; cardId: string; color?: string }) => {
        try {
          gameService.play(roomId, playerId, cardId, color as CardColor | undefined);
        } catch (error) {
          socket.emit('game:error', {
            message: error instanceof Error ? error.message : 'Unable to play card'
          });
        }
      }
    );

    socket.on('game:draw', ({ roomId, playerId }: { roomId: string; playerId: string }) => {
      try {
        gameService.draw(roomId, playerId);
      } catch (error) {
        socket.emit('game:error', {
          message: error instanceof Error ? error.message : 'Unable to draw'
        });
      }
    });

    socket.on('game:pass', ({ roomId, playerId }: { roomId: string; playerId: string }) => {
      try {
        gameService.pass(roomId, playerId);
      } catch (error) {
        socket.emit('game:error', {
          message: error instanceof Error ? error.message : 'Unable to pass'
        });
      }
    });

    socket.on('game:callUno', ({ roomId, playerId }: { roomId: string; playerId: string }) => {
      try {
        gameService.callUno(roomId, playerId);
      } catch (error) {
        socket.emit('game:error', {
          message: error instanceof Error ? error.message : 'Unable to call UNO'
        });
      }
    });

    socket.on(
      'game:counterUno',
      ({ roomId, playerId, targetId }: { roomId: string; playerId: string; targetId: string }) => {
        try {
          gameService.counterUno(roomId, playerId, targetId);
        } catch (error) {
          socket.emit('game:error', {
            message: error instanceof Error ? error.message : 'Unable to counter UNO'
          });
        }
      }
    );

    socket.on('game:challenge', ({ roomId, playerId }: { roomId: string; playerId: string }) => {
      try {
        gameService.resolveChallenge(roomId, playerId);
      } catch (error) {
        socket.emit('game:error', {
          message: error instanceof Error ? error.message : 'Unable to challenge'
        });
      }
    });

    socket.on('game:acceptDrawFour', ({ roomId }: { roomId: string }) => {
      try {
        gameService.acceptDrawFour(roomId);
      } catch (error) {
        socket.emit('game:error', {
          message: error instanceof Error ? error.message : 'Unable to accept draw four'
        });
      }
    });

    socket.on('disconnect', () => {
      const { playerId, roomId } = socket.data as { playerId?: string; roomId?: string };
      if (playerId && roomId) {
        unregisterSocketForPlayer(playerId, socket.id);
        roomService.markDisconnected(roomId, playerId);
        gameService.updateConnection(roomId, playerId, false);
      }
    });
  });

  return io;
};

export type SocketServer = ReturnType<typeof createSocketServer>;
