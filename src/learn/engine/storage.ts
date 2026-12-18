// ── Progress storage (this browser only, for now) ───────────────────────────
//
// Progress lives in localStorage, one entry per pack. Export/import moves it
// between devices until there is a synced account.

import { emptyProgress } from './scheduler';
import { PackProgress } from './types';

const key = (packId: string) => `learn:v1:${packId}`;

export const loadProgress = (packId: string): PackProgress => {
    try {
        const raw = window.localStorage.getItem(key(packId));
        if (!raw) return emptyProgress();
        const p = JSON.parse(raw) as PackProgress;
        return p && p.version === 1 && p.cards ? { ...emptyProgress(), ...p } : emptyProgress();
    } catch {
        return emptyProgress();
    }
};

export const saveProgress = (packId: string, p: PackProgress) => {
    try {
        window.localStorage.setItem(key(packId), JSON.stringify(p));
    } catch {
        // Private mode or storage full: the session still works, it just won't persist.
    }
};

export const resetProgress = (packId: string) => {
    try {
        window.localStorage.removeItem(key(packId));
    } catch {
        /* ignore */
    }
};
