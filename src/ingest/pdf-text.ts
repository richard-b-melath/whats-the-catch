/** One run of text on a page. Coordinates start at the bottom left. */
export interface PdfTextItem {
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
  endsLine: boolean;
}

interface Line {
  text: string;
  y: number;
  left: number;
  right: number;
  height: number;
}

export interface PdfText {
  text: string;
  /** Where each page's text starts. A page without text has the next page's start. */
  pageStarts: number[];
  /** Pages, counted from 1, with almost no text. These are usually scans or pictures. */
  emptyPages: number[];
}

const LIST_ITEM = /^(?:[•●▪◦‣·*–—-]\s|\(?(?:\d{1,3}|[a-z]|[ivx]{1,5})[.)]\s|\d+(?:\.\d+)+\s)/iu;
const ENDS_SENTENCE = /[.!?;:]["'”’)\]]*$/u;
const PAGE_NUMBER = /^(?:page\s*)?[-–—\s]*\d{1,4}[-–—\s]*(?:(?:of|\/)\s*\d{1,4})?$/iu;
/** Beginnings that usually keep their hyphen when a line breaks after it. */
const KEEPS_HYPHEN = /(?:^|[^\p{L}])(?:non|third|self|co|opt|cross|multi|long|short|first)-$/iu;
/** Endings that usually follow a hyphen. */
const FOLLOWS_HYPHEN =
  /^(?:based|free|party|parties|specific|related|safe|only|wide|refundable)$/iu;
const BROKEN_WORD = /(\p{L}+)-$/u;

function readLines(items: readonly PdfTextItem[]): Line[] {
  const lines: Line[] = [];
  let line: Line | undefined;
  const finish = () => {
    if (line) {
      // Control characters and broken surrogates can come from damaged fonts.
      line.text = line.text
        .toWellFormed()
        .replace(/[\p{Cc}\u00AD\uFFFD\s]+/gu, (gap) => (gap === '\u00AD' ? '\u00AD' : ' '))
        .trim();
      if (line.text !== '') lines.push(line);
    }
    line = undefined;
  };
  for (const { text, x, y, width, height, endsLine } of items) {
    if (line && text.trim() !== '') {
      // Superscripts move a little, so allow half a line.
      if (Math.abs(y - line.y) > Math.max(height, line.height) / 2) finish();
    }
    if (!line) {
      if (text.trim() !== '') line = { text, y, left: x, right: x + width, height };
    } else {
      const gap = x - line.right;
      const needsSpace = gap > line.height * 0.2 && !/\s$/u.test(line.text) && !/^\s/u.test(text);
      line.text += (needsSpace ? ' ' : '') + text;
      if (text.trim() !== '') {
        line.right = Math.max(line.right, x + width);
        line.height = Math.max(line.height, height);
      }
    }
    if (endsLine) finish();
  }
  finish();
  return lines;
}

const median = (values: number[]) =>
  values.sort((a, b) => a - b)[Math.floor((values.length - 1) / 2)] ?? 0;

/** Headers and footers repeat near the edge of most pages, apart from the page number. */
function dropRunningLines(pages: Line[][]): Line[][] {
  const EDGE = 2;
  const key = ({ text, y }: Line) => `${Math.round(y / 4).toString()} ${text.replace(/\d+/g, '#')}`;
  const edges = (lines: Line[]) => new Set([...lines.slice(0, EDGE), ...lines.slice(-EDGE)]);
  const counts = new Map<string, number>();
  for (const lines of pages) {
    for (const name of new Set([...edges(lines)].map(key))) {
      counts.set(name, (counts.get(name) ?? 0) + 1);
    }
  }
  const enough = Math.max(3, pages.length / 2);
  return pages.map((lines) => {
    const candidates = edges(lines);
    return lines.filter(
      (line) =>
        !candidates.has(line) ||
        !((counts.get(key(line)) ?? 0) >= enough || PAGE_NUMBER.test(line.text)),
    );
  });
}

/** Tells whether a word is used in the document, for repairing words split across lines. */
type HasWord = (word: string) => boolean;

function joinLines(before: string, next: string, hasWord: HasWord): string {
  if (before.endsWith('\u00AD')) return before.slice(0, -1) + next;
  if (/\S—$/u.test(before) || (/\d-$/u.test(before) && /^\d/u.test(next))) return before + next;
  const start = BROKEN_WORD.exec(before)?.[1];
  const end = /^\p{L}+/u.exec(next)?.[0];
  // "Pre- and post-sale" keeps its space.
  if (!start || !end || /^(?:and|or|to)$/u.test(end)) return `${before} ${next}`;
  const keep =
    /^\p{Lu}/u.test(end) ||
    hasWord(`${start}-${end}`) ||
    (!hasWord(start + end) && (KEEPS_HYPHEN.test(before) || FOLLOWS_HYPHEN.test(end)));
  return (keep ? before : before.slice(0, -1)) + next;
}

/** Splits a page where the text jumps back up, which is where a new column starts. */
function splitColumns(lines: readonly Line[]): Line[][] {
  const columns: Line[][] = [];
  let previous: Line | undefined;
  for (const line of lines) {
    if (!previous || line.y > previous.y + line.height) columns.push([]);
    columns.at(-1)?.push(line);
    previous = line;
  }
  return columns;
}

interface Column {
  text: string;
  startsWith: Line;
  endsWith: Line;
  /** Whether the last line reaches the right edge, so its sentence may go on. */
  endsFull: boolean;
}

function readColumn(lines: readonly Line[], hasWord: HasWord): Column | undefined {
  const [first] = lines;
  if (!first) return undefined;
  const right = Math.max(...lines.map((line) => line.right));
  const isFull = (line: Line) => line.right > right - (right - line.left) * 0.2;
  const gaps = lines
    .slice(1)
    .map((line, i) => (lines[i]?.y ?? 0) - line.y)
    .filter((gap) => gap > 0);
  const usualGap = median(gaps);

  let text = first.text;
  let previous = first;
  for (const line of lines.slice(1)) {
    const gap = previous.y - line.y;
    const continues =
      !LIST_ITEM.test(line.text) && (/^\p{Ll}/u.test(line.text) || isFull(previous));
    if (gap > usualGap * 1.35 || (isResized(previous, line) && gap > 0)) {
      text += `\n\n${line.text}`;
    } else {
      text = continues ? joinLines(text, line.text, hasWord) : `${text}\n${line.text}`;
    }
    previous = line;
  }
  return { text, startsWith: first, endsWith: previous, endsFull: isFull(previous) };
}

const isResized = (a: Line, b: Line) => Math.abs(b.height - a.height) > a.height * 0.15;

/** Whether a sentence goes on after a column or page break. */
function continuesAfterBreak(before: Column, { startsWith: next }: Column): boolean {
  if (ENDS_SENTENCE.test(before.text) || LIST_ITEM.test(next.text)) return false;
  return /^\p{Ll}/u.test(next.text) || (before.endsFull && !isResized(before.endsWith, next));
}

/** Rebuilds readable text from positioned text. Findings refer to positions in the result. */
export function buildPdfText(pages: readonly (readonly PdfTextItem[])[]): PdfText {
  const read = pages.map(readLines);
  const emptyPages = read.flatMap((lines, i) =>
    lines.reduce((sum, line) => sum + line.text.length, 0) < 20 ? [i + 1] : [],
  );
  const words = new Set(
    read
      .flat()
      .flatMap((line) => line.text.toLowerCase().match(/\p{L}+(?:-\p{L}+)*(?![\p{L}-])/gu) ?? []),
  );
  const hasWord: HasWord = (word) => words.has(word.toLowerCase());

  let text = '';
  let previous: Column | undefined;
  const pageStarts: number[] = [];
  for (const lines of dropRunningLines(read)) {
    let pageStart: number | undefined;
    for (const part of splitColumns(lines)) {
      const column = readColumn(part, hasWord);
      if (!column) continue;
      if (!previous) text = column.text;
      else if (continuesAfterBreak(previous, column)) text = joinLines(text, column.text, hasWord);
      else text += `\n\n${column.text}`;
      pageStart ??= text.length - column.text.length;
      previous = column;
    }
    pageStarts.push(pageStart ?? text.length);
  }
  return { text: text.replaceAll('\u00AD', ' '), pageStarts, emptyPages };
}
