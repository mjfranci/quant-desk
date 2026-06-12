import { useState, useEffect } from 'react';
import { getApiBaseUrl, setApiBaseUrl } from './utils/api';
import { ChartComponent } from './components/ChartComponent';
import { WatchlistComponent } from './components/WatchlistComponent';
import { AlertsComponent } from './components/AlertsComponent';
import { BacktestComponent } from './components/BacktestComponent';
import { PaperTradingComponent } from './components/PaperTradingComponent';
import { AgentComponent } from './components/AgentComponent';
import { 
  BarChart2, 
  MousePointer, 
  Activity, 
  MessageSquare, 
  FileText, 
  Settings, 
  Database,
  Grid,
  Lock
} from 'lucide-react';

function App() {
  const [activeSymbol, setActiveSymbol] = useState('BTCUSDT');
  const [timeframe, setTimeframe] = useState('1m');
  const [overlayIndicator, setOverlayIndicator] = useState('sma20');
  const [currentPrice, setCurrentPrice] = useState(0);
  const [apiHost, setApiHost] = useState(getApiBaseUrl());

  // Auth configuration modal state
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('admin');
  const [authError, setAuthError] = useState('');

  useEffect(() => {
    const handleUnauthorized = () => {
      setAuthError('Authentication credentials required or incorrect.');
      setShowAuthModal(true);
    };
    window.addEventListener('quant_unauthorized', handleUnauthorized);
    return () => window.removeEventListener('quant_unauthorized', handleUnauthorized);
  }, []);

  const handleSaveCredentials = (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password.trim()) {
      setAuthError('Username and password are required.');
      return;
    }
    const encoded = window.btoa(`${username.trim()}:${password.trim()}`);
    localStorage.setItem('quant_auth_credentials', encoded);
    setAuthError('');
    setShowAuthModal(false);
    window.location.reload();
  };


  // Tab selections
  const [activeBottomTab, setActiveBottomTab] = useState('backtest'); // 'backtest' | 'paper'
  const [activeRightTab, setActiveRightTab] = useState('market'); // 'market' | 'agent'
  const [drawingTool, setDrawingTool] = useState('cursor'); // 'cursor' | 'line' | 'fib' | 'text'

  // Local CSV Loader form state
  const [showLoaderModal, setShowLoaderModal] = useState(false);
  const [localPath, setLocalPath] = useState('');
  const [loadSymbol, setLoadSymbol] = useState('BTCUSDT');
  const [loadTimeframe, setLoadTimeframe] = useState('1m');
  const [loadStatus, setLoadStatus] = useState('');

  const handleLoadLocalCSV = (e: React.FormEvent) => {
    e.preventDefault();
    setLoadStatus('Loading file...');

    fetch(`${apiHost}/api/market/load_local`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        file_path: localPath,
        symbol: loadSymbol.trim().toUpperCase(),
        timeframe: loadTimeframe
      })
    })
      .then(res => {
        if (!res.ok) {
          return res.json().then(e => { throw new Error(e.detail || "Load failed") });
        }
        return res.json();
      })
      .then(data => {
        setLoadStatus(data.message || 'Success!');
        setLocalPath('');
        setActiveSymbol(loadSymbol.trim().toUpperCase());
        setTimeframe(loadTimeframe);
        setTimeout(() => setShowLoaderModal(false), 2000);
      })
      .catch(err => {
        setLoadStatus(`Error: ${err.message}`);
      });
  };

  return (
    <div id="root">
      
      {/* Top Header Row */}
      <header className="header">
        <div className="brand">
          <div className="brand-dot" />
          <span>QUANT DASHBOARD</span>
          <span style={{ fontSize: '9px', backgroundColor: 'var(--bg-active)', padding: '2px 6px', borderRadius: '4px', color: 'var(--color-blue)', border: '1px solid var(--border-color)', fontWeight: 600 }}>
            LOCAL HOST
          </span>
        </div>

        {/* Dynamic Asset Info Display */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={{ fontSize: '14px', fontWeight: 700, color: 'white' }}>{activeSymbol}</span>
            <span style={{ fontSize: '9px', color: 'var(--text-secondary)' }}>Active Chart Asset</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span className="text-mono" style={{ fontSize: '14px', fontWeight: 600, color: 'var(--color-green)' }}>
              ${currentPrice > 0 ? currentPrice.toLocaleString(undefined, { minimumFractionDigits: 2 }) : '-'}
            </span>
            <span style={{ fontSize: '9px', color: 'var(--text-secondary)' }}>Live Ticker Value</span>
          </div>
        </div>

        {/* Global Toolbar Options */}
        <div className="top-nav">
          <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
            <span style={{ color: 'var(--text-secondary)', fontSize: '11px' }}>Timeframe:</span>
            <select 
              className="form-select" 
              value={timeframe} 
              onChange={e => setTimeframe(e.target.value)}
              style={{ padding: '2px 6px', height: '26px', fontSize: '11px' }}
            >
              <option value="1m">1m</option>
              <option value="5m">5m</option>
              <option value="15m">15m</option>
              <option value="1h">1h</option>
              <option value="1d">1d</option>
            </select>
          </div>

          <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
            <span style={{ color: 'var(--text-secondary)', fontSize: '11px' }}>Overlay:</span>
            <select 
              className="form-select" 
              value={overlayIndicator} 
              onChange={e => setOverlayIndicator(e.target.value)}
              style={{ padding: '2px 6px', height: '26px', fontSize: '11px' }}
            >
              <option value="none">None</option>
              <option value="sma20">SMA 20</option>
              <option value="ema50">EMA 50</option>
            </select>
          </div>

          <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
            <span style={{ color: 'var(--text-secondary)', fontSize: '11px' }}>Backend IP:</span>
            <input 
              type="text" 
              className="form-input" 
              value={apiHost} 
              onChange={e => {
                setApiHost(e.target.value);
                setApiBaseUrl(e.target.value);
              }}
              style={{ width: '130px', height: '26px', fontSize: '11px', padding: '2px 6px' }}
              placeholder="http://127.0.0.1:8000"
            />
          </div>

          <button 
            className="btn" 
            onClick={() => { setShowAuthModal(true); }}
            style={{ fontSize: '11px', padding: '4px 10px', height: '26px', display: 'flex', alignItems: 'center', gap: '6px' }}
            title="Configure Remote Server Credentials"
          >
            <Lock size={12} style={{ color: localStorage.getItem('quant_auth_credentials') ? 'var(--color-green)' : 'var(--text-muted)' }} /> Credentials
          </button>

          <button 
            className="btn btn-primary" 
            onClick={() => { setShowLoaderModal(true); setLoadStatus(''); }}
            style={{ fontSize: '11px', padding: '4px 10px', height: '26px', display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            <Database size={12} /> Import CSV
          </button>
        </div>
      </header>

      {/* Main Workspace split */}
      <div className="main-container">
        
        {/* Left Drawings Toolbar */}
        <aside className="left-toolbar">
          <button 
            onClick={() => setDrawingTool('cursor')} 
            className="btn btn-icon-only" 
            style={{ backgroundColor: drawingTool === 'cursor' ? 'var(--bg-active)' : 'transparent', border: drawingTool === 'cursor' ? '1px solid var(--border-color)' : 'none' }}
            title="Cursor Pointer"
          >
            <MousePointer size={14} style={{ color: drawingTool === 'cursor' ? 'var(--color-blue)' : 'var(--text-primary)' }} />
          </button>

          <button 
            onClick={() => setDrawingTool('line')} 
            className="btn btn-icon-only" 
            style={{ backgroundColor: drawingTool === 'line' ? 'var(--bg-active)' : 'transparent', border: drawingTool === 'line' ? '1px solid var(--border-color)' : 'none' }}
            title="Trend Line"
          >
            <Activity size={14} style={{ color: drawingTool === 'line' ? 'var(--color-blue)' : 'var(--text-primary)' }} />
          </button>

          <button 
            onClick={() => setDrawingTool('fib')} 
            className="btn btn-icon-only" 
            style={{ backgroundColor: drawingTool === 'fib' ? 'var(--bg-active)' : 'transparent', border: drawingTool === 'fib' ? '1px solid var(--border-color)' : 'none' }}
            title="Fibonacci Retracement"
          >
            <Grid size={14} style={{ color: drawingTool === 'fib' ? 'var(--color-blue)' : 'var(--text-primary)' }} />
          </button>

          <button 
            onClick={() => setDrawingTool('text')} 
            className="btn btn-icon-only" 
            style={{ backgroundColor: drawingTool === 'text' ? 'var(--bg-active)' : 'transparent', border: drawingTool === 'text' ? '1px solid var(--border-color)' : 'none' }}
            title="Text Annotations"
          >
            <FileText size={14} style={{ color: drawingTool === 'text' ? 'var(--color-blue)' : 'var(--text-primary)' }} />
          </button>

          <div style={{ flex: 1 }} />
          
          <button className="btn btn-icon-only" style={{ border: 'none' }} title="Watchlist Alerts Settings">
            <Settings size={14} style={{ color: 'var(--text-muted)' }} />
          </button>
        </aside>

        {/* Center Canvas Pane */}
        <div className="center-pane">
          
          {/* Chart Display Area */}
          <div className="chart-area">
            <ChartComponent 
              symbol={activeSymbol} 
              timeframe={timeframe} 
              overlayIndicator={overlayIndicator}
              onPriceUpdate={setCurrentPrice}
            />
          </div>

          {/* Bottom Execution / Optimization Pane */}
          <div className="bottom-pane">
            <div className="tabs">
              <button 
                onClick={() => setActiveBottomTab('backtest')} 
                className={`tab-btn ${activeBottomTab === 'backtest' ? 'active' : ''}`}
              >
                Walk-Forward Optimization Backtester
              </button>
              <button 
                onClick={() => setActiveBottomTab('paper')} 
                className={`tab-btn ${activeBottomTab === 'paper' ? 'active' : ''}`}
              >
                Live Paper Trading
              </button>
            </div>
            
            <div className="tab-content">
              {activeBottomTab === 'backtest' ? (
                <BacktestComponent symbol={activeSymbol} timeframe={timeframe} />
              ) : (
                <PaperTradingComponent activeSymbol={activeSymbol} currentPrice={currentPrice} />
              )}
            </div>
          </div>
          
        </div>

        {/* Right Sidebar Options Panel */}
        <aside className="right-sidebar">
          <div className="tabs" style={{ padding: '0' }}>
            <button 
              onClick={() => setActiveRightTab('market')} 
              className={`tab-btn ${activeRightTab === 'market' ? 'active' : ''}`}
              style={{ flex: 1, textAlign: 'center', fontSize: '11px' }}
            >
              <BarChart2 size={12} style={{ marginRight: '4px', verticalAlign: 'middle' }} />
              Watchlist / Alerts
            </button>
            <button 
              onClick={() => setActiveRightTab('agent')} 
              className={`tab-btn ${activeRightTab === 'agent' ? 'active' : ''}`}
              style={{ flex: 1, textAlign: 'center', fontSize: '11px' }}
            >
              <MessageSquare size={12} style={{ marginRight: '4px', verticalAlign: 'middle' }} />
              Claude AI Agent
            </button>
          </div>

          {activeRightTab === 'market' ? (
            <div style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}>
              <div style={{ flex: 1.2, overflow: 'hidden', borderBottom: '1px solid var(--border-color)' }}>
                <WatchlistComponent activeSymbol={activeSymbol} onSelectSymbol={setActiveSymbol} />
              </div>
              <div style={{ flex: 1.1, overflow: 'hidden' }}>
                <AlertsComponent activeSymbol={activeSymbol} />
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
              <AgentComponent />
            </div>
          )}
        </aside>

      </div>

      {/* CSV Local Path Loader Modal */}
      {showLoaderModal && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          backgroundColor: 'rgba(10, 12, 18, 0.85)', display: 'flex',
          alignItems: 'center', justifyContent: 'center', zIndex: 100
        }}>
          <div style={{
            backgroundColor: 'var(--bg-panel)', border: '1px solid var(--border-color)',
            borderRadius: '8px', padding: '24px', width: '420px', display: 'flex',
            flexDirection: 'column', gap: '14px', boxShadow: 'var(--shadow-lg)'
          }}>
            <h3 style={{ color: 'white', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Database size={16} className="green" /> Import Local Historical CSV
            </h3>
            
            <p style={{ color: 'var(--text-secondary)', fontSize: '11px', lineHeight: '140%' }}>
              Specify the absolute path of a price history CSV on your local filesystem. 
              The CSV must contain columns for <strong>timestamp</strong> (or date), <strong>open</strong>, 
              <strong>high</strong>, <strong>low</strong>, and <strong>close</strong>.
            </p>

            <form onSubmit={handleLoadLocalCSV} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div className="form-group">
                <label className="form-label">Absolute File Path</label>
                <input 
                  type="text" 
                  className="form-input" 
                  placeholder="e.g. C:/data/BTC_1m_historical.csv" 
                  value={localPath}
                  onChange={e => setLocalPath(e.target.value)}
                  required
                />
              </div>

              <div style={{ display: 'flex', gap: '10px' }}>
                <div className="form-group" style={{ flex: 1.5 }}>
                  <label className="form-label">Assign Symbol</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    value={loadSymbol} 
                    onChange={e => setLoadSymbol(e.target.value)} 
                    required 
                  />
                </div>
                <div className="form-group" style={{ flex: 1 }}>
                  <label className="form-label">CSV Base Frequency</label>
                  <select 
                    className="form-select" 
                    value={loadTimeframe} 
                    onChange={e => setLoadTimeframe(e.target.value)}
                  >
                    <option value="1m">1 min</option>
                    <option value="5m">5 min</option>
                    <option value="15m">15 min</option>
                    <option value="1h">1 hour</option>
                    <option value="1d">1 day</option>
                  </select>
                </div>
              </div>

              {loadStatus && (
                <div style={{
                  fontSize: '11px', color: loadStatus.startsWith('Error') ? 'var(--color-red)' : 'var(--color-green)',
                  backgroundColor: 'rgba(0,0,0,0.2)', padding: '6px 8px', borderRadius: '4px', border: '1px solid var(--border-color)'
                }}>
                  {loadStatus}
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '8px' }}>
                <button type="button" className="btn" onClick={() => setShowLoaderModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Load & Cache</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Remote Server Authentication Modal */}
      {showAuthModal && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          backgroundColor: 'rgba(10, 12, 18, 0.85)', display: 'flex',
          alignItems: 'center', justifyContent: 'center', zIndex: 101
        }}>
          <div style={{
            backgroundColor: 'var(--bg-panel)', border: '1px solid var(--border-color)',
            borderRadius: '8px', padding: '24px', width: '380px', display: 'flex',
            flexDirection: 'column', gap: '14px', boxShadow: 'var(--shadow-lg)'
          }}>
            <h3 style={{ color: 'white', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Lock size={16} style={{ color: '#c084fc' }} /> Server Access Credentials
            </h3>
            
            <p style={{ color: 'var(--text-secondary)', fontSize: '11px', lineHeight: '140%' }}>
              Configure username and password for remote API and real-time feeds authorization. Default credentials are <code>admin / admin</code>.
            </p>

            <form onSubmit={handleSaveCredentials} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div className="form-group">
                <label className="form-label">Username</label>
                <input 
                  type="text" 
                  className="form-input" 
                  placeholder="e.g. admin" 
                  value={username}
                  onChange={e => setUsername(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Password</label>
                <input 
                  type="password" 
                  className="form-input" 
                  placeholder="password" 
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  required
                />
              </div>

              {authError && (
                <div style={{
                  fontSize: '11px', color: 'var(--color-red)',
                  backgroundColor: 'rgba(242, 54, 69, 0.05)', padding: '6px 8px', borderRadius: '4px', border: '1px solid var(--color-red)'
                }}>
                  {authError}
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '8px' }}>
                <button type="button" className="btn" onClick={() => setShowAuthModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Authenticate & Save</button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}

export default App;
