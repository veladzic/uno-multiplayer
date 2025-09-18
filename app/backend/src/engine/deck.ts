import seedrandom from 'seedrandom';
import { randomUUID } from 'crypto';
import type { ActionCard, ActionType, Card, CardColor, WildCard, WildType } from './types.js';

const COLORS: CardColor[] = ['RED', 'YELLOW', 'GREEN', 'BLUE'];
const ACTIONS: ActionType[] = ['SKIP', 'REVERSE', 'DRAW_TWO'];
const WILDS: WildType[] = ['WILD', 'WILD_DRAW_FOUR'];

const createNumberCards = (color: CardColor): Card[] => {
  const cards: Card[] = [];

  for (let value = 0; value <= 9; value += 1) {
    const copies = value === 0 ? 1 : 2;

    for (let copy = 0; copy < copies; copy += 1) {
      cards.push({
        id: [color, 'NUMBER', value, copy].join('-'),
        kind: 'NUMBER',
        color,
        value
      });
    }
  }

  return cards;
};

const createActionCards = (color: CardColor): ActionCard[] => {
  const cards: ActionCard[] = [];

  ACTIONS.forEach((action) => {
    cards.push({
      id: [color, 'ACTION', action, 0].join('-'),
      kind: 'ACTION',
      color,
      action
    });
    cards.push({
      id: [color, 'ACTION', action, 1].join('-'),
      kind: 'ACTION',
      color,
      action
    });
  });

  return cards;
};

const createWildCards = (): WildCard[] => {
  const cards: WildCard[] = [];

  WILDS.forEach((wild) => {
    for (let copy = 0; copy < 4; copy += 1) {
      cards.push({
        id: ['WILD', wild, copy].join('-'),
        kind: 'WILD',
        wild
      });
    }
  });

  return cards;
};

export const buildDeck = (): Card[] => {
  const cards: Card[] = [];

  COLORS.forEach((color) => {
    cards.push(...createNumberCards(color));
    cards.push(...createActionCards(color));
  });

  cards.push(...createWildCards());

  return cards;
};

export const shuffle = (cards: Card[], seed: string): Card[] => {
  const rng = seedrandom(seed);
  const deck = cards.slice();

  for (let i = deck.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const temp = deck[i];
    deck[i] = deck[j];
    deck[j] = temp;
  }

  return deck;
};

export const createShuffledDeck = (seed?: string): { seed: string; deck: Card[] } => {
  const baseDeck = buildDeck();
  const finalSeed = seed ?? randomUUID();
  const deck = shuffle(baseDeck, finalSeed);

  return { seed: finalSeed, deck };
};

export const countBy = (cards: Card[], predicate: (card: Card) => boolean): number => {
  let total = 0;

  for (const card of cards) {
    if (predicate(card)) {
      total += 1;
    }
  }

  return total;
};

export const constants = {
  COLORS,
  ACTIONS,
  WILDS
};
