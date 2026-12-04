/** Every logic function returns a Result instead of throwing (hard rule 6). */
export type Result<T> =
  { ok: true; value: T } | { ok: false; error: string; line?: number; column?: number };

export const ok = <T>(value: T): Result<T> => ({ ok: true, value });

export const err = <T = never>(
  error: string,
  position?: { line: number; column: number },
): Result<T> => ({ ok: false, error, ...position });
