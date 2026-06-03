import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/db'
import { useNavigate } from 'react-router-dom'
import {
  FileText,
  Users,
  Package,
  TrendingUp,
  Plus,
  Activity,
  Award,
  Sparkles,
  ArrowRight,
} from 'lucide-react'
import { fmtINR, fmtINRCompact, fmtCompact, niceMax } from '../lib/format'

const PERIODS = [
  { id: '7d',  label: '7 Days',   days: 7,   bucket: 'day' },
  { id: '30d', label: '30 Days',  days: 30,  bucket: 'day' },
  { id: '12m', label: '12 Months', days: 365, bucket: 'month' },
]

const METRICS = [
  { id: 'revenue', label: 'Revenue', },
  { id: 'count',   label: 'Estimates', },
]

export default function Dashboard() {
  const navigate = useNavigate()

  const [metric, setMetric] = useState('revenue')
  const [period, setPeriod] = useState('7d')

  const clientCount = useLiveQuery(() => db.clients.count(), [], 0)
  const productCount = useLiveQuery(() => db.products.count(), [], 0)
  const estimateCount = useLiveQuery(() => db.estimates.count(), [], 0)
  const recentEstimates = useLiveQuery(
    () => db.estimates.orderBy('id').reverse().limit(6).toArray(),
    [], []
  )
  const clients = useLiveQuery(() => db.clients.toArray(), [], [])
  const allEstimates = useLiveQuery(() => db.estimates.toArray(), [], [])

  const totalRevenue = useMemo(
    () => allEstimates.reduce((sum, e) => sum + (e.total_amount || 0), 0),
    [allEstimates]
  )

  const topMaterials = useLiveQuery(async () => {
    const items = await db.estimate_items.toArray()
    const counts = {}
    items.forEach(i => {
      const name = i.product_name || 'Unknown'
      counts[name] = (counts[name] || 0) + 1
    })
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([name, count]) => ({ name, count }))
  }, [], [])

  // ─── Build chart series based on period + metric ───
  const series = useMemo(() => {
    const pdef = PERIODS.find(p => p.id === period)
    const buckets = []

    if (pdef.bucket === 'day') {
      for (let i = pdef.days - 1; i >= 0; i--) {
        const d = new Date()
        d.setHours(0, 0, 0, 0)
        d.setDate(d.getDate() - i)
        const key = d.toISOString().split('T')[0]
        let label
        if (pdef.days <= 7) label = d.toLocaleDateString('en-IN', { weekday: 'short' })
        else if (pdef.days <= 14) label = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
        else label = String(d.getDate()).padStart(2, '0')
        buckets.push({ key, label, value: 0, fullDate: d })
      }
      const map = new Map(buckets.map(b => [b.key, b]))
      allEstimates.forEach(e => {
        const b = map.get(e.date)
        if (b) {
          b.value += metric === 'revenue' ? (e.total_amount || 0) : 1
        }
      })
    } else {
      // Last 12 months
      for (let i = 11; i >= 0; i--) {
        const d = new Date()
        d.setDate(1)
        d.setMonth(d.getMonth() - i)
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
        const label = d.toLocaleDateString('en-IN', { month: 'short' })
        buckets.push({ key, label, value: 0, fullDate: d })
      }
      const map = new Map(buckets.map(b => [b.key, b]))
      allEstimates.forEach(e => {
        if (!e.date) return
        const k = e.date.slice(0, 7) // YYYY-MM
        const b = map.get(k)
        if (b) {
          b.value += metric === 'revenue' ? (e.total_amount || 0) : 1
        }
      })
    }

    return buckets
  }, [allEstimates, period, metric])

  const periodTotal = series.reduce((s, d) => s + d.value, 0)

  const axisMax = useMemo(() => {
    const m = Math.max(...series.map(s => s.value), 0)
    return niceMax(m)
  }, [series])

  const gridSteps = useMemo(() => {
    return [1, 0.75, 0.5, 0.25, 0].map(p => ({
      pct: p * 100,
      value: axisMax * p
    }))
  }, [axisMax])

  const formatY = metric === 'revenue' ? fmtCompact : (v => Math.round(v))
  const formatBarValue = metric === 'revenue' ? fmtINRCompact : (v => `${v} est`)
  const periodTotalLabel = metric === 'revenue' ? fmtINR(periodTotal) : `${periodTotal} estimates`

  const getClientName = (clientId) => {
    const c = clients.find(cl => cl.id === clientId)
    return c ? c.name : '—'
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Executive Overview</h2>
          <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: 2 }}>
            Performance metrics and business insights at a glance.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-primary" onClick={() => navigate('/estimates/new')}>
            <Plus size={16} /> New Estimate
          </button>
          <button className="btn btn-secondary" onClick={() => navigate('/purchase-orders/new')}>
            <Plus size={14} /> New PO
          </button>
        </div>
      </div>

      <div className="page-body">
        {/* ───── STAT CARDS ───── */}
        <div className="stats-row">
          <div className="stat-card" style={{ '--stat-color': 'linear-gradient(135deg,#3b82f6,#60a5fa)', '--stat-glow': 'rgba(59,130,246,0.18)', '--stat-color-solid': '#3b82f6' }}>
            <div className="stat-icon"><Users size={18} /></div>
            <div className="stat-label">Clients</div>
            <div className="stat-value">{clientCount}</div>
            <div className="stat-meta">Active customer base</div>
          </div>

          <div className="stat-card" style={{ '--stat-color': 'linear-gradient(135deg,#2dd4bf,#5eead4)', '--stat-glow': 'rgba(45,212,191,0.18)', '--stat-color-solid': '#2dd4bf' }}>
            <div className="stat-icon"><Package size={18} /></div>
            <div className="stat-label">Inventory</div>
            <div className="stat-value">{productCount}</div>
            <div className="stat-meta">Products in catalog</div>
          </div>

          <div className="stat-card" style={{ '--stat-color': 'linear-gradient(135deg,#818cf8,#a78bfa)', '--stat-glow': 'rgba(129,140,248,0.18)', '--stat-color-solid': '#818cf8' }}>
            <div className="stat-icon"><FileText size={18} /></div>
            <div className="stat-label">Quotes</div>
            <div className="stat-value">{estimateCount}</div>
            <div className="stat-meta">Estimates generated</div>
          </div>

          <div className="stat-card">
            <div className="stat-icon"><TrendingUp size={18} /></div>
            <div className="stat-label">Total Revenue</div>
            <div className="stat-value accent">{fmtINRCompact(totalRevenue)}</div>
            <div className="stat-meta">{fmtINR(totalRevenue)}</div>
          </div>
        </div>

        {/* ───── QUICK ACTIONS ───── */}
        <div className="card" style={{ marginBottom: 24, padding: '14px 20px', display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '0.7rem', fontWeight: 800, color: 'var(--text-dim)', textTransform: 'uppercase', letterSpacing: '1px' }}>
            <Sparkles size={14} style={{ verticalAlign: 'middle', marginRight: 4 }} /> Quick Actions
          </span>
          <button className="btn btn-ghost btn-sm" onClick={() => navigate('/estimates/new')}>+ New Estimate</button>
          <button className="btn btn-ghost btn-sm" onClick={() => navigate('/purchase-orders/new')}>+ New Purchase Order</button>
          <button className="btn btn-ghost btn-sm" onClick={() => navigate('/clients')}><Users size={13} /> Manage Clients</button>
          <button className="btn btn-ghost btn-sm" onClick={() => navigate('/products')}><Package size={13} /> Update Catalog</button>
          <button className="btn btn-ghost btn-sm" onClick={() => navigate('/estimates')}><FileText size={13} /> View All Estimates</button>
        </div>

        {/* ───── SALES + TOP MATERIALS ───── */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 360px', gap: 20, marginTop: 8 }}>
          <div className="card card-glow">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 14, flexWrap: 'wrap' }}>
              <div>
                <div className="section-title" style={{ marginBottom: 4 }}>
                  <Activity size={14} /> {metric === 'revenue' ? 'Sales Trend' : 'Estimate Volume'}
                </div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>
                  {metric === 'revenue' ? 'Total estimate value' : 'Number of estimates'} over the selected period
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: '0.62rem', color: 'var(--text-secondary)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '1px' }}>
                  Period Total
                </div>
                <div style={{ fontFamily: 'Plus Jakarta Sans, sans-serif', fontSize: '1.3rem', fontWeight: 800, color: 'var(--accent)' }}>
                  {periodTotalLabel}
                </div>
              </div>
            </div>

            {/* Switchers */}
            <div style={{ display: 'flex', gap: 10, marginTop: 14, flexWrap: 'wrap' }}>
              <div className="seg" role="tablist" aria-label="Metric">
                {METRICS.map(m => (
                  <button
                    key={m.id}
                    className={metric === m.id ? 'active' : ''}
                    onClick={() => setMetric(m.id)}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
              <div className="seg" role="tablist" aria-label="Period">
                {PERIODS.map(p => (
                  <button
                    key={p.id}
                    className={period === p.id ? 'active' : ''}
                    onClick={() => setPeriod(p.id)}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="chart-container">
              <div className="chart-grid">
                {gridSteps.map((g, i) => (
                  <div key={i} className="chart-grid-line">
                    <span>{formatY(g.value)}</span>
                  </div>
                ))}
              </div>

              {series.map((d, idx) => {
                const pct = axisMax > 0 ? (d.value / axisMax) * 100 : 0
                const isEmpty = d.value <= 0
                const heightStyle = isEmpty ? {} : { height: `${Math.max(pct, 1.5)}%` }
                const showLabel = period === '12m' || period === '7d' || idx % Math.ceil(series.length / 12) === 0
                return (
                  <div key={idx} className="chart-bar-wrap" title={`${d.label}: ${formatBarValue(d.value)}`}>
                    <div
                      className={`chart-bar${isEmpty ? ' is-empty' : ''}`}
                      style={heightStyle}
                    >
                      <div className="chart-bar-value">{formatBarValue(d.value)}</div>
                    </div>
                    {showLabel && <div className="chart-bar-label">{d.label}</div>}
                  </div>
                )
              })}
            </div>

            {periodTotal === 0 && (
              <div style={{ textAlign: 'center', fontSize: '0.78rem', color: 'var(--text-dim)', marginTop: 18 }}>
                No data for this period yet.
              </div>
            )}
          </div>

          <div className="card">
            <div className="section-title">
              <Award size={14} /> Top Materials
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {topMaterials.length === 0 ? (
                <div style={{ fontSize: '0.78rem', color: 'var(--text-dim)', textAlign: 'center', padding: '40px 0' }}>
                  No sales data yet
                </div>
              ) : (
                topMaterials.map((item, idx) => {
                  const palette = ['#f5b820', '#818cf8', '#2dd4bf', '#f472b6', '#60a5fa']
                  const color = palette[idx % palette.length]
                  const widthPct = (item.count / topMaterials[0].count) * 100
                  return (
                    <div key={item.name} className="material-row">
                      <div className="material-head">
                        <span style={{ fontWeight: 700, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '70%' }}>
                          {item.name}
                        </span>
                        <span style={{ fontWeight: 800, color }}>{item.count}×</span>
                      </div>
                      <div className="material-bar">
                        <div style={{ width: `${widthPct}%`, background: color, color }} />
                      </div>
                    </div>
                  )
                })
              )}
            </div>
          </div>
        </div>

        {/* ───── RECENT ACTIVITY ───── */}
        <div className="card" style={{ marginTop: 20, padding: 0 }}>
          <div style={{ padding: '18px 20px 12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div className="section-title" style={{ marginBottom: 0 }}>
              <FileText size={14} /> Recent Activity
            </div>
            <button className="btn btn-ghost btn-sm" onClick={() => navigate('/estimates')}>
              View all <ArrowRight size={13} />
            </button>
          </div>
          {recentEstimates.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon"><FileText /></div>
              <h4>No estimates yet</h4>
              <p>Create your first estimate to start tracking your activity.</p>
              <button className="btn btn-primary btn-sm" onClick={() => navigate('/estimates/new')}>
                <Plus size={13} /> New Estimate
              </button>
            </div>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Estimate #</th>
                  <th>Client</th>
                  <th>Date</th>
                  <th style={{ textAlign: 'right' }}>Amount</th>
                </tr>
              </thead>
              <tbody>
                {recentEstimates.map(est => (
                  <tr key={est.id} style={{ cursor: 'pointer' }} onClick={() => navigate(`/estimates/edit/${est.id}`)}>
                    <td style={{ fontWeight: 700, color: 'var(--accent)', fontFamily: 'JetBrains Mono, monospace' }}>{est.estimate_number}</td>
                    <td style={{ fontWeight: 600 }}>{getClientName(est.client_id)}</td>
                    <td style={{ color: 'var(--text-secondary)' }}>{est.date}</td>
                    <td style={{ fontWeight: 800, textAlign: 'right' }}>{fmtINR(est.total_amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </>
  )
}
