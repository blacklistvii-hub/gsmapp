// ===============================================================
// GSM Care — Master Daftar Harga (Legenda) Finance GSM
// Sumber resmi: BERKAS RAKER-Laporan Penjualan GSM (legenda.pdf)
// ===============================================================

export const TELEGRAM_POSITIONS = [
  { pos: 1, key: "infaq_umum", label: "Infaq umum", defaultCat: "Jasa", defaultBucket: "jasa" },
  { pos: 2, key: "infaq_terapi", label: "Infaq terapi", defaultCat: "Jasa", defaultBucket: "jasa" },
  { pos: 3, key: "produk_pondok", label: "Produk Pondok", defaultCat: "Produk", defaultBucket: "produk" },
  { pos: 4, key: "sr12", label: "SR12", defaultCat: "Produk", defaultBucket: "produk" },
  { pos: 5, key: "hni", label: "HNI", defaultCat: "Produk", defaultBucket: "produk" },
  { pos: 6, key: "griya_seluler", label: "Griya Seluler", defaultCat: "Produk", defaultBucket: "produk" },
  { pos: 7, key: "minuman_herbal", label: "Minuman Herbal", defaultCat: "Produk", defaultBucket: "produk" },
  { pos: 8, key: "cek_gcu", label: "Cek GCU", defaultCat: "Jasa", defaultBucket: "produk" }
];

export const DEFAULT_DAILY_TARGET = 2400000;

function mkItem(id, name, category, modalBucket, telegramPos, modal = 0, sellPrice = 0, unitLabel = "pcs", aliases = []) {
  return { id, name, category, modalBucket, telegramPos, modal, sellPrice, unitLabel, aliases, active: true };
}

/**
 * Complete preloaded catalog from user's 8-page `legenda.pdf` + verified Oct 2026 prices.
 * Admin can add, edit modal/harga jual, or archive any item in Cloud Firestore (`/financeCatalog`).
 */
export const DEFAULT_LEGENDA_CATALOG = [
  // ---- POS 1: INFAQ UMUM / LAINNYA ----
  mkItem("infaq-umum", "💰 Infaq Umum/Donasi", "Jasa", "jasa", 1, 0, 0, "kali", ["infaq umum", "donasi", "infaq"]),
  mkItem("sewa-lapak-sayur", "Sewa Lapak Sayur", "Jasa", "jasa", 1, 0, 0, "kali", ["sewa lapak"]),
  mkItem("ongkir-antar", "Ongkir Antar Produk", "Jasa", "jasa", 1, 15000, 15000, "kali", ["ongkir"]),
  mkItem("baksos", "Baksos", "Jasa", "jasa", 1, 0, 0, "kali", ["baksos"]),

  // ---- POS 2: INFAQ TERAPI (Modal Jasa -> masuk Total Modal Jasa!) ----
  mkItem("terapi-internal", "🏠 Terapi Internal", "Jasa", "jasa", 2, 15000, 25000, "santri", ["terapi internal", "santri", "terapi santri"]),
  mkItem("terapi-external", "🏠 Terapi External", "Jasa", "jasa", 2, 15000, 50000, "org", ["terapi external", "terapi eksternal", "external", "eksternal", "pasien luar"]),
  mkItem("terapi-bekam", "🏠 Terapi Bekam", "Jasa", "jasa", 2, 10000, 50000, "org", ["bekam", "terapi bekam"]),
  mkItem("terapi-akupuntur", "Terapi Akupuntur", "Jasa", "jasa", 2, 15000, 50000, "org", ["akupuntur", "terapi akupuntur"]),
  mkItem("terapi-topung", "🏠 Terapi Topung", "Jasa", "jasa", 2, 6000, 35000, "org", ["topung", "totok punggung"]),
  mkItem("terapi-yomeho", "🏠 Terapi Yomeho", "Jasa", "jasa", 2, 10000, 50000, "org", ["yomeho", "yumeiho"]),
  mkItem("terapi-akupresur", "🏠 Terapi Akupresur", "Jasa", "jasa", 2, 6000, 35000, "org", ["akupresur"]),
  mkItem("terapi-bekam-paket", "Terapi-Bekam (Totok Punggung dan Moxa)", "Jasa", "jasa", 2, 15000, 0, "org", ["bekam moxa"]),
  mkItem("terapi-sinar-3w", "Terapi-Sinar 3 Warna", "Jasa", "jasa", 2, 15000, 0, "org", ["sinar 3 warna"]),
  mkItem("terapi-akupresur-paket", "Terapi-Akupresur, Akupuntur, dan Moxa", "Jasa", "jasa", 2, 15000, 0, "org", ["akupresur akupuntur moxa"]),

  // ---- POS 8: CEK GCU (Kategori Jasa, tapi Modal masuk Total Modal Produk — sesuai Audit Okt 2026!) ----
  mkItem("paket-gcu", "Paket GCU", "Jasa", "produk", 8, 27000, 30000, "org", ["paket gcu", "cek gcu", "gcu paket", "gcu"]),
  mkItem("gcu-gula", "GCU-Gula Darah", "Jasa", "produk", 8, 4500, 10000, "org", ["gula darah", "glukosa", "cek gula", "strip gula"]),
  mkItem("gcu-asam-urat", "GCU-Asam Urat", "Jasa", "produk", 8, 4500, 10000, "org", ["asam urat", "urin acid", "cek asam urat", "au"]),
  mkItem("gcu-kolestrol", "GCU-Kolestrol", "Jasa", "produk", 8, 17000, 25000, "org", ["kolestrol", "kolesterol", "cholestrol", "cek kolesterol"]),

  // ---- POS 3: PRODUK PONDOK (Herbal Pondok, Madu, Jahe, VCO, Organoni, Gurah, Hedgoat, ASGA, Mak Nur, Bang Bari) ----
  mkItem("jahe-100gr", "Jahe Santri-100gr", "Produk", "produk", 3, 13000, 20000, "pcs", ["jahe 100gr", "jahe 100g", "jahe 100", "jahe santri 100"]),
  mkItem("jahe-200gr", "Jahe Santri-200gr", "Produk", "produk", 3, 20000, 35000, "pcs", ["jahe 200gr", "jahe 200g", "jahe 200", "jahe santri 200"]),
  mkItem("madu-manis-100ml", "Madu Manis-Botol 100ml", "Produk", "produk", 3, 10000, 30000, "btl", ["madu 100ml", "madu 100 ml", "madu manis 100"]),
  mkItem("madu-manis-250ml", "Madu Manis 250ml", "Produk", "produk", 3, 20000, 50000, "btl", ["madu 250ml", "madu 250 ml", "madu manis 250", "madu manis botol 250"]),
  mkItem("madu-manis-500ml", "Madu Manis-Botol 500ml", "Produk", "produk", 3, 45000, 90000, "btl", ["madu 500ml", "madu 500 ml", "madu manis 500"]),
  mkItem("madu-manis-1lt", "Madu Manis-Botol 1lt", "Produk", "produk", 3, 80000, 160000, "btl", ["madu 1lt", "madu 1000ml", "madu 1 liter", "madu manis 1000"]),
  mkItem("madu-pahit-100ml", "Madu Pahit-Botol 100ml", "Produk", "produk", 3, 12500, 35000, "btl", ["madu pahit 100"]),
  mkItem("madu-pahit-250ml", "Madu Pahit-Botol 250ml", "Produk", "produk", 3, 25000, 60000, "btl", ["madu pahit 250", "madu pahit"]),
  mkItem("madu-pahit-500ml", "Madu Pahit-Botol 500ml", "Produk", "produk", 3, 50000, 105000, "btl", ["madu pahit 500"]),
  mkItem("madu-pahit-1lt", "Madu Pahit-Botol 1lt", "Produk", "produk", 3, 95000, 190000, "btl", ["madu pahit 1lt", "madu pahit 1000"]),
  mkItem("madu-kelulut-100ml", "Madu Kelulut-Botol 100ml", "Produk", "produk", 3, 0, 0, "btl", ["kelulut 100"]),
  mkItem("madu-kelulut-250ml", "Madu Kelulut-Botol 250ml", "Produk", "produk", 3, 0, 0, "btl", ["kelulut 250", "madu kelulut"]),
  mkItem("madu-kelulut-500ml", "Madu Kelulut-Botol 500ml", "Produk", "produk", 3, 0, 0, "btl", ["kelulut 500"]),
  mkItem("madu-kelulut-1lt", "Madu Kelulut-Botol 1lt", "Produk", "produk", 3, 0, 0, "btl", ["kelulut 1lt"]),
  mkItem("sarang-madu-250gr", "Sarang Madu Manis 250gr", "Produk", "produk", 3, 0, 0, "box", ["sarang madu"]),
  mkItem("gurah-mata-12ml", "Gurah Mata 12ml", "Produk", "produk", 3, 5000, 20000, "btl", ["gurah mata", "gurah mata 12ml"]),
  mkItem("organoni-100ml", "Organoni-100ml", "Produk", "produk", 3, 50000, 75000, "btl", ["organoni", "organoni 100ml"]),
  mkItem("vco-60ml", "VCO 60ml", "Produk", "produk", 3, 13000, 25000, "btl", ["vco 60", "vco 60ml"]),
  mkItem("vco-150ml", "VCO 150ml", "Produk", "produk", 3, 22000, 40000, "btl", ["vco 150", "vco 150ml"]),
  mkItem("vco-1lt", "VCO 1 Liter", "Produk", "produk", 3, 140000, 180000, "btl", ["vco 1 liter", "vco 1lt", "vco 1000ml"]),
  mkItem("garam-himalaya", "Garam Himalaya", "Produk", "produk", 3, 8000, 15000, "pcs", ["garam himalaya", "himalaya"]),
  mkItem("gula-aren-berkah", "Gula Aren Berkah", "Produk", "produk", 3, 10000, 20000, "pcs", ["gula aren", "gula aren berkah"]),
  mkItem("hedgoat-gula-aren", "Hedgoat Gula Aren", "Produk", "produk", 3, 40000, 55000, "box", ["hedgoat gula aren", "hedgoat aren"]),
  mkItem("hedgoat-vanilla", "Hedgoat Vanilla", "Produk", "produk", 3, 40000, 55000, "box", ["hedgoat vanilla", "hedgoat vanila"]),
  mkItem("hedgoat-coklat", "Hedgoat Coklat", "Produk", "produk", 3, 40000, 55000, "box", ["hedgoat coklat", "hedgoat cokelat"]),
  mkItem("hijrah-frest-60ml", "Hijrah Frest 60ml", "Produk", "produk", 3, 0, 0, "btl", ["hijrah frest", "hijrah fresh"]),
  mkItem("prd-biojanna", "PRD-Biojanna", "Produk", "produk", 3, 0, 0, "btl", ["biojanna"]),
  mkItem("organoni-mak-nur", "🕋Organoni-Mak Nur", "Produk", "produk", 3, 50000, 75000, "btl", ["organoni mak nur"]),
  mkItem("jahe-mak-nur", "🕋Jahe Santri-Mak Nur", "Produk", "produk", 3, 20000, 35000, "pcs", ["jahe mak nur"]),
  mkItem("asga-mak-nur", "🕋ASGA-Mak Nur", "Produk", "produk", 3, 0, 0, "pcs", ["asga mak nur"]),
  mkItem("madu-manis-mak-nur", "🕋Madu Manis-Mak Nur", "Produk", "produk", 3, 0, 0, "btl", ["madu manis mak nur"]),
  mkItem("madu-pahit-mak-nur", "🕋Madu Pahit-Mak Nur", "Produk", "produk", 3, 0, 0, "btl", ["madu pahit mak nur"]),
  mkItem("vco-mak-nur", "🕋VCO-Mak Nur", "Produk", "produk", 3, 0, 0, "btl", ["vco mak nur"]),
  mkItem("gurah-bang-bari", "👨🏼‍⚕️Gurah Mata-Bang Bari", "Produk", "produk", 3, 5000, 0, "btl", ["gurah bang bari"]),
  mkItem("vco-bang-bari", "👨🏼‍⚕️VCO-Bang Bari", "Produk", "produk", 3, 0, 0, "btl", ["vco bang bari"]),
  mkItem("jahe-bang-bari", "👨🏼‍⚕️Jahe Santri-Bang Bari", "Produk", "produk", 3, 0, 0, "pcs", ["jahe bang bari"]),
  mkItem("organoni-bang-bari", "👨🏼‍⚕️Organoni-Bang Bari", "Produk", "produk", 3, 0, 0, "btl", ["organoni bang bari"]),
  mkItem("asga-mn-cream", "ASGA-MN Cream", "Produk", "produk", 3, 0, 0, "pcs", ["asga mn cream"]),
  mkItem("asga-deospray", "ASGA-Deospray", "Produk", "produk", 3, 0, 0, "pcs", ["asga deospray"]),
  mkItem("asga-pb-cell", "ASGA-PB Cell", "Produk", "produk", 3, 0, 0, "pcs", ["asga pb cell"]),
  mkItem("asga-sehat-lambung", "ASGA-Sehat Lambung", "Produk", "produk", 3, 0, 0, "pcs", ["asga sehat lambung"]),
  mkItem("asga-alfafa", "ASGA-Alfafa", "Produk", "produk", 3, 0, 0, "pcs", ["asga alfafa"]),
  mkItem("asga-asgara", "ASGA-Asgara", "Produk", "produk", 3, 0, 0, "pcs", ["asga asgara"]),
  mkItem("asga-arbana", "ASGA-Arbana", "Produk", "produk", 3, 0, 0, "pcs", ["asga arbana"]),
  mkItem("asga-mascar", "ASGA-Mascar", "Produk", "produk", 3, 0, 0, "pcs", ["asga mascar"]),
  mkItem("el-makky", "🧼El-Makky", "Produk", "produk", 3, 0, 0, "pcs", ["el makky", "el-makky"]),

  // ---- POS 5: HNI ----
  mkItem("hni-mhs-merah", "HNI-MHS Merah", "Produk", "produk", 5, 45000, 45000, "btl", ["mhs merah", "hni mhs merah", "mhs"]),
  mkItem("hni-mhs-hijau", "HNI-MHS Hijau", "Produk", "produk", 5, 35000, 45000, "btl", ["mhs hijau"]),
  mkItem("hni-mhs-hitam", "HNI-MHS Hitam", "Produk", "produk", 5, 45000, 55000, "btl", ["mhs hitam"]),
  mkItem("hni-mhs-kuning", "HNI-MHS Kuning", "Produk", "produk", 5, 40000, 50000, "btl", ["mhs kuning"]),
  mkItem("hni-health-food", "HNI-Health Food", "Produk", "produk", 5, 60000, 80000, "btl", ["health food"]),
  mkItem("hni-extra-food", "HNI-Extra Food", "Produk", "produk", 5, 60000, 80000, "btl", ["extra food", "extrafood"]),
  mkItem("hni-sari-kurma", "HNI-Sari Kurma", "Produk", "produk", 5, 45000, 50000, "btl", ["sari kurma hni"]),
  mkItem("hni-kopi-sevel-20", "HNI-Kopi Sevel isi 20", "Produk", "produk", 5, 105000, 120000, "pck", ["kopi sevel 20", "sevel 20"]),
  mkItem("hni-kopi-sevel-10", "HNI-Kopi Sevel isi 10", "Produk", "produk", 5, 0, 0, "pck", ["kopi sevel 10", "sevel 10"]),
  mkItem("pgh-anak-anggur", "PGH Anak-Anggur", "Produk", "produk", 5, 13000, 15000, "pcs", ["pgh anggur", "pgh anak anggur"]),
  mkItem("pgh-anak-strawbery", "PGH Anak-Strawbery", "Produk", "produk", 5, 13000, 15000, "pcs", ["pgh strawbery", "pgh stroberi"]),
  mkItem("pgh-dewasa-120gr", "PGH Dewasa-Siwak 120gr", "Produk", "produk", 5, 17000, 20000, "pcs", ["pgh dewasa", "pgh 120", "pgh siwak"]),
  mkItem("pgh-dewasa-25gr", "PGH Dewasa-Siwak 25gr", "Produk", "produk", 5, 0, 0, "pcs", ["pgh 25"]),
  mkItem("hni-minyak-zaitun", "HNI-Minyak Zaitun", "Produk", "produk", 5, 30000, 35000, "btl", ["zaitun hni", "minyak zaitun hni"]),
  mkItem("hni-zaitun-palestine", "HNI-Zaitun Palestine", "Produk", "produk", 5, 200000, 250000, "btl", ["zaitun palestine"]),
  mkItem("hni-deepsqua-50", "HNI-Deepsqua 50 Kapsul", "Produk", "produk", 5, 200000, 250000, "btl", ["deepsqua"]),
  mkItem("hni-shampoo-jasmine", "HNI-Shampoo Jasmine 150ml", "Produk", "produk", 5, 35000, 45000, "btl", ["shampoo jasmine"]),
  mkItem("hni-minyak-kayu-putih", "HNI-Minyak Kayu Putih", "Produk", "produk", 5, 40000, 50000, "btl", ["minyak kayu putih hni", "mkp hni"]),
  mkItem("hni-facial-foam", "HNI-Facial Foam", "Produk", "produk", 5, 35000, 45000, "pcs", ["facial foam hni"]),
  mkItem("hni-habbatusauda", "HNI-Habbatusauda", "Produk", "produk", 5, 50000, 60000, "btl", ["habbatusauda hni"]),
  mkItem("hni-laurik", "HNI-Laurik", "Produk", "produk", 5, 55000, 65000, "btl", ["laurik"]),
  mkItem("hni-egm-ori", "HNI-EGM Original", "Produk", "produk", 5, 0, 0, "pck", ["egm original"]),
  mkItem("hni-egm-cokelat", "HNI-EGM Cokelat", "Produk", "produk", 5, 0, 0, "pck", ["egm cokelat", "egm coklat"]),
  mkItem("hni-egm-aren", "HNI-EGM Aren", "Produk", "produk", 5, 0, 0, "pck", ["egm aren"]),
  mkItem("hni-sabun-kolagen", "HNI-Sabun kolagen", "Produk", "produk", 5, 0, 0, "pcs", ["sabun kolagen"]),
  mkItem("hni-sabun-madu", "HNI-Sabun Madu", "Produk", "produk", 5, 0, 0, "pcs", ["sabun madu"]),
  mkItem("hni-sabun-propolis", "HNI-Sabun Propolis", "Produk", "produk", 5, 0, 0, "pcs", ["sabun propolis"]),
  mkItem("hni-travel-kit", "HNI-Travel Kit Hajj/Umroh", "Produk", "produk", 5, 0, 0, "set", ["travel kit"]),
  mkItem("hni-hani-coffee", "HNI-Hani Coffee Ginseng + Kolagen", "Produk", "produk", 5, 0, 0, "pck", ["hani coffee"]),
  mkItem("hni-macha", "HNI-Macha", "Produk", "produk", 5, 0, 0, "pck", ["hni macha", "hni matcha"]),
  mkItem("hni-mie-mee", "HNI-Mie Mee bks", "Produk", "produk", 5, 0, 0, "bks", ["mie mee"]),
  mkItem("hni-redangin", "HNI-Redangin", "Produk", "produk", 5, 0, 0, "box", ["redangin"]),
  mkItem("hni-paket-zhareen", "HNI-Paket Zhareen", "Produk", "produk", 5, 0, 0, "set", ["zhareen"]),
  mkItem("hni-bilbery", "HNI-Bilbery", "Produk", "produk", 5, 0, 0, "btl", ["bilbery", "bilberry"]),
  mkItem("hni-andrographis", "HNI-Andrographis", "Produk", "produk", 5, 0, 0, "btl", ["andrographis"]),

  // ---- POS 4: SR12 (Lengkap dari halaman 2–6 Legenda) ----
  mkItem("sr12-umum", "SR12 (Umum)", "Produk", "produk", 4, 0, 0, "pcs", ["sr12"]),
  mkItem("sr12-deo-premium", "Deodorant Spray Premium 60 ml", "Produk", "produk", 4, 0, 0, "pcs", ["deodorant premium", "deo premium"]),
  mkItem("sr12-deo-60", "Deodorant Spray 60 ml", "Produk", "produk", 4, 0, 0, "pcs", ["deodorant spray", "deo sr12"]),
  mkItem("sr12-coffee-soap", "Coffee Soap 60 g", "Produk", "produk", 4, 0, 0, "pcs", ["coffee soap"]),
  mkItem("sr12-honey-soap", "Honey Soap 60 g", "Produk", "produk", 4, 0, 0, "pcs", ["honey soap"]),
  mkItem("sr12-bulus-soap", "Bulus Soap 60 g", "Produk", "produk", 4, 0, 0, "pcs", ["bulus soap"]),
  mkItem("sr12-rice-soap", "Rice Soap 60 g", "Produk", "produk", 4, 0, 0, "pcs", ["rice soap"]),
  mkItem("sr12-milky-rice-soap", "Milky Rice Soap 60 g", "Produk", "produk", 4, 0, 0, "pcs", ["milky rice soap"]),
  mkItem("sr12-dna-salmon-soap", "DNA Salmon Soap Bar", "Produk", "produk", 4, 0, 0, "pcs", ["dna salmon soap"]),
  mkItem("sr12-lemonkuh-250", "Lemonkuh 250 ml", "Produk", "produk", 4, 0, 0, "btl", ["lemonkuh 250"]),
  mkItem("sr12-lemonkuh-500", "Lemonkuh 500 ml", "Produk", "produk", 4, 0, 0, "btl", ["lemonkuh 500"]),
  mkItem("sr12-massage-bulus", "Massage Oil Bulus 20 ml", "Produk", "produk", 4, 0, 0, "btl", ["massage oil bulus", "minyak bulus"]),
  mkItem("sr12-ceramide", "Ceramide Skin Barrier Care 18 g", "Produk", "produk", 4, 0, 0, "pcs", ["ceramide"]),
  mkItem("sr12-madu-baduy-140", "Madu Hutan Baduy 140 g", "Produk", "produk", 4, 0, 0, "btl", ["madu baduy 140"]),
  mkItem("sr12-madu-baduy-300", "Madu Hutan Baduy 300 g", "Produk", "produk", 4, 0, 0, "btl", ["madu baduy 300", "madu baduy"]),
  mkItem("sr12-miss-manja", "Miss Manja Wash & Spray", "Produk", "produk", 4, 0, 0, "pcs", ["miss manja"]),
  mkItem("sr12-manja-kapsul", "Manja SR12 Kapsul 60 kapsul", "Produk", "produk", 4, 0, 0, "btl", ["manja kapsul"]),
  mkItem("sr12-vco-60", "V-Co Oil SR12 60 ml", "Produk", "produk", 4, 0, 0, "btl", ["vco sr12 60"]),
  mkItem("sr12-vco-100", "V-Co Oil SR12 100 ml", "Produk", "produk", 4, 0, 0, "btl", ["vco sr12 100"]),
  mkItem("sr12-vco-250", "V-Co Oil SR12 250 ml", "Produk", "produk", 4, 0, 0, "btl", ["vco sr12 250"]),
  mkItem("sr12-vco-kapsul", "V-Co Kapsul SR12 100 kapsul", "Produk", "produk", 4, 0, 0, "btl", ["vco kapsul sr12"]),
  mkItem("sr12-habbat-oil", "Habbatussauda Oil Capsule", "Produk", "produk", 4, 0, 0, "btl", ["habbatussauda sr12"]),
  mkItem("sr12-maxi-propolis", "Maxi Propolis 10 ml", "Produk", "produk", 4, 0, 0, "btl", ["maxi propolis"]),
  mkItem("sr12-salimah-slim", "Salimah Slim 60 kapsul", "Produk", "produk", 4, 0, 0, "btl", ["salimah slim"]),
  mkItem("sr12-shiyou-100", "Shiyou Collagen Drink 100 g", "Produk", "produk", 4, 0, 0, "pck", ["shiyou 100"]),
  mkItem("sr12-shiyou-200", "Shiyou Collagen Drink 200 g", "Produk", "produk", 4, 0, 0, "pck", ["shiyou 200"]),
  mkItem("sr12-glowmill-100", "SR12 Glowmill 100 g", "Produk", "produk", 4, 0, 0, "pck", ["glowmill 100"]),
  mkItem("sr12-glowmill-200", "SR12 Glowmill 200 g", "Produk", "produk", 4, 0, 0, "pck", ["glowmill 200"]),
  mkItem("sr12-pg-charcoal-100", "Pasta Gigi Charcoal 100 g", "Produk", "produk", 4, 0, 0, "pcs", ["pasta gigi charcoal 100"]),
  mkItem("sr12-pg-charcoal-170", "Pasta Gigi Charcoal 170 g", "Produk", "produk", 4, 0, 0, "pcs", ["pasta gigi charcoal 170"]),
  mkItem("sr12-pg-siwak-100", "Pasta Gigi Siwak & Sirih 100 g", "Produk", "produk", 4, 0, 0, "pcs", ["pasta gigi siwak 100"]),
  mkItem("sr12-pg-siwak-170", "Pasta Gigi Siwak & Sirih 170 g", "Produk", "produk", 4, 0, 0, "pcs", ["pasta gigi siwak 170"]),
  mkItem("sr12-gomilku-ori-200", "GoMilku Original 200 g", "Produk", "produk", 4, 0, 0, "box", ["gomilku ori 200"]),
  mkItem("sr12-gomilku-ori-600", "GoMilku Original 600 g", "Produk", "produk", 4, 0, 0, "box", ["gomilku ori 600"]),
  mkItem("sr12-gomilku-ori-pouch", "GoMilku Original Pouch (isi 40 sachet)", "Produk", "produk", 4, 0, 0, "pck", ["gomilku ori pouch"]),
  mkItem("sr12-gomilku-cok-200", "GoMilku Cokelat 200 g", "Produk", "produk", 4, 0, 0, "box", ["gomilku cokelat 200"]),
  mkItem("sr12-gomilku-cok-600", "GoMilku Cokelat 600 g", "Produk", "produk", 4, 0, 0, "box", ["gomilku cokelat 600"]),
  mkItem("sr12-gomilku-cok-pouch", "GoMilku Cokelat Pouch (isi 40 sachet)", "Produk", "produk", 4, 0, 0, "pck", ["gomilku cokelat pouch"]),
  mkItem("sr12-gomilku-str-200", "GoMilku Stroberi 200 g", "Produk", "produk", 4, 0, 0, "box", ["gomilku stroberi 200"]),
  mkItem("sr12-gomilku-str-600", "GoMilku Stroberi 600 g", "Produk", "produk", 4, 0, 0, "box", ["gomilku stroberi 600"]),
  mkItem("sr12-gomilku-str-pouch", "GoMilku Stroberi Pouch (isi 40 sachet)", "Produk", "produk", 4, 0, 0, "pck", ["gomilku stroberi pouch"]),
  mkItem("sr12-gomilku-gold-200", "GoMilku Gold 200 g", "Produk", "produk", 4, 0, 0, "box", ["gomilku gold 200"]),
  mkItem("sr12-gomilku-gold-600", "GoMilku Gold 600 g", "Produk", "produk", 4, 0, 0, "box", ["gomilku gold 600"]),
  mkItem("sr12-gomilku-gold-pouch", "GoMilku Gold Pouch (isi 40 sachet)", "Produk", "produk", 4, 0, 0, "pck", ["gomilku gold pouch"]),
  mkItem("sr12-sari-kurma-350", "Sari Kurma 350 g", "Produk", "produk", 4, 0, 0, "btl", ["sari kurma 350"]),
  mkItem("sr12-lotion-telon", "Lotion Telon Bidara 100 g", "Produk", "produk", 4, 0, 0, "btl", ["telon bidara"]),
  mkItem("sr12-bubble-bidara-100", "Bubble Bath Daun Bidara 100 ml", "Produk", "produk", 4, 0, 0, "btl", ["bubble bath bidara 100"]),
  mkItem("sr12-bubble-bidara-300", "Bubble Bath Daun Bidara 300ml (Pump)", "Produk", "produk", 4, 0, 0, "btl", ["bubble bath bidara 300"]),
  mkItem("sr12-shampoo-bidara-100", "Shampoo & Conditioner Daun Bidara 100ml", "Produk", "produk", 4, 0, 0, "btl", ["shampoo bidara 100"]),
  mkItem("sr12-shampoo-bidara-300", "Shampoo & Conditioner Daun Bidara 300ml (Pump)", "Produk", "produk", 4, 0, 0, "btl", ["shampoo bidara 300"]),
  mkItem("sr12-sunscreen-spf50", "Sunscreen Gel SPF 50", "Produk", "produk", 4, 0, 0, "pcs", ["sunscreen spf 50"]),
  mkItem("sr12-suncare-15", "Suncare Lotion 15 g", "Produk", "produk", 4, 0, 0, "pcs", ["suncare"]),
  mkItem("sr12-sunblock-15", "Sunblock 15 g", "Produk", "produk", 4, 0, 0, "pcs", ["sunblock"]),
  mkItem("sr12-lip-care-natural", "Lip Care Natural 5 g", "Produk", "produk", 4, 0, 0, "pcs", ["lip care natural"]),
  mkItem("sr12-lip-care-cherry", "Lip Care Cherry 5 g", "Produk", "produk", 4, 0, 0, "pcs", ["lip care cherry"]),
  mkItem("sr12-lip-glow", "Lip Glow Serum", "Produk", "produk", 4, 0, 0, "pcs", ["lip glow"]),
  mkItem("sr12-acne-totol", "Acne Totol Tube 10 g", "Produk", "produk", 4, 0, 0, "pcs", ["acne totol"]),
  mkItem("sr12-acne-serum", "Acne Serum 20ml", "Produk", "produk", 4, 0, 0, "btl", ["acne serum"]),
  mkItem("sr12-acne-toner", "Acne Toner Premium 60 ml", "Produk", "produk", 4, 0, 0, "btl", ["acne toner"]),
  mkItem("sr12-acne-cream", "Acne Cream 12.5 g", "Produk", "produk", 4, 0, 0, "pcs", ["acne cream"]),
  mkItem("sr12-fw-bulus", "FW Bulus 100 ml", "Produk", "produk", 4, 0, 0, "btl", ["fw bulus"]),
  mkItem("sr12-fw-honey", "FW Honey 100 ml", "Produk", "produk", 4, 0, 0, "btl", ["fw honey"]),
  mkItem("sr12-fw-coffee", "FW Coffee 100 ml", "Produk", "produk", 4, 0, 0, "btl", ["fw coffee"]),
  mkItem("sr12-fw-greentea-100", "FW Green Tea 100 ml", "Produk", "produk", 4, 0, 0, "btl", ["fw green tea"]),
  mkItem("sr12-fw-greentea-250", "FW with Green Tea 250 ml", "Produk", "produk", 4, 0, 0, "btl", ["fw green tea 250"]),
  mkItem("sr12-micellar", "Micellar Water 100 ml", "Produk", "produk", 4, 0, 0, "btl", ["micellar water"]),
  mkItem("sr12-rose-water-60", "Nature Rose Water 60 ml", "Produk", "produk", 4, 0, 0, "btl", ["rose water 60"]),
  mkItem("sr12-rose-water-100", "Nature Rose Water 100 ml", "Produk", "produk", 4, 0, 0, "btl", ["rose water 100"]),
  mkItem("sr12-dna-salmon-paket", "Paket DNA Salmon", "Produk", "produk", 4, 0, 0, "set", ["paket dna salmon"]),
  mkItem("sr12-cushion-natural", "Perfect Cushion Natural 15 g", "Produk", "produk", 4, 0, 0, "pcs", ["cushion natural"]),
  mkItem("sr12-cushion-ivory", "Perfect Cushion Ivory 15 g", "Produk", "produk", 4, 0, 0, "pcs", ["cushion ivory"]),
  mkItem("sr12-alorsie-100", "Alorsie Shampoo 100 ml", "Produk", "produk", 4, 0, 0, "btl", ["alorsie 100"]),
  mkItem("sr12-alorsie-280", "Alorsie Shampoo 280 ml (Pump)", "Produk", "produk", 4, 0, 0, "btl", ["alorsie 280"]),
  mkItem("sr12-body-wash-aloe-250", "Body Wash Aloe Vera 250 ml (Pump)", "Produk", "produk", 4, 0, 0, "btl", ["body wash aloe"]),
  mkItem("sr12-body-wash-coffee-100", "Body Wash Black Coffee 100 ml (Tube)", "Produk", "produk", 4, 0, 0, "btl", ["body wash coffee"]),
  mkItem("sr12-lightening-lotion-100", "Lightening Body Lotion 100 ml (Tube)", "Produk", "produk", 4, 0, 0, "btl", ["lightening body lotion"]),
  mkItem("sr12-parfum-misteriosa", "Booperri Parfum Misteriosa 30ml", "Produk", "produk", 4, 0, 0, "btl", ["parfum misteriosa"]),
  mkItem("sr12-parfum-fantasy", "Booperri Parfum Fantasy 30ml", "Produk", "produk", 4, 0, 0, "btl", ["parfum fantasy"]),

  // ---- POS 6: GRIYA SELULER ----
  mkItem("griya-seluler", "Griya Seluler", "Produk", "produk", 6, 0, 0, "trx", ["griya seluler", "seluler"]),
  mkItem("pulsa-10", "Pulsa HP 10.000", "Produk", "produk", 6, 10500, 12000, "trx", ["pulsa 10", "pulsa 10rb"]),
  mkItem("pulsa-20", "Pulsa HP 20.000", "Produk", "produk", 6, 20500, 22000, "trx", ["pulsa 20", "pulsa 20rb"]),
  mkItem("pulsa-30", "Pulsa HP 30.000", "Produk", "produk", 6, 30500, 32000, "trx", ["pulsa 30", "pulsa 30rb"]),
  mkItem("token-50", "Voucher Listrik 50.000", "Produk", "produk", 6, 51000, 53000, "trx", ["token 50", "voucher listrik 50"]),
  mkItem("token-100", "Voucher Listrik 100.000", "Produk", "produk", 6, 101000, 103000, "trx", ["token 100", "voucher listrik 100"]),

  // ---- POS 7: MINUMAN HERBAL (Sachet / Seduh Harian) ----
  mkItem("minuman-herbal", "Minuman Herbal", "Produk", "produk", 7, 0, 0, "gelas", ["minuman herbal", "wedang", "jamu"]),
  mkItem("hni-sevel-scht", "HNI-Kopi Sevel scht", "Produk", "produk", 7, 5500, 8000, "scht", ["kopi sevel sachet", "sevel scht"]),
  mkItem("hni-egm-ori-scht", "HNI-EGM Original scht", "Produk", "produk", 7, 0, 0, "scht", ["egm ori scht"]),
  mkItem("hni-egm-cok-scht", "HNI-EGM Coklat scht", "Produk", "produk", 7, 0, 0, "scht", ["egm coklat scht"]),
  mkItem("hni-egm-aren-scht", "HNI-EGM Gula Aren scht", "Produk", "produk", 7, 0, 0, "scht", ["egm aren scht"]),
  mkItem("hni-matcha-scht", "HNI-Matcha Latte scht", "Produk", "produk", 7, 0, 0, "scht", ["matcha scht"]),
  mkItem("hni-redangin-scht", "HNI-Redangin scht", "Produk", "produk", 7, 0, 0, "scht", ["redangin scht"])
];

/**
 * Quick-pick presets for Pengeluaran Modal Jasa & BHP (from Legenda page 1 & 6-7)
 */
export const BHP_EXPENSE_PRESETS = [
  { label: "Pen Bekam", defaultAmount: 35000 },
  { label: "Lancet 28gr (OneMed)", defaultAmount: 13000 },
  { label: "Lancet 21gr (Sinocare)", defaultAmount: 4000 },
  { label: "Kangzu 24pcs", defaultAmount: 230000 },
  { label: "Tisu bekam", defaultAmount: 10000 },
  { label: "Alkohol 1lt", defaultAmount: 15000 },
  { label: "Minyak Zaitun Pijat", defaultAmount: 42000 },
  { label: "Alkohol Swab (Onemed)", defaultAmount: 8500 },
  { label: "Alkohol Swab (BAY Medika)", defaultAmount: 8500 },
  { label: "Jarum akupuntur", defaultAmount: 30500 },
  { label: "Earcandle", defaultAmount: 0 },
  { label: "BHP-Sarung tangan", defaultAmount: 0 },
  { label: "BHP-Plastik", defaultAmount: 0 },
  { label: "BHP-Strip glukosa", defaultAmount: 0 },
  { label: "BHP-Strip asam urat", defaultAmount: 0 },
  { label: "BHP-Strip kolestrol", defaultAmount: 0 },
  { label: "BHP-Battery", defaultAmount: 0 },
  { label: "BHP-Obat obatan", defaultAmount: 0 }
];

/**
 * 3 Cashflow Sub-Categories for Pengeluaran Operasional (matching Slide Cashflow GSM Raker PPT)
 */
export const OPR_SUBCATEGORIES = [
  { key: "operasional", label: "Operasional", short: "OPERASIONAL", icon: "⚙️", color: "#059669" },
  { key: "pengobatan", label: "Pengobatan", short: "PENGOBATAN", icon: "💊", color: "#0284C7" },
  { key: "konsumsi", label: "Konsumsi", short: "KONSUMSI", icon: "🍱", color: "#D97706" }
];

/**
 * Quick-pick presets for Pengeluaran Operasional (from Legenda page 6-7 & Raker Cashflow)
 */
export const OPR_EXPENSE_PRESETS = [
  { label: "OPR-Bensin motor", defaultAmount: 20000, subCategory: "operasional" },
  { label: "OPR-Bensin mobil", defaultAmount: 100000, subCategory: "operasional" },
  { label: "OPR-GSM", defaultAmount: 0, subCategory: "operasional" },
  { label: "OPR-Sparepart motor", defaultAmount: 0, subCategory: "operasional" },
  { label: "OPR-Sparepart mobil", defaultAmount: 0, subCategory: "operasional" },
  { label: "Stok obat mihrob", defaultAmount: 0, subCategory: "pengobatan" },
  { label: "Stok obat mihrob & P3K", defaultAmount: 0, subCategory: "pengobatan" },
  { label: "Biaya berobat santri", defaultAmount: 0, subCategory: "pengobatan" },
  { label: "OPR-Konsumsi", defaultAmount: 0, subCategory: "konsumsi" },
  { label: "OPR-Air mineral untuk ruko", defaultAmount: 0, subCategory: "konsumsi" },
  { label: "OPR-Token listrik ruko", defaultAmount: 0, subCategory: "operasional" },
  { label: "OPR-ATK", defaultAmount: 0, subCategory: "operasional" },
  { label: "OPR-Maintenance motor", defaultAmount: 0, subCategory: "operasional" },
  { label: "OPR-Maxim", defaultAmount: 0, subCategory: "operasional" },
  { label: "OPR-Pulsa CS", defaultAmount: 0, subCategory: "operasional" },
  { label: "OPR-Pembayaran WiFi", defaultAmount: 0, subCategory: "operasional" },
  { label: "OPR-PDAM", defaultAmount: 0, subCategory: "operasional" },
  { label: "OPR-Cuci Motor", defaultAmount: 0, subCategory: "operasional" },
  { label: "OPR-Maintenance Ruko", defaultAmount: 0, subCategory: "operasional" }
];
