import { randomUUID } from 'crypto';
import { constants, shuffle } from './deck.js';
import { canPlayCard } from './rules.js';
import type { Card, CardColor, GamePhase, GameState, PlayerState } from './types.js';
import { __testables as stateHelpers } from './state.js';

const { advanceIndex, invertDirection, drawCards } = stateHelpers;

const clonePlayers = (players: PlayerState[]): PlayerState[] =>
  players.map((player) => ({
    ...player,
    hand: player.hand.slice()
  }));

const assertColorChoice = (color: CardColor | undefined): CardColor => {
  if (!color || !constants.COLORS.includes(color)) {
    throw new Error('A valid color choice is required for wild cards');
  }

  return color;
};

const findPlayerIndex = (players: PlayerState[], playerId: string): number => {
  const index = players.findIndex((player) => player.id === playerId);
  if (index === -1) {
    throw new Error('Player not part of this game: ' + playerId);
  }
  return index;
};

const removeCardFromHand = (player: PlayerState, cardId: string): { card: Card; hand: Card[] } => {
  const index = player.hand.findIndex((card) => card.id === cardId);
  if (index === -1) {
    throw new Error('Card not found in hand: ' + cardId);
  }

  const card = player.hand[index];
  const hand = player.hand.slice();
  hand.splice(index, 1);
  return { card, hand };
};

const drawToPlayer = (
  drawPile: Card[],
  player: PlayerState,
  amount: number
): { pile: Card[]; player: PlayerState } => {
  const { cards, pile } = drawCards(drawPile, amount);
  return {
    pile,
    player: {
      ...player,
      hand: cards.concat(player.hand),
      unoRequired: false
    }
  };
};

const reshuffleIfNeeded = (
  drawPile: Card[],
  discardPile: Card[]
): { drawPile: Card[]; discardPile: Card[] } => {
  if (drawPile.length > 0) {
    return { drawPile, discardPile };
  }

  if (discardPile.length <= 1) {
    throw new Error('No cards available to reshuffle');
  }

  const topCard = discardPile[discardPile.length - 1];
  const cardsToShuffle = discardPile.slice(0, -1);
  const shuffled = shuffle(cardsToShuffle, randomUUID());

  return {
    drawPile: shuffled,
    discardPile: [topCard]
  };
};

type TimestampFn = () => Date;

export type PlayCardOptions = {
  chosenColor?: CardColor;
  now?: TimestampFn;
};

export const playCard = (
  state: GameState,
  playerId: string,
  cardId: string,
  options: PlayCardOptions = {}
): GameState => {
  if (state.phase !== 'PLAY' && state.phase !== 'DRAW_RESOLVE' && state.phase !== 'CHALLENGE') {
    throw new Error('Cannot play a card while phase is ' + state.phase);
  }

  const players = clonePlayers(state.players);
  const playerIndex = findPlayerIndex(players, playerId);
  const playerLabel = players[playerIndex]?.name ?? playerId;

  if (playerIndex !== state.currentTurn) {
    throw new Error('It is not ' + playerLabel + "'s turn");
  }

  const now = options.now?.() ?? new Date();

  let currentPlayer = players[playerIndex];
  const hadPendingUno = currentPlayer.unoRequired;
  const { card, hand } = removeCardFromHand(currentPlayer, cardId);

  if (!canPlayCard(card, state.currentColor, state.topCard)) {
    throw new Error('Card ' + cardId + ' cannot be played in the current state');
  }

  currentPlayer = {
    ...currentPlayer,
    hand,
    unoRequired: hand.length === 1
  };
  players[playerIndex] = currentPlayer;

  let drawPile = state.drawPile.slice();
  let discardPile = state.discardPile.concat(card);
  const totalPlayers = players.length;
  let direction = state.direction;
  let color: CardColor = state.currentColor ?? (card.kind !== 'WILD' ? card.color : 'RED');
  let nextTurn = playerIndex;
  let stepsToAdvance = 1;
  let phase: GamePhase = 'PLAY';
  let pendingChallenge: GameState['pendingChallenge'] = state.pendingChallenge;

  if (pendingChallenge) {
    throw new Error('Cannot play a card while a Wild Draw Four challenge is pending');
  }

  const previousColor = state.currentColor;

  if (card.kind === 'WILD') {
    color = assertColorChoice(options.chosenColor);
  } else {
    color = card.color;
  }

  if (card.kind === 'ACTION') {
    if (card.action === 'SKIP') {
      stepsToAdvance = 2;
    } else if (card.action === 'REVERSE') {
      direction = invertDirection(direction);
      stepsToAdvance = totalPlayers === 2 ? 0 : 1;
    } else if (card.action === 'DRAW_TWO') {
      const targetIndex = advanceIndex(playerIndex, direction, totalPlayers);
      const { player: updatedPlayer, pile } = drawToPlayer(drawPile, players[targetIndex], 2);
      players[targetIndex] = updatedPlayer;
      drawPile = pile;
      stepsToAdvance = 2;
    }
  }

  if (card.kind === 'WILD' && card.wild === 'WILD_DRAW_FOUR') {
    const targetIndex = advanceIndex(playerIndex, direction, totalPlayers);
    const targetPlayer = players[targetIndex];
    pendingChallenge = {
      playedBy: currentPlayer.id,
      targetId: targetPlayer.id,
      challengedBy: null,
      cardId: card.id,
      previousColor
    };
    phase = 'CHALLENGE';
    stepsToAdvance = 0;
    nextTurn = targetIndex;
  }

  if (currentPlayer.hand.length === 0) {
    if (hadPendingUno) {
      if (drawPile.length < 2) {
        const reshuffled = reshuffleIfNeeded(drawPile, discardPile);
        drawPile = reshuffled.drawPile;
        discardPile = reshuffled.discardPile;
      }
      if (drawPile.length < 2) {
        throw new Error('Not enough cards available for UNO penalty');
      }
      const penalty = drawToPlayer(drawPile, currentPlayer, 2);
      drawPile = penalty.pile;
      currentPlayer = penalty.player;
      players[playerIndex] = currentPlayer;
    } else {
      return {
        ...state,
        players,
        drawPile,
        discardPile,
        topCard: card,
        currentColor: color,
        direction,
        phase: 'ROUND_END',
        pendingChallenge: null,
        winnerId: currentPlayer.id,
        updatedAt: now
      };
    }
  }

  if (stepsToAdvance === 0) {
    nextTurn = nextTurn;
  } else {
    for (let step = 0; step < stepsToAdvance; step += 1) {
      nextTurn = advanceIndex(nextTurn, direction, totalPlayers);
    }
  }

  const updatedPlayers = players.map((player, index) => {
    if (index === playerIndex) {
      return currentPlayer;
    }
    if (player.hand.length > 1 && player.unoRequired) {
      return { ...player, unoRequired: false };
    }
    return player;
  });

  const nextState: GameState = {
    ...state,
    players: updatedPlayers,
    drawPile,
    discardPile,
    topCard: card,
    currentColor: color,
    direction,
    currentTurn: nextTurn,
    phase,
    pendingChallenge: phase === 'CHALLENGE' ? pendingChallenge : null,
    pendingColorChoice: null,
    pendingDraw: 0,
    turnStartedAt: now,
    updatedAt: now,
    winnerId: null
  };

  return nextState;
};

export type DrawCardOptions = {
  now?: TimestampFn;
};

export const drawCard = (
  state: GameState,
  playerId: string,
  options: DrawCardOptions = {}
): { state: GameState; drawn: Card; canPlay: boolean } => {
  if (state.phase !== 'PLAY') {
    throw new Error('Cannot draw during phase ' + state.phase);
  }

  const players = clonePlayers(state.players);
  const playerIndex = findPlayerIndex(players, playerId);

  if (playerIndex !== state.currentTurn) {
    const name = players[playerIndex]?.name ?? playerId;
    throw new Error('It is not ' + name + "'s turn to draw");
  }

  const reshuffled = reshuffleIfNeeded(state.drawPile.slice(), state.discardPile);
  let drawPile = reshuffled.drawPile;
  let discardPile = reshuffled.discardPile;
  const { cards, pile } = drawCards(drawPile, 1);
  drawPile = pile;
  const drawn = cards[0];

  const now = options.now?.() ?? new Date();

  players[playerIndex] = {
    ...players[playerIndex],
    hand: [drawn, ...players[playerIndex].hand],
    unoRequired: false
  };

  const canPlay = canPlayCard(drawn, state.currentColor, state.topCard);

  if (canPlay) {
    return {
      state: {
        ...state,
        players,
        drawPile,
        discardPile,
        phase: 'DRAW_RESOLVE',
        updatedAt: now
      },
      drawn,
      canPlay: true
    };
  }

  const nextTurn = advanceIndex(playerIndex, state.direction, players.length);

  return {
    state: {
      ...state,
      players,
      drawPile,
      discardPile,
      currentTurn: nextTurn,
      turnStartedAt: now,
      updatedAt: now,
      phase: 'PLAY'
    },
    drawn,
    canPlay: false
  };
};

export const passAfterDraw = (
  state: GameState,
  playerId: string,
  options: DrawCardOptions = {}
): GameState => {
  if (state.phase !== 'DRAW_RESOLVE') {
    throw new Error('Cannot pass when phase is ' + state.phase);
  }

  const playerIndex = findPlayerIndex(state.players, playerId);
  if (playerIndex !== state.currentTurn) {
    const name = state.players[playerIndex]?.name ?? playerId;
    throw new Error('It is not ' + name + "'s turn to pass");
  }

  const now = options.now?.() ?? new Date();

  const nextTurn = advanceIndex(playerIndex, state.direction, state.players.length);

  return {
    ...state,
    phase: 'PLAY',
    currentTurn: nextTurn,
    turnStartedAt: now,
    updatedAt: now
  };
};

export const applyForcedDraw = (
  state: GameState,
  targetId: string,
  amount: number,
  options: DrawCardOptions = {}
): GameState => {
  const now = options.now?.() ?? new Date();
  const players = clonePlayers(state.players);
  const index = findPlayerIndex(players, targetId);

  const reshuffled = reshuffleIfNeeded(state.drawPile.slice(), state.discardPile);
  let drawPile = reshuffled.drawPile;
  let discardPile = reshuffled.discardPile;
  const { cards, pile } = drawCards(drawPile, amount);
  drawPile = pile;

  players[index] = {
    ...players[index],
    hand: cards.concat(players[index].hand),
    unoRequired: false
  };

  return {
    ...state,
    players,
    drawPile,
    discardPile,
    updatedAt: now
  };
};

export const __testables = {
  clonePlayers,
  findPlayerIndex,
  removeCardFromHand,
  drawToPlayer,
  reshuffleIfNeeded
};
