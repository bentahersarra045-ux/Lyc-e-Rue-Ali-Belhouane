import { Component, type ErrorInfo, type ReactNode } from 'react';
import { RotateCcw, RefreshCw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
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
    console.error('Application render error:', error, info.componentStack);
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleResetAndReload = () => {
    try {
      window.sessionStorage.clear();
      window.localStorage.removeItem('school_auth_session_v1');
    } catch {
      // Ignore storage access errors in restricted iframes
    }
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        dir="rtl"
        className="flex min-h-screen items-center justify-center bg-[#f1f4f8] p-6 text-slate-900"
      >
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-lg">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#0f223d] text-[#f0c254]">
            <RefreshCw className="h-6 w-6" />
          </div>
          <h1 className="mt-5 font-display text-xl font-extrabold text-[#0f223d]">
            تعذّر فتح التطبيق مؤقتًا
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            حدث خطأ غير متوقع أثناء تحميل الواجهة. سجلاتك المحفوظة في قاعدة البيانات تبقى آمنة؛
            يمكنك إعادة التحميل أو إنهاء الجلسة المؤقتة فقط.
          </p>
          <p className="mt-2 text-xs text-slate-500" dir="ltr">
            Erreur inattendue. Vos données enregistrées restent préservées. Rechargez la page.
          </p>
          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#0f223d] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#163158]"
            >
              <RefreshCw className="h-4 w-4" />
              إعادة التحميل
            </button>
            <button
              type="button"
              onClick={this.handleResetAndReload}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100"
            >
              <RotateCcw className="h-4 w-4" />
              تصفير الجلسة فقط
            </button>
          </div>
        </div>
      </div>
    );
  }
}
