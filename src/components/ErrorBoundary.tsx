import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error): void {
    console.error('App ErrorBoundary caught:', error.message);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-screen w-screen flex-col items-center justify-center bg-[#0c2e8a] p-6 text-center text-white">
          <h1 className="stumble-text-lg text-3xl">¡Ups! Algo salió mal</h1>
          <p className="mt-2 max-w-md text-sm font-bold text-sky-100">
            Ocurrió un error inesperado. Recarga la página para volver a jugar.
          </p>
          <button
            onClick={() => window.location.reload()}
            className="stumble-btn mt-5 rounded-xl border-2 border-[#0e1e47] bg-[#facc15] px-6 py-2.5 text-base font-black text-[#0e1e47] shadow-[0_4px_0_#0e1e47]"
          >
            Recargar
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
