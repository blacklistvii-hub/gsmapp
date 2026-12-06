// =========================================================================
// GSM Care — Master Breakdown Jobdesc & KPI (Harian / Mingguan / Bulanan)
// Model Trello Board — Sumber resmi: Google Sheets KPI 6 Anggota Tim GSM
// =========================================================================

/**
 * Create a KPI task with Trello card metadata:
 * @param {string} id
 * @param {string} kpiNo - Parent KPI indicator number (matches raker.js)
 * @param {string} title - Exact activity title
 * @param {number} monthlyTarget - Exact monthly target from Google Sheets
 * @param {'check'|'count'} mode
 * @param {number} dailyMax - Default daily quick-fill count
 * @param {string} hint - Short target/proof hint
 * @param {'harian'|'mingguan'|'bulanan'} cadence - Trello column!
 * @param {string} sourceTag - Proof source badge (WA Jobdesc, WA Hadir HP, GSM Care, Finance GSM, Telegram, Upload Foto, Mandiri)
 * @param {string} [cardGroup] - Optional Trello card group key so multi-item lists (e.g. 27 Habbits, 12 Piket) render as 1 crisp Trello checklist card!
 * @param {string} [cardTitle] - Display title when grouped into a Trello checklist card
 * @param {boolean} [requiresPhoto] - True if card supports/requires compressed photo evidence (e.g. Pengembangan keilmuan min 2 org)
 */
function t(id, kpiNo, title, monthlyTarget, mode = "check", dailyMax = 1, hint = "", cadence = "harian", sourceTag = "Mandiri", cardGroup = "", cardTitle = "", requiresPhoto = false) {
  return { id, kpiNo, title, monthlyTarget, mode, dailyMax, hint, cadence, sourceTag, cardGroup, cardTitle, requiresPhoto };
}

export const TRELLO_COLUMNS = [
  { id: "harian", icon: "📅", title: "Jobdesc Harian", subtitle: "Rutinitas setiap hari", accent: "#0F766E" },
  { id: "mingguan", icon: "📆", title: "Jobdesc Mingguan", subtitle: "Jadwal pekanan / berkala", accent: "#2563EB" },
  { id: "bulanan", icon: "🗓️", title: "Jobdesc Bulanan", subtitle: "Target evaluasi & Raker bulanan", accent: "#7C3AED" }
];

export const SOURCE_BADGE_STYLES = {
  "WA Jobdesc": { bg: "#DCFCE7", fg: "#166534", icon: "💬" },
  "WA Hadir HP": { bg: "#DBEAFE", fg: "#1E40AF", icon: "📱" },
  "WA Koordinasi": { bg: "#DCFCE7", fg: "#166534", icon: "💬" },
  "GSM Care": { bg: "#CCFBF1", fg: "#115E59", icon: "🏥" },
  "Finance GSM": { bg: "#FEF3C7", fg: "#92400E", icon: "💰" },
  "Telegram": { bg: "#E0F2FE", fg: "#0369A1", icon: "✈️" },
  "Upload Foto": { bg: "#FCE7F3", fg: "#9D174D", icon: "📷" },
  "Habbits": { bg: "#EDE9FE", fg: "#5B21B6", icon: "✨" },
  "Mandiri": { bg: "#F1F5F9", fg: "#334155", icon: "✅" }
};

/**
 * 27 exact Habbits from Ashqaf Habbits Tracker (total 40 checklist/hari x 31 hari = 1240/bulan)
 * Grouped into 1 crisp Trello checklist card on the Harian column!
 */
function createStaffHabbitsTasks(prefix) {
  const cg = `${prefix}-grp-habbits`;
  const ct = "Habbit Individual (27 Amalan Harian)";
  return [
    t(`${prefix}-h01`, "1", "Sholat Diawal Waktu (5 waktu)", 155, "count", 5, "5 waktu/hari", "harian", "Habbits", cg, ct),
    t(`${prefix}-h02`, "1", "Sholat Qobliyah (Subuh, Dzuhur, Ashar, Maghrib)", 124, "count", 4, "4x/hari", "harian", "Habbits", cg, ct),
    t(`${prefix}-h03`, "1", "Shalat Ba'diyah (Dzuhur, Maghrib, Isya)", 93, "count", 3, "3x/hari", "harian", "Habbits", cg, ct),
    t(`${prefix}-h04`, "1", "Mandi Subuh", 31, "check", 1, "Harian", "harian", "Habbits", cg, ct),
    t(`${prefix}-h05`, "1", "Sholat Tahajjud", 31, "check", 1, "Harian", "harian", "Habbits", cg, ct),
    t(`${prefix}-h06`, "1", "Sholat Syuruq", 31, "check", 1, "Harian", "harian", "Habbits", cg, ct),
    t(`${prefix}-h07`, "1", "Sholat Dhuha", 31, "check", 1, "Harian", "harian", "Habbits", cg, ct),
    t(`${prefix}-h08`, "1", "Murojaah Hafalan", 31, "check", 1, "Harian", "harian", "Habbits", cg, ct),
    t(`${prefix}-h09`, "1", "Menulis Quran", 31, "check", 1, "Harian", "harian", "Habbits", cg, ct),
    t(`${prefix}-h10`, "1", "Menjaga Wudhu", 31, "check", 1, "Harian", "harian", "Habbits", cg, ct),
    t(`${prefix}-h11`, "1", "Amal Sholeh", 31, "check", 1, "Harian", "harian", "Habbits", cg, ct),
    t(`${prefix}-h12`, "1", "Setoran Hafalan", 31, "check", 1, "Harian", "harian", "Habbits", cg, ct),
    t(`${prefix}-h13`, "1", "Kebersihan Sebelum Tidur", 31, "check", 1, "Harian", "harian", "Habbits", cg, ct),
    t(`${prefix}-h14`, "1", "Kehadiran Program", 62, "count", 2, "Pagi & Malam", "harian", "Habbits", cg, ct),
    t(`${prefix}-h15`, "1", "Istighfar 100x", 31, "check", 1, "Harian", "harian", "Habbits", cg, ct),
    t(`${prefix}-h16`, "1", "Setoran Mufrodat", 31, "check", 1, "Harian", "harian", "Habbits", cg, ct),
    t(`${prefix}-h17`, "1", "Menulis 3 Hal Disyukuri", 31, "check", 1, "Harian", "harian", "Habbits", cg, ct),
    t(`${prefix}-h18`, "1", "ODOJ Terjemah", 31, "check", 1, "Harian", "harian", "Habbits", cg, ct),
    t(`${prefix}-h19`, "1", "Sholat Taubat", 31, "check", 1, "Harian", "harian", "Habbits", cg, ct),
    t(`${prefix}-h20`, "1", "Sholat Hajat", 31, "check", 1, "Harian", "harian", "Habbits", cg, ct),
    t(`${prefix}-h21`, "1", "Puasa Senin Kamis", 31, "check", 1, "Senin & Kamis", "harian", "Habbits", cg, ct),
    t(`${prefix}-h22`, "1", "Berbekam (Rutin)", 31, "check", 1, "Sunnah", "harian", "Habbits", cg, ct),
    t(`${prefix}-h23`, "1", "Konsumsi Madu", 62, "count", 2, "Pagi & Malam", "harian", "Habbits", cg, ct),
    t(`${prefix}-h24`, "1", "Memuji Orang Lain", 31, "check", 1, "Harian", "harian", "Habbits", cg, ct),
    t(`${prefix}-h25`, "1", "Tidak Mencela", 31, "check", 1, "Harian", "harian", "Habbits", cg, ct),
    t(`${prefix}-h26`, "1", "Sholawat Imam Syafi'i 10x", 62, "count", 2, "Pagi & Petang", "harian", "Habbits", cg, ct),
    t(`${prefix}-h27`, "1", "Sholawat Tafrijul Kurub", 62, "count", 2, "Pagi & Petang", "harian", "Habbits", cg, ct)
  ];
}

/**
 * 12 exact Piket Mihrab & Ruang GSM tasks (split into 2 crisp Trello cards on Mingguan column!)
 */
function createStaffPiketTasks(prefix) {
  const cgMakan = `${prefix}-grp-piket-makan`;
  const ctMakan = "Piket Makan & Ramuan Santri Sakit (6 Tugas)";
  const cgRuang = `${prefix}-grp-piket-ruang`;
  const ctRuang = "Piket Kebersihan Mihrab & Ruang GSM (6 Tugas)";
  return [
    t(`${prefix}-p01`, "2", "Menyiapkan makan 3x", 30, "count", 3, "3x saat piket", "mingguan", "WA Koordinasi", cgMakan, ctMakan),
    t(`${prefix}-p02`, "2", "Menyiapkan ramuan 2x", 20, "count", 2, "2x saat piket", "mingguan", "WA Koordinasi", cgMakan, ctMakan),
    t(`${prefix}-p03`, "2", "Mengemas makanan setelah dimakan", 10, "check", 1, "Saat piket", "mingguan", "WA Koordinasi", cgMakan, ctMakan),
    t(`${prefix}-p04`, "2", "Membersihkan tempat setelah makan", 10, "check", 1, "Saat piket", "mingguan", "WA Koordinasi", cgMakan, ctMakan),
    t(`${prefix}-p05`, "2", "Memastikan yang sakit makan", 10, "check", 1, "Saat piket", "mingguan", "WA Koordinasi", cgMakan, ctMakan),
    t(`${prefix}-p06`, "2", "Mencuci piring yang sakit", 10, "check", 1, "Saat piket", "mingguan", "WA Koordinasi", cgMakan, ctMakan),
    t(`${prefix}-p07`, "2", "Membersihkan mihrab 2x", 20, "count", 2, "2x saat piket", "mingguan", "WA Koordinasi", cgRuang, ctRuang),
    t(`${prefix}-p08`, "2", "Menyapu lantai", 10, "check", 1, "Saat piket", "mingguan", "WA Koordinasi", cgRuang, ctRuang),
    t(`${prefix}-p09`, "2", "Mengepel lantai", 10, "check", 1, "Saat piket", "mingguan", "WA Koordinasi", cgRuang, ctRuang),
    t(`${prefix}-p10`, "2", "Membuang sampah", 10, "check", 1, "Saat piket", "mingguan", "WA Koordinasi", cgRuang, ctRuang),
    t(`${prefix}-p11`, "2", "Merapikan ranjang", 14, "check", 1, "Saat piket", "mingguan", "WA Koordinasi", cgRuang, ctRuang),
    t(`${prefix}-p12`, "2", "Mengemas barang-barang yang sakit", 14, "check", 1, "Saat piket", "mingguan", "WA Koordinasi", cgRuang, ctRuang)
  ];
}

export const KPI_TASKS_BY_MEMBER = {
  // 1. SYAM DWIKY AMALDY — exact 15 tasks matching 187 / 138 / 102 / 33 / 32
  syam: [
    // 1.1 Pengelolaan SDM & Tim (Target 187)
    t("syam-1.1-1", "1.1", "Briefing dan evaluasi jobdesc", 31, "check", 1, "Chat WA 'Jobdesc Griya Sehat'", "harian", "WA Jobdesc"),
    t("syam-1.1-2", "1.1", "Membina, mengarahkan, dan memotivasi tim", 31, "check", 1, "Arahan & *Note* di WA Jobdesc", "harian", "WA Jobdesc"),
    t("syam-1.1-3", "1.1", "Memantau kehadiran tim (4 staff/hari)", 124, "count", 4, "WA 'Konfirmasi Pengembalian HP'", "harian", "WA Hadir HP"),
    t("syam-1.1-4", "1.1", "Pengembangan keilmuan tim (min. 2 orang)", 1, "check", 1, "1 materi/bln + Foto bukti ≥2 org", "bulanan", "Upload Foto", "", "", true),
    // 2.1 Kepatuhan SOP Operasional Klinik (Target 138)
    t("syam-2.1-1", "2.1", "SOP pre terapi & pra terapi (before-after)", 15, "count", 1, "Dok. before after terapi", "mingguan", "Telegram"),
    t("syam-2.1-2", "2.1", "SOP pelaporan data harian (2x/hari)", 62, "count", 2, "Laporan shift Pagi & Malam", "harian", "GSM Care"),
    t("syam-2.1-3", "2.1", "Perawatan kendaraan opr GSM (P2H unit)", 61, "count", 2, "Cek P2H motor & mobil GSM", "harian", "WA Koordinasi"),
    // 2.2 Layanan Kesehatan Pondok (Target 102)
    t("syam-2.2-1", "2.2", "Bekam pengurus & santri Ashqaf", 64, "count", 4, "List bekam di Telegram", "mingguan", "Telegram"),
    t("syam-2.2-2", "2.2", "Cek kesehatan bulanan santri & pengurus", 3, "count", 1, "List cek kesehatan Telegram", "bulanan", "Telegram"),
    t("syam-2.2-3", "2.2", "Melayani & menangani santri/pengurus sakit", 20, "count", 2, "Laporan di grup WA / GSM Care", "harian", "GSM Care"),
    t("syam-2.2-4", "2.2", "Rekap laporan data sakit, bekam, & kesehatan", 15, "count", 1, "Rekap berkala di GSM Care", "mingguan", "GSM Care"),
    // 3.1 Brand Awareness, Home Care External & Baksos (Target 33)
    t("syam-3.1-1", "3.1", "Home care external", 30, "count", 2, "Sesi terapi external (Finance GSM)", "harian", "Finance GSM"),
    t("syam-3.1-2", "3.1", "Bakti sosial (Baksos)", 3, "count", 1, "Rahmatan lil alamin (+Foto)", "bulanan", "Upload Foto", "", "", true),
    // 3.2 Pertumbuhan Omzet Produk Herbal (Target 32)
    t("syam-3.2-1", "3.2", "Memberikan resep herbal ke pasien", 30, "count", 2, "Jumlah pasien diresepkan herbal", "harian", "Finance GSM"),
    t("syam-3.2-2", "3.2", "Mitra produk & reseller baru", 2, "count", 1, "Tambah mitra/titip produk", "bulanan", "Finance GSM")
  ],

  // 2. MITA LARASWATI S.Km — exact tasks matching 215 / 496 / 17 / 124 / 180
  mita: [
    // 1. Kontrol Jobdesc Tim (Target 215)
    t("mita-1-1", "1", "Memastikan Jobdesc setiap staff (3/hari)", 90, "count", 3, "3 staff/hari di WA Jobdesc", "harian", "WA Jobdesc"),
    t("mita-1-2", "1", "Mengontrol pengisian Habbits staff (3/hari)", 90, "count", 3, "3 staff/hari", "harian", "Habbits"),
    t("mita-1-3", "1", "Mengontrol pengisian katib staff (1/hari)", 30, "count", 1, "1x/hari", "harian", "Mandiri"),
    t("mita-1-4", "1", "Laporan hafalan & kebersihan staff (weekly)", 4, "check", 1, "Rekap pekanan", "mingguan", "WA Koordinasi"),
    t("mita-1-5", "1", "Laporan Kesehatan Staff (monthly)", 1, "check", 1, "Rekap bulanan", "bulanan", "GSM Care"),
    // 2. Kontrol Piket Mihrab & Ruang GSM (Target 496 = 16/hari x 31) — 2 grouped Trello cards
    t("mita-2-1", "2", "Kontrol: Menyiapkan makan 3x", 93, "count", 3, "3x/hari", "harian", "WA Koordinasi", "mita-grp-makan", "Kontrol Piket Makan & Ramuan (6 Cek/Hari)"),
    t("mita-2-2", "2", "Kontrol: Menyiapkan ramuan 2x", 62, "count", 2, "2x/hari", "harian", "WA Koordinasi", "mita-grp-makan", "Kontrol Piket Makan & Ramuan (6 Cek/Hari)"),
    t("mita-2-3", "2", "Kontrol: Mengemas makanan setelah dimakan", 31, "check", 1, "Harian", "harian", "WA Koordinasi", "mita-grp-makan", "Kontrol Piket Makan & Ramuan (6 Cek/Hari)"),
    t("mita-2-4", "2", "Kontrol: Membersihkan tempat setelah makan", 31, "check", 1, "Harian", "harian", "WA Koordinasi", "mita-grp-makan", "Kontrol Piket Makan & Ramuan (6 Cek/Hari)"),
    t("mita-2-5", "2", "Kontrol: Memastikan yang sakit makan", 31, "check", 1, "Harian", "harian", "WA Koordinasi", "mita-grp-makan", "Kontrol Piket Makan & Ramuan (6 Cek/Hari)"),
    t("mita-2-6", "2", "Kontrol: Mencuci piring yang sakit", 31, "check", 1, "Harian", "harian", "WA Koordinasi", "mita-grp-makan", "Kontrol Piket Makan & Ramuan (6 Cek/Hari)"),
    t("mita-2-7", "2", "Kontrol: Membersihkan mihrab 2x", 62, "count", 2, "2x/hari", "harian", "WA Koordinasi", "mita-grp-ruang", "Kontrol Kebersihan Mihrab & GSM (6 Cek/Hari)"),
    t("mita-2-8", "2", "Kontrol: Menyapu lantai", 31, "check", 1, "Harian", "harian", "WA Koordinasi", "mita-grp-ruang", "Kontrol Kebersihan Mihrab & GSM (6 Cek/Hari)"),
    t("mita-2-9", "2", "Kontrol: Mengepel lantai", 31, "check", 1, "Harian", "harian", "WA Koordinasi", "mita-grp-ruang", "Kontrol Kebersihan Mihrab & GSM (6 Cek/Hari)"),
    t("mita-2-10", "2", "Kontrol: Membuang sampah", 31, "check", 1, "Harian", "harian", "WA Koordinasi", "mita-grp-ruang", "Kontrol Kebersihan Mihrab & GSM (6 Cek/Hari)"),
    t("mita-2-11", "2", "Kontrol: Merapikan ranjang", 31, "check", 1, "Harian", "harian", "WA Koordinasi", "mita-grp-ruang", "Kontrol Kebersihan Mihrab & GSM (6 Cek/Hari)"),
    t("mita-2-12", "2", "Kontrol: Mengemas barang yg sakit", 31, "check", 1, "Harian", "harian", "WA Koordinasi", "mita-grp-ruang", "Kontrol Kebersihan Mihrab & GSM (6 Cek/Hari)"),
    // 3. Laporan Audit & Raker (Target 17) — grouped Bulanan Trello card
    t("mita-3-1", "3", "Membuat PPT Raker", 2, "count", 1, "Bulanan", "bulanan", "GSM Care", "mita-grp-raker", "Laporan Audit & Raker Bulanan (8 Berkas)"),
    t("mita-3-2", "3", "Rekap Habbit anggota", 3, "count", 1, "Bulanan", "bulanan", "GSM Care", "mita-grp-raker", "Laporan Audit & Raker Bulanan (8 Berkas)"),
    t("mita-3-3", "3", "Rekap Zona Amal Sholeh", 2, "count", 1, "Bulanan", "bulanan", "GSM Care", "mita-grp-raker", "Laporan Audit & Raker Bulanan (8 Berkas)"),
    t("mita-3-4", "3", "Rekap Data Hafalan", 2, "count", 1, "Bulanan", "bulanan", "GSM Care", "mita-grp-raker", "Laporan Audit & Raker Bulanan (8 Berkas)"),
    t("mita-3-5", "3", "Rekap Data Kesehatan", 2, "count", 1, "Bulanan", "bulanan", "GSM Care", "mita-grp-raker", "Laporan Audit & Raker Bulanan (8 Berkas)"),
    t("mita-3-6", "3", "Rekap Katib Anggota", 2, "count", 1, "Bulanan", "bulanan", "GSM Care", "mita-grp-raker", "Laporan Audit & Raker Bulanan (8 Berkas)"),
    t("mita-3-7", "3", "Rekap Adab & Kemandirian", 2, "count", 1, "Bulanan", "bulanan", "GSM Care", "mita-grp-raker", "Laporan Audit & Raker Bulanan (8 Berkas)"),
    t("mita-3-8", "3", "Rekap KPI Tim", 2, "count", 1, "Bulanan", "bulanan", "GSM Care", "mita-grp-raker", "Laporan Audit & Raker Bulanan (8 Berkas)"),
    // 4. Kontrol Data Sakit (Target 124 = 4/hari x 31)
    t("mita-4-1", "4", "Kontrol data nama pasien", 31, "check", 1, "Harian", "harian", "GSM Care", "mita-grp-sakit", "Kontrol Data Sakit Harian (4 Komponen)"),
    t("mita-4-2", "4", "Kontrol data keluhan", 31, "check", 1, "Harian", "harian", "GSM Care", "mita-grp-sakit", "Kontrol Data Sakit Harian (4 Komponen)"),
    t("mita-4-3", "4", "Kontrol data penanganan", 31, "check", 1, "Harian", "harian", "GSM Care", "mita-grp-sakit", "Kontrol Data Sakit Harian (4 Komponen)"),
    t("mita-4-4", "4", "Kontrol data keterangan", 31, "check", 1, "Harian", "harian", "GSM Care", "mita-grp-sakit", "Kontrol Data Sakit Harian (4 Komponen)"),
    // 5. Kontrol Terapi Home Care & Penjualan Produk (Target 180 = 6/hari x 30)
    t("mita-5-1", "5", "Kontrol Laporan Penjualan Produk", 30, "check", 1, "Harian", "harian", "Finance GSM", "mita-grp-ruko", "Kontrol Laporan Ruko & Homecare (6 Pos)"),
    t("mita-5-2", "5", "Kontrol Laporan Terapi/Bekam Homecare", 30, "check", 1, "Harian", "harian", "Finance GSM", "mita-grp-ruko", "Kontrol Laporan Ruko & Homecare (6 Pos)"),
    t("mita-5-3", "5", "Kontrol Laporan GCU", 30, "check", 1, "Harian", "harian", "Finance GSM", "mita-grp-ruko", "Kontrol Laporan Ruko & Homecare (6 Pos)"),
    t("mita-5-4", "5", "Kontrol Ruko GSM", 30, "check", 1, "Harian", "harian", "Finance GSM", "mita-grp-ruko", "Kontrol Laporan Ruko & Homecare (6 Pos)"),
    t("mita-5-5", "5", "Kontrol Laporan Infaq Umum", 30, "check", 1, "Harian", "harian", "Finance GSM", "mita-grp-ruko", "Kontrol Laporan Ruko & Homecare (6 Pos)"),
    t("mita-5-6", "5", "Kontrol Laporan Keuangan & Audit", 30, "check", 1, "Harian", "harian", "Finance GSM", "mita-grp-ruko", "Kontrol Laporan Ruko & Homecare (6 Pos)")
  ],

  // 3. ARIFAH RAIQAH ARDIAS (1240 / 168 / 20 / 17 / 112)
  arifah: [
    ...createStaffHabbitsTasks("arifah"),
    ...createStaffPiketTasks("arifah"),
    t("arifah-3-1", "3", "Menyiapkan alat terapi & bekam", 7, "count", 2, "Per sesi", "mingguan", "Telegram", "arifah-grp-bekam", "Terapi & Bekam (3 Tahap SOP)"),
    t("arifah-3-2", "3", "Diagnosa & tindakan terapi/bekam", 7, "count", 2, "Per sesi", "mingguan", "Telegram", "arifah-grp-bekam", "Terapi & Bekam (3 Tahap SOP)"),
    t("arifah-3-3", "3", "Sterilisasi alat terapi", 6, "count", 2, "Per sesi", "mingguan", "Telegram", "arifah-grp-bekam", "Terapi & Bekam (3 Tahap SOP)"),
    t("arifah-4-1", "4", "Mengantar santri berobat", 10, "count", 2, "Per kegiatan", "mingguan", "WA Koordinasi", "arifah-grp-obat", "Antar Santri Berobat & Beli Obat"),
    t("arifah-4-2", "4", "Membeli obat & stok herbal", 7, "count", 2, "Per kegiatan", "bulanan", "WA Koordinasi", "arifah-grp-obat-bln", "Belanja Stok Obat & Herbal Bulanan"),
    t("arifah-5-1", "5", "Persiapan alat & cek TTV lansia", 38, "count", 3, "Per sesi fisio", "mingguan", "WA Koordinasi", "arifah-grp-fisio", "Fisioterapi Husnul Khatimah (3 Tahap)"),
    t("arifah-5-2", "5", "Pelaksanaan fisioterapi Husnul Khatimah", 37, "count", 3, "Per sesi fisio", "mingguan", "WA Koordinasi", "arifah-grp-fisio", "Fisioterapi Husnul Khatimah (3 Tahap)"),
    t("arifah-5-3", "5", "Dokumentasi foto & laporan sesi fisio", 37, "count", 3, "Per sesi fisio", "mingguan", "Upload Foto", "arifah-grp-fisio", "Fisioterapi Husnul Khatimah (3 Tahap)")
  ],

  // 4. SAZKIA NUR AZIZAH (1240 / 168 / 10 / 20 / 61)
  sazkia: [
    ...createStaffHabbitsTasks("sazkia"),
    ...createStaffPiketTasks("sazkia"),
    t("sazkia-3-1", "3", "Mengantar santri berobat", 5, "count", 2, "Per kegiatan", "mingguan", "WA Koordinasi", "sazkia-grp-obat", "Antar Santri Berobat"),
    t("sazkia-3-2", "3", "Belanja obat & herbal GSM", 5, "count", 2, "Per kegiatan", "bulanan", "WA Koordinasi", "sazkia-grp-obat-bln", "Belanja Obat & Herbal Bulanan"),
    t("sazkia-4-1", "4", "Menyiapkan alat terapi & bekam", 7, "count", 2, "Per sesi", "mingguan", "Telegram", "sazkia-grp-bekam", "Terapi & Bekam (3 Tahap SOP)"),
    t("sazkia-4-2", "4", "Diagnosa & tindakan terapi/bekam", 7, "count", 2, "Per sesi", "mingguan", "Telegram", "sazkia-grp-bekam", "Terapi & Bekam (3 Tahap SOP)"),
    t("sazkia-4-3", "4", "Sterilisasi alat terapi", 6, "count", 2, "Per sesi", "mingguan", "Telegram", "sazkia-grp-bekam", "Terapi & Bekam (3 Tahap SOP)"),
    t("sazkia-5-1", "5", "Persiapan alat & cek TTV lansia", 21, "count", 3, "Per sesi fisio", "mingguan", "WA Koordinasi", "sazkia-grp-fisio", "Fisioterapi Husnul Khatimah (3 Tahap)"),
    t("sazkia-5-2", "5", "Pelaksanaan fisioterapi Husnul Khatimah", 20, "count", 3, "Per sesi fisio", "mingguan", "WA Koordinasi", "sazkia-grp-fisio", "Fisioterapi Husnul Khatimah (3 Tahap)"),
    t("sazkia-5-3", "5", "Dokumentasi foto & laporan sesi fisio", 20, "count", 3, "Per sesi fisio", "mingguan", "Upload Foto", "sazkia-grp-fisio", "Fisioterapi Husnul Khatimah (3 Tahap)")
  ],

  // 5. MALIKA MAULIA ZAHIRA (1240 / 168 / 12 / 17 / 112)
  malika: [
    ...createStaffHabbitsTasks("malika"),
    ...createStaffPiketTasks("malika"),
    t("malika-3-1", "3", "Membawa santri berobat", 7, "count", 2, "Per kegiatan", "mingguan", "WA Koordinasi", "malika-grp-obat", "Bawa Santri Berobat"),
    t("malika-3-2", "3", "Membeli obat & perlengkapan GSM", 5, "count", 2, "Per kegiatan", "bulanan", "WA Koordinasi", "malika-grp-obat-bln", "Belanja Obat & Rekap Bulanan"),
    t("malika-4-1", "4", "Menyiapkan alat terapi & bekam", 6, "count", 2, "Per sesi", "mingguan", "Telegram", "malika-grp-bekam", "Terapi & Bekam (3 Tahap SOP)"),
    t("malika-4-2", "4", "Diagnosa & tindakan terapi/bekam", 6, "count", 2, "Per sesi", "mingguan", "Telegram", "malika-grp-bekam", "Terapi & Bekam (3 Tahap SOP)"),
    t("malika-4-3", "4", "Sterilisasi alat terapi", 5, "count", 2, "Per sesi", "mingguan", "Telegram", "malika-grp-bekam", "Terapi & Bekam (3 Tahap SOP)"),
    t("malika-5-1", "5", "Persiapan alat & cek TTV lansia", 38, "count", 3, "Per sesi fisio", "mingguan", "WA Koordinasi", "malika-grp-fisio", "Fisioterapi Husnul Khatimah (3 Tahap)"),
    t("malika-5-2", "5", "Pelaksanaan fisioterapi Husnul Khatimah", 37, "count", 3, "Per sesi fisio", "mingguan", "WA Koordinasi", "malika-grp-fisio", "Fisioterapi Husnul Khatimah (3 Tahap)"),
    t("malika-5-3", "5", "Dokumentasi foto & laporan sesi fisio", 37, "count", 3, "Per sesi fisio", "mingguan", "Upload Foto", "malika-grp-fisio", "Fisioterapi Husnul Khatimah (3 Tahap)")
  ],

  // 6. MUHAMMAD ADAM RUSEL — exact 7 tasks matching 56 / 13 / 10
  adam: [
    // 1.1 Sustainable Task (Target 56)
    t("adam-1.1-1", "1.1", "Ikut mobile operasional GSM", 20, "check", 1, "Mobile bersama Koordinator", "harian", "WA Koordinasi"),
    t("adam-1.1-2", "1.1", "Ikut program & habbits pondok", 26, "check", 1, "Ashqaf Habbits Tracker", "harian", "Habbits"),
    t("adam-1.1-3", "1.1", "Laporan santri/pengurus yg sakit", 10, "count", 2, "Update laporan data sakit", "harian", "GSM Care"),
    // 1.2 Pelayanan Kesehatan (Target 13)
    t("adam-1.2-1", "1.2", "Antar berobat / penanganan yg sakit", 10, "count", 2, "Antar santri/pengurus berobat", "mingguan", "WA Koordinasi"),
    t("adam-1.2-2", "1.2", "Cek kesehatan bulanan", 3, "count", 1, "Cek kesehatan rutin bulanan", "bulanan", "Telegram"),
    // 2.1 Marketing Support (Target 10)
    t("adam-2.1-1", "2.1", "Produksi Produk Herbal", 6, "count", 1, "Produksi Jahe Santri / Madu", "mingguan", "WA Koordinasi"),
    t("adam-2.1-2", "2.1", "Antar pesanan produk", 4, "count", 1, "Pengantaran pesanan herbal", "mingguan", "Finance GSM")
  ]
};

export const DEFAULT_KPI_MEMBER_EMAILS = {
  syam: "blacklistvii@gmail.com",
  mita: "",
  arifah: "",
  sazkia: "",
  malika: "",
  adam: ""
};

/**
 * Group a member's tasks into Trello Cards under the 3 columns (`harian`, `mingguan`, `bulanan`).
 */
export function buildTrelloCardsForMember(memberId, kpiItems = []) {
  const tasks = KPI_TASKS_BY_MEMBER[memberId] || [];
  const kpiMetaByNo = {};
  for (const it of kpiItems) kpiMetaByNo[it.no] = it;

  const columns = { harian: [], mingguan: [], bulanan: [] };
  const groupCardMap = new Map();

  for (const task of tasks) {
    const colKey = columns[task.cadence] ? task.cadence : "harian";
    const meta = kpiMetaByNo[task.kpiNo] || { no: task.kpiNo, kpi: "KPI", bobot: 0, bidang: "" };

    if (task.cardGroup) {
      const key = `${colKey}__${task.cardGroup}`;
      if (!groupCardMap.has(key)) {
        const card = {
          cardId: task.cardGroup,
          title: task.cardTitle || task.title,
          kpiNo: task.kpiNo,
          kpiLabel: meta.kpi,
          bobot: meta.bobot,
          bidang: meta.bidang,
          cadence: colKey,
          sourceTag: task.sourceTag,
          requiresPhoto: Boolean(task.requiresPhoto),
          isGroup: true,
          tasks: []
        };
        groupCardMap.set(key, card);
        columns[colKey].push(card);
      }
      groupCardMap.get(key).tasks.push(task);
    } else {
      columns[colKey].push({
        cardId: task.id,
        title: task.title,
        kpiNo: task.kpiNo,
        kpiLabel: meta.kpi,
        bobot: meta.bobot,
        bidang: meta.bidang,
        cadence: colKey,
        sourceTag: task.sourceTag,
        requiresPhoto: Boolean(task.requiresPhoto),
        isGroup: false,
        tasks: [task]
      });
    }
  }

  return columns;
}

/**
 * Compute live KPI realization totals per KPI group (`kpiNo`) directly from a member's
 * monthly `/kpiLogs/{monthId}_{memberId}` document!
 */
export function computeKpiFromDailyLogs(memberId, kpiLogDoc, customTargets = {}) {
  const tasks = KPI_TASKS_BY_MEMBER[memberId] || [];
  const entries = (kpiLogDoc && typeof kpiLogDoc.entries === "object" && kpiLogDoc.entries) ? kpiLogDoc.entries : {};

  const byTaskId = {};
  const byKpiNo = {};
  const activeDatesSet = new Set();

  for (const task of tasks) {
    byTaskId[task.id] = 0;
    const tgt = customTargets[task.id] != null ? Number(customTargets[task.id]) : task.monthlyTarget;
    if (!byKpiNo[task.kpiNo]) {
      byKpiNo[task.kpiNo] = { realisasi: 0, target: 0 };
    }
    byKpiNo[task.kpiNo].target += Math.max(0, Number(tgt) || 0);
  }

  let totalLoggedValues = 0;
  for (const [isoDate, dayMap] of Object.entries(entries)) {
    if (!dayMap || typeof dayMap !== "object") continue;
    let dayHasAny = false;
    for (const task of tasks) {
      const v = Math.max(0, Number(dayMap[task.id]) || 0);
      if (v > 0) {
        dayHasAny = true;
        byTaskId[task.id] = (byTaskId[task.id] || 0) + v;
        byKpiNo[task.kpiNo].realisasi += v;
        totalLoggedValues += v;
      }
    }
    if (dayHasAny) activeDatesSet.add(isoDate);
  }

  return {
    byKpiNo,
    byTaskId,
    activeDaysCount: activeDatesSet.size,
    totalLoggedValues,
    hasLogs: totalLoggedValues > 0
  };
}
