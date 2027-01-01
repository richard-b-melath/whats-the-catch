import type { SourceDocument } from '../types.ts';

/** The page, counted from 1, that a position in a PDF's text came from. */
export function pageAt({ pageStarts }: SourceDocument, position: number): number | undefined {
  if (!pageStarts) return undefined;
  const page = pageStarts.findLastIndex((start) => start <= position);
  return page === -1 ? undefined : page + 1;
}
