import { analyze } from '../../core/analyze.ts';
import type { SourceDocument } from '../../core/types.ts';

// Errors reach the page through the worker's "error" event.
self.addEventListener('message', ({ data }: MessageEvent<SourceDocument>) => {
  self.postMessage(analyze(data));
});
