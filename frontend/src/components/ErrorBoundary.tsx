import { Component, type ReactNode } from 'react';
import StatusPage from './StatusPage';
import Button from './ui/Button';

/** Shows a page instead of a blank screen, for example when a page file cannot be loaded. */
export default class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <StatusPage title="This page could not be shown">
        <p className="text-muted">Reload the page. Your chats are saved on the server.</p>
        <Button onClick={() => window.location.reload()}>Reload page</Button>
      </StatusPage>
    );
  }
}
