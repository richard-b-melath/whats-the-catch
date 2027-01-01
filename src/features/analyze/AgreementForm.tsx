import { useEffect, useRef, useState } from 'react';
import type { SourceDocument } from '../../core/types.ts';
import { MAX_PDF_BYTES, MAX_PDF_PAGES, readPdf, type PdfProblem } from '../../ingest/pdf.ts';
import { MAX_TEXT_LENGTH, readPastedText } from '../../ingest/text.ts';
import { EXAMPLE_AGREEMENT } from './example.ts';

const format = new Intl.NumberFormat('en');

const PROBLEMS = {
  empty: 'Paste some agreement text first.',
  'too-long': `This text is over the limit of ${format.format(MAX_TEXT_LENGTH)} characters. Try pasting it in parts.`,
  'link-only':
    'This is a link, and links can’t be opened here. Open the page, copy the agreement text and paste it.',
  'one-file': 'Choose one PDF at a time.',
  'not-pdf': 'That isn’t a PDF. For other files, open the document, copy its text and paste it.',
  'too-big': `This PDF is over the limit of ${format.format(MAX_PDF_BYTES / 1024 / 1024)} MB.`,
  'too-many-pages': `This PDF has more than ${format.format(MAX_PDF_PAGES)} pages. Try splitting it, or paste the part you need.`,
  password: 'This PDF needs a password. Open it yourself, copy the text and paste it.',
  'no-text':
    'No text was found in this PDF. It’s probably a scan or a picture, which can’t be read here.',
  'too-slow': 'This PDF took too long to read. Open it yourself, copy the text and paste it.',
  'reader-missing':
    'The PDF reader couldn’t load. Check your connection, copy any text you want to keep, then reload the page.',
  damaged: 'This PDF couldn’t be read. It may be damaged. Try downloading it again.',
} as const satisfies Record<PdfProblem, string> & Record<string, string>;

/** Details about an uploaded file, shown with the report. */
export interface FileInfo {
  name: string;
  pageCount: number;
  emptyPages: number[];
}

interface Props {
  text: string;
  busy: boolean;
  failed: boolean;
  onTextChange: (text: string) => void;
  onSubmit: (document: SourceDocument, file?: FileInfo) => void;
  onCancel: () => void;
}

export function AgreementForm({
  text,
  busy: checking,
  failed,
  onTextChange,
  onSubmit,
  onCancel,
}: Props) {
  const [problem, setProblem] = useState<keyof typeof PROBLEMS>();
  const [reading, setReading] = useState<string>();
  const input = useRef<HTMLTextAreaElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const pending = useRef<AbortController>(undefined);
  const busy = checking || reading !== undefined;

  useEffect(() => () => pending.current?.abort(), []);

  function change(next: string) {
    setProblem(undefined);
    onTextChange(next);
  }

  function submit() {
    const result = readPastedText(text);
    if (result.ok) {
      setProblem(undefined);
      onSubmit(result.document);
    } else {
      setProblem(result.reason);
      input.current?.focus();
    }
  }

  async function open(files: FileList) {
    const [file] = files;
    if (busy || !file) return;
    if (files.length > 1) {
      setProblem('one-file');
      return;
    }
    const controller = new AbortController();
    pending.current = controller;
    setProblem(undefined);
    setReading('Opening the PDF…');
    try {
      const result = await readPdf(file, {
        signal: controller.signal,
        onProgress: (page, pageCount) => {
          setReading(`Reading page ${page.toString()} of ${pageCount.toString()}…`);
        },
      });
      if (controller.signal.aborted) return;
      setReading(undefined);
      if (result.ok) {
        const { document, pageCount, emptyPages } = result;
        onSubmit(document, { name: file.name, pageCount, emptyPages });
      } else {
        setProblem(result.reason);
      }
    } catch {
      if (controller.signal.aborted) return;
      setReading(undefined);
      setProblem('damaged');
    }
  }

  function cancel() {
    if (reading === undefined) onCancel();
    pending.current?.abort();
    setReading(undefined);
    input.current?.focus();
  }

  return (
    <form
      className="card"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (!busy) submit();
      }}
      onDragOver={(event) => {
        if (event.dataTransfer.types.includes('Files')) event.preventDefault();
      }}
      onDrop={(event) => {
        if (event.dataTransfer.files.length === 0) return;
        event.preventDefault();
        void open(event.dataTransfer.files);
      }}
    >
      <h2>
        <label htmlFor="agreement">Paste an agreement or choose a PDF</label>
      </h2>
      <p id="agreement-hint" className="hint">
        Terms of service, privacy policies and similar documents, in English or German. The text is
        checked in this browser. It isn’t saved or sent over the internet.
      </p>
      {/* Spell checking is off because some browsers send the text to a server for it. */}
      <textarea
        id="agreement"
        ref={input}
        value={text}
        rows={12}
        spellCheck={false}
        autoComplete="off"
        readOnly={busy}
        aria-invalid={problem !== undefined}
        aria-describedby="agreement-hint agreement-problem"
        onChange={(event) => {
          change(event.target.value);
        }}
        onPaste={(event) => {
          const { files } = event.clipboardData;
          if (event.clipboardData.getData('text') !== '' || files.length === 0) return;
          event.preventDefault();
          void open(files);
        }}
      />
      <p id="agreement-problem" className="problem" role="alert">
        {problem ? PROBLEMS[problem] : null}
        {failed && !problem && !busy
          ? 'The check stopped because of an error. Your text is still here, so you can try again.'
          : null}
      </p>
      <div className="actions">
        <button type="submit" className="primary" aria-disabled={busy}>
          {checking ? 'Checking…' : reading ? 'Reading…' : 'Check agreement'}
        </button>
        {busy ? (
          <button type="button" onClick={cancel}>
            Cancel
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={() => {
                fileInput.current?.click();
              }}
            >
              Choose a PDF
            </button>
            <button
              type="button"
              onClick={() => {
                change(EXAMPLE_AGREEMENT);
                input.current?.focus();
              }}
            >
              {text.trim() === '' ? 'Use an invented example' : 'Replace with an example'}
            </button>
          </>
        )}
      </div>
      <input
        ref={fileInput}
        type="file"
        accept="application/pdf,.pdf"
        hidden
        onChange={(event) => {
          const { files } = event.target;
          if (files) {
            void open(files);
            // Lets the same file be chosen again.
            event.target.value = '';
          }
        }}
      />
      <p className="progress" aria-hidden="true">
        {reading}
      </p>
      <p className="visually-hidden" role="status">
        {checking ? 'Checking the agreement' : reading ? 'Reading the PDF' : ''}
      </p>
    </form>
  );
}
