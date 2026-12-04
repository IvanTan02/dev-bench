/**
 * A searchable pane. Tools register targets with useFindTargets(); the app's find bar
 * searches every registered target, in registration order.
 */
export interface FindTarget {
  /** Runs the search and highlights all matches. Returns the match count. */
  search(query: string): number;
  /** Marks match `index` (0-based, local to this target) as current and scrolls it into view. */
  select(index: number): void;
  /** Removes all highlights. */
  clear(): void;
  /** Optional: call `onChange` when the content changes so the find bar can search again. */
  subscribe?(onChange: () => void): () => void;
}
