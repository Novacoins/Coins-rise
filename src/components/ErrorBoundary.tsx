import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Unexpected application error' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#070604] text-[#f5f0e6] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#120f0a] border border-[#f5b726]/40 rounded-2xl p-6 text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-red-500/15 border border-red-500/40 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6 text-red-400" />
            </div>
            <h2 className="text-lg font-semibold text-[#f5b726]">Something went wrong</h2>
            <p className="text-sm text-stone-300 break-words">{this.state.message}</p>
            <button
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#f5b726] text-black font-semibold text-sm hover:bg-[#fbbf24] transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              Reload Coins Rise
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
