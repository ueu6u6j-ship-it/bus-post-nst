import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/db'
import { Plus, Search, Pencil, Trash2, X, ChevronDown, ChevronRight, Package, Tag } from 'lucide-react'
import { useToast } from '../components/Toast'

const emptyProduct = { name: '', brand: '', type: '', material: '', unit_type: 'units' }
const emptyVariant = { size: '', price: '' }

export default function Products({ category }) {
  const toast = useToast()
  const [search, setSearch] = useState('')
  const [modal, setModal] = useState(false)
  const [varModal, setVarModal] = useState(false)
  const [form, setForm] = useState({ ...emptyProduct })
  const [varForm, setVarForm] = useState({ ...emptyVariant })
  const [editId, setEditId] = useState(null)
  const [varEditId, setVarEditId] = useState(null)
  const [varProductId, setVarProductId] = useState(null)
  const [expanded, setExpanded] = useState({})
  const [confirmDelete, setConfirmDelete] = useState(null)
  const [confirmVarDelete, setConfirmVarDelete] = useState(null)

  const products = useLiveQuery(() => db.products.toArray(), [], [])
  const variants = useLiveQuery(() => db.product_variants.toArray(), [], [])

  const filtered = products.filter(p => {
    const q = search.trim().toLowerCase()
    const matchesSearch =
      p.name.toLowerCase().includes(q) ||
      (p.brand || '').toLowerCase().includes(q) ||
      (p.material || '').toLowerCase().includes(q) ||
      (p.type || '').toLowerCase().includes(q)
    const matchesCategory = !category || category === 'All' ||
      (p.material || '').toLowerCase() === category.toLowerCase()
    return matchesSearch && matchesCategory
  })

  const toggle = (id) => setExpanded(prev => ({ ...prev, [id]: !prev[id] }))
  const getVariants = (productId) => variants.filter(v => v.product_id === productId)

  // ── Product CRUD ──
  const openAddProduct = () => { setForm({ ...emptyProduct }); setEditId(null); setModal(true) }
  const openEditProduct = (p) => {
    setForm({
      name: p.name,
      brand: p.brand || '',
      type: p.type || '',
      material: p.material || '',
      unit_type: p.unit_type || 'units'
    })
    setEditId(p.id)
    setModal(true)
  }

  const saveProduct = async () => {
    if (!form.name.trim()) {
      toast.error('Product name is required')
      return
    }
    if (editId) {
      await db.products.update(editId, { ...form })
      toast.success('Product updated')
    } else {
      const id = await db.products.add({ ...form })
      setExpanded(e => ({ ...e, [id]: true }))
      toast.success('Product added')
    }
    setModal(false)
  }

  const doDeleteProduct = async () => {
    const id = confirmDelete
    if (id == null) return
    await db.product_variants.where('product_id').equals(id).delete()
    await db.products.delete(id)
    setConfirmDelete(null)
    toast.success('Product deleted')
  }

  // ── Variant CRUD ──
  const openAddVariant = (productId) => {
    setVarForm({ ...emptyVariant })
    setVarEditId(null)
    setVarProductId(productId)
    setVarModal(true)
  }

  const openEditVariant = (v) => {
    setVarForm({ size: v.size, price: String(v.price) })
    setVarEditId(v.id)
    setVarProductId(v.product_id)
    setVarModal(true)
  }

  const saveVariant = async () => {
    if (!varForm.size.trim()) {
      toast.error('Variant name is required')
      return
    }
    const data = {
      product_id: varProductId,
      size: varForm.size,
      price: parseFloat(varForm.price) || 0
    }
    if (varEditId) {
      await db.product_variants.update(varEditId, data)
      toast.success('Variant updated')
    } else {
      await db.product_variants.add(data)
      toast.success('Variant added')
    }
    setVarModal(false)
  }

  const doDeleteVariant = async () => {
    if (confirmVarDelete == null) return
    await db.product_variants.delete(confirmVarDelete)
    setConfirmVarDelete(null)
    toast.success('Variant deleted')
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Products</h2>
          <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: 2 }}>
            {products.length} products · {variants.length} variants
          </p>
        </div>
        <div className="btn-row">
          <div className="search-box">
            <Search />
            <input placeholder="Search products..." value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          <button className="btn btn-primary" onClick={openAddProduct}><Plus size={16} /> Add Product</button>
        </div>
      </div>
      <div className="page-body">
        {filtered.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon"><Package /></div>
            <h4>{search ? 'No products match your search' : 'No products yet'}</h4>
            <p>{search ? 'Try a different keyword.' : 'Add your first product to start building your catalog.'}</p>
            {!search && (
              <button className="btn btn-primary btn-sm" onClick={openAddProduct}>
                <Plus size={13} /> Add Product
              </button>
            )}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {filtered.map(p => {
              const pVars = getVariants(p.id)
              const isOpen = expanded[p.id]
              return (
                <div key={p.id} className="card" style={{ padding: 0, overflow: 'hidden' }}>
                  <div
                    style={{ display: 'flex', alignItems: 'center', padding: '14px 18px', cursor: 'pointer', gap: 14 }}
                    onClick={() => toggle(p.id)}
                  >
                    <div style={{
                      width: 36, height: 36, borderRadius: 10,
                      background: 'var(--accent-glow)', color: 'var(--accent)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      flexShrink: 0
                    }}>
                      <Package size={18} />
                    </div>

                    {isOpen
                      ? <ChevronDown size={16} style={{ color: 'var(--text-dim)', flexShrink: 0 }} />
                      : <ChevronRight size={16} style={{ color: 'var(--text-dim)', flexShrink: 0 }} />}

                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>{p.name}</div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginTop: 3, display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                        {p.brand && <span><strong style={{ color: 'var(--text-dim)' }}>Brand:</strong> {p.brand}</span>}
                        {p.material && <span><strong style={{ color: 'var(--text-dim)' }}>Material:</strong> {p.material}</span>}
                        <span style={{ color: 'var(--text-dim)' }}>· Unit: {p.unit_type || 'units'}</span>
                        <span className="badge badge-accent">{pVars.length} variant{pVars.length !== 1 ? 's' : ''}</span>
                      </div>
                    </div>

                    <div className="btn-row" onClick={e => e.stopPropagation()}>
                      <button className="btn btn-ghost btn-sm" onClick={() => openAddVariant(p.id)}><Plus size={13} /> Variant</button>
                      <button className="btn btn-ghost btn-icon btn-sm" title="Edit" onClick={() => openEditProduct(p)}><Pencil size={13} /></button>
                      <button className="btn btn-danger btn-icon btn-sm" title="Delete" onClick={() => setConfirmDelete(p.id)}><Trash2 size={13} /></button>
                    </div>
                  </div>

                  {isOpen && pVars.length > 0 && (
                    <div style={{ borderTop: '1px solid var(--border)' }}>
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Size / Variant</th>
                            <th style={{ textAlign: 'right' }}>Price (₹)</th>
                            <th style={{ width: 86, textAlign: 'right' }}>Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {pVars.map(v => (
                            <tr key={v.id}>
                              <td>
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                                  <Tag size={12} style={{ color: 'var(--text-dim)' }} /> {v.size}
                                </span>
                              </td>
                              <td style={{ fontWeight: 700, textAlign: 'right' }}>₹{(v.price || 0).toLocaleString('en-IN')}</td>
                              <td style={{ textAlign: 'right' }}>
                                <div className="btn-row" style={{ justifyContent: 'flex-end' }}>
                                  <button className="btn btn-ghost btn-icon btn-sm" onClick={() => openEditVariant(v)}><Pencil size={13} /></button>
                                  <button className="btn btn-danger btn-icon btn-sm" onClick={() => setConfirmVarDelete(v.id)}><Trash2 size={13} /></button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                  {isOpen && pVars.length === 0 && (
                    <div style={{ borderTop: '1px solid var(--border)', padding: '20px', textAlign: 'center', color: 'var(--text-dim)', fontSize: '0.8rem' }}>
                      No variants yet. <span style={{ color: 'var(--accent)', cursor: 'pointer', fontWeight: 700 }} onClick={() => openAddVariant(p.id)}>+ Add one</span>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Product Modal */}
      {modal && (
        <div className="modal-overlay" onClick={() => setModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{editId ? 'Edit Product' : 'Add Product'}</h3>
              <button className="btn btn-ghost btn-icon btn-sm" onClick={() => setModal(false)}><X size={16} /></button>
            </div>
            <div className="modal-body">
              <div className="form-grid">
                <div className="field full-width">
                  <label>Product Name *</label>
                  <input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="e.g. Granite Slab" autoFocus />
                </div>
                <div className="field">
                  <label>Brand</label>
                  <input value={form.brand} onChange={e => setForm({ ...form, brand: e.target.value })} placeholder="e.g. StoneCo" />
                </div>
                <div className="field">
                  <label>Type</label>
                  <input value={form.type} onChange={e => setForm({ ...form, type: e.target.value })} placeholder="e.g. Countertop" />
                </div>
                <div className="field">
                  <label>Material / Category</label>
                  <input value={form.material} onChange={e => setForm({ ...form, material: e.target.value })} placeholder="e.g. Cement, Steel" />
                </div>
                <div className="field">
                  <label>Unit Type</label>
                  <select value={form.unit_type} onChange={e => setForm({ ...form, unit_type: e.target.value })}>
                    <option value="units">Units / Nos</option>
                    <option value="kg">kg (Kilogram)</option>
                    <option value="Ton">Ton</option>
                    <option value="Feet">Feet</option>
                    <option value="Sq Ft">Sq Ft</option>
                    <option value="Unit">Unit (Sand/Gravel)</option>
                    <option value="Litre">Litre</option>
                  </select>
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-ghost" onClick={() => setModal(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={saveProduct}>{editId ? 'Update' : 'Add Product'}</button>
            </div>
          </div>
        </div>
      )}

      {/* Variant Modal */}
      {varModal && (
        <div className="modal-overlay" onClick={() => setVarModal(false)}>
          <div className="modal" style={{ width: 380 }} onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{varEditId ? 'Edit Variant' : 'Add Size / Variant'}</h3>
              <button className="btn btn-ghost btn-icon btn-sm" onClick={() => setVarModal(false)}><X size={16} /></button>
            </div>
            <div className="modal-body">
              <div className="field">
                <label>Size / Variant *</label>
                <input value={varForm.size} onChange={e => setVarForm({ ...varForm, size: e.target.value })} placeholder="e.g. 2x2 ft" autoFocus />
              </div>
              <div className="field">
                <label>Price (₹)</label>
                <input type="number" step="any" value={varForm.price} onChange={e => setVarForm({ ...varForm, price: e.target.value })} placeholder="0" />
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-ghost" onClick={() => setVarModal(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={saveVariant}>{varEditId ? 'Update' : 'Add Variant'}</button>
            </div>
          </div>
        </div>
      )}

      {confirmDelete != null && (
        <div className="modal-overlay" onClick={() => setConfirmDelete(null)}>
          <div className="modal" style={{ width: 400 }} onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Delete product?</h3>
              <button className="btn btn-ghost btn-icon btn-sm" onClick={() => setConfirmDelete(null)}><X size={16} /></button>
            </div>
            <div className="modal-body">
              <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                This will permanently delete the product <strong>and all its variants</strong>. This action cannot be undone.
              </p>
            </div>
            <div className="modal-footer">
              <button className="btn btn-ghost" onClick={() => setConfirmDelete(null)}>Cancel</button>
              <button className="btn btn-danger" onClick={doDeleteProduct}><Trash2 size={14} /> Delete</button>
            </div>
          </div>
        </div>
      )}

      {confirmVarDelete != null && (
        <div className="modal-overlay" onClick={() => setConfirmVarDelete(null)}>
          <div className="modal" style={{ width: 380 }} onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Delete variant?</h3>
              <button className="btn btn-ghost btn-icon btn-sm" onClick={() => setConfirmVarDelete(null)}><X size={16} /></button>
            </div>
            <div className="modal-body">
              <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                This variant will be permanently removed from the product.
              </p>
            </div>
            <div className="modal-footer">
              <button className="btn btn-ghost" onClick={() => setConfirmVarDelete(null)}>Cancel</button>
              <button className="btn btn-danger" onClick={doDeleteVariant}><Trash2 size={14} /> Delete</button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
