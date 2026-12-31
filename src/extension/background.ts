import type { ScanMessage } from './messages.ts';

// Clicking the icon gives access to that one tab, and only until it moves to another site.
chrome.action.onClicked.addListener(({ id }) => {
  if (id === undefined) return;
  // Not awaited: Chrome opens a side panel only during the click itself.
  void chrome.sidePanel.setOptions({ tabId: id, path: `panel.html?tab=${id.toString()}` });
  void chrome.sidePanel.open({ tabId: id });
  // Scans again if the panel was already open. Otherwise nobody is listening yet.
  const message: ScanMessage = { scan: id };
  chrome.runtime.sendMessage(message).catch(() => undefined);
});
