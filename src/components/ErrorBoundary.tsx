import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Center } from '@astryxdesign/core/Center';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { HStack } from '@astryxdesign/core/Layout';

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
    const content = (
      <EmptyState
        title="Unable to display this screen"
        description="Something unexpected happened. Try again or reload the page."
        actions={
          <HStack gap={2}>
            <Button label="Try Again" variant="primary" onClick={this.handleReset} />
            {isApp && <Button label="Reload" variant="secondary" onClick={this.handleReload} />}
          </HStack>
        }
      />
    );
    if (isApp) {
      return (
        <Center axis="both" height="100%" padding={6}>
          <Card padding={6} width="100%" maxWidth={480}>
            {content}
          </Card>
        </Center>
      );
    }
    return (
      <Center axis="both" padding={6} width="100%">
        {content}
      </Center>
    );
  }
}
