import { FormEvent, useEffect, useState } from 'react';
import type { LobbyRoom } from '../types';
import { useGameStore, useGameActions } from '../store/useGameStore';

type LobbyProps = {
  rooms: LobbyRoom[];
};

const RoomList = ({ rooms, onJoin }: { rooms: LobbyRoom[]; onJoin: (room: LobbyRoom) => void }) => {
  if (rooms.length === 0) {
    return <p className="text-slate-300">No rooms yet. Be the first to create one!</p>;
  }

  return (
    <ul className="grid gap-4 md:grid-cols-2">
      {rooms.map((room) => (
        <li key={room.id} className="rounded-xl bg-slate-800/70 p-4 shadow-lg">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-semibold">{room.name}</h3>
              <p className="text-sm text-slate-300">Code: {room.code}</p>
              <p className="text-sm text-slate-400">
                {room.players.length}/{room.maxSeats} players • {room.status === 'LOBBY' ? 'Waiting' : room.status === 'IN_PROGRESS' ? 'In progress' : 'Closed'}
              </p>
            </div>
            <button
              className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-emerald-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
              disabled={room.status !== 'LOBBY' || room.players.length >= room.maxSeats}
              onClick={() => onJoin(room)}
            >
              Join
            </button>
          </div>
          <div className="mt-3 flex flex-wrap gap-2 text-xs text-slate-300">
            {room.players
              .slice()
              .sort((a, b) => a.seat - b.seat)
              .map((player) => (
                <span
                  key={player.id}
                  className={
                    'rounded-full px-3 py-1 ' +
                    (player.connected
                      ? 'bg-emerald-600/30 text-emerald-200'
                      : 'bg-slate-600/40 text-slate-200')
                  }
                >
                  Seat {player.seat + 1}: {player.name}
                </span>
              ))}
          </div>
        </li>
      ))}
    </ul>
  );
};

const Lobby = ({ rooms }: LobbyProps) => {
  const actions = useGameActions();
  const playerName = useGameStore((state) => state.playerName ?? '');
  const leaderboard = useGameStore((state) => state.leaderboard);
  const [roomName, setRoomName] = useState('');
  const [maxSeats, setMaxSeats] = useState(2);
  const [joining, setJoining] = useState(false);
  const [creating, setCreating] = useState(false);

  const handleCreateRoom = async (event: FormEvent) => {
    event.preventDefault();
    if (!playerName) {
      actions.pushNotification('Enter your name before creating a room', 'error');
      return;
    }
    try {
      setCreating(true);
      const generatedName = roomName || playerName + "'s Room";
      await actions.createRoom(generatedName, maxSeats);
    } catch (error) {
      actions.pushNotification(error instanceof Error ? error.message : 'Failed to create room', 'error');
    } finally {
      setCreating(false);
    }
  };

  const handleJoin = async (room: LobbyRoom) => {
    if (!playerName) {
      actions.pushNotification('Enter your name before joining a room', 'error');
      return;
    }

    try {
      setJoining(true);
      await actions.joinRoom(room.id, playerName);
    } catch (error) {
      actions.pushNotification(error instanceof Error ? error.message : 'Failed to join room', 'error');
    } finally {
      setJoining(false);
    }
  };

  useEffect(() => {
    const interval = window.setInterval(() => {
      actions.refreshLeaderboard().catch(() => undefined);
    }, 30000);
    return () => window.clearInterval(interval);
  }, [actions]);

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-slate-900/60 p-6 shadow-2xl">
        <h2 className="text-xl font-semibold text-white">Your Identity</h2>
        <p className="mt-1 text-sm text-slate-300">Players will see this name at the table.</p>
        <input
          type="text"
          value={playerName}
          maxLength={24}
          onChange={(event) => actions.setPlayerName(event.target.value)}
          placeholder="Your name"
          className="mt-3 w-full rounded-lg bg-slate-800/80 px-4 py-2 text-white outline-none ring-emerald-400 focus:ring"
        />
      </section>

      <section className="rounded-2xl bg-slate-900/60 p-6 shadow-2xl">
        <h2 className="text-xl font-semibold text-white">Create Room</h2>
        <form className="mt-4 grid gap-3 sm:grid-cols-[2fr,1fr,auto]" onSubmit={handleCreateRoom}>
          <input
            type="text"
            value={roomName}
            onChange={(event) => setRoomName(event.target.value)}
            placeholder="Room name"
            className="rounded-lg bg-slate-800/80 px-4 py-2 text-white outline-none ring-emerald-400 focus:ring"
          />
          <select
            value={maxSeats}
            onChange={(event) => setMaxSeats(Number(event.target.value))}
            className="rounded-lg bg-slate-800/80 px-4 py-2 text-white outline-none ring-emerald-400 focus:ring"
          >
            {[2, 3, 4, 5, 6].map((option) => (
              <option key={option} value={option}>
                {option} seats
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="rounded-lg bg-emerald-500 px-4 py-2 font-semibold text-emerald-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
            disabled={creating || !playerName}
          >
            {creating ? 'Creating…' : 'Create'}
          </button>
        </form>
      </section>

      <section className="rounded-2xl bg-slate-900/60 p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-semibold text-white">Open Rooms</h2>
          <button
            className="rounded-lg border border-emerald-400 px-3 py-1 text-sm text-emerald-200 transition hover:bg-emerald-400/20"
            onClick={() => actions.refreshRooms()}
          >
            Refresh
          </button>
        </div>
        <RoomList rooms={rooms} onJoin={handleJoin} />
      </section>

      <section className="rounded-2xl bg-slate-900/60 p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-semibold text-white">Leaderboard</h2>
          <button
            className="rounded-lg border border-emerald-400 px-3 py-1 text-sm text-emerald-200 transition hover:bg-emerald-400/20"
            onClick={() => actions.refreshLeaderboard()}
            type="button"
          >
            Refresh
          </button>
        </div>
        {leaderboard.length === 0 ? (
          <p className="text-sm text-slate-300">No wins recorded yet. Be the first to win a round!</p>
        ) : (
          <ol className="space-y-2">
            {leaderboard.slice(0, 10).map((entry, index) => (
              <li
                key={entry.name + index}
                className="flex items-center justify-between rounded-lg bg-slate-800/60 px-4 py-2 text-sm text-slate-200"
              >
                <span>
                  <span className="mr-3 rounded bg-emerald-500/20 px-2 py-0.5 text-xs font-semibold text-emerald-200">
                    #{index + 1}
                  </span>
                  {entry.name}
                </span>
                <span className="font-semibold text-white">{entry.wins} win{entry.wins === 1 ? '' : 's'}</span>
              </li>
            ))}
          </ol>
        )}
      </section>

      {joining && <p className="text-center text-slate-300">Joining room…</p>}
    </div>
  );
};

export default Lobby;
