import { useState, useEffect, useRef } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, getNextPONumber } from '../db/db'
import { useNavigate, useParams } from 'react-router-dom'
import { Plus, Trash2, Save, Printer, ArrowLeft, X, FileText, Eye } from 'lucide-react'
import { useToast } from '../components/Toast'

const emptyItem = {
  product_id: null,
  variant_id: null,
  product_name: '',
  variant_desc: '',
  quantity: 1,
  sheets: 0,
  unit_type: 'Ton',
  unit_weight: 1,
  total_weight: 1
}

export default function PurchaseOrderBuilder() {
  const navigate = useNavigate()
  const toast = useToast()
  const { id } = useParams()
  const isEdit = !!id

  const clients = useLiveQuery(() => db.clients.toArray(), [], [])
  const products = useLiveQuery(() => db.products.toArray(), [], [])
  const allVariants = useLiveQuery(() => db.product_variants.toArray(), [], [])

  const [clientId, setClientId] = useState(null)
  const [clientSearch, setClientSearch] = useState('')
  const [showClientDrop, setShowClientDrop] = useState(false)
  const [date, setDate] = useState(new Date().toISOString().split('T')[0])
  const [items, setItems] = useState([{ ...emptyItem }])
  const [notes, setNotes] = useState('')
  const [poNumber, setPoNumber] = useState('')
  const [showClientModal, setShowClientModal] = useState(false)
  const [newClient, setNewClient] = useState({ name: '', phone: '', address: '' })
  const [saving, setSaving] = useState(false)
  const [showClientPreview, setShowClientPreview] = useState(false)
  const [clientPreview, setClientPreview] = useState(null)

  const clientRef = useRef(null)

  // Load existing PO
  useEffect(() => {
    if (isEdit) {
      (async () => {
        const po = await db.purchase_orders.get(parseInt(id))
        if (!po) { navigate('/purchase-orders'); return }

        setClientId(po.client_id)
        setDate(po.date)
        setNotes(po.notes || '')
        setPoNumber(po.po_number)

        const client = await db.clients.get(po.client_id)
        if (client) setClientSearch(client.name)

        const poItems = await db.purchase_order_items.where('po_id').equals(po.id).toArray()
        if (poItems.length > 0) {
          setItems(poItems.map(i => ({
            product_id: i.product_id,
            variant_id: i.variant_id,
            product_name: i.product_name,
            variant_desc: i.variant_desc,
            quantity: i.quantity,
            sheets: i.sheets || 0,
            unit_type: i.unit_type || 'Ton',
            unit_weight: i.unit_weight || 1,
            total_weight: i.total_weight || i.quantity
          })))
        }
      })()
    } else {
      getNextPONumber().then(setPoNumber)
    }
  }, [id, isEdit, navigate])

  // Click outside to close client dropdown
  useEffect(() => {
    const onClickAway = (e) => {
      if (clientRef.current && !clientRef.current.parentElement.contains(e.target)) {
        setShowClientDrop(false)
      }
    }
    document.addEventListener('mousedown', onClickAway)
    return () => document.removeEventListener('mousedown', onClickAway)
  }, [])

  const filteredClients = clients.filter(c => {
    const q = clientSearch.trim().toLowerCase()
    if (!q) return true
    return c.name.toLowerCase().includes(q) || (c.phone || '').includes(q)
  })

  const selectClient = (c) => {
    setClientId(c.id)
    setClientSearch(c.name)
    setShowClientDrop(false)
    if (clientRef.current) {
      try { clientRef.current.focus() } catch (_) {}
    }
  }

  const setItemProduct = (index, productId) => {
    const pid = parseInt(productId)
    const p = products.find(pr => pr.id === pid)
    const pVariants = allVariants.filter(v => v.product_id === pid)
    const newItems = [...items]
    const firstVar = pVariants[0]
    newItems[index] = {
      ...newItems[index],
      product_id: pid,
      product_name: p ? `${p.name}${p.brand ? ' (' + p.brand + ')' : ''}` : '',
      variant_id: firstVar ? firstVar.id : null,
      variant_desc: firstVar ? firstVar.size : '',
      // Force Ton for steel; otherwise use product unit or default to 'Unit'
      unit_type: p ? ((p.material || '').toLowerCase().includes('steel') ? 'Ton' : (p.unit_type || 'Unit')) : 'Unit',
      // For cement products ensure sheets field exists
      sheets: (p && (p.material || '').toLowerCase().includes('cement')) ? (newItems[index].sheets || 0) : 0,
    }
    newItems[index].total_weight = (parseFloat(newItems[index].quantity) || 0) * (parseFloat(newItems[index].unit_weight) || 1)
    setItems(newItems)
  }

  const setItemVariant = (index, variantId) => {
    const v = allVariants.find(va => va.id === parseInt(variantId))
    const newItems = [...items]
    newItems[index] = {
      ...newItems[index],
      variant_id: parseInt(variantId),
      variant_desc: v ? v.size : '',
    }
    setItems(newItems)
  }

  const setItemField = (index, field, value) => {
    const newItems = [...items]
    newItems[index] = { ...newItems[index], [field]: value }
    if (field === 'quantity' || field === 'unit_weight') {
      const qty = parseFloat(field === 'quantity' ? value : newItems[index].quantity) || 0
      const weight = parseFloat(field === 'unit_weight' ? value : newItems[index].unit_weight) || 1
      newItems[index].total_weight = qty * weight
    }
    if (field === 'sheets') {
      newItems[index].sheets = parseFloat(value) || 0
    }
    setItems(newItems)
  }

  const addItem = () => setItems([...items, { ...emptyItem }])
  const removeItem = (index) => {
    if (items.length <= 1) {
      setItems([{ ...emptyItem }])
      return
    }
    setItems(items.filter((_, i) => i !== index))
  }

  // Calculations
  const grandTotalWeight = items.reduce((sum, item) => sum + (parseFloat(item.total_weight) || 0), 0)

  const validate = () => {
    if (!clientId) {
      toast.error('Please select a vendor/client')
      return false
    }
    const validItems = items.filter(i => i.product_id)
    if (validItems.length === 0) {
      toast.error('Please add at least one product')
      return false
    }
    return true
  }

  const handleSave = async () => {
    if (!validate()) return null
    setSaving(true)
    try {
      const poData = {
        client_id: clientId,
        po_number: poNumber,
        date,
        notes,
        status: isEdit ? undefined : 'pending' // Preserve status if editing
      }

      let poId
      if (isEdit) {
        poId = parseInt(id)
        await db.purchase_orders.update(poId, poData)
        await db.purchase_order_items.where('po_id').equals(poId).delete()
      } else {
        poId = await db.purchase_orders.add(poData)
      }

      const validItems = items.filter(i => i.product_id)
      await db.purchase_order_items.bulkAdd(
        validItems.map(i => ({
          po_id: poId,
          product_id: i.product_id,
          variant_id: i.variant_id,
          product_name: i.product_name,
          variant_desc: i.variant_desc,
          quantity: parseFloat(i.quantity) || 0,
          sheets: i.sheets || 0,
          unit_type: i.unit_type || 'Ton',
          unit_weight: parseFloat(i.unit_weight) || 1,
          total_weight: parseFloat(i.total_weight) || 0
        }))
      )

      toast.success(`Purchase Order ${poNumber} saved`)
      return poId
    } catch (err) {
      toast.error(`Save failed: ${err.message}`)
      return null
    } finally {
      setSaving(false)
    }
  }

  const handlePrint = async () => {
    const poId = await handleSave()
    if (poId != null) navigate(`/print/po/${poId}`)
  }

  const openClientPreview = async () => {
    if (!clientId) return
    try {
      const c = await db.clients.get(clientId)
      setClientPreview(c || null)
      setShowClientPreview(true)
    } catch (err) {
      toast.error('Unable to load vendor')
    }
  }

  const registerNewClient = async () => {
    if (!newClient.name.trim()) {
      toast.error('Name required')
      return
    }
    const id = await db.clients.add({ ...newClient, created_at: new Date().toISOString() })
    setClientId(id)
    setClientSearch(newClient.name)
    setNewClient({ name: '', phone: '', address: '' })
    setShowClientModal(false)
    toast.success('Vendor added')
  }

  return (
    <>
      <div className="page-header">
        <div className="btn-row">
          <button className="btn btn-ghost btn-sm" onClick={() => navigate('/purchase-orders')}>
            <ArrowLeft size={15} /> Back
          </button>
          <h2>{isEdit ? `Edit ${poNumber}` : 'New Purchase Order'}</h2>
          {!isEdit && (
            <span className="badge badge-accent" style={{ marginLeft: 4 }}>{poNumber}</span>
          )}
        </div>
        <div className="btn-row">
          <button className="btn btn-ghost" onClick={handleSave} disabled={saving}>
            <Save size={15} /> {saving ? 'Saving…' : 'Save'}
          </button>
          <button className="btn btn-primary" onClick={handlePrint} disabled={saving}>
            <Printer size={15} /> Save & Print
          </button>
        </div>
      </div>

      <div className="page-body">
        <div className="estimate-builder">
          <div className="items-section">
            {/* Client & Date */}
            <div className="card">
              <div className="form-grid">
                <div className="field autocomplete-wrapper">
                  <label>Vendor / Client *</label>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <input
                      ref={clientRef}
                      value={clientSearch}
                      onChange={e => { setClientSearch(e.target.value); setShowClientDrop(true); setClientId(null) }}
                      onFocus={() => setShowClientDrop(true)}
                      placeholder="Search or add vendor..."
                      autoFocus
                      style={{ flex: 1 }}
                    />
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button
                        type="button"
                        className="btn btn-ghost btn-icon"
                        title="Preview vendor"
                        onClick={openClientPreview}
                        disabled={!clientId}
                      >
                        <Eye size={16} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-icon"
                        title="Add new vendor"
                        onClick={() => { setShowClientModal(true); setShowClientDrop(false) }}
                      >
                        <Plus size={18} />
                      </button>
                    </div>
                  </div>
                  {showClientDrop && (
                    <div className="autocomplete-list">
                      {filteredClients.slice(0, 8).map(c => (
                        <div
                          key={c.id}
                          className="autocomplete-item"
                          onMouseDown={e => { e.preventDefault(); selectClient(c) }}
                        >
                          {c.name}
                          <small>{c.phone || 'No phone'} {c.address ? `· ${c.address}` : ''}</small>
                        </div>
                      ))}
                      {filteredClients.length === 0 && (
                        <div className="autocomplete-item" style={{ color: 'var(--text-dim)', fontStyle: 'italic' }}>
                          No vendor found. Click + to add.
                        </div>
                      )}
                    </div>
                  )}
                </div>
                <div className="field">
                  <label>Order Date</label>
                  <input type="date" value={date} onChange={e => setDate(e.target.value)} />
                </div>
              </div>
            </div>

            {/* Item Rows */}
            <div className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                <span className="section-title" style={{ marginBottom: 0 }}>
                  <FileText size={13} /> Order Items
                </span>
                <button className="btn btn-ghost btn-sm" onClick={addItem}><Plus size={13} /> Add Row</button>
              </div>

              <div className="item-row" style={{ marginBottom: 6, gridTemplateColumns: '2fr 1fr 90px 90px 110px 36px' }}>
                <label style={{ margin: 0 }}>Product</label>
                <label style={{ margin: 0 }}>Variant</label>
                <label style={{ margin: 0 }}>Qty</label>
                <label style={{ margin: 0 }}>Sheets</label>
                <label style={{ margin: 0 }}>Total Weight</label>
                <div></div>
              </div>

              {items.map((item, i) => {
                const pVariants = item.product_id ? allVariants.filter(v => v.product_id === item.product_id) : []
                return (
                  <div key={i} className="item-row" style={{ marginBottom: 8, gridTemplateColumns: '2fr 1fr 90px 90px 110px 36px' }}>
                    <div className="field">
                      <select
                        value={item.product_id || ''}
                        onChange={e => setItemProduct(i, e.target.value)}
                      >
                        <option value="">Select product</option>
                        {products.map(p => (
                          <option key={p.id} value={p.id}>
                            {p.name}{p.brand ? ` (${p.brand})` : ''}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="field">
                      <select
                        value={item.variant_id || ''}
                        onChange={e => setItemVariant(i, e.target.value)}
                        disabled={!item.product_id || pVariants.length === 0}
                      >
                        <option value="">—</option>
                        {pVariants.map(v => (
                          <option key={v.id} value={v.id}>{v.size}</option>
                        ))}
                      </select>
                    </div>
                    <div className="field">
                      <div style={{ position: 'relative' }}>
                        <input
                          type="number"
                          step="any"
                          value={item.quantity}
                          onChange={e => setItemField(i, 'quantity', e.target.value)}
                          style={{ paddingRight: 40 }}
                        />
                        <span style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', fontSize: '0.65rem', color: 'var(--text-dim)', pointerEvents: 'none', fontWeight: 700 }}>
                          {item.unit_type}
                        </span>
                      </div>
                    </div>
                    <div className="field">
                      <input
                        type="number"
                        step="any"
                        value={item.sheets || 0}
                        onChange={e => setItemField(i, 'sheets', e.target.value)}
                        disabled={!((item.product_name || '').toLowerCase().includes('cement'))}
                      />
                    </div>
                    <div className="field">
                      <div style={{ position: 'relative' }}>
                        <input
                          type="number"
                          step="any"
                          value={item.total_weight}
                          onChange={e => setItemField(i, 'total_weight', e.target.value)}
                          style={{ paddingRight: 45 }}
                        />
                        <span style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', fontSize: '0.65rem', color: 'var(--text-dim)', pointerEvents: 'none', fontWeight: 700 }}>
                          {item.unit_type === 'Ton' ? 'Tons' : item.unit_type}
                        </span>
                      </div>
                    </div>
                    <button
                      className="btn btn-danger btn-icon btn-sm"
                      onClick={() => removeItem(i)}
                      title="Remove row"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                )
              })}
            </div>

            {/* Notes */}
            <div className="card">
              <div className="field">
                <label>Expected Date / Terms (Optional)</label>
                <textarea
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                  placeholder="Expected delivery date, transport details, or other notes..."
                  style={{ minHeight: 100 }}
                />
              </div>
            </div>
          </div>

          {/* Summary */}
          <div>
            <div className="card summary-panel card-glow">
              <div className="section-title" style={{ marginBottom: 10 }}>Summary</div>

              {clientId && (
                <div className="summary-line" style={{ cursor: 'pointer' }} onClick={openClientPreview} title="View vendor details">
                  <span>Vendor</span>
                  <span style={{ color: 'var(--accent)' }}>{clientSearch}</span>
                </div>
              )}
              <div className="summary-line">
                <span>PO #</span>
                <span style={{ color: 'var(--accent)', fontFamily: 'JetBrains Mono, monospace' }}>{poNumber}</span>
              </div>
              <div className="summary-line">
                <span>Items</span>
                <span>{items.filter(i => i.product_id).length}</span>
              </div>
              
              <div className="summary-total" style={{ marginTop: 12 }}>
                <span>Total Weight</span>
                <span>{grandTotalWeight.toLocaleString('en-IN', { maximumFractionDigits: 3 })} Tons</span>
              </div>

              <div style={{ marginTop: 18, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <button className="btn btn-primary btn-lg" style={{ width: '100%' }} onClick={handlePrint} disabled={saving}>
                  <Printer size={15} /> Save & Print
                </button>
                <button className="btn btn-ghost" style={{ width: '100%' }} onClick={handleSave} disabled={saving}>
                  <Save size={15} /> Save Draft
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {showClientModal && (
        <div className="modal-overlay" onClick={() => setShowClientModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Quick Add Vendor</h3>
              <button className="btn btn-ghost btn-icon btn-sm" onClick={() => setShowClientModal(false)}><X size={16} /></button>
            </div>
            <div className="modal-body">
              <div className="field">
                <label>Name *</label>
                <input value={newClient.name} onChange={e => setNewClient({ ...newClient, name: e.target.value })} autoFocus />
              </div>
              <div className="field">
                <label>Phone</label>
                <input value={newClient.phone} onChange={e => setNewClient({ ...newClient, phone: e.target.value })} />
              </div>
              <div className="field">
                <label>Address</label>
                <textarea value={newClient.address} onChange={e => setNewClient({ ...newClient, address: e.target.value })} rows={2} />
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-ghost" onClick={() => setShowClientModal(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={registerNewClient}>Register & Select</button>
            </div>
          </div>
        </div>
      )}

      {showClientPreview && clientPreview && (
        <div className="modal-overlay" onClick={() => setShowClientPreview(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Vendor</h3>
              <button className="btn btn-ghost btn-icon btn-sm" onClick={() => setShowClientPreview(false)}><X size={16} /></button>
            </div>
            <div className="modal-body">
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ fontWeight: 800, fontSize: '1.05rem' }}>{clientPreview.name}</div>
                <div style={{ color: 'var(--text-dim)' }}>{clientPreview.phone || '—'}</div>
                <div style={{ whiteSpace: 'pre-wrap', color: 'var(--text-secondary)' }}>{clientPreview.address || ''}</div>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-ghost" onClick={() => setShowClientPreview(false)}>Close</button>
              <button className="btn btn-primary" onClick={() => { setShowClientPreview(false); navigate('/clients') }}>Open in Clients</button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
