import { Copy } from 'lucide-react';
import { copyText } from '@/lib/copy';
import { Button, IconButton } from './Button';

/** Every output gets one (CLAUDE.md). `text` may be a function so large output is built only on click. */
export function CopyButton({
  text,
  label = 'Copy',
  toast = 'Copied',
  showLabel = false,
}: {
  text: string | (() => string);
  label?: string;
  toast?: string;
  showLabel?: boolean;
}) {
  const onClick = () => copyText(typeof text === 'function' ? text() : text, toast);
  return showLabel ? (
    <Button icon={Copy} onClick={onClick}>
      {label}
    </Button>
  ) : (
    <IconButton icon={Copy} label={label} onClick={onClick} />
  );
}
