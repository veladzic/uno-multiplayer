import { useEffect, useMemo, useState } from 'react';
import Hand from './Hand';
import Seat from './Seat';
import Hud from './Hud';
import Card from './Card';
import type { PrivateGamePayload } from '../types';
import { useGameActions, useGameStore } from '../store/useGameStore';
import { TURN_TIMEOUT_MS } from '../config';

const colorClasses: Record<string, string> = {
  RED: 'bg-red-500 text-white',
  GREEN: 'bg-green-500 text-white',
  BLUE: 'bg-sky-500 text-white',
  YELLOW: 'bg-amber-400 text-slate-900'
};

const TURN_TIMEOUT_SECONDS = Math.round(TURN_TIMEOUT_MS / 1000);

const Table = ({ game, playerId }: { game: PrivateGamePayload; playerId?: string }) => {
  const actions = useGameActions();
  const unoAnnouncements = useGameStore((state) => state.unoAnnouncements);
  const { state, hand } = game;
  const currentPlayer = state.players[state.currentTurn];
  const canPass = state.phase === 'DRAW_RESOLVE' && currentPlayer?.id === playerId;
  const self = state.players.find((player) => player.id === playerId);
  const canCallUno = Boolean(self?.unoRequired);

  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const timerActive = useMemo(() => state.phase === 'PLAY' || state.phase === 'DRAW_RESOLVE', [state.phase]);

  useEffect(() => {
    if (typeof window === 'undefined' || !timerActive || !state.turnStartedAt) {
      setSecondsLeft(null);
      return;
    }

    const start = new Date(state.turnStartedAt).getTime();
    if (Number.isNaN(start)) {
      setSecondsLeft(null);
      return;
    }

    const update = () => {
      const elapsed = Date.now() - start;
      const remaining = Math.ceil((TURN_TIMEOUT_MS - elapsed) / 1000);
      setSecondsLeft(Math.max(0, remaining));
    };

    update();
    const id = window.setInterval(update, 500);
    return () => window.clearInterval(id);
  }, [state.turnStartedAt, state.currentTurn, timerActive]);

  const handlePlayCard = (card: PrivateGamePayload['hand'][number], color?: string) => {
    actions.playCard(card.id, color);
  };

  const handleCounterUno = (targetId: string) => {
    actions.counterUno(targetId);
  };

  const challengeAvailable =
    state.phase === 'CHALLENGE' && state.pendingChallenge?.targetId === playerId;

  const topCardDescription = (() => {
    const card = state.topCard;
    if (!card) {
      return 'Deck ready';
    }
    if (card.kind === 'NUMBER') {
      return card.color + ' ' + card.value;
    }
    if (card.kind === 'ACTION') {
      return card.color + ' ' + card.action.replace('_', ' ');
    }
    return card.wild.replace('_', ' ');
  })();

  const activeColorClass =
    state.currentColor ? colorClasses[state.currentColor] ?? 'bg-slate-500 text-white' : 'bg-slate-700 text-slate-200';

  const renderTopCard = () => (
    <div className="relative flex w-full max-w-xl justify-center px-4 md:px-0">
      <div className="absolute inset-0 -z-10 rounded-full bg-gradient-to-br from-emerald-900 via-emerald-950 to-slate-950 shadow-inner shadow-black/80" />
      {unoAnnouncements.map((announcement, index) => (
        <div
          key={announcement.id}
          className="pointer-events-none absolute z-10 -translate-x-1/2 rounded-full bg-amber-300 px-4 py-1 text-sm font-bold uppercase text-amber-950 shadow-lg"
          style={{ left: '50%', top: -32 - index * 28 }}
        >
          {announcement.playerName} UNO!
        </div>
      ))}
      <div className="flex w-full flex-col items-center gap-4 rounded-2xl bg-slate-900/60 px-6 py-6 text-white shadow-2xl min-h-[16rem]">
        <div className="text-center text-sm text-slate-300">Top card</div>
        {state.topCard ? (
          <>
            <Card card={state.topCard} readOnly />
            <div className="text-sm font-semibold text-slate-100">{topCardDescription}</div>
          </>
        ) : (
          <div className="rounded-xl border border-white/20 bg-slate-800/70 px-4 py-3 text-center text-lg font-semibold shadow-lg">
            {topCardDescription}
          </div>
        )}
        <div className="flex flex-col items-center gap-1 text-xs text-slate-300">
          <span>Active color</span>
          <span className={'rounded-full px-3 py-1 text-xs font-semibold ' + activeColorClass}>
            {state.currentColor ?? 'None'}
          </span>
        </div>
        <div className="flex gap-4 text-xs text-slate-300">
          <span>Draw pile: {state.drawCount}</span>
          <span>Discard: {state.discardCount}</span>
        </div>
      </div>
    </div>
  );

  const statusBar = <Hud state={state} playerId={playerId} />;

  const actionConfigs: Array<{
    key: string;
    label: string;
    className: string;
    onClick: () => void;
  }> = [
    {
      key: 'draw',
      label: 'Draw Card',
      className: 'bg-emerald-500 text-emerald-950 hover:bg-emerald-400',
      onClick: () => actions.drawCard()
    }
  ];

  if (canPass) {
    actionConfigs.push({
      key: 'pass',
      label: 'Pass Turn',
      className: 'bg-slate-700 text-slate-100 hover:bg-slate-600',
      onClick: () => actions.passTurn()
    });
  }

  if (canCallUno) {
    actionConfigs.push({
      key: 'uno',
      label: 'Call UNO',
      className: 'border border-amber-400 text-amber-300 hover:bg-amber-500/20',
      onClick: () => actions.callUno()
    });
  }

  if (challengeAvailable) {
    actionConfigs.push({
      key: 'challenge',
      label: 'Challenge +4',
      className: 'bg-red-600 text-white hover:bg-red-500',
      onClick: () => actions.challenge()
    });
    actionConfigs.push({
      key: 'accept',
      label: 'Accept Draw Four',
      className: 'bg-slate-700 text-slate-100 hover:bg-slate-600',
      onClick: () => actions.acceptDrawFour()
    });
  }

  const counterTargets = state.players.filter(
    (player) => player.unoRequired && player.id !== playerId
  );

  const desktopPlayers = state.players.map((player) => {
    const isSelf = player.id === playerId;
    const isTurn = currentPlayer?.id === player.id;
    const playerData = isSelf ? { ...player, cardCount: hand.length } : player;
    const remaining = isTurn && timerActive ? secondsLeft : null;
    return (
      <Seat
        key={player.id}
        player={playerData}
        isActive={isTurn}
        isSelf={isSelf}
        isTurnActive={isTurn && timerActive}
        turnSecondsLeft={remaining}
        turnTimeoutSeconds={TURN_TIMEOUT_SECONDS}
      />
    );
  });

  const mobilePlayers = state.players.map((player) => {
    const isActive = currentPlayer?.id === player.id;
    const isSelf = player.id === playerId;
    const cardTotal = isSelf ? hand.length : player.cardCount;
    const remaining = isActive && timerActive ? secondsLeft : null;
    const timerCritical = remaining !== null && remaining <= 5;
    return (
      <div
        key={player.id}
        className={
          'min-w-[140px] flex-shrink-0 rounded-2xl border px-3 py-2 text-left shadow-inner transition ' +
          (isActive
            ? 'border-emerald-400 bg-emerald-500/10 text-emerald-100'
            : 'border-slate-700 bg-slate-800/60 text-slate-200')
        }
      >
        <div className="text-xs font-semibold uppercase tracking-wide text-slate-300">
          {isSelf ? 'You' : player.name}
        </div>
        <div className="text-sm font-semibold text-white">Cards: {cardTotal}</div>
        <div className="text-[11px] text-slate-400">
          {player.connected ? 'Connected' : 'Disconnected'}
          {player.unoRequired ? ' - UNO!' : ''}
        </div>
        {isActive && (
          <div
            className={
              'mt-1 text-[11px] font-semibold ' + (timerCritical ? 'text-red-300' : 'text-emerald-200')
            }
          >
            Timer: {remaining !== null ? remaining + 's' : '-'} / {TURN_TIMEOUT_SECONDS}s
          </div>
        )}
      </div>
    );
  });

  return (
    <div className="relative flex min-h-[calc(100vh-6rem)] flex-col gap-6 pb-48 md:pb-6">
      <div className="md:hidden sticky top-0 z-30 -mx-4 bg-slate-950/95 px-4 py-3 shadow-lg">
        <div className="flex gap-3 overflow-x-auto">{mobilePlayers}</div>
      </div>

      <div className="hidden md:block">{statusBar}</div>

      <div className="flex w-full flex-col gap-6 px-2 pt-6 md:mx-auto md:max-w-5xl md:items-center md:gap-8 md:px-0 md:pt-0">
        <div className="hidden w-full flex-col gap-6 md:flex">
          <div className="flex flex-wrap justify-center gap-4">{desktopPlayers}</div>
          <div className="flex justify-center">{renderTopCard()}</div>
        </div>

        <div className="md:hidden flex w-full flex-col gap-4">
          <div className="flex justify-center">{renderTopCard()}</div>
          <div className="space-y-3 px-2">
            {statusBar}
            <button
              type="button"
              className="w-full rounded-lg border border-red-500 px-4 py-2 text-sm font-semibold text-red-300 transition hover:bg-red-500/20"
              onClick={() => {
                void actions.leaveRoom();
              }}
            >
              Exit Game
            </button>
          </div>
        </div>
      </div>

      <div className="md:hidden h-4" />

      <div className="sticky bottom-0 left-0 right-0 z-30 -mx-4 bg-slate-950/95 px-4 pb-5 pt-3 shadow-[0_-12px_24px_rgba(15,23,42,0.75)] md:static md:mx-auto md:mt-0 md:max-w-3xl md:bg-transparent md:px-0 md:py-6 md:shadow-none">
        <div className="hidden md:flex flex-col gap-3 pb-4">
          <div className="flex flex-wrap justify-center gap-3">
            {actionConfigs.map((action) => (
              <button
                key={action.key}
                type="button"
                className={`rounded-lg px-5 py-2 text-sm font-semibold transition ${action.className}`}
                onClick={action.onClick}
              >
                {action.label}
              </button>
            ))}
          </div>
          {counterTargets.length > 0 && (
            <div className="flex flex-wrap justify-center gap-2 text-xs text-slate-200">
              {counterTargets.map((player) => (
                <button
                  key={player.id}
                  type="button"
                  onClick={() => handleCounterUno(player.id)}
                  className="rounded-full border border-amber-400 px-3 py-1 font-semibold text-amber-200 transition hover:bg-amber-500/20"
                >
                  Counter {player.name}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="mb-2 text-center text-sm font-semibold text-slate-200 md:hidden">Your Hand</div>
        <div className="rounded-2xl bg-slate-900/60 p-3 shadow-2xl md:bg-transparent md:p-0 md:shadow-none">
          <h3 className="mb-2 hidden text-center text-lg font-semibold text-white md:block">Your Hand</h3>
          <Hand cards={hand} onPlay={handlePlayCard} disabled={state.phase === 'CHALLENGE' && !challengeAvailable} />
        </div>
        <div className="mt-3 flex flex-col gap-3 md:hidden max-h-[40vh] overflow-y-auto">
          <div className="grid grid-cols-2 gap-3">
            {actionConfigs.map((action) => (
              <button
                key={action.key}
                type="button"
                className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${action.className}`}
                onClick={action.onClick}
              >
                {action.label}
              </button>
            ))}
          </div>
          {counterTargets.length > 0 && (
            <div className="flex flex-wrap gap-2 text-xs text-slate-200">
              {counterTargets.map((player) => (
                <button
                  key={player.id}
                  type="button"
                  onClick={() => handleCounterUno(player.id)}
                  className="rounded-full border border-amber-400 px-3 py-1 font-semibold text-amber-200 transition hover:bg-amber-500/20"
                >
                  Counter {player.name}
                </button>
              ))}
            </div>
          )}
        </div>
        <button
          type="button"
          className="mt-3 hidden w-full rounded-lg border border-red-500 px-4 py-2 text-sm font-semibold text-red-300 transition hover:bg-red-500/20 md:block"
          onClick={() => {
            void actions.leaveRoom();
          }}
        >
          Exit Game
        </button>
      </div>
    </div>
  );
};

export default Table;


