import { useCallback, useEffect, useRef, useState } from 'react';
import { looksLikeAgreement } from '../core/document/agreement.ts';
import { groupFindings, type FindingGroup } from '../core/rules/group.ts';
import * as summary from '../core/summary/summary.ts';
import type { Report, SourceDocument } from '../core/types.ts';
import { runAnalysis } from '../features/analyze/runAnalysis.ts';
import { readPastedText } from '../ingest/text.ts';
import { createOllama } from '../providers/ollama.ts';
import { ProviderError, type ProviderProblem } from '../providers/types.ts';
import { allowOllama } from './allowOllama.ts';
import type { ScanMessage } from './messages.ts';
import { scanPage, type PageContent } from './page.ts';

export type AiProgress =
  | { step: 'connecting' | 'summarising' | 'done' | 'stopped' }
  | { step: 'reading'; part: number; parts: number }
  | { step: 'error'; problem: ProviderProblem };

export type ScanState =
  | { step: 'scanning' | 'unreadable' | 'too-long' | 'failed' | 'moved' }
  | { step: 'not-terms'; page: PageContent }
  | {
      step: 'result';
      page: PageContent;
      document: SourceDocument;
      groups: FindingGroup[];
      summary: string | undefined;
      points: summary.AiPoint[];
      /** Parts of the page the AI failed on. */
      skipped: number;
      ai: AiProgress;
    };

const check = (document: SourceDocument, signal: AbortSignal) =>
  new Promise<Report>((resolve, reject) => {
    const stop = runAnalysis(document, {
      onReport: resolve,
      onError: () => {
        reject(new Error('The check failed'));
      },
    });
    signal.addEventListener('abort', stop);
  });

export function useScan(tabId: number) {
  const [state, setState] = useState<ScanState>({ step: 'scanning' });
  const [models, setModels] = useState<string[]>([]);
  const [model, setModel] = useState<string>();
  const current = useRef<AbortController>(undefined);

  const scan = useCallback(
    async (chosen?: string, force = false) => {
      current.current?.abort();
      const controller = new AbortController();
      const { signal } = controller;
      current.current = controller;
      const update = (next: ScanState) => {
        if (!signal.aborted) setState(next);
      };
      update({ step: 'scanning' });

      const page = await scanPage(tabId);
      if (!page) {
        update({ step: 'unreadable' });
        return;
      }
      const intake = readPastedText(page.text);
      if (!intake.ok && intake.reason === 'too-long') {
        update({ step: 'too-long' });
        return;
      }
      if (!intake.ok || (!force && !looksLikeAgreement(page.text))) {
        update({ step: 'not-terms', page });
        return;
      }

      const { document } = intake;
      let report: Report;
      try {
        report = await check(document, signal);
      } catch {
        update({ step: 'failed' });
        return;
      }
      const groups = groupFindings(report.findings);
      let result = {
        step: 'result' as const,
        page,
        document,
        groups,
        summary: undefined as string | undefined,
        points: [] as summary.AiPoint[],
        skipped: 0,
        ai: { step: 'connecting' } as AiProgress,
      };
      const change = (part: Partial<typeof result>) => {
        result = { ...result, ...part };
        update(result);
      };
      change({});

      // The findings above are already on screen, so an AI problem never hides them.
      try {
        await allowOllama();
        const ollama = createOllama();
        const available = await ollama.listModels(signal);
        const use = chosen && available.includes(chosen) ? chosen : (available[0] ?? '');
        if (signal.aborted) return;
        setModels(available);
        setModel(use);

        const summarise = async () => {
          const request = summary.summaryRequest(document, groups, result.points);
          if (!request) return;
          change({ ai: { step: 'summarising' } });
          const answer = await ollama.ask(request.prompt, use, signal);
          change({ summary: summary.readSummary(answer, request) });
        };
        if (groups.length > 0) await summarise();
        const read = summary.createPointReader(document, report);
        const parts = summary.splitIntoParts(document.text, report.clauses);
        for (const [index, part] of parts.entries()) {
          change({ ai: { step: 'reading', part: index + 1, parts: parts.length } });
          try {
            const answer = await ollama.ask(summary.partPrompt(document.text, part), use, signal);
            change({ points: read(answer) });
          } catch (error) {
            // One bad answer shouldn't end the scan, but a stopped Ollama should.
            if (!(error instanceof ProviderError) || error.problem === 'unreachable') throw error;
            change({ skipped: result.skipped + 1 });
          }
        }
        if (groups.length === 0) await summarise();
        change({ ai: { step: 'done' } });
      } catch (error) {
        const problem = error instanceof ProviderError ? error.problem : 'failed';
        change({ ai: { step: 'error', problem } });
      }
    },
    [tabId],
  );

  useEffect(() => {
    const onMessage = (message: ScanMessage) => {
      if (message.scan === tabId) void scan();
    };
    const onUpdated = (id: number, { status }: { status?: string }) => {
      if (id !== tabId || status !== 'loading') return;
      current.current?.abort();
      setState({ step: 'moved' });
    };
    chrome.runtime.onMessage.addListener(onMessage);
    chrome.tabs.onUpdated.addListener(onUpdated);
    // Started after this effect, so the first draw isn't repeated.
    const start = setTimeout(() => void scan());
    return () => {
      clearTimeout(start);
      current.current?.abort();
      chrome.runtime.onMessage.removeListener(onMessage);
      chrome.tabs.onUpdated.removeListener(onUpdated);
    };
  }, [scan, tabId]);

  return {
    state,
    models,
    model,
    scan,
    stop: () => {
      current.current?.abort();
      setState((now) => (now.step === 'result' ? { ...now, ai: { step: 'stopped' } } : now));
    },
  };
}
