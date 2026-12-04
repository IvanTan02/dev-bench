/** True on macOS. DevBench binds ⌘ shortcuts there and Ctrl elsewhere (future Windows/Linux builds). */
export const isMac =
  typeof navigator !== 'undefined' &&
  /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

/** The platform's primary modifier was held (⌘ on macOS, Ctrl elsewhere). */
export const hasMod = (e: { metaKey: boolean; ctrlKey: boolean }) =>
  isMac ? e.metaKey : e.ctrlKey;

export const modLabel = isMac ? '⌘' : 'Ctrl+';
