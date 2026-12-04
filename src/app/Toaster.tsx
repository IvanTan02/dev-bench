import { useEffect, useState } from 'react';
import { Check, CircleAlert } from 'lucide-react';
import { subscribeToasts, type ToastMessage } from '@/lib/toast';
import { cx } from '@/ui';

export function Toaster() {
  const [msg, setMsg] = useState<ToastMessage | null>(null);
  const [last, setLast] = useState<ToastMessage | null>(null);
  useEffect(
    () =>
      subscribeToasts((m) => {
        setMsg(m);
        if (m) setLast(m);
      }),
    [],
  );
  const shown = msg ?? last;
  const Icon = shown?.tone === 'error' ? CircleAlert : Check;
  return (
    <div
      role="status"
      aria-live="polite"
      className={cx(
        'pointer-events-none fixed bottom-12 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-panel bg-toast py-2.5 pr-4 pl-3 text-[13px] text-on-toast shadow-popover transition-[opacity,transform] duration-200',
        msg ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0',
      )}
    >
      {shown && (
        <>
          <Icon
            size={16}
            strokeWidth={1.5}
            className={shown.tone === 'error' ? 'text-danger' : 'text-accent'}
            aria-hidden
          />
          {shown.text}
        </>
      )}
    </div>
  );
}
