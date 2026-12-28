import { AlertTriangleIcon } from 'lucide-react';
import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Button } from '@/components/kino/button';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/kino/empty';

export interface ErrorBoundaryProps {
  children: ReactNode;
  scope?: 'app' | 'section';
  resetKey?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('UI ErrorBoundary caught error:', error, info.componentStack);
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false });
    }
  }

  private handleReset = () => {
    this.setState({ hasError: false });
  };

  private handleReload = () => {
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) return this.props.children;
    const isApp = this.props.scope !== 'section';
    return (
      <div className={isApp ? 'flex h-full items-center justify-center p-6' : 'flex min-h-[60vh] items-center justify-center p-6'}>
        <Empty variant="outline" className="max-w-md flex-none">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <AlertTriangleIcon />
            </EmptyMedia>
            <EmptyTitle>Unable to display this screen</EmptyTitle>
            <EmptyDescription>
              Something unexpected happened. Try again or reload the page.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button onClick={this.handleReset}>Try Again</Button>
            {isApp ? (
              <Button variant="outline" onClick={this.handleReload}>
                Reload
              </Button>
            ) : null}
          </EmptyContent>
        </Empty>
      </div>
    );
  }
}
