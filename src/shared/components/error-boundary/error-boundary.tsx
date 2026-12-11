import { Component } from 'react'
import type { ErrorInfo, ReactNode } from 'react'

type ErrorBoundaryProps = {
  children: ReactNode
}

type ErrorBoundaryState = {
  hasError: boolean
}

// Precisa ser um componente de classe: é a única forma de capturar erros de
// renderização em qualquer lugar da árvore abaixo dele no React.
class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true }
  }

  componentDidCatch(error: unknown, info: ErrorInfo): void {
    console.error('Erro inesperado no Junto$', error, info)
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="flex min-h-screen flex-col items-center justify-center gap-2 px-4 text-center"
        >
          <p className="text-sm">Algo deu errado. Recarregue a página para tentar de novo.</p>
        </div>
      )
    }

    return this.props.children
  }
}

export { ErrorBoundary }
