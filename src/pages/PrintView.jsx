import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { db } from '../db/db'
import { useLiveQuery } from 'dexie-react-hooks'
import { Printer, Download, ArrowLeft } from 'lucide-react'
import { useToast } from '../components/Toast'
import html2pdf from 'html2pdf.js'

/* ─── Indian numbering: convert to words ─── */
const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
  'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen']
const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety']

function twoDigit(n) {
  if (n < 20) return ones[n]
  return tens[Math.floor(n / 10)] + (n % 10 ? ' ' + ones[n % 10] : '')
}

function threeDigit(n) {
  const h = Math.floor(n / 100)
  const r = n % 100
  let parts = []
  if (h) parts.push(ones[h] + ' Hundred')
  if (r) parts.push(twoDigit(r))
  return parts.join(' ')
}

function numberToWords(num) {
  num = Math.floor(Math.abs(Number(num) || 0))
  if (num === 0) return 'Zero Rupees Only'

  const crore = Math.floor(num / 10000000)
  num %= 10000000
  const lakh = Math.floor(num / 100000)
  num %= 100000
  const thousand = Math.floor(num / 1000)
  num %= 1000
  const hundreds = num

  const parts = []
  if (crore)    parts.push(twoDigit(crore) + ' Crore')
  if (lakh)     parts.push(twoDigit(lakh) + ' Lakh')
  if (thousand) parts.push(twoDigit(thousand) + ' Thousand')
  if (hundreds) parts.push(threeDigit(hundreds))
  return parts.join(' ').trim() + ' Rupees Only'
}

export default function PrintView({ type = 'estimate' }) {
  const { id } = useParams()
  const navigate = useNavigate()
  const toast = useToast()

  const doc = useLiveQuery(() => 
    type === 'estimate' ? db.estimates.get(Number(id)) : db.purchase_orders.get(Number(id)), 
    [id, type]
  )
  const items = useLiveQuery(
    () => type === 'estimate' 
      ? db.estimate_items.where('estimate_id').equals(Number(id)).toArray()
      : db.purchase_order_items.where('po_id').equals(Number(id)).toArray(),
    [id, type]
  )
  const client = useLiveQuery(async () => {
    if (!doc) return null
    return await db.clients.get(doc.client_id)
  }, [doc])

  const settings = useLiveQuery(() => db.settings.toArray(), [], [])
  const [printing, setPrinting] = useState(false)

  const settingsMap = (settings || []).reduce((m, s) => { m[s.key] = s.value; return m }, {})
  const companyName = settingsMap.company_name || 'Nagarajan Agencies'

  // Loading skeleton
  if (!doc || !client || !items || !settings) {
    return (
      <div className="loading-screen" style={{ minHeight: '100vh', background: 'var(--bg-primary)' }}>
        <div className="spinner" />
        <div>Preparing print preview…</div>
      </div>
    )
  }

  const handlePrint = async () => {
    setPrinting(true)
    try {
      if (window.ipcRenderer && typeof window.ipcRenderer.printEstimate === 'function') {
        const ok = await window.ipcRenderer.printEstimate()
        if (!ok) window.print()
      } else {
        window.print()
      }
    } catch (_) {
      window.print()
    } finally {
      setPrinting(false)
    }
  }

  const handleDownload = async () => {
    try {
      const docName = type === 'estimate' ? doc.estimate_number : doc.po_number
      const fileName = `${docName}_${client.name.replace(/\s+/g, '_')}.pdf`
      
      if (window.ipcRenderer && typeof window.ipcRenderer.savePDF === 'function') {
        const result = await window.ipcRenderer.savePDF(fileName)
        if (result) {
          toast.success(`Saved to ${result}`)
        } else {
          toast.error('PDF generation failed')
        }
      } else {
        const element = document.querySelector('.print-area')
        const opt = {
          margin: 0,
          filename: fileName,
          image: { type: 'jpeg', quality: 0.98 },
          html2canvas: { scale: 2, useCORS: true },
          jsPDF: { unit: 'mm', format: 'a6', orientation: 'portrait' }
        }
        
        toast.info('Generating PDF preview...')
        const pdf = await html2pdf().set(opt).from(element).outputPdf('blob')
        const blobUrl = URL.createObjectURL(pdf)
        window.open(blobUrl, '_blank')
        toast.success('PDF ready for preview and share')
      }
    } catch (err) {
      toast.error(`Download error: ${err.message}`)
    }
  }

  return (
    <div
      className="print-view-container"
      style={{
        background: 'var(--bg-primary)',
        backgroundImage: 'var(--gradient-mesh)',
        minHeight: '100vh',
        padding: '90px 20px 60px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 16
      }}
    >
      {/* Action bar */}
      <div className="no-print print-actions" style={{
        position: 'fixed',
        top: 18,
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 1000,
        display: 'flex',
        gap: 8,
        background: 'var(--bg-secondary)',
        padding: '8px 12px',
        borderRadius: 100,
        boxShadow: 'var(--shadow-lg)',
        backdropFilter: 'blur(10px)',
        border: '1px solid var(--border-strong)'
      }}>
        <button className="btn btn-ghost btn-sm btn-pill" onClick={() => navigate(-1)}>
          <ArrowLeft size={14} /> Back
        </button>
        <button className="btn btn-ghost btn-sm btn-pill" onClick={handleDownload}>
          <Download size={14} /> Download PDF
        </button>
        <button className="btn btn-primary btn-sm btn-pill" onClick={handlePrint} disabled={printing}>
          <Printer size={14} /> {printing ? 'Printing…' : (type === 'estimate' ? 'Print Quote' : 'Print PO')}
        </button>
      </div>

      <div className="no-print" style={{
        fontSize: '0.72rem',
        color: 'var(--text-secondary)',
        textTransform: 'uppercase',
        letterSpacing: '1.5px',
        fontWeight: 700,
        marginBottom: 4
      }}>
        Print Preview · A6 (105×148.5mm)
      </div>

      <style>{`
        @media print {
          .no-print { display: none !important; }
          body, .print-view-container { background: white !important; padding: 0 !important; background-image: none !important; }
        }
      `}</style>

      {/* Print Area */}
      <div className="print-area" style={{
        background: 'white',
        width: '105mm',
        height: '148.5mm',
        padding: '6mm',
        position: 'relative',
        boxSizing: 'border-box',
        color: '#000',
        fontFamily: 'sans-serif',
        boxShadow: '0 30px 80px rgba(0,0,0,0.4)',
        borderRadius: 4
      }}>
        {/* Header */}
        <div style={{
          display: 'flex',
          gap: '5mm',
          borderBottom: '2px solid #000',
          paddingBottom: '3mm',
          marginBottom: '3mm'
        }}>
          <img src="/logo_cutout.jpg" alt="Logo" style={{ width: '22mm', height: '22mm', objectFit: 'contain' }} />
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', minWidth: 0 }}>
            <div style={{ fontSize: '12pt', fontWeight: '900', lineHeight: '1.1', letterSpacing: '0.3px', whiteSpace: 'nowrap' }}>NAGARAJAN AGENCIES</div>
            <div style={{ fontSize: '8.5pt', fontWeight: 'bold', marginTop: '1mm', color: '#000' }}>STEEL & CEMENT</div>
            <div style={{ fontSize: '6.5pt', marginTop: '1mm', lineHeight: '1.2' }}>
              {settingsMap.company_address || 'SNO.24-27, MAHARAJAPURAM, NEAR HOUSING BOARD, VILUPPURAM - 605602'}
            </div>
            <div style={{ fontSize: '6.5pt', fontWeight: 'bold', marginTop: '2mm', fontStyle: 'italic' }}>
              "What began 26 years ago is now a symbol of trust"
            </div>
          </div>
        </div>

        {/* Client */}
        <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #000', paddingBottom: '2mm', marginBottom: '4mm' }}>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: '6pt', fontWeight: 'bold', textTransform: 'uppercase' }}>To:</div>
            <div style={{ fontSize: '8.5pt', fontWeight: 'bold' }}>{client.name}</div>
            {client.address && <div style={{ fontSize: '7pt', maxWidth: '80%' }}>{client.address}</div>}
            {client.phone && <div style={{ fontSize: '7pt' }}>Ph: {client.phone}</div>}
          </div>
          <div style={{ textAlign: 'right', minWidth: '30%' }}>
            <div style={{ fontSize: '8pt', fontWeight: 'bold', textTransform: 'uppercase' }}>
              {type === 'estimate' ? `ESTIMATE # ${doc.estimate_number}` : `PURCHASE ORDER # ${doc.po_number}`}
            </div>
            <div style={{ fontSize: '7.5pt', marginTop: '1mm' }}>{type === 'estimate' ? 'Date:' : 'Order Date:'} {doc.date}</div>
            {type === 'po' && doc.notes && <div style={{ fontSize: '7.5pt', marginTop: '1mm' }}>Expected Date: {doc.notes.split('\n')[0]}</div>}
          </div>
        </div>

        {/* Items table */}
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '8pt', border: '1px solid #000' }}>
          <thead>
            {type === 'estimate' ? (
              <tr>
                <th style={{ textAlign: 'left',  padding: '1.5mm', border: '1px solid #000' }}>Description</th>
                <th style={{ textAlign: 'center', padding: '1.5mm', border: '1px solid #000', width: '15%' }}>Qty</th>
                <th style={{ textAlign: 'right',  padding: '1.5mm', border: '1px solid #000', width: '18%' }}>Rate</th>
                <th style={{ textAlign: 'right',  padding: '1.5mm', border: '1px solid #000', width: '22%' }}>Amount</th>
              </tr>
            ) : (
              <tr>
                <th style={{ textAlign: 'center', padding: '1.5mm', border: '1px solid #000', width: '8%' }}>S.No.</th>
                <th style={{ textAlign: 'left',   padding: '1.5mm', border: '1px solid #000' }}>Description</th>
                <th style={{ textAlign: 'center', padding: '1.5mm', border: '1px solid #000', width: '18%' }}>Size/Grade</th>
                <th style={{ textAlign: 'center', padding: '1.5mm', border: '1px solid #000', width: '12%' }}>Unit</th>
                <th style={{ textAlign: 'center', padding: '1.5mm', border: '1px solid #000', width: '18%' }}>Qty ({items[0]?.unit_type || 'Tons'})</th>
                <th style={{ textAlign: 'center', padding: '1.5mm', border: '1px solid #000', width: '20%' }}>Total Weight ({items[0]?.unit_type || 'Tons'})</th>
              </tr>
            )}
          </thead>
          <tbody>
            {items.map((item, i) => (
              <tr key={i}>
                {type === 'estimate' ? (
                  <>
                    <td style={{ padding: '1.5mm', border: '1px solid #000' }}>
                      <div style={{ fontWeight: 'bold' }}>{item.product_name}</div>
                      {item.variant_desc && <div style={{ fontSize: '6pt' }}>{item.variant_desc}</div>}
                    </td>
                    <td style={{ textAlign: 'center', padding: '1.5mm', border: '1px solid #000' }}>{item.quantity}</td>
                    <td style={{ textAlign: 'right',  padding: '1.5mm', border: '1px solid #000' }}>{(item.unit_price || 0).toLocaleString('en-IN')}</td>
                    <td style={{ textAlign: 'right',  padding: '1.5mm', border: '1px solid #000', fontWeight: 'bold' }}>{(item.total || 0).toLocaleString('en-IN')}</td>
                  </>
                ) : (
                  <>
                    <td style={{ textAlign: 'center', padding: '1.5mm', border: '1px solid #000', fontWeight: 'bold' }}>{i + 1}</td>
                    <td style={{ padding: '1.5mm', border: '1px solid #000' }}>{item.product_name}</td>
                    <td style={{ textAlign: 'center', padding: '1.5mm', border: '1px solid #000' }}>{item.variant_desc || '—'}</td>
                    <td style={{ textAlign: 'center', padding: '1.5mm', border: '1px solid #000' }}>{item.unit_type || 'Ton'}</td>
                    <td style={{ textAlign: 'center', padding: '1.5mm', border: '1px solid #000' }}>{item.quantity}</td>
                    <td style={{ textAlign: 'center', padding: '1.5mm', border: '1px solid #000' }}>{item.total_weight}</td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>

        {/* Totals */}
        {type === 'estimate' ? (
          <div style={{ marginTop: '3mm', display: 'flex', justifyContent: 'space-between', gap: '4mm' }}>
            <div style={{ fontSize: '6.5pt', maxWidth: '60%' }}>
              <strong>Amount in words:</strong><br />
              {numberToWords(doc.total_amount || 0)}
            </div>
            <div style={{ textAlign: 'right', width: '40%' }}>
              <div style={{ fontSize: '7.5pt' }}>Subtotal: ₹{(doc.subtotal || 0).toLocaleString('en-IN')}</div>
              <div style={{ fontSize: '7.5pt' }}>GST ({doc.gst_rate}%): ₹{(doc.gst_amount || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}</div>
              <div style={{ fontSize: '11pt', fontWeight: 'bold', marginTop: '1.5mm', borderTop: '2px solid #000', paddingTop: '1mm' }}>
                TOTAL: ₹{(doc.total_amount || 0).toLocaleString('en-IN')}
              </div>
            </div>
          </div>
        ) : (
          <div style={{ marginTop: '3mm', display: 'flex', justifyContent: 'flex-end' }}>
            <table style={{ borderCollapse: 'collapse', fontSize: '8pt' }}>
              <tbody>
                <tr>
                  <td style={{ padding: '1.5mm 3mm', fontWeight: 'bold', textTransform: 'uppercase' }}>TOTAL WEIGHT ({items[0]?.unit_type === 'kg' ? 'KGS' : 'TONS'})</td>
                  <td style={{ border: '1px solid #000', padding: '1.5mm 3mm', fontWeight: 'bold', minWidth: '20mm', textAlign: 'center' }}>
                    {items.reduce((s, i) => s + (parseFloat(i.total_weight) || 0), 0)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        )}

        {/* Footer */}
        {type === 'po' && (
          <div style={{ position: 'absolute', bottom: '15mm', right: '6mm', textAlign: 'right' }}>
            <div style={{ borderTop: '1px solid #000', paddingTop: '1mm', fontSize: '7pt', width: '35mm', textAlign: 'center', float: 'right' }}>
              Authorized Signatory
            </div>
          </div>
        )}
        <div style={{
          position: 'absolute',
          bottom: '6mm',
          left: '6mm',
          right: '6mm',
          borderTop: '1px solid #000',
          paddingTop: '1.5mm',
          textAlign: 'center',
          fontSize: '6.5pt',
          fontWeight: 'bold'
        }}>
          {type === 'estimate' ? `Computer Generated Estimate · ${companyName}` : `Computer Generated Purchase Order - ${companyName}`}
        </div>
      </div>
    </div>
  )
}
