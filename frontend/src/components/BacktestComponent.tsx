import React, { useState } from 'react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip } from 'recharts';
import { Play, TrendingUp, AlertCircle, Cpu } from 'lucide-react';
import { getApiBaseUrl } from '../utils/api';

interface BacktestComponentProps {
  symbol: string;
  timeframe: string;
}

export const BacktestComponent: React.FC<BacktestComponentProps> = ({
  symbol,
  timeframe
}) => {
  const [strategy, setStrategy] = useState('sma_crossover');
  const [broker, setBroker] = useState('Binance');
  const [initialBalance] = useState('100000');
  const [slippage, setSlippage] = useState('0.05'); // 0.05%
  
  // WFO settings
  const [splits, setSplits] = useState('4');
  const [trainRatio, setTrainRatio] = useState('0.7');
  const [anchored, setAnchored] = useState(false);

  // Strategy param grids (input as comma-separated lists for optimization sweeps)
  const [smaFastGrid, setSmaFastGrid] = useState('5, 10, 15');
  const [smaSlowGrid, setSmaSlowGrid] = useState('20, 30, 40');
  const [rsiPeriodGrid, setRsiPeriodGrid] = useState('10, 14, 20');
  const [rsiOversoldGrid, setRsiOversoldGrid] = useState('25, 30');
  const [rsiOverboughtGrid, setRsiOverboughtGrid] = useState('70, 75');
  const [macdFastGrid, setMacdFastGrid] = useState('10, 12');
  const [macdSlowGrid, setMacdSlowGrid] = useState('24, 26');

  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<any | null>(null);
  const [error, setError] = useState('');

  const parseGridString = (str: string): number[] => {
    return str.split(',').map(s => parseFloat(s.trim())).filter(n => !isNaN(n));
  };

  const handleRunBacktest = () => {
    setLoading(true);
    setError('');
    setResults(null);

    // Build parameter grid depending on strategy
    let paramGrid: Record<string, number[]> = {};
    if (strategy === 'sma_crossover') {
      paramGrid = {
        fast_period: parseGridString(smaFastGrid),
        slow_period: parseGridString(smaSlowGrid)
      };
    } else if (strategy === 'rsi_mean_reversion') {
      paramGrid = {
        rsi_period: parseGridString(rsiPeriodGrid),
        oversold_threshold: parseGridString(rsiOversoldGrid),
        overbought_threshold: parseGridString(rsiOverboughtGrid)
      };
    } else if (strategy === 'macd_trend') {
      paramGrid = {
        fast_period: parseGridString(macdFastGrid),
        slow_period: parseGridString(macdSlowGrid),
        signal_period: [9]
      };
    }

    const payload = {
      symbol,
      timeframe,
      strategy,
      param_grid: paramGrid,
      broker,
      slippage_pct: parseFloat(slippage) / 100,
      initial_balance: parseFloat(initialBalance),
      num_splits: parseInt(splits),
      train_ratio: parseFloat(trainRatio),
      anchored
    };

    fetch(`${getApiBaseUrl()}/api/backtest/run_wfo`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })
      .then(res => {
        if (!res.ok) {
          return res.json().then(e => { throw new Error(e.detail || "Server error") });
        }
        return res.json();
      })
      .then(data => {
        if (data.error) {
          setError(data.error);
        } else {
          setResults(data);
        }
        setLoading(false);
      })
      .catch(err => {
        setError(err.message || "Failed to complete backtest.");
        setLoading(false);
      });
  };

  return (
    <div style={{ display: 'flex', flex: 1, gap: '16px', height: '100%', overflow: 'hidden' }}>
      
      {/* Settings Form Left Column */}
      <div style={{ width: '260px', overflowY: 'auto', borderRight: '1px solid var(--border-color)', paddingRight: '16px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <div className="form-group">
          <label className="form-label">Strategy</label>
          <select className="form-select" value={strategy} onChange={e => setStrategy(e.target.value)}>
            <option value="sma_crossover">SMA Crossover</option>
            <option value="rsi_mean_reversion">RSI Mean Reversion</option>
            <option value="macd_trend">MACD Trend Follow</option>
          </select>
        </div>

        {/* Dynamic Parameter Grid Settings */}
        {strategy === 'sma_crossover' && (
          <>
            <div className="form-group">
              <label className="form-label">Fast EMA/SMA Grid</label>
              <input type="text" className="form-input" value={smaFastGrid} onChange={e => setSmaFastGrid(e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label">Slow EMA/SMA Grid</label>
              <input type="text" className="form-input" value={smaSlowGrid} onChange={e => setSmaSlowGrid(e.target.value)} />
            </div>
          </>
        )}

        {strategy === 'rsi_mean_reversion' && (
          <>
            <div className="form-group">
              <label className="form-label">RSI Period Grid</label>
              <input type="text" className="form-input" value={rsiPeriodGrid} onChange={e => setRsiPeriodGrid(e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label">Oversold Grid</label>
              <input type="text" className="form-input" value={rsiOversoldGrid} onChange={e => setRsiOversoldGrid(e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label">Overbought Grid</label>
              <input type="text" className="form-input" value={rsiOverboughtGrid} onChange={e => setRsiOverboughtGrid(e.target.value)} />
            </div>
          </>
        )}

        {strategy === 'macd_trend' && (
          <>
            <div className="form-group">
              <label className="form-label">MACD Fast Period Grid</label>
              <input type="text" className="form-input" value={macdFastGrid} onChange={e => setMacdFastGrid(e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label">MACD Slow Period Grid</label>
              <input type="text" className="form-input" value={macdSlowGrid} onChange={e => setMacdSlowGrid(e.target.value)} />
            </div>
          </>
        )}

        <div className="form-group">
          <label className="form-label">Broker Profile</label>
          <select className="form-select" value={broker} onChange={e => setBroker(e.target.value)}>
            <option value="Binance">Binance (0.1% Spot)</option>
            <option value="Coinbase">Coinbase (0.6% Taker)</option>
            <option value="IBKR">Interactive Brokers ($0.005/sh)</option>
            <option value="Alpaca">Alpaca (0% Stock Commission)</option>
            <option value="Custom">Custom Settings</option>
          </select>
        </div>

        <div style={{ display: 'flex', gap: '8px' }}>
          <div className="form-group" style={{ flex: 1 }}>
            <label className="form-label">Slippage (%)</label>
            <input type="number" className="form-input" value={slippage} onChange={e => setSlippage(e.target.value)} />
          </div>
          <div className="form-group" style={{ flex: 1 }}>
            <label className="form-label">Splits (WFO)</label>
            <input type="number" className="form-input" value={splits} onChange={e => setSplits(e.target.value)} />
          </div>
        </div>

        <div style={{ display: 'flex', gap: '8px' }}>
          <div className="form-group" style={{ flex: 1 }}>
            <label className="form-label">Train Ratio</label>
            <input type="number" className="form-input" value={trainRatio} onChange={e => setTrainRatio(e.target.value)} step="0.05" />
          </div>
          <div className="form-group" style={{ flex: 1, display: 'flex', alignItems: 'center', gap: '4px', marginTop: '16px' }}>
            <input type="checkbox" id="anchored" checked={anchored} onChange={e => setAnchored(e.target.checked)} />
            <label htmlFor="anchored" className="form-label" style={{ cursor: 'pointer' }}>Anchored</label>
          </div>
        </div>

        <button onClick={handleRunBacktest} disabled={loading} className="btn btn-primary" style={{ width: '100%', marginTop: '8px' }}>
          {loading ? "Optimizing..." : <><Play size={12} /> Run Backtest</>}
        </button>
      </div>

      {/* Results Right Panel */}
      <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {loading && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', gap: '12px' }}>
            <Cpu size={32} className="green" style={{ animation: 'spin 2s linear infinite' }} />
            <span>Running Walk-Forward Optimization parameter sweeps on historical database bars...</span>
          </div>
        )}
        
        {error && (
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center', color: 'var(--color-red)', padding: '16px', border: '1px solid var(--color-red)', borderRadius: '6px', backgroundColor: 'rgba(242, 54, 69, 0.05)' }}>
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
        )}

        {!results && !loading && !error && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--text-muted)' }}>
            <TrendingUp size={36} />
            <span style={{ marginTop: '8px' }}>Configure Walk-Forward sweeps and tap "Run Backtest" to generate returns metrics.</span>
          </div>
        )}

        {results && (
          <>
            {/* Metric Boxes Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '12px' }}>
              <div style={{ backgroundColor: 'var(--bg-active)', padding: '12px', borderRadius: '6px', border: '1px solid var(--border-color)' }}>
                <div style={{ fontSize: '10px', color: 'var(--text-secondary)' }}>OUT-OF-SAMPLE RETURN</div>
                <div className={`text-mono ${results.total_return >= 0 ? 'green' : 'red'}`} style={{ fontSize: '20px', fontWeight: 700, marginTop: '4px' }}>
                  {results.total_return}%
                </div>
              </div>
              <div style={{ backgroundColor: 'var(--bg-active)', padding: '12px', borderRadius: '6px', border: '1px solid var(--border-color)' }}>
                <div style={{ fontSize: '10px', color: 'var(--text-secondary)' }}>SHARPE RATIO</div>
                <div className="text-mono" style={{ fontSize: '20px', fontWeight: 700, marginTop: '4px', color: 'white' }}>
                  {results.sharpe_ratio}
                </div>
              </div>
              <div style={{ backgroundColor: 'var(--bg-active)', padding: '12px', borderRadius: '6px', border: '1px solid var(--border-color)' }}>
                <div style={{ fontSize: '10px', color: 'var(--text-secondary)' }}>MAX DRAWDOWN</div>
                <div className="text-mono red" style={{ fontSize: '20px', fontWeight: 700, marginTop: '4px' }}>
                  {results.max_drawdown}%
                </div>
              </div>
              <div style={{ backgroundColor: 'var(--bg-active)', padding: '12px', borderRadius: '6px', border: '1px solid var(--border-color)' }}>
                <div style={{ fontSize: '10px', color: 'var(--text-secondary)' }}>WIN RATE</div>
                <div className="text-mono green" style={{ fontSize: '20px', fontWeight: 700, marginTop: '4px' }}>
                  {results.win_rate}%
                </div>
              </div>
            </div>

            {/* Equity Curve Chart */}
            <div style={{ height: '140px', backgroundColor: 'var(--bg-main)', border: '1px solid var(--border-color)', borderRadius: '6px', padding: '10px' }}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={results.equity_curve}>
                  <defs>
                    <linearGradient id="colorEq" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--color-blue)" stopOpacity={0.2}/>
                      <stop offset="95%" stopColor="var(--color-blue)" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <Tooltip
                    contentStyle={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-color)' }}
                    labelStyle={{ color: 'var(--text-secondary)', fontSize: '10px' }}
                    itemStyle={{ color: 'var(--color-blue)', fontSize: '11px' }}
                  />
                  <XAxis dataKey="timestamp" hide />
                  <YAxis hide domain={['auto', 'auto']} />
                  <Area type="monotone" dataKey="equity" stroke="var(--color-blue)" strokeWidth={1.5} fillOpacity={1} fill="url(#colorEq)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>

            {/* Split parameter Choices */}
            <div>
              <span className="panel-title" style={{ fontSize: '11px', display: 'block', marginBottom: '6px' }}>WFO Optimization Parameters History</span>
              <table className="log-table">
                <thead>
                  <tr>
                    <th>Split</th>
                    <th>Train Segment</th>
                    <th>Test Segment</th>
                    <th>Optimized Params</th>
                    <th>Train Return</th>
                  </tr>
                </thead>
                <tbody>
                  {results.splits_history?.map((s: any) => (
                    <tr key={s.split}>
                      <td>{s.split}</td>
                      <td style={{ fontSize: '10px' }}>{s.train_start.split(' ')[0]} to {s.train_end.split(' ')[0]}</td>
                      <td style={{ fontSize: '10px' }}>{s.test_start.split(' ')[0]} to {s.test_end.split(' ')[0]}</td>
                      <td className="text-mono" style={{ fontSize: '11px', color: 'white' }}>{JSON.stringify(s.optimized_params)}</td>
                      <td className="green">{s.train_return.toFixed(1)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Trades executed out of sample */}
            <div>
              <span className="panel-title" style={{ fontSize: '11px', display: 'block', marginBottom: '6px', marginTop: '6px' }}>Out-Of-Sample Execution Logs</span>
              <table className="log-table">
                <thead>
                  <tr>
                    <th>Entry Time</th>
                    <th>Exit Time</th>
                    <th>Buy Price</th>
                    <th>Sell Price</th>
                    <th>Fee Paid</th>
                    <th>PNL</th>
                  </tr>
                </thead>
                <tbody>
                  {results.trades?.map((t: any, idx: number) => (
                    <tr key={idx}>
                      <td style={{ fontSize: '11px' }}>{t.entry_time}</td>
                      <td style={{ fontSize: '11px' }}>{t.exit_time}</td>
                      <td className="text-mono">{t.entry_price.toFixed(2)}</td>
                      <td className="text-mono">{t.exit_price.toFixed(2)}</td>
                      <td className="text-mono">${t.fee.toFixed(2)}</td>
                      <td className={`text-mono ${t.pnl >= 0 ? 'green' : 'red'}`}>
                        ${t.pnl.toFixed(2)} ({t.pnl_pct.toFixed(2)}%)
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

    </div>
  );
};
