import { describe, expect, it } from 'vitest';
import { drawCard, passAfterDraw, playCard } from './actions.js';
import type { ActionType, Card, CardColor, GameState, PlayerState, WildType, NumberCard, ActionCard, WildCard } from './types.js';

const baseDate = new Date('2024-01-01T00:00:00Z');

const makeNumberCard = (color: CardColor, value: number, suffix: string): NumberCard => ({
  id: 'NUMBER-' + color + '-' + value + '-' + suffix,
  kind: 'NUMBER',
  color,
  value
});

const makeActionCard = (color: CardColor, action: ActionType, suffix: string): ActionCard => ({
  id: 'ACTION-' + color + '-' + action + '-' + suffix,
  kind: 'ACTION',
  color,
  action
});

const makeWildCard = (wild: WildType, suffix: string): WildCard => ({
  id: 'WILD-' + wild + '-' + suffix,
  kind: 'WILD',
  wild
});

const makePlayer = (id: string, seat: number, hand: Card[]): PlayerState => ({
  id,
  name: 'Player ' + seat,
  seat,
  hand,
  connected: true,
  isReady: true,
  unoRequired: false
});

const makeState = (overrides: Partial<GameState> = {}): GameState => {
  const startCard = makeNumberCard('RED', 5, 'start');
  const players = [
    makePlayer('p1', 0, [makeNumberCard('RED', 2, 'p1-a'), makeNumberCard('BLUE', 7, 'p1-b')]),
    makePlayer('p2', 1, [makeNumberCard('GREEN', 4, 'p2-a'), makeNumberCard('YELLOW', 6, 'p2-b')]),
    makePlayer('p3', 2, [makeNumberCard('BLUE', 3, 'p3-a'), makeNumberCard('GREEN', 9, 'p3-b')])
  ];

  const state: GameState = {
    id: 'game-1',
    roomId: 'room-1',
    phase: 'PLAY',
    direction: 'CLOCKWISE',
    players,
    currentTurn: 0,
    drawPile: [
      makeNumberCard('GREEN', 1, 'draw-1'),
      makeNumberCard('YELLOW', 8, 'draw-2'),
      makeNumberCard('BLUE', 9, 'draw-3'),
      makeNumberCard('RED', 4, 'draw-4'),
      makeNumberCard('GREEN', 2, 'draw-5')
    ],
    discardPile: [startCard],
    topCard: startCard,
    currentColor: startCard.color,
    pendingDraw: 0,
    pendingColorChoice: null,
    pendingChallenge: null,
    winnerId: null,
    createdAt: baseDate,
    updatedAt: baseDate,
    turnStartedAt: baseDate,
    seed: 'seed'
  };

  return { ...state, ...overrides };
};

describe('playCard', () => {
  it('advances turn after a simple number card play', () => {
    const initialState = makeState();
    const expectedCardId = initialState.players[0].hand[0].id;
    const result = playCard(initialState, 'p1', expectedCardId, {
      now: () => baseDate
    });

    expect(result.players[0].hand).toHaveLength(1);
    expect(result.currentTurn).toBe(1);
    expect(result.direction).toBe('CLOCKWISE');
    expect(result.topCard?.id).toBe(expectedCardId);
  });

  it('skips the next player when a Skip card is played', () => {
    const skipCard = makeActionCard('RED', 'SKIP', 'p1');
    const initialState = makeState({
      players: [
        makePlayer('p1', 0, [skipCard]),
        makePlayer('p2', 1, [makeNumberCard('GREEN', 4, 'p2')]),
        makePlayer('p3', 2, [makeNumberCard('BLUE', 3, 'p3')])
      ]
    });

    const result = playCard(initialState, 'p1', skipCard.id, { now: () => baseDate });

    expect(result.currentTurn).toBe(2); // player 2 skipped
    expect(result.topCard?.id).toBe(skipCard.id);
  });

  it('reverses direction and hands turn to previous player', () => {
    const reverseCard = makeActionCard('RED', 'REVERSE', 'p1');
    const initialState = makeState({
      players: [
        makePlayer('p1', 0, [reverseCard]),
        makePlayer('p2', 1, [makeNumberCard('GREEN', 4, 'p2')]),
        makePlayer('p3', 2, [makeNumberCard('BLUE', 3, 'p3')])
      ]
    });

    const result = playCard(initialState, 'p1', reverseCard.id, { now: () => baseDate });

    expect(result.direction).toBe('COUNTER_CLOCKWISE');
    expect(result.currentTurn).toBe(2);
  });

  it('treats reverse as skip in a two-player game', () => {
    const reverseCard = makeActionCard('RED', 'REVERSE', 'p1');
    const startCard = makeNumberCard('BLUE', 2, 'start');
    const state: GameState = {
      id: 'game-2',
      roomId: 'room-2',
      phase: 'PLAY',
      direction: 'CLOCKWISE',
      players: [
        makePlayer('p1', 0, [reverseCard]),
        makePlayer('p2', 1, [makeNumberCard('GREEN', 4, 'p2')])
      ],
      currentTurn: 0,
      drawPile: [makeNumberCard('YELLOW', 7, 'draw')],
      discardPile: [startCard],
      topCard: startCard,
      currentColor: startCard.color,
      pendingDraw: 0,
      pendingColorChoice: null,
      pendingChallenge: null,
      winnerId: null,
      createdAt: baseDate,
      updatedAt: baseDate,
      turnStartedAt: baseDate,
      seed: 'seed'
    };

    const result = playCard(state, 'p1', reverseCard.id, { now: () => baseDate });

    expect(result.direction).toBe('COUNTER_CLOCKWISE');
    expect(result.currentTurn).toBe(0);
  });

  it('forces next player to draw two cards and skips their turn', () => {
    const drawTwo = makeActionCard('RED', 'DRAW_TWO', 'p1');
    const initialState = makeState({
      players: [
        makePlayer('p1', 0, [drawTwo]),
        makePlayer('p2', 1, [makeNumberCard('GREEN', 4, 'p2')]),
        makePlayer('p3', 2, [makeNumberCard('BLUE', 3, 'p3')])
      ],
      drawPile: [
        makeNumberCard('GREEN', 1, 'draw-a'),
        makeNumberCard('YELLOW', 2, 'draw-b'),
        makeNumberCard('BLUE', 4, 'draw-c')
      ]
    });

    const result = playCard(initialState, 'p1', drawTwo.id, { now: () => baseDate });

    expect(result.players[1].hand).toHaveLength(3);
    expect(result.currentTurn).toBe(2);
  });

  it('requires a color choice when playing a wild card', () => {
    const wild = makeWildCard('WILD', 'p1');
    const initialState = makeState({
      players: [
        makePlayer('p1', 0, [wild]),
        makePlayer('p2', 1, [makeNumberCard('GREEN', 4, 'p2')]),
        makePlayer('p3', 2, [makeNumberCard('BLUE', 3, 'p3')])
      ]
    });

    expect(() => playCard(initialState, 'p1', wild.id)).toThrow('A valid color choice is required for wild cards');

    const chosen = playCard(initialState, 'p1', wild.id, { chosenColor: 'GREEN', now: () => baseDate });
    expect(chosen.currentColor).toBe('GREEN');
  });

  it('allows playing Wild Draw Four even with matching color but leaves challenge pending', () => {
    const wildDrawFour = makeWildCard('WILD_DRAW_FOUR', 'p1');
    const initialState = makeState({
      players: [
        makePlayer('p1', 0, [wildDrawFour, makeNumberCard('RED', 9, 'p1-b')]),
        makePlayer('p2', 1, [makeNumberCard('GREEN', 4, 'p2')])
      ]
    });

    const result = playCard(initialState, 'p1', wildDrawFour.id, {
      chosenColor: 'BLUE',
      now: () => baseDate
    });

    expect(result.phase).toBe('CHALLENGE');
    expect(result.pendingChallenge?.playedBy).toBe('p1');
    expect(result.players[0].hand).toHaveLength(1);
    const remainingCard = result.players[0].hand[0];
    if (remainingCard.kind !== 'NUMBER') {
      throw new Error('Expected remaining card to be a number card');
    }
    expect(remainingCard.color).toBe('RED');
  });

  it('prevents playing cards while a Wild Draw Four challenge is pending', () => {
    const wildDrawFour = makeWildCard('WILD_DRAW_FOUR', 'p1');
    const stackingWild = makeWildCard('WILD_DRAW_FOUR', 'p2');
    const drawTwo = makeActionCard('BLUE', 'DRAW_TWO', 'p2');
    const initialState = makeState({
      players: [
        makePlayer('p1', 0, [wildDrawFour]),
        makePlayer('p2', 1, [stackingWild, drawTwo])
      ]
    });

    const afterWild = playCard(initialState, 'p1', wildDrawFour.id, {
      chosenColor: 'BLUE',
      now: () => baseDate
    });

    expect(() =>
      playCard(afterWild, 'p2', stackingWild.id, { chosenColor: 'RED', now: () => baseDate })
    ).toThrow('Cannot play a card while a Wild Draw Four challenge is pending');

    expect(() => playCard(afterWild, 'p2', drawTwo.id, { now: () => baseDate })).toThrow(
      'Cannot play a card while a Wild Draw Four challenge is pending'
    );
  });

  it('opens a challenge window for a legal Wild Draw Four', () => {
    const wildDrawFour = makeWildCard('WILD_DRAW_FOUR', 'p1');
    const initialState = makeState({
      players: [
        makePlayer('p1', 0, [wildDrawFour]),
        makePlayer('p2', 1, [makeNumberCard('GREEN', 4, 'p2')]),
        makePlayer('p3', 2, [makeNumberCard('BLUE', 3, 'p3')])
      ]
    });

    const result = playCard(initialState, 'p1', wildDrawFour.id, { chosenColor: 'BLUE', now: () => baseDate });

    expect(result.phase).toBe('CHALLENGE');
    expect(result.pendingChallenge?.targetId).toBe('p2');
    expect(result.pendingChallenge?.playedBy).toBe('p1');
  });

  it('penalises player who fails to call UNO before going out', () => {
    const winningCard = makeNumberCard('RED', 2, 'win');
    const players = [
      { ...makePlayer('p1', 0, [winningCard]), unoRequired: true },
      makePlayer('p2', 1, [makeNumberCard('GREEN', 4, 'p2')]),
      makePlayer('p3', 2, [makeNumberCard('BLUE', 3, 'p3')])
    ];
    const drawPile = [
      makeNumberCard('GREEN', 1, 'penalty-1'),
      makeNumberCard('YELLOW', 8, 'penalty-2'),
      makeNumberCard('BLUE', 9, 'penalty-3')
    ];
    const initialState = makeState({ players, drawPile });

    const result = playCard(initialState, 'p1', winningCard.id, { now: () => baseDate });

    expect(result.phase).toBe('PLAY');
    expect(result.winnerId).toBeNull();
    expect(result.players[0].hand).toHaveLength(2);
    expect(result.players[0].unoRequired).toBe(false);
    expect(result.drawPile).toHaveLength(drawPile.length - 2);
    expect(result.currentTurn).toBe(1);
  });

  it('marks winner and ends round when player empties hand', () => {
    const winningCard = makeNumberCard('RED', 2, 'win');
    const initialState = makeState({
      players: [
        makePlayer('p1', 0, [winningCard]),
        makePlayer('p2', 1, [makeNumberCard('GREEN', 4, 'p2')]),
        makePlayer('p3', 2, [makeNumberCard('BLUE', 3, 'p3')])
      ]
    });

    const result = playCard(initialState, 'p1', winningCard.id, { now: () => baseDate });

    expect(result.phase).toBe('ROUND_END');
    expect(result.winnerId).toBe('p1');
  });
});

describe('drawCard', () => {
  it('draws a card and allows immediate play if playable', () => {
    const initialState = makeState({
      drawPile: [makeNumberCard('RED', 8, 'draw-1'), makeNumberCard('GREEN', 1, 'draw-2')]
    });

    const result = drawCard(initialState, 'p1', { now: () => baseDate });

    expect(result.drawn.id).toBe('NUMBER-RED-8-draw-1');
    expect(result.canPlay).toBe(true);
    expect(result.state.phase).toBe('DRAW_RESOLVE');
    expect(result.state.players[0].hand).toHaveLength(3);
    expect(result.state.currentTurn).toBe(0);
  });

  it('advances turn when drawn card is not playable', () => {
    const initialState = makeState({
      drawPile: [makeNumberCard('GREEN', 1, 'draw-1'), makeNumberCard('GREEN', 2, 'draw-2')]
    });

    const result = drawCard(initialState, 'p1', { now: () => baseDate });

    expect(result.canPlay).toBe(false);
    expect(result.state.currentTurn).toBe(1);
    expect(result.state.phase).toBe('PLAY');
  });
});

describe('passAfterDraw', () => {
  it('advances to next player after passing', () => {
    const drawOutcome = drawCard(
      makeState({
        drawPile: [makeNumberCard('RED', 8, 'draw-1'), makeNumberCard('GREEN', 1, 'draw-2')]
      }),
      'p1',
      { now: () => baseDate }
    );
    const initialState = drawOutcome.state;

    const nextState = passAfterDraw(initialState, 'p1', { now: () => baseDate });

    expect(nextState.phase).toBe('PLAY');
    expect(nextState.currentTurn).toBe(1);
  });
});
