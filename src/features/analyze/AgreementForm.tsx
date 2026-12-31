import { useRef, useState } from 'react';
import type { SourceDocument } from '../../core/types.ts';
import { MAX_TEXT_LENGTH, readPastedText } from '../../ingest/text.ts';
import { EXAMPLE_AGREEMENT } from './example.ts';

const format = new Intl.NumberFormat('en');

const PROBLEMS = {
  empty: 'Paste some agreement text first.',
  'too-long': `This text is over the limit of ${format.format(MAX_TEXT_LENGTH)} characters. Try pasting it in parts.`,
  'link-only':
    'This is a link, and links can’t be opened here. Open the page, copy the agreement text and paste it.',
  file: 'Files can’t be read yet. Open the document, copy its text and paste it.',
} as const;

interface Props {
  text: string;
  busy: boolean;
  failed: boolean;
  onTextChange: (text: string) => void;
  onSubmit: (document: SourceDocument) => void;
  onCancel: () => void;
}

export function AgreementForm({ text, busy, failed, onTextChange, onSubmit, onCancel }: Props) {
  const [problem, setProblem] = useState<keyof typeof PROBLEMS>();
  const input = useRef<HTMLTextAreaElement>(null);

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

  function rejectFiles(event: React.SyntheticEvent, files: FileList) {
    if (files.length === 0) return;
    event.preventDefault();
    setProblem('file');
  }

  return (
    <form
      className="card"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (!busy) submit();
      }}
    >
      <h2>
        <label htmlFor="agreement">Paste an agreement</label>
      </h2>
      <p id="agreement-hint" className="hint">
        Terms of service, privacy policies and similar documents, in English. The text is checked in
        this browser. It isn’t saved or sent over the internet.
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
          if (event.clipboardData.getData('text') === '') {
            rejectFiles(event, event.clipboardData.files);
          }
        }}
        onDrop={(event) => {
          rejectFiles(event, event.dataTransfer.files);
        }}
      />
      <p id="agreement-problem" className="problem" role="alert">
        {problem ? PROBLEMS[problem] : null}
        {failed && !problem
          ? 'The check stopped because of an error. Your text is still here, so you can try again.'
          : null}
      </p>
      <div className="actions">
        <button type="submit" className="primary" aria-disabled={busy}>
          {busy ? 'Checking…' : 'Check agreement'}
        </button>
        {busy ? (
          <button
            type="button"
            onClick={() => {
              onCancel();
              input.current?.focus();
            }}
          >
            Cancel
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              change(EXAMPLE_AGREEMENT);
              input.current?.focus();
            }}
          >
            {text.trim() === '' ? 'Use an invented example' : 'Replace with an example'}
          </button>
        )}
      </div>
      <p className="visually-hidden" role="status">
        {busy ? 'Checking the agreement' : ''}
      </p>
    </form>
  );
}
