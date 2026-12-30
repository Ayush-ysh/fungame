import { useState, useEffect } from 'react';
import type { MediaItem } from '../../config/media';
import type { GameId } from '../../types';
import { BotIcon, CrownIcon, HeartIcon, SparkleIcon } from './Icons';

export type MediaVariant = 'portrait-devii' | 'portrait-ayush' | 'cover' | 'win' | 'reel' | 'letter';

interface MediaFrameProps {
  item: MediaItem | null;
  variant: MediaVariant;
  gameId?: GameId;
  className?: string;
  accent?: string;
  objectPosition?: string;
}

export function MediaFrame({
  item,
  variant,
  gameId,
  className = '',
  accent = '#e8b4a0',
  objectPosition,
}: MediaFrameProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [item?.src]);

  const showFallback = !item || failed;
  const resolvedPosition =
    objectPosition ?? (variant === 'portrait-devii' || variant === 'portrait-ayush' ? 'center center' : 'center 22%');

  return (
    <div className={`relative overflow-hidden ${className}`}>
      {!showFallback && item.kind === 'video' ? (
        <video
          src={item.src}
          poster={item.poster}
          autoPlay
          loop
          muted
          playsInline
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
          style={{ objectPosition: resolvedPosition }}
        />
      ) : !showFallback ? (
        <img
          src={item.src}
          alt={item.alt ?? ''}
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
          style={{ objectPosition: resolvedPosition }}
          draggable={false}
        />
      ) : (
        <FallbackArt variant={variant} gameId={gameId} accent={accent} />
      )}
    </div>
  );
}

function FallbackArt({ variant, gameId, accent }: { variant: MediaVariant; gameId?: GameId; accent: string }) {
  if (variant === 'portrait-devii') {
    return (
      <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#6b1831] via-[#3a0f1c] to-[#1a070d]">
        <span className="font-display text-sm font-bold tracking-wider text-champagne">D</span>
      </div>
    );
  }

  if (variant === 'portrait-ayush') {
    return (
      <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#14374a] via-[#121e2b] to-[#0c0d14]">
        <BotIcon size={16} className="text-bot" />
      </div>
    );
  }

  if (variant === 'cover') {
    return <CoverArtwork gameId={gameId ?? 'rhythm'} accent={accent} />;
  }

  if (variant === 'win') {
    return (
      <div
        className="relative flex h-full w-full items-center justify-center overflow-hidden"
        style={{
          background: `radial-gradient(circle at 50% 35%, ${accent}38 0%, rgba(58,15,28,0.85) 55%, rgba(18,6,9,0.98) 100%)`,
        }}
      >
        <div
          className="pointer-events-none absolute inset-0 opacity-25"
          style={{
            backgroundImage:
              'radial-gradient(circle at 20% 25%, #f7e7ce 1px, transparent 1.5px), radial-gradient(circle at 80% 30%, #ff6f91 1.5px, transparent 2px), radial-gradient(circle at 70% 78%, #e8b4a0 1px, transparent 1.5px), radial-gradient(circle at 28% 72%, #f7e7ce 1.2px, transparent 1.8px)',
          }}
        />
        <div className="relative flex flex-col items-center gap-1.5">
          <div
            className="animate-float flex h-16 w-16 items-center justify-center rounded-full border border-champagne/30"
            style={{ background: `radial-gradient(circle, ${accent}45, rgba(18,6,9,0.4))` }}
          >
            <CrownIcon size={30} className="text-champagne" />
          </div>
          <span className="font-mono text-[10px] tracking-[0.28em] text-champagne/65 uppercase">Victory</span>
        </div>
      </div>
    );
  }

  if (variant === 'reel') {
    return (
      <div className="relative flex h-full w-full items-center justify-center overflow-hidden bg-gradient-to-br from-[#3a0f1c] via-[#1c0a10] to-[#120609]">
        <svg className="absolute inset-0 h-full w-full opacity-45" viewBox="0 0 400 220" preserveAspectRatio="xMidYMid slice">
          <defs>
            <radialGradient id="reelGlow" cx="50%" cy="55%" r="55%">
              <stop offset="0%" stopColor="#ff6f91" stopOpacity="0.45" />
              <stop offset="55%" stopColor="#e8b4a0" stopOpacity="0.14" />
              <stop offset="100%" stopColor="#120609" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="400" height="220" fill="url(#reelGlow)" />
          {[
            [68, 160, 12],
            [116, 128, 10],
            [200, 96, 15],
            [284, 134, 11],
            [334, 168, 10],
          ].map(([x, y, s], i) => (
            <g key={i} transform={`translate(${x},${y})`}>
              <ellipse cx="0" cy="0" rx={s * 0.72} ry={s} fill="#ffbf78" opacity="0.72" />
              <ellipse cx="0" cy={s * 0.25} rx={s * 0.3} ry={s * 0.42} fill="#fff3d1" />
            </g>
          ))}
        </svg>
        <div className="relative flex flex-col items-center gap-2 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full border border-champagne/35 bg-velvet/55">
            <SparkleIcon size={22} className="text-champagne" />
          </div>
          <p className="font-mono text-[10px] tracking-[0.24em] text-champagne/70 uppercase">
            Highlight Reel · /assets/video/finale.mp4
          </p>
        </div>
      </div>
    );
  }

  // letter fallback
  return (
    <div className="relative flex h-full w-full items-center justify-center bg-gradient-to-br from-[#4d1424] via-[#2b0b15] to-[#1a070d]">
      <div className="absolute inset-3 rounded-lg border border-champagne/20" />
      <div className="relative flex flex-col items-center gap-1.5">
        <HeartIcon size={28} className="text-blush" />
        <span className="font-display text-lg italic text-champagne/90">D &amp; A</span>
      </div>
    </div>
  );
}

function CoverArtwork({ gameId, accent }: { gameId: GameId; accent: string }) {
  return (
    <div
      className="relative h-full w-full overflow-hidden"
      style={{
        background: `radial-gradient(circle at 50% 30%, ${accent}30 0%, #240912 58%, #120609 100%)`,
      }}
    >
      {gameId === 'rhythm' && (
        <svg className="h-full w-full" viewBox="0 0 360 210" preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id="laneG" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ff6f91" stopOpacity="0" />
              <stop offset="100%" stopColor="#ff6f91" stopOpacity="0.28" />
            </linearGradient>
          </defs>
          <polygon points="120,0 240,0 320,210 40,210" fill="url(#laneG)" />
          {[0.25, 0.5, 0.75].map((t) => (
            <line key={t} x1={120 + 120 * t} y1="0" x2={40 + 280 * t} y2="210" stroke="#f7e7ce" strokeOpacity="0.16" />
          ))}
          <line x1="56" y1="168" x2="304" y2="168" stroke="#f7e7ce" strokeWidth="2.5" strokeOpacity="0.8" />
          <rect x="112" y="54" width="44" height="12" rx="4" fill="#ff6f91" />
          <rect x="180" y="96" width="52" height="14" rx="4" fill="#f7e7ce" />
          <rect x="180" y="42" width="12" height="58" rx="6" fill="#e8b4a0" opacity="0.65" />
          <rect x="82" y="132" width="58" height="15" rx="4" fill="#e8b4a0" />
          <rect x="216" y="132" width="58" height="15" rx="4" fill="#ff6f91" />
          <line x1="140" y1="139" x2="216" y2="139" stroke="#f7e7ce" strokeWidth="2" strokeDasharray="4 4" />
        </svg>
      )}
      {gameId === 'prism' && (
        <svg className="h-full w-full" viewBox="0 0 360 210" preserveAspectRatio="xMidYMid slice">
          <polyline
            points="42,158 148,54 272,118 222,172 316,66"
            fill="none"
            stroke="#f7e7ce"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <polyline
            points="42,158 148,54 272,118 222,172 316,66"
            fill="none"
            stroke="#ff6f91"
            strokeWidth="9"
            strokeOpacity="0.22"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <line x1="122" y1="48" x2="176" y2="62" stroke="#e8b4a0" strokeWidth="5" strokeLinecap="round" />
          <line x1="278" y1="92" x2="266" y2="148" stroke="#e8b4a0" strokeWidth="5" strokeLinecap="round" />
          <polygon points="316,52 329,66 316,80 303,66" fill="#ff6f91" stroke="#f7e7ce" strokeWidth="1.5" />
          <circle cx="42" cy="158" r="10" fill="#f7e7ce" opacity="0.9" />
          <circle cx="222" cy="172" r="14" fill="none" stroke="#7fd1ff" strokeWidth="2.5" strokeDasharray="5 3" />
        </svg>
      )}
      {gameId === 'tug' && (
        <svg className="h-full w-full" viewBox="0 0 360 210" preserveAspectRatio="xMidYMid slice">
          <line x1="36" y1="108" x2="324" y2="108" stroke="#e8b4a0" strokeWidth="3" strokeOpacity="0.65" />
          <circle cx="180" cy="108" r="58" fill="none" stroke="#d9a86c" strokeOpacity="0.3" strokeWidth="1.5" />
          <circle cx="180" cy="108" r="38" fill="none" stroke="#f7e7ce" strokeOpacity="0.55" strokeWidth="2.2" strokeDasharray="8 5" />
          <path d="M160 116 L165 88 L173 102 L180 82 L187 102 L195 88 L200 116 Z" fill="#f7e7ce" stroke="#d9a86c" strokeWidth="1.5" />
          <circle cx="44" cy="108" r="16" fill="#ff6f91" fillOpacity="0.28" stroke="#ff6f91" strokeWidth="2" />
          <circle cx="316" cy="108" r="16" fill="#7fd1ff" fillOpacity="0.24" stroke="#7fd1ff" strokeWidth="2" />
        </svg>
      )}
      {gameId === 'signal' && (
        <svg className="h-full w-full" viewBox="0 0 360 210" preserveAspectRatio="xMidYMid slice">
          <circle cx="180" cy="108" r="76" fill="none" stroke="#f7e7ce" strokeOpacity="0.18" />
          <circle cx="180" cy="108" r="52" fill="none" stroke="#f7e7ce" strokeOpacity="0.28" />
          <circle cx="180" cy="108" r="28" fill="none" stroke="#e8b4a0" strokeOpacity="0.36" />
          <path d="M180 108 L234 54" stroke="#f7e7ce" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M180 32 A76 76 0 0 1 250 78" fill="none" stroke="#ff6f91" strokeWidth="5" strokeLinecap="round" opacity="0.85" />
          <path
            d="M40 162 Q 75 138 110 162 T 180 162 T 250 162 T 320 162"
            fill="none"
            stroke="#e8b4a0"
            strokeWidth="1.8"
            strokeOpacity="0.65"
          />
          <circle cx="180" cy="108" r="4" fill="#f7e7ce" />
        </svg>
      )}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#120609]/85 via-transparent to-transparent" />
    </div>
  );
}
