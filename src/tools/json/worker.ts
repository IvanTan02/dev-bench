/// <reference lib="webworker" />
import { analyze, type Indent } from './logic';

export interface AnalyzeRequest {
  id: number;
  input: string;
  indent: Indent;
  sortKeys: boolean;
}

// Runs the parser off the main thread so large pastes never freeze the UI.
self.onmessage = (e: MessageEvent<AnalyzeRequest>) => {
  const { id, input, indent, sortKeys } = e.data;
  self.postMessage({ id, result: analyze(input, indent, sortKeys) });
};
