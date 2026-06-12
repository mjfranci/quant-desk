import React, { useEffect, useRef, useState } from 'react';
import { createChart, CandlestickSeries, HistogramSeries, LineSeries } from 'lightweight-charts';
import type { Time } from 'lightweight-charts';
import { getApiBaseUrl, getWebSocketUrl } from '../utils/api';

interface ChartComponentProps {
  symbol: string;
  timeframe: string;
  overlayIndicator: string; // 'none', 'sma20', 'ema50'
  onPriceUpdate: (price: number) => void;
}

export const ChartComponent: React.FC<ChartComponentProps> = ({
  symbol,
  timeframe,
  overlayIndicator,
  onPriceUpdate
}) => {
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<any>(null);
  const candleSeriesRef = useRef<any>(null);
  const volumeSeriesRef = useRef<any>(null);
  const indicatorSeriesRef = useRef<any>(null);
  const lastCandleRef = useRef<{ time: number; open: number; high: number; low: number; close: number; volume: number } | null>(null);
  const timeframeRef = useRef(timeframe);

  useEffect(() => {
    timeframeRef.current = timeframe;
  }, [timeframe]);
  
  const [loading, setLoading] = useState(false);

  // Helper: Simple client-side SMA/EMA calculations
  const calculateSMA = (data: any[], period: number) => {
    const smaData = [];
    for (let i = 0; i < data.length; i++) {
      if (i < period - 1) continue;
      let sum = 0;
      for (let j = 0; j < period; j++) {
        sum += data[i - j].close;
      }
      smaData.push({
        time: data[i].time,
        value: sum / period
      });
    }
    return smaData;
  };

  const calculateEMA = (data: any[], period: number) => {
    const emaData = [];
    if (data.length < period) return [];
    
    // First EMA value is SMA
    let smaSum = 0;
    for (let i = 0; i < period; i++) {
      smaSum += data[i].close;
    }
    let prevEma = smaSum / period;
    emaData.push({ time: data[period - 1].time, value: prevEma });
    
    const k = 2 / (period + 1);
    for (let i = period; i < data.length; i++) {
      const currentEma = data[i].close * k + prevEma * (1 - k);
      emaData.push({ time: data[i].time, value: currentEma });
      prevEma = currentEma;
    }
    return emaData;
  };

  const getAlignedTime = (timestampStr: string, tf: string): number => {
    const date = new Date(timestampStr);
    const sec = Math.floor(date.getTime() / 1000);
    
    if (tf === '1m') {
      return Math.floor(sec / 60) * 60;
    } else if (tf === '5m') {
      return Math.floor(sec / 300) * 300;
    } else if (tf === '15m') {
      return Math.floor(sec / 900) * 900;
    } else if (tf === '1h') {
      return Math.floor(sec / 3600) * 3600;
    } else if (tf === '1d' || tf === '1D') {
      const roundedDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());
      return Math.floor(roundedDate.getTime() / 1000);
    }
    return sec;
  };

  // 1. Fetch History and Render Chart
  useEffect(() => {
    if (!chartContainerRef.current) return;

    setLoading(true);
    
    // Initialize chart
    const chart = createChart(chartContainerRef.current, {
      width: chartContainerRef.current.clientWidth,
      height: 450,
      layout: {
        background: { type: 'solid' as any, color: '#131722' },
        textColor: '#d1d4dc',
      },
      grid: {
        vertLines: { color: 'rgba(42, 46, 57, 0.2)' },
        horzLines: { color: 'rgba(42, 46, 57, 0.2)' },
      },
      crosshair: {
        mode: 1, // Magnet mode
      },
      timeScale: {
        borderColor: '#2a2e39',
        timeVisible: true,
        secondsVisible: false,
      },
    }) as any;

    const candleSeries = chart.addSeries(CandlestickSeries, {
      upColor: '#089981',
      downColor: '#f23645',
      borderDownColor: '#f23645',
      borderUpColor: '#089981',
      wickDownColor: '#f23645',
      wickUpColor: '#089981',
    });

    const volumeSeries = chart.addSeries(HistogramSeries, {
      color: '#26a69a',
      priceFormat: { type: 'volume' },
    }, 1);

    // Set stretch factors to make the candlestick pane taller
    const panes = chart.panes();
    if (panes.length > 0) panes[0].setStretchFactor(3);
    if (panes.length > 1) panes[1].setStretchFactor(1);

    chartRef.current = chart;
    candleSeriesRef.current = candleSeries;
    volumeSeriesRef.current = volumeSeries;

    lastCandleRef.current = null;

    // Fetch historical candles
    fetch(`${getApiBaseUrl()}/api/market/candles?symbol=${symbol}&timeframe=${timeframe}`)
      .then(res => res.json())
      .then((data: any[]) => {
        if (data && data.length > 0) {
          // Map to standard lightweight-charts format
          const formattedCandles = data.map(row => {
            const unixTime = Math.floor(new Date(row.timestamp).getTime() / 1000);
            return {
              time: unixTime,
              open: row.open,
              high: row.high,
              low: row.low,
              close: row.close
            };
          });

          const formattedVolume = data.map(row => {
            const unixTime = Math.floor(new Date(row.timestamp).getTime() / 1000);
            return {
              time: unixTime,
              value: row.volume,
              color: row.close >= row.open ? 'rgba(8, 153, 129, 0.3)' : 'rgba(242, 54, 69, 0.3)'
            };
          });

          candleSeries.setData(formattedCandles);
          volumeSeries.setData(formattedVolume);

          if (formattedCandles.length > 0) {
            const last = formattedCandles[formattedCandles.length - 1];
            lastCandleRef.current = {
              time: last.time as number,
              open: last.open,
              high: last.high,
              low: last.low,
              close: last.close,
              volume: data[data.length - 1].volume || 0
            };
          }

          // Render selected overlays
          if (overlayIndicator !== 'none') {
            const indColor = overlayIndicator === 'sma20' ? '#2962ff' : '#ff9800';
            const indicatorSeries = chart.addSeries(LineSeries, {
              color: indColor,
              lineWidth: 1.5,
              priceScaleId: 'right'
            });
            indicatorSeriesRef.current = indicatorSeries;
            
            if (overlayIndicator === 'sma20') {
              indicatorSeries.setData(calculateSMA(formattedCandles, 20));
            } else if (overlayIndicator === 'ema50') {
              indicatorSeries.setData(calculateEMA(formattedCandles, 50));
            }
          }
          
          onPriceUpdate(data[data.length - 1].close);
        }
        setLoading(false);
      })
      .catch(err => {
        console.error("Failed to fetch historical chart candles:", err);
        setLoading(false);
      });

    // Resize listener
    const handleResize = () => {
      if (chartRef.current && chartContainerRef.current) {
        chartRef.current.resize(chartContainerRef.current.clientWidth, 450);
      }
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      chart.remove();
    };
  }, [symbol, timeframe, overlayIndicator]);

  // 2. Set up WebSockets connection for live price feed ticks
  useEffect(() => {
    const socket = new WebSocket(getWebSocketUrl());

    socket.onopen = () => {
      // Subscribe to active symbol
      socket.send(JSON.stringify({ type: 'subscribe', symbol }));
    };

    socket.onmessage = (event) => {
      const payload = JSON.parse(event.data);
      if (payload.type === 'tick' && payload.data.symbol === symbol) {
        const tick = payload.data;
        
        onPriceUpdate(tick.price);
        
        // Update charts in real-time
        if (candleSeriesRef.current && volumeSeriesRef.current) {
          const alignedTime = getAlignedTime(tick.timestamp, timeframeRef.current);
          
          if (!lastCandleRef.current) {
            lastCandleRef.current = {
              time: alignedTime,
              open: tick.price,
              high: tick.price,
              low: tick.price,
              close: tick.price,
              volume: tick.volume || 1.0
            };
          } else if (alignedTime === lastCandleRef.current.time) {
            // Update existing candle bar
            lastCandleRef.current.close = tick.price;
            lastCandleRef.current.high = Math.max(lastCandleRef.current.high, tick.price);
            lastCandleRef.current.low = Math.min(lastCandleRef.current.low, tick.price);
            lastCandleRef.current.volume += (tick.volume || 0.0);
          } else if (alignedTime > lastCandleRef.current.time) {
            // Start a new candle bar
            lastCandleRef.current = {
              time: alignedTime,
              open: tick.price,
              high: tick.price,
              low: tick.price,
              close: tick.price,
              volume: tick.volume || 1.0
            };
          }

          candleSeriesRef.current.update({
            time: lastCandleRef.current.time as Time,
            open: lastCandleRef.current.open,
            high: lastCandleRef.current.high,
            low: lastCandleRef.current.low,
            close: lastCandleRef.current.close
          });

          volumeSeriesRef.current.update({
            time: lastCandleRef.current.time as Time,
            value: lastCandleRef.current.volume,
            color: lastCandleRef.current.close >= lastCandleRef.current.open ? 'rgba(8, 153, 129, 0.3)' : 'rgba(242, 54, 69, 0.3)'
          });
        }
      }
    };

    return () => {
      socket.close();
    };
  }, [symbol]);

  return (
    <div style={{ position: 'relative', width: '100%', height: '450px' }}>
      {loading && (
        <div style={{
          position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(19, 23, 34, 0.8)', display: 'flex',
          alignItems: 'center', justifyContent: 'center', zIndex: 10
        }}>
          Loading chart candles...
        </div>
      )}
      <div ref={chartContainerRef} style={{ width: '100%', height: '100%' }} />
    </div>
  );
};
