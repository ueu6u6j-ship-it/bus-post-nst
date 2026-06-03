import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/db'
import {
  Plus, Search, Pencil, Trash2, X,
  Users, Mail, Phone, MapPin,
  Crown, Repeat, Star, TrendingUp, Award
} from 'lucide-react'
import { useToast } from '../components/Toast'
import { fmtINR, fmtINRCompact } from '../lib/format'

const empty = { name: '', phone: '', email: '', address: '' }

const SORTS = [
  { id: 'recent',   label: 'Recent' },
  { id: 'name',     label: 'Name' },
  { id: 'spent',    label: 'Top Spender' },
  { id: 'orders',   label: 'Most Orders' },
]

const FILTERS = [
  { id: 'all',     label: 'All' },
  { id: 'repeat',  label: 'Repeat' },
  { id: 'vip',     label: 'VIP' },
  { id: 'inactive', label: 'No Orders' },
]

export default function Clients() {
  const toast = useToast()
  const [search, setSearch] = useState('')
  const [modal, setModal] = useState(false)
  const [form, setForm] = useState({ ...empty })
  const [editId, setEditId] = useState(null)
  const [confirmDelete, setConfirmDelete] = useState(null)
  const [sort, setSort] = useState('recent')
  const [filter, setFilter] = useState('all')

  const clients = useLiveQuery(() => db.clients.toArray(), [], [])
  const estimates = useLiveQuery(() => db.estimates.toArray(), [], [])

  // ─── Build per-client stats ───
  const enriched = useMemo(() => {
    const stats = new Map()
    for (const c of clients) {
      stats.set(c.id, { ...c, count: 0, total: 0, lastDate: null })
    }
    for (const e of estimates) {
      const s = stats.get(e.client_id)
      if (!s) continue
      s.count += 1
      s.total += (e.total_amount || 0)
      if (!s.lastDate || (e.date && e.date > s.lastDate)) s.lastDate = e.date
    }
    return Array.from(stats.values())
  }, [clients, estimates])

  // ─── Insights ───
  const insights = useMemo(() => {
    const repeat = enriched.filter(c => c.count >= 2)
    const totalRev = enriched.reduce((s, c) => s + c.total, 0)
    const top = enriched.reduce((best, c) => (c.total > (best?.total || 0) ? c : best), null)
    const mostFreq = enriched.reduce((best, c) => (c.count > (best?.count || 0) ? c : best), null)
    const avg = enriched.length > 0 ? totalRev / enriched.length : 0
    const vipThreshold = Math.max(avg * 1.5, 50000)
    const vips = enriched.filter(c => c.total >= vipThreshold && c.count >= 1)
    return { repeat, top, mostFreq, vips, totalRev, vipThreshold }
  }, [enriched])

  const isVIP = (c) => c.total >= insights.vipThreshold && c.count >= 1
  const isRepeat = (c) => c.count >= 2

  // ─── Filter + sort + search ───
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    let list = enriched.filter(c => {
      if (q) {
        const match =
          c.name.toLowerCase().includes(q) ||
          (c.phone || '').includes(q) ||
          (c.email || '').toLowerCase().includes(q)
        if (!match) return false
      }
      if (filter === 'repeat')   return c.count >= 2
      if (filter === 'vip')      return isVIP(c)
      if (filter === 'inactive') return c.count === 0
      return true
    })

    list.sort((a, b) => {
      switch (sort) {
        case 'name':   return a.name.localeCompare(b.name)
        case 'spent':  return b.total - a.total
        case 'orders': return b.count - a.count
        case 'recent':
        default:       return (b.id || 0) - (a.id || 0)
      }
    })

    return list
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enriched, search, sort, filter, insights.vipThreshold])

  const openAdd = () => { setForm({ ...empty }); setEditId(null); setModal(true) }
  const openEdit = (c) => {
    setForm({ name: c.name, phone: c.phone || '', email: c.email || '', address: c.address || '' })
    setEditId(c.id)
    setModal(true)
  }

  const save = async () => {
    if (!form.name.trim()) { toast.error('Client name is required'); return }
    if (editId) {
      await db.clients.update(editId, { ...form })
      toast.success('Client updated')
    } else {
      await db.clients.add({ ...form, created_at: new Date().toISOString() })
      toast.success('Client added')
    }
    setModal(false)
  }

  const doDelete = async () => {
    if (confirmDelete == null) return
    await db.clients.delete(confirmDelete)
    setConfirmDelete(null)
    toast.success('Client deleted')
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Clients</h2>
          <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: 2 }}>
            {clients.length} total · {filtered.length} shown · {insights.repeat.length} repeat customers
          </p>
        </div>
        <div className="btn-row">
          <div className="search-box">
            <Search />
            <input placeholder="Search clients..." value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <button className="btn btn-primary" onClick={openAdd}><Plus size={16} /> Add Client</button>
        </div>
      </div>
      <div className="page-body">
        {/* ───── INSIGHTS ROW ───── */}
        <div className="stats-row">
          <div className="stat-card" style={{ '--stat-color': 'linear-gradient(135deg,#3b82f6,#60a5fa)', '--stat-glow': 'rgba(59,130,246,0.18)', '--stat-color-solid': '#3b82f6' }}>
            <div className="stat-icon"><Users size={18} /></div>
            <div className="stat-label">Total Clients</div>
            <div className="stat-value">{clients.length}</div>
            <div className="stat-meta">In your database</div>
          </div>

          <div className="stat-card" style={{ '--stat-color': 'linear-gradient(135deg,#2dd4bf,#5eead4)', '--stat-glow': 'rgba(45,212,191,0.18)', '--stat-color-solid': '#2dd4bf' }}>
            <div className="stat-icon"><Repeat size={18} /></div>
            <div className="stat-label">Repeat Customers</div>
            <div className="stat-value">{insights.repeat.length}</div>
            <div className="stat-meta">2+ estimates created</div>
          </div>

          <div className="stat-card" style={{ '--stat-color': 'linear-gradient(135deg,#f5b820,#ffce4f)', '--stat-glow': 'rgba(245,184,32,0.22)', '--stat-color-solid': '#f5b820' }}>
            <div className="stat-icon"><Crown size={18} /></div>
            <div className="stat-label">Top Spender</div>
            <div className="stat-value" style={{ fontSize: '1.1rem' }}>
              {insights.top?.name || '—'}
            </div>
            <div className="stat-meta">{insights.top ? fmtINRCompact(insights.top.total) : 'No orders yet'}</div>
          </div>

          <div className="stat-card" style={{ '--stat-color': 'linear-gradient(135deg,#f472b6,#fb7185)', '--stat-glow': 'rgba(244,114,182,0.18)', '--stat-color-solid': '#f472b6' }}>
            <div className="stat-icon"><Star size={18} /></div>
            <div className="stat-label">Most Frequent</div>
            <div className="stat-value" style={{ fontSize: '1.1rem' }}>
              {insights.mostFreq?.count ? insights.mostFreq.name : '—'}
            </div>
            <div className="stat-meta">{insights.mostFreq?.count ? `${insights.mostFreq.count} estimates` : 'No orders yet'}</div>
          </div>
        </div>

        {/* ───── FILTERS / SORT ───── */}
        <div style={{ display: 'flex', gap: 12, marginBottom: 16, flexWrap: 'wrap', alignItems: 'center' }}>
          <span style={{ fontSize: '0.7rem', fontWeight: 800, color: 'var(--text-dim)', textTransform: 'uppercase', letterSpacing: '0.8px' }}>
            Show
          </span>
          <div className="seg">
            {FILTERS.map(f => (
              <button key={f.id} className={filter === f.id ? 'active' : ''} onClick={() => setFilter(f.id)}>
                {f.label}
                {f.id === 'repeat' && insights.repeat.length > 0 && ` (${insights.repeat.length})`}
                {f.id === 'vip' && insights.vips.length > 0 && ` (${insights.vips.length})`}
              </button>
            ))}
          </div>
          <span style={{ fontSize: '0.7rem', fontWeight: 800, color: 'var(--text-dim)', textTransform: 'uppercase', letterSpacing: '0.8px', marginLeft: 8 }}>
            Sort by
          </span>
          <div className="seg">
            {SORTS.map(s => (
              <button key={s.id} className={sort === s.id ? 'active' : ''} onClick={() => setSort(s.id)}>
                {s.label}
              </button>
            ))}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon"><Users /></div>
            <h4>No clients found</h4>
            <p>{search || filter !== 'all' ? 'Try a different search or filter.' : 'Add your first client to start building estimates.'}</p>
            {!search && filter === 'all' && (
              <button className="btn btn-primary btn-sm" onClick={openAdd}>
                <Plus size={13} /> Add Client
              </button>
            )}
          </div>
        ) : (
          <div className="card" style={{ padding: 0 }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Contact</th>
                  <th style={{ textAlign: 'center' }}>Orders</th>
                  <th style={{ textAlign: 'right' }}>Total Spent</th>
                  <th>Last Activity</th>
                  <th style={{ width: 96, textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((c, idx) => {
                  const vip = isVIP(c)
                  const repeat = isRepeat(c)
                  const topRank = sort === 'spent' && idx === 0 && c.total > 0
                  return (
                    <tr key={c.id}>
                      <td style={{ fontWeight: 700 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <div style={{
                            width: 32, height: 32, borderRadius: 8,
                            background: vip ? 'var(--gradient-accent)' : 'var(--accent-glow)',
                            color: vip ? '#1a0f00' : 'var(--accent)',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            fontSize: '0.78rem', fontWeight: 800,
                            boxShadow: vip ? '0 4px 14px var(--accent-shadow)' : 'none'
                          }}>
                            {c.name.charAt(0).toUpperCase()}
                          </div>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                              {c.name}
                              {topRank && (
                                <span title="Highest spender" style={{ color: 'var(--accent)' }}>
                                  <Crown size={13} />
                                </span>
                              )}
                            </div>
                            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                              {vip && (
                                <span className="badge" style={{ background: 'var(--accent-glow)', color: 'var(--accent)' }}>
                                  <Award size={9} /> VIP
                                </span>
                              )}
                              {repeat && !vip && (
                                <span className="badge" style={{ background: 'var(--teal-glow)', color: 'var(--teal)' }}>
                                  <Repeat size={9} /> Repeat
                                </span>
                              )}
                              {c.count === 0 && (
                                <span className="badge badge-draft">No orders</span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: '0.78rem' }}>
                          {c.phone || <span style={{ color: 'var(--text-dim)' }}>—</span>}
                        </div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                          {c.email || c.address ? (c.email || c.address) : ''}
                        </div>
                      </td>
                      <td style={{ textAlign: 'center', fontWeight: 700 }}>
                        {c.count > 0 ? (
                          <span style={{
                            display: 'inline-flex', alignItems: 'center', gap: 4,
                            padding: '2px 10px', borderRadius: 100,
                            background: c.count >= 5 ? 'var(--accent-glow)' : c.count >= 2 ? 'rgba(45,212,191,0.16)' : 'var(--bg-hover)',
                            color: c.count >= 5 ? 'var(--accent)' : c.count >= 2 ? 'var(--teal)' : 'var(--text-secondary)',
                            fontSize: '0.78rem'
                          }}>
                            {c.count >= 5 && <TrendingUp size={11} />}
                            {c.count}
                          </span>
                        ) : (
                          <span style={{ color: 'var(--text-dim)' }}>0</span>
                        )}
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 800 }}>
                        {c.total > 0 ? fmtINR(c.total) : <span style={{ color: 'var(--text-dim)', fontWeight: 500 }}>—</span>}
                      </td>
                      <td style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>
                        {c.lastDate || <span style={{ color: 'var(--text-dim)' }}>Never</span>}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <div className="btn-row" style={{ justifyContent: 'flex-end' }}>
                          <button className="btn btn-ghost btn-icon btn-sm" title="Edit" onClick={() => openEdit(c)}><Pencil size={13} /></button>
                          <button className="btn btn-danger btn-icon btn-sm" title="Delete" onClick={() => setConfirmDelete(c.id)}><Trash2 size={13} /></button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modal && (
        <div className="modal-overlay" onClick={() => setModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{editId ? 'Edit Client' : 'Add Client'}</h3>
              <button className="btn btn-ghost btn-icon btn-sm" onClick={() => setModal(false)}><X size={16} /></button>
            </div>
            <div className="modal-body">
              <div className="form-grid">
                <div className="field full-width">
                  <label><Users size={11} style={{ verticalAlign: 'middle', marginRight: 4 }} />Name *</label>
                  <input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Client name" autoFocus />
                </div>
                <div className="field">
                  <label><Phone size={11} style={{ verticalAlign: 'middle', marginRight: 4 }} />Phone</label>
                  <input value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} placeholder="Phone number" />
                </div>
                <div className="field">
                  <label><Mail size={11} style={{ verticalAlign: 'middle', marginRight: 4 }} />Email</label>
                  <input value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} placeholder="email@example.com" />
                </div>
                <div className="field full-width">
                  <label><MapPin size={11} style={{ verticalAlign: 'middle', marginRight: 4 }} />Address</label>
                  <textarea value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} placeholder="Full address" />
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-ghost" onClick={() => setModal(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={save}>{editId ? 'Update Client' : 'Add Client'}</button>
            </div>
          </div>
        </div>
      )}

      {confirmDelete != null && (
        <div className="modal-overlay" onClick={() => setConfirmDelete(null)}>
          <div className="modal" style={{ width: 380 }} onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Delete client?</h3>
              <button className="btn btn-ghost btn-icon btn-sm" onClick={() => setConfirmDelete(null)}><X size={16} /></button>
            </div>
            <div className="modal-body">
              <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                This action cannot be undone. The client record will be permanently removed from your local database.
              </p>
            </div>
            <div className="modal-footer">
              <button className="btn btn-ghost" onClick={() => setConfirmDelete(null)}>Cancel</button>
              <button className="btn btn-danger" onClick={doDelete}><Trash2 size={14} /> Delete</button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
