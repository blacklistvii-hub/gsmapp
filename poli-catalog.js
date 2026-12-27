// =====================================================================
// GSM Workspace — GSM App (Pusat) × E-Ashqaf (Cabang) Master Catalog
// Privat 100% Pondok Ashqaf & Maryam College (non-pemerintah)
// =====================================================================

export const E_ASHQAF_BRANCHES = [
  { id: "pusat-gsm", name: "Pusat GSM (Mihrob Utama)", short: "Pusat GSM" },
  { id: "ashqaf-millenial", name: "E-Ashqaf Millenial", short: "Ashqaf Millenial" },
  { id: "ashqaf-cheng-ho", name: "E-Ashqaf Cheng Ho", short: "Ashqaf Cheng Ho" },
  { id: "maryam-college", name: "E-Ashqaf Maryam College", short: "Maryam College" },
  { id: "husnul-khotimah", name: "E-Ashqaf Husnul Khotimah", short: "Husnul Khotimah" },
  { id: "baby-tahfidz", name: "E-Ashqaf Baby Tahfidz", short: "Baby Tahfidz" },
  { id: "cabang-lain", name: "Cabang Pondok Lainnya", short: "Cabang Lain" }
];

export function getBranchMeta(branchId) {
  return E_ASHQAF_BRANCHES.find(b => b.id === branchId) || E_ASHQAF_BRANCHES[0];
}

export const CLINICAL_ROLES = [
  { id: "loket", label: "Loket Pendaftaran", short: "Loket", icon: "🪟", desc: "Daftar kunjungan, verifikasi RM & General Consent (Stasiun 1)" },
  { id: "perawat", label: "Perawat / Triase", short: "Perawat", icon: "🩺", desc: "Antropometri, TTV, EWS NEWS2 & Asesmen Awal (Stasiun 2)" },
  { id: "dokter", label: "Dokter Pemeriksa", short: "Dokter", icon: "👨‍⚕️", desc: "Pemeriksaan SOAP, Diagnosis ICD-10, Order & Resep (Stasiun 3)" },
  { id: "terapis", label: "Terapis / Penunjang", short: "Terapis", icon: "🤲", desc: "Fisioterapi, Bekam, Nebu, Rawat Luka, Cek Lab/GCU (Stasiun 3–4)" },
  { id: "farmasi", label: "Farmasi & Edukasi", short: "Farmasi", icon: "💊", desc: "Verifikasi KFA, Serah Obat, Edukasi & Jadwal Kontrol (Stasiun 5)" },
  { id: "kasir", label: "Kasir / Administrasi", short: "Kasir", icon: "🧾", desc: "Rekap biaya/infaq kunjungan & administrasi layanan" }
];

export const VALID_CLINICAL_ROLE_IDS = CLINICAL_ROLES.map(r => r.id);

export const ENCOUNTER_STATUSES = [
  { id: "arrived", label: "Terdaftar (Loket)", short: "Loket", icon: "🪟", station: 1, badgeClass: "st-arrived" },
  { id: "triaged", label: "Menunggu Dokter", short: "Triase OK", icon: "🩺", station: 2, badgeClass: "st-triaged" },
  { id: "in_progress", label: "Sedang Diperiksa", short: "Diperiksa", icon: "👨‍⚕️", station: 3, badgeClass: "st-in-progress" },
  { id: "special_care", label: "Penanganan Khusus", short: "Tindakan/Lab", icon: "🧪", station: 4, badgeClass: "st-special" },
  { id: "pharmacy", label: "Antrean Farmasi", short: "Farmasi", icon: "💊", station: 5, badgeClass: "st-pharmacy" },
  { id: "finished", label: "Selesai & Terkunci", short: "Selesai", icon: "✅", station: 6, badgeClass: "st-finished" },
  { id: "cancelled", label: "Dibatalkan", short: "Batal", icon: "⛔", station: 0, badgeClass: "st-cancelled" }
];

export const DEFAULT_MASTER_POLI = [
  {
    id: "poli-umum",
    code: "UMU",
    name: "Poli Umum",
    prefix: "U",
    category: "Medis",
    description: "Pemeriksaan dokter umum, infeksi akut, keluhan harian santri & masyarakat.",
    active: true,
    order: 1,
    locationIhsId: ""
  },
  {
    id: "poli-gigi",
    code: "GIG",
    name: "Poli Gigi & Mulut",
    prefix: "G",
    category: "Medis",
    description: "Pemeriksaan kesehatan gigi, gusi, pencabutan & edukasi kesehatan mulut.",
    active: true,
    order: 2,
    locationIhsId: ""
  },
  {
    id: "poli-tht",
    code: "THT",
    name: "Poli THT",
    prefix: "T",
    category: "Medis",
    description: "Telinga, Hidung, Tenggorokan — ISPA berulang, sinusitis, serumen, tonsilitis.",
    active: true,
    order: 3,
    locationIhsId: ""
  },
  {
    id: "poli-paru",
    code: "PAR",
    name: "Poli Paru",
    prefix: "P",
    category: "Medis",
    description: "Asma, bronkitis, batuk kronis, nebulizer & pemantauan respirasi.",
    active: true,
    order: 4,
    locationIhsId: ""
  },
  {
    id: "poli-mata",
    code: "MAT",
    name: "Poli Mata",
    prefix: "M",
    category: "Medis",
    description: "Pemeriksaan visus, iritasi/konjungtivitis, gurah mata & skrining mata santri.",
    active: true,
    order: 5,
    locationIhsId: ""
  },
  {
    id: "poli-dalam",
    code: "PDL",
    name: "Poli Penyakit Dalam",
    prefix: "D",
    category: "Medis",
    description: "Hipertensi, diabetes melitus, asam lambung/GERD, kolesterol & kontrol kronis.",
    active: true,
    order: 6,
    locationIhsId: ""
  },
  {
    id: "poli-kia-lansia",
    code: "KIA",
    name: "Poli KIA / Lansia",
    prefix: "K",
    category: "KIA & Lansia",
    description: "Kesehatan ibu, anak, Baby Tahfidz, dan pemantauan lansia Husnul Khotimah.",
    active: true,
    order: 7,
    locationIhsId: ""
  },
  {
    id: "unit-fisioterapi-gsm",
    code: "FIS",
    name: "Unit Fisioterapi & Terapi GSM",
    prefix: "F",
    category: "Thibbun & Rehab",
    description: "Fisioterapi, bekam, akupresur/topung, fohoway, terapi sinar & rehabilitasi GSM.",
    active: true,
    order: 8,
    locationIhsId: ""
  }
];

export function normalizeClinicalRoles(list) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  const out = [];
  for (const raw of list) {
    const id = String(raw || "").trim().toLowerCase();
    if (VALID_CLINICAL_ROLE_IDS.includes(id) && !seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  }
  return out;
}

export function getClinicalRoleMeta(roleId) {
  return CLINICAL_ROLES.find(r => r.id === roleId) || null;
}

export function hasClinicalRole(profile, requiredRoles = []) {
  if (!profile) return false;
  if (profile.role === "admin") return true;
  if (profile.role !== "petugas") return false;
  const req = Array.isArray(requiredRoles) ? requiredRoles : [requiredRoles];
  if (!req.length) return true;
  const assigned = normalizeClinicalRoles(profile.clinicalRoles);
  // Jika Admin belum mengatur clinicalRoles khusus pada akun petugas lama,
  // tetap izinkan peran dasar agar operasional berjalan mulus sampai Admin menetapkan peran spesifik.
  if (!assigned.length) return true;
  return req.some(r => assigned.includes(r));
}

export function slugifyPoliId(rawNameOrCode) {
  const slug = String(rawNameOrCode || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return slug || `poli-${Date.now().toString(36)}`;
}

export function normalizeNameKey(raw) {
  return String(raw || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function cleanNik16(raw) {
  return String(raw || "").replace(/[^\d]/g, "").slice(0, 20);
}

/**
 * Generates a unique No. RM (e.g. GSM-RM-173) if a patient does not have one yet.
 * Preserves existing canonical IDs like GSM-RM-001 or GSM-2611-02 when present.
 */
export function generateNoRmForPatient(patient, allPatients = []) {
  const existingNoRm = String(patient?.noRm || "").trim();
  if (existingNoRm) return existingNoRm;
  const existingId = String(patient?.id || "").trim();
  if (/^GSM-(?:RM-)?[A-Z0-9-]+$/i.test(existingId)) return existingId;

  const used = new Set();
  let maxSeq = 0;
  for (const p of allPatients || []) {
    for (const candidate of [p?.noRm, p?.id]) {
      const s = String(candidate || "").trim().toUpperCase();
      if (!s) continue;
      used.add(s);
      const m = s.match(/^GSM-RM-(\d+)$/);
      if (m) {
        const n = parseInt(m[1], 10);
        if (Number.isFinite(n) && n > maxSeq) maxSeq = n;
      }
    }
  }
  let seq = maxSeq + 1;
  let nextNoRm = `GSM-RM-${String(seq).padStart(3, "0")}`;
  while (used.has(nextNoRm)) {
    seq += 1;
    nextNoRm = `GSM-RM-${String(seq).padStart(3, "0")}`;
  }
  return nextNoRm;
}

/**
 * Strict biological identity duplicate detector:
 * Checks 16-digit NIK exact match AND Normalized Name + Date of Birth (TTL) match.
 */
export function findDuplicatePatientsByNikOrDob({ nik = "", name = "", tanggalLahir = "" }, allPatients = [], excludeId = "") {
  const cleanNik = cleanNik16(nik);
  const normName = normalizeNameKey(name);
  const dob = String(tanggalLahir || "").trim().slice(0, 10);
  const excl = String(excludeId || "").trim();

  const matches = [];
  for (const p of allPatients || []) {
    if (!p || !p.id) continue;
    if (excl && p.id === excl) continue;
    const pBio = p.biodata || {};
    const pNik = cleanNik16(pBio.nik || p.nik || "");
    const pDob = String(pBio.tanggalLahir || p.tanggalLahir || "").trim().slice(0, 10);
    const pName = normalizeNameKey(pBio.namaLengkap || p.name || "");
    const pShort = normalizeNameKey(p.name || "");

    const reasons = [];
    if (cleanNik.length === 16 && pNik.length === 16 && cleanNik === pNik) {
      reasons.push(`NIK 16 digit identik (${cleanNik})`);
    }
    if (dob.length === 10 && pDob.length === 10 && dob === pDob && normName && (normName === pName || normName === pShort)) {
      reasons.push(`Nama & Tanggal Lahir sama (${dob})`);
    }
    if (reasons.length) {
      matches.push({ patient: p, reasons });
    }
  }
  return matches;
}

// =====================================================================
// FASE 4: KATALOG STANDAR KLINIS LOKAL (ICD-10, ICD-9-CM, LOINC, KFA)
// 100% Offline-Ready & Cepat — Untuk E-Ashqaf Cabang & GSM App Pusat
// =====================================================================

export const ICD10_CATALOG = [
  // Respirasi & THT
  { code: "J06.9", name: "ISPA Akut (Infeksi Saluran Pernapasan Atas)", group: "Respirasi" },
  { code: "J00", name: "Nasofaringitis Akut (Pilek / Common Cold)", group: "Respirasi" },
  { code: "J02.9", name: "Faringitis Akut (Radang Tenggorokan)", group: "Respirasi" },
  { code: "J03.9", name: "Tonsilitis Akut (Radang Amandel)", group: "Respirasi" },
  { code: "J11.1", name: "Influenza dengan Manifestasi Pernapasan", group: "Respirasi" },
  { code: "J20.9", name: "Bronkitis Akut", group: "Respirasi" },
  { code: "J30.4", name: "Rinitis Alergi", group: "THT" },
  { code: "J32.9", name: "Sinusitis Kronis", group: "THT" },
  { code: "J45.9", name: "Asma Bronkial", group: "Respirasi" },
  { code: "R05", name: "Batuk (Cough)", group: "Respirasi" },
  { code: "R06.0", name: "Sesak Napas (Dispnea)", group: "Respirasi" },
  { code: "H61.2", name: "Serumen Prop (Kotoran Telinga Mampet)", group: "THT" },
  { code: "H66.9", name: "Otitis Media (Infeksi Telinga Tengah)", group: "THT" },

  // Infeksi & Demam
  { code: "R50.9", name: "Demam Tidak Spesifik (Febris)", group: "Infeksi" },
  { code: "A01.0", name: "Demam Tifoid (Tipes)", group: "Infeksi" },
  { code: "A90", name: "Demam Dengue (DD)", group: "Infeksi" },
  { code: "A91", name: "Demam Berdarah Dengue (DBD)", group: "Infeksi" },
  { code: "A92.0", name: "Chikungunya", group: "Infeksi" },
  { code: "B01.9", name: "Varisela (Cacar Air)", group: "Infeksi" },
  { code: "B05.9", name: "Morbili (Campak)", group: "Infeksi" },
  { code: "B26.9", name: "Parotitis (Gondongan)", group: "Infeksi" },
  { code: "B34.9", name: "Infeksi Virus Tidak Spesifik", group: "Infeksi" },
  { code: "A09", name: "Diare & Gastroenteritis Akut", group: "Pencernaan" },
  { code: "N39.0", name: "Infeksi Saluran Kemih (ISK)", group: "Infeksi" },

  // Pencernaan & Lambung
  { code: "K29.7", name: "Gastritis (Maag)", group: "Pencernaan" },
  { code: "K21.9", name: "GERD (Penyakit Refluks Asam Lambung)", group: "Pencernaan" },
  { code: "K30", name: "Dispepsia (Nyeri Ulu Hati / Kembung)", group: "Pencernaan" },
  { code: "K59.0", name: "Konstipasi (Sembelit)", group: "Pencernaan" },
  { code: "K64.9", name: "Hemoroid (Wasir / Ambeien)", group: "Pencernaan" },
  { code: "R10.4", name: "Nyeri Perut (Abdominal Pain)", group: "Pencernaan" },
  { code: "R11", name: "Mual dan Muntah (Nausea & Vomiting)", group: "Pencernaan" },
  { code: "K12.0", name: "Stomatitis Aftosa (Sariawan)", group: "Gigi & Mulut" },

  // Gigi & Mulut
  { code: "K02.9", name: "Karies Gigi (Gigi Berlubang)", group: "Gigi & Mulut" },
  { code: "K04.0", name: "Pulpitis (Radang Saraf Gigi)", group: "Gigi & Mulut" },
  { code: "K04.7", name: "Abses Periapikal (Bengkak Gusi / Gigi)", group: "Gigi & Mulut" },
  { code: "K05.0", name: "Gingivitis Akut (Radang Gusi)", group: "Gigi & Mulut" },
  { code: "K08.8", name: "Sakit Gigi (Odontalgia)", group: "Gigi & Mulut" },

  // Mata
  { code: "H10.9", name: "Konjungtivitis (Mata Merah / Belekan)", group: "Mata" },
  { code: "H00.0", name: "Hordeolum (Bintitan)", group: "Mata" },
  { code: "H04.1", name: "Mata Kering / Iritasi Mata", group: "Mata" },
  { code: "H52.1", name: "Miopia (Rabun Jauh)", group: "Mata" },
  { code: "H53.1", name: "Astenopia (Mata Lelah)", group: "Mata" },

  // Metabolik, Kardiovaskular & Kronis
  { code: "I10", name: "Hipertensi Esensial (Darah Tinggi)", group: "Kronis" },
  { code: "I95.9", name: "Hipotensi (Tekanan Darah Rendah)", group: "Kronis" },
  { code: "E11.9", name: "Diabetes Melitus Tipe 2 (Gula Darah Tinggi)", group: "Kronis" },
  { code: "E78.0", name: "Hiperkolesterolemia (Kolesterol Tinggi)", group: "Kronis" },
  { code: "E79.0", name: "Hiperurisemia (Asam Urat Tinggi)", group: "Kronis" },
  { code: "M10.9", name: "Gout Artritis (Radang Sendi Asam Urat)", group: "Kronis" },
  { code: "D50.9", name: "Anemia Defisiensi Besi (Kurang Darah)", group: "Kronis" },
  { code: "E66.9", name: "Obesitas", group: "Metabolik" },
  { code: "E86", name: "Dehidrasi / Kekurangan Cairan", group: "Metabolik" },

  // Muskuloskeletal, Fisioterapi & Saraf
  { code: "M75.0", name: "Frozen Shoulder (Adhesive Capsulitis Bahu)", group: "Fisioterapi" },
  { code: "M54.5", name: "Low Back Pain (Nyeri Punggung Bawah / Pinggang)", group: "Fisioterapi" },
  { code: "M54.2", name: "Servikalgia (Nyeri Leher / Tengkuk)", group: "Fisioterapi" },
  { code: "M17.9", name: "Osteoartritis Lutut (Nyeri Lutut Kronis)", group: "Fisioterapi" },
  { code: "M25.5", name: "Artralgia (Nyeri Sendi)", group: "Fisioterapi" },
  { code: "M79.1", name: "Myalgia (Nyeri Otot / Pegal Badan)", group: "Fisioterapi" },
  { code: "G51.0", name: "Bell's Palsy (Kelumpuhan Saraf Wajah)", group: "Saraf" },
  { code: "G43.9", name: "Migrain", group: "Saraf" },
  { code: "G44.2", name: "Tension-Type Headache (Sakit Kepala Tegang)", group: "Saraf" },
  { code: "R51", name: "Sakit Kepala (Cephalgia)", group: "Saraf" },
  { code: "R42", name: "Vertigo / Pusing Berputar", group: "Saraf" },
  { code: "R53", name: "Malaise & Kelelahan (Lemas / Kecapekan)", group: "Umum" },

  // Kulit & Alergi
  { code: "L50.9", name: "Urtikaria (Biduran / Kaligata)", group: "Kulit" },
  { code: "L23.9", name: "Dermatitis Kontak Alergi", group: "Kulit" },
  { code: "L30.9", name: "Dermatitis / Eksim Tidak Spesifik", group: "Kulit" },
  { code: "L02.9", name: "Abses Kulit / Furunkel (Bisul)", group: "Kulit" },
  { code: "B86", name: "Skabies (Kudis / Gatal Pondok)", group: "Kulit" },
  { code: "B35.9", name: "Tinea / Infeksi Jamur Kulit (Kurap / Panu)", group: "Kulit" },
  { code: "L01.0", name: "Impetigo (Infeksi Kulit Bakteri)", group: "Kulit" },

  // Trauma, Luka & KIA
  { code: "T14.0", name: "Luka Lecet / Memar Superfisial", group: "Trauma" },
  { code: "T14.1", name: "Luka Terbuka / Robek", group: "Trauma" },
  { code: "T30.0", name: "Luka Bakar Ringan", group: "Trauma" },
  { code: "S93.4", name: "Sprain / Keseleo Pergelangan Kaki", group: "Trauma" },
  { code: "N94.6", name: "Dismenore (Nyeri Haid)", group: "KIA" },
  { code: "Z00.0", name: "Pemeriksaan Kesehatan Umum / Kontrol Rutin", group: "Umum" }
];

export function searchIcd10(query = "", limit = 12) {
  const q = String(query || "").trim().toLowerCase();
  if (!q) return ICD10_CATALOG.slice(0, limit);
  const scored = [];
  for (const item of ICD10_CATALOG) {
    const codeL = item.code.toLowerCase();
    const nameL = item.name.toLowerCase();
    const grpL = item.group.toLowerCase();
    let score = 0;
    if (codeL === q) score = 100;
    else if (codeL.startsWith(q)) score = 85;
    else if (nameL.startsWith(q)) score = 70;
    else if (nameL.includes(q)) score = 50;
    else if (grpL.includes(q)) score = 30;
    if (score > 0) scored.push({ item, score });
  }
  scored.sort((a, b) => b.score - a.score || a.item.code.localeCompare(b.item.code));
  return scored.slice(0, limit).map(x => x.item);
}

export const ICD9CM_PROCEDURES = [
  { code: "93.11", name: "Fisioterapi / Latihan Terapi Gerak (ROM)" },
  { code: "93.39", name: "Terapi Fisik Lainnya (Fohoway / Terapi Sinar / TENS)" },
  { code: "99.92", name: "Akupunktur / Akupresur / Totok Punggung (Topung)" },
  { code: "99.99", name: "Terapi Bekam / Thibbun Nabawi GSM" },
  { code: "93.94", name: "Nebulizer / Terapi Inhalasi Pernapasan" },
  { code: "93.57", name: "Perawatan Luka / Ganti Verban / Debridement Ringan" },
  { code: "86.59", name: "Penjahitan Luka (Hecting) Ringan" },
  { code: "90.59", name: "Pengambilan Sampel Darah Kapiler / Cek GCU" },
  { code: "96.51", name: "Irigasi Mata / Gurah Mata" },
  { code: "96.52", name: "Irigasi Telinga / Ekstraksi Serumen" },
  { code: "23.09", name: "Pencabutan Gigi Sederhana" },
  { code: "89.52", name: "Elektrokardiogram (EKG)" },
  { code: "99.29", name: "Pemberian Injeksi / Tindakan Medik Dasar" }
];

export const LOINC_LAB_ITEMS = [
  { code: "2339-0", name: "Gula Darah Sewaktu (GDS)", unit: "mg/dL" },
  { code: "1558-6", name: "Gula Darah Puasa (GDP)", unit: "mg/dL" },
  { code: "1521-4", name: "Gula Darah 2 Jam PP (G2PP)", unit: "mg/dL" },
  { code: "3084-1", name: "Asam Urat (Uric Acid)", unit: "mg/dL" },
  { code: "2093-3", name: "Kolesterol Total", unit: "mg/dL" },
  { code: "2571-8", name: "Trigliserida", unit: "mg/dL" },
  { code: "4548-4", name: "HbA1c", unit: "%" },
  { code: "718-7", name: "Hemoglobin (Hb)", unit: "g/dL" },
  { code: "6690-2", name: "Leukosit (WBC)", unit: "/uL" },
  { code: "777-3", name: "Trombosit (PLT)", unit: "/uL" },
  { code: "5778-6", name: "Urinalisis / Tes Urin", unit: "hasil" },
  { code: "94558-4", name: "Rapid Test / NS1 Dengue", unit: "hasil" }
];

export const KFA_MEDICATION_CATALOG = [
  { kfaCode: "KFA-93001001", namaObat: "Paracetamol 500 mg Tablet", dosis: "500 mg", aturanPakai: "3x1 sesudah makan (bila demam/nyeri)", defaultQty: 10, type: "Obat" },
  { kfaCode: "KFA-93001002", namaObat: "Sanmol Sirup / Paracetamol Anak", dosis: "5 ml", aturanPakai: "3x1 sendok takar sesudah makan", defaultQty: 1, type: "Obat" },
  { kfaCode: "KFA-93001003", namaObat: "Ibuprofen 400 mg Tablet", dosis: "400 mg", aturanPakai: "3x1 sesudah makan", defaultQty: 6, type: "Obat" },
  { kfaCode: "KFA-93002001", namaObat: "Amoxicillin 500 mg Kaplet", dosis: "500 mg", aturanPakai: "3x1 sesudah makan (habiskan)", defaultQty: 10, type: "Obat" },
  { kfaCode: "KFA-93002002", namaObat: "Cefadroxil 500 mg Kapsul", dosis: "500 mg", aturanPakai: "2x1 sesudah makan (habiskan)", defaultQty: 10, type: "Obat" },
  { kfaCode: "KFA-93003001", namaObat: "Antasida Doen Tablet Kunyah", dosis: "1 tab", aturanPakai: "3x1 dikunyah 30 mnt sebelum makan", defaultQty: 10, type: "Obat" },
  { kfaCode: "KFA-93003002", namaObat: "Omeprazole 20 mg Kapsul", dosis: "20 mg", aturanPakai: "2x1 sebelum makan", defaultQty: 10, type: "Obat" },
  { kfaCode: "KFA-93003004", namaObat: "Domperidone 10 mg Tablet", dosis: "10 mg", aturanPakai: "3x1 15 mnt sebelum makan (bila mual)", defaultQty: 6, type: "Obat" },
  { kfaCode: "KFA-93003005", namaObat: "Oralit Sachet", dosis: "1 sachet", aturanPakai: "Larutkan 200 ml air tiap selesai BAB cair", defaultQty: 6, type: "Obat" },
  { kfaCode: "KFA-93003006", namaObat: "Attapulgite 600 mg Tablet", dosis: "2 tab", aturanPakai: "2 tab tiap BAB cair (maks 12 tab/hr)", defaultQty: 10, type: "Obat" },
  { kfaCode: "KFA-93004001", namaObat: "Cetirizine 10 mg Tablet", dosis: "10 mg", aturanPakai: "1x1 malam sebelum tidur", defaultQty: 5, type: "Obat" },
  { kfaCode: "KFA-93004002", namaObat: "CTM 4 mg Tablet", dosis: "4 mg", aturanPakai: "3x1 sesudah makan (menyebabkan kantuk)", defaultQty: 6, type: "Obat" },
  { kfaCode: "KFA-93005001", namaObat: "Ambroxol 30 mg Tablet", dosis: "30 mg", aturanPakai: "3x1 sesudah makan", defaultQty: 10, type: "Obat" },
  { kfaCode: "KFA-93005002", namaObat: "Flucadex Kaplet", dosis: "1 kap", aturanPakai: "3x1 sesudah makan", defaultQty: 6, type: "Obat" },
  { kfaCode: "KFA-93005003", namaObat: "Bodrexin Anak / Flu & Batuk", dosis: "1 tab", aturanPakai: "3x1 sesudah makan", defaultQty: 6, type: "Obat" },
  { kfaCode: "KFA-93005004", namaObat: "Grantusif Kaplet", dosis: "1 kap", aturanPakai: "3x1 sesudah makan", defaultQty: 6, type: "Obat" },
  { kfaCode: "KFA-93005005", namaObat: "Salbutamol 2 mg Tablet", dosis: "2 mg", aturanPakai: "3x1 bila sesak", defaultQty: 6, type: "Obat" },
  { kfaCode: "KFA-93006001", namaObat: "Amlodipine 5 mg Tablet", dosis: "5 mg", aturanPakai: "1x1 pagi hari rutin", defaultQty: 10, type: "Obat" },
  { kfaCode: "KFA-93006002", namaObat: "Metformin 500 mg Tablet", dosis: "500 mg", aturanPakai: "2x1 bersama makan", defaultQty: 14, type: "Obat" },
  { kfaCode: "KFA-93006003", namaObat: "Allopurinol 100 mg Tablet", dosis: "100 mg", aturanPakai: "1x1 sesudah makan", defaultQty: 10, type: "Obat" },
  { kfaCode: "KFA-93007001", namaObat: "Vitamin B Complex Tablet", dosis: "1 tab", aturanPakai: "1x1 sesudah makan pagi", defaultQty: 10, type: "Vitamin" },
  { kfaCode: "KFA-93007002", namaObat: "Vitamin C 500 mg Tablet", dosis: "500 mg", aturanPakai: "1x1 sesudah makan", defaultQty: 10, type: "Vitamin" },
  { kfaCode: "KFA-93008001", namaObat: "Salep Hitam (Ichtyol)", dosis: "Oles", aturanPakai: "Oles tipis 2x sehari pada area bisul", defaultQty: 1, type: "Topikal" },
  { kfaCode: "KFA-93008002", namaObat: "Hydrocortisone 2,5% Krim", dosis: "Oles", aturanPakai: "Oles tipis 2x sehari pada area gatal", defaultQty: 1, type: "Topikal" },
  // Produk Herbal & Thibbun GSM
  { kfaCode: "GSM-HRB-001", namaObat: "Qaf Madu / Madu Manis GSM", dosis: "1 sdm", aturanPakai: "2x1 sdm pagi & malam sebelum tidur", defaultQty: 1, type: "Herbal GSM" },
  { kfaCode: "GSM-HRB-002", namaObat: "Jahe Santri GSM", dosis: "1 seduh", aturanPakai: "Seduh air hangat 2x sehari", defaultQty: 1, type: "Herbal GSM" },
  { kfaCode: "GSM-HRB-003", namaObat: "Gurah Mata GSM", dosis: "1-2 tetes", aturanPakai: "Tetes mata sesuai panduan terapis GSM", defaultQty: 1, type: "Herbal GSM" },
  { kfaCode: "GSM-HRB-004", namaObat: "Minyak Herba Sinergi (MHS)", dosis: "Oles", aturanPakai: "Balur hangat di area nyeri / perut / dada", defaultQty: 1, type: "Herbal GSM" },
  { kfaCode: "GSM-HRB-005", namaObat: "Susu Kambing / Habbatussauda", dosis: "1 gelas / 2 kap", aturanPakai: "2x sehari pagi & sore", defaultQty: 1, type: "Herbal GSM" },
  { kfaCode: "GSM-HRB-006", namaObat: "Herbal Sehat Lambung", dosis: "2 kapsul", aturanPakai: "2x2 kapsul sebelum makan", defaultQty: 1, type: "Herbal GSM" }
];

export function searchKfaMedications(query = "", limit = 10) {
  const q = String(query || "").trim().toLowerCase();
  if (!q) return KFA_MEDICATION_CATALOG.slice(0, limit);
  return KFA_MEDICATION_CATALOG
    .filter(m => m.namaObat.toLowerCase().includes(q) || m.kfaCode.toLowerCase().includes(q) || m.type.toLowerCase().includes(q))
    .slice(0, limit);
}

export const SPECIAL_CARE_TEMPLATES = [
  { type: "gcu", label: "🩸 Cek GCU (Gula, Kolesterol, Asam Urat)", defaultIcd9: "90.59", defaultLoinc: "2339-0", defaultUnit: "mg/dL" },
  { type: "lab", label: "🧪 Cek Lab Darah / Rapid Test", defaultIcd9: "90.59", defaultLoinc: "718-7", defaultUnit: "g/dL" },
  { type: "nebu", label: "💨 Nebulizer / Terapi Inhalasi", defaultIcd9: "93.94", defaultLoinc: "", defaultUnit: "" },
  { type: "luka", label: "🩹 Perawatan Luka / Ganti Verban", defaultIcd9: "93.57", defaultLoinc: "", defaultUnit: "" },
  { type: "fisio", label: "🦴 Fisioterapi GSM (ROM / Rehabilitasi)", defaultIcd9: "93.11", defaultLoinc: "", defaultUnit: "" },
  { type: "bekam", label: "🤲 Bekam / Akupresur / Topung GSM", defaultIcd9: "99.99", defaultLoinc: "", defaultUnit: "" },
  { type: "sinar", label: "⚡ Terapi Sinar / Fohoway GSM", defaultIcd9: "93.39", defaultLoinc: "", defaultUnit: "" },
  { type: "gurah", label: "👁️ Gurah Mata / Irigasi Telinga", defaultIcd9: "96.51", defaultLoinc: "", defaultUnit: "" }
];
