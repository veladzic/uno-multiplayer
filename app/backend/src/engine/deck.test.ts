import { describe, expect, it } from 'vitest';
import { buildDeck, constants, createShuffledDeck, shuffle, countBy } from './deck.js';

const totalCards = 108;

describe('deck builder', () => {
  it('creates a full UNO deck of 108 cards', () => {
    const deck = buildDeck();
    expect(deck).toHaveLength(totalCards);
  });

  it('contains the expected distribution of number cards', () => {
    const deck = buildDeck();

    for (const color of constants.COLORS) {
      const zeros = countBy(deck, (card) => card.kind === 'NUMBER' && card.color === color && card.value === 0);
      expect(zeros).toBe(1);

      for (let value = 1; value <= 9; value += 1) {
        const count = countBy(
          deck,
          (card) => card.kind === 'NUMBER' && card.color === color && card.value === value
        );
        expect(count).toBe(2);
      }
    }
  });

  it('contains the expected distribution of action cards', () => {
    const deck = buildDeck();

    for (const color of constants.COLORS) {
      for (const action of constants.ACTIONS) {
        const count = countBy(
          deck,
          (card) => card.kind === 'ACTION' && card.color === color && card.action === action
        );
        expect(count).toBe(2);
      }
    }
  });

  it('contains four of each wild card', () => {
    const deck = buildDeck();

    for (const wild of constants.WILDS) {
      const count = countBy(deck, (card) => card.kind === 'WILD' && card.wild === wild);
      expect(count).toBe(4);
    }
  });
});

describe('shuffle', () => {
  it('uses provided seed for deterministic order', () => {
    const { deck: firstDeck } = createShuffledDeck('test-seed');
    const { deck: secondDeck } = createShuffledDeck('test-seed');

    expect(firstDeck).toEqual(secondDeck);
  });

  it('produces different order with different seed', () => {
    const { deck: firstDeck } = createShuffledDeck('seed-one');
    const { deck: secondDeck } = createShuffledDeck('seed-two');

    expect(firstDeck).not.toEqual(secondDeck);
  });

  it('does not mutate original card array', () => {
    const original = buildDeck();
    const copy = [...original];

    shuffle(original, 'mutate-test');

    expect(original).toEqual(copy);
  });
});
