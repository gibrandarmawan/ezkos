export type TenantIntent =
  | 'payment_proof'
  | 'maintenance'
  | 'help'
  | 'menu'
  | 'unknown'

export type StaffIntent =
  | 'monthly_report'
  | 'vacant_units'
  | 'unpaid_tenants'
  | 'menu'
  | 'unknown'

/** Keyword matching for tenant messages (to be replaced by NLP later). */
export function detectIntent(message: string): TenantIntent {
  const msg = message.toLowerCase().trim()

  if (msg === '1' || msg.includes('bayar') || msg.includes('payment') || msg.includes('transfer')) {
    return 'payment_proof'
  }
  if (msg === '2' || msg.includes('rusak') || msg.includes('bocor') || msg.includes('ac') || msg.includes('maintenance') || msg.includes('kerusakan')) {
    return 'maintenance'
  }
  if (msg === '3' || msg.includes('bantuan') || msg.includes('help')) return 'help'
  if (msg === 'menu' || msg === 'mulai' || msg === 'halo' || msg === 'hai') return 'menu'

  return 'unknown'
}

/** Owner/manager intents — the WhatsApp reporting chatbot. */
export function detectStaffIntent(message: string): StaffIntent {
  const msg = message.toLowerCase().trim()

  // Numbered staff menu (report / vacant / unpaid).
  if (msg === '1') return 'monthly_report'
  if (msg === '2') return 'vacant_units'
  if (msg === '3') return 'unpaid_tenants'
  if (msg === 'menu' || msg === 'mulai' || msg === 'halo' || msg === 'hai') return 'menu'

  // Check unpaid before revenue: "siapa yang belum bayar" also contains "bayar".
  if (
    msg.includes('belum bayar') ||
    msg.includes('menunggak') ||
    msg.includes('tunggakan') ||
    msg.includes('belum lunas') ||
    msg.includes('utang') ||
    msg.includes('tagihan')
  ) {
    return 'unpaid_tenants'
  }

  if (
    msg.includes('kosong') ||
    msg.includes('vacant') ||
    msg.includes('tersedia') ||
    msg.includes('unit mana')
  ) {
    return 'vacant_units'
  }

  if (
    msg.includes('laporan') ||
    msg.includes('report') ||
    msg.includes('pendapatan') ||
    msg.includes('pemasukan') ||
    msg.includes('revenue') ||
    msg.includes('omzet') ||
    msg.includes('keuangan') ||
    msg.includes('bulan ini')
  ) {
    return 'monthly_report'
  }

  return 'unknown'
}
