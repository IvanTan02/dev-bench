import { err, ok, type Result } from '@/lib/result';

// Pure functions only: no React, DOM or Tauri. Pass time (`now`) and randomness (`rng`) in.

export interface TextStats {
  lines: number;
  words: number;
  characters: number;
}

export const MAX_INPUT = 5 * 1024 * 1024;

export function textStats(input: string): Result<TextStats> {
  if (input.length > MAX_INPUT) return err('Input is larger than 5 MB. Paste a smaller sample.');
  return ok({
    lines: input === '' ? 0 : input.split(/\r\n|\r|\n/).length,
    words: input.trim() === '' ? 0 : input.trim().split(/\s+/).length,
    characters: [...input].length,
  });
}
