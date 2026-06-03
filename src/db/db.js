import Dexie from 'dexie';

export const db = new Dexie('NSTDatabase');

db.version(2).stores({
  clients: '++id, name, phone, email, address, created_at',
  products: '++id, name, brand, type, material, unit_type',
  product_variants: '++id, product_id, size, price',
  estimates: '++id, client_id, estimate_number, date, gst_rate, subtotal, gst_amount, total_amount, notes, status',
  estimate_items: '++id, estimate_id, product_id, variant_id, product_name, variant_desc, quantity, unit_type, unit_price, total',
  purchase_orders: '++id, client_id, po_number, date, notes, status',
  purchase_order_items: '++id, po_id, product_id, variant_id, product_name, variant_desc, quantity, unit_type, unit_weight, total_weight',
  settings: '++id, key, value'
});

// Generate next estimate number
export async function getNextEstimateNumber() {
  const count = await db.estimates.count();
  const num = count + 1;
  return `NST-${String(num).padStart(4, '0')}`;
}

// Generate next PO number
export async function getNextPONumber() {
  const count = await db.purchase_orders.count();
  const num = count + 1;
  return `PO-${String(num).padStart(4, '0')}`;
}

// Seed default settings
db.on('populate', async () => {
  await db.settings.bulkAdd([
    { key: 'gst_rate', value: '18' },
    { key: 'company_name', value: 'Nagarajan Agencies' },
    { key: 'company_address', value: 'SNO.24-27, MAHARAJAPURAM, NEAR HOUSING BOARD, VILUPPURAM, TAMIL NADU - 605602' },
    { key: 'company_phone', value: '99440 44466 | 99440 66644' }
  ]);
});
