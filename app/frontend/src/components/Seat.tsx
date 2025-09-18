import type { GamePlayerPublic } from '../types';

interface SeatProps {
  player: GamePlayerPublic;
  isActive: boolean;
  isSelf?: boolean;
  isTurnActive?: boolean;
  turnSecondsLeft?: number | null;
  turnTimeoutSeconds?: number;
}

const Seat = ({
  player,
  isActive,
  isSelf = false,
  isTurnActive = false,
  turnSecondsLeft = null,
  turnTimeoutSeconds
}: SeatProps) => {
  const base = 'relative flex min-h-[100px] w-40 flex-col items-center justify-center rounded-2xl border px-4 py-3 text-center';
  const activeClass = isActive ? 'border-emerald-400 shadow-emerald-500/40' : 'border-slate-600 shadow-slate-900/40';
  const containerClass = base + ' ' + activeClass + ' bg-slate-900/70 text-white';
  const statusClass = player.unoRequired ? 'text-amber-300' : 'text-slate-400';
  const statusText = player.unoRequired ? 'UNO pending' : player.connected ? 'Connected' : 'Disconnected';
  const timerVisible = isTurnActive && typeof turnTimeoutSeconds === 'number';
  const timerWarning = turnSecondsLeft !== null && turnSecondsLeft <= 5;
  const timerDisplay = turnSecondsLeft !== null ? turnSecondsLeft + 's' : '-';

  return (
    <div className={containerClass}>
      <span className="text-xs uppercase tracking-wide text-slate-300">Seat {player.seat + 1}</span>
      <span className="mt-1 text-lg font-semibold">
        {player.name}
        {isSelf ? <span className="ml-2 text-xs text-emerald-300">(You)</span> : null}
      </span>
      <span className="text-sm text-slate-300">Cards: {player.cardCount}</span>
      <span className={'mt-1 text-xs ' + statusClass}>{statusText}</span>
      {timerVisible && (
        <span className={'mt-2 text-xs font-semibold ' + (timerWarning ? 'text-red-300' : 'text-emerald-200')}>
          Timer: {timerDisplay} / {turnTimeoutSeconds}s
        </span>
      )}
    </div>
  );
};

export default Seat;
