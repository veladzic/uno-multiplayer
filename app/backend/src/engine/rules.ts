import type { Card, CardColor, PlayerState, WildCard } from './types.js';

const isWildCard = (card: Card): card is WildCard => card.kind === 'WILD';

const matchesColor = (card: Card, currentColor: CardColor | null): boolean => {
  if (currentColor === null) {
    return false;
  }

  return card.kind !== 'WILD' && card.color === currentColor;
};

const matchesSymbol = (card: Card, topCard: Card | null): boolean => {
  if (!topCard) {
    return false;
  }

  if (card.kind === 'WILD') {
    return false;
  }

  if (topCard.kind === 'WILD') {
    return false;
  }

  if (card.kind === 'NUMBER' && topCard.kind === 'NUMBER') {
    return card.value === topCard.value;
  }

  if (card.kind === 'ACTION' && topCard.kind === 'ACTION') {
    return card.action === topCard.action;
  }

  if (card.kind === 'NUMBER' && topCard.kind === 'ACTION') {
    return false;
  }

  if (card.kind === 'ACTION' && topCard.kind === 'NUMBER') {
    return false;
  }

  return false;
};

export const canPlayCard = (card: Card, currentColor: CardColor | null, topCard: Card | null): boolean => {
  if (isWildCard(card)) {
    return true;
  }

  return matchesColor(card, currentColor) || matchesSymbol(card, topCard);
};

const hasMatchingColorCard = (hand: Card[], color: CardColor | null): boolean => {
  if (color === null) {
    return false;
  }

  return hand.some((card) => card.kind !== 'WILD' && card.color === color);
};

const hasMatchingSymbolCard = (hand: Card[], topCard: Card | null): boolean => {
  if (!topCard || topCard.kind === 'WILD') {
    return false;
  }

  return hand.some((card) => {
    if (card.kind === 'WILD') {
      return false;
    }

    if (card.kind === 'NUMBER' && topCard.kind === 'NUMBER') {
      return card.value === topCard.value;
    }

    if (card.kind === 'ACTION' && topCard.kind === 'ACTION') {
      return card.action === topCard.action;
    }

    return false;
  });
};

export const isWildDrawFourLegal = (
  player: PlayerState,
  currentColor: CardColor | null,
  topCard: Card | null
): boolean => {
  const hasColorMatch = hasMatchingColorCard(player.hand, currentColor);
  const hasSymbolMatch = hasMatchingSymbolCard(player.hand, topCard);

  return !hasColorMatch && !hasSymbolMatch;
};

export const __testables = {
  matchesColor,
  matchesSymbol,
  hasMatchingColorCard,
  hasMatchingSymbolCard,
  isWildCard
};
