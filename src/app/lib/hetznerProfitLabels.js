export const profitStatuses = {
  VERIFIED_PROFIT:'Untung terverifikasi', VERIFIED_LOSS:'Rugi terverifikasi', VERIFIED_BREAK_EVEN:'Impas terverifikasi',
  PROVISIONAL_PROFIT:'Hasil positif sementara', PROVISIONAL_LOSS:'Hasil negatif sementara', PROVISIONAL_BREAK_EVEN:'Impas sementara',
  INCOMPLETE_COST:'Biaya belum lengkap', MISSING_INVOICE:'Cakupan invoice belum tersedia', UNMATCHED_RESOURCE:'Resource belum cocok',
  POST_CANCELLATION_COST:'Biaya setelah permintaan cancel', IDLE_UNASSIGNED:'Biaya tanpa customer aktif dalam histori',
};
export const profitReasons = {
  INVOICE_NOT_IN_SNAPSHOT:'Tidak ada invoice akun/currency ini dalam snapshot. Upload yang gagal atau tagihan yang belum terbit perlu bukti tambahan.',
  INVOICE_LINES_UNVERIFIED:'Invoice tercatat, tetapi rincian/presisinya belum dapat diverifikasi. Periksa hasil parsing dan file sumber.',
  RESOURCE_UNMATCHED:'Invoice tercatat tetapi resource belum cocok. Nomor/IP lama tidak ditebak sebagai resource baru.',
  SERVICE_PERIOD_UNKNOWN:'Periode layanan belum diketahui; nilai original tetap di kontrol invoice dan belum dibebankan ke periode laporan.',
  SERVICE_PERIOD_MISMATCH:'Invoice resource tersedia untuk periode layanan lain; tanggal terbit tidak menentukan cakupan pemakaian.',
  PARTIAL_SERVICE_COVERAGE:'Sebagian periode server/pemakaian belum tercakup invoice. Belum dapat dibedakan antara belum diupload dan belum ditagih supplier.',
  OWNERSHIP_AMBIGUOUS:'Histori pemilik bertumpang tindih; biaya tidak dipaksakan ke salah satu customer.',
  OWNERSHIP_UNVERIFIED:'Resource supplier belum mempunyai histori kepemilikan yang cocok.',
  FX_MISSING:'Nilai konversi atau kurs invoice belum tersedia.', SUPPLIER_FEE_UNKNOWN:'Fee pembayaran supplier belum diketahui.',
  PAYMENT_UNVERIFIED:'Pembayaran/konversi invoice belum didukung referensi bukti terverifikasi.',
  TIME_ALLOCATION_ESTIMATE:'Ada pembagian biaya menurut waktu yang masih berupa estimasi prorata.',
  MATERIAL_COST_COVERAGE_UNVERIFIED:'Cakupan biaya pemrosesan pembayaran dan biaya lain belum diverifikasi untuk periode ini.',
  ACCOUNT_UNALLOCATED_COST:'Masih ada biaya akun yang belum teralokasi ke server.', SHARED_COST_UNALLOCATED:'Biaya bersama belum memiliki dasar alokasi per server.',
  BILLING_OVERLAP_REVIEW:'Periode tagihan dasar bertumpang tindih; perlu pemeriksaan potensi tagihan ganda.',
  ALLOCATION_REVIEW:'Alokasi bisnis/personal atau ownership perlu ditinjau.', OTHER_COST_REVIEW:'Windows/IP/add-on perlu dicocokkan dengan biaya terkait.',
  SETUP_COST_UNVERIFIED:'Pendapatan setup belum mempunyai cakupan biaya setup.', INFERRED_REFUND:'Ada refund hasil rekonstruksi.',
  PREPAYMENT_RECOGNITION_REVIEW:'Ada uang muka order gagal; pengakuan pendapatan/refund perlu diperiksa.',
};
export const eventLabels={ORDER_CREATED:'Order dibuat',CUSTOMER_PAYMENT:'Pembayaran customer',SERVER_RECORD_CREATED:'Catatan server dibuat',PROVIDER_AVAILABLE:'Server tersedia di supplier (tercatat)',RENTAL_STARTED:'Sewa dimulai',CANCELLATION_REQUESTED:'Pembatalan diminta',TERMINATION_CONFIRMED:'Penghentian dikonfirmasi supplier',LOCAL_RELEASE_RECORDED:'Pelepasan dicatat lokal',SUPPLIER_COVERAGE_END:'Akhir cakupan baris invoice (bukan bukti billing berhenti)',USAGE_CHARGES:'Tagihan pemakaian',RENTAL:'Sewa',RENEWAL:'Perpanjangan',REFUND:'Refund',PAYMENT_REFERENCE:'Referensi pembayaran',SETUP:'Setup',WINDOWS:'Windows',ADDON:'Tambahan IP',CREDIT:'Kompensasi',PREPAYMENT:'Uang muka',RECHARGE:'Tagih ulang'};
export const causeLabels={BILLING_AFTER_CANCEL_REQUEST:'Supplier menagih setelah permintaan pembatalan',NO_ACTIVE_CUSTOMER_IN_RECORDED_HISTORY:'Tidak ada customer aktif pada histori yang tercatat',CUSTOMER_REFUND:'Refund mengurangi pendapatan',SETUP_COST:'Biaya setup supplier',REVENUE_BELOW_RECORDED_SUPPLIER_COST:'Pendapatan neto di bawah biaya supplier tercatat',BILLING_OVERLAP_REVIEW:'Periode tagihan tumpang tindih',CAUSE_NOT_FULLY_VERIFIED:'Penyebab kerugian belum terverifikasi sepenuhnya'};
export const rupiah = v => { if(v==null)return 'Belum diketahui'; const [whole,fraction]=String(v).split('.'); return 'Rp '+whole.replace(/\B(?=(\d{3})+(?!\d))/g,'.')+(fraction?','+fraction:''); };
export const when = v => !v?'Belum diketahui':new Date(v).toLocaleString('id-ID',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Jakarta'})+' WIB';
