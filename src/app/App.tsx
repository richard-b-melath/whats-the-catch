import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { Report, SourceDocument } from '../core/types.ts';
import { AgreementForm, type FileInfo } from '../features/analyze/AgreementForm.tsx';
import { runAnalysis } from '../features/analyze/runAnalysis.ts';
import { AiOptions } from '../features/explain/AiOptions.tsx';
import { useAi } from '../features/explain/useAi.ts';
import { ReportView } from '../features/report/ReportView.tsx';
import { PrivacyNotice } from './PrivacyNotice.tsx';
import { applyTheme, saveTheme, type Theme } from './theme.ts';

type State =
  | { step: 'form' | 'checking' | 'failed' }
  | { step: 'report'; document: SourceDocument; report: Report; file: FileInfo | undefined };

export function App({ initialTheme }: { initialTheme: Theme }) {
  const [theme, setTheme] = useState(initialTheme);
  // The agreement lives only in memory and is gone when the page closes.
  const [text, setText] = useState('');
  const [state, setState] = useState<State>({ step: 'form' });
  const ai = useAi();
  const cancel = useRef<() => void>(undefined);

  function changeText(next: string) {
    setText(next);
    setState({ step: 'form' });
  }

  function check(document: SourceDocument, file?: FileInfo) {
    // Keeps a PDF's text available for editing or trying again.
    setText(document.text);
    setState({ step: 'checking' });
    cancel.current = runAnalysis(document, {
      onReport: (report) => {
        setState({ step: 'report', document, report, file });
      },
      onError: () => {
        setState({ step: 'failed' });
      },
    });
  }

  function returnToForm() {
    flushSync(() => {
      setState({ step: 'form' });
    });
    document.getElementById('agreement')?.focus();
  }

  function changeTheme(dark: boolean) {
    const next = dark ? 'dark' : 'light';
    setTheme(next);
    applyTheme(next);
    saveTheme(next);
  }

  return (
    <div className="container">
      <header>
        <label className="theme-switch">
          Dark mode
          <input
            type="checkbox"
            role="switch"
            checked={theme === 'dark'}
            onChange={(event) => {
              changeTheme(event.target.checked);
            }}
          />
        </label>
        <h1 className="logo">What’s the Catch?</h1>
        <p className="subtitle">Know what you’re saying yes to.</p>
      </header>

      <main>
        {state.step === 'report' ? (
          <ReportView
            document={state.document}
            report={state.report}
            file={state.file}
            ai={ai}
            onEdit={() => {
              returnToForm();
            }}
            onRestart={() => {
              setText('');
              returnToForm();
            }}
          />
        ) : (
          <>
            <AgreementForm
              text={text}
              busy={state.step === 'checking'}
              failed={state.step === 'failed'}
              onTextChange={changeText}
              onSubmit={check}
              onCancel={() => {
                cancel.current?.();
                setState({ step: 'form' });
              }}
            />
            <section className="card" aria-label="AI options">
              <AiOptions ai={ai} />
            </section>
          </>
        )}
      </main>

      <footer>
        <p>This tool provides information, not legal advice.</p>
        <PrivacyNotice />
      </footer>
    </div>
  );
}
