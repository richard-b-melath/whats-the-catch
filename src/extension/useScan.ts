import { useCallback, useEffect, useRef, useState } from 'react';
import { looksLikeAgreement } from '../core/document/agreement.ts';
import { groupFindings, type FindingGroup } from '../core/rules/group.ts';
import * as summary from '../core/summary/summary.ts';
import type { Report, SourceDocument } from '../core/types.ts';
import { runAnalysis } from '../features/analyze/runAnalysis.ts';
import { readPastedText } from '../ingest/text.ts';
import { createOllama } from '../providers/ollama.ts';
import {
  ProviderError,
  type ExplanationProvider,
  type ProviderProblem,
} from '../providers/types.ts';
import { allowOllama } from './allowOllama.ts';
import { PANEL_PORT, type ScanMessage } from './messages.ts';
import { readLink, scanPage, type PageContent, type TermsLink } from './page.ts';

export type AiProgress =
  | { step: 'connecting' | 'summarising' | 'done' | 'stopped' }
  | { step: 'reading'; part: number; parts: number }
  | { step: 'error'; problem: ProviderProblem };

export interface ScanResult {
  step: 'result';
  /** Changes with every scan. */
  id: number;
  page: PageContent;
  /** The page was opened from a link, so it isn't the one on screen. */
  fromLink: boolean;
  document: SourceDocument;
  report: Report;
  groups: FindingGroup[];
  summary: string | undefined;
  points: summary.AiPoint[];
  /** Parts of the page the AI failed on. */
  skipped: number;
  ai: AiProgress;
}

export type ScanState =
  | { step: 'unreadable' | 'too-long' | 'failed' | 'moved' }
  | { step: 'scanning' | 'link-refused' | 'link-unreadable'; link?: TermsLink }
  | { step: 'not-terms'; page: PageContent; fromLink: boolean }
  | ScanResult;

export interface ScanOptions {
  model?: string | undefined;
  /** Check the page even if it doesn't look like an agreement. */
  force?: boolean;
  includeHidden?: boolean;
  link?: TermsLink;
}

export interface AiConnection {
  provider: ExplanationProvider;
  models: string[];
  model: string;
}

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

let scans = 0;

export function useScan(tabId: number) {
  const [state, setState] = useState<ScanState>({ step: 'scanning' });
  const [ai, setAi] = useState<AiConnection>();
  const current = useRef<AbortController>(undefined);

  const scan = useCallback(
    async ({ model, force = false, includeHidden = false, link }: ScanOptions = {}) => {
      current.current?.abort();
      const controller = new AbortController();
      const { signal } = controller;
      current.current = controller;
      const update = (next: ScanState) => {
        if (!signal.aborted) setState(next);
      };
      update(link ? { step: 'scanning', link } : { step: 'scanning' });

      const page = link ? await readLink(link.url, signal) : await scanPage(tabId, includeHidden);
      if (page === 'refused' || !page) {
        if (!link) update({ step: 'unreadable' });
        else update({ step: page === 'refused' ? 'link-refused' : 'link-unreadable', link });
        return;
      }
      const fromLink = link !== undefined;
      const intake = readPastedText(page.text);
      if (!intake.ok && intake.reason === 'too-long') {
        update({ step: 'too-long' });
        return;
      }
      if (!intake.ok || (!force && !looksLikeAgreement(page.text))) {
        update({ step: 'not-terms', page, fromLink });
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
      scans += 1;
      let result: ScanResult = {
        step: 'result',
        id: scans,
        page,
        fromLink,
        document,
        report,
        groups,
        summary: undefined,
        points: [],
        skipped: 0,
        ai: { step: 'connecting' },
      };
      const change = (part: Partial<ScanResult>) => {
        result = { ...result, ...part };
        update(result);
      };
      change({});

      // The findings above are already on screen, so an AI problem never hides them.
      try {
        await allowOllama();
        const provider = createOllama();
        const models = await provider.listModels(signal);
        const use = model && models.includes(model) ? model : (models[0] ?? '');
        if (signal.aborted) return;
        setAi({ provider, models, model: use });

        const summarise = async () => {
          const request = summary.summaryRequest(document, groups, result.points);
          if (!request) return;
          change({ ai: { step: 'summarising' } });
          const answer = await provider.ask(request.prompt, use, signal);
          change({ summary: summary.readSummary(answer, request) });
        };
        if (groups.length > 0) await summarise();
        const read = summary.createPointReader(document, report);
        const parts = summary.splitIntoParts(document.text, report.clauses);
        for (const [index, part] of parts.entries()) {
          change({ ai: { step: 'reading', part: index + 1, parts: parts.length } });
          try {
            const answer = await provider.ask(summary.partPrompt(document.text, part), use, signal);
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
        if (!signal.aborted) setAi(undefined);
        change({ ai: { step: 'error', problem } });
      }
    },
    [tabId],
  );

  useEffect(() => {
    const port = chrome.runtime.connect({ name: `${PANEL_PORT}${tabId.toString()}` });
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
      port.disconnect();
      chrome.runtime.onMessage.removeListener(onMessage);
      chrome.tabs.onUpdated.removeListener(onUpdated);
    };
  }, [scan, tabId]);

  return {
    state,
    ai,
    scan,
    stop: () => {
      current.current?.abort();
      setState((now) => (now.step === 'result' ? { ...now, ai: { step: 'stopped' } } : now));
    },
  };
}
