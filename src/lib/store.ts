import { useSyncExternalStore } from 'react';

// En liten global status utan bibliotek: reset-flödet, krisnotisen och överlämning mellan vyer.
interface UIState {
  resetOpen: boolean;
  crisisNotice: boolean;
  locked: boolean;
  prefill: Record<string, string> | null;
}

let state: UIState = { resetOpen: false, crisisNotice: false, locked: false, prefill: null };
const listeners = new Set<() => void>();

export function setUI(patch: Partial<UIState>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

export function getUI() {
  return state;
}

export function useUI<T>(sel: (s: UIState) => T): T {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => sel(state)
  );
}

