/**
 * Ollama refuses requests that name an extension as their origin. This removes that
 * header, only for requests made by this extension, so websites stay blocked.
 */
export async function allowOllama(): Promise<void> {
  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds: [1],
    addRules: [
      {
        id: 1,
        condition: {
          initiatorDomains: [chrome.runtime.id],
          regexFilter: '^http://(127\\.0\\.0\\.1|localhost):11434/api/(tags|chat)$',
          resourceTypes: ['xmlhttprequest'],
        },
        action: {
          type: 'modifyHeaders',
          requestHeaders: [{ header: 'origin', operation: 'remove' }],
        },
      },
    ],
  });
}
