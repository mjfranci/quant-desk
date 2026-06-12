import React, { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { hasError: boolean, error: any }> {
  constructor(props: any) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: any) {
    return { hasError: true, error };
  }

  componentDidCatch(error: any, errorInfo: any) {
    console.error("ErrorBoundary caught an error", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          height: '100vh',
          width: '100vw',
          backgroundColor: 'var(--bg-main, #131722)',
          color: 'var(--text-primary, #d1d4dc)',
          fontFamily: 'var(--font-sans, sans-serif)',
          padding: '24px',
          boxSizing: 'border-box'
        }}>
          <div style={{
            maxWidth: '600px',
            width: '100%',
            backgroundColor: 'var(--bg-panel, #1c2030)',
            border: '1px solid var(--border-color, #2a2e39)',
            borderRadius: '8px',
            padding: '32px',
            boxShadow: 'var(--shadow-lg, 0 8px 24px rgba(0, 0, 0, 0.4))',
            display: 'flex',
            flexDirection: 'column',
            gap: '16px'
          }}>
            <h2 style={{ color: 'var(--color-red, #f23645)', borderBottom: '1px solid var(--border-color, #2a2e39)', paddingBottom: '12px', margin: 0 }}>
              System Crash Guard
            </h2>
            <p style={{ margin: 0, fontSize: '14px', lineHeight: '150%' }}>
              A critical error occurred in the user interface. 
            </p>
            <div style={{
              backgroundColor: 'rgba(0, 0, 0, 0.2)',
              border: '1px solid var(--border-color, #2a2e39)',
              borderRadius: '4px',
              padding: '12px 16px',
              color: 'var(--color-red, #f23645)',
              fontFamily: 'var(--font-mono, monospace)',
              fontSize: '12px',
              wordBreak: 'break-all'
            }}>
              <strong>Error:</strong> {this.state.error?.message || String(this.state.error)}
            </div>
            <pre style={{
              margin: 0,
              padding: '12px 16px',
              backgroundColor: 'rgba(0, 0, 0, 0.3)',
              border: '1px solid var(--border-color, #2a2e39)',
              borderRadius: '4px',
              color: 'var(--text-secondary, #868996)',
              fontFamily: 'var(--font-mono, monospace)',
              fontSize: '11px',
              maxHeight: '200px',
              overflow: 'auto',
              whiteSpace: 'pre-wrap'
            }}>
              {this.state.error?.stack}
            </pre>
            <button 
              onClick={() => window.location.reload()} 
              style={{
                alignSelf: 'flex-start',
                backgroundColor: 'var(--color-blue, #2962ff)',
                color: 'white',
                border: 'none',
                borderRadius: '4px',
                padding: '8px 16px',
                fontSize: '13px',
                fontWeight: 600,
                cursor: 'pointer',
                transition: 'opacity 0.15s ease'
              }}
              onMouseEnter={(e) => e.currentTarget.style.opacity = '0.9'}
              onMouseLeave={(e) => e.currentTarget.style.opacity = '1'}
            >
              Reload Interface
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)

