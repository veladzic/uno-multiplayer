import EventEmitter from 'events';
import { createInitialGameState, __testables as stateHelpers } from '../engine/state.js';
import { playCard, drawCard, passAfterDraw, applyForcedDraw } from '../engine/actions.js';
import type { CardColor, GameState, StartGamePayload } from '../engine/types.js';
import { roomService } from './roomService.js';
import { scoreboardService } from './scoreboardService.js';

const { advanceIndex } = stateHelpers;

type GameEvents =
  | 'game:state'
  | 'game:ended'
  | 'game:draw'
  | 'game:uno'
  | 'game:counter-uno'
  | 'game:challenge'
  | 'game:error';

type GameEventPayloads = {
  'game:state': GameState;
  'game:ended': GameState;
  'game:draw': { roomId: string; playerId: string; cardCount: number };
  'game:uno': { roomId: string; playerId: string };
  'game:counter-uno': { roomId: string; playerId: string; targetId: string };
  'game:challenge': { roomId: string; by: string; target: string; success: boolean; penalty: number };
  'game:error': { message: string; playerId?: string };
};

type Listener<K extends GameEvents> = (payload: GameEventPayloads[K]) => void;

const UNO_GRACE_MS = 25_000;
const TURN_TIMEOUT_MS = 25_000;
const PLAYER_DISCONNECT_GRACE_MS = 15_000;

export class GameService {
  private emitter = new EventEmitter();

  private games = new Map<string, GameState>();

  private unoWatchers = new Map<string, NodeJS.Timeout>();

  private turnTimers = new Map<string, NodeJS.Timeout>();

  private disconnectTimers = new Map<string, Map<string, NodeJS.Timeout>>();

  startGame(roomId: string, payload: StartGamePayload): GameState {
    const state = createInitialGameState(payload);
    this.clearDisconnectTimersForRoom(roomId);
    this.games.set(roomId, state);
    this.emitter.emit('game:state', state);
    this.watchUno(roomId, state);
    this.scheduleTurnTimer(roomId);
    return state;
  }

  endGame(roomId: string): void {
    const state = this.games.get(roomId);
    if (state) {
      this.emitter.emit('game:ended', state);
    }
    this.games.delete(roomId);
    this.clearUnoTimer(roomId);
    this.clearTurnTimer(roomId);
    this.clearDisconnectTimersForRoom(roomId);
  }

  getState(roomId: string): GameState | undefined {
    return this.games.get(roomId);
  }

  on<K extends GameEvents>(event: K, listener: Listener<K>): () => void {
    this.emitter.on(event, listener);
    return () => this.emitter.off(event, listener);
  }

  play(roomId: string, playerId: string, cardId: string, color?: CardColor): GameState {
    const state = this.requireGame(roomId);

    const next = playCard(state, playerId, cardId, { chosenColor: color, now: () => new Date() });
    this.games.set(roomId, next);
    this.emitter.emit('game:state', next);

    if (next.phase === 'ROUND_END') {
      this.recordWinner(next);
      this.scheduleRoomClosure(roomId, next);
    } else {
      this.watchUno(roomId, next);
      this.scheduleTurnTimer(roomId);
    }

    return next;
  }

  draw(roomId: string, playerId: string): { state: GameState; canPlay: boolean } {
    const state = this.requireGame(roomId);

    const { state: nextState, canPlay } = drawCard(state, playerId, { now: () => new Date() });
    this.games.set(roomId, nextState);
    this.emitter.emit('game:state', nextState);

    if (!canPlay) {
      this.emitter.emit('game:draw', { roomId, playerId, cardCount: 1 });
      this.watchUno(roomId, nextState);
      this.scheduleTurnTimer(roomId);
    } else {
      this.scheduleTurnTimer(roomId);
    }

    return { state: nextState, canPlay };
  }

  pass(roomId: string, playerId: string): GameState {
    const state = this.requireGame(roomId);

    const next = passAfterDraw(state, playerId, { now: () => new Date() });
    this.games.set(roomId, next);
    this.emitter.emit('game:state', next);
    this.watchUno(roomId, next);
    this.scheduleTurnTimer(roomId);
    return next;
  }

  callUno(roomId: string, playerId: string): GameState {
    const state = this.requireGame(roomId);

    const players = state.players.map((player) =>
      player.id === playerId ? { ...player, unoRequired: false } : player
    );

    const next: GameState = {
      ...state,
      players,
      updatedAt: new Date()
    };

    this.games.set(roomId, next);
    this.emitter.emit('game:state', next);
    this.emitter.emit('game:uno', { roomId, playerId });
    this.clearUnoTimer(roomId);
    this.scheduleTurnTimer(roomId);
    return next;
  }

  counterUno(roomId: string, callerId: string, targetId: string): GameState {
    const state = this.requireGame(roomId);

    const target = state.players.find((player) => player.id === targetId);
    if (!target) {
      throw new Error('Target not in game');
    }

    if (!target.unoRequired) {
      throw new Error('Target does not require UNO penalty');
    }

    const penalised = applyForcedDraw(state, targetId, 2, { now: () => new Date() });

    const next: GameState = {
      ...penalised,
      players: penalised.players.map((player) =>
        player.id === targetId ? { ...player, unoRequired: false } : player
      )
    };

    this.games.set(roomId, next);
    this.emitter.emit('game:state', next);
    this.emitter.emit('game:counter-uno', { roomId, playerId: callerId, targetId });
    this.clearUnoTimer(roomId);
    this.scheduleTurnTimer(roomId);
    return next;
  }

  resolveChallenge(
    roomId: string,
    challengerId: string
  ): { state: GameState; success: boolean; penalty: number } {
    const state = this.requireGame(roomId);

    if (!state.pendingChallenge) {
      throw new Error('No challenge available');
    }

    const { playedBy, targetId, previousColor } = state.pendingChallenge;
    const playedPlayer = state.players.find((player) => player.id === playedBy);
    const challenger = state.players.find((player) => player.id === challengerId);
    const targetIndex = state.players.findIndex((player) => player.id === targetId);

    if (!playedPlayer || !challenger || targetIndex === -1) {
      throw new Error('Participants not found');
    }

    const colorToCheck = previousColor;
    const legal = playedPlayer.hand.every((card) => card.kind === 'WILD' || card.color !== colorToCheck);

    let updated = state;
    let penalty = 0;

    if (!legal) {
      updated = applyForcedDraw(state, playedBy, 4, { now: () => new Date() });
      penalty = 4;
    } else {
      updated = applyForcedDraw(state, challengerId, 6, { now: () => new Date() });
      penalty = 6;
    }

    const success = !legal;
    const nextTurn = success
      ? targetIndex
      : advanceIndex(targetIndex, state.direction, state.players.length);

    const next: GameState = {
      ...updated,
      phase: 'PLAY',
      pendingChallenge: null,
      currentTurn: nextTurn,
      updatedAt: new Date()
    };

    this.games.set(roomId, next);

    this.emitter.emit('game:state', next);
    this.emitter.emit('game:challenge', {
      roomId,
      by: challengerId,
      target: playedBy,
      success,
      penalty
    });
    this.watchUno(roomId, next);
    this.scheduleTurnTimer(roomId);
    return { state: next, success, penalty };
  }

  acceptDrawFour(roomId: string): GameState {
    const state = this.requireGame(roomId);

    if (!state.pendingChallenge) {
      throw new Error('No Wild Draw Four pending');
    }

    const targetId = state.pendingChallenge.targetId;
    const targetIndex = state.players.findIndex((player) => player.id === targetId);
    if (targetIndex === -1) {
      throw new Error('Target not found');
    }

    const updated = applyForcedDraw(state, targetId, 4, { now: () => new Date() });
    const nextTurn = advanceIndex(targetIndex, state.direction, state.players.length);

    const next: GameState = {
      ...updated,
      phase: 'PLAY',
      pendingChallenge: null,
      currentTurn: nextTurn,
      updatedAt: new Date()
    };

    this.games.set(roomId, next);
    this.emitter.emit('game:state', next);
    this.watchUno(roomId, next);
    this.scheduleTurnTimer(roomId);
    return next;
  }

  updateConnection(roomId: string, playerId: string, connected: boolean): void {
    const state = this.games.get(roomId);
    if (!state) {
      if (connected) {
        this.clearDisconnectTimer(roomId, playerId);
      }
      return;
    }

    const playerIndex = state.players.findIndex((player) => player.id === playerId);
    if (playerIndex === -1) {
      if (connected) {
        this.clearDisconnectTimer(roomId, playerId);
      } else {
        this.scheduleDisconnectRemoval(roomId, playerId);
      }
      return;
    }

    const player = state.players[playerIndex];
    if (player.connected === connected) {
      if (connected) {
        this.clearDisconnectTimer(roomId, playerId);
      } else {
        this.scheduleDisconnectRemoval(roomId, playerId);
      }
      return;
    }

    const players = state.players.slice();
    players[playerIndex] = { ...player, connected };

    const next: GameState = {
      ...state,
      players,
      updatedAt: new Date()
    };

    this.games.set(roomId, next);
    this.emitter.emit('game:state', next);

    if (connected) {
      this.clearDisconnectTimer(roomId, playerId);
      this.watchUno(roomId, next);
      this.scheduleTurnTimer(roomId);
    } else {
      this.scheduleDisconnectRemoval(roomId, playerId);
    }
  }

  private finalizeDisconnect(roomId: string, playerId: string) {
    this.clearDisconnectTimer(roomId, playerId);
    this.removePlayerFromGame(roomId, playerId);
  }

  private scheduleDisconnectRemoval(roomId: string, playerId: string) {
    const timers = this.disconnectTimers.get(roomId) ?? new Map<string, NodeJS.Timeout>();
    if (!this.disconnectTimers.has(roomId)) {
      this.disconnectTimers.set(roomId, timers);
    }

    const existing = timers.get(playerId);
    if (existing) {
      clearTimeout(existing);
    }

    const timeout = setTimeout(() => this.finalizeDisconnect(roomId, playerId), PLAYER_DISCONNECT_GRACE_MS);
    timers.set(playerId, timeout);
  }

  private clearDisconnectTimer(roomId: string, playerId: string) {
    const timers = this.disconnectTimers.get(roomId);
    if (!timers) {
      return;
    }

    const timeout = timers.get(playerId);
    if (timeout) {
      clearTimeout(timeout);
      timers.delete(playerId);
    }

    if (timers.size === 0) {
      this.disconnectTimers.delete(roomId);
    }
  }

  private clearDisconnectTimersForRoom(roomId: string) {
    const timers = this.disconnectTimers.get(roomId);
    if (!timers) {
      return;
    }

    timers.forEach((timeout) => clearTimeout(timeout));
    this.disconnectTimers.delete(roomId);
  }

  private removePlayerFromGame(roomId: string, playerId: string): void {
    const state = this.games.get(roomId);
    if (!state) {
      return;
    }

    const playerIndex = state.players.findIndex((player) => player.id === playerId);
    if (playerIndex === -1) {
      return;
    }

    const removedPlayer = state.players[playerIndex];
    const remainingPlayers = state.players.slice();
    remainingPlayers.splice(playerIndex, 1);

    const drawPile = state.drawPile.concat(removedPlayer.hand);
    const now = new Date();

    let pendingChallenge = state.pendingChallenge;
    if (
      pendingChallenge &&
      (pendingChallenge.playedBy === playerId ||
        pendingChallenge.targetId === playerId ||
        pendingChallenge.challengedBy === playerId)
    ) {
      pendingChallenge = null;
    }

    let pendingColorChoice = state.pendingColorChoice;
    if (pendingColorChoice && pendingColorChoice.playerId === playerId) {
      pendingColorChoice = null;
    }

    let winnerId = state.winnerId === playerId ? null : state.winnerId;

    let currentTurn = state.currentTurn;
    if (remainingPlayers.length === 0) {
      currentTurn = 0;
    } else if (playerIndex < currentTurn) {
      currentTurn -= 1;
    } else if (playerIndex === currentTurn) {
      currentTurn = currentTurn % remainingPlayers.length;
    } else if (currentTurn >= remainingPlayers.length) {
      currentTurn = remainingPlayers.length - 1;
    }

    let phase: GameState['phase'] = state.phase === 'ROUND_END' ? state.phase : 'PLAY';
    let scheduleClosure = false;

    if (remainingPlayers.length <= 1) {
      phase = 'ROUND_END';
      currentTurn = 0;
      winnerId = remainingPlayers.length === 1 ? remainingPlayers[0].id : null;
      scheduleClosure = true;
    }

    const next: GameState = {
      ...state,
      players: remainingPlayers,
      drawPile,
      pendingChallenge,
      pendingColorChoice,
      pendingDraw: 0,
      winnerId,
      currentTurn,
      phase,
      updatedAt: now,
      turnStartedAt: now
    };

    this.games.set(roomId, next);
    this.emitter.emit('game:state', next);

    if (scheduleClosure) {
      this.recordWinner(next);
      this.clearTurnTimer(roomId);
      this.clearUnoTimer(roomId);
      this.scheduleRoomClosure(roomId, next);
    } else {
      this.watchUno(roomId, next);
      this.scheduleTurnTimer(roomId);
    }

    const room = roomService.getRoom(roomId);
    if (room && room.players.some((player) => player.id === playerId)) {
      try {
        roomService.leaveRoom({ roomId, playerId });
      } catch (error) {
        // player may have been removed already
      }
    }
  }

  private scheduleRoomClosure(roomId: string, state: GameState) {
    setTimeout(() => {
      this.emitter.emit('game:ended', state);
      try {
        roomService.updateGame(roomId, (current) => {
          current.status = 'LOBBY';
          current.game = undefined;
          current.players = current.players.map((player) => ({
            ...player,
            isReady: false
          }));
          return current;
        });
      } catch (error) {
        this.emitter.emit('game:error', {
          message: error instanceof Error ? error.message : 'Unable to reset room'
        });
      }
      this.games.delete(roomId);
      this.clearUnoTimer(roomId);
      this.clearTurnTimer(roomId);
      this.clearDisconnectTimersForRoom(roomId);
    }, 2000);
  }

  private recordWinner(state: GameState) {
    if (!state.winnerId) {
      return;
    }
    const winner = state.players.find((player) => player.id === state.winnerId);
    if (!winner) {
      return;
    }
    scoreboardService.recordWin(winner.name);
  }

  private watchUno(roomId: string, state: GameState) {
    this.clearUnoTimer(roomId);

    if (state.phase !== 'PLAY') {
      return;
    }

    const player = state.players[state.currentTurn];
    if (!player || !player.unoRequired) {
      return;
    }

    const timeout = setTimeout(() => {
      try {
        this.counterUno(roomId, 'server', player.id);
      } catch (error) {
        this.emitter.emit('game:error', {
          message: error instanceof Error ? error.message : 'UNO penalty failed'
        });
      }
    }, UNO_GRACE_MS);

    this.unoWatchers.set(roomId, timeout);
  }

  private scheduleTurnTimer(roomId: string) {
    this.clearTurnTimer(roomId);
    const state = this.games.get(roomId);
    if (!state) {
      return;
    }
    if (state.phase !== 'PLAY' && state.phase !== 'DRAW_RESOLVE') {
      return;
    }
    const player = state.players[state.currentTurn];
    if (!player) {
      return;
    }
    const timeout = setTimeout(() => {
      try {
        const current = this.requireGame(roomId);
        const active = current.players[current.currentTurn];
        if (!active) {
          return;
        }
        if (current.phase === 'PLAY') {
          const result = this.draw(roomId, active.id);
          if (result.canPlay) {
            this.pass(roomId, active.id);
          }
        } else if (current.phase === 'DRAW_RESOLVE') {
          this.pass(roomId, active.id);
        }
      } catch (error) {
        this.emitter.emit('game:error', {
          message: error instanceof Error ? error.message : 'Turn timeout handling failed'
        });
      }
    }, TURN_TIMEOUT_MS);
    this.turnTimers.set(roomId, timeout);
  }

  private clearTurnTimer(roomId: string) {
    const timeout = this.turnTimers.get(roomId);
    if (timeout) {
      clearTimeout(timeout);
      this.turnTimers.delete(roomId);
    }
  }

  private clearUnoTimer(roomId: string) {
    const timeout = this.unoWatchers.get(roomId);
    if (timeout) {
      clearTimeout(timeout);
      this.unoWatchers.delete(roomId);
    }
  }

  private requireGame(roomId: string): GameState {
    const state = this.games.get(roomId);
    if (!state) {
      throw new Error('Game not found');
    }
    return state;
  }
}

export const gameService = new GameService();
