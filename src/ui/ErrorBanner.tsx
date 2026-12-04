import { CircleAlert } from 'lucide-react';

/** Inline error: says what happened and what to do. Include line/column when you have them. */
export function ErrorBanner({
  message,
  line,
  column,
}: {
  message: string;
  line?: number;
  column?: number;
}) {
  return (
    <div role="alert" className="flex items-start gap-2 px-5 py-3 text-[13px] text-danger">
      <CircleAlert size={16} strokeWidth={1.5} className="mt-0.5 shrink-0" aria-hidden />
      <span className="selectable">
        {message}
        {line != null && (
          <span className="text-muted">
            {' '}
            (line {line}
            {column != null && `, column ${column}`})
          </span>
        )}
      </span>
    </div>
  );
}
