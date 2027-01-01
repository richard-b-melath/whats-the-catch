import { useCallback, useEffect, useRef, useState } from 'react';
import { looksLikeAgreement } from '../core/document/agreement.ts';
import { kindOf, type AgreementKind } from '../core/document/kind.ts';
import { groupFindings, type FindingGroup } from '../core/rules/group.ts';
import * as summary from '../core/summary/summary.ts';
import type { Report, SourceDocument, SourceSpan } from '../core/types.ts';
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
import { readLinks, scanPage, type PageContent, type TermsLink } from './page.ts';

export type AiProgress =
  | { step: 'connecting' | 'summarising' | 'done' | 'stopped' }
  | { step: 'reading'; part: number; parts: number }
  | { step: 'error'; problem: ProviderProblem };

/** A document as it was read. */
export interface Source {
  title: string;
  page: PageContent;
  onScreen: boolean;
}

/** One of the documents in a result. Together they make up its text. */
export interface Section {
  title: string;
  kind: AgreementKind | undefined;
  start: number;
  /** Read from the open page, so its quotes can be shown there. */
  onScreen: boolean;
}

export const sectionOf = (sections: readonly Section[], { start }: SourceSpan) =>
  sections.findLast((section) => section.start <= start);

export interface ScanResult {
  step: 'result';
  /** Changes with every scan. */
  id: number;
  /** The first document's page. */
  page: PageContent;
  sources: Source[];
  sections: Section[];
  /** Linked documents that couldn't be read. */
  unread: string[];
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
  | { step: 'scanning' | 'link-refused' | 'link-unreadable'; links?: TermsLink[] }
  | { step: 'not-terms'; page: PageContent; fromLink: boolean }
  | ScanResult;

export interface ScanOptions {
  model?: string | undefined;
  /** Check the page even if it doesn't look like an agreement. */
  force?: boolean;
  includeHidden?: boolean;
  /** The tab went to another page by itself, without a click on the icon. */
  moved?: boolean;
  /** Documents to read from links. */
  links?: TermsLink[];
  /** Documents that were read before and stay in the result. */
  keep?: Source[];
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
    async ({
      model,
      force = false,
      includeHidden = false,
      links,
      keep = [],
      moved = false,
    }: ScanOptions = {}) => {
      current.current?.abort();
      const controller = new AbortController();
      const { signal } = controller;
      current.current = controller;
      const update = (next: ScanState) => {
        if (!signal.aborted) setState(next);
      };
      update(links ? { step: 'scanning', links } : { step: 'scanning' });

      const sources = [...keep];
      const unread: string[] = [];
      if (!links) {
        const page = await scanPage(tabId, includeHidden);
        if (!page) {
          update({ step: moved ? 'moved' : 'unreadable' });
          return;
        }
        if (!force && !looksLikeAgreement(page.text)) {
          update({ step: 'not-terms', page, fromLink: false });
          return;
        }
        sources.push({ title: page.title || page.host, page, onScreen: true });
      } else {
        const pages = await readLinks(links, signal);
        if (pages === 'refused') {
          update({ step: 'link-refused', links });
          return;
        }
        for (const [index, { text: title }] of links.entries()) {
          const page = pages[index];
          if (page && looksLikeAgreement(page.text)) sources.push({ title, page, onScreen: false });
          else if (page && links.length === 1 && keep.length === 0 && page.links.length > 0) {
            update({ step: 'not-terms', page, fromLink: true });
            return;
          } else unread.push(title);
        }
      }
      const page = sources[0]?.page;
      if (!page) {
        update({ step: 'link-unreadable', ...(links && { links }) });
        return;
      }

      let text = '';
      const sections: Section[] = sources.map(({ title, page: source, onScreen }) => {
        if (text !== '') text += '\n\n';
        const start = text.length;
        text += source.text;
        const kind = kindOf(onScreen ? `${source.title} ${source.address}` : title);
        return { title, kind, start, onScreen };
      });
      const intake = readPastedText(text);
      if (!intake.ok) {
        update({ step: intake.reason === 'too-long' ? 'too-long' : 'unreadable' });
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
        sources,
        sections,
        unread,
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

        const summarise = async (points: { meaning: string; topic?: string }[]) => {
          const request = summary.summaryRequest(document, groups, points);
          if (!request) return;
          change({ ai: { step: 'summarising' } });
          const answer = await provider.ask(request.prompt, use, signal);
          change({ summary: summary.readSummary(answer, request) ?? result.summary });
        };
        // With little from the rules, a summary written now would leave most things out.
        const early = groups.length >= 3;
        if (early) await summarise([]);
        const read = summary.createPointReader(
          document,
          report,
          sections.map(({ start }) => start),
        );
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
        // The rules don't cover cookies, so what the AI noticed about them is added at the end.
        const cookies = result.points
          .filter(({ span }) => sectionOf(sections, span)?.kind === 'cookies')
          .map(({ meaning }) => ({ meaning, topic: 'Cookies' }));
        if (!early) await summarise(result.points);
        else if (cookies.length > 0) await summarise(cookies);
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
      if (id !== tabId) return;
      if (status === 'loading') {
        current.current?.abort();
        setState({ step: 'scanning' });
      }
      // Chrome keeps the access while the tab stays on the same site, so this often works.
      if (status === 'complete') void scan({ moved: true });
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
