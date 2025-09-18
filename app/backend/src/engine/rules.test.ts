import { describe, expect, it } from 'vitest';
import { canPlayCard, isWildDrawFourLegal } from './rules.js';
import type { ActionType, CardColor, PlayerState, WildType } from './types.js';

const makeNumberCard = (color: CardColor, value: number) => ({
  id: 'NUMBER-' + color + '-' + value,
  kind: 'NUMBER' as const,
  color,
  value
});

const makeActionCard = (color: CardColor, action: ActionType) => ({
  id: 'ACTION-' + color + '-' + action,
  kind: 'ACTION' as const,
  color,
  action
});

const makeWildCard = (wild: WildType) => ({
  id: 'WILD-' + wild,
  kind: 'WILD' as const,
  wild
});

describe('canPlayCard', () => {
  it('allows playing wild cards regardless of color', () => {
    const wild = makeWildCard('WILD');
    expect(canPlayCard(wild, 'RED', makeNumberCard('RED', 5))).toBe(true);
    expect(canPlayCard(wild, null, null)).toBe(true);
  });

  it('allows playing by color match', () => {
    const card = makeNumberCard('GREEN', 4);
    const top = makeActionCard('BLUE', 'SKIP');

    expect(canPlayCard(card, 'GREEN', top)).toBe(true);
  });

  it('allows playing by matching symbol/value', () => {
    const card = makeActionCard('RED', 'SKIP');
    const top = makeActionCard('GREEN', 'SKIP');

    expect(canPlayCard(card, 'BLUE', top)).toBe(true);
  });

  it('rejects card with no matching color or symbol', () => {
    const card = makeNumberCard('RED', 3);
    const top = makeActionCard('GREEN', 'REVERSE');

    expect(canPlayCard(card, 'BLUE', top)).toBe(false);
  });
});

describe('isWildDrawFourLegal', () => {
  const basePlayer: PlayerState = {
    id: 'p-1',
    name: 'Player',
    seat: 0,
    connected: true,
    isReady: true,
    unoRequired: false,
    hand: []
  };

  it('is illegal if player has card matching current color', () => {
    const player = {
      ...basePlayer,
      hand: [makeNumberCard('YELLOW', 5)]
    };

    expect(isWildDrawFourLegal(player, 'YELLOW', makeNumberCard('BLUE', 7))).toBe(false);
  });

  it('is illegal if player has card matching top symbol', () => {
    const player = {
      ...basePlayer,
      hand: [makeActionCard('RED', 'SKIP')]
    };

    expect(isWildDrawFourLegal(player, 'BLUE', makeActionCard('GREEN', 'SKIP'))).toBe(false);
  });

  it('is legal when no matching color or symbol is available', () => {
    const player = {
      ...basePlayer,
      hand: [makeNumberCard('GREEN', 3)]
    };

    expect(isWildDrawFourLegal(player, 'RED', makeNumberCard('BLUE', 7))).toBe(true);
  });
});
