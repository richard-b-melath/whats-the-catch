/** Must stay true of the code. Update it before adding a provider, storage or analytics. */
export function PrivacyNotice() {
  return (
    <details className="notice">
      <summary>Privacy</summary>
      <h2>Your agreements</h2>
      <p>
        Text you paste and PDFs you open are read and checked in this browser. They aren’t uploaded
        or saved, and closing or reloading the page removes them.
      </p>
      <h2>AI explanations</h2>
      <p>
        These are off unless you turn them on. The page then asks Ollama on your computer which
        models it has, and sends it a clause only when you press “Explain with AI”. What Ollama
        keeps depends on its own settings.
      </p>
      <h2>What is stored</h2>
      <p>
        Only your light or dark mode choice, in this browser. This app sets no cookies and has no
        accounts, analytics or advertising.
      </p>
      <h2>Who hosts this site</h2>
      <p>
        Like any website, the company hosting this page receives your IP address and browser details
        when it loads. It doesn’t receive your agreements.
      </p>
      <h2>Outside this app</h2>
      <p>
        Browser extensions, such as writing assistants, may be able to read what you paste into any
        page. Turn them off here if your agreement is confidential.
      </p>
    </details>
  );
}
