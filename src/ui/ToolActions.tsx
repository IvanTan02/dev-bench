import { createContext, useContext, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

/** The app provides the element in the tool header where tools put their view switch and primary action. */
export const ToolActionsSlot = createContext<HTMLElement | null>(null);

/** Renders children in the tool header, right side (segmented view switch, one primary button). */
export function ToolActions({ children }: { children: ReactNode }) {
  const slot = useContext(ToolActionsSlot);
  return slot ? createPortal(children, slot) : null;
}
