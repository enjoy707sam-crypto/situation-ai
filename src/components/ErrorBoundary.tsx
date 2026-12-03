import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { getFirestoreUpgradeUrl, isFirestoreQuotaError } from '../firebase';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
  isQuota: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '', isQuota: false };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    const quota = isFirestoreQuotaError(error);
    let friendly = error.message;
    try {
      const parsed = JSON.parse(error.message);
      if (parsed && typeof parsed.error === 'string') {
        friendly = parsed.error;
      }
    } catch {
      // Non-JSON error message
    }
    return {
      hasError: true,
      message: friendly,
      isQuota: quota || friendly.includes('Quota exceeded'),
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Application ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#07111F] text-[#F5F8FF] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-[#13243A] border border-[#1E334F] rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-2.5 text-[#FF3B4A]">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <h1 className="text-base font-semibold text-[#F5F8FF]">
                {this.state.isQuota
                  ? 'Firestore Usage Quota Reached'
                  : 'Application Error Encountered'}
              </h1>
            </div>
            <p className="text-sm text-[#A8B5C7] leading-relaxed">
              {this.state.isQuota
                ? 'The Firestore free-tier daily quota has been exceeded. Quota resets the next day, or you can inspect your database usage and upgrade options in the Firebase console.'
                : this.state.message || 'An unexpected error occurred while communicating with Firebase.'}
            </p>
            {this.state.isQuota && (
              <a
                href={getFirestoreUpgradeUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block text-xs font-semibold text-[#00D4FF] hover:text-[#168BFF] underline"
              >
                Open Firebase Database Console
              </a>
            )}
            <div className="pt-2">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#F5F8FF] bg-[#168BFF] hover:bg-[#168BFF]/90 rounded-lg transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Reload SITUATION AI</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
