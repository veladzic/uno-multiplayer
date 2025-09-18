import { randomUUID } from 'crypto';
import { createShuffledDeck } from './deck.js';
import type { Card, GameState, PlayerState, StartGamePayload, TurnDirection } from './types.js';

const MIN_PLAYERS = 2;
const MAX_PLAYERS = 6;
const HAND_SIZE = 7;

const invertDirection = (direction: TurnDirection): TurnDirection =>
  direction === 'CLOCKWISE' ? 'COUNTER_CLOCKWISE' : 'CLOCKWISE';

const advanceIndex = (index: number, direction: TurnDirection, total: number): number => {
  if (total === 0) {
    return 0;
  }

  return direction === 'CLOCKWISE' ? (index + 1) % total : (index - 1 + total) % total;
};

const drawCards = (drawPile: Card[], amount: number): { cards: Card[]; pile: Card[] } => {
  if (amount < 0) {
    throw new Error('Cannot draw a negative number of cards');
  }

  if (amount > drawPile.length) {
    throw new Error('Not enough cards remaining in draw pile');
  }

  const cards = drawPile.slice(0, amount);
  const pile = drawPile.slice(amount);

  return { cards, pile };
};

export type CreateInitialStateOptions = {
  now?: () => Date;
  deckOverride?: Card[];
  seedOverride?: string;
  gameId?: string;
};

const validatePlayers = (players: PlayerState[]): void => {
  if (players.length < MIN_PLAYERS || players.length > MAX_PLAYERS) {
    throw new Error(
      'UNO requires between ' + MIN_PLAYERS + ' and ' + MAX_PLAYERS + ' players to start'
    );
  }

  const ids = new Set<string>();
  const seats = new Set<number>();

  for (const player of players) {
    if (ids.has(player.id)) {
      throw new Error('Duplicate player id detected: ' + player.id);
    }
    ids.add(player.id);

    if (seats.has(player.seat)) {
      throw new Error('Duplicate seat detected: ' + player.seat);
    }
    seats.add(player.seat);
  }
};

const preparePlayers = (payload: StartGamePayload): PlayerState[] =>
  payload.playerOrder.map((player) => ({
    id: player.id,
    name: player.name,
    seat: player.seat,
    hand: [],
    connected: true,
    isReady: true,
    unoRequired: false
  }));

const dealHands = (deck: Card[], playerCount: number): { hands: Card[][]; remaining: Card[] } => {
  const totalCardsNeeded = playerCount * HAND_SIZE;
  if (deck.length < totalCardsNeeded) {
    throw new Error('Deck does not contain enough cards for the opening deal');
  }

  const hands: Card[][] = Array.from({ length: playerCount }, () => []);
  let index = 0;

  for (let cardIndex = 0; cardIndex < HAND_SIZE; cardIndex += 1) {
    for (let playerIndex = 0; playerIndex < playerCount; playerIndex += 1) {
      hands[playerIndex].push(deck[index]);
      index += 1;
    }
  }

  return { hands, remaining: deck.slice(index) };
};

const pickStartingCard = (drawPile: Card[]): { topCard: Card; pile: Card[] } => {
  if (drawPile.length === 0) {
    throw new Error('Cannot start UNO game with an empty draw pile');
  }

  const pile = [...drawPile];
  const visitedWildIds = new Set<string>();

  while (pile.length > 0) {
    const topCard = pile.shift() as Card;

    if (topCard.kind === 'WILD') {
      if (visitedWildIds.has(topCard.id)) {
        throw new Error('Unable to locate a non-wild starting card');
      }
      visitedWildIds.add(topCard.id);
      pile.push(topCard);
      continue;
    }

    return { topCard, pile };
  }

  throw new Error('Unable to draw starting card');
};

const getCardColor = (card: Card) => {
  if (card.kind === 'WILD') {
    throw new Error('Wild card cannot define the current color without a player choice');
  }

  return card.color;
};

const applyOpeningAction = (
  players: PlayerState[],
  topCard: Card,
  drawPile: Card[],
  direction: TurnDirection
): { players: PlayerState[]; drawPile: Card[]; direction: TurnDirection; currentTurn: number } => {
  const playerCount = players.length;
  let currentTurn = 0;
  let nextDirection = direction;
  let pile = drawPile;

  if (topCard.kind !== 'ACTION') {
    return { players, drawPile: pile, direction: nextDirection, currentTurn };
  }

  switch (topCard.action) {
    case 'SKIP':
      currentTurn = advanceIndex(0, nextDirection, playerCount);
      break;
    case 'REVERSE':
      nextDirection = invertDirection(nextDirection);
      if (playerCount === 2) {
        currentTurn = 0;
      } else {
        currentTurn = advanceIndex(0, nextDirection, playerCount);
      }
      break;
    case 'DRAW_TWO': {
      const targetIndex = 0;
      const { cards, pile: remaining } = drawCards(pile, 2);
      pile = remaining;
      players[targetIndex] = {
        ...players[targetIndex],
        hand: players[targetIndex].hand.concat(cards)
      };
      currentTurn = advanceIndex(targetIndex, nextDirection, playerCount);
      break;
    }
    default:
      break;
  }

  return { players, drawPile: pile, direction: nextDirection, currentTurn };
};

export const createInitialGameState = (
  payload: StartGamePayload,
  options: CreateInitialStateOptions = {}
): GameState => {
  const players = preparePlayers(payload);
  validatePlayers(players);

  const now = options.now?.() ?? new Date();

  let seed = options.seedOverride ?? payload.seed;
  let deck: Card[];

  if (options.deckOverride) {
    deck = options.deckOverride.slice();
    if (!seed) {
      seed = randomUUID();
    }
  } else {
    const { deck: shuffledDeck, seed: producedSeed } = createShuffledDeck(seed);
    deck = shuffledDeck;
    seed = producedSeed;
  }

  if (!seed) {
    seed = randomUUID();
  }

  const { hands, remaining } = dealHands(deck, players.length);

  players.forEach((player, index) => {
    player.hand = hands[index];
  });

  const { topCard, pile: remainingPile } = pickStartingCard(remaining);

  const { players: updatedPlayers, drawPile, direction, currentTurn } = applyOpeningAction(
    players,
    topCard,
    remainingPile,
    'CLOCKWISE'
  );

  const color = getCardColor(topCard);

  const state: GameState = {
    id: options.gameId ?? randomUUID(),
    roomId: payload.roomId,
    phase: 'PLAY',
    direction,
    players: updatedPlayers,
    currentTurn,
    drawPile,
    discardPile: [topCard],
    topCard,
    currentColor: color,
    pendingDraw: 0,
    pendingColorChoice: null,
    pendingChallenge: null,
    winnerId: null,
    createdAt: now,
    updatedAt: now,
    turnStartedAt: now,
    seed
  };

  return state;
};

export const __testables = {
  advanceIndex,
  invertDirection,
  drawCards,
  pickStartingCard,
  dealHands,
  applyOpeningAction,
  getCardColor
};
