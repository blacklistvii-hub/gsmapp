// =========================================================================
// GSM Care — Monthly Raker Dashboard, KPI Tim & Zona Amal Sholeh Engine
// =========================================================================

export function createDefaultKpiTeam() {
  return [
    {
      id: "syam",
      name: "Syam Dwiky Amaldy",
      bidang: "Koordinator GSM",
      hariKerja: 31,
      dendaHabbit: 0,
      persenHabbit: "10%",
      mustator: 150000,
      hafalan: "Al-Ghosiyyah 1-26",
      amalSholeh: "1. Monitoring jobdesc anggota\n2. Monitoring data sakit\n3. Antar berobat yang sakit\n4. Home care\n5. Produksi Jahe Santri\n6. Bekam santri & pengurus\n7. Cek kesehatan bulanan",
      items: [
        { no: "1.1", bidang: "HR", kpi: "Pengelolaan SDM & Tim", waktu: "Harian", bobot: 20, target: 187, realisasi: 0 },
        { no: "2.1", bidang: "Operasional", kpi: "Kepatuhan SOP Operasional Klinik & Pelaporan Harian", waktu: "Harian", bobot: 25, target: 138, realisasi: 0 },
        { no: "2.2", bidang: "Operasional", kpi: "Layanan Kesehatan Pondok & Rekap Data Sakit", waktu: "Bulanan", bobot: 25, target: 102, realisasi: 0 },
        { no: "3.1", bidang: "Marketing", kpi: "Brand Awareness, Home Care External & Baksos", waktu: "Bulanan", bobot: 20, target: 33, realisasi: 0 },
        { no: "3.2", bidang: "Marketing", kpi: "Pertumbuhan Omzet Produk Herbal", waktu: "Bulanan", bobot: 10, target: 32, realisasi: 0 }
      ]
    },
    {
      id: "mita",
      name: "Mita Laraswati S.Km",
      bidang: "Koordinator Griya Sehat Maryam",
      hariKerja: 30,
      dendaHabbit: 0,
      persenHabbit: "10%",
      mustator: 160000,
      hafalan: "Al-Ghosiyyah 1-26",
      amalSholeh: "1. Bekam\n2. Terapi santri sakit\n3. P3AI\n4. Antar santri berobat\n5. Kerjakan audit\n6. Terapi homecare\n7. Terapi Husnul Khatimah\n8. Update jadwal fisioterapi & jobdesc harian",
      items: [
        { no: "1", bidang: "Koordinator", kpi: "Kontrol Jobdesc Tim", waktu: "Harian", bobot: 40, target: 215, realisasi: 0 },
        { no: "2", bidang: "Koordinator", kpi: "Kontrol Piket Mihrab & Ruang GSM", waktu: "Harian", bobot: 15, target: 496, realisasi: 0 },
        { no: "3", bidang: "Koordinator", kpi: "Laporan Audit & Raker", waktu: "Bulanan", bobot: 15, target: 17, realisasi: 0 },
        { no: "4", bidang: "Koordinator", kpi: "Kontrol Data Sakit", waktu: "Harian", bobot: 15, target: 124, realisasi: 0 },
        { no: "5", bidang: "Koordinator", kpi: "Kontrol Terapi Home Care & Penjualan Produk", waktu: "Harian", bobot: 15, target: 180, realisasi: 0 }
      ]
    },
    {
      id: "arifah",
      name: "Arifah Raiqah Ardias",
      bidang: "Staff Operasional GSM",
      hariKerja: 30,
      dendaHabbit: 0,
      persenHabbit: "5%",
      mustator: 10000,
      hafalan: "Al-Ghosiyah 1-26, Maryam 1-98",
      amalSholeh: "1. Bekam\n2. Antar santri berobat\n3. Piket GSM & update data sakit\n4. Fisioterapi & cek kesehatan Husnul Khatimah\n5. Beli obat & piket makan yang sakit",
      items: [
        { no: "1", bidang: "Sustainable", kpi: "Habbit Individual", waktu: "Harian", bobot: 25, target: 1240, realisasi: 0 },
        { no: "2", bidang: "Sustainable", kpi: "Piket Mihrab & Ruang GSM", waktu: "Pekanan", bobot: 25, target: 168, realisasi: 0 },
        { no: "3", bidang: "Sustainable", kpi: "Terapi dan Bekam", waktu: "Pekanan", bobot: 20, target: 20, realisasi: 0 },
        { no: "4", bidang: "Sustainable", kpi: "Antar Santri Berobat & Beli Obat", waktu: "Pekanan", bobot: 15, target: 17, realisasi: 0 },
        { no: "5", bidang: "Sustainable", kpi: "Fisioterapi Husnul Khatimah", waktu: "Pekanan", bobot: 15, target: 112, realisasi: 0 }
      ]
    },
    {
      id: "sazkia",
      name: "Sazkia Nur Azizah",
      bidang: "Staff Operating GSM",
      hariKerja: 30,
      dendaHabbit: 0,
      persenHabbit: "5%",
      mustator: 30000,
      hafalan: "Al-Ghosiyah 1-26, Maryam 1-58",
      amalSholeh: "1. Bekam\n2. Piket GSM & update data sakit\n3. Antar santri berobat\n4. Beli obat\n5. Fisioterapi & cek kesehatan Husnul Khatimah\n6. Piket makan GSM",
      items: [
        { no: "1", bidang: "Sustainable", kpi: "Habbit Individual", waktu: "Harian", bobot: 25, target: 1240, realisasi: 0 },
        { no: "2", bidang: "Sustainable", kpi: "Piket Mihrab & Ruang GSM", waktu: "Pekanan", bobot: 25, target: 168, realisasi: 0 },
        { no: "3", bidang: "Sustainable", kpi: "Belanja Obat, Herbal & Antar Berobat", waktu: "Pekanan", bobot: 20, target: 10, realisasi: 0 },
        { no: "4", bidang: "Sustainable", kpi: "Terapi dan Bekam", waktu: "Pekanan", bobot: 15, target: 20, realisasi: 0 },
        { no: "5", bidang: "Sustainable", kpi: "Fisioterapi Husnul Khatimah", waktu: "Pekanan", bobot: 15, target: 61, realisasi: 0 }
      ]
    },
    {
      id: "malika",
      name: "Malika Maulia Zahira",
      bidang: "Staff Marketing GSM",
      hariKerja: 30,
      dendaHabbit: 0,
      persenHabbit: "10%",
      mustator: 10000,
      hafalan: "Al-Ghosiyah 1-26, Maryam 1-53",
      amalSholeh: "1. Piket GSM & update data sakit\n2. Bekam\n3. Cek kesehatan santri\n4. Rekapan data sakit bulanan\n5. Antar santri berobat\n6. Piket makan yg sakit",
      items: [
        { no: "1", bidang: "Sustainable", kpi: "Habbit Individual", waktu: "Harian", bobot: 25, target: 1240, realisasi: 0 },
        { no: "2", bidang: "Sustainable", kpi: "Piket Mihrab & Ruang GSM", waktu: "Pekanan", bobot: 25, target: 168, realisasi: 0 },
        { no: "3", bidang: "Sustainable", kpi: "Bawa Santri Berobat & Beli Obat", waktu: "Pekanan", bobot: 20, target: 12, realisasi: 0 },
        { no: "4", bidang: "Sustainable", kpi: "Terapi dan Bekam", waktu: "Pekanan", bobot: 15, target: 17, realisasi: 0 },
        { no: "5", bidang: "Sustainable", kpi: "Fisioterapi Husnul Khatimah", waktu: "Pekanan", bobot: 15, target: 112, realisasi: 0 }
      ]
    },
    {
      id: "adam",
      name: "Muhammad Adam Rusel",
      bidang: "Operation & Marketing",
      hariKerja: 31,
      dendaHabbit: 0,
      persenHabbit: "5%",
      mustator: 10000,
      hafalan: "Al-Ghosiyah 1-26",
      amalSholeh: "1. Ikut mobile bang Syam\n2. Belajar input data\n3. Cek kesehatan bulanan\n4. Laporan sakit\n5. Antar berobat yang sakit",
      items: [
        { no: "1.1", bidang: "Operation", kpi: "Sustainable Task (Mobile, Habbits, Laporan Sakit)", waktu: "Harian", bobot: 40, target: 56, realisasi: 0 },
        { no: "1.2", bidang: "Operation", kpi: "Pelayanan Kesehatan & Cek Bulanan", waktu: "Bulanan", bobot: 40, target: 13, realisasi: 0 },
        { no: "2.1", bidang: "Marketing", kpi: "Marketing Support & Produksi Herbal", waktu: "Bulanan", bobot: 20, target: 10, realisasi: 0 }
      ]
    }
  ];
}

export const VERIFIED_FISIO_BY_MONTH = {
  "2026-11": {
    total: 35,
    bekamTotal: 17,
    gurahTotal: 1,
    sourceNote: "Audit WA Koordinasi Jobdesc Griya Sehat (1–30 Nov 2026)",
    patients: [
      { name: "Mr. Arkan (Pak Anton)", sessions: 15, note: "Jadwal Sen–Jum (21 hari kerja) − 6 hari tidak terlaksana" },
      { name: "Oma Sukarti", sessions: 9, note: "2, 3, 5, 6, 10, 12, 13, 20, 27 Nov (foto + tensi)" },
      { name: "Uti Mr. Arkan (Uti B17)", sessions: 6, note: "2, 6, 10, 20, 25, 27 Nov (foto/video + tensi)" },
      { name: "Ummi Waliyya", sessions: 4, note: "3, 6, 9, 14 Nov (+1 sesi terapi & bekam 22 Nov)" },
      { name: "Bu Rini", sessions: 1, note: "2 Nov (foto + tensi 145/96 → 131/88)" }
    ]
  }
};

export function createDefaultJikaMetrics(autoStats, monthId = "") {
  const verified = VERIFIED_FISIO_BY_MONTH[monthId];
  return [
    { key: "fisioterapi", label: "Fisioterapi Homecare / Lansia", unit: "sesi", count: verified ? verified.total : (autoStats?.fohowaiCount || 0), unitPrice: 200000 },
    { key: "bekam", label: "Bekam Santri & Pengurus", unit: "org", count: verified ? verified.bekamTotal : (autoStats?.bekamCount || 0), unitPrice: 70000 },
    { key: "perban", label: "Ganti Perban & Perawatan Luka", unit: "org", count: autoStats?.lukaCount || 0, unitPrice: 200000 },
    { key: "maknur", label: "Terapi Mak Nur / Khusus", unit: "org", count: autoStats?.makNurCount || 0, unitPrice: 187500 },
    { key: "mihrab", label: "Observasi & Rawat Mihrab Internal", unit: "pasien", count: autoStats?.totalPatients || 0, unitPrice: 50000 },
    { key: "obat", label: "Belanja Obat & Herbal Internal", unit: "paket", count: 1, unitPrice: 150000 }
  ];
}

export function calcKpiScore(member) {
  let total = 0;
  const rows = (member.items || []).map(it => {
    const tgt = Math.max(1, Number(it.target) || 1);
    const real = Math.max(0, Number(it.realisasi) || 0);
    const pct = Math.min(1.5, real / tgt); // cap extreme outliers reasonably while allowing >100%
    const pctDisplay = Math.round((real / tgt) * 1000) / 10;
    const score = Math.round(((real / tgt) * (Number(it.bobot) || 0)) * 10) / 10;
    total += score;
    return { ...it, pctDisplay, score, cappedPct: Math.min(100, Math.round(pct * 100)) };
  });
  return { rows, totalScore: Math.round(total * 10) / 10 };
}

export function formatRp(num) {
  return "Rp " + Math.round(Number(num) || 0).toLocaleString("id-ID");
}

export function isFullYearMonthId(ym) {
  return /^\d{4}-ALL$/.test(String(ym || ""));
}

export function formatMonthId(ym) {
  if (isFullYearMonthId(ym)) return `Setahun Penuh ${String(ym).slice(0, 4)} (Jan–Des)`;
  if (!ym || ym.length !== 7) return ym || "-";
  const months = [
    "Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember"
  ];
  const [y, m] = ym.split("-").map(Number);
  return `${months[m - 1] || m} ${y}`;
}

export function formatShortMonth(ym) {
  if (!ym || ym.length !== 7) return ym || "-";
  const shortM = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agt", "Sep", "Okt", "Nov", "Des"];
  const [y, m] = ym.split("-").map(Number);
  return `${shortM[m - 1] || m} ${String(y).slice(2)}`;
}

export function shiftMonthId(ym, delta) {
  if (!ym || ym.length !== 7) return ym;
  const [y, m] = ym.split("-").map(Number);
  const dt = new Date(y, m - 1 + delta, 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`;
}

// Verified historical Raker archive baselines (Agustus–Oktober 2026 from RAKER GS OKTOBER 2026.pdf)
// Used automatically as fallback when a prior month predates Cloud Firestore launch (Nov 2026).
export const HISTORICAL_RAKER_BASELINES = {
  "2026-08": {
    totalPatients: 22,
    unitTotals: {
      "Maryam College": 13,
      "Ashqaf Millenial": 3,
      "Baby, Auladul & SD": 5,
      "Khusnul Khotimah": 1,
      "Wakil Pengasuh": null,
      "Wakil Wakil Pengasuh": null,
      "Ketua Divisi": null,
      "Pengurus": null
    },
    unitTopComplaints: {
      "Ashqaf Millenial": ["Maag (2 org)"],
      "Maryam College": ["Pusing (7 org)"]
    },
    topLongest: { name: "Sakit Kuning (Kak Dita)", hariKe: 34, unit: "Ketua Divisi" },
    kpiScores: {},
    jikaTotal: null
  },
  "2026-09": {
    totalPatients: 29,
    unitTotals: {
      "Maryam College": 21,
      "Ashqaf Millenial": 2,
      "Baby, Auladul & SD": 3,
      "Khusnul Khotimah": 3,
      "Wakil Pengasuh": null,
      "Wakil Wakil Pengasuh": null,
      "Ketua Divisi": null,
      "Pengurus": null
    },
    unitTopComplaints: {
      "Ashqaf Millenial": ["Demam (1 org)", "Pusing (1 org)"],
      "Maryam College": ["Demam (12 org)"]
    },
    topLongest: { name: "Sakit Kuning (Kak Dita)", hariKe: 47, unit: "Ketua Divisi" },
    kpiScores: { sazkia: 76.5, malika: 79.6, arifah: 80.1 },
    jikaTotal: null
  },
  "2026-10": {
    totalPatients: 28,
    unitTotals: {
      "Maryam College": 16,
      "Ashqaf Millenial": 6,
      "Baby, Auladul & SD": 4,
      "Khusnul Khotimah": 2,
      "Wakil Pengasuh": null,
      "Wakil Wakil Pengasuh": null,
      "Ketua Divisi": null,
      "Pengurus": null
    },
    unitTopComplaints: {
      "Ashqaf Millenial": ["Demam (4 org)"],
      "Maryam College": ["Demam (14 org)"]
    },
    topLongest: { name: "Sakit Kuning (Kak Dita)", hariKe: 78, unit: "Ketua Divisi" },
    kpiScores: { syam: 76.1, sazkia: 68.1, malika: 73.2, arifah: 76.4, adam: 83.2 },
    jikaTotal: 15836000
  }
};

// Gender & Role (Pengurus vs Santri) inference — grounded in WA exports & explicit Firestore overrides
const KNOWN_MALE_NAMES = new Set([
  "harif", "arif", "rasyid", "rasid", "al fath", "alfath", "hasan", "husein", "husain", "husen",
  "ghoni", "azmi", "aidan", "hameed", "hamid", "al fatih", "alfatih", "al farizi", "alfarizi",
  "sophan", "syam", "nasril", "hendy", "hendi", "aji", "habib", "habib aji", "fakhrurrazi", "habib fakhrurrazi",
  "adam", "anton", "arkan", "zamhur", "arham", "bandi", "musyafa", "ayah bg syam", "ayah bang syam", "fariz",
  "komeni", "komeny", "imam komeny", "imam komeni", "rafi", "zaki", "iman", "wendy", "zukhrufi"
]);

const KNOWN_FEMALE_NAMES = new Set([
  "dita", "ajeng", "dede", "arifah", "celfia", "laila", "muza", "yulia", "salsabila", "hasanah",
  "mita", "elok", "elsya", "rani", "nazma", "hana", "raudah", "lathifah", "khanza", "putri",
  "putri kesantrian", "putri gemar", "ananda", "avanza", "syifaullinnas", "zum", "naura",
  "sazkia", "luthfia", "fia", "roya", "royya", "rini", "naila", "alifa", "rajwa", "siti", "siti rohayatun",
  "atirah", "adira", "nurhaliza", "melda", "nanda", "naifah", "sukarti", "risti", "riska",
  "parina", "juju", "neneng", "salwa", "ainna", "nisrina", "sareah", "resiya", "malika",
  "yuna", "cinta", "baiti", "tanti", "atul", "mariani", "caca", "eca", "liza", "viola", "waliyyah", "resti"
]);

function normPersonKey(name) {
  return String(name || "")
    .toLowerCase()
    .replace(/['’`]/g, "")
    .replace(/\(.*?\)/g, " ")
    .replace(/^(kak|kk|ka|ustadzah|ustadz|ust|bg|bang|mbak|mba|adek|dek|ade|miss|ms|bu|ibu|pak|pakde|bapak|ummi|umi|oma|uti|habib|mas)\s+/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function inferPatientGender(p) {
  if (p?.gender === "L" || p?.gender === "P") return p.gender;
  const lowName = String(p?.name || "").trim().toLowerCase();
  if (/^(bang|bg|pak|pakde|bapak|ayah|habib|ustadz\b|ust\b|mr\.?|mas\b|abi\b|kakek)\b/i.test(lowName)) return "L";
  if (/^(ustadzah|ustdz|bu\b|ibu\b|ummi|umi\b|oma\b|uti\b|mbak|mba\b|miss\b|ms\b|bunda|nyai|ny\.|jiddah)/i.test(lowName)) return "P";
  const key = normPersonKey(lowName);
  const firstWord = key.split(" ")[0];
  if (KNOWN_MALE_NAMES.has(key) || KNOWN_MALE_NAMES.has(firstWord)) return "L";
  if (KNOWN_FEMALE_NAMES.has(key) || KNOWN_FEMALE_NAMES.has(firstWord)) return "P";
  if (/^(kak|kk|ka)\b/i.test(lowName)) return "P";
  const ctx = `${p?.group || ""} ${p?.divisi || ""}`.toLowerCase();
  if (/maryam|santriwati|khusnul|husnul/i.test(ctx)) return "P";
  if (/ashqaf/i.test(ctx)) return "L";
  return "P";
}

export const CABANG_UNIT_OPTIONS = [
  "Ashqaf Cheng Ho",
  "Ashqaf Millenial",
  "Maryam College",
  "Maryam Kids",
  "Baby Tahfidz",
  "Khusnul Khotimah",
  "Auladul Jannah",
  "Madrasah Baitullah Generation",
  "Pengurus / Pusat",
  "Keluarga / Umum"
];

export const STATUS_PERAN_OPTIONS = [
  "Santri Belajar",
  "Santri Khidmat",
  "Santri Profesional",
  "Pengurus",
  "Ketua Divisi",
  "Wakil Wakil Pengasuh",
  "Wakil Pengasuh",
  "Staff Kepengasuhan",
  "Auladul Jannah",
  "Madrasah Baitullah Generation"
];

export const PERAN_PONDOK_DIVISI_OPTIONS = [
  "Divisi Tahfidz",
  "Divisi Maintenance & Engineering",
  "Divisi Griya Sehat Maryam",
  "Divisi Advertiser",
  "Divisi Konten Kreator",
  "Divisi Dapur",
  "Divisi Kesantrian",
  "Divisi Kaderisasi",
  "Divisi BMA Offline",
  "Divisi CS Online",
  "Divisi Maryam Bakery",
  "Divisi Maryam Kids",
  "Divisi Baby Tahfidz",
  "Divisi Transportasi",
  "Divisi Humas"
];

export const ASHQAF_CHENG_HO_RM_IDS = new Set([
  "GSM-RM-089", // Anton Sulistio
  "GSM-RM-109", // Reno Asbullah
  "GSM-RM-110", // Nasrel Ar-Rijal Sa'ad
  "GSM-RM-112", // Andi Muhammad Ghalib
  "GSM-RM-114", // Zulkhairi Pratama (Tama)
  "GSM-RM-116", // M. Abidzar Al-Ghifari
  "GSM-RM-121", // M. Syawal Ikram
  "GSM-RM-125", // Muhammad Rezaldy
  "GSM-RM-126", // Gavin Aprilio Adestra
  "GSM-RM-127", // Nurul Hidayat (Dayat)
  "GSM-RM-128", // Alfino Fahriza
  "GSM-RM-129", // Muhammad Fikri Ali
  "GSM-RM-130", // Rangga Kurniawan
  "GSM-RM-131", // Ilham Maulana
  "GSM-RM-132", // Miqdad Ghaffari
  "GSM-RM-133", // Abdul Yunus Ya'Pendi
  "GSM-RM-134", // Abang Muhammad Bradja Kusuma Negara
  "GSM-RM-135", // Muh. Alif Zamzami
  "GSM-RM-137", // Andika Pratama
  "GSM-RM-138", // Muhammad Nabhan Zulfadhli
  "GSM-RM-139", // Rafa Royyan Ramadhan
  "GSM-RM-140", // Habibi Fara Pratama
  "GSM-RM-141", // Muhammad Fauzan Adhim
  "GSM-RM-142", // Muhammad Nabil Hunaifi
  "GSM-RM-143", // Muhammad Daffa
  "GSM-RM-144", // Barkah Fajar Sya'ban
  "GSM-RM-145", // Arsyad Assidiq
  "GSM-RM-146", // Supianto
  "GSM-RM-147", // Hendrawan
  "GSM-2601-02" // Muhammad Al Fatih
]);

export const ASHQAF_MILLENIAL_OVERRIDE_RM_IDS = new Set([
  "GSM-RM-113", // Nur Hisyam Ar-rofiq (terdata di Ashqaf Millenial)
  "GSM-RM-118"  // M. Surya Alamsyah (terdata di Ashqaf Millenial)
]);

export const PONDOK_ROLES = [
  "Santri Belajar",
  "Santri Khidmat",
  "Santri Profesional",
  "Pengurus",
  "Ketua Divisi",
  "Wakil Wakil Pengasuh",
  "Wakil Pengasuh",
  "Staff Kepengasuhan",
  "Auladul Jannah",
  "Madrasah Baitullah Generation",
  "Maryam College",
  "Maryam Kids",
  "Ashqaf Millenial",
  "Ashqaf Cheng Ho",
  "Khusnul Khotimah",
  "Baby Tahfidz",
  "Auladul Jannah & SD",
  "Keluarga / Umum"
];

export function isPengurusStatusPeran(val) {
  return /^(pengurus|ketua\s+divisi|wakil\s+wakil\s+pengasuh|wakil\s+pengasuh|staff\s+kepengasuhan|keluarga\s*\/\s*umum)$/i.test(String(val || "").trim());
}

export function inferStatusPeran(p) {
  const rawPr = String(p?.pondokRole || "").trim();
  if (STATUS_PERAN_OPTIONS.includes(rawPr)) return rawPr;
  const grp = String(p?.group || "").trim();
  if (STATUS_PERAN_OPTIONS.includes(grp)) return grp;
  const txt = `${rawPr} ${grp} ${p?.divisi || ""}`.toLowerCase();
  if (/wakil\s+wakil\s+pengasuh|wwp\b/i.test(txt)) return "Wakil Wakil Pengasuh";
  if (/wakil\s+pengasuh/i.test(txt)) return "Wakil Pengasuh";
  if (/staff\s+kepengasuhan|staf\s+kepengasuhan/i.test(txt)) return "Staff Kepengasuhan";
  if (/ketua\s+divisi/i.test(txt)) return "Ketua Divisi";
  if (/madrasah\s+baitullah|mbg\b/i.test(txt)) return "Madrasah Baitullah Generation";
  if (/auladul|aulaadul/i.test(txt)) return "Auladul Jannah";
  if (/santri\s+profesional/i.test(txt)) return "Santri Profesional";
  if (/santri\s+khidmat/i.test(txt)) return "Santri Khidmat";
  if (/santri\s+belajar/i.test(txt)) return "Santri Belajar";
  if (inferPatientRole(p) === "pengurus") return "Pengurus";
  return "Santri Belajar";
}

export function inferPeranDivisi(p) {
  const raw = String(p?.divisi || "").trim();
  if (PERAN_PONDOK_DIVISI_OPTIONS.includes(raw)) return raw;
  const low = raw.toLowerCase();
  const grpLow = String(p?.group || "").toLowerCase();
  const hay = low || grpLow;
  if (!hay) return "";
  if (/griya\s+sehat|\bgsm\b/i.test(hay)) return "Divisi Griya Sehat Maryam";
  if (/maintenance|engineering|\bme\b/i.test(hay)) return "Divisi Maintenance & Engineering";
  if (/advertiser|\bads\b/i.test(hay)) return "Divisi Advertiser";
  if (/konten\s+kreator|multimedia|content\s+creator/i.test(hay)) return "Divisi Konten Kreator";
  if (/dapur|konsumsi/i.test(hay)) return "Divisi Dapur";
  if (/kesantrian/i.test(hay)) return "Divisi Kesantrian";
  if (/kaderisasi/i.test(hay)) return "Divisi Kaderisasi";
  if (/bma\s+offline|\bbma\b/i.test(hay)) return "Divisi BMA Offline";
  if (/cs\s+online|\bcso\b/i.test(hay)) return "Divisi CS Online";
  if (/bakery/i.test(hay)) return "Divisi Maryam Bakery";
  if (/maryam\s+kids|\bmk\b/i.test(hay)) return "Divisi Maryam Kids";
  if (/baby\s+tahfidz|\bbbt\b/i.test(hay)) return "Divisi Baby Tahfidz";
  if (/tahfidz|tahfizh/i.test(hay)) return "Divisi Tahfidz";
  if (/transportasi|driver/i.test(hay)) return "Divisi Transportasi";
  if (/humas/i.test(hay)) return "Divisi Humas";
  return "";
}

export function inferAshqafUnit(p) {
  const pid = String(p?.id || "").trim();
  if (ASHQAF_MILLENIAL_OVERRIDE_RM_IDS.has(pid)) return "Ashqaf Millenial";
  if (ASHQAF_CHENG_HO_RM_IDS.has(pid)) return "Ashqaf Cheng Ho";
  const merged = Array.isArray(p?._mergedIds) ? p._mergedIds : [];
  if (merged.some(id => ASHQAF_MILLENIAL_OVERRIDE_RM_IDS.has(id))) return "Ashqaf Millenial";
  if (merged.some(id => ASHQAF_CHENG_HO_RM_IDS.has(id))) return "Ashqaf Cheng Ho";
  const txt = `${p?.pondokRole || ""} ${p?.group || ""} ${p?.divisi || ""}`.toLowerCase();
  if (/cheng\s*ho|ashqaf\s+junior|lembar\s*2/i.test(txt)) return "Ashqaf Cheng Ho";
  if (/ashqaf/i.test(txt)) return "Ashqaf Millenial";
  return "";
}

export function inferCabangUnit(p) {
  const explicit = String(p?.cabangUnit || "").trim();
  if (explicit) return explicit;
  const ashqaf = inferAshqafUnit(p);
  if (ashqaf) return ashqaf;
  const txt = `${p?.pondokRole || ""} ${p?.group || ""} ${p?.divisi || ""} ${p?.name || ""}`.toLowerCase();
  if (/khusnul|husnul\s*kh[ao]timah|uti\s+|oma\s+|jiddah|lansia|\bbu\s+rini\b/i.test(txt)) return "Khusnul Khotimah";
  if (/baby\s*tahfidz|\bbbt\b/i.test(txt)) return "Baby Tahfidz";
  if (/madrasah\s+baitullah|\bmbg\b/i.test(txt)) return "Madrasah Baitullah Generation";
  if (/auladul|aulaadul|\bsd\b/i.test(txt)) return "Auladul Jannah";
  if (/maryam\s+kids|\bmk\s*akt/i.test(txt)) return "Maryam Kids";
  if (/maryam\s+college|maryam/i.test(txt)) return "Maryam College";
  if (/keluarga\s+pengurus|keluarga\s*\/\s*umum/i.test(txt)) return "Keluarga / Umum";
  if (inferPatientRole(p) === "pengurus") return "Pengurus / Pusat";
  return inferPatientGender(p) === "L" ? "Ashqaf Millenial" : "Maryam College";
}

export function inferPondokRole(p) {
  const explicitCabang = String(p?.cabangUnit || "").trim();
  if (explicitCabang && explicitCabang !== "Pengurus / Pusat") return explicitCabang;
  const pid = String(p?.id || "").trim();
  const rawPr = String(p?.pondokRole || "").trim();
  if (rawPr && PONDOK_ROLES.includes(rawPr) && rawPr !== "Ashqaf Millenial" && rawPr !== "Ashqaf Cheng Ho") {
    return rawPr;
  }
  const ashqafBranch = inferAshqafUnit(p);
  if (ashqafBranch) return ashqafBranch;
  const grp = String(p?.group || "").trim();
  const explicitSantri = p?.roleType === "santri";
  if (PONDOK_ROLES.includes(grp) && !(explicitSantri && /pengurus|wakil|ketua\s+divisi|staff\s+kepengasuhan/i.test(grp))) return grp;
  const txt = `${rawPr} ${grp} ${p?.divisi || ""} ${p?.name || ""}`.toLowerCase();
  if (/wakil\s+wakil\s+pengasuh|wwp\b/i.test(txt)) return "Wakil Wakil Pengasuh";
  if (/wakil\s+pengasuh/i.test(txt)) return "Wakil Pengasuh";
  if (/staff\s+kepengasuhan|staf\s+kepengasuhan/i.test(txt)) return "Staff Kepengasuhan";
  if (/ketua\s+divisi/i.test(txt)) return "Ketua Divisi";
  if (/khusnul|husnul\s*kh[ao]timah|uti\s+|oma\s+|jiddah|lansia|\bbu\s+rini\b/i.test(txt)) return "Khusnul Khotimah";
  if (/keluarga\s+pengurus|keluarga\s*\/\s*umum/i.test(txt)) return "Keluarga / Umum";
  if (inferPatientRole(p) === "pengurus") return "Pengurus";
  if (/madrasah\s+baitullah|mbg\b/i.test(txt)) return "Madrasah Baitullah Generation";
  if (/auladul|aulaadul/i.test(txt)) return "Auladul Jannah";
  if (/maryam\s+kids|\bmk\s*akt/i.test(txt)) return "Maryam Kids";
  if (/maryam\s+college/i.test(txt)) return "Maryam College";
  if (/cheng\s*ho|ashqaf\s+junior/i.test(txt)) return "Ashqaf Cheng Ho";
  if (/ashqaf/i.test(txt)) return "Ashqaf Millenial";
  if (/\bsd\b/i.test(txt)) return "Auladul Jannah & SD";
  if (/baby|bbt/i.test(txt)) return "Baby Tahfidz";
  return inferPatientGender(p) === "L" ? "Ashqaf Millenial" : "Maryam College";
}

export function inferPatientRole(p) {
  const pr = String(p?.pondokRole || "").trim();
  if (STATUS_PERAN_OPTIONS.includes(pr)) return isPengurusStatusPeran(pr) ? "pengurus" : "santri";
  if (p?.roleType === "pengurus" || p?.roleType === "santri") return p.roleType;
  const prLow = pr.toLowerCase();
  if (/wakil\s+wakil\s+pengasuh|wakil\s+pengasuh|ketua\s+divisi|staff\s+kepengasuhan|pengurus|keluarga/i.test(prLow)) return "pengurus";
  if (/santri|maryam|ashqaf|khusnul|baby|auladul|madrasah\s+baitullah/i.test(prLow)) return "santri";
  const grp = String(p?.group || "").toLowerCase();
  const div = String(p?.divisi || "").toLowerCase();
  const nm = String(p?.name || "").toLowerCase();
  if (/wakil\s+wakil\s+pengasuh|wakil\s+pengasuh|ketua\s+divisi|staff\s+kepengasuhan|dewan\s+guru|keluarga\s+pengurus/i.test(`${grp} ${div}`)) {
    return "pengurus";
  }
  if (/pengurus/i.test(grp)) {
    const isChildClass = /^(auladul|aulaadul|bbt|baby\b|madrasah\s+baitullah)/i.test(div.trim()) && !/div\.?/i.test(div);
    const hasSeniorTitle = /^(kak|kk|bang|bg|ustadz|bu|ibu|pak|habib|ummi)/i.test(nm);
    if (isChildClass && !hasSeniorTitle) return "santri";
    return "pengurus";
  }
  return "santri";
}

// Classify patient into 8 Raker Units & Struktur Pondok (without "Pimpinan")
export function classifyRakerUnit(p) {
  const pr = inferPondokRole(p);
  const txt = `${p?.group || ""} ${p?.divisi || ""} ${p?.name || ""}`.toLowerCase();
  if (pr === "Khusnul Khotimah" || /khusnul|husnul\s*kh[ao]timah/i.test(txt)) return "Khusnul Khotimah";
  if (pr === "Wakil Pengasuh") return "Wakil Pengasuh";
  if (pr === "Wakil Wakil Pengasuh") return "Wakil Wakil Pengasuh";
  if (pr === "Ketua Divisi") return "Ketua Divisi";
  if (pr === "Pengurus" || pr === "Staff Kepengasuhan" || pr === "Keluarga / Umum") return "Pengurus";
  if (pr === "Baby Tahfidz" || pr === "Auladul Jannah & SD" || pr === "Auladul Jannah" || pr === "Madrasah Baitullah Generation") return "Baby, Auladul & SD";
  if (pr === "Maryam College" || pr === "Maryam Kids") return "Maryam College";
  if (pr === "Ashqaf" || pr === "Ashqaf Millenial" || pr === "Ashqaf Cheng Ho" || pr === "Ashqaf Junior") return "Ashqaf Millenial";
  // For Santri Belajar / Santri Khidmat / Santri Profesional: inspect divisi/group/gender
  if (/baby\s+tahfidz|\bbbt\b|auladul|madrasah\s+baitullah/i.test(txt)) return "Baby, Auladul & SD";
  if (/maryam/i.test(txt)) return "Maryam College";
  if (/ashqaf/i.test(txt)) return "Ashqaf Millenial";
  return inferPatientGender(p) === "L" ? "Ashqaf Millenial" : "Maryam College";
}

function daysBetweenIso(isoA, isoB) {
  if (!isoA || !isoB || isoA.length < 10 || isoB.length < 10) return 0;
  const [y1, m1, d1] = isoA.slice(0, 10).split("-").map(Number);
  const [y2, m2, d2] = isoB.slice(0, 10).split("-").map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
}

function addDaysIso(iso, deltaDays) {
  if (!iso || iso.length < 10) return "";
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}

// Compute complete Raker analytics for a selected YYYY-MM month OR "YYYY-ALL" (full year)
export function computeMonthlyRakerAnalytics(patients, dailyReports, monthId) {
  const isFullYear = isFullYearMonthId(monthId);
  const yearStr = isFullYear ? String(monthId).slice(0, 4) : String(monthId || "").slice(0, 4);
  const prefix = isFullYear ? `${yearStr}-` : monthId;

  // 1. Daily reports belonging to monthId (or entire year 2026)
  const monthDays = dailyReports
    .filter(d => d.date && d.date.startsWith(prefix))
    .sort((a, b) => a.date.localeCompare(b.date));

  // Build set of patientIds active/checked during period from dailyReports
  const patientDayMap = new Map();
  let totalDailyCheckInstances = 0;

  monthDays.forEach(d => {
    const entries = d.entries ? Object.values(d.entries) : [];
    entries.forEach(e => {
      const shCount = Math.max(1, (e.shifts || []).length);
      totalDailyCheckInstances += shCount;
      if (!patientDayMap.has(e.patientId)) {
        patientDayMap.set(e.patientId, {
          daysCount: 0,
          shiftsCount: 0,
          keluhanSamples: [],
          penangananSamples: [],
          dayRecords: [],
          maxHariKe: 0,
          lastDate: "",
          lastKeluhan: "",
          lastPenanganan: "",
          lastSuhu: null
        });
      }
      const rec = patientDayMap.get(e.patientId);
      rec.daysCount += 1;
      rec.shiftsCount += shCount;
      rec.dayRecords.push({
        date: d.date,
        keluhan: e.keluhan || "",
        hariKe: e.hariKe || 0,
        shiftsCount: shCount
      });
      if (e.keluhan) {
        rec.keluhanSamples.push(e.keluhan);
        rec.lastKeluhan = e.keluhan;
      }
      if (e.penanganan) {
        rec.penangananSamples.push(e.penanganan);
        rec.lastPenanganan = e.penanganan;
      }
      if (e.hariKe && e.hariKe > rec.maxHariKe) rec.maxHariKe = e.hariKe;
      if (e.suhu != null) rec.lastSuhu = e.suhu;
      if (d.date > rec.lastDate) rec.lastDate = d.date;
    });
  });

  // Strict period membership: if dailyReports exist for this period, include ONLY patients actually checked in this period
  const monthPatients = patients.filter(p => {
    if (monthDays.length > 0) return patientDayMap.has(p.id);
    const f = p.firstSeen || "";
    const l = p.lastSeen || "";
    return f.startsWith(prefix) || l.startsWith(prefix);
  });

  // Detect prior-month carryover cases (pasien yang sudah sakit sebelum tgl 1 bulan ini dan belum sembuh)
  const monthStart = !isFullYear && monthId.length === 7 ? `${monthId}-01` : "";
  const priorReports = monthStart
    ? dailyReports.filter(d => d.date && d.date < monthStart).sort((a, b) => a.date.localeCompare(b.date))
    : [];
  const priorDatesByPatient = new Map();
  if (monthStart) {
    priorReports.forEach(d => {
      if (!d.entries) return;
      for (const e of Object.values(d.entries)) {
        if (!e?.patientId) continue;
        if (!priorDatesByPatient.has(e.patientId)) priorDatesByPatient.set(e.patientId, []);
        priorDatesByPatient.get(e.patientId).push(d.date);
      }
    });
  }

  const carryoverById = new Map();
  if (monthStart) {
    monthPatients.forEach(p => {
      const rec = patientDayMap.get(p.id);
      const sortedRecs = (rec?.dayRecords || []).slice().sort((a, b) => a.date.localeCompare(b.date));
      const firstRec = sortedRecs[0] || null;

      let isCarryover = false;
      let originDate = "";

      if (firstRec) {
        const firstDate = firstRec.date;
        const firstHari = parseInt(firstRec.hariKe, 10) || 0;
        if (firstHari > 0) {
          const onset = addDaysIso(firstDate, -(firstHari - 1));
          if (onset && onset < monthStart) {
            isCarryover = true;
            originDate = onset;
          }
        } else {
          // Fallback only when hariKe wasn't recorded on firstDate: check continuity with prior month's end
          const pDates = priorDatesByPatient.get(p.id) || [];
          const lastPrior = pDates.length ? pDates[pDates.length - 1] : "";
          if (lastPrior && daysBetweenIso(lastPrior, firstDate) <= 2) {
            isCarryover = true;
            let orig = lastPrior;
            for (let i = pDates.length - 2; i >= 0; i--) {
              if (daysBetweenIso(pDates[i], orig) <= 3) orig = pDates[i];
              else break;
            }
            originDate = orig;
          }
        }
      } else if (p.firstSeen && p.firstSeen < monthStart) {
        isCarryover = true;
        originDate = p.firstSeen;
      }

      if (isCarryover) {
        const originMonth = (originDate || "").slice(0, 7);
        const originLabel = originMonth ? `Lanjutan ${formatShortMonth(originMonth)}` : "Lanjutan Bln Lalu";
        carryoverById.set(p.id, {
          isCarryover: true,
          originDate,
          originMonth,
          originLabel
        });
      }
    });
  }
  const carryoverCount = carryoverById.size;
  const newInMonthCount = Math.max(0, monthPatients.length - carryoverCount);

  const getPeriodHariKe = (p) => {
    const rec = patientDayMap.get(p.id);
    if (rec && rec.maxHariKe > 0) return rec.maxHariKe;
    if (rec && rec.daysCount > 0 && !isFullYear && !(p.lastSeen || "").startsWith(prefix)) return rec.daysCount;
    return p.currentHariKe || 1;
  };

  const getPeriodKeluhan = (p) => {
    const rec = patientDayMap.get(p.id);
    return rec?.lastKeluhan || p.latestCheckin?.keluhan || "-";
  };

  const getPeriodPenanganan = (p) => {
    const rec = patientDayMap.get(p.id);
    return rec?.lastPenanganan || p.latestCheckin?.penanganan || "-";
  };

  // Accurate period recovery status:
  // - In Full-Year mode ("2026-ALL"): ONLY patients currently active in Live Cloud (!p._fromArchive2026 && status==="aktif") are still active;
  //   historical archive-only patients from earlier months (Jan-Nov) have long since recovered!
  // - In a past month (e.g. 2026-08): archive-only patients from earlier months are treated as recovered in that month.
  const latestDataDateInPeriod = monthDays.length ? monthDays[monthDays.length - 1].date : "";
  const isPatientActiveInPeriod = (p) => {
    if (p.status === "sembuh") return false;
    if (isFullYear) {
      if (p._fromArchive2026) return false;
      const curYear = String(new Date().getFullYear());
      if (yearStr !== curYear) {
        const rec = patientDayMap.get(p.id);
        const lastD = rec?.lastDate || p.lastSeen || "";
        return lastD.startsWith(`${yearStr}-12-`) && p.status === "aktif";
      }
      return p.status === "aktif";
    }
    if (p._fromArchive2026) {
      const rec = patientDayMap.get(p.id);
      const lastD = rec?.lastDate || p.lastSeen || "";
      if (!latestDataDateInPeriod || !lastD) return false;
      const globalLatest = dailyReports.length ? dailyReports[dailyReports.length - 1].date : "";
      return latestDataDateInPeriod === globalLatest && daysBetweenIso(lastD, latestDataDateInPeriod) <= 2;
    }
    return p.status === "aktif";
  };

  const aktifInMonth = monthPatients.filter(isPatientActiveInPeriod);
  const sembuhInMonth = monthPatients.filter(p => !isPatientActiveInPeriod(p));
  const recoveryRate = monthPatients.length ? Math.round((sembuhInMonth.length / monthPatients.length) * 100) : 0;

  const ttvCompletePatients = monthPatients.filter(p => {
    const rec = patientDayMap.get(p.id);
    return Boolean(rec?.lastSuhu != null || p.latestCheckin?.ttvVerified);
  }).length;
  const ttvCompliancePct = monthPatients.length ? Math.round((ttvCompletePatients / monthPatients.length) * 100) : 0;

  // Avg duration (excluding chronic >45d outliers for realistic acute avg)
  const acuteDurations = monthPatients.map(p => getPeriodHariKe(p)).filter(d => d <= 45);
  const avgDuration = acuteDurations.length
    ? Math.round((acuteDurations.reduce((a, b) => a + b, 0) / acuteDurations.length) * 10) / 10
    : 0;

  // Unit Breakdown (Slide 12 — 4 Unit Santri/Lansia + 4 Kategori Struktur Pondok)
  const unitOrder = [
    "Maryam College",
    "Ashqaf Millenial",
    "Baby, Auladul & SD",
    "Khusnul Khotimah",
    "Wakil Pengasuh",
    "Wakil Wakil Pengasuh",
    "Ketua Divisi",
    "Pengurus"
  ];
  const unitColors = {
    "Maryam College": "#0F766E",
    "Ashqaf Millenial": "#0284C7",
    "Baby, Auladul & SD": "#7C3AED",
    "Khusnul Khotimah": "#DB2777",
    "Wakil Pengasuh": "#B45309",
    "Wakil Wakil Pengasuh": "#C2410C",
    "Ketua Divisi": "#047857",
    "Pengurus": "#4F46E5"
  };
  const unitCounts = Object.fromEntries(unitOrder.map(u => [u, { total: 0, episodes: 0, repeatCount: 0, carryover: 0, newInMonth: 0, aktif: 0, sembuh: 0, laki: 0, perempuan: 0, pengurus: 0, santri: 0, color: unitColors[u], patients: [] }]));

  // Longest Illness (Slide 13)
  const longestList = [...monthPatients]
    .sort((a, b) => getPeriodHariKe(b) - getPeriodHariKe(a))
    .slice(0, isFullYear ? 12 : 8)
    .map(p => {
      const co = carryoverById.get(p.id) || null;
      return {
        id: p.id,
        name: p.name,
        unit: classifyRakerUnit(p),
        divisi: p.divisi,
        hariKe: getPeriodHariKe(p),
        keluhan: getPeriodKeluhan(p),
        status: p.status,
        triage: p.triage,
        isCarryover: Boolean(co),
        carryoverFromDate: co?.originDate || "",
        carryoverFromMonth: co?.originMonth || "",
        carryoverLabel: co?.originLabel || ""
      };
    });

  // Top Complaints / Diseases (Slide 14) — tracks BOTH unique people AND total illness episodes!
  const complaintBuckets = [
    { key: "Demam / Meriang", re: /demam|meriang|panas|menggigil/i, count: 0, episodeCount: 0, repeatPatients: 0 },
    { key: "Batuk, Pilek & Flu (ISPA)", re: /batuk|pilek|bapil|flu|sesak|nafas\s*berat|tenggorokan/i, count: 0, episodeCount: 0, repeatPatients: 0 },
    { key: "Pusing & Migrain", re: /pusing|migren|migrain|sakit kepala|ngambang/i, count: 0, episodeCount: 0, repeatPatients: 0 },
    { key: "Lambung, Mual & Muntah", re: /lambung|maag|mual|muntah|sakit perut|diare|mencret/i, count: 0, episodeCount: 0, repeatPatients: 0 },
    { key: "Nyeri Sendi / Chikungunya / Ruam", re: /chikungunya|nyeri sendi|ngilu|ruam|campak|mimisan/i, count: 0, episodeCount: 0, repeatPatients: 0 },
    { key: "Luka, Otot, Keseleo & Pasca Laka", re: /luka|sobek|melepuh|keseleo|terkilir|otot|kaku|laka|memar|retak/i, count: 0, episodeCount: 0, repeatPatients: 0 },
    { key: "Gigi, THT & Mata", re: /gigi|gusi|telinga|tht|mata/i, count: 0, episodeCount: 0, repeatPatients: 0 },
    { key: "Sakit Kuning / Kronis Lainnya", re: /kuning|asam urat|kolesterol|hipertensi|tensi/i, count: 0, episodeCount: 0, repeatPatients: 0 }
  ];

  // 4 Pillars of Treatment (Slide 6 & 15) + Cost Avoidance auto-counters (Slide 25)
  const pillars = {
    herbal: [
      { name: "Air Kelapa", re: /air kelapa/i, count: 0 },
      { name: "Jahe Santri / Air Jahe", re: /jahe/i, count: 0 },
      { name: "Madu / Propolis", re: /madu|propolis/i, count: 0 },
      { name: "Susu Kambing & Gula Aren", re: /susu kambing|gula aren/i, count: 0 },
      { name: "Herbal Lain (Antangin/Sehat Lambung/Tolak Angin)", re: /antangin|sehat lambung|herbal|tolak angin|habbat/i, count: 0 }
    ],
    obat: [
      { name: "Paracetamol / Sanmol", re: /paracetamol|sanmol|pamol/i, count: 0 },
      { name: "Flucadex / Obat Flu", re: /flucadex|flucadek|obat flu/i, count: 0 },
      { name: "Antasida / Ranitidine / Lambung", re: /antasida|ranitidine|omeprazole|promag/i, count: 0 },
      { name: "Etabion / Vitamin / Penambah Darah", re: /etabion|vitamin|sangobion/i, count: 0 },
      { name: "Antibiotik / Neuralgin / Obat Puskesmas", re: /antibiotik|neuralgin|obat puskesmas|obat rs|obat dokter/i, count: 0 }
    ],
    terapi: [
      { name: "Terapi Fohowai / Fisioterapi", re: /fohowai|fohoway|fisioterapi/i, count: 0 },
      { name: "Terapi Mak Nur", re: /mak nur/i, count: 0 },
      { name: "Terapi Master Mita / Pijat / Syam", re: /terapi kak mita|master mita|pijat|terapi syam/i, count: 0 },
      { name: "Bekam / Topung / Akupuntur", re: /bekam|topung|akupuntur/i, count: 0 }
    ],
    medis: [
      { name: "Puskesmas (Korpri / Nebu / Lab)", re: /puskesmas|nebu|cek lab/i, count: 0 },
      { name: "Rumah Sakit (Soedarso / Nabasa / Mitra Medika / Untan)", re: /\brs\b|rumah sakit|soedarso|nabasa|mitra medika|untan|rawat inap|igd/i, count: 0 },
      { name: "Dokter Spesialis (THT / Penyakit Dalam / Gigi)", re: /spesialis|tht|rontgen|operasi|anastesi/i, count: 0 },
      { name: "P3K / Perban / Sterilisasi Luka", re: /p3k|perban|sterilkan luka|bersihkan luka|jahit/i, count: 0 }
    ]
  };

  // Staff check activity count (from latestCheckin.petugas & checkins)
  const staffCounts = new Map();
  let clusterCount = 0;
  let totalLaki = 0;
  let totalPerempuan = 0;
  let totalPengurus = 0;
  let totalSantri = 0;

  // Per-unit complaint breakdown (for 3-month Slide 14 comparison matrix)
  const unitComplaintCounts = Object.fromEntries(unitOrder.map(u => [u, {}]));
  const shortComplaintLabel = {
    "Demam / Meriang": "Demam",
    "Batuk, Pilek & Flu (ISPA)": "Batuk/Flu",
    "Pusing & Migrain": "Pusing",
    "Lambung, Mual & Muntah": "Maag/Lambung",
    "Nyeri Sendi / Chikungunya / Ruam": "Nyeri Sendi/Chik.",
    "Luka, Otot, Keseleo & Pasca Laka": "Luka/Keseleo",
    "Gigi, THT & Mata": "Gigi/THT/Mata",
    "Sakit Kuning / Kronis Lainnya": "Kronis/Kuning"
  };

  const freqRanking = [];
  let totalEpisodesAll = 0;

  // Build episode list from sorted dayRecords (gap >= 3 days without report = new distinct episode!)
  function buildEpisodes(p, recDay) {
    const latest = p.latestCheckin || {};
    const rows = (recDay?.dayRecords || []).slice().sort((x, y) => x.date.localeCompare(y.date));
    if (!rows.length) {
      const k = latest.keluhan || "-";
      return [{
        startDate: p.firstSeen || p.lastSeen || "",
        endDate: p.lastSeen || p.firstSeen || "",
        daysReported: 1,
        maxHariKe: p.currentHariKe || 1,
        keluhanCombined: `${k} ${latest.hasilBerobat || ""}`.trim(),
        primaryKeluhan: k
      }];
    }
    const eps = [];
    let cur = null;
    for (const r of rows) {
      const gap = cur ? daysBetweenIso(cur.endDate, r.date) : 999;
      if (!cur || gap >= 3) {
        if (cur) eps.push(cur);
        cur = {
          startDate: r.date,
          endDate: r.date,
          daysReported: 1,
          maxHariKe: r.hariKe || 1,
          keluhanSamples: r.keluhan && r.keluhan !== "-" ? [r.keluhan] : []
        };
      } else {
        if (r.date !== cur.endDate) cur.daysReported += 1;
        cur.endDate = r.date;
        if (r.hariKe > cur.maxHariKe) cur.maxHariKe = r.hariKe;
        if (r.keluhan && r.keluhan !== "-") cur.keluhanSamples.push(r.keluhan);
      }
    }
    if (cur) eps.push(cur);

    return eps.map(ep => {
      const uniqK = Array.from(new Set(ep.keluhanSamples));
      const combined = uniqK.join(" ");
      // Pick cleanest concise complaint label for this episode
      const primary = uniqK.find(x => x && x !== "-") || latest.keluhan || "-";
      return {
        startDate: ep.startDate,
        endDate: ep.endDate,
        daysReported: ep.daysReported,
        maxHariKe: ep.maxHariKe,
        keluhanCombined: combined || (latest.keluhan || ""),
        primaryKeluhan: primary
      };
    });
  }

  monthPatients.forEach(p => {
    const unit = classifyRakerUnit(p);
    const gender = inferPatientGender(p);
    const roleType = inferPatientRole(p);

    const latest = p.latestCheckin || {};
    const recDay = patientDayMap.get(p.id);
    const episodes = buildEpisodes(p, recDay);
    const epCount = episodes.length;
    totalEpisodesAll += epCount;

    const co = carryoverById.get(p.id) || null;
    unitCounts[unit].total += 1;
    unitCounts[unit].episodes += epCount;
    if (epCount >= 2) unitCounts[unit].repeatCount += 1;
    if (co) unitCounts[unit].carryover += 1;
    else unitCounts[unit].newInMonth += 1;
    const effStatus = isPatientActiveInPeriod(p) ? "aktif" : "sembuh";
    if (effStatus === "aktif") unitCounts[unit].aktif += 1;
    else unitCounts[unit].sembuh += 1;

    if (gender === "L") { unitCounts[unit].laki += 1; totalLaki += 1; }
    else { unitCounts[unit].perempuan += 1; totalPerempuan += 1; }

    if (roleType === "pengurus") { unitCounts[unit].pengurus += 1; totalPengurus += 1; }
    else { unitCounts[unit].santri += 1; totalSantri += 1; }

    if (p.isCluster) clusterCount += 1;

    const pHari = getPeriodHariKe(p);
    const pKeluhan = getPeriodKeluhan(p);
    const pPenanganan = getPeriodPenanganan(p);
    const pondokRole = inferPondokRole(p);

    unitCounts[unit].patients.push({
      id: p.id,
      name: p.name,
      group: p.group || "-",
      divisi: p.divisi || p.group || "-",
      gender,
      roleType,
      pondokRole,
      status: effStatus,
      triage: effStatus === "sembuh" ? "sembuh" : (p.triage || "hijau"),
      hariKe: pHari,
      episodeCount: epCount,
      episodes,
      keluhan: pKeluhan,
      penanganan: pPenanganan,
      suhu: recDay?.lastSuhu ?? latest.suhu ?? "",
      tensi: latest.sistolik ? `${latest.sistolik}/${latest.diastolik}` : (latest.tensi || ""),
      lastSeen: recDay?.lastDate || p.lastSeen || "",
      isCluster: !!p.isCluster,
      daysCount: recDay?.daysCount || 0,
      isCarryover: Boolean(co),
      carryoverFromDate: co?.originDate || "",
      carryoverFromMonth: co?.originMonth || "",
      carryoverLabel: co?.originLabel || ""
    });

    freqRanking.push({
      id: p.id,
      name: p.name,
      unit,
      pondokRole,
      divisi: p.divisi || p.group || "-",
      gender,
      roleType,
      status: effStatus,
      episodeCount: epCount,
      totalDaysReported: recDay?.daysCount || 1,
      maxHariKe: pHari,
      lastSeen: recDay?.lastDate || p.lastSeen || "",
      episodes,
      isCarryover: Boolean(co),
      carryoverFromDate: co?.originDate || "",
      carryoverFromMonth: co?.originMonth || "",
      carryoverLabel: co?.originLabel || ""
    });

    const extraHasil = (p.lastSeen || "").startsWith(prefix) ? (latest.hasilBerobat || "") : "";
    complaintBuckets.forEach(cb => {
      let matchedEps = 0;
      episodes.forEach((ep, idx) => {
        const txt = idx === episodes.length - 1 ? `${ep.keluhanCombined} ${extraHasil}` : ep.keluhanCombined;
        if (cb.re.test(txt)) matchedEps += 1;
      });
      if (matchedEps > 0) {
        cb.count += 1;
        cb.episodeCount += matchedEps;
        if (matchedEps >= 2) cb.repeatPatients += 1;
        const sl = shortComplaintLabel[cb.key] || cb.key;
        if (!unitComplaintCounts[unit][sl]) unitComplaintCounts[unit][sl] = { people: 0, episodes: 0 };
        unitComplaintCounts[unit][sl].people += 1;
        unitComplaintCounts[unit][sl].episodes += matchedEps;
      }
    });

    const hasMonthTx = recDay && recDay.penangananSamples.length > 0;
    const combinedTx = hasMonthTx
      ? recDay.penangananSamples.join(" ")
      : `${latest.penanganan || ""} ${latest.catatan || ""} ${latest.perkembangan || ""}`;
    Object.values(pillars).forEach(group => {
      group.forEach(item => {
        if (item.re.test(combinedTx)) item.count += 1;
      });
    });

    const ptg = latest.petugas || "Tim GSM";
    staffCounts.set(ptg, (staffCounts.get(ptg) || 0) + (patientDayMap.get(p.id)?.shiftsCount || 1));
  });

  // Frequency distribution stats (Distribusi Frekuensi Sakit & Kambuh)
  freqRanking.sort((a, b) =>
    b.episodeCount - a.episodeCount ||
    b.totalDaysReported - a.totalDaysReported ||
    a.name.localeCompare(b.name)
  );
  const onceCount = freqRanking.filter(x => x.episodeCount === 1).length;
  const twiceCount = freqRanking.filter(x => x.episodeCount === 2).length;
  const threeFourCount = freqRanking.filter(x => x.episodeCount >= 3 && x.episodeCount <= 4).length;
  const fivePlusCount = freqRanking.filter(x => x.episodeCount >= 5).length;
  const repeatCount = freqRanking.filter(x => x.episodeCount >= 2).length;
  const repeatPct = monthPatients.length ? Math.round((repeatCount / monthPatients.length) * 100) : 0;
  const avgEpisodesPerPatient = monthPatients.length
    ? Math.round((totalEpisodesAll / monthPatients.length) * 10) / 10
    : 0;

  const frequencyStats = {
    totalUniquePatients: monthPatients.length,
    totalEpisodes: totalEpisodesAll,
    avgEpisodesPerPatient,
    onceCount,
    repeatCount,
    repeatPct,
    frequentCount: isFullYear ? fivePlusCount : (threeFourCount + fivePlusCount),
    buckets: [
      { key: "1x", label: "1x Sakit", count: onceCount, color: "#059669" },
      { key: "2x", label: "2x Sakit", count: twiceCount, color: "#0284C7" },
      { key: "3-4x", label: "3–4x Sakit", count: threeFourCount, color: "#D97706" },
      { key: "5x+", label: "≥ 5x Sakit", count: fivePlusCount, color: "#DC2626" }
    ],
    ranking: freqRanking
  };

  // Sort patients inside each unit: aktif first (merah -> kuning -> hijau, longest duration), then sembuh
  const triageRank = { merah: 0, kuning: 1, hijau: 2, sembuh: 3 };
  unitOrder.forEach(u => {
    unitCounts[u].patients.sort((x, y) => {
      const sa = x.status === "aktif" ? 0 : 1;
      const sb = y.status === "aktif" ? 0 : 1;
      if (sa !== sb) return sa - sb;
      const ta = triageRank[x.triage] ?? 2;
      const tb = triageRank[y.triage] ?? 2;
      if (ta !== tb) return ta - tb;
      return (y.hariKe || 1) - (x.hariKe || 1) || x.name.localeCompare(y.name);
    });
  });

  const sumPillar = arr => arr.reduce((a, b) => a + b.count, 0);
  const herbalTotal = sumPillar(pillars.herbal);
  const obatTotal = sumPillar(pillars.obat);
  const terapiTotal = sumPillar(pillars.terapi);
  const medisTotal = sumPillar(pillars.medis);
  const alamiVsKimiaDenom = herbalTotal + terapiTotal + obatTotal;
  const alamiRatioPct = alamiVsKimiaDenom ? Math.round(((herbalTotal + terapiTotal) / alamiVsKimiaDenom) * 100) : 0;

  const autoJikaCounts = {
    fohowaiCount: pillars.terapi[0].count,
    bekamCount: pillars.terapi[3].count,
    lukaCount: pillars.medis[3].count,
    makNurCount: pillars.terapi[1].count,
    totalPatients: monthPatients.length
  };

  const unitTopComplaints = Object.fromEntries(
    unitOrder.map(u => {
      const top = Object.entries(unitComplaintCounts[u])
        .sort((x, y) => y[1].people - x[1].people || y[1].episodes - x[1].episodes)
        .slice(0, 2)
        .map(([k, v]) => v.episodes > v.people ? `${k} (${v.people} org / ${v.episodes}x)` : `${k} (${v.people} org)`);
      return [u, top];
    })
  );

  // When viewing full year ("YYYY-ALL"), compute 12-month summary array for that year
  let yearlyMonths = null;
  if (isFullYear) {
    yearlyMonths = [];
    for (let m = 1; m <= 12; m++) {
      const ym = `${yearStr}-${String(m).padStart(2, "0")}`;
      const ma = computeMonthlyRakerAnalytics(patients, dailyReports, ym);
      const topC = ma.topComplaints[0]?.count > 0 ? `${shortComplaintLabel[ma.topComplaints[0].key] || ma.topComplaints[0].key} (${ma.topComplaints[0].count} org)` : "—";
      yearlyMonths.push({
        ym,
        shortLabel: formatShortMonth(ym),
        daysCount: ma.monthDays.length,
        totalPatients: ma.totalPatients,
        carryoverCount: ma.carryoverCount,
        newInMonthCount: ma.newInMonthCount,
        totalEpisodes: ma.frequencyStats.totalEpisodes,
        repeatCount: ma.frequencyStats.repeatCount,
        totalChecks: ma.totalDailyCheckInstances,
        laki: ma.totalLaki,
        perempuan: ma.totalPerempuan,
        pengurus: ma.totalPengurus,
        santri: ma.totalSantri,
        alamiRatioPct: ma.pillarTotals.alamiRatioPct,
        topComplaint: topC,
        unitTotals: Object.fromEntries(unitOrder.map(u => [u, ma.unitCounts[u].total]))
      });
    }
  }

  const cumulativeMonthlyPatients = Array.isArray(yearlyMonths)
    ? yearlyMonths.reduce((s, m) => s + (m.totalPatients || 0), 0)
    : monthPatients.length;

  return {
    monthId,
    isFullYear,
    yearStr,
    yearlyMonths,
    monthLabel: formatMonthId(monthId),
    monthDays,
    monthPatients,
    totalPatients: monthPatients.length,
    cumulativeMonthlyPatients,
    carryoverCount,
    newInMonthCount,
    carryoverMap: Object.fromEntries(carryoverById),
    totalDailyCheckInstances,
    sembuhCount: sembuhInMonth.length,
    aktifCount: aktifInMonth.length,
    recoveryRate,
    ttvCompliancePct,
    avgDuration,
    clusterCount,
    totalLaki,
    totalPerempuan,
    totalPengurus,
    totalSantri,
    unitCounts,
    unitOrder,
    unitTopComplaints,
    longestList,
    topComplaints: complaintBuckets.sort((a, b) => b.count - a.count || b.episodeCount - a.episodeCount),
    frequencyStats,
    pillars,
    pillarTotals: { herbal: herbalTotal, obat: obatTotal, terapi: terapiTotal, medis: medisTotal, alamiRatioPct },
    staffActivity: Array.from(staffCounts.entries()).sort((a, b) => b[1] - a[1]),
    autoJikaCounts
  };
}

// Build 3-month comparative snapshot [M-2, M-1, M] combining Cloud data + verified historical Raker archive
export function computeThreeMonthComparison(patients, dailyReports, selectedMonthId, getRakerDocForMonth) {
  const monthIds = [
    shiftMonthId(selectedMonthId, -2),
    shiftMonthId(selectedMonthId, -1),
    selectedMonthId
  ];

  const snapshots = monthIds.map(mId => {
    const live = computeMonthlyRakerAnalytics(patients, dailyReports, mId);
    const hasLive = live.totalPatients > 0;
    const hist = HISTORICAL_RAKER_BASELINES[mId] || null;
    const rDoc = typeof getRakerDocForMonth === "function" ? getRakerDocForMonth(mId, live) : null;

    // KPI scores: prefer live/saved rakerDoc if any score > 0, else historical archive
    const kpiScores = {};
    if (rDoc && Array.isArray(rDoc.kpiTeam)) {
      rDoc.kpiTeam.forEach(m => {
        const sc = calcKpiScore(m).totalScore;
        if (sc > 0) kpiScores[m.id] = sc;
      });
    }
    if (hist?.kpiScores) {
      Object.entries(hist.kpiScores).forEach(([k, v]) => {
        if (kpiScores[k] == null) kpiScores[k] = v;
      });
    }

    // Jika total: prefer live/saved rakerDoc when hasLive, else historical archive
    let jikaTotal = null;
    if (hasLive && rDoc && Array.isArray(rDoc.jikaMetrics)) {
      jikaTotal = rDoc.jikaMetrics.reduce((acc, it) => acc + (Number(it.count) || 0) * (Number(it.unitPrice) || 0), 0);
    } else if (hist?.jikaTotal != null) {
      jikaTotal = hist.jikaTotal;
    }

    if (hasLive) {
      const unitTotals = Object.fromEntries(live.unitOrder.map(u => [u, live.unitCounts[u].total]));
      const topL = live.longestList[0]
        ? { name: live.longestList[0].name, hariKe: live.longestList[0].hariKe, unit: live.longestList[0].unit }
        : null;
      const complaintMap = Object.fromEntries(live.topComplaints.map(c => [c.key, c.count]));
      return {
        monthId: mId,
        label: formatMonthId(mId),
        shortLabel: formatShortMonth(mId),
        source: "cloud",
        totalPatients: live.totalPatients,
        recoveryRate: live.recoveryRate,
        ttvCompliancePct: live.ttvCompliancePct,
        clusterCount: live.clusterCount,
        unitTotals,
        unitTopComplaints: live.unitTopComplaints,
        complaintMap,
        topLongest: topL,
        alamiRatioPct: live.pillarTotals.alamiRatioPct,
        pillarTotals: live.pillarTotals,
        kpiScores,
        jikaTotal
      };
    }

    if (hist) {
      return {
        monthId: mId,
        label: formatMonthId(mId),
        shortLabel: formatShortMonth(mId),
        source: "arsip",
        totalPatients: hist.totalPatients,
        recoveryRate: null,
        ttvCompliancePct: null,
        clusterCount: null,
        unitTotals: hist.unitTotals,
        unitTopComplaints: hist.unitTopComplaints || {},
        complaintMap: {},
        topLongest: hist.topLongest || null,
        alamiRatioPct: null,
        pillarTotals: null,
        kpiScores,
        jikaTotal
      };
    }

    return {
      monthId: mId,
      label: formatMonthId(mId),
      shortLabel: formatShortMonth(mId),
      source: "kosong",
      totalPatients: null,
      recoveryRate: null,
      ttvCompliancePct: null,
      clusterCount: null,
      unitTotals: {},
      unitTopComplaints: {},
      complaintMap: {},
      topLongest: null,
      alamiRatioPct: null,
      pillarTotals: null,
      kpiScores,
      jikaTotal: null
    };
  });

  return { monthIds, snapshots, prev2: snapshots[0], prev1: snapshots[1], curr: snapshots[2] };
}
