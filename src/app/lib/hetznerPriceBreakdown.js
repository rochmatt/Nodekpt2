export const priceBreakdownReasons = {
  BUFFER_NOT_STORED: 'Buffer kurs belum tersimpan terpisah. Harga dasar dan buffer ditampilkan sebagai gabungan.',
  SNAPSHOT_MISSING: 'Snapshot harga pesanan belum tersedia.',
  SNAPSHOT_INCOMPLETE: 'Data harga tersimpan belum lengkap atau tidak valid untuk merinci catatan ini.',
  PRICE_CHANGED: 'Tarif pernah berubah. Snapshot yang tersedia tidak membuktikan rincian tarif pada waktu catatan ini.',
  RATE_MISMATCH: 'Tarif server berbeda dari snapshot, misalnya setelah tambahan IP. Rincian gabungannya belum tersedia.',
  DEBIT_MISMATCH: 'Potongan tidak sama dengan tarif tersimpan × jam pemakaian. Batas bulanan, pembayaran sebagian, atau perubahan tarif perlu dicocokkan.',
  PRICE_MISMATCH: 'Komponen harga tersimpan tidak cocok dengan tarif yang tercatat.',
  CHARGE_COMPONENTS_NOT_STORED: 'Komponen harga untuk jenis biaya ini belum tersimpan. Nominal tetap mengikuti catatan transaksi.',
};
export const priceBreakdownStatus = { complete: 'Rincian lengkap', partial: 'Rincian sebagian', unavailable: 'Rincian belum tersedia', not_applicable: 'Tidak berlaku' };
export function priceBreakdownNote(breakdown) {
  return (breakdown?.reasons || ['SNAPSHOT_MISSING']).map(reason => priceBreakdownReasons[reason] || 'Rincian harga belum dapat dibuktikan.').join(' ');
}
