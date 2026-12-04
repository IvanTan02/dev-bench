import { useEffect, useRef } from 'react';
import { Trash2 } from 'lucide-react';
import { Button, Segmented } from '@/ui';
import { appKey, clearAll, defaultStore, suspendWrites } from '@/lib/storage';
import type { ThemePref } from './prefs';

export function SettingsDialog({
  open,
  onClose,
  theme,
  onTheme,
}: {
  open: boolean;
  onClose: () => void;
  theme: ThemePref;
  onTheme: (t: ThemePref) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const clearSaved = () => {
    clearAll(defaultStore(), [appKey('theme')]);
    suspendWrites(); // stop open tools from writing their state back while we reload
    window.location.reload();
  };

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      aria-label="Settings"
      className="m-auto w-[min(440px,92vw)] rounded-panel border border-border-strong bg-surface p-6 text-fg shadow-popover backdrop:bg-overlay"
    >
      <h2 className="m-0 mb-2 font-display text-[17px] leading-6 font-semibold tracking-[-0.02em]">
        Settings
      </h2>
      <div className="flex items-center justify-between gap-4 border-b border-border py-3.5">
        <span>Appearance</span>
        <Segmented
          label="Appearance"
          value={theme}
          onChange={onTheme}
          options={[
            { value: 'system', label: 'System' },
            { value: 'light', label: 'Light' },
            { value: 'dark', label: 'Dark' },
          ]}
        />
      </div>
      <div className="flex items-center justify-between gap-4 border-b border-border py-3.5">
        <div>
          <div>Saved inputs</div>
          <div className="text-[12px] text-muted">
            Clears every tool's saved input and your pins.
          </div>
        </div>
        <Button icon={Trash2} onClick={clearSaved}>
          Clear saved data
        </Button>
      </div>
      <p className="mt-3.5 mb-0 text-[12.5px] text-muted">
        DevBench works offline. Nothing you paste leaves this Mac.
      </p>
      <div className="flex justify-end pt-4">
        <Button variant="primary" onClick={onClose} autoFocus>
          Done
        </Button>
      </div>
    </dialog>
  );
}
