import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { OLLAMA_ADDRESSES } from './ollama.ts';

const policy = /Content-Security-Policy: (.+)/.exec(readFileSync('public/_headers', 'utf8'))?.[1];

it('lets the page contact only the addresses the providers use', () => {
  const connect = /connect-src ([^;]+)/.exec(policy ?? '')?.[1]?.split(' ');
  expect(connect?.sort()).toEqual([...OLLAMA_ADDRESSES].sort());
});

it('allows no inline or generated code', () => {
  expect(policy).toContain("default-src 'none'");
  expect(policy).not.toMatch(/unsafe|\*|data:|blob:/);
});
