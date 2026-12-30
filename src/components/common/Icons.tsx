import type { SVGProps } from 'react';
import type { GameId } from '../../types';

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

const base = (size: number, props: SVGProps<SVGSVGElement>): SVGProps<SVGSVGElement> => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
  ...props,
});

export function CrownIcon({ size = 20, ...p }: IconProps) {
  return (
    <svg {...base(size, p)}>
      <path d="M3 18L4.5 7.5L9.5 12L12 5.5L14.5 12L19.5 7.5L21 18H3Z" fill="currentColor" fillOpacity="0.18" />
      <path d="M4 21H20" />
    </svg>
  );
}

export function SoundOnIcon({ size = 18, ...p }: IconProps) {
  return (
    <svg {...base(size, p)}>
      <path d="M11 5L6 9H3V15H6L11 19V5Z" fill="currentColor" fillOpacity="0.15" />
      <path d="M15.5 8.5C16.7 9.7 16.7 14.3 15.5 15.5" />
      <path d="M18.8 5.8C21.7 8.7 21.7 15.3 18.8 18.2" />
    </svg>
  );
}

export function SoundOffIcon({ size = 18, ...p }: IconProps) {
  return (
    <svg {...base(size, p)}>
      <path d="M11 5L6 9H3V15H6L11 19V5Z" />
      <path d="M21 9L15 15M15 9L21 15" />
    </svg>
  );
}

export function MusicIcon({ size = 18, ...p }: IconProps) {
  return (
    <svg {...base(size, p)}>
      <path d="M9 18V6L20 4V16" />
      <circle cx="6.5" cy="18" r="2.5" />
      <circle cx="17.5" cy="16" r="2.5" />
    </svg>
  );
}

export function TrophyIcon({ size = 18, ...p }: IconProps) {
  return (
    <svg {...base(size, p)}>
      <path d="M7 4H17V10C17 12.8 14.8 15 12 15C9.2 15 7 12.8 7 10V4Z" fill="currentColor" fillOpacity="0.15" />
      <path d="M7 6H4C4 9 5.5 10.5 7 10.5M17 6H20C20 9 18.5 10.5 17 10.5" />
      <path d="M12 15V19M8.5 20H15.5" />
    </svg>
  );
}

export function LockIcon({ size = 16, ...p }: IconProps) {
  return (
    <svg {...base(size, p)}>
      <rect x="5" y="11" width="14" height="9" rx="2.5" fill="currentColor" fillOpacity="0.12" />
      <path d="M8 11V8C8 5.8 9.8 4 12 4C14.2 4 16 5.8 16 8V11" />
    </svg>
  );
}

export function PlayIcon({ size = 16, ...p }: IconProps) {
  return (
    <svg {...base(size, p)}>
      <path d="M7 5L19 12L7 19V5Z" fill="currentColor" />
    </svg>
  );
}

export function RestartIcon({ size = 17, ...p }: IconProps) {
  return (
    <svg {...base(size, p)}>
      <path d="M4 12A8 8 0 1 1 6.3 17.7" />
      <path d="M4 7V12H9" />
    </svg>
  );
}

export function BackIcon({ size = 18, ...p }: IconProps) {
  return (
    <svg {...base(size, p)}>
      <path d="M15 5L8 12L15 19" />
    </svg>
  );
}

export function SparkleIcon({ size = 18, ...p }: IconProps) {
  return (
    <svg {...base(size, p)}>
      <path d="M12 2L14.2 9.2L21.5 12L14.2 14.8L12 22L9.8 14.8L2.5 12L9.8 9.2L12 2Z" fill="currentColor" fillOpacity="0.2" />
    </svg>
  );
}

export function HeartIcon({ size = 18, ...p }: IconProps) {
  return (
    <svg {...base(size, p)}>
      <path
        d="M12 20.5C12 20.5 4 15.2 4 9.2C4 6.5 6.1 4.5 8.6 4.5C10.2 4.5 11.4 5.4 12 6.6C12.6 5.4 13.8 4.5 15.4 4.5C17.9 4.5 20 6.5 20 9.2C20 15.2 12 20.5 12 20.5Z"
        fill="currentColor"
        fillOpacity="0.22"
      />
    </svg>
  );
}

export function FlowerIcon({ size = 18, ...p }: IconProps) {
  return (
    <svg {...base(size, p)}>
      <path
        d="M12 5.2C13.6 5.2 14.5 6.6 14 8.2C15.5 7.4 17.3 8 17.8 9.6C18.3 11.2 17.1 12.6 15.5 12.7C16.8 13.9 16.6 15.8 15.2 16.7C13.8 17.6 12.3 16.8 12 15.3C11.7 16.8 10.2 17.6 8.8 16.7C7.4 15.8 7.2 13.9 8.5 12.7C6.9 12.6 5.7 11.2 6.2 9.6C6.7 8 8.5 7.4 10 8.2C9.5 6.6 10.4 5.2 12 5.2Z"
        fill="currentColor"
        fillOpacity="0.2"
      />
      <circle cx="12" cy="11.6" r="1.7" fill="currentColor" stroke="none" />
      <path d="M12 16.8V21" strokeWidth="1.6" />
    </svg>
  );
}

export function ChevronLeftIcon({ size = 22, ...p }: IconProps) {
  return (
    <svg {...base(size, p)}>
      <path d="M15 6L9 12L15 18" />
    </svg>
  );
}

export function ChevronRightIcon({ size = 22, ...p }: IconProps) {
  return (
    <svg {...base(size, p)}>
      <path d="M9 6L15 12L9 18" />
    </svg>
  );
}

export function SettingsIcon({ size = 18, ...p }: IconProps) {
  return (
    <svg {...base(size, p)}>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
    </svg>
  );
}

export function BotIcon({ size = 18, ...p }: IconProps) {
  return (
    <svg {...base(size, p)}>
      <rect x="4" y="8" width="16" height="12" rx="3.5" fill="currentColor" fillOpacity="0.16" />
      <path d="M12 4V8M9 13H9.01M15 13H15.01M9 17H15" strokeWidth="2.1" />
    </svg>
  );
}

export function CheckIcon({ size = 16, ...p }: IconProps) {
  return (
    <svg {...base(size, p)}>
      <path d="M5 12.5L10 17.5L19 7" strokeWidth="2.4" />
    </svg>
  );
}

export function RhythmEmblem({ size = 28, ...p }: IconProps) {
  return (
    <svg {...base(size, p)}>
      <rect x="3" y="10" width="3" height="8" rx="1.5" fill="currentColor" fillOpacity="0.5" />
      <rect x="8.5" y="4" width="3" height="16" rx="1.5" fill="currentColor" />
      <rect x="14" y="7" width="3" height="12" rx="1.5" fill="currentColor" fillOpacity="0.8" />
      <rect x="19.5" y="11" width="3" height="6" rx="1.5" fill="currentColor" fillOpacity="0.45" />
    </svg>
  );
}

export function PrismEmblem({ size = 28, ...p }: IconProps) {
  return (
    <svg {...base(size, p)}>
      <polygon points="12,3 21,19 3,19" fill="currentColor" fillOpacity="0.16" />
      <path d="M2 14L10 12.5L16.5 9L22 7" strokeWidth="1.6" />
      <path d="M10 12.5L17 16.5L22 17.5" strokeOpacity="0.65" strokeWidth="1.4" />
    </svg>
  );
}

export function TugEmblem({ size = 28, ...p }: IconProps) {
  return (
    <svg {...base(size, p)}>
      <path d="M2 14H22" strokeWidth="2" strokeDasharray="2 2.5" />
      <path d="M8.5 14L9.5 8.5L12 11L14.5 8.5L15.5 14H8.5Z" fill="currentColor" />
      <circle cx="4" cy="14" r="2.2" fill="#ff6f91" stroke="none" />
      <circle cx="20" cy="14" r="2.2" fill="#7fd1ff" stroke="none" />
    </svg>
  );
}

export function SignalEmblem({ size = 28, ...p }: IconProps) {
  return (
    <svg {...base(size, p)}>
      <circle cx="12" cy="12" r="9" strokeOpacity="0.4" />
      <circle cx="12" cy="12" r="5" strokeOpacity="0.7" />
      <path d="M12 12L18.5 6.5" strokeWidth="2" />
      <circle cx="12" cy="12" r="1.8" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function GameEmblem({ id, size = 26, className = '' }: { id: GameId; size?: number; className?: string }) {
  switch (id) {
    case 'rhythm':
      return <RhythmEmblem size={size} className={className} />;
    case 'prism':
      return <PrismEmblem size={size} className={className} />;
    case 'tug':
      return <TugEmblem size={size} className={className} />;
    case 'signal':
      return <SignalEmblem size={size} className={className} />;
  }
}
