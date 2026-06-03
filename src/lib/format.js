// Indian-style compact formatting: 1,23,456 → ₹1.23L, 1,23,45,678 → ₹1.23Cr
export function fmtINRCompact(n) {
  const v = Number(n) || 0
  if (v === 0) return '₹0'
  const abs = Math.abs(v)
  const sign = v < 0 ? '-' : ''
  if (abs >= 1_00_00_000) return `${sign}₹${(abs / 1_00_00_000).toFixed(abs >= 1_000_00_00_000 ? 0 : 2)}Cr`
  if (abs >= 1_00_000)    return `${sign}₹${(abs / 1_00_000).toFixed(2)}L`
  if (abs >= 1_000)       return `${sign}₹${(abs / 1_000).toFixed(1)}K`
  return `${sign}₹${abs}`
}

export function fmtINR(n) {
  return '₹' + (Number(n) || 0).toLocaleString('en-IN')
}

// Compact axis label (no rupee)
export function fmtCompact(n) {
  const v = Number(n) || 0
  if (v === 0) return '0'
  const abs = Math.abs(v)
  const sign = v < 0 ? '-' : ''
  if (abs >= 1_00_00_000) return `${sign}${(abs / 1_00_00_000).toFixed(abs >= 1_000_00_00_000 ? 0 : 1)}Cr`
  if (abs >= 1_00_000)    return `${sign}${(abs / 1_00_000).toFixed(1)}L`
  if (abs >= 1_000)       return `${sign}${(abs / 1_000).toFixed(0)}K`
  return `${sign}${abs}`
}

// Round axis max to a "nice" value
export function niceMax(value) {
  if (value <= 0) return 1
  const exp = Math.pow(10, Math.floor(Math.log10(value)))
  const m = value / exp
  let nice
  if (m <= 1)      nice = 1
  else if (m <= 2) nice = 2
  else if (m <= 5) nice = 5
  else             nice = 10
  return nice * exp
}
