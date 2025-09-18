import { describe, expect, it } from 'vitest';
import { buildDeck } from './deck.js';
import { createInitialGameState } from './state.js';
import type { Card, StartGamePayload } from './types.js';

const makePlayers = (count: number): StartGamePayload['playerOrder'] =>
  Array.from({ length: count }, (_value, index) => ({
    id: 'player-' + index,
    name: 'Player ' + index,
    seat: index
  }));

const arrangeDeckForTopCard = (deck: Card[], cardMatcher: (card: Card) => boolean, playerCount: number) => {
  const working = deck.slice();
  const targetIndex = working.findIndex(cardMatcher);

  if (targetIndex === -1) {
    throw new Error('Unable to locate target card in deck for test setup');
  }

  const [targetCard] = working.splice(targetIndex, 1);
  const topCardIndex = playerCount * 7;
  working.splice(topCardIndex, 0, targetCard);

  return working;
};

describe('createInitialGameState', () => {
  it('deals seven cards to each player and sets top card', () => {
    const deck = buildDeck();
    const payload: StartGamePayload = {
      roomId: 'room-1',
      playerOrder: makePlayers(3)
    };

    const state = createInitialGameState(payload, {
      deckOverride: deck,
      now: () => new Date('2024-01-01T00:00:00Z'),
      gameId: 'game-1',
      seedOverride: 'seed-test'
    });

    expect(state.players).toHaveLength(3);
    state.players.forEach((player) => {
      expect(player.hand).toHaveLength(7);
    });

    expect(state.topCard).not.toBeNull();
    expect(state.discardPile).toHaveLength(1);
    expect(state.turnStartedAt).toEqual(new Date('2024-01-01T00:00:00.000Z'));
    expect(state.seed).toBe('seed-test');
  });

  it('applies skip effect from opening card', () => {
    const baseDeck = buildDeck();
    const deck = arrangeDeckForTopCard(
      baseDeck,
      (card) => card.kind === 'ACTION' && card.color === 'RED' && card.action === 'SKIP',
      4
    );

    const payload: StartGamePayload = {
      roomId: 'skip-room',
      playerOrder: makePlayers(4)
    };

    const state = createInitialGameState(payload, { deckOverride: deck, now: () => new Date() });

    expect(state.currentTurn).toBe(1); // player 0 skipped
    expect(state.direction).toBe('CLOCKWISE');
  });

  it('applies draw two effect from opening card', () => {
    const baseDeck = buildDeck();
    const deck = arrangeDeckForTopCard(
      baseDeck,
      (card) => card.kind === 'ACTION' && card.color === 'BLUE' && card.action === 'DRAW_TWO',
      3
    );

    const payload: StartGamePayload = {
      roomId: 'draw-two-room',
      playerOrder: makePlayers(3)
    };

    const state = createInitialGameState(payload, { deckOverride: deck, now: () => new Date() });

    expect(state.players[0].hand).toHaveLength(9);
    expect(state.currentTurn).toBe(1); // player 0 drew and lost their turn
  });

  it('reverses direction for opening reverse card with 4 players', () => {
    const baseDeck = buildDeck();
    const deck = arrangeDeckForTopCard(
      baseDeck,
      (card) => card.kind === 'ACTION' && card.color === 'GREEN' && card.action === 'REVERSE',
      4
    );

    const payload: StartGamePayload = {
      roomId: 'reverse-room',
      playerOrder: makePlayers(4)
    };

    const state = createInitialGameState(payload, { deckOverride: deck, now: () => new Date() });

    expect(state.direction).toBe('COUNTER_CLOCKWISE');
    expect(state.currentTurn).toBe(3); // last player goes first after reverse
  });

  it('treats reverse as skip in a two-player game', () => {
    const baseDeck = buildDeck();
    const deck = arrangeDeckForTopCard(
      baseDeck,
      (card) => card.kind === 'ACTION' && card.color === 'YELLOW' && card.action === 'REVERSE',
      2
    );

    const payload: StartGamePayload = {
      roomId: 'reverse-two-player',
      playerOrder: makePlayers(2)
    };

    const state = createInitialGameState(payload, { deckOverride: deck, now: () => new Date() });

    expect(state.direction).toBe('COUNTER_CLOCKWISE');
    expect(state.currentTurn).toBe(0); // reverse acts as skip so player 0 goes first
  });
});
