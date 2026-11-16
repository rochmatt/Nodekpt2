/**
 * Indonesia province → kota/kabupaten suggestions, keyed by the exact province
 * display strings in geo.ID_PROVINCES. Powers the cascading province→city field
 * on the onboarding + profile address forms.
 *
 * These are SUGGESTIONS surfaced via a <datalist>: the city input stays free
 * text, so a buyer whose kelurahan/kecamatan isn't listed can still type their
 * exact city — the list only speeds up the common cases. Not exhaustive by
 * design; extend freely. Keys MUST match geo.ID_PROVINCES verbatim.
 */
export const ID_CITIES = {
  'Aceh': ['Banda Aceh', 'Langsa', 'Lhokseumawe', 'Sabang', 'Subulussalam', 'Aceh Besar', 'Aceh Utara', 'Bireuen', 'Pidie', 'Aceh Timur', 'Aceh Tamiang'],
  'Sumatera Utara': ['Medan', 'Binjai', 'Pematangsiantar', 'Tebing Tinggi', 'Tanjungbalai', 'Sibolga', 'Padang Sidempuan', 'Gunungsitoli', 'Deli Serdang', 'Serdang Bedagai', 'Langkat', 'Karo', 'Simalungun', 'Asahan', 'Labuhanbatu', 'Toba'],
  'Sumatera Barat': ['Padang', 'Bukittinggi', 'Payakumbuh', 'Padang Panjang', 'Pariaman', 'Sawahlunto', 'Solok', 'Agam', 'Tanah Datar', 'Pesisir Selatan', 'Lima Puluh Kota', 'Dharmasraya'],
  'Riau': ['Pekanbaru', 'Dumai', 'Kampar', 'Rokan Hulu', 'Rokan Hilir', 'Bengkalis', 'Siak', 'Indragiri Hulu', 'Indragiri Hilir', 'Kuantan Singingi', 'Pelalawan', 'Kepulauan Meranti'],
  'Kepulauan Riau': ['Batam', 'Tanjung Pinang', 'Bintan', 'Karimun', 'Lingga', 'Natuna', 'Kepulauan Anambas'],
  'Jambi': ['Jambi', 'Sungai Penuh', 'Muaro Jambi', 'Batanghari', 'Tebo', 'Bungo', 'Merangin', 'Sarolangun', 'Kerinci', 'Tanjung Jabung Barat', 'Tanjung Jabung Timur'],
  'Sumatera Selatan': ['Palembang', 'Prabumulih', 'Lubuklinggau', 'Pagar Alam', 'Ogan Komering Ilir', 'Ogan Komering Ulu', 'Musi Banyuasin', 'Banyuasin', 'Muara Enim', 'Lahat', 'Musi Rawas', 'Empat Lawang'],
  'Kepulauan Bangka Belitung': ['Pangkalpinang', 'Bangka', 'Bangka Barat', 'Bangka Tengah', 'Bangka Selatan', 'Belitung', 'Belitung Timur'],
  'Bengkulu': ['Bengkulu', 'Rejang Lebong', 'Bengkulu Utara', 'Bengkulu Selatan', 'Kaur', 'Seluma', 'Mukomuko', 'Lebong', 'Kepahiang', 'Bengkulu Tengah'],
  'Lampung': ['Bandar Lampung', 'Metro', 'Lampung Selatan', 'Lampung Tengah', 'Lampung Utara', 'Lampung Timur', 'Lampung Barat', 'Tanggamus', 'Tulang Bawang', 'Pesawaran', 'Pringsewu', 'Mesuji', 'Way Kanan'],
  'DKI Jakarta': ['Jakarta Pusat', 'Jakarta Utara', 'Jakarta Barat', 'Jakarta Selatan', 'Jakarta Timur', 'Kepulauan Seribu'],
  'Jawa Barat': ['Bandung', 'Kota Bandung', 'Bekasi', 'Kota Bekasi', 'Depok', 'Bogor', 'Kota Bogor', 'Cimahi', 'Sukabumi', 'Kota Sukabumi', 'Cirebon', 'Kota Cirebon', 'Tasikmalaya', 'Banjar', 'Bandung Barat', 'Karawang', 'Purwakarta', 'Subang', 'Sumedang', 'Garut', 'Cianjur', 'Kuningan', 'Majalengka', 'Indramayu', 'Ciamis', 'Pangandaran'],
  'Banten': ['Serang', 'Kota Serang', 'Tangerang', 'Kota Tangerang', 'Tangerang Selatan', 'Cilegon', 'Lebak', 'Pandeglang'],
  'Jawa Tengah': ['Semarang', 'Kota Semarang', 'Surakarta', 'Solo', 'Salatiga', 'Magelang', 'Kota Magelang', 'Pekalongan', 'Kota Pekalongan', 'Tegal', 'Kota Tegal', 'Kudus', 'Jepara', 'Demak', 'Kendal', 'Batang', 'Pemalang', 'Brebes', 'Purwokerto', 'Banyumas', 'Cilacap', 'Purbalingga', 'Banjarnegara', 'Kebumen', 'Purworejo', 'Wonosobo', 'Temanggung', 'Boyolali', 'Klaten', 'Sukoharjo', 'Wonogiri', 'Karanganyar', 'Sragen', 'Grobogan', 'Blora', 'Rembang', 'Pati'],
  'DI Yogyakarta': ['Yogyakarta', 'Sleman', 'Bantul', 'Kulon Progo', 'Gunungkidul'],
  'Jawa Timur': ['Surabaya', 'Malang', 'Kota Malang', 'Kediri', 'Kota Kediri', 'Blitar', 'Kota Blitar', 'Madiun', 'Kota Madiun', 'Mojokerto', 'Kota Mojokerto', 'Pasuruan', 'Kota Pasuruan', 'Probolinggo', 'Kota Probolinggo', 'Batu', 'Sidoarjo', 'Gresik', 'Lamongan', 'Tuban', 'Bojonegoro', 'Jombang', 'Nganjuk', 'Tulungagung', 'Trenggalek', 'Ponorogo', 'Pacitan', 'Magetan', 'Ngawi', 'Banyuwangi', 'Jember', 'Bondowoso', 'Situbondo', 'Lumajang', 'Bangkalan', 'Sampang', 'Pamekasan', 'Sumenep'],
  'Bali': ['Denpasar', 'Badung', 'Gianyar', 'Tabanan', 'Buleleng', 'Klungkung', 'Bangli', 'Karangasem', 'Jembrana'],
  'Nusa Tenggara Barat': ['Mataram', 'Bima', 'Kota Bima', 'Lombok Barat', 'Lombok Tengah', 'Lombok Timur', 'Lombok Utara', 'Sumbawa', 'Sumbawa Barat', 'Dompu'],
  'Nusa Tenggara Timur': ['Kupang', 'Kota Kupang', 'Ende', 'Maumere', 'Sikka', 'Flores Timur', 'Ngada', 'Nagekeo', 'Manggarai', 'Manggarai Barat', 'Sumba Timur', 'Sumba Barat', 'Timor Tengah Selatan', 'Timor Tengah Utara', 'Belu', 'Alor', 'Rote Ndao'],
  'Kalimantan Barat': ['Pontianak', 'Singkawang', 'Kubu Raya', 'Mempawah', 'Sambas', 'Bengkayang', 'Landak', 'Sanggau', 'Sekadau', 'Sintang', 'Melawi', 'Kapuas Hulu', 'Ketapang', 'Kayong Utara'],
  'Kalimantan Tengah': ['Palangka Raya', 'Kotawaringin Timur', 'Kotawaringin Barat', 'Kapuas', 'Barito Selatan', 'Barito Utara', 'Barito Timur', 'Katingan', 'Seruyan', 'Sukamara', 'Lamandau', 'Gunung Mas', 'Pulang Pisau', 'Murung Raya'],
  'Kalimantan Selatan': ['Banjarmasin', 'Banjarbaru', 'Banjar', 'Barito Kuala', 'Tapin', 'Hulu Sungai Selatan', 'Hulu Sungai Tengah', 'Hulu Sungai Utara', 'Tabalong', 'Kotabaru', 'Tanah Laut', 'Tanah Bumbu', 'Balangan'],
  'Kalimantan Timur': ['Samarinda', 'Balikpapan', 'Bontang', 'Kutai Kartanegara', 'Kutai Timur', 'Kutai Barat', 'Berau', 'Paser', 'Penajam Paser Utara', 'Mahakam Ulu'],
  'Kalimantan Utara': ['Tarakan', 'Bulungan', 'Nunukan', 'Malinau', 'Tana Tidung'],
  'Sulawesi Utara': ['Manado', 'Bitung', 'Tomohon', 'Kotamobagu', 'Minahasa', 'Minahasa Utara', 'Minahasa Selatan', 'Minahasa Tenggara', 'Bolaang Mongondow', 'Kepulauan Sangihe', 'Kepulauan Talaud'],
  'Gorontalo': ['Gorontalo', 'Kota Gorontalo', 'Gorontalo Utara', 'Boalemo', 'Bone Bolango', 'Pohuwato'],
  'Sulawesi Tengah': ['Palu', 'Donggala', 'Sigi', 'Parigi Moutong', 'Poso', 'Tojo Una-Una', 'Banggai', 'Banggai Kepulauan', 'Morowali', 'Morowali Utara', 'Tolitoli', 'Buol'],
  'Sulawesi Barat': ['Mamuju', 'Mamuju Tengah', 'Pasangkayu', 'Majene', 'Polewali Mandar', 'Mamasa'],
  'Sulawesi Selatan': ['Makassar', 'Parepare', 'Palopo', 'Gowa', 'Maros', 'Takalar', 'Bantaeng', 'Jeneponto', 'Bulukumba', 'Sinjai', 'Bone', 'Soppeng', 'Wajo', 'Sidenreng Rappang', 'Pinrang', 'Enrekang', 'Luwu', 'Luwu Utara', 'Luwu Timur', 'Tana Toraja', 'Toraja Utara', 'Pangkajene Kepulauan', 'Barru', 'Selayar'],
  'Sulawesi Tenggara': ['Kendari', 'Baubau', 'Konawe', 'Konawe Selatan', 'Konawe Utara', 'Kolaka', 'Kolaka Utara', 'Kolaka Timur', 'Muna', 'Buton', 'Bombana', 'Wakatobi'],
  'Maluku': ['Ambon', 'Tual', 'Maluku Tengah', 'Maluku Tenggara', 'Buru', 'Buru Selatan', 'Seram Bagian Barat', 'Seram Bagian Timur', 'Kepulauan Aru', 'Maluku Barat Daya'],
  'Maluku Utara': ['Ternate', 'Tidore Kepulauan', 'Halmahera Barat', 'Halmahera Tengah', 'Halmahera Utara', 'Halmahera Selatan', 'Halmahera Timur', 'Kepulauan Sula', 'Pulau Morotai', 'Pulau Taliabu'],
  'Papua': ['Jayapura', 'Kota Jayapura', 'Keerom', 'Sarmi', 'Kepulauan Yapen', 'Biak Numfor', 'Waropen', 'Supiori', 'Mamberamo Raya'],
  'Papua Barat': ['Manokwari', 'Manokwari Selatan', 'Pegunungan Arfak', 'Teluk Bintuni', 'Teluk Wondama', 'Fakfak', 'Kaimana'],
  'Papua Barat Daya': ['Sorong', 'Kota Sorong', 'Sorong Selatan', 'Raja Ampat', 'Tambrauw', 'Maybrat'],
  'Papua Tengah': ['Nabire', 'Mimika', 'Timika', 'Paniai', 'Dogiyai', 'Deiyai', 'Intan Jaya', 'Puncak', 'Puncak Jaya'],
  'Papua Pegunungan': ['Jayawijaya', 'Wamena', 'Lanny Jaya', 'Nduga', 'Tolikara', 'Yalimo', 'Mamberamo Tengah', 'Yahukimo', 'Pegunungan Bintang'],
  'Papua Selatan': ['Merauke', 'Boven Digoel', 'Mappi', 'Asmat'],
};

/** City/regency suggestions for a province display string (empty for non-ID / unknown). */
export function citiesForProvince(province) {
  if (!province) return [];
  return ID_CITIES[province] || [];
}
