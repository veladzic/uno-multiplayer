import type { ReactNode } from 'react';
import type { PublicCard } from '../types';

const colorPalette: Record<string, string> = {
  RED: 'bg-gradient-to-br from-red-500 to-red-600 shadow-red-900/40',
  GREEN: 'bg-gradient-to-br from-green-500 to-green-600 shadow-green-900/40',
  BLUE: 'bg-gradient-to-br from-sky-500 to-sky-600 shadow-sky-900/40',
  YELLOW: 'bg-gradient-to-br from-amber-400 to-amber-500 shadow-amber-900/40'
};

const ReverseIcon = () => (
  <svg
    viewBox="0 0 24 24"
    className="h-10 w-10"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M8 5H5v3" />
    <path d="M5 8a5 5 0 015-5h4a5 5 0 015 5" />
    <path d="M16 19h3v-3" />
    <path d="M19 16a5 5 0 01-5 5h-4a5 5 0 01-5-5" />
    <polyline points="8 5 10.5 7.5 8 10" />
    <polyline points="16 19 13.5 16.5 16 14" />
  </svg>
);

const SkipIcon = () => (
  <svg
    viewBox="0 0 24 24"
    className="h-10 w-10"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <circle cx="12" cy="12" r="8.5" />
    <line x1="7.5" y1="7.5" x2="16.5" y2="16.5" />
  </svg>
);

type CardProps = {
  card: PublicCard;
  onClick?: () => void;
  disabled?: boolean;
  selected?: boolean;
  readOnly?: boolean;
};

const Card = ({ card, onClick, disabled, selected, readOnly }: CardProps) => {
  const isWild = card.kind === 'WILD';
  const colorKey = isWild ? card.kind : card.color;
  const colors = colorKey ? colorPalette[colorKey] : undefined;
  const multicolorBackground = isWild
    ? {
        backgroundImage:
          'linear-gradient(135deg, #ef4444 0%, #ef4444 25%, #facc15 25%, #facc15 50%, #22c55e 50%, #22c55e 75%, #0ea5e9 75%, #0ea5e9 100%)'
      }
    : undefined;

  const cursorClass = readOnly ? 'cursor-default' : disabled ? 'cursor-not-allowed' : 'cursor-pointer';
  const hoverClass = readOnly || disabled ? 'hover:-translate-y-0' : 'hover:-translate-y-1';
  const opacityClass = disabled ? 'opacity-40' : '';
  const ringClass = selected ? 'ring-4 ring-emerald-300' : 'ring-2 ring-slate-800/60';

  const containerClasses = [
    'relative h-28 w-16 flex-shrink-0 rounded-2xl p-2 text-white shadow-2xl shadow-slate-900/40 transition-transform duration-150 sm:h-32 sm:w-20',
    colors,
    cursorClass,
    hoverClass,
    opacityClass,
    ringClass
  ]
    .filter(Boolean)
    .join(' ');

  let innerContent: ReactNode;

  if (card.kind === 'NUMBER') {
    innerContent = <span className="text-3xl font-black">{card.value}</span>;
  } else if (card.kind === 'ACTION') {
    if (card.action === 'DRAW_TWO') {
      innerContent = <span className="text-3xl font-black">+2</span>;
    } else if (card.action === 'REVERSE') {
      innerContent = <ReverseIcon />;
    } else if (card.action === 'SKIP') {
      innerContent = <SkipIcon />;
    } else {
      innerContent = <span className="text-lg font-semibold">{card.action.replace('_', ' ')}</span>;
    }
  } else if (card.kind === 'WILD') {
    if (card.wild === 'WILD_DRAW_FOUR') {
      innerContent = <span className="text-3xl font-black">+4</span>;
    } else {
      innerContent = <span className="text-xl font-black tracking-wider">WILD</span>;
    }
  }

  const content = (
    <div className="h-full w-full rounded-xl border border-white/30 bg-black/20 backdrop-blur-sm">
      <div className="flex h-full flex-col items-center justify-center gap-2 text-center text-xl font-bold">
        {innerContent}
      </div>
    </div>
  );

  if (readOnly) {
    return (
      <div className={containerClasses} style={multicolorBackground}>
        {content}
      </div>
    );
  }

  return (
    <button className={containerClasses} onClick={onClick} disabled={disabled} type="button" style={multicolorBackground}>
      {content}
    </button>
  );
};

export default Card;
