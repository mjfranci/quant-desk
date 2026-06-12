import React, { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { getApiBaseUrl, getWebSocketUrl } from '../utils/api';

interface WatchlistComponentProps {
  activeSymbol: string;
  onSelectSymbol: (symbol: string) => void;
}

export const WatchlistComponent: React.FC<WatchlistComponentProps> = ({
  activeSymbol,
  onSelectSymbol
}) => {
  const [symbols, setSymbols] = useState<string[]>([]);
  const [prices, setPrices] = useState<Record<string, { price: number; prevPrice?: number; changePct?: number }>>({});
  const [newSymbol, setNewSymbol] = useState('');

  // Fetch watchlist symbols
  const fetchWatchlist = () => {
    fetch(`${getApiBaseUrl()}/api/watchlist`)
      .then(res => res.json())
      .then(data => {
        if (data && data.symbols) {
          setSymbols(data.symbols);
        }
      })
      .catch(err => console.error("Error fetching watchlist:", err));
  };

  useEffect(() => {
    fetchWatchlist();
  }, []);

  // Set up WebSocket to stream prices of all symbols on watchlist
  useEffect(() => {
    const socket = new WebSocket(getWebSocketUrl());

    socket.onopen = () => {
      // Subscribe to all watchlist symbols
      symbols.forEach(sym => {
        socket.send(JSON.stringify({ type: 'subscribe', symbol: sym }));
      });
    };

    socket.onmessage = (event) => {
      const payload = JSON.parse(event.data);
      if (payload.type === 'tick') {
        const tick = payload.data;
        setPrices(prev => {
          const current = prev[tick.symbol];
          const prevPrice = current ? current.price : tick.open;
          const changePct = tick.open ? ((tick.price - tick.open) / tick.open) * 100 : 0.0;
          return {
            ...prev,
            [tick.symbol]: {
              price: tick.price,
              prevPrice,
              changePct
            }
          };
        });
      }
    };

    return () => {
      socket.close();
    };
  }, [symbols]);

  const handleAddSymbol = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanSym = newSymbol.trim().toUpperCase();
    if (!cleanSym || symbols.includes(cleanSym)) return;

    const updated = [...symbols, cleanSym];
    setSymbols(updated);
    setNewSymbol('');

    // Save to backend
    fetch(`${getApiBaseUrl()}/api/watchlist`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ symbols: updated.join(',') })
    }).catch(err => console.error("Error saving watchlist:", err));
  };

  const handleRemoveSymbol = (sym: string, e: React.MouseEvent) => {
    e.stopPropagation(); // Don't select symbol on click delete
    const updated = symbols.filter(s => s !== sym);
    setSymbols(updated);

    // Save to backend
    fetch(`${getApiBaseUrl()}/api/watchlist`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ symbols: updated.join(',') })
    }).catch(err => console.error("Error saving watchlist:", err));
  };

  return (
    <div className="watchlist-container">
      <div className="panel-header">
        <span className="panel-title">Watchlist</span>
      </div>

      {/* Add Symbol Input */}
      <form onSubmit={handleAddSymbol} style={{ display: 'flex', gap: '8px', padding: '12px' }}>
        <input
          type="text"
          placeholder="Add symbol... e.g. BTCUSDT"
          className="form-input"
          value={newSymbol}
          onChange={e => setNewSymbol(e.target.value)}
          style={{ flex: 1, fontSize: '11px', height: '28px', padding: '4px 8px' }}
        />
        <button type="submit" className="btn btn-primary" style={{ padding: '0 8px', height: '28px' }}>
          <Plus size={14} />
        </button>
      </form>

      {/* Watchlist Table */}
      <div className="watchlist-list">
        {symbols.map(sym => {
          const stats = prices[sym];
          const isUp = stats ? stats.price >= (stats.prevPrice || 0) : true;
          const change = stats?.changePct || 0.0;
          
          return (
            <div
              key={sym}
              onClick={() => onSelectSymbol(sym)}
              className={`watchlist-item ${sym === activeSymbol ? 'active' : ''}`}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span className="watchlist-symbol">{sym}</span>
              </div>
              
              <div className="watchlist-right">
                <span className={`watchlist-price text-mono ${stats ? (isUp ? 'green' : 'red') : ''}`}>
                  {stats ? stats.price.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '-'}
                </span>
                <span className={`watchlist-change ${change >= 0 ? 'green' : 'red'}`}>
                  {change >= 0 ? '+' : ''}{change.toFixed(2)}%
                </span>
              </div>

              <button
                onClick={(e) => handleRemoveSymbol(sym, e)}
                style={{
                  border: 'none',
                  background: 'none',
                  color: 'var(--text-muted)',
                  cursor: 'pointer',
                  marginLeft: '8px',
                  display: 'inline-flex',
                  alignItems: 'center'
                }}
              >
                <Trash2 size={12} />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};
