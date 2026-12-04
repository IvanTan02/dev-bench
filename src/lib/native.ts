/**
 * The ONLY module that imports @tauri-apps/* (hard rule 4).
 * Every function has a browser fallback so `npm run dev` works in a normal browser.
 */

export function isTauri(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

export async function writeClipboard(text: string): Promise<void> {
  if (isTauri()) {
    const { writeText } = await import('@tauri-apps/plugin-clipboard-manager');
    await writeText(text);
    return;
  }
  await navigator.clipboard.writeText(text);
}

export async function readClipboard(): Promise<string> {
  if (isTauri()) {
    const { readText } = await import('@tauri-apps/plugin-clipboard-manager');
    return (await readText()) ?? '';
  }
  return navigator.clipboard.readText();
}

export interface SaveOptions {
  /** Suggested file name, e.g. "users.csv". */
  fileName: string;
  contents: string;
  /** Shown in the save dialog's type list, e.g. "CSV". */
  filterName: string;
  /** Without dots, e.g. ["csv"]. */
  extensions: string[];
  mimeType: string;
}

/**
 * Saves text to a file the user picks. In the app: the native save dialog. In a browser: a
 * download. Resolves to 'saved' or 'cancelled'; rejects with a readable message on failure.
 */
export async function saveTextFile(o: SaveOptions): Promise<'saved' | 'cancelled'> {
  if (isTauri()) {
    const { invoke } = await import('@tauri-apps/api/core');
    const path = await invoke<string | null>('save_text_file', {
      fileName: o.fileName,
      contents: o.contents,
      filterName: o.filterName,
      extensions: o.extensions,
    });
    return path ? 'saved' : 'cancelled';
  }
  const url = URL.createObjectURL(new Blob([o.contents], { type: o.mimeType }));
  const a = document.createElement('a');
  a.href = url;
  a.download = o.fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return 'saved';
}
