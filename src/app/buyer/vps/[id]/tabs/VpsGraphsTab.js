'use client';

import { useMemo, useState } from 'react';
import { Cpu, MemoryStick, Network, HardDrive, Activity } from 'lucide-react';
import d from '../detail.module.css';

const RANGES = [
  { key: '1h', label: '1 Hour', points: 24, stepLabel: (i) => `${(23 - i) * 2}m ago` },
  { key: '24h', label: '24 Hours', points: 24, stepLabel: (i) => `${String(i).padStart(2, '0')}:00` },
  { key: '7d', label: '7 Days', points: 28, stepLabel: (i) => `Day ${Math.floor(i / 4) + 1}` },
  { key: '30d', label: '30 Days', points: 30, stepLabel: (i) => `Nov ${i + 1}` },
];

function generateMetrics(rangeKey, ramTotalMb, seedOffset) {
  const cfg = RANGES.find((r) => r.key === rangeKey) || RANGES[1];
  const n = cfg.points;
  const amp = rangeKey === '1h' ? 1 : rangeKey === '24h' ? 1.15 : rangeKey === '7d' ? 1.25 : 1.3;

  return Array.from({ length: n }, (_, i) => {
    const wave = Math.sin((i + seedOffset) * 0.55) * 8 + Math.cos((i + seedOffset) * 0.3) * 4;
    const cpu = Math.max(4, Math.min(92, Number((16 * amp + wave).toFixed(1))));
    const ramMb = Math.round(Math.max(320, Math.min(ramTotalMb * 0.88, ramTotalMb * 0.44 + wave * 18)));
    const netIn = Math.max(1.2, Number((18 * amp + Math.sin(i * 0.7 + seedOffset) * 9).toFixed(1)));
    const netOut = Math.max(0.8, Number((10 * amp + Math.cos(i * 0.6 + seedOffset) * 5).toFixed(1)));
    const diskRead = Math.max(2, Number((28 * amp + Math.sin(i * 0.85) * 14).toFixed(1)));
    const diskWrite = Math.max(1, Number((14 * amp + Math.cos(i * 0.5) * 7).toFixed(1)));
    return {
      label: cfg.stepLabel(i),
      cpu,
      ramMb,
      netIn,
      netOut,
      diskRead,
      diskWrite,
    };
  });
}

function AreaLineChart({ series, labels, maxY, unit, height = 165 }) {
  const [hoverIdx, setHoverIdx] = useState(null);
  const width = 480;
  const padTop = 12;
  const padBottom = 10;
  const chartH = height - padTop - padBottom;
  const len = labels.length;

  const computedMax = useMemo(() => {
    if (maxY) return maxY;
    let peak = 1;
    for (const s of series) {
      for (const v of s.values) {
        if (v > peak) peak = v;
      }
    }
    return Math.ceil(peak * 1.2);
  }, [series, maxY]);

  const toCoords = (values) => values.map((v, i) => {
    const x = len <= 1 ? 0 : (i / (len - 1)) * width;
    const y = padTop + chartH - (Math.max(0, Math.min(computedMax, v)) / computedMax) * chartH;
    return [x, y];
  });

  function handleMove(e) {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const idx = Math.round(relX * (len - 1));
    setHoverIdx(idx);
  }

  const hoverX = hoverIdx != null && len > 1 ? (hoverIdx / (len - 1)) * width : null;

  return (
    <div style={{ position: 'relative', userSelect: 'none' }}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        style={{ width: '100%', height, display: 'block', overflow: 'visible' }}
        onMouseMove={handleMove}
        onMouseLeave={() => setHoverIdx(null)}
      >
        <defs>
          {series.map((s) => (
            <linearGradient key={s.id} id={`grad-${s.id}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={s.color} stopOpacity="0.28" />
              <stop offset="100%" stopColor={s.color} stopOpacity="0.01" />
            </linearGradient>
          ))}
        </defs>

        {/* Horizontal grid lines */}
        {[0, 0.33, 0.66, 1].map((frac, idx) => {
          const y = padTop + chartH * (1 - frac);
          return (
            <line
              key={idx}
              x1={0}
              x2={width}
              y1={y}
              y2={y}
              stroke="#262C36"
              strokeDasharray={frac === 0 ? undefined : '3 3'}
              strokeWidth="1"
            />
          );
        })}

        {/* Area + Line paths */}
        {series.map((s) => {
          const pts = toCoords(s.values);
          if (pts.length < 2) return null;
          const linePath = pts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
          const areaPath = `${linePath} L ${pts[pts.length - 1][0].toFixed(1)} ${(padTop + chartH).toFixed(1)} L ${pts[0][0].toFixed(1)} ${(padTop + chartH).toFixed(1)} Z`;
          return (
            <g key={s.id}>
              <path d={areaPath} fill={`url(#grad-${s.id})`} />
              <path d={linePath} fill="none" stroke={s.color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
            </g>
          );
        })}

        {/* Interactive Hover Crosshair & Dots */}
        {hoverIdx != null && hoverX != null && (
          <g>
            <line x1={hoverX} x2={hoverX} y1={padTop} y2={padTop + chartH} stroke="#6E7681" strokeDasharray="3 3" strokeWidth="1" />
            {series.map((s) => {
              const pts = toCoords(s.values);
              const pt = pts[hoverIdx];
              if (!pt) return null;
              return (
                <circle
                  key={s.id}
                  cx={pt[0]}
                  cy={pt[1]}
                  r="4"
                  fill={s.color}
                  stroke="#0f1318"
                  strokeWidth="2"
                />
              );
            })}
          </g>
        )}
      </svg>

      {/* Hover Tooltip */}
      {hoverIdx != null && (
        <div
          style={{
            position: 'absolute',
            top: 6,
            left: hoverIdx > len / 2 ? 8 : undefined,
            right: hoverIdx <= len / 2 ? 8 : undefined,
            background: '#161B22',
            border: '1px solid #30363D',
            borderRadius: 7,
            padding: '7px 10px',
            fontSize: 11.5,
            pointerEvents: 'none',
            boxShadow: '0 8px 20px rgba(0,0,0,0.45)',
            zIndex: 4,
          }}
        >
          <div style={{ color: '#8B949E', marginBottom: 4, fontWeight: 600 }}>{labels[hoverIdx]}</div>
          {series.map((s) => (
            <div key={s.id} style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#F0F6FC', fontVariantNumeric: 'tabular-nums' }}>
              <span style={{ width: 7, height: 7, borderRadius: '50%', background: s.color }} />
              <span style={{ color: '#9CA3AF' }}>{s.name}:</span>
              <strong>{s.values[hoverIdx]} {unit}</strong>
            </div>
          ))}
        </div>
      )}

      {/* Axis labels */}
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#6E7681', marginTop: 4, fontVariantNumeric: 'tabular-nums' }}>
        <span>{labels[0]}</span>
        <span>{labels[Math.floor(labels.length / 2)]}</span>
        <span>{labels[labels.length - 1]}</span>
      </div>
    </div>
  );
}

export default function VpsGraphsTab({ vps }) {
  const [range, setRange] = useState('24h');
  const ramTotalMb = Number(vps?.specs?.ramMb ?? vps?.order?.package?.ramMb ?? 2048);
  const ramTotalGb = (ramTotalMb / 1024).toFixed(ramTotalMb % 1024 === 0 ? 0 : 1);
  const seed = vps?.id === 'demo-vps-2' ? 5 : 1;

  const data = useMemo(() => generateMetrics(range, ramTotalMb, seed), [range, ramTotalMb, seed]);
  const labels = data.map((p) => p.label);
  const latest = data[data.length - 1] || {};
  const avgCpu = (data.reduce((a, b) => a + b.cpu, 0) / data.length).toFixed(1);
  const peakCpu = Math.max(...data.map((d) => d.cpu)).toFixed(1);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Toolbar */}
      <section className={d.card}>
        <div className={d.cardHeader} style={{ marginBottom: 14 }}>
          <div>
            <h2 className={d.cardTitle}>
              <Activity size={16} color="#10B981" />
              <span>Resource Telemetry &amp; Usage Graphs</span>
            </h2>
            <p className={d.cardSub}>Real-time compute, memory, network throughput, and NVMe I/O metrics.</p>
          </div>
          <div className={d.segmentGroup} role="group" aria-label="Timeframe filter">
            {RANGES.map((r) => (
              <button
                key={r.key}
                type="button"
                className={`${d.segmentBtn} ${range === r.key ? d.segmentBtnActive : ''}`}
                onClick={() => setRange(r.key)}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>

        {/* Bandwidth Summary Strip */}
        <div style={{
          padding: '12px 14px',
          borderRadius: 8,
          background: '#0f1318',
          border: '1px solid #262C36',
          marginBottom: 16,
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 8 }}>
            <span style={{ fontSize: 12.5, fontWeight: 600, color: '#F0F6FC' }}>Monthly Bandwidth Transfer Quota</span>
            <span className={d.mono} style={{ fontSize: 12.5, color: '#10B981', fontWeight: 600 }}>170.0 GB / 1 TB (17.0%)</span>
          </div>
          <div style={{ height: 7, borderRadius: 999, background: '#1F242D', overflow: 'hidden' }}>
            <div style={{ width: '17%', height: '100%', background: '#10B981', borderRadius: 999 }} />
          </div>
        </div>

        {/* 4 Interactive Charts */}
        <div className={d.graphsGrid}>
          {/* 1. CPU Usage */}
          <div className={d.chartCard}>
            <div className={d.chartHead}>
              <div>
                <div className={d.chartTitle}>
                  <Cpu size={15} color="#10B981" />
                  <span>CPU Usage (%)</span>
                </div>
                <div className={d.chartSub}>Current: <strong style={{ color: '#10B981' }}>{latest.cpu}%</strong> · Avg: {avgCpu}% · Peak: {peakCpu}%</div>
              </div>
              <span className={d.tagOk}>{vps?.specs?.vcpu || 2} vCPU</span>
            </div>
            <AreaLineChart
              labels={labels}
              maxY={100}
              unit="%"
              series={[{ id: `cpu-${range}`, name: 'CPU', color: '#10B981', values: data.map((p) => p.cpu) }]}
            />
          </div>

          {/* 2. Memory Usage */}
          <div className={d.chartCard}>
            <div className={d.chartHead}>
              <div>
                <div className={d.chartTitle}>
                  <MemoryStick size={15} color="#3B82F6" />
                  <span>Memory Usage (MB / {ramTotalGb} GB)</span>
                </div>
                <div className={d.chartSub}>
                  Used: <strong style={{ color: '#60A5FA' }}>{latest.ramMb} MB</strong> / {ramTotalMb} MB ({Math.round((latest.ramMb / ramTotalMb) * 100)}%)
                </div>
              </div>
              <span className={d.tagBlue}>{ramTotalGb} GB RAM</span>
            </div>
            <AreaLineChart
              labels={labels}
              maxY={ramTotalMb}
              unit="MB"
              series={[{ id: `ram-${range}`, name: 'Memory', color: '#3B82F6', values: data.map((p) => p.ramMb) }]}
            />
          </div>

          {/* 3. Network Traffic */}
          <div className={d.chartCard}>
            <div className={d.chartHead}>
              <div>
                <div className={d.chartTitle}>
                  <Network size={15} color="#10B981" />
                  <span>Network Traffic (Mbps)</span>
                </div>
                <div className={d.chartSub}>
                  In: <strong style={{ color: '#10B981' }}>{latest.netIn} Mbps</strong> · Out: <strong style={{ color: '#60A5FA' }}>{latest.netOut} Mbps</strong>
                </div>
              </div>
              <div className={d.chartLegend}>
                <span className={d.legendItem}><span className={d.legendDot} style={{ background: '#10B981' }} /> Inbound</span>
                <span className={d.legendItem}><span className={d.legendDot} style={{ background: '#3B82F6' }} /> Outbound</span>
              </div>
            </div>
            <AreaLineChart
              labels={labels}
              unit="Mbps"
              series={[
                { id: `netin-${range}`, name: 'Inbound', color: '#10B981', values: data.map((p) => p.netIn) },
                { id: `netout-${range}`, name: 'Outbound', color: '#3B82F6', values: data.map((p) => p.netOut) },
              ]}
            />
          </div>

          {/* 4. Disk I/O */}
          <div className={d.chartCard}>
            <div className={d.chartHead}>
              <div>
                <div className={d.chartTitle}>
                  <HardDrive size={15} color="#F59E0B" />
                  <span>Disk I/O (MB/s)</span>
                </div>
                <div className={d.chartSub}>
                  Read: <strong style={{ color: '#10B981' }}>{latest.diskRead} MB/s</strong> · Write: <strong style={{ color: '#F59E0B' }}>{latest.diskWrite} MB/s</strong>
                </div>
              </div>
              <div className={d.chartLegend}>
                <span className={d.legendItem}><span className={d.legendDot} style={{ background: '#10B981' }} /> Read</span>
                <span className={d.legendItem}><span className={d.legendDot} style={{ background: '#F59E0B' }} /> Write</span>
              </div>
            </div>
            <AreaLineChart
              labels={labels}
              unit="MB/s"
              series={[
                { id: `dread-${range}`, name: 'Read', color: '#10B981', values: data.map((p) => p.diskRead) },
                { id: `dwrite-${range}`, name: 'Write', color: '#F59E0B', values: data.map((p) => p.diskWrite) },
              ]}
            />
          </div>
        </div>
      </section>
    </div>
  );
}
