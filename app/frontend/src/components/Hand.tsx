import { useMemo, useState } from 'react';
import Card from './Card';
import type { PublicCard } from '../types';

export type HandProps = {
  cards: PublicCard[];
  onPlay: (card: PublicCard, color?: string) => void;
  disabled?: boolean;
};

const wildColors = ['RED', 'GREEN', 'BLUE', 'YELLOW'];
const wildColorClasses: Record<string, string> = {
  RED: 'bg-red-500',
  GREEN: 'bg-green-500',
  BLUE: 'bg-sky-500',
  YELLOW: 'bg-amber-400'
};

const Hand = ({ cards, onPlay, disabled }: HandProps) => {
  const [pendingWild, setPendingWild] = useState<PublicCard | null>(null);
  const handleCardClick = (card: PublicCard) => {
    if (disabled) {
      return;
    }

    if (card.kind === 'WILD') {
      setPendingWild(card);
      return;
    }

    onPlay(card);
  };

  const confirmWild = (color: string) => {
    if (!pendingWild) {
      return;
    }
    onPlay(pendingWild, color);
    setPendingWild(null);
  };

  return (
    <div className="relative">
      <div className="hand-scroll flex gap-2 overflow-x-auto pb-2 md:flex-wrap md:justify-center md:overflow-visible">
        {cards.map((card) => (
          <Card
            key={card.id}
            card={card}
            onClick={() => handleCardClick(card)}
            selected={pendingWild?.id === card.id}
            disabled={disabled}
          />
        ))}
      </div>
      {pendingWild && (
        <div className="absolute inset-x-0 bottom-full mb-3 flex justify-center">
          <div className="flex gap-2 rounded-xl bg-slate-900/90 p-3 shadow-2xl">
            {wildColors.map((color) => (
              <button
                key={color}
                type="button"
                onClick={() => confirmWild(color)}
                className={
                  'h-10 w-10 rounded-full border-2 border-white/60 transition hover:scale-105 ' +
                  (wildColorClasses[color] ?? 'bg-slate-500')
                }
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default Hand;
