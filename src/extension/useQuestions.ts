import { useEffect, useRef, useState } from 'react';
import * as ask from '../core/summary/ask.ts';
import { ProviderError, type ProviderProblem } from '../providers/types.ts';
import type { AiConnection, ScanResult } from './useScan.ts';

export interface Question {
  id: number;
  text: string;
  reply: 'waiting' | ask.Answer | { problem: ProviderProblem };
}

/** Questions are kept only while the panel shows this scan. */
export function useQuestions({ document, report }: ScanResult, ai: AiConnection | undefined) {
  const [questions, setQuestions] = useState<Question[]>([]);
  const controller = useRef<AbortController>(undefined);
  const next = useRef(0);

  useEffect(() => () => controller.current?.abort(), []);

  async function send(text: string) {
    if (!ai) return;
    const { provider, model } = ai;
    controller.current ??= new AbortController();
    const { signal } = controller.current;
    const id = next.current++;
    setQuestions((all) => [...all, { id, text, reply: 'waiting' }]);
    const reply = (value: Question['reply']) => {
      if (signal.aborted) return;
      setQuestions((all) => all.map((item) => (item.id === id ? { ...item, reply: value } : item)));
    };
    try {
      const words = ask.readSearchWords(
        await provider.ask(ask.searchPrompt(text, document.text), model, signal),
      );
      const passages = ask.findPassages(document, report, text, words);
      if (passages.length === 0) {
        reply({ found: false, closest: [] });
        return;
      }
      const prompt = ask.answerPrompt(document, report, passages, text);
      reply(
        ask.readAnswer(await provider.ask(prompt, model, signal), document, report, passages, text),
      );
    } catch (error) {
      reply({ problem: error instanceof ProviderError ? error.problem : 'failed' });
    }
  }

  return {
    questions,
    send: (text: string) => {
      void send(text);
    },
  };
}
