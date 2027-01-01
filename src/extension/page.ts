import type { Severity } from '../core/types.ts';

export interface TermsLink {
  text: string;
  url: string;
}

export interface PageContent {
  title: string;
  host: string;
  /** Without the query, which can hold personal details. */
  address: string;
  text: string;
  /** The text is only what the reader had selected. */
  selected: boolean;
  /** Much of the page is folded away, so it isn't in the text. */
  hidden: boolean;
  links: TermsLink[];
}

/** Runs inside the page, so it can't use anything outside this function. It changes nothing. */
function readPage(includeHidden: boolean): PageContent {
  const SKIPPED = 'script, style, noscript, template, svg';
  const selection = (getSelection()?.toString() ?? '').trim();
  const main = [...document.querySelectorAll<HTMLElement>('main, article, [role=main]')]
    .sort((a, b) => b.innerText.length - a.innerText.length)
    .at(0);
  const all = document.body.innerText;
  const inMain = main?.innerText ?? '';
  const area = main && inMain.length > all.length / 2 ? main : document.body;
  const text = area === main ? inMain : all;

  // innerText leaves out folded text, so this also collects everything, with a break per block.
  let everything = '';
  const collect = (node: Node) => {
    if (node instanceof Text) everything += node.data.replace(/\s+/g, ' ');
    if (!(node instanceof Element) || node.matches(SKIPPED)) return;
    const inline = /^(?:A|ABBR|B|CODE|EM|I|MARK|S|SMALL|SPAN|STRONG|SUB|SUP|U)$/.test(node.tagName);
    if (!inline) everything += '\n\n';
    node.childNodes.forEach(collect);
    if (!inline) everything += '\n\n';
  };
  collect(area);
  everything = everything.replace(/ *\n[ \n]*/g, '\n\n').trim();

  const links = new Map<string, TermsLink>();
  for (const link of document.querySelectorAll('a')) {
    const label = link.innerText.replace(/\s+/g, ' ').trim();
    if (!/\b(?:terms|privacy|cookies?|conditions|agreement|eula)\b/i.test(label)) continue;
    // "Cookie settings" opens a dialog, not a document.
    if (label.length > 60 || /\b(?:settings|preferences|choices|manage)\b/i.test(label)) continue;
    const url = link.href.split('#')[0] ?? '';
    if (/^https?:/.test(url) && url !== location.href.split('#')[0]) {
      links.set(url, links.get(url) ?? { text: label, url });
    }
  }
  const length = (value: string) => value.replace(/\s+/g, '').length;
  const selected = selection.length >= 200;
  return {
    title: document.title,
    host: location.hostname,
    address: location.origin + location.pathname,
    text: selected ? selection : includeHidden ? everything : text,
    selected,
    hidden:
      !selected &&
      !includeHidden &&
      everything.length > 3000 &&
      length(text) < length(everything) * 0.7,
    links: [...links.values()].slice(0, 8),
  };
}

export type MarkLevel = Severity | 'focus';
export interface Mark {
  quote: string;
  level: MarkLevel;
}

/** Colours quotes without touching the page's content. Scrolls to the "focus" one. */
function markPage(marks: Mark[]): boolean {
  const squash = (value: string) => value.replace(/[\s\u200B-\u200D\uFEFF]+/g, '').toLowerCase();
  for (const level of ['high', 'medium', 'low', 'focus']) {
    CSS.highlights.delete(`terms-analyzer-${level}`);
  }
  if (marks.length === 0) return true;
  const places: { node: Text; at: number }[] = [];
  const letters: string[] = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode as Text;
    const parent = node.parentElement;
    if (!parent || parent.closest('script, style, noscript, template')) continue;
    if (!parent.checkVisibility()) continue;
    for (let at = 0; at < node.data.length; at += 1) {
      for (const letter of squash(node.data.charAt(at))) {
        letters.push(letter);
        places.push({ node, at });
      }
    }
  }
  const page = letters.join('');
  const ranges = new Map<string, Range[]>();
  let focused = false;
  for (const { quote, level } of marks) {
    const wanted = squash(quote);
    const from = wanted === '' ? -1 : page.indexOf(wanted);
    const first = places[from];
    const last = places[from + wanted.length - 1];
    if (!first || !last) continue;
    const range = document.createRange();
    range.setStart(first.node, first.at);
    range.setEnd(last.node, last.at + 1);
    ranges.set(level, [...(ranges.get(level) ?? []), range]);
    if (level !== 'focus' || focused) continue;
    focused = true;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    first.node.parentElement?.scrollIntoView({
      block: 'center',
      behavior: still ? 'auto' : 'smooth',
    });
  }
  for (const [level, found] of ranges) {
    const highlight = new Highlight(...found);
    if (level === 'focus') highlight.priority = 1;
    CSS.highlights.set(`terms-analyzer-${level}`, highlight);
  }
  return marks.some(({ level }) => level === 'focus') ? focused : ranges.size > 0;
}

const MARK_COLOURS = `
::highlight(terms-analyzer-high) { background-color: #ffc9c4; color: #1d1d1f; }
::highlight(terms-analyzer-medium) { background-color: #ffe0ad; color: #1d1d1f; }
::highlight(terms-analyzer-low) { background-color: #cfe3fb; color: #1d1d1f; }
::highlight(terms-analyzer-focus) { background-color: #ffd60a; color: #1d1d1f; }`;

/** Undefined when Chrome doesn't let the extension read the page. */
export async function scanPage(
  tabId: number,
  includeHidden = false,
): Promise<PageContent | undefined> {
  try {
    const [frame] = await chrome.scripting.executeScript({
      target: { tabId },
      func: readPage,
      args: [includeHidden],
    });
    return frame?.result;
  } catch {
    return undefined;
  }
}

/** Replaces all marks. Returns false if the wanted quotes aren't visible on the page. */
export async function markOnPage(tabId: number, marks: Mark[]): Promise<boolean> {
  const target = { tabId };
  try {
    await chrome.scripting.removeCSS({ target, css: MARK_COLOURS });
    if (marks.length > 0) await chrome.scripting.insertCSS({ target, css: MARK_COLOURS });
    const [frame] = await chrome.scripting.executeScript({ target, func: markPage, args: [marks] });
    return frame?.result ?? false;
  } catch {
    return false;
  }
}

const wait = (time: number) => new Promise((resolve) => setTimeout(resolve, time));

/** Reads a linked page in a background tab, which it closes again. */
async function readLink(url: string, signal: AbortSignal): Promise<PageContent | undefined> {
  let id: number | undefined;
  try {
    ({ id } = await chrome.tabs.create({ url, active: false }));
    if (id === undefined) return undefined;
    let page: PageContent | undefined;
    // Many pages fill in their text after loading, so this waits until it stops growing.
    for (let tries = 0; tries < 30 && !signal.aborted; tries += 1) {
      await wait(500);
      if ((await chrome.tabs.get(id)).status !== 'complete') continue;
      const next = await scanPage(id);
      if (!next || (next.text.length > 400 && next.text.length === page?.text.length)) {
        return next?.hidden ? await scanPage(id, true) : next;
      }
      page = next;
    }
    return page;
  } catch {
    return undefined;
  } finally {
    if (id !== undefined) await chrome.tabs.remove(id).catch(() => undefined);
  }
}

/**
 * Reads linked pages side by side. Chrome asks the reader once to allow their sites, and the
 * access is given back afterwards.
 */
export async function readLinks(
  links: readonly TermsLink[],
  signal: AbortSignal,
): Promise<(PageContent | undefined)[] | 'refused'> {
  // Permissions cover a whole host, so the port is left out.
  const hosts = links.map(({ url }) => new URL(url));
  const origins = [...new Set(hosts.map(({ protocol, hostname }) => `${protocol}//${hostname}/*`))];
  // Must come first: Chrome shows the question only right after a click.
  if (!(await chrome.permissions.request({ origins }))) return 'refused';
  try {
    return await Promise.all(links.map(({ url }) => readLink(url, signal)));
  } finally {
    await chrome.permissions.remove({ origins }).catch(() => undefined);
  }
}
