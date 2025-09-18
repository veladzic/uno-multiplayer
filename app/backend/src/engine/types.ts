export type CardColor = 'RED' | 'YELLOW' | 'GREEN' | 'BLUE';

export type ActionType = 'SKIP' | 'REVERSE' | 'DRAW_TWO';
export type WildType = 'WILD' | 'WILD_DRAW_FOUR';

export type NumberCard = {
  id: string;
  kind: 'NUMBER';
  color: CardColor;
  value: number; // 0-9
};

export type ActionCard = {
  id: string;
  kind: 'ACTION';
  color: CardColor;
  action: ActionType;
};

export type WildCard = {
  id: string;
  kind: 'WILD';
  wild: WildType;
};

export type Card = NumberCard | ActionCard | WildCard;

export type CardId = Card['id'];

export type TurnDirection = 'CLOCKWISE' | 'COUNTER_CLOCKWISE';

export type GamePhase =
  | 'LOBBY'
  | 'DEAL'
  | 'PLAY'
  | 'DRAW_RESOLVE'
  | 'COLOR_CHOOSE'
  | 'CHALLENGE'
  | 'ROUND_END';

export type PlayerState = {
  id: string;
  name: string;
  seat: number;
  hand: Card[];
  connected: boolean;
  isReady: boolean;
  unoRequired: boolean;
};

export type PendingColorChoice = {
  playerId: string;
  cardId: CardId;
};

export type ChallengeState = {
  playedBy: string;
  targetId: string;
  challengedBy: string | null;
  cardId: CardId;
  previousColor: CardColor | null;
};

export type GameState = {
  id: string;
  roomId: string;
  phase: GamePhase;
  direction: TurnDirection;
  players: PlayerState[];
  currentTurn: number; // index in players array
  drawPile: Card[];
  discardPile: Card[];
  topCard: Card | null;
  currentColor: CardColor | null;
  pendingDraw: number;
  pendingColorChoice: PendingColorChoice | null;
  pendingChallenge: ChallengeState | null;
  winnerId: string | null;
  createdAt: Date;
  updatedAt: Date;
  turnStartedAt: Date;
  seed: string;
};

export type StartGamePlayer = {
  id: string;
  name: string;
  seat: number;
};

export type StartGamePayload = {
  roomId: string;
  playerOrder: StartGamePlayer[];
  seed?: string;
};

export type DrawResult = {
  drawn: Card;
  canPlay: boolean;
};
