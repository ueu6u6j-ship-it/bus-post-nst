import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/db'
import { useNavigate } from 'react-router-dom'
import { Plus, Search, Trash2, Printer, Pencil, X, FileText, CheckCircle, Clock } from 'lucide-react'
import { useToast } from '../components/Toast'

export default function PurchaseOrders() {
  const navigate = useNavigate()
  const toast = useToast()
  const [search, setSearch] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(null)

  const purchaseOrders = useLiveQuery(() => db.purchase_orders.orderBy('id').reverse().toArray(), [], [])
  const clients = useLiveQuery(() => db.clients.toArray(), [], [])

  const getClientName = (id) => {
    const c = clients.find(cl => cl.id === id)
    return c ? c.name : '—'
  }

  const filtered = purchaseOrders.filter(po => {
    const q = search.trim().toLowerCase()
    if (!q) return true
    const name = getClientName(po.client_id).toLowerCase()
    const num = (po.po_number || '').toLowerCase()
    return name.includes(q) || num.includes(q)
  })

  const doDelete = async () => {
    if (confirmDelete == null) return
    await db.purchase_order_items.where('po_id').equals(confirmDelete).delete()
    await db.purchase_orders.delete(confirmDelete)
    setConfirmDelete(null)
    toast.success('Purchase order deleted')
  }

  const toggleStatus = async (po) => {
    const newStatus = po.status === 'received' ? 'pending' : 'received'
    await db.purchase_orders.update(po.id, { status: newStatus })
    toast.success(`Marked as ${newStatus}`)
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Purchase Orders</h2>
          <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: 2 }}>
            {filtered.length} of {purchaseOrders.length} purchase orders
          </p>
        </div>
        <div className="btn-row">
          <div className="search-box">
            <Search />
            <input placeholder="Search POs..." value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <button className="btn btn-primary" onClick={() => navigate('/purchase-orders/new')}>
            <Plus size={16} /> New PO
          </button>
        </div>
      </div>
      <div className="page-body">
        {filtered.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon"><FileText /></div>
            <h4>{search ? 'No purchase orders match your search' : 'No purchase orders yet'}</h4>
            <p>{search ? 'Try a different keyword.' : 'Create your first purchase order to get started.'}</p>
            {!search && (
              <button className="btn btn-primary btn-sm" onClick={() => navigate('/purchase-orders/new')}>
                <Plus size={13} /> New PO
              </button>
            )}
          </div>
        ) : (
          <div className="card" style={{ padding: 0 }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>PO #</th>
                  <th>Vendor</th>
                  <th>Date</th>
                  <th style={{ textAlign: 'center' }}>Status</th>
                  <th style={{ width: 130, textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(po => (
                  <tr key={po.id}>
                    <td
                      style={{ fontWeight: 700, color: 'var(--accent)', cursor: 'pointer', fontFamily: 'JetBrains Mono, monospace' }}
                      onClick={() => navigate(`/purchase-orders/edit/${po.id}`)}
                    >
                      {po.po_number}
                    </td>
                    <td style={{ fontWeight: 600 }}>{getClientName(po.client_id)}</td>
                    <td style={{ color: 'var(--text-secondary)' }}>{po.date}</td>
                    <td style={{ textAlign: 'center' }}>
                      <button
                        className={`badge ${po.status === 'received' ? 'badge-sent' : 'badge-draft'}`}
                        style={{ border: 'none', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                        onClick={() => toggleStatus(po)}
                        title="Click to toggle status"
                      >
                        {po.status === 'received' ? <CheckCircle size={10} /> : <Clock size={10} />}
                        {po.status === 'received' ? 'Received' : 'Pending'}
                      </button>
                    </td>
                    <td>
                      <div className="btn-row" style={{ justifyContent: 'flex-end' }}>
                        <button
                          className="btn btn-ghost btn-icon btn-sm"
                          title="View / Print"
                          onClick={() => navigate(`/print/po/${po.id}`)}
                        >
                          <Printer size={14} />
                        </button>
                        <button
                          className="btn btn-ghost btn-icon btn-sm"
                          title="Edit"
                          onClick={() => navigate(`/purchase-orders/edit/${po.id}`)}
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          className="btn btn-danger btn-icon btn-sm"
                          title="Delete"
                          onClick={() => setConfirmDelete(po.id)}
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
              <h3>Delete Purchase Order?</h3>
              <button className="btn btn-ghost btn-icon btn-sm" onClick={() => setConfirmDelete(null)}><X size={16} /></button>
            </div>
            <div className="modal-body">
              <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                The purchase order and all its items will be permanently removed. This action cannot be undone.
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
