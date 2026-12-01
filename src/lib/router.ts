import { useSyncExternalStore } from 'react';

// Hash-routing: fungerar offline, i en mapp på GitHub Pages och med Androids bakåtknapp.
function current(): string {
  const h = window.location.hash.replace(/^#/, '');
  return h || '/idag';
}

function subscribe(cb: () => void) {
  window.addEventListener('hashchange', cb);
  return () => window.removeEventListener('hashchange', cb);
}

export function useRoute(): { path: string; parts: string[]; query: URLSearchParams } {
  const full = useSyncExternalStore(subscribe, current, current);
  const [path, qs = ''] = full.split('?');
  return { path, parts: path.split('/').filter(Boolean), query: new URLSearchParams(qs) };
}

// Hur många steg in i appen vi har navigerat, så att "tillbaka" aldrig lämnar appen av misstag.
let depth = 0;
window.addEventListener('popstate', () => {
  depth = Math.max(0, depth - 1);
});

export function go(path: string, opts: { replace?: boolean } = {}) {
  if (current() === path) return;
  if (opts.replace) {
    history.replaceState(null, '', '#' + path);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  } else {
    depth++;
    window.location.hash = path;
  }
}

export function back(fallback = '/idag') {
  if (depth > 0) history.back();
  else go(fallback, { replace: true });
}
