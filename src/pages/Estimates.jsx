import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/db'
import { useNavigate } from 'react-router-dom'
import { Plus, Search, Trash2, Printer, Pencil, X, FileText } from 'lucide-react'
import { useToast } from '../components/Toast'

export default function Estimates() {
  const navigate = useNavigate()
  const toast = useToast()
  const [search, setSearch] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(null)

  const estimates = useLiveQuery(() => db.estimates.orderBy('id').reverse().toArray(), [], [])
  const clients = useLiveQuery(() => db.clients.toArray(), [], [])

  const getClientName = (id) => {
    const c = clients.find(cl => cl.id === id)
    return c ? c.name : '—'
  }

  const filtered = estimates.filter(e => {
    const q = search.trim().toLowerCase()
    if (!q) return true
    const name = getClientName(e.client_id).toLowerCase()
    const num = (e.estimate_number || '').toLowerCase()
    return name.includes(q) || num.includes(q)
  })

  const totalValue = filtered.reduce((s, e) => s + (e.total_amount || 0), 0)

  const doDelete = async () => {
    if (confirmDelete == null) return
    await db.estimate_items.where('estimate_id').equals(confirmDelete).delete()
    await db.estimates.delete(confirmDelete)
    setConfirmDelete(null)
    toast.success('Estimate deleted')
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Estimates</h2>
          <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: 2 }}>
            {filtered.length} of {estimates.length} estimates · ₹{totalValue.toLocaleString('en-IN')} total value
          </p>
        </div>
        <div className="btn-row">
          <div className="search-box">
            <Search />
            <input placeholder="Search estimates..." value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <button className="btn btn-primary" onClick={() => navigate('/estimates/new')}>
            <Plus size={16} /> New Estimate
          </button>
        </div>
      </div>
      <div className="page-body">
        {filtered.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon"><FileText /></div>
            <h4>{search ? 'No estimates match your search' : 'No estimates yet'}</h4>
            <p>{search ? 'Try a different keyword.' : 'Create your first estimate to get started.'}</p>
            {!search && (
              <button className="btn btn-primary btn-sm" onClick={() => navigate('/estimates/new')}>
                <Plus size={13} /> New Estimate
              </button>
            )}
          </div>
        ) : (
          <div className="card" style={{ padding: 0 }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Estimate #</th>
                  <th>Client</th>
                  <th>Date</th>
                  <th style={{ textAlign: 'center' }}>GST</th>
                  <th style={{ textAlign: 'right' }}>Total</th>
                  <th style={{ width: 130, textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(est => (
                  <tr key={est.id}>
                    <td
                      style={{ fontWeight: 700, color: 'var(--accent)', cursor: 'pointer', fontFamily: 'JetBrains Mono, monospace' }}
                      onClick={() => navigate(`/estimates/edit/${est.id}`)}
                    >
                      {est.estimate_number}
                    </td>
                    <td style={{ fontWeight: 600 }}>{getClientName(est.client_id)}</td>
                    <td style={{ color: 'var(--text-secondary)' }}>{est.date}</td>
                    <td style={{ textAlign: 'center' }}>
                      <span className="badge badge-accent">{est.gst_rate}%</span>
                    </td>
                    <td style={{ fontWeight: 800, textAlign: 'right' }}>₹{(est.total_amount || 0).toLocaleString('en-IN')}</td>
                    <td>
                      <div className="btn-row" style={{ justifyContent: 'flex-end' }}>
                        <button
                          className="btn btn-ghost btn-icon btn-sm"
                          title="View / Print"
                          onClick={() => navigate(`/print/${est.id}`)}
                        >
                          <Printer size={14} />
                        </button>
                        <button
                          className="btn btn-ghost btn-icon btn-sm"
                          title="Edit"
                          onClick={() => navigate(`/estimates/edit/${est.id}`)}
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          className="btn btn-danger btn-icon btn-sm"
                          title="Delete"
                          onClick={() => setConfirmDelete(est.id)}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {confirmDelete != null && (
        <div className="modal-overlay" onClick={() => setConfirmDelete(null)}>
          <div className="modal" style={{ width: 400 }} onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Delete estimate?</h3>
              <button className="btn btn-ghost btn-icon btn-sm" onClick={() => setConfirmDelete(null)}><X size={16} /></button>
            </div>
            <div className="modal-body">
              <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                The estimate and all its line items will be permanently removed. This action cannot be undone.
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
