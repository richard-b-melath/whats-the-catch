import type { Report, SourceDocument } from '../../core/types.ts';

interface Handlers {
  onReport: (report: Report) => void;
  onError: () => void;
}

/** Runs the analysis in the background. Returns a function that cancels it. */
export function runAnalysis(document: SourceDocument, handlers: Handlers): () => void {
  const worker = new Worker(new URL('./analysis.worker.ts', import.meta.url), { type: 'module' });
  const stop = () => {
    worker.terminate();
  };
  worker.addEventListener('message', ({ data }: MessageEvent<Report>) => {
    stop();
    handlers.onReport(data);
  });
  worker.addEventListener('error', (event) => {
    event.preventDefault();
    stop();
    handlers.onError();
  });
  worker.postMessage(document);
  return stop;
}
