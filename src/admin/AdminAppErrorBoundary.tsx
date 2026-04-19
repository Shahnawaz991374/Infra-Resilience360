import { Component, type ErrorInfo, type ReactNode } from 'react'

type Props = { children: ReactNode; fallback?: ReactNode }

type State = { hasError: boolean; message: string }

export class AdminAppErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props)
    this.state = { hasError: false, message: '' }
  }

  static getDerivedStateFromError(err: Error): State {
    return { hasError: true, message: err?.message ?? 'Unknown error' }
  }

  componentDidCatch(err: Error, info: ErrorInfo) {
    console.error('[Admin] App render error (caught):', err, info?.componentStack)
  }

  render() {
    if (this.state.hasError) {
      return (
        this.props.fallback ?? (
          <div
            className="r360-admin-error-fallback"
            style={{
              margin: '72px 16px',
              padding: 16,
              borderRadius: 8,
              background: 'rgba(11,18,32,0.92)',
              color: '#e8eef5',
              fontFamily: 'system-ui, sans-serif',
            }}
          >
            <strong>Admin preview unavailable.</strong>
            <p style={{ marginTop: 8, opacity: 0.9 }}>{this.state.message}</p>
            <p style={{ marginTop: 8, fontSize: 13, opacity: 0.75 }}>
              Reload the page or open the public app. APIs may be offline — defaults are used when possible.
            </p>
          </div>
        )
      )
    }
    return this.props.children
  }
}
