import { useSyncExternalStore } from 'react';
import { progress } from '../../state/progress';
import { media } from '../../config/media';
import { fmtInt } from '../../lib/math';
import { MediaFrame } from '../common/MediaFrame';

export function ScoreboardPill() {
  useSyncExternalStore(progress.subscribe, progress.getVersion);
  const stats = progress.getOverallStats();
  const totalWins = stats.deviiWins + stats.botWins;
  const ratio = totalWins === 0 ? 0.5 : stats.deviiWins / totalWins;

  return (
    <div className="glass flex items-center gap-2.5 rounded-full px-2.5 py-1.5 sm:gap-3.5 sm:px-3.5">
      <div className="flex items-center gap-2">
        <MediaFrame
          item={media.portraits.devii}
          variant="portrait-devii"
          className="h-7 w-7 rounded-full border border-blush/50"
        />
        <div className="leading-tight">
          <div className="text-[10px] font-semibold tracking-[0.14em] text-blush uppercase">Devii</div>
          <div className="font-mono text-xs font-bold text-champagne">{fmtInt(stats.deviiWins)}W</div>
        </div>
      </div>

      <div className="hidden w-20 flex-col items-center gap-1 md:flex">
        <div className="font-mono text-[9px] tracking-[0.16em] text-champagne/50 uppercase">
          {fmtInt(stats.totalScore)} · {fmtInt(stats.totalBotScore)}
        </div>
        <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-gradient-to-r from-blush via-rosegold to-champagne transition-all duration-500"
            style={{ width: `${Math.round(ratio * 100)}%` }}
          />
        </div>
      </div>

      <div className="text-[10px] font-semibold tracking-[0.18em] text-champagne/40 md:hidden">VS</div>

      <div className="flex flex-row-reverse items-center gap-2 text-right">
        <MediaFrame
          item={media.portraits.ayush}
          variant="portrait-ayush"
          className="h-7 w-7 rounded-full border border-bot/45"
        />
        <div className="leading-tight">
          <div className="text-[10px] font-semibold tracking-[0.14em] text-bot uppercase">Ayush Bot</div>
          <div className="font-mono text-xs font-bold text-champagne">{fmtInt(stats.botWins)}W</div>
        </div>
      </div>
    </div>
  );
}
