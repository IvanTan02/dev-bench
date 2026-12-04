import { writeClipboard } from './native';
import { toast } from './toast';

/** Copies text and confirms with a toast. Never throws. */
export async function copyText(text: string, label = 'Copied') {
  try {
    await writeClipboard(text);
    toast(label);
  } catch {
    toast("Couldn't copy. Select the text and press ⌘C.", 'error');
  }
}
