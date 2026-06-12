import React, { useEffect, useState } from 'react';
import confetti from 'canvas-confetti';
import { DollarSign, RotateCcw, AlertTriangle } from 'lucide-react';
import { getApiBaseUrl } from '../utils/api';
interface PaperTradingComponentProps {
  activeSymbol: string;
  currentPrice: number;
}

interface Position {
  symbol: string;
  side: string;
  qty: number;
  entry_price: number;
  current_price: number;
  unrealized_pnl: number;
  value: number;
}

interface Order {
  order_id: string;
  symbol: string;
  side: string;
  qty: number;
  price: number;
  execution_price: number;
  fee_paid: number;
  slippage: number;
  status: string;
  timestamp: string;
}

interface Portfolio {
  broker: string;
  cash: number;
  equity: number;
  unrealized_pnl: number;
  positions: Position[];
  orders: Order[];
}

export const PaperTradingComponent: React.FC<PaperTradingComponentProps> = ({
  activeSymbol,
  currentPrice
}) => {
  const [broker, setBroker] = useState('Binance');
  const [qty, setQty] = useState('1');
  const [slippagePct, setSlippagePct] = useState('0.05'); // 0.05%
  const [portfolio, setPortfolio] = useState<Portfolio | null>(null);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const fetchPortfolio = () => {
    fetch(`${getApiBaseUrl()}/api/paper/portfolio?broker=${broker}`)
      .then(res => res.json())
      .then(data => {
        if (data && !data.error) {
          setPortfolio(data);
        }
      })
      .catch(err => console.error("Error fetching portfolio:", err));
  };

  useEffect(() => {
    fetchPortfolio();
    // Poll portfolio state every 2 seconds to refresh live valuations
    const interval = setInterval(fetchPortfolio, 2000);
    return () => clearInterval(interval);
  }, [broker]);

  const handleOrder = (side: 'buy' | 'sell') => {
    setError('');
    setSuccessMsg('');

    const payload = {
      broker,
      symbol: activeSymbol,
      side,
      qty: parseFloat(qty),
      slippage_pct: parseFloat(slippagePct) / 100
    };

    fetch(`${getApiBaseUrl()}/api/paper/order`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })
      .then(res => {
        if (!res.ok) {
          return res.json().then(e => { throw new Error(e.detail || "Trade failed") });
        }
        return res.json();
      })
      .then(data => {
        setSuccessMsg(data.message);
        fetchPortfolio();
        
        // Celebrate a winning transaction
        if (side === 'sell') {
          // Find if we closed a position with positive PnL (rough check)
          confetti({
            particleCount: 80,
            spread: 60,
            origin: { y: 0.8 }
          });
        }
      })
      .catch(err => {
        setError(err.message || "Execution error");
      });
  };

  const handleReset = () => {
    if (!window.confirm(`Are you sure you want to reset your ${broker} mock balance to $100,000.00? This clears all positions.`)) {
      return;
    }
    
    fetch(`${getApiBaseUrl()}/api/paper/reset`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ broker, balance: 100000.0 })
    })
      .then(() => fetchPortfolio())
      .catch(err => console.error(err));
  };

  return (
    <div style={{ display: 'flex', flex: 1, gap: '16px', height: '100%', overflow: 'hidden' }}>
      
      {/* Controls Column (Left) */}
      <div style={{ width: '260px', overflowY: 'auto', borderRight: '1px solid var(--border-color)', paddingRight: '16px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <div className="form-group">
          <label className="form-label">Active Broker Account</label>
          <select className="form-select" value={broker} onChange={e => setBroker(e.target.value)}>
            <option value="Binance">Binance (0.1% Spot)</option>
            <option value="Coinbase">Coinbase (0.6% Taker)</option>
            <option value="IBKR">Interactive Brokers ($0.005/sh)</option>
            <option value="Alpaca">Alpaca (0% Stock Commission)</option>
            <option value="Custom">Custom Settings</option>
          </select>
        </div>

        <div style={{ padding: '8px 12px', backgroundColor: 'var(--bg-active)', borderRadius: '4px', border: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ color: 'var(--text-secondary)' }}>Current Price</span>
          <span className="text-mono" style={{ fontWeight: 600, color: 'white' }}>
            ${currentPrice > 0 ? currentPrice.toLocaleString(undefined, { minimumFractionDigits: 2 }) : '-'}
          </span>
        </div>

        <div style={{ display: 'flex', gap: '8px' }}>
          <div className="form-group" style={{ flex: 1.2 }}>
            <label className="form-label">Quantity</label>
            <input type="number" className="form-input" value={qty} onChange={e => setQty(e.target.value)} min="0.00001" step="any" />
          </div>
          <div className="form-group" style={{ flex: 0.8 }}>
            <label className="form-label">Slippage (%)</label>
            <input type="number" className="form-input" value={slippagePct} onChange={e => setSlippagePct(e.target.value)} step="0.01" />
          </div>
        </div>

        <div style={{ display: 'flex', gap: '10px', marginTop: '4px' }}>
          <button onClick={() => handleOrder('buy')} className="btn btn-green" style={{ flex: 1, height: '36px', fontWeight: 600 }}>
            Market BUY
          </button>
          <button onClick={() => handleOrder('sell')} className="btn btn-red" style={{ flex: 1, height: '36px', fontWeight: 600 }}>
            Market SELL
          </button>
        </div>

        {error && (
          <div style={{ display: 'flex', gap: '6px', fontSize: '11px', color: 'var(--color-red)', padding: '6px', border: '1px solid var(--color-red)', borderRadius: '4px', backgroundColor: 'rgba(242, 54, 69, 0.03)' }}>
            <AlertTriangle size={14} style={{ flexShrink: 0 }} />
            <span>{error}</span>
          </div>
        )}

        {successMsg && (
          <div style={{ fontSize: '11px', color: 'var(--color-green)', padding: '6px', border: '1px solid var(--color-green)', borderRadius: '4px', backgroundColor: 'rgba(8, 153, 129, 0.03)' }}>
            {successMsg}
          </div>
        )}

        <button onClick={handleReset} className="btn" style={{ width: '100%', display: 'flex', gap: '6px', alignItems: 'center', justifyContent: 'center', fontSize: '11px', height: '28px', marginTop: '12px' }}>
          <RotateCcw size={12} /> Reset Balance ($100k)
        </button>
      </div>

      {/* Valuation & Logs Panels (Right) */}
      <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '16px' }}>
        
        {/* Balances Valuation Row */}
        {portfolio && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '12px' }}>
            <div style={{ backgroundColor: 'var(--bg-active)', padding: '8px 12px', borderRadius: '4px', border: '1px solid var(--border-color)' }}>
              <div style={{ fontSize: '9px', color: 'var(--text-secondary)' }}>AVAILABLE CASH</div>
              <div className="text-mono" style={{ fontSize: '16px', fontWeight: 700, marginTop: '2px', color: 'white' }}>
                ${portfolio.cash.toLocaleString(undefined, { minimumFractionDigits: 2 })}
              </div>
            </div>
            <div style={{ backgroundColor: 'var(--bg-active)', padding: '8px 12px', borderRadius: '4px', border: '1px solid var(--border-color)' }}>
              <div style={{ fontSize: '9px', color: 'var(--text-secondary)' }}>TOTAL EQUITY</div>
              <div className="text-mono" style={{ fontSize: '16px', fontWeight: 700, marginTop: '2px', color: 'white' }}>
                ${portfolio.equity.toLocaleString(undefined, { minimumFractionDigits: 2 })}
              </div>
            </div>
            <div style={{ backgroundColor: 'var(--bg-active)', padding: '8px 12px', borderRadius: '4px', border: '1px solid var(--border-color)' }}>
              <div style={{ fontSize: '9px', color: 'var(--text-secondary)' }}>UNREALIZED PNL</div>
              <div className={`text-mono ${portfolio.unrealized_pnl >= 0 ? 'green' : 'red'}`} style={{ fontSize: '16px', fontWeight: 700, marginTop: '2px' }}>
                ${portfolio.unrealized_pnl >= 0 ? '+' : ''}{portfolio.unrealized_pnl.toLocaleString(undefined, { minimumFractionDigits: 2 })}
              </div>
            </div>
            <div style={{ backgroundColor: 'var(--bg-active)', padding: '8px 12px', borderRadius: '4px', border: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <DollarSign size={14} className="green" />
              <div style={{ fontSize: '10px' }}>
                <span className="green" style={{ fontWeight: 600 }}>Active Feeds</span>
                <span style={{ display: 'block', color: 'var(--text-secondary)', fontSize: '9px' }}>Mock Execution Mode</span>
              </div>
            </div>
          </div>
        )}

        {/* Positions Table */}
        <div>
          <span className="panel-title" style={{ fontSize: '11px', display: 'block', marginBottom: '6px' }}>Active Positions</span>
          <table className="log-table">
            <thead>
              <tr>
                <th>Asset</th>
                <th>Side</th>
                <th>Quantity</th>
                <th>Entry Price</th>
                <th>Mark Price</th>
                <th>Unrealized PNL</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {portfolio?.positions.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No open positions.</td>
                </tr>
              ) : (
                portfolio?.positions.map(pos => (
                  <tr key={pos.symbol}>
                    <td style={{ fontWeight: 600, color: 'white' }}>{pos.symbol}</td>
                    <td className="green" style={{ textTransform: 'uppercase' }}>{pos.side}</td>
                    <td className="text-mono">{pos.qty}</td>
                    <td className="text-mono">${pos.entry_price.toFixed(2)}</td>
                    <td className="text-mono">${pos.current_price.toFixed(2)}</td>
                    <td className={`text-mono ${pos.unrealized_pnl >= 0 ? 'green' : 'red'}`}>
                      ${pos.unrealized_pnl >= 0 ? '+' : ''}{pos.unrealized_pnl.toFixed(2)}
                    </td>
                    <td>
                      <button
                        onClick={() => {
                          setQty(pos.qty.toString());
                          handleOrder('sell');
                        }}
                        className="btn btn-red"
                        style={{ padding: '2px 6px', fontSize: '10px' }}
                      >
                        Market Close
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Orders Table */}
        <div>
          <span className="panel-title" style={{ fontSize: '11px', display: 'block', marginBottom: '6px' }}>Order Execution Logs</span>
          <div style={{ maxHeight: '120px', overflowY: 'auto' }}>
            <table className="log-table">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>ID</th>
                  <th>Symbol</th>
                  <th>Side</th>
                  <th>Quantity</th>
                  <th>Execution Price</th>
                  <th>Commission</th>
                  <th>Slippage</th>
                </tr>
              </thead>
              <tbody>
                {portfolio?.orders.length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No order logs.</td>
                  </tr>
                ) : (
                  portfolio?.orders.map(ord => (
                    <tr key={ord.order_id}>
                      <td style={{ fontSize: '10px' }}>{ord.timestamp.split(' ')[1] || ord.timestamp}</td>
                      <td className="text-mono" style={{ fontSize: '10px' }}>{ord.order_id}</td>
                      <td>{ord.symbol}</td>
                      <td className={ord.side === 'buy' ? 'green' : 'red'} style={{ textTransform: 'uppercase' }}>{ord.side}</td>
                      <td className="text-mono">{ord.qty}</td>
                      <td className="text-mono">${ord.execution_price.toFixed(2)}</td>
                      <td className="text-mono">${ord.fee_paid.toFixed(2)}</td>
                      <td className="text-mono">${ord.slippage.toFixed(2)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

      </div>
    </div>
  );
};
