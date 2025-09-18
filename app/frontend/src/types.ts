export type RoomPlayerSummary = {
  id: string;
  name: string;
  seat: number;
  connected: boolean;
  isReady: boolean;
};

export type LobbyRoom = {
  id: string;
  code: string;
  name: string;
  status: 'LOBBY' | 'IN_PROGRESS' | 'CLOSED';
  maxSeats: number;
  createdAt: string;
  players: RoomPlayerSummary[];
};

export type PublicCard =
  | { id: string; kind: 'NUMBER'; color: string; value: number }
  | { id: string; kind: 'ACTION'; color: string; action: string }
  | { id: string; kind: 'WILD'; wild: string };

export type GamePlayerPublic = {
  id: string;
  name: string;
  seat: number;
  connected: boolean;
  isReady: boolean;
  unoRequired: boolean;
  cardCount: number;
};

export type PublicGameState = {
  id: string;
  roomId: string;
  phase: string;
  direction: 'CLOCKWISE' | 'COUNTER_CLOCKWISE';
  currentTurn: number;
  currentColor: string | null;
  topCard: PublicCard | null;
  discardCount: number;
  drawCount: number;
  pendingChallenge: {
    playedBy: string;
    targetId: string;
    cardId: string;
    previousColor: string | null;
  } | null;
  winnerId: string | null;
  turnStartedAt: string;
  updatedAt: string;
  players: GamePlayerPublic[];
};

export type PrivateGamePayload = {
  state: PublicGameState;
  hand: PublicCard[];
};

export type LeaderboardEntry = {
  name: string;
  wins: number;
};
