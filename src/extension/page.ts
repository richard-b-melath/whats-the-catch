export interface TermsLink {
  text: string;
  url: string;
}

export interface PageContent {
  title: string;
  host: string;
  text: string;
  /** The text is only what the reader had selected. */
  selected: boolean;
  /** Much of the page is folded away, so it isn't in the text. */
  hidden: boolean;
  links: TermsLink[];
}

/** Runs inside the page, so it can't use anything outside this function. It changes nothing. */
function readPage(): PageContent {
  const selection = (getSelection()?.toString() ?? '').trim();
  const main = [...document.querySelectorAll<HTMLElement>('main, article, [role=main]')]
    .sort((a, b) => b.innerText.length - a.innerText.length)
    .at(0);
  const all = document.body.innerText;
  const inMain = main?.innerText ?? '';
  const area = main && inMain.length > all.length / 2 ? main : document.body;
  const text = area === main ? inMain : all;

  let total = 0;
  const walker = document.createTreeWalker(area, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const { parentElement, textContent } = walker.currentNode;
    if (parentElement?.closest('script, style, noscript, template')) continue;
    total += (textContent ?? '').replace(/\s+/g, '').length;
  }

  const links = new Map<string, TermsLink>();
  for (const link of document.querySelectorAll('a')) {
    const label = link.innerText.replace(/\s+/g, ' ').trim();
    if (!/\b(?:terms|privacy|conditions|agreement|eula)\b/i.test(label) || label.length > 60)
      continue;
    const url = link.href.split('#')[0] ?? '';
    if (/^https?:/.test(url) && url !== location.href.split('#')[0]) {
      links.set(url, links.get(url) ?? { text: label, url });
    }
  }
  const selected = selection.length >= 200;
  return {
    title: document.title,
    host: location.hostname,
    text: selected ? selection : text,
    selected,
    hidden: !selected && total > 3000 && text.replace(/\s+/g, '').length < total * 0.7,
    links: [...links.values()].slice(0, 6),
  };
}

/** Scrolls to a quote and highlights it, without changing the page's content. */
function showQuote(quote: string): boolean {
  const squash = (value: string) => value.replace(/[\s\u200B-\u200D\uFEFF]+/g, '').toLowerCase();
  const wanted = squash(quote);
  const places: { node: Text; at: number }[] = [];
  let letters = '';
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode as Text;
    const parent = node.parentElement;
    if (!parent || parent.closest('script, style, noscript, template')) continue;
    if (!parent.checkVisibility()) continue;
    for (let at = 0; at < node.data.length; at += 1) {
      const kept = squash(node.data.charAt(at));
      letters += kept;
      for (let i = 0; i < kept.length; i += 1) places.push({ node, at });
    }
  }
  const from = letters.indexOf(wanted);
  const first = places[from];
  const last = places[from + wanted.length - 1];
  if (wanted === '' || from === -1 || !first || !last) return false;
  const range = document.createRange();
  range.setStart(first.node, first.at);
  range.setEnd(last.node, last.at + 1);
  const selection = getSelection();
  selection?.removeAllRanges();
  selection?.addRange(range);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  first.node.parentElement?.scrollIntoView({
    block: 'center',
    behavior: still ? 'auto' : 'smooth',
  });
  return true;
}

/** Undefined when Chrome doesn't let the extension read the page. */
export async function scanPage(tabId: number): Promise<PageContent | undefined> {
  try {
    const [frame] = await chrome.scripting.executeScript({ target: { tabId }, func: readPage });
    return frame?.result;
  } catch {
    return undefined;
  }
}

export async function showOnPage(tabId: number, quote: string): Promise<boolean> {
  try {
    const [frame] = await chrome.scripting.executeScript({
      target: { tabId },
      func: showQuote,
      args: [quote],
    });
    return frame?.result ?? false;
  } catch {
    return false;
  }
}
