import type { PublicGameState } from '../types';

type HudProps = {
  state: PublicGameState;
  playerId?: string;
};

const Hud = ({ state, playerId }: HudProps) => {
  const currentPlayer = state.players[state.currentTurn];
  const directionLabel = state.direction === 'CLOCKWISE' ? 'Clockwise' : 'Counter-clockwise';
  const isYourTurn = currentPlayer?.id === playerId;
  const turnClass = 'font-semibold ' + (isYourTurn ? 'text-emerald-300' : 'text-white');

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-900/80 px-4 py-3 text-sm text-slate-200">
      <div>
        <span className="text-slate-400">Turn:</span>{' '}
        <span className={turnClass}>
          {currentPlayer ? currentPlayer.name : '-'} {isYourTurn && '(You)'}
        </span>
      </div>
      <div className="flex items-center gap-2">
        <span className="text-slate-400">Direction:</span>
        <span className="font-semibold text-white">{directionLabel}</span>
      </div>
    </div>
  );
};

export default Hud;
