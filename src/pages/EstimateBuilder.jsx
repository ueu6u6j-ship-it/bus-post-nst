import { useState, useEffect, useRef } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, getNextEstimateNumber } from '../db/db'
import { useNavigate, useParams } from 'react-router-dom'
import { Plus, Trash2, Save, Printer, ArrowLeft, X, FileText, Eye } from 'lucide-react'
import { useToast } from '../components/Toast'

const emptyItem = {
  product_id: null,
  variant_id: null,
  product_name: '',
  variant_desc: '',
  quantity: 1,
  unit_type: 'units',
  unit_price: 0,
  total: 0
}

export default function EstimateBuilder() {
  const navigate = useNavigate()
  const toast = useToast()
  const { id } = useParams()
  const isEdit = !!id

  const clients = useLiveQuery(() => db.clients.toArray(), [], [])
  const products = useLiveQuery(() => db.products.toArray(), [], [])
  const allVariants = useLiveQuery(() => db.product_variants.toArray(), [], [])
  const settings = useLiveQuery(() => db.settings.toArray(), [], [])

  const getDefaultGST = () => {
    const s = settings.find(s => s.key === 'gst_rate')
    return s ? parseFloat(s.value) : 18
  }

  const [clientId, setClientId] = useState(null)
  const [clientSearch, setClientSearch] = useState('')
  const [showClientDrop, setShowClientDrop] = useState(false)
  const [date, setDate] = useState(new Date().toISOString().split('T')[0])
  const [gstRate, setGstRate] = useState(18)
  const [items, setItems] = useState([{ ...emptyItem }])
  const [notes, setNotes] = useState('')
  const [estimateNumber, setEstimateNumber] = useState('')
  const [showClientModal, setShowClientModal] = useState(false)
  const [newClient, setNewClient] = useState({ name: '', phone: '', address: '' })
  const [saving, setSaving] = useState(false)
  const [showClientPreview, setShowClientPreview] = useState(false)
  const [clientPreview, setClientPreview] = useState(null)

  const clientRef = useRef(null)

  // Load existing estimate
  useEffect(() => {
    if (isEdit) {
      (async () => {
        const est = await db.estimates.get(parseInt(id))
        if (!est) { navigate('/estimates'); return }

        setClientId(est.client_id)
        setDate(est.date)
        setGstRate(est.gst_rate)
        setNotes(est.notes || '')
        setEstimateNumber(est.estimate_number)

        const client = await db.clients.get(est.client_id)
        if (client) setClientSearch(client.name)

        const estItems = await db.estimate_items.where('estimate_id').equals(est.id).toArray()
        if (estItems.length > 0) {
          setItems(estItems.map(i => ({
            product_id: i.product_id,
            variant_id: i.variant_id,
            product_name: i.product_name,
            variant_desc: i.variant_desc,
            quantity: i.quantity,
            unit_type: i.unit_type || 'units',
            unit_price: i.unit_price,
            total: i.total
          })))
        }
      })()
    } else {
      getNextEstimateNumber().then(setEstimateNumber)
    }
  }, [id, isEdit, navigate])

  useEffect(() => {
    if (!isEdit && settings.length > 0) {
      setGstRate(getDefaultGST())
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings, isEdit])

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
      unit_type: p ? p.unit_type || 'units' : 'units',
      unit_price: firstVar ? firstVar.price : 0,
    }
    newItems[index].total = (parseFloat(newItems[index].quantity) || 0) * (parseFloat(newItems[index].unit_price) || 0)
    setItems(newItems)
  }

  const setItemVariant = (index, variantId) => {
    const v = allVariants.find(va => va.id === parseInt(variantId))
    const newItems = [...items]
    newItems[index] = {
      ...newItems[index],
      variant_id: parseInt(variantId),
      variant_desc: v ? v.size : '',
      unit_price: v ? v.price : newItems[index].unit_price,
    }
    newItems[index].total = (parseFloat(newItems[index].quantity) || 0) * (parseFloat(newItems[index].unit_price) || 0)
    setItems(newItems)
  }

  const setItemField = (index, field, value) => {
    const newItems = [...items]
    newItems[index] = { ...newItems[index], [field]: value }
    if (field === 'quantity' || field === 'unit_price') {
      const qty = parseFloat(field === 'quantity' ? value : newItems[index].quantity) || 0
      const price = parseFloat(field === 'unit_price' ? value : newItems[index].unit_price) || 0
      newItems[index].total = qty * price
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
  const subtotal = items.reduce((sum, item) => sum + (item.total || 0), 0)
  const gstAmount = subtotal * (gstRate / 100)
  const total = subtotal + gstAmount

  const validate = () => {
    if (!clientId) {
      toast.error('Please select a client')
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
      const estimateData = {
        client_id: clientId,
        estimate_number: estimateNumber,
        date,
        gst_rate: gstRate,
        subtotal,
        gst_amount: gstAmount,
        total_amount: Math.round(total),
        notes,
        status: 'draft'
      }

      let estId
      if (isEdit) {
        estId = parseInt(id)
        await db.estimates.update(estId, estimateData)
        await db.estimate_items.where('estimate_id').equals(estId).delete()
      } else {
        estId = await db.estimates.add(estimateData)
      }

      const validItems = items.filter(i => i.product_id)
      await db.estimate_items.bulkAdd(
        validItems.map(i => ({
          estimate_id: estId,
          product_id: i.product_id,
          variant_id: i.variant_id,
          product_name: i.product_name,
          variant_desc: i.variant_desc,
          quantity: parseFloat(i.quantity) || 0,
          unit_type: i.unit_type || 'units',
          unit_price: parseFloat(i.unit_price) || 0,
          total: i.total || 0
        }))
      )

      toast.success(`Estimate ${estimateNumber} saved`)
      return estId
    } catch (err) {
      toast.error(`Save failed: ${err.message}`)
      return null
    } finally {
      setSaving(false)
    }
  }

  const handlePrint = async () => {
    const estId = await handleSave()
    if (estId != null) navigate(`/print/${estId}`)
  }

  const openClientPreview = async () => {
    if (!clientId) return
    try {
      const c = await db.clients.get(clientId)
      setClientPreview(c || null)
      setShowClientPreview(true)
    } catch (err) {
      toast.error('Unable to load client')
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
    toast.success('Client added')
  }

  return (
    <>
      <div className="page-header">
        <div className="btn-row">
          <button className="btn btn-ghost btn-sm" onClick={() => navigate('/estimates')}>
            <ArrowLeft size={15} /> Back
          </button>
          <h2>{isEdit ? `Edit ${estimateNumber}` : 'New Estimate'}</h2>
          {!isEdit && (
            <span className="badge badge-accent" style={{ marginLeft: 4 }}>{estimateNumber}</span>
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
                  <label>Client *</label>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <input
                      ref={clientRef}
                      value={clientSearch}
                      onChange={e => { setClientSearch(e.target.value); setShowClientDrop(true); setClientId(null) }}
                      onFocus={() => setShowClientDrop(true)}
                      placeholder="Search or add client..."
                      autoFocus
                      style={{ flex: 1 }}
                    />
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button
                        type="button"
                        className="btn btn-ghost btn-icon"
                        title="Preview client"
                        onClick={openClientPreview}
                        disabled={!clientId}
                      >
                        <Eye size={16} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-icon"
                        title="Add new client"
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
                          No client found. Click + to add.
                        </div>
                      )}
                    </div>
                  )}
                </div>
                <div className="field">
                  <label>Date</label>
                  <input type="date" value={date} onChange={e => setDate(e.target.value)} />
                </div>
              </div>
            </div>

            {/* Item Rows */}
            <div className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                <span className="section-title" style={{ marginBottom: 0 }}>
                  <FileText size={13} /> Line Items
                </span>
                <button className="btn btn-ghost btn-sm" onClick={addItem}><Plus size={13} /> Add Row</button>
              </div>

              <div className="item-row" style={{ marginBottom: 6 }}>
                <label style={{ margin: 0 }}>Product</label>
                <label style={{ margin: 0 }}>Variant</label>
                <label style={{ margin: 0 }}>Qty</label>
                <label style={{ margin: 0 }}>Rate (₹)</label>
                <div></div>
              </div>

              {items.map((item, i) => {
                const pVariants = item.product_id ? allVariants.filter(v => v.product_id === item.product_id) : []
                return (
                  <div key={i} className="item-row" style={{ marginBottom: 8 }}>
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
                      <div style={{ position: 'relative' }}>
                        <input
                          type="number"
                          step="any"
                          value={item.unit_price}
                          onChange={e => setItemField(i, 'unit_price', e.target.value)}
                          style={{ paddingRight: 50 }}
                        />
                        <span style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', fontSize: '0.62rem', color: 'var(--text-dim)', pointerEvents: 'none', fontWeight: 700 }}>
                          /{item.unit_type === 'Ton' ? 'Ton' : item.unit_type === 'kg' ? 'kg' : 'unit'}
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
                <label>Notes & Terms (Optional)</label>
                <textarea
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                  placeholder="Payment terms, delivery notes, or other conditions..."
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
                <div className="summary-line" style={{ cursor: 'pointer' }} onClick={openClientPreview} title="View client details">
                  <span>Client</span>
                  <span style={{ color: 'var(--accent)' }}>{clientSearch}</span>
                </div>
              )}
              <div className="summary-line">
                <span>Estimate #</span>
                <span style={{ color: 'var(--accent)', fontFamily: 'JetBrains Mono, monospace' }}>{estimateNumber}</span>
              </div>
              <div className="summary-line">
                <span>Items</span>
                <span>{items.filter(i => i.product_id).length}</span>
              </div>
              <div className="summary-line">
                <span>Subtotal</span>
                <span>₹{subtotal.toLocaleString('en-IN')}</span>
              </div>
              <div className="summary-line">
                <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  GST
                  <input
                    type="number"
                    value={gstRate}
                    onChange={e => setGstRate(parseFloat(e.target.value) || 0)}
                    style={{
                      width: 56, padding: '4px 6px', fontSize: '0.78rem',
                      textAlign: 'center', margin: 0,
                      background: 'var(--bg-input)', border: '1px solid var(--border)',
                      borderRadius: '8px', color: 'var(--text-primary)'
                    }}
                  />
                  <span style={{ color: 'var(--text-dim)' }}>%</span>
                </span>
                <span>₹{gstAmount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</span>
              </div>

              <div className="summary-total">
                <span>Total</span>
                <span>₹{Math.round(total).toLocaleString('en-IN')}</span>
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
              <h3>Quick Add Client</h3>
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
              <h3>Client</h3>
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
