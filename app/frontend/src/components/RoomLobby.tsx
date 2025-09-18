import type { LobbyRoom } from '../types';
import { useGameStore, useGameActions } from '../store/useGameStore';

const SeatBadge = ({
  player,
  isSelf
}: {
  player: LobbyRoom['players'][number];
  isSelf: boolean;
}) => {
  const base = 'flex flex-col items-center justify-center rounded-2xl border px-4 py-3 text-center shadow-inner transition';
  const online = player.connected ? 'border-emerald-500/60 bg-emerald-600/10 text-emerald-100' : 'border-slate-600 bg-slate-700/40 text-slate-200';
  const ready = player.isReady ? 'ring-2 ring-emerald-400' : '';

  const className = base + ' ' + online + ' ' + ready;

  return (
    <div className={className}>
      <span className="text-xs uppercase tracking-wide text-slate-300">Seat {player.seat + 1}</span>
      <span className="mt-1 text-lg font-semibold text-white">
        {player.name}
        {isSelf && <span className="ml-2 text-xs text-emerald-300">(You)</span>}
      </span>
      <span className="text-xs text-slate-300">
        {player.connected ? 'Connected' : 'Disconnected'}  {player.isReady ? 'Ready' : 'Not ready'}
      </span>
    </div>
  );
};

const RoomLobby = ({ room }: { room: LobbyRoom }) => {
  const actions = useGameActions();
  const playerId = useGameStore((state) => state.playerId);

  const selfPlayer = room.players.find((player) => player.id === playerId);
  const isReady = selfPlayer?.isReady ?? false;

  const handleShare = async () => {
    if (typeof window === 'undefined') {
      return;
    }
    const inviteLink =
      window.location.origin + window.location.pathname + '?room=' + encodeURIComponent(room.code);

    try {
      if (navigator.share) {
        await navigator.share({
          title: 'Join my UNO room',
          text: 'Join my UNO room ' + room.code,
          url: inviteLink
        });
        return;
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        return;
      }
      // fall through to clipboard copy
    }

    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(inviteLink);
        actions.pushNotification('Invite link copied to clipboard.', 'success');
        return;
      } catch {
        // fall through to prompt fallback
      }
    }

    window.prompt('Copy this invite link:', inviteLink);
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-2 rounded-2xl bg-slate-900/70 p-6 shadow-xl sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-semibold text-white">{room.name}</h2>
          <p className="text-sm text-slate-300">Room code: {room.code}</p>
          <p className="text-sm text-slate-300">Seats: {room.players.length}/{room.maxSeats}</p>
        </div>
        <div className="flex flex-wrap justify-end gap-3">
          <button
            type="button"
            className="rounded-lg border border-slate-500 px-4 py-2 text-sm font-semibold text-slate-200 transition hover:bg-slate-700/40"
            onClick={handleShare}
          >
            Share Invite
          </button>
          <button
            type="button"
            className="rounded-lg border border-emerald-400 px-4 py-2 text-sm font-semibold text-emerald-200 transition hover:bg-emerald-400/10"
            onClick={() => actions.toggleReady(!isReady)}
          >
            {isReady ? 'Unready' : 'Ready Up'}
          </button>
          <button
            type="button"
            className="rounded-lg border border-red-500 px-4 py-2 text-sm font-semibold text-red-300 transition hover:bg-red-500/20"
            onClick={() => actions.leaveRoom()}
          >
            Leave Room
          </button>
        </div>
      </header>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: room.maxSeats }).map((_, index) => {
          const player = room.players.find((item) => item.seat === index);
          if (!player) {
            return (
              <div
                key={index}
                className="flex h-full min-h-[120px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-600 bg-slate-800/40 text-slate-400"
              >
                Seat {index + 1}
                <span className="text-xs">Empty</span>
              </div>
            );
          }

          return <SeatBadge key={player.id} player={player} isSelf={player.id === playerId} />;
        })}
      </section>

      <section className="rounded-2xl bg-slate-900/60 p-6 shadow-xl">
        <h3 className="text-lg font-semibold text-white">How to start</h3>
        <ol className="mt-2 list-decimal space-y-2 pl-6 text-sm text-slate-300">
          <li>All players take a seat by joining the room.</li>
          <li>When everyone is ready, the server will deal the cards automatically.</li>
          <li>The game table will appear once the round begins.</li>
        </ol>
      </section>
    </div>
  );
};

export default RoomLobby;
