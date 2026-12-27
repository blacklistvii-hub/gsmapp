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
