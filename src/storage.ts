import type { Progress } from './types';

const KEY = 'petualangan-prima-3d.v1';

export const defaultProgress = (): Progress => ({
  name: '', charId: 'penjelajah', coins: 0, stars: {}, bestSurvive: 0, muted: false, played: false,
});

export function loadProgress(): Progress {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...defaultProgress(), ...JSON.parse(raw) } : defaultProgress();
  } catch { return defaultProgress(); }
}

export function saveProgress(p: Progress) {
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* abaikan */ }
}
