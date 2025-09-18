import { useMemo } from 'react';
import { useGameStore, useGameActions } from '../store/useGameStore';

const confettiColors = ['#f97316', '#facc15', '#22c55e', '#0ea5e9', '#a855f7'];

const CelebrationModal = () => {
  const celebration = useGameStore((state) => state.celebration);
  const { clearCelebration } = useGameActions();

  const confettiPieces = useMemo(() => {
    return Array.from({ length: 120 }).map((_, index) => {
      const left = Math.random() * 100;
      const delay = Math.random() * 4;
      const duration = 4 + Math.random() * 3;
      const color = confettiColors[index % confettiColors.length];
      const rotate = Math.random() * 360;
      return { id: index, left, delay, duration, color, rotate };
    });
  }, [celebration]);

  if (!celebration) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm">
      <div className="relative flex w-full max-w-lg flex-col items-center gap-4 rounded-3xl bg-slate-900/95 px-10 py-12 text-center shadow-2xl">
        <h2 className="text-4xl font-black text-emerald-300">Victory!</h2>
        <p className="text-lg text-slate-200">Congratulations {celebration.winnerName}, you won the round!</p>
        <button
          type="button"
          onClick={() => clearCelebration()}
          className="mt-4 rounded-full bg-emerald-500 px-6 py-2 text-sm font-semibold text-emerald-950 shadow-lg transition hover:bg-emerald-400"
        >
          Awesome!
        </button>

        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          {confettiPieces.map((piece) => (
            <span
              key={piece.id}
              className="absolute h-2 w-4 rounded-full confetti-piece"
              style={{
                left: piece.left + '%',
                animationDelay: piece.delay + 's',
                animationDuration: piece.duration + 's',
                backgroundColor: piece.color,
                transform: 'rotate(' + piece.rotate + 'deg)'
              }}
            />
          ))}
        </div>
      </div>
    </div>
  );
};

export default CelebrationModal;
