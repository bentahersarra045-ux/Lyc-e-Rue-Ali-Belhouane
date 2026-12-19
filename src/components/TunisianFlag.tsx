import { getTunisianStarPoints, TUNISIA_RED, TUNISIA_WHITE } from '../utils/tunisianFlag';

interface TunisianFlagProps {
  className?: string;
  label?: string;
}

const STAR_POINTS = getTunisianStarPoints();

export function TunisianFlag({ className = 'w-12 h-8', label = 'العلم الوطني التونسي' }: TunisianFlagProps) {
  return (
    <svg
      viewBox="-60 -40 120 80"
      className={className}
      role="img"
      aria-label={label}
    >
      <rect x="-60" y="-40" width="120" height="80" fill={TUNISIA_RED} />
      <circle cx="0" cy="0" r="20" fill={TUNISIA_WHITE} />
      <circle cx="0" cy="0" r="15" fill={TUNISIA_RED} />
      <circle cx="4" cy="0" r="12" fill={TUNISIA_WHITE} />
      <polygon points={STAR_POINTS} fill={TUNISIA_RED} />
    </svg>
  );
}
