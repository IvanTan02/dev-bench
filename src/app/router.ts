import { useSyncExternalStore } from 'react';
import { parseHash, toolHash, type Route } from './route';

const subscribe = (cb: () => void) => {
  window.addEventListener('hashchange', cb);
  return () => window.removeEventListener('hashchange', cb);
};
const getHash = () => window.location.hash;

export function useRoute(): Route {
  return parseHash(useSyncExternalStore(subscribe, getHash));
}

export function openTool(id: string) {
  const h = toolHash(id);
  if (window.location.hash !== h) window.location.hash = h;
}
