/** Tiny toast store: lib code and tools call toast(); the app renders <Toaster/>. */
export interface ToastMessage {
  id: number;
  text: string;
  tone: 'default' | 'error';
}

type Listener = (t: ToastMessage | null) => void;
const listeners = new Set<Listener>();
let nextId = 1;
let timer: ReturnType<typeof setTimeout> | undefined;

export function toast(text: string, tone: ToastMessage['tone'] = 'default') {
  const msg = { id: nextId++, text, tone };
  listeners.forEach((l) => l(msg));
  clearTimeout(timer);
  timer = setTimeout(() => listeners.forEach((l) => l(null)), 1800);
}

export function subscribeToasts(l: Listener) {
  listeners.add(l);
  return () => void listeners.delete(l);
}
