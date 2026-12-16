import { useCallback, useEffect, useState } from 'react';

/** Small device-level preferences. Kept in this browser, not on the account. */
export interface Prefs {
  /** Load pictures in chat without a tap. */
  autoMedia: boolean;
  /** Play a soft tone when a new message arrives in the open room. */
  sounds: boolean;
  /** Show the last message line on each chat row. */
  previews: boolean;
}

const KEY = 'hush-prefs';
const EVENT = 'hush-prefs-change';

export const DEFAULT_PREFS: Prefs = {
  autoMedia: true,
  sounds: true,
  previews: true,
};

export function loadPrefs(): Prefs {
  if (typeof localStorage === 'undefined') return DEFAULT_PREFS;
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<Prefs>;
    return {
      autoMedia: parsed.autoMedia !== false,
      sounds: parsed.sounds !== false,
      previews: parsed.previews !== false,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function savePrefs(next: Prefs) {
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* private mode: keep the change for this visit only */
  }
  window.dispatchEvent(new Event(EVENT));
}

export function usePrefs(): [Prefs, (patch: Partial<Prefs>) => void] {
  const [prefs, setPrefs] = useState<Prefs>(() => loadPrefs());

  useEffect(() => {
    const sync = () => setPrefs(loadPrefs());
    window.addEventListener(EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const update = useCallback((patch: Partial<Prefs>) => {
    savePrefs({ ...loadPrefs(), ...patch });
  }, []);

  return [prefs, update];
}

/** One short, gentle two-note ping. Never throws. */
export function playPing() {
  try {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    const ctx = new Ctor();
    const notes = [660, 880];
    notes.forEach((freq, index) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = ctx.currentTime + index * 0.11;
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.08, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.16);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.18);
    });
    window.setTimeout(() => void ctx.close().catch(() => undefined), 700);
  } catch {
    /* sound is optional */
  }
}
