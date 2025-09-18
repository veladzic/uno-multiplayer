import { useCallback, useEffect, useRef, useState } from 'react';
import Lobby from './components/Lobby';
import RoomLobby from './components/RoomLobby';
import Table from './components/Table';
import Notifications from './components/Notifications';
import CelebrationModal from './components/CelebrationModal';
import NamePromptModal from './components/NamePromptModal';
import { useGameStore, useGameActions } from './store/useGameStore';
import { getSocket, disconnectSocket } from './lib/socket';
import type { PrivateGamePayload } from './types';

type SavedSession = {
  playerId: string;
  roomId: string;
};

const App = () => {
  const actions = useGameActions();
  const { rooms, currentRoom, game, playerId, playerName } = useGameStore((state) => ({
    rooms: state.rooms,
    currentRoom: state.currentRoom,
    game: state.game,
    playerId: state.playerId,
    playerName: state.playerName
  }));

  const [pendingInvite, setPendingInvite] = useState<string | null>(null);
  const [inviteProcessed, setInviteProcessed] = useState(false);
  const [namePromptOpen, setNamePromptOpen] = useState(false);
  const inviteWarningShown = useRef(false);

  const clearInviteParam = useCallback(() => {
    if (typeof window === 'undefined') {
      return;
    }
    const url = new URL(window.location.href);
    url.searchParams.delete('room');
    window.history.replaceState({}, document.title, url.toString());
  }, []);

  const finalizeInvite = useCallback(() => {
    setInviteProcessed(true);
    setPendingInvite(null);
    setNamePromptOpen(false);
    clearInviteParam();
  }, [clearInviteParam]);

  useEffect(() => {
    const socket = getSocket();
    actions.setSocket(socket);
    actions.refreshRooms().catch(() => undefined);
    actions.refreshLeaderboard().catch(() => undefined);

    return () => {
      disconnectSocket();
    };
  }, [actions]);

  useEffect(() => {
    if (playerId) {
      return;
    }
    const raw = localStorage.getItem('uno-session');
    if (!raw) {
      return;
    }
    try {
      const parsed = JSON.parse(raw) as SavedSession;
      if (parsed.playerId && parsed.roomId) {
        actions.restoreSession(parsed.playerId, parsed.roomId).catch(() => {
          // session no longer valid; ignore
        });
      }
    } catch (error) {
      console.warn('Failed to restore session', error);
    }
  }, [actions, playerId]);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }
    const params = new URLSearchParams(window.location.search);
    const code = params.get('room');
    if (code) {
      setPendingInvite(code.toUpperCase());
      setInviteProcessed(false);
    }
  }, []);

  useEffect(() => {
    if (!pendingInvite || inviteProcessed) {
      return;
    }

    if (playerId) {
      if (currentRoom && currentRoom.code === pendingInvite) {
        finalizeInvite();
      } else if (!inviteWarningShown.current) {
        actions.pushNotification('Leave your current room before joining another invite.', 'error');
        inviteWarningShown.current = true;
        finalizeInvite();
      }
      return;
    }

    const normalizedName = (playerName ?? '').trim();

    if (!normalizedName) {
      if (!namePromptOpen) {
        setNamePromptOpen(true);
      }
      return;
    }

    let cancelled = false;

    const attemptJoin = async () => {
      try {
        await actions.joinRoomByCode(pendingInvite, normalizedName);
        if (!cancelled) {
          finalizeInvite();
        }
      } catch (error) {
        if (!cancelled) {
          const message =
            error instanceof Error ? error.message : 'Failed to join the invited room';
          actions.pushNotification(message, 'error');
          finalizeInvite();
        }
      }
    };

    attemptJoin();

    return () => {
      cancelled = true;
    };
  }, [
    actions,
    currentRoom,
    finalizeInvite,
    inviteProcessed,
    namePromptOpen,
    pendingInvite,
    playerId,
    playerName
  ]);

  const handleNameSubmit = async (input: string) => {
    const trimmed = input.trim();
    if (!trimmed) {
      throw new Error('Enter a name to continue.');
    }
    actions.setPlayerName(trimmed);
    setNamePromptOpen(false);
  };

  const handleNameCancel = () => {
    finalizeInvite();
  };

  const inGame = Boolean(game && playerId);

  let content: JSX.Element;
  if (inGame && game && playerId) {
    content = <Table game={game} playerId={playerId} />;
  } else if (currentRoom) {
    content = <RoomLobby room={currentRoom} />;
  } else {
    content = <Lobby rooms={rooms} />;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-950 via-slate-950 to-slate-900 text-white">
      <main className="mx-auto max-w-6xl px-4 py-8">
        {!inGame && (
          <header className="mb-6 text-center">
            <h1 className="text-3xl font-bold tracking-wide text-white">UNO Multiplayer</h1>
            <p className="text-slate-300">Made by Dzenis Veladzic 2025</p>
          </header>
        )}
        {content}
      </main>
      <Notifications />
      <CelebrationModal />
      <NamePromptModal
        open={namePromptOpen}
        defaultValue={playerName ?? ''}
        onSubmit={handleNameSubmit}
        onCancel={handleNameCancel}
      />
    </div>
  );
};

export default App;
