import type { ErrorInfo, ReactNode } from "react";
import { Component } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollableRegion } from "@/components/ui/scrollable-region";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error?: Error;
}

export class ErrorBoundary extends Component<Props, State> {
  public override state: State = {
    hasError: false,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public override componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Uncaught error:", error, errorInfo);
  }

  public override render() {
    if (this.state.hasError) {
      return (
        <div className="flex items-center justify-center min-h-screen p-4">
          <Card className="w-full max-w-md">
            <div role="alert">
              <CardHeader>
                <CardTitle className="text-destructive">
                  Something went wrong
                </CardTitle>
              </CardHeader>
              <CardContent className="pb-0">
                <p className="text-sm text-muted-foreground">
                  An unexpected error occurred. Please try refreshing the page.
                </p>
              </CardContent>
            </div>
            <CardContent className="pt-4 space-y-4">
              {this.state.error && (
                <details className="text-xs">
                  <summary className="cursor-pointer">Error details</summary>
                  <ScrollableRegion
                    as="pre"
                    aria-label="Error details"
                    className="mt-2 p-2 bg-muted rounded text-xs overflow-auto"
                  >
                    {this.state.error.message}
                  </ScrollableRegion>
                </details>
              )}
              <Button
                onClick={() => window.location.reload()}
                className="w-full"
              >
                Refresh Page
              </Button>
            </CardContent>
          </Card>
        </div>
      );
    }

    return this.props.children;
  }
}
