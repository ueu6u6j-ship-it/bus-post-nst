import { useState, useEffect } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/db'
import { Save, Download, Upload, Database, Building, Percent } from 'lucide-react'
import { useToast } from '../components/Toast'

export default function SettingsPage() {
  const toast = useToast()
  const settings = useLiveQuery(() => db.settings.toArray(), [], [])

  const [form, setForm] = useState({
    gst_rate: '18',
    company_name: 'Nagarajan Agencies',
    company_address: 'SNO.24-27, MAHARAJAPURAM, NEAR HOUSING BOARD, VILUPPURAM, TAMIL NADU - 605602',
    company_phone: '99440 44466 | 99440 66644'
  })

  useEffect(() => {
    if (settings.length > 0) {
      const obj = {}
      settings.forEach(s => { obj[s.key] = s.value })
      setForm(prev => ({ ...prev, ...obj }))
    }
  }, [settings])

  const handleSave = async () => {
    for (const key of Object.keys(form)) {
      const existing = settings.find(s => s.key === key)
      if (existing) {
        await db.settings.update(existing.id, { value: form[key] })
      } else {
        await db.settings.add({ key, value: form[key] })
      }
    }
    toast.success('Settings saved')
  }

  const exportBackup = async () => {
    const data = {
      version: 1,
      exported_at: new Date().toISOString(),
      clients: await db.clients.toArray(),
      products: await db.products.toArray(),
      product_variants: await db.product_variants.toArray(),
      estimates: await db.estimates.toArray(),
      estimate_items: await db.estimate_items.toArray(),
      settings: await db.settings.toArray()
    }
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `NST_Backup_${new Date().toISOString().split('T')[0]}.json`
    a.click()
    URL.revokeObjectURL(url)
    toast.success('Backup downloaded')
  }

  const importBackup = async (file) => {
    if (!file) return
    if (!confirm('This will overwrite ALL existing data. Continue?')) return
    try {
      const text = await file.text()
      const data = JSON.parse(text)
      await db.transaction('rw',
        [db.clients, db.products, db.product_variants, db.estimates, db.estimate_items, db.settings],
        async () => {
          await Promise.all([
            db.clients.clear(), db.products.clear(), db.product_variants.clear(),
            db.estimates.clear(), db.estimate_items.clear(), db.settings.clear()
          ])
          if (data.clients) await db.clients.bulkAdd(data.clients)
          if (data.products) await db.products.bulkAdd(data.products)
          if (data.product_variants) await db.product_variants.bulkAdd(data.product_variants)
          if (data.variants) await db.product_variants.bulkAdd(data.variants) // legacy
          if (data.estimates) await db.estimates.bulkAdd(data.estimates)
          if (data.estimate_items) await db.estimate_items.bulkAdd(data.estimate_items)
          if (data.settings) await db.settings.bulkAdd(data.settings)
        }
      )
      toast.success('Backup restored — reloading')
      setTimeout(() => window.location.reload(), 800)
    } catch (err) {
      toast.error('Import failed: ' + err.message)
    }
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Settings</h2>
          <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: 2 }}>
            Customize your business profile and manage local data.
          </p>
        </div>
        <button className="btn btn-primary" onClick={handleSave}><Save size={15} /> Save Changes</button>
      </div>

      <div className="page-body">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: 18, maxWidth: 1100 }}>

          {/* Company */}
          <div className="card">
            <div className="section-title"><Building size={14} /> Company Details</div>
            <div className="field">
              <label>Company Name</label>
              <input value={form.company_name} onChange={e => setForm({ ...form, company_name: e.target.value })} />
            </div>
            <div className="field">
              <label>Address</label>
              <textarea value={form.company_address} onChange={e => setForm({ ...form, company_address: e.target.value })} placeholder="Company address" rows={3} />
            </div>
            <div className="field">
              <label>Phone</label>
              <input value={form.company_phone} onChange={e => setForm({ ...form, company_phone: e.target.value })} placeholder="Company phone" />
            </div>
          </div>

          {/* Tax */}
          <div className="card">
            <div className="section-title"><Percent size={14} /> Tax Configuration</div>
            <div className="field" style={{ maxWidth: 220 }}>
              <label>Default GST Rate (%)</label>
              <input
                type="number"
                step="0.01"
                value={form.gst_rate}
                onChange={e => setForm({ ...form, gst_rate: e.target.value })}
              />
            </div>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: 12, lineHeight: 1.5 }}>
              This rate is applied as the default for new estimates. You can override it per estimate.
            </p>
          </div>

          {/* Data */}
          <div className="card" style={{ gridColumn: '1 / -1' }}>
            <div className="section-title"><Database size={14} /> Data Management</div>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginBottom: 14, lineHeight: 1.5 }}>
              Your data is stored locally on this machine. Export a backup regularly to protect against data loss.
            </p>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              <button className="btn btn-ghost" onClick={exportBackup}>
                <Download size={14} /> Export Backup
              </button>

              <label className="btn btn-ghost" style={{ position: 'relative', overflow: 'hidden', cursor: 'pointer' }}>
                <Upload size={14} /> Import Backup
                <input
                  type="file"
                  accept=".json"
                  style={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer' }}
                  onChange={(e) => importBackup(e.target.files[0])}
                />
              </label>
            </div>
          </div>

          {/* About */}
          <div className="card" style={{ gridColumn: '1 / -1' }}>
            <div className="section-title">About NST</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 18, flexWrap: 'wrap' }}>
              <img src="logo_4k.png" alt="NST" style={{ width: 64, height: 64, borderRadius: 12, background: '#fff', padding: 4, objectFit: 'contain' }} />
              <div>
                <div style={{ fontFamily: 'Plus Jakarta Sans, sans-serif', fontSize: '1.05rem', fontWeight: 800 }}>
                  NST Estimate Manager
                </div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                  Version 1.0.0 · Offline-first · Local data
                </div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-dim)', marginTop: 4 }}>
                  © Nagarajan Agencies
                </div>
              </div>
            </div>
          </div>

        </div>
      </div>
    </>
  )
}
