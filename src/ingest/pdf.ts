import type { SourceDocument } from '../core/types.ts';
import { buildPdfText, type PdfTextItem } from './pdf-text.ts';
import { MAX_TEXT_LENGTH } from './text.ts';

export const MAX_PDF_BYTES = 20 * 1024 * 1024;
export const MAX_PDF_PAGES = 200;
const TIME_LIMIT = 60_000;

export type PdfProblem =
  | 'not-pdf'
  | 'too-big'
  | 'too-many-pages'
  | 'too-long'
  | 'password'
  | 'no-text'
  | 'too-slow'
  | 'reader-missing'
  | 'damaged';

export type PdfResult =
  | { ok: true; document: SourceDocument; pageCount: number; emptyPages: number[] }
  | { ok: false; reason: PdfProblem };

interface Options {
  signal: AbortSignal;
  onProgress: (page: number, pageCount: number) => void;
}

const fail = (reason: PdfProblem): PdfResult => ({ ok: false, reason });

/** PDF.js is loaded only when someone opens a PDF. The legacy build supports older browsers. */
async function loadPdfJs() {
  const [pdfjs, worker] = await Promise.all([
    import('pdfjs-dist/legacy/build/pdf.mjs'),
    import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'),
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  return pdfjs;
}

/**
 * Reads a PDF's text in this browser. Scripts, forms and links in the file are
 * never run or followed. Rejects only when cancelled.
 */
export async function readPdf(file: File, { signal, onProgress }: Options): Promise<PdfResult> {
  if (file.size > MAX_PDF_BYTES) return fail('too-big');
  const data = new Uint8Array(await file.arrayBuffer());
  signal.throwIfAborted();
  const start = new TextDecoder('latin1').decode(data.subarray(0, 1024));
  if (!start.includes('%PDF-')) return fail('not-pdf');

  const pdfjs = await loadPdfJs().catch(() => undefined);
  signal.throwIfAborted();
  if (!pdfjs) return fail('reader-missing');
  const task = pdfjs.getDocument({
    data,
    // Only text is needed, so nothing is fetched, drawn or compiled.
    enableXfa: false,
    useSystemFonts: false,
    disableFontFace: true,
    useWasm: false,
    useWorkerFetch: false,
    isOffscreenCanvasSupported: false,
    isImageDecoderSupported: false,
    verbosity: 0,
  });
  const limit = AbortSignal.timeout(TIME_LIMIT);
  const stop = () => void task.destroy();
  signal.addEventListener('abort', stop);
  limit.addEventListener('abort', stop);

  try {
    const pdf = await task.promise;
    if (pdf.numPages > MAX_PDF_PAGES) return fail('too-many-pages');
    const pages: PdfTextItem[][] = [];
    let length = 0;
    for (let number = 1; number <= pdf.numPages; number += 1) {
      onProgress(number, pdf.numPages);
      const page = await pdf.getPage(number);
      const { items } = await page.getTextContent();
      const texts: PdfTextItem[] = [];
      for (const item of items) {
        if (!('str' in item)) continue;
        const [, , , , x, y] = item.transform as number[];
        length += item.str.length;
        texts.push({
          text: item.str,
          x: x ?? 0,
          y: y ?? 0,
          width: item.width,
          height: item.height,
          endsLine: item.hasEOL,
        });
      }
      if (length > MAX_TEXT_LENGTH) return fail('too-long');
      pages.push(texts);
      page.cleanup();
    }
    const { text, pageStarts, emptyPages } = buildPdfText(pages);
    if (text.trim() === '' || emptyPages.length === pages.length) return fail('no-text');
    return {
      ok: true,
      document: { source: 'pdf', text, pageStarts },
      pageCount: pages.length,
      emptyPages,
    };
  } catch (error) {
    signal.throwIfAborted();
    if (limit.aborted) return fail('too-slow');
    return fail(
      error instanceof Error && error.name === 'PasswordException' ? 'password' : 'damaged',
    );
  } finally {
    signal.removeEventListener('abort', stop);
    limit.removeEventListener('abort', stop);
    void task.destroy();
  }
}
