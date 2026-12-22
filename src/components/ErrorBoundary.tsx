import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = { hasError: false, message: '' };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'Ocorreu um erro inesperado ao exibir a página.',
    };
  }

  public componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Erro de interface:', error, info);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F4F5F6] flex items-center justify-center px-6 py-12">
          <div className="max-w-md w-full bg-white border border-[#DFE3E8] p-8 text-center">
            <h1 className="font-display text-2xl font-semibold text-[#1F2429] mb-3">
              Não foi possível carregar esta tela
            </h1>
            <p className="text-sm text-[#5A636E] mb-6 leading-relaxed">
              Ocorreu uma falha temporária na comunicação com o catálogo. Recarregue a página para tentar novamente.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-6 py-2.5 bg-[#1F2429] text-white text-sm font-medium hover:bg-[#323A43] transition-colors cursor-pointer"
            >
              Recarregar página
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
