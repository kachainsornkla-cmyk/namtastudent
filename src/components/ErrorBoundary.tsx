import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'เกิดข้อผิดพลาดในการโหลดข้อมูล',
    };
  }

  componentDidCatch(error: Error) {
    console.error('Application ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAFAFA] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#E4E4E0] p-8 space-y-4">
            <h1 className="font-serif text-2xl text-[#141413]">
              ไม่สามารถแสดงผลหน้านี้ได้ชั่วคราว
            </h1>
            <p className="text-sm text-[#575652] leading-relaxed">
              ระบบตรวจพบข้อผิดพลาดในการเชื่อมต่อข้อมูล กรุณารีเฟรชหน้าเว็บเพื่อลองใหม่อีกครั้ง
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 bg-[#141413] text-white text-sm font-medium hover:bg-[#2B2B29] transition-colors"
            >
              โหลดหน้าใหม่
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
