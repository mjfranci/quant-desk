import React, { useEffect, useState } from 'react';
import { Bell, Trash2, ShieldAlert } from 'lucide-react';
import { getApiBaseUrl } from '../utils/api';

interface AlertsComponentProps {
  activeSymbol: string;
}

interface Alert {
  id: string;
  symbol: string;
  timeframe: string;
  condition_type: string;
  expression: string;
  is_triggered: number;
  created_at: string;
}

export const AlertsComponent: React.FC<AlertsComponentProps> = ({ activeSymbol }) => {
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [timeframe, setTimeframe] = useState('1m');
  const [condType, setCondType] = useState('price');
  
  // Price Alert inputs
  const [priceOp, setPriceOp] = useState('>');
  const [priceVal, setPriceVal] = useState('');

  // Indicator Alert inputs
  const [indType, setIndType] = useState('rsi(14)');
  const [indOp, setIndOp] = useState('>');
  const [indVal, setIndVal] = useState('70');

  const fetchAlerts = () => {
    fetch(`${getApiBaseUrl()}/api/alerts`)
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) {
          setAlerts(data);
        }
      })
      .catch(err => console.error("Error fetching alerts:", err));
  };

  useEffect(() => {
    fetchAlerts();
    // Poll alerts every 4 seconds to sync triggered status
    const interval = setInterval(fetchAlerts, 4000);
    return () => clearInterval(interval);
  }, []);

  const handleCreateAlert = (e: React.FormEvent) => {
    e.preventDefault();
    
    let expression = '';
    if (condType === 'price') {
      if (!priceVal) return;
      expression = `price ${priceOp} ${priceVal}`;
    } else {
      if (!indVal) return;
      expression = `${indType} ${indOp} ${indVal}`;
    }

    const payload = {
      symbol: activeSymbol,
      timeframe,
      condition_type: condType,
      expression
    };

    fetch(`${getApiBaseUrl()}/api/alerts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })
      .then(res => res.json())
      .then(() => {
        fetchAlerts();
        setPriceVal('');
      })
      .catch(err => console.error("Error creating alert:", err));
  };

  const handleDeleteAlert = (alertId: string) => {
    fetch(`${getApiBaseUrl()}/api/alerts/${alertId}`, {
      method: 'DELETE'
    })
      .then(() => fetchAlerts())
      .catch(err => console.error("Error deleting alert:", err));
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div className="panel-header">
        <span className="panel-title" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <Bell size={14} /> Alerts Manager
        </span>
      </div>

      {/* Alert Creator Form */}
      <form onSubmit={handleCreateAlert} style={{ padding: '12px', borderBottom: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <div style={{ display: 'flex', gap: '8px' }}>
          <div className="form-group" style={{ flex: 1 }}>
            <label className="form-label" style={{ fontSize: '10px' }}>Symbol</label>
            <input type="text" className="form-input" value={activeSymbol} disabled style={{ opacity: 0.7, padding: '4px 6px', height: '28px', fontSize: '11px' }} />
          </div>
          <div className="form-group" style={{ flex: 1 }}>
            <label className="form-label" style={{ fontSize: '10px' }}>Timeframe</label>
            <select className="form-select" value={timeframe} onChange={e => setTimeframe(e.target.value)} style={{ padding: '4px 6px', height: '28px', fontSize: '11px' }}>
              <option value="1m">1 min</option>
              <option value="5m">5 min</option>
              <option value="15m">15 min</option>
              <option value="1h">1 hour</option>
            </select>
          </div>
        </div>

        <div className="form-group">
          <label className="form-label" style={{ fontSize: '10px' }}>Condition</label>
          <select className="form-select" value={condType} onChange={e => setCondType(e.target.value)} style={{ padding: '4px 6px', height: '28px', fontSize: '11px' }}>
            <option value="price">Price Action</option>
            <option value="indicator">Indicator Logic</option>
          </select>
        </div>

        {condType === 'price' ? (
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Price</span>
            <select className="form-select" value={priceOp} onChange={e => setPriceOp(e.target.value)} style={{ width: '60px', padding: '4px', height: '28px', fontSize: '11px' }}>
              <option value=">">&gt;</option>
              <option value="<">&lt;</option>
            </select>
            <input
              type="number"
              placeholder="Value... e.g. 71000"
              className="form-input"
              value={priceVal}
              onChange={e => setPriceVal(e.target.value)}
              style={{ flex: 1, padding: '4px 8px', height: '28px', fontSize: '11px' }}
            />
          </div>
        ) : (
          <div style={{ display: 'flex', gap: '6px', flexDirection: 'column' }}>
            <div style={{ display: 'flex', gap: '6px' }}>
              <select className="form-select" value={indType} onChange={e => setIndType(e.target.value)} style={{ flex: 1.5, padding: '4px', height: '28px', fontSize: '11px' }}>
                <option value="rsi(14)">RSI (14)</option>
                <option value="close > ema(20)">Price Crossover EMA(20)</option>
                <option value="macd_hist">MACD Histogram</option>
              </select>
              <select className="form-select" value={indOp} onChange={e => setIndOp(e.target.value)} style={{ flex: 0.5, padding: '4px', height: '28px', fontSize: '11px' }}>
                <option value=">">&gt;</option>
                <option value="<">&lt;</option>
              </select>
              <input
                type="text"
                placeholder="Val"
                className="form-input"
                value={indVal}
                onChange={e => setIndVal(e.target.value)}
                style={{ width: '50px', padding: '4px', height: '28px', fontSize: '11px' }}
              />
            </div>
          </div>
        )}

        <button type="submit" className="btn btn-primary" style={{ height: '30px', fontSize: '11px', marginTop: '4px' }}>
          Create Discord Alert
        </button>
      </form>

      {/* Alerts List */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '12px' }}>
        {alerts.length === 0 ? (
          <div style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '20px 0' }}>
            No active alerts configured.
          </div>
        ) : (
          alerts.map(al => (
            <div key={al.id} className={`alert-row ${al.is_triggered ? 'triggered' : ''}`}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span style={{ fontWeight: 600, color: 'white' }}>{al.symbol}</span>
                  <span style={{ fontSize: '10px', backgroundColor: 'var(--bg-active)', padding: '1px 4px', borderRadius: '3px' }}>
                    {al.timeframe}
                  </span>
                  {al.is_triggered === 1 && (
                    <span className="red" style={{ fontSize: '10px', display: 'flex', alignItems: 'center', gap: '2px', fontWeight: 500 }}>
                      <ShieldAlert size={10} /> Fired
                    </span>
                  )}
                </div>
                <span className="alert-expr text-mono" style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                  {al.expression}
                </span>
              </div>

              <button
                onClick={() => handleDeleteAlert(al.id)}
                style={{
                  border: 'none',
                  background: 'none',
                  color: 'var(--text-muted)',
                  cursor: 'pointer'
                }}
              >
                <Trash2 size={12} />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
