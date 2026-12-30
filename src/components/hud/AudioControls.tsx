import { useSyncExternalStore } from 'react';
import { sfx } from '../../audio/sfx';
import { MusicIcon, SoundOffIcon, SoundOnIcon } from '../common/Icons';

export function AudioControls({ compact = false }: { compact?: boolean }) {
  useSyncExternalStore(sfx.subscribe, sfx.getVersion);

  const btn = compact
    ? 'glass flex h-9 w-9 items-center justify-center rounded-full text-champagne/85 transition hover:border-champagne/35 hover:text-champagne'
    : 'glass flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-medium tracking-wider text-champagne/85 uppercase transition hover:border-champagne/35 hover:text-champagne';

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={() => {
          sfx.toggleSfx();
          if (sfx.sfxOn) sfx.click();
        }}
        title={sfx.sfxOn ? 'Mute sound effects' : 'Unmute sound effects'}
        aria-label={sfx.sfxOn ? 'Mute sound effects' : 'Unmute sound effects'}
        className={btn}
      >
        {sfx.sfxOn ? <SoundOnIcon size={16} /> : <SoundOffIcon size={16} className="text-blush" />}
        {!compact && <span className="hidden sm:inline">{sfx.sfxOn ? 'SFX' : 'Muted'}</span>}
      </button>
      <button
        type="button"
        onClick={() => {
          sfx.unlock();
          sfx.toggleMusic();
        }}
        title={sfx.musicOn ? 'Mute music track' : 'Unmute music track'}
        aria-label={sfx.musicOn ? 'Mute music track' : 'Unmute music track'}
        className={`${btn} ${!sfx.musicOn ? 'opacity-55' : ''}`}
      >
        <MusicIcon size={15} className={sfx.musicOn ? 'text-rosegold' : 'text-champagne/50'} />
        {!compact && <span className="hidden sm:inline">{sfx.musicOn ? 'BGM' : 'Off'}</span>}
      </button>
    </div>
  );
}
