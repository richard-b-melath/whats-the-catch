import { Component, type ReactNode } from 'react';

export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="container card">
        <h1>Something went wrong</h1>
        <p>Your text wasn’t sent or saved. Reload the page to start again.</p>
      </main>
    );
  }
}
