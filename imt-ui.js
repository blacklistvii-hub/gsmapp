// ===============================================================
// GSM Workspace — Modul Pemeriksaan Antropometri (IMT & TTV)
// Standar Kemenkes RI (Permenkes No. 2/2020 IMT/U 0-18 thn + IMT Dewasa)
// Fitur: Input Manual + Impor Spreadsheet Ketat (Sinkron Rekam Medis)
// ===============================================================

import {
  PONDOK_ROLES,
  CABANG_UNIT_OPTIONS,
  STATUS_PERAN_OPTIONS,
  PERAN_PONDOK_DIVISI_OPTIONS,
  isPengurusStatusPeran,
  inferCabangUnit,
  inferPondokRole,
  inferAshqafUnit,
  inferPatientRole,
  inferStatusPeran,
  inferPeranDivisi
} from "./raker.js?v=95";

// WHO 2006 / Kemenkes RI Permenkes No. 2 Tahun 2020 — BMI-for-Age Balita (0..4 thn)
// Format per usia (tahun): [sdMinus3, sdMinus2, sdPlus1, sdPlus2, sdPlus3]
export const IMTU_UNDER5_BOYS = {
  0: [13.0, 14.0, 19.2, 21.1, 23.0],
  1: [13.4, 14.4, 18.2, 19.8, 21.6],
  2: [12.9, 13.8, 17.3, 18.7, 20.3],
  3: [12.4, 13.4, 16.9, 18.4, 20.0],
  4: [12.1, 13.1, 16.7, 18.2, 19.9]
};

export const IMTU_UNDER5_GIRLS = {
  0: [12.7, 13.7, 18.8, 20.8, 22.9],
  1: [12.7, 13.8, 17.7, 19.4, 21.4],
  2: [12.4, 13.3, 17.0, 18.4, 20.0],
  3: [12.1, 13.1, 16.8, 18.4, 20.0],
  4: [11.8, 12.8, 16.8, 18.5, 20.6]
};

// WHO 2007 / Kemenkes RI Permenkes No. 2 Tahun 2020 — BMI-for-Age (5..18 thn)
// Format per usia: [sdMinus3, sdMinus2, sdPlus1, sdPlus2]
export const IMTU_BOYS = {
  5:  [12.1, 13.0, 16.6, 18.3],
  6:  [12.1, 13.0, 16.8, 18.5],
  7:  [12.3, 13.1, 17.0, 19.0],
  8:  [12.4, 13.3, 17.4, 19.7],
  9:  [12.6, 13.5, 17.9, 20.5],
  10: [12.8, 13.7, 18.5, 21.4],
  11: [13.1, 14.1, 19.2, 22.5],
  12: [13.4, 14.5, 19.9, 23.6],
  13: [13.8, 14.9, 20.8, 24.8],
  14: [14.3, 15.5, 21.8, 25.9],
  15: [14.7, 16.0, 22.7, 27.0],
  16: [15.1, 16.5, 23.5, 27.9],
  17: [15.4, 16.9, 24.3, 28.6],
  18: [15.7, 17.3, 24.9, 29.2]
};

export const IMTU_GIRLS = {
  5:  [11.8, 12.7, 16.9, 18.9],
  6:  [11.7, 12.7, 17.0, 19.2],
  7:  [11.8, 12.7, 17.3, 19.8],
  8:  [11.9, 12.9, 17.7, 20.6],
  9:  [12.1, 13.1, 18.3, 21.5],
  10: [12.4, 13.5, 19.0, 22.6],
  11: [12.7, 13.9, 19.9, 23.7],
  12: [13.2, 14.4, 20.8, 25.0],
  13: [13.6, 14.9, 21.8, 26.2],
  14: [14.0, 15.4, 22.7, 27.3],
  15: [14.4, 15.9, 23.5, 28.2],
  16: [14.6, 16.2, 24.1, 28.9],
  17: [14.7, 16.4, 24.5, 29.3],
  18: [14.7, 16.4, 24.8, 29.5]
};

export const IMT_KELOMPOK_PRESETS = [...PONDOK_ROLES];

// 24 Santri Asli dari D:\Syam Ajmal\Data Pemeriksaan IMT.xlsx (November 2026)
// Sudah dihubungkan ke No. RM resmi & usia hasil pembacaan NIK Direktori Ponpes
export const SEED_IMT_NOV_2026 = [
  { id: "imt-2611-01", date: "2026-11-15", periodType: "bulanan", kelompok: "Ashqaf Putra (Lembar 1)", patientId: "", patientName: "Jafin", gender: "L", ageYears: null, bb: 51, tb: 159.4, lp: 68.6, sistolik: 121, diastolik: 69, nadi: 69, suhu: 35.6 },
  { id: "imt-2611-02", date: "2026-11-15", periodType: "bulanan", kelompok: "Ashqaf Putra (Lembar 1)", patientId: "GSM-RM-080", patientName: "Muhammad Nabil Hunaifi (Nabil)", gender: "L", ageYears: null, bb: 39, tb: 152.3, lp: 61.3, sistolik: 84, diastolik: 64, nadi: 76, suhu: 35.2 },
  { id: "imt-2611-03", date: "2026-11-15", periodType: "bulanan", kelompok: "Ashqaf Putra (Lembar 1)", patientId: "GSM-RM-071", patientName: "Miqdad Ghaffari", gender: "L", ageYears: 16, bb: 70, tb: 167.3, lp: 90.0, sistolik: 116, diastolik: 75, nadi: 71, suhu: 34.3 },
  { id: "imt-2611-04", date: "2026-11-15", periodType: "bulanan", kelompok: "Ashqaf Putra (Lembar 1)", patientId: "GSM-RM-069", patientName: "Rangga Kurniawan", gender: "L", ageYears: 14, bb: 72, tb: 168.4, lp: 86.0, sistolik: 140, diastolik: 71, nadi: 78, suhu: 36.6 },
  { id: "imt-2611-05", date: "2026-11-15", periodType: "bulanan", kelompok: "Ashqaf Putra (Lembar 1)", patientId: "GSM-RM-072", patientName: "Abdul Yunus Ya'Pendi (Yunus)", gender: "L", ageYears: 14, bb: 54, tb: 157.4, lp: 68.3, sistolik: 115, diastolik: 96, nadi: 71, suhu: 35.8 },
  { id: "imt-2611-06", date: "2026-11-15", periodType: "bulanan", kelompok: "Ashqaf Putra (Lembar 1)", patientId: "GSM-RM-054", patientName: "Zulkhairi Pratama (Tama)", gender: "L", ageYears: 14, bb: 56, tb: 150.5, lp: 70.4, sistolik: 110, diastolik: 64, nadi: 88, suhu: 36.5 },
  { id: "imt-2611-07", date: "2026-11-15", periodType: "bulanan", kelompok: "Ashqaf Putra (Lembar 1)", patientId: "GSM-RM-053", patientName: "Nur Hisyam Ar-rofiq (Rofik)", gender: "L", ageYears: 15, bb: 54, tb: 165.1, lp: 75.2, sistolik: 109, diastolik: 79, nadi: 85, suhu: 36.7 },
  { id: "imt-2611-08", date: "2026-11-15", periodType: "bulanan", kelompok: "Ashqaf Putra (Lembar 1)", patientId: "GSM-RM-070", patientName: "Ilham Maulana", gender: "L", ageYears: 13, bb: 55, tb: 161.5, lp: 71.2, sistolik: 115, diastolik: 71, nadi: 56, suhu: 35.4 },
  { id: "imt-2611-09", date: "2026-11-15", periodType: "bulanan", kelompok: "Ashqaf Putra (Lembar 1)", patientId: "GSM-RM-061", patientName: "M. Syawal Ikram (Ikrom)", gender: "L", ageYears: 12, bb: 37, tb: 152.6, lp: 67.2, sistolik: 89, diastolik: 68, nadi: 67, suhu: 33.8 },
  { id: "imt-2611-10", date: "2026-11-15", periodType: "bulanan", kelompok: "Ashqaf Putra (Lembar 1)", patientId: "GSM-RM-077", patientName: "Rafa Royyan Ramadhan (Royan)", gender: "L", ageYears: 13, bb: 61, tb: 157.8, lp: 85.6, sistolik: 111, diastolik: 66, nadi: 75, suhu: 34.9 },
  { id: "imt-2611-11", date: "2026-11-15", periodType: "bulanan", kelompok: "Ashqaf Putra (Lembar 1)", patientId: "GSM-RM-055", patientName: "Asep Akmal Rizq Ramadhan (Asep)", gender: "L", ageYears: 17, bb: 62, tb: 163.0, lp: 72.9, sistolik: 116, diastolik: 65, nadi: 56, suhu: 34.8 },
  { id: "imt-2611-12", date: "2026-11-15", periodType: "bulanan", kelompok: "Ashqaf Putra (Lembar 1)", patientId: "GSM-RM-050", patientName: "Reno Asbullah", gender: "L", ageYears: 14, bb: 52, tb: 163.6, lp: 70.9, sistolik: 123, diastolik: 63, nadi: 48, suhu: 34.7 },
  { id: "imt-2611-13", date: "2026-11-15", periodType: "bulanan", kelompok: "Ashqaf Putra (Lembar 1)", patientId: "GSM-RM-079", patientName: "Muhammad Fauzan Adhim (Fauzan)", gender: "L", ageYears: 17, bb: 75, tb: 163.3, lp: 91.2, sistolik: 125, diastolik: 85, nadi: 75, suhu: 36.1 },
  { id: "imt-2611-14", date: "2026-11-15", periodType: "bulanan", kelompok: "Ashqaf Junior (Lembar 2)", patientId: "GSM-2601-02", patientName: "Muhammad Al Fatih (Fatih)", gender: "L", ageYears: 10, bb: 25, tb: 124.0, lp: 56.2, sistolik: 101, diastolik: 53, nadi: 96, suhu: 36.1 },
  { id: "imt-2611-15", date: "2026-11-15", periodType: "bulanan", kelompok: "Ashqaf Junior (Lembar 2)", patientId: "", patientName: "Rikza", gender: "L", ageYears: null, bb: 40, tb: 142.1, lp: 69.2, sistolik: 103, diastolik: 62, nadi: 82, suhu: 35.3 },
  { id: "imt-2611-16", date: "2026-11-15", periodType: "bulanan", kelompok: "Ashqaf Junior (Lembar 2)", patientId: "GSM-RM-084", patientName: "Supianto", gender: "L", ageYears: null, bb: 39, tb: 153.9, lp: 63.4, sistolik: 111, diastolik: 63, nadi: 91, suhu: 36.6 },
  { id: "imt-2611-17", date: "2026-11-15", periodType: "bulanan", kelompok: "Ashqaf Junior (Lembar 2)", patientId: "GSM-RM-082", patientName: "Barkah Fajar Sya'ban (Barka)", gender: "L", ageYears: null, bb: 40, tb: 142.2, lp: 70.1, sistolik: 120, diastolik: 92, nadi: 44, suhu: 35.7 },
  { id: "imt-2611-18", date: "2026-11-15", periodType: "bulanan", kelompok: "Cheng Ho", patientId: "GSM-RM-074", patientName: "Muh. Alif Zamzami (Alif. Z)", gender: "L", ageYears: 13, bb: 46, tb: 158.0, lp: 68.9, sistolik: 119, diastolik: 66, nadi: 96, suhu: 35.9 },
  { id: "imt-2611-19", date: "2026-11-15", periodType: "bulanan", kelompok: "Cheng Ho", patientId: "GSM-RM-067", patientName: "Alfino Fahriza (Fino)", gender: "L", ageYears: 14, bb: 40, tb: 148.5, lp: 68.0, sistolik: 155, diastolik: 65, nadi: 65, suhu: 36.6 },
  { id: "imt-2611-20", date: "2026-11-15", periodType: "bulanan", kelompok: "Cheng Ho", patientId: "", patientName: "Omar", gender: "L", ageYears: null, bb: 32, tb: 127.0, lp: 65.2, sistolik: 104, diastolik: 69, nadi: 76, suhu: 36.0 },
  { id: "imt-2611-21", date: "2026-11-15", periodType: "bulanan", kelompok: "Cheng Ho", patientId: "GSM-RM-056", patientName: "M. Abidzar Al-Ghifari (Abidzar)", gender: "L", ageYears: 13, bb: 40, tb: 157.9, lp: 68.5, sistolik: 106, diastolik: 71, nadi: 91, suhu: 36.3 },
  { id: "imt-2611-22", date: "2026-11-15", periodType: "bulanan", kelompok: "Cheng Ho", patientId: "GSM-RM-068", patientName: "Muhammad Fikri Ali (Fikri)", gender: "L", ageYears: 14, bb: 51, tb: 163.0, lp: 85.0, sistolik: 115, diastolik: 78, nadi: 56, suhu: 36.2 },
  { id: "imt-2611-23", date: "2026-11-15", periodType: "bulanan", kelompok: "Cheng Ho", patientId: "GSM-RM-083", patientName: "Arsyad Assidiq", gender: "L", ageYears: null, bb: 36, tb: 141.0, lp: 67.8, sistolik: 108, diastolik: 75, nadi: 69, suhu: 35.6 },
  { id: "imt-2611-24", date: "2026-11-15", periodType: "bulanan", kelompok: "Cheng Ho", patientId: "GSM-RM-064", patientName: "Muhammad Rezaldy", gender: "L", ageYears: 15, bb: 40.3, tb: 154.1, lp: 71.7, sistolik: 111, diastolik: 63, nadi: 85, suhu: 34.8 }
];

// ==================== PURE CLINICAL ENGINE ====================

function getLocalTodayIsoImt() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function parseDecimalInput(raw) {
  const s = String(raw ?? "").trim().replace(",", ".");
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : NaN;
}

function isPediatricKelompok(kelompok) {
  return /^(ashqaf|ashqaf\s+cheng\s*ho|ashqaf\s+mill?enial|ashqaf\s+junior|maryam\s+kids|baby\s+tahfidz|auladul|cheng\s*ho|madrasah)/i.test(String(kelompok || "").trim());
}

export function decodeNikDob(nik) {
  const s = String(nik || "").replace(/\D/g, "");
  if (s.length !== 16) return null;
  let dd = parseInt(s.slice(6, 8), 10);
  const mm = parseInt(s.slice(8, 10), 10);
  const yy = parseInt(s.slice(10, 12), 10);
  let gender = "L";
  if (dd > 40) { dd -= 40; gender = "P"; }
  if (dd < 1 || dd > 31 || mm < 1 || mm > 12) return null;
  const curYy = new Date().getFullYear() % 100;
  const yyyy = yy <= curYy ? 2000 + yy : 1900 + yy;
  return {
    dob: `${yyyy}-${String(mm).padStart(2, "0")}-${String(dd).padStart(2, "0")}`,
    gender
  };
}

export function calcAgeYears(dobIso, refIso) {
  if (!dobIso || typeof dobIso !== "string" || dobIso.length < 10) return null;
  const [by, bm, bd] = dobIso.slice(0, 10).split("-").map(Number);
  if (!by || !bm || !bd) return null;
  const ref = (refIso && refIso.length >= 10) ? refIso : getLocalTodayIsoImt();
  const [ry, rm, rd] = ref.slice(0, 10).split("-").map(Number);
  let age = ry - by;
  if (rm < bm || (rm === bm && rd < bd)) age -= 1;
  if (age < 0 || age > 120) return null;
  return age;
}

export function resolvePatientAgeYears(patient, refDateIso) {
  if (!patient) return null;
  const dob = patient.biodata?.tanggalLahir || decodeNikDob(patient.biodata?.nik)?.dob || null;
  return calcAgeYears(dob, refDateIso);
}

export function computeImtRaw(bbKg, tbCm) {
  const bb = Number(bbKg);
  const tb = Number(tbCm);
  if (!Number.isFinite(bb) || !Number.isFinite(tb) || bb <= 0 || tb <= 0) return null;
  const m = tb / 100;
  return bb / (m * m);
}

export function computeImtScore(bbKg, tbCm) {
  const raw = computeImtRaw(bbKg, tbCm);
  if (raw == null) return null;
  return Math.round(raw * 10) / 10;
}

/**
 * Klasifikasi IMT sesuai Standar Kemenkes RI (Permenkes No. 2 Tahun 2020):
 * - Usia 0..4 tahun (Balita / Baby Tahfidz): IMT/U Balita WHO 2006 / Kemenkes RI
 * - Usia 5..18 tahun: IMT/U Anak & Remaja WHO 2007 / Kemenkes RI
 * - Usia >= 19 tahun: IMT Dewasa Kemenkes RI
 * - Usia kosong pada kelompok santri anak: ditandai "Usia Belum Diisi" agar tidak keliru memakai batas dewasa!
 */
export function classifyImt({ bb, tb, gender = "L", ageYears = null, kelompok = "" }) {
  const rawImt = computeImtRaw(bb, tb);
  if (rawImt == null) {
    return { imt: null, category: "-", tone: "neutral", standardUsed: "IMT Dewasa", detail: "" };
  }
  const imt = Math.round(rawImt * 10) / 10;
  const ageInt = (ageYears != null && ageYears !== "" && Number.isFinite(Number(ageYears)))
    ? Math.max(0, Math.min(120, Math.round(Number(ageYears))))
    : null;

  if (ageInt != null && ageInt >= 0 && ageInt <= 4) {
    const tbl = gender === "P" ? IMTU_UNDER5_GIRLS : IMTU_UNDER5_BOYS;
    const [sdM3, sdM2, sdP1, sdP2, sdP3] = tbl[ageInt];
    let category = "Gizi Baik (Normal)";
    let tone = "normal";
    if (rawImt < sdM3) { category = "Gizi Buruk"; tone = "danger"; }
    else if (rawImt < sdM2) { category = "Gizi Kurang"; tone = "under"; }
    else if (rawImt <= sdP1) { category = "Gizi Baik (Normal)"; tone = "normal"; }
    else if (rawImt <= sdP2) { category = "Berisiko Gizi Lebih"; tone = "over"; }
    else if (rawImt <= sdP3) { category = "Gizi Lebih"; tone = "over"; }
    else { category = "Obesitas"; tone = "obese"; }
    return {
      imt,
      category,
      tone,
      standardUsed: "IMT/U (0-4 thn)",
      detail: `Rentang normal balita usia ${ageInt} thn (${gender === "P" ? "P" : "L"}): ${sdM2.toFixed(1)}–${sdP1.toFixed(1)}`
    };
  }

  if (ageInt != null && ageInt >= 5 && ageInt <= 18) {
    const tbl = gender === "P" ? IMTU_GIRLS : IMTU_BOYS;
    const [sdM3, sdM2, sdP1, sdP2] = tbl[ageInt];
    let category = "Gizi Baik (Normal)";
    let tone = "normal";
    if (rawImt < sdM3) { category = "Gizi Buruk"; tone = "danger"; }
    else if (rawImt < sdM2) { category = "Gizi Kurang"; tone = "under"; }
    else if (rawImt <= sdP1) { category = "Gizi Baik (Normal)"; tone = "normal"; }
    else if (rawImt <= sdP2) { category = "Gizi Lebih"; tone = "over"; }
    else { category = "Obesitas"; tone = "obese"; }
    return {
      imt,
      category,
      tone,
      standardUsed: "IMT/U (5-18 thn)",
      detail: `Rentang normal usia ${ageInt} thn (${gender === "P" ? "P" : "L"}): ${sdM2.toFixed(1)}–${sdP1.toFixed(1)}`
    };
  }

  if (ageInt == null && isPediatricKelompok(kelompok)) {
    return {
      imt,
      category: "Usia Belum Diisi",
      tone: "neutral",
      standardUsed: "Menunggu Usia",
      detail: "Lengkapi TTL/NIK atau isi Usia (thn) agar kategori IMT/U anak tidak keliru memakai standar dewasa."
    };
  }

  let category = "Normal";
  let tone = "normal";
  if (rawImt < 18.5) { category = "Kurus"; tone = "under"; }
  else if (rawImt <= 25.0) { category = "Normal"; tone = "normal"; }
  else if (rawImt <= 27.0) { category = "Gemuk"; tone = "over"; }
  else { category = "Obesitas"; tone = "obese"; }
  return {
    imt,
    category,
    tone,
    standardUsed: "IMT Dewasa",
    detail: ageInt == null
      ? "Usia belum diisi — sementara memakai acuan dewasa Kemenkes RI (18,5–25,0)"
      : "Rentang normal dewasa Kemenkes RI: 18,5–25,0"
  };
}

export function evaluateImtFlags(rec) {
  const flags = [];
  const sis = rec.sistolik != null ? Number(rec.sistolik) : null;
  const dia = rec.diastolik != null ? Number(rec.diastolik) : null;
  const nadi = rec.nadi != null ? Number(rec.nadi) : null;
  const lp = rec.lp != null ? Number(rec.lp) : null;
  const suhu = rec.suhu != null ? Number(rec.suhu) : null;
  const age = rec.ageYears != null ? Number(rec.ageYears) : null;
  const gender = rec.gender === "P" ? "P" : "L";

  if ((sis != null && sis >= 140) || (dia != null && dia >= 90)) {
    flags.push(`Tensi Tinggi (${sis ?? "?"}/${dia ?? "?"} mmHg) — Cek Ulang`);
  } else if (age != null && age < 15 && ((sis != null && sis >= 130) || (dia != null && dia >= 85))) {
    flags.push(`Tensi Agak Tinggi utk Usia ${age} thn (${sis ?? "?"}/${dia ?? "?"})`);
  } else if ((sis != null && sis < 90) || (dia != null && dia < 55)) {
    flags.push(`Tensi Rendah (${sis ?? "?"}/${dia ?? "?"} mmHg)`);
  }

  if (nadi != null) {
    if (nadi < 55) flags.push(`Nadi Lambat (${nadi} bpm) — Konfirmasi Manual`);
    else if ((age != null && age < 12 && nadi >= 115) || ((age == null || age >= 12) && nadi >= 100)) {
      flags.push(`Nadi Cepat (${nadi} bpm) — Observasi`);
    }
  }

  if (lp != null) {
    const lpLimit = gender === "P" ? 80 : 90;
    if (lp >= lpLimit) flags.push(`Lingkar Perut ≥${lpLimit} cm (${lp} cm)`);
  }

  if (suhu != null) {
    if (suhu >= 37.8) flags.push(`Suhu Hangat/Demam (${suhu}°C)`);
    else if (suhu < 35.0) flags.push(`Suhu <35°C (${suhu}°C — Cek Ulang/Efek AC)`);
  }

  return flags;
}

export function buildAutoConclusion(rec, prevRec, sickSummary) {
  const parts = [];
  const cat = rec.imtCategory || "";
  if (/Menunggu TB/i.test(cat) || rec.imt == null) {
    parts.push("Berat badan & tanda vital telah tercatat; pengukuran tinggi badan (TB) akan dilengkapi pada pengecekan berikutnya untuk menghitung kategori IMT lengkap.");
  } else if (/Usia Belum Diisi/i.test(cat)) {
    parts.push("Berat badan, tinggi badan, dan nilai IMT telah tercatat; mohon lengkapi tanggal lahir/usia Ananda agar klasifikasi IMT/U anak dapat ditentukan secara akurat.");
  } else if (/Gizi Baik|Normal/i.test(cat)) {
    parts.push("Pertumbuhan dan status gizi Ananda berada dalam kategori *baik/normal*. Pertahankan pola makan seimbang, cukup minum air putih, dan istirahat teratur.");
  } else if (/Gizi Buruk|Gizi Kurang|Kurus/i.test(cat)) {
    parts.push("Berat badan Ananda masih di bawah rentang ideal. Disarankan menambah asupan protein (telur, ikan, ayam, susu/kacang-kacangan), makan teratur 3× sehari + camilan bergizi, serta pantau kenaikan BB bulan depan.");
  } else if (/Obesitas/i.test(cat)) {
    parts.push("Status gizi berada di kategori *Obesitas*. Disarankan mengurangi minuman manis, gorengan, dan camilan berlebih, memperbanyak sayur/buah, serta rutin olahraga fisik minimal 30 menit/hari.");
  } else if (/Berisiko Gizi Lebih|Gizi Lebih|Gemuk/i.test(cat)) {
    parts.push("Berat badan Ananda mulai memasuki kategori *Gizi Lebih*. Perlu pengaturan porsi karbohidrat/gula, perbanyak sayur & buah, serta aktif berolahraga agar kembali ke rentang ideal.");
  }

  // Filter clinical flags (skip AC artifact from worrying parents, mention only actionable ones)
  const importantFlags = (rec.flags || []).filter(f => !/Efek AC/i.test(f));
  if (importantFlags.length > 0) {
    const shortAdvice = [];
    if (importantFlags.some(f => /Tensi Tinggi|Tensi Agak Tinggi/i.test(f))) {
      shortAdvice.push("tekanan darah terpantau agak tinggi (akan dicek ulang Tim GSM dalam kondisi rileks)");
    }
    if (importantFlags.some(f => /Tensi Rendah/i.test(f))) {
      shortAdvice.push("tekanan darah cenderung rendah (anjuran cukup cairan & istirahat)");
    }
    if (importantFlags.some(f => /Nadi Lambat/i.test(f))) {
      shortAdvice.push("denyut nadi rendah saat pengukuran (dijadwalkan cek ulang manual)");
    }
    if (importantFlags.some(f => /Lingkar Perut/i.test(f))) {
      shortAdvice.push("lingkar perut di atas batas ideal (perlu aktif gerak & kurangi gula/lemak)");
    }
    if (importantFlags.some(f => /Demam/i.test(f))) {
      shortAdvice.push("suhu tubuh terpantau hangat dan dalam observasi Tim GSM");
    }
    if (shortAdvice.length > 0) {
      parts.push(`Catatan khusus pemeriksaan: ${shortAdvice.join("; ")}.`);
    }
  }

  if (prevRec && prevRec.bb != null && rec.bb != null) {
    const diffBb = Math.round((Number(rec.bb) - Number(prevRec.bb)) * 10) / 10;
    if (diffBb > 0) parts.push(`Tren BB naik +${diffBb.toString().replace(".", ",")} kg dibanding pemeriksaan sebelumnya (${prevRec.bb} kg).`);
    else if (diffBb < 0) parts.push(`Tren BB turun ${diffBb.toString().replace(".", ",")} kg dibanding pemeriksaan sebelumnya (${prevRec.bb} kg).`);
  }

  if (sickSummary && sickSummary.episodes > 0) {
    parts.push(`Terkait riwayat ${sickSummary.episodes}× keluhan sakit bulan ini, Ananda tetap dalam pengawasan pemulihan Tim GSM.`);
  }

  if (rec.note && rec.note.trim()) {
    parts.push(`Catatan petugas: ${rec.note.trim()}`);
  }

  return parts.join(" ");
}

function fmtNumId(v) {
  if (v == null || v === "") return "-";
  return String(v).replace(".", ",");
}

function fmtMonthLabel(monthId) {
  if (!monthId || monthId === "ALL") return "Semua Periode";
  const months = [
    "Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember"
  ];
  const [y, m] = String(monthId).split("-").map(Number);
  return `${months[(m || 1) - 1] || m} ${y || ""}`.trim();
}

function fmtDateId(iso) {
  if (!iso || iso.length < 10) return "-";
  const months = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return `${d} ${months[(m || 1) - 1] || m} ${y}`;
}

export function normalizeWaPhone(hp) {
  let digits = String(hp || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("0")) digits = "62" + digits.slice(1);
  else if (digits.startsWith("8")) digits = "62" + digits;
  return digits.length >= 10 ? digits : "";
}

/**
 * Menyusun pesan WhatsApp siap kirim ke Orang Tua/Wali per santri.
 * formatMode: 'bulanan' (Rapor Lengkap Awal Bulan) | 'pekanan' (Update Pekanan Ringkas)
 */
export function buildParentWaReport(rec, prevRec, sickSummary, formatMode = "bulanan") {
  const monthLabel = fmtMonthLabel(rec.monthId || (rec.date || "").slice(0, 7));
  const dateLabel = fmtDateId(rec.date);
  const tdStr = (rec.sistolik && rec.diastolik) ? `${rec.sistolik}/${rec.diastolik} mmHg` : "-";
  const djStr = rec.nadi != null ? `${rec.nadi} bpm` : "-";
  const suhuStr = rec.suhu != null ? `${fmtNumId(rec.suhu)}°C${rec.suhu < 35 ? " (ruang AC)" : ""}` : "-";
  const lpStr = rec.lp != null ? `${fmtNumId(rec.lp)} cm` : "-";
  const ageStr = rec.ageYears != null ? `${rec.ageYears} tahun` : "-";
  const bbDiffStr = (prevRec && prevRec.bb != null)
    ? (() => {
        const d = Math.round((Number(rec.bb) - Number(prevRec.bb)) * 10) / 10;
        const sign = d > 0 ? "+" : "";
        return ` _(sebelumnya ${fmtNumId(prevRec.bb)} kg, ${sign}${fmtNumId(d)} kg)_`;
      })()
    : "";
  const tbDiffStr = (prevRec && prevRec.tb != null && Number(rec.tb) > Number(prevRec.tb))
    ? ` _(+${fmtNumId(Math.round((Number(rec.tb) - Number(prevRec.tb)) * 10) / 10)} cm)_`
    : "";

  const conclusion = buildAutoConclusion(rec, prevRec, sickSummary);
  const sickLine = sickSummary?.summaryText || "Alhamdulillah tidak tercatat keluhan sakit selama bulan ini.";

  if (formatMode === "pekanan") {
    return [
      "*UPDATE PEKANAN KESEHATAN & IMT SANTRI*",
      "*Griya Sehat Maryam — Ashqaf & Maryam College*",
      `Tanggal Cek: ${dateLabel}`,
      "",
      "Assalamu'alaikum Wr. Wb.",
      `Yth. Orang Tua / Wali Ananda *${rec.patientName}*`,
      `Kategori: ${rec.kelompok || "-"}${rec.rmDivisi ? ` (${rec.rmDivisi})` : ""}${rec.ageYears != null ? ` • Usia: ${ageStr}` : ""}`,
      "",
      `• *Berat / Tinggi Badan:* ${fmtNumId(rec.bb)} kg${bbDiffStr} / ${rec.tb != null ? `${fmtNumId(rec.tb)} cm${tbDiffStr}` : "Belum diukur"}`,
      `• *Nilai IMT:* ${rec.imt != null ? `${fmtNumId(rec.imt)} — *${rec.imtCategory}* _(${rec.standardUsed})_` : "*Menunggu pengukuran TB*"}`,
      `• *Lingkar Perut:* ${lpStr}`,
      `• *TTV:* Tensi ${tdStr} | Nadi ${djStr} | Suhu ${suhuStr}`,
      `• *Catatan GSM:* ${conclusion}`,
      "",
      "Mohon doa agar Ananda senantiasa sehat, semangat belajar, dan terjaga imunitasnya 🌿",
      "_Tim Griya Sehat Maryam (GSM)_"
    ].join("\n");
  }

  return [
    "*RAPOR KESEHATAN BULANAN SANTRI*",
    "*Griya Sehat Maryam — Ashqaf & Maryam College*",
    `Periode: ${monthLabel} (Cek: ${dateLabel})`,
    "",
    "Assalamu'alaikum Wr. Wb.",
    `Yth. Orang Tua / Wali dari Ananda *${rec.patientName}*`,
    `Kategori: ${rec.kelompok || "-"}${rec.rmDivisi ? ` (${rec.rmDivisi})` : ""}${rec.ageYears != null ? ` • Usia: ${ageStr}` : ""}${rec.patientId ? ` • No. RM: ${rec.patientId}` : ""}`,
    "",
    "*1. PERTUMBUHAN & STATUS GIZI (IMT)*",
    `• Berat Badan (BB): ${fmtNumId(rec.bb)} kg${bbDiffStr}`,
    `• Tinggi Badan (TB): ${rec.tb != null ? `${fmtNumId(rec.tb)} cm${tbDiffStr}` : "Belum diukur"}`,
    `• Lingkar Perut (LP): ${lpStr}`,
    `• Nilai IMT: ${rec.imt != null ? `*${fmtNumId(rec.imt)}* — *${rec.imtCategory}*` : "*Menunggu pengukuran TB*"}`,
    `  _(Acuan: Kemenkes RI — ${rec.standardUsed})_`,
    "",
    "*2. TANDA-TANDA VITAL (TTV)*",
    `• Tekanan Darah: ${tdStr}`,
    `• Denyut Jantung: ${djStr}`,
    `• Suhu Badan: ${suhuStr}`,
    "",
    "*3. RIWAYAT KESEHATAN BULAN INI*",
    `• ${sickLine}`,
    "",
    "*4. KESIMPULAN & SARAN TIM GSM*",
    `• ${conclusion}`,
    "",
    "Semoga Ananda senantiasa diberikan kesehatan, kekuatan, dan keberkahan dalam menuntut ilmu. Aamiin 🤲",
    "_Hormat kami, Tim Griya Sehat Maryam (GSM)_"
  ].join("\n");
}

/**
 * Deteksi bulan & tahun dari nama sheet Excel (mis. "DESEMBER 2026", "JAN 2026", "November. Cheng Ho.")
 */
export function inferIsoDateFromSheetName(sheetName, fallbackIso = "") {
  const s = String(sheetName || "").toLowerCase();
  const months = [
    ["januari", "jan"], ["februari", "feb"], ["maret", "mar"], ["april", "apr"],
    ["mei", "may"], ["juni", "jun"], ["juli", "jul"], ["agustus", "agt", "ags", "agts", "aug"],
    ["september", "sept", "sep"], ["oktober", "okt", "oct"], ["november", "nov"], ["desember", "des", "dec"]
  ];
  let mIdx = -1;
  for (let i = 0; i < months.length; i++) {
    if (months[i].some(tok => new RegExp(`\\b${tok}\\b`, "i").test(s))) {
      mIdx = i + 1;
      break;
    }
  }
  if (mIdx < 1) return fallbackIso;
  const ym = s.match(/\b(202\d)\b/);
  const year = ym ? ym[1] : (fallbackIso && fallbackIso.length >= 4 ? fallbackIso.slice(0, 4) : String(new Date().getFullYear()));
  const mm = String(mIdx).padStart(2, "0");
  // If fallbackIso is already in the same YYYY-MM, keep its day; otherwise use day 15
  if (fallbackIso && fallbackIso.startsWith(`${year}-${mm}-`)) return fallbackIso;
  return `${year}-${mm}-15`;
}

/**
 * Parser 2D rows dari Sheet Excel (.xlsx/.xls via SheetJS) maupun CSV/TSV:
 * Otomatis mengenali kolom:
 * - No. RM / RM, Nama, Kelompok/Divisi
 * - TD (Tensi Darah), DJ (Detak Jantung / Nadi), TB (Tinggi Badan), BB (Berat Badan), LP (Lingkar Perut), SB (Suhu Badan)
 * Otomatis membersihkan satuan ("55,6 Kg", "85 /s", "63 cm", "36,7 c", "35°c") & melewati baris kosong.
 */
export function parseImtSheetRows(matrix2D, defaultKelompok = "Ashqaf", defaultGender = "L") {
  const parsed = [];
  const skippedRows = [];
  const rows2D = Array.isArray(matrix2D) ? matrix2D : [];

  const toNum = (v) => {
    const raw = String(v ?? "").trim();
    if (!raw || raw === "-" || /^n\/?a$/i.test(raw)) return null;
    // Extract first numeric token (handles "55,6 Kg", "85 /s", "36,7 c", "35°c", "63 cm")
    const m = raw.match(/-?\d+(?:[.,]\d+)?/);
    if (!m) return null;
    const n = Number(m[0].replace(",", "."));
    return Number.isFinite(n) ? n : null;
  };
  const parseTd = (v) => {
    const raw = String(v ?? "").trim();
    if (!raw || raw === "-") return { sistolik: null, diastolik: null, warning: "" };
    const m = raw.match(/(\d{2,3})\s*[/\\-]\s*(\d{2,3})/);
    if (!m) return { sistolik: null, diastolik: null, warning: "" };
    const sVal = parseInt(m[1], 10);
    const dVal = parseInt(m[2], 10);
    if (!(sVal > dVal)) {
      return { sistolik: null, diastolik: null, warning: `TD terbalik (${sVal}/${dVal})` };
    }
    return { sistolik: sVal, diastolik: dVal, warning: "" };
  };

  const detectHeaderMap = (cols) => {
    const map = {};
    cols.forEach((c, idx) => {
      const h = String(c ?? "")
        .toLowerCase()
        .replace(/\b([a-z])\.([a-z])\b/g, "$1$2") // normalize T.D -> td, B.B -> bb, L.P -> lp, S.B -> sb, D.J -> dj, T.B -> tb
        .replace(/[^a-z0-9\s/]/g, " ")
        .replace(/\s+/g, " ")
        .trim();
      if (!h) return;
      if (map.rm == null && /^(no\s*rm|rm|kode\s*rm|id\s*rm)$/.test(h)) map.rm = idx;
      else if (map.nama == null && (/\bnama\b/.test(h) || /^(santri|pasien)$/.test(h))) map.nama = idx;
      else if (map.kelompok == null && /kelompok|unit|divisi|kelas|lembar/.test(h)) map.kelompok = idx;
      else if (map.td == null && (/\btd\b/.test(h) || /tensi|tekanan\s*darah|\bbp\b/.test(h))) map.td = idx;
      else if (map.sistolik == null && /sistol/.test(h)) map.sistolik = idx;
      else if (map.diastolik == null && /diastol/.test(h)) map.diastolik = idx;
      else if (map.dj == null && (/\bdj\b/.test(h) || /detak|jantung|nadi|\bhr\b|bpm/.test(h))) map.dj = idx;
      else if (map.bb == null && (/\bbb\b/.test(h) || /berat/.test(h))) map.bb = idx;
      else if (map.tb == null && (/\btb\b/.test(h) || /tinggi/.test(h))) map.tb = idx;
      else if (map.lp == null && (/\blp\b/.test(h) || /lingkar\s*perut|l\s*perut|\bperut\b/.test(h))) map.lp = idx;
      else if (map.sb == null && (/\bsb\b/.test(h) || /suhu|temp/.test(h))) map.sb = idx;
    });
    const metricCount = ["td", "dj", "bb", "tb", "lp", "sb"].filter(k => map[k] != null).length;
    return (map.nama != null && metricCount >= 2) ? map : null;
  };

  let colMap = null;
  let startIdx = 0;
  for (let i = 0; i < Math.min(20, rows2D.length); i++) {
    const hm = detectHeaderMap(rows2D[i] || []);
    if (hm) {
      colMap = hm;
      startIdx = i + 1;
      break;
    }
  }

  for (let rIdx = startIdx; rIdx < rows2D.length; rIdx++) {
    const rawCols = (rows2D[rIdx] || []).map(c => String(c ?? "").trim());
    const nonEmptyCount = rawCols.filter(Boolean).length;
    if (nonEmptyCount < 2) continue;

    // Re-check if another header row appears mid-sheet
    const midHeader = detectHeaderMap(rawCols);
    if (midHeader) { colMap = midHeader; continue; }

    const firstJoined = rawCols.slice(0, 3).join(" ").trim();
    if (/^(no\.?\s*$|nama\b|rata|total\b|jumlah\b|data pemeriksaan|rekapitulasi|laporan data|catatan|antropometri|ringkasan|kategori imt)/i.test(firstJoined)) {
      continue;
    }

    let rmRaw = "";
    let kelompok = defaultKelompok;
    let nama = "";
    let tdRaw = "";
    let sisExplicit = null;
    let diaExplicit = null;
    let dj = null;
    let bb = null;
    let tb = null;
    let lp = null;
    let sb = null;

    if (colMap) {
      if (colMap.rm != null) rmRaw = rawCols[colMap.rm] || "";
      nama = rawCols[colMap.nama] || "";
      if (colMap.kelompok != null && rawCols[colMap.kelompok]) kelompok = rawCols[colMap.kelompok];
      if (colMap.td != null) tdRaw = rawCols[colMap.td] || "";
      if (colMap.sistolik != null) sisExplicit = toNum(rawCols[colMap.sistolik]);
      if (colMap.diastolik != null) diaExplicit = toNum(rawCols[colMap.diastolik]);
      if (colMap.dj != null) dj = toNum(rawCols[colMap.dj]);
      if (colMap.bb != null) bb = toNum(rawCols[colMap.bb]);
      if (colMap.tb != null) tb = toNum(rawCols[colMap.tb]);
      if (colMap.lp != null) lp = toNum(rawCols[colMap.lp]);
      if (colMap.sb != null) sb = toNum(rawCols[colMap.sb]);
    } else if (/^\d+$/.test(rawCols[0]) && rawCols.length >= 9 && /\d+\s*\/\s*\d+/.test(rawCols[3])) {
      kelompok = rawCols[1] || defaultKelompok;
      nama = rawCols[2];
      tdRaw = rawCols[3];
      dj = toNum(rawCols[4]);
      bb = toNum(rawCols[5]);
      tb = toNum(rawCols[6]);
      lp = toNum(rawCols[7]);
      sb = toNum(rawCols[8]);
    } else if (/^\d+$/.test(rawCols[0]) && rawCols.length >= 6 && /\d+\s*\/\s*\d+/.test(rawCols[2])) {
      nama = rawCols[1];
      tdRaw = rawCols[2];
      dj = toNum(rawCols[3]);
      bb = toNum(rawCols[4]);
      tb = toNum(rawCols[5]);
      lp = rawCols[6] != null ? toNum(rawCols[6]) : null;
      sb = rawCols[7] != null ? toNum(rawCols[7]) : null;
    } else if (rawCols.length >= 5 && /\d+\s*\/\s*\d+/.test(rawCols[1])) {
      nama = rawCols[0];
      tdRaw = rawCols[1];
      dj = toNum(rawCols[2]);
      bb = toNum(rawCols[3]);
      tb = toNum(rawCols[4]);
      lp = rawCols[5] != null ? toNum(rawCols[5]) : null;
      sb = rawCols[6] != null ? toNum(rawCols[6]) : null;
    } else {
      const start = /^\d+$/.test(rawCols[0]) ? 1 : 0;
      nama = rawCols[start] || "";
      bb = toNum(rawCols[start + 1]);
      tb = toNum(rawCols[start + 2]);
      lp = rawCols[start + 3] != null ? toNum(rawCols[start + 3]) : null;
      if (rawCols[start + 4] && /\//.test(rawCols[start + 4])) tdRaw = rawCols[start + 4];
      dj = rawCols[start + 5] != null ? toNum(rawCols[start + 5]) : null;
      sb = rawCols[start + 6] != null ? toNum(rawCols[start + 6]) : null;
    }

    if (!nama || /^\d+$/.test(nama)) continue;

    // Silently skip unmeasured rows (name listed in Excel roster, but all measurement cells empty!)
    const hasAnyMetric = Boolean(tdRaw || sisExplicit != null || dj != null || bb != null || tb != null || lp != null || sb != null);
    if (!hasAnyMetric) continue;

    if (bb == null || bb < 2 || bb > 300) {
      skippedRows.push({ line: `${nama} (BB: ${bb ?? "kosong"})`, reason: "BB kosong / di luar 2–300 kg" });
      continue;
    }
    if (tb != null && (tb < 40 || tb > 250)) {
      skippedRows.push({ line: `${nama} (TB: ${tb})`, reason: `TB ${tb} cm di luar 40–250 cm` });
      continue;
    }

    const td = tdRaw
      ? parseTd(tdRaw)
      : (sisExplicit != null && diaExplicit != null
          ? (sisExplicit > diaExplicit ? { sistolik: Math.round(sisExplicit), diastolik: Math.round(diaExplicit), warning: "" } : { sistolik: null, diastolik: null, warning: `TD terbalik (${sisExplicit}/${diaExplicit})` })
          : { sistolik: null, diastolik: null, warning: "" });

    const rowWarnings = [];
    if (td.warning) rowWarnings.push(td.warning);
    if (lp != null && (lp < 20 || lp > 200)) rowWarnings.push(`LP ${lp} diabaikan`);
    if (dj != null && (dj < 20 || dj > 250)) rowWarnings.push(`DJ ${dj} diabaikan`);
    if (sb != null && (sb < 30 || sb > 45)) rowWarnings.push(`SB ${sb} diabaikan`);

    parsed.push({
      kelompok,
      rawRmId: rmRaw.slice(0, 64),
      rawSpreadsheetName: nama.slice(0, 120),
      patientName: nama.slice(0, 120),
      gender: defaultGender,
      bb: Math.round(bb * 10) / 10,
      tb: tb != null ? Math.round(tb * 10) / 10 : null,
      lp: lp != null && lp >= 20 && lp <= 200 ? Math.round(lp * 10) / 10 : null,
      sistolik: td.sistolik != null && td.sistolik >= 40 && td.sistolik <= 300 ? td.sistolik : null,
      diastolik: td.diastolik != null && td.diastolik >= 20 && td.diastolik <= 200 ? td.diastolik : null,
      nadi: dj != null && dj >= 20 && dj <= 250 ? Math.round(dj) : null,
      suhu: sb != null && sb >= 30 && sb <= 45 ? Math.round(sb * 10) / 10 : null,
      rowWarnings
    });
  }

  parsed.skippedRows = skippedRows;
  if (colMap) {
    const colLetter = (i) => {
      let n = i + 1, s = "";
      while (n > 0) { const rem = (n - 1) % 26; s = String.fromCharCode(65 + rem) + s; n = Math.floor((n - 1) / 26); }
      return s;
    };
    const labels = [
      ["rm", "No.RM"], ["nama", "Nama"], ["td", "TD"], ["dj", "DJ"],
      ["tb", "TB"], ["bb", "BB"], ["lp", "LP"], ["sb", "SB"]
    ];
    parsed.detectedColumns = labels
      .filter(([k]) => colMap[k] != null)
      .map(([k, lbl]) => `${lbl} (${colLetter(colMap[k])})`)
      .join(" • ");
  } else {
    parsed.detectedColumns = "Mode tanpa header (urutan standar)";
  }
  return parsed;
}

/**
 * Parser teks CSV / TSV copy-paste dari Google Sheets / Excel.
 */
export function parseImtBulkPaste(rawText, defaultKelompok = "Ashqaf", defaultGender = "L") {
  const lines = String(rawText || "")
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean);

  const parseCsvLine = (line, delim) => {
    const out = [];
    let cur = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') { cur += '"'; i++; }
        else inQuotes = !inQuotes;
      } else if (ch === delim && !inQuotes) {
        out.push(cur.trim());
        cur = "";
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  };

  const matrix = lines.map(line => {
    if (line.includes("\t")) return line.split("\t").map(c => c.replace(/^"|"$/g, "").trim());
    if (line.includes(";")) return parseCsvLine(line, ";");
    return parseCsvLine(line, ",");
  });

  return parseImtSheetRows(matrix, defaultKelompok, defaultGender);
}

/**
 * Pencocokan OTOMATIS & KETAT nama/No.RM spreadsheet (termasuk nama panggilan & variasi ejaan)
 * terhadap Direktori Rekam Medis (RM) aplikasi.
 */
export function matchPatientStrict(nameOrId, allRmPatients = [], explicitRmId = "") {
  const all = Array.isArray(allRmPatients) ? allRmPatients : [];
  const rmHint = String(explicitRmId || "").trim().toUpperCase();
  if (rmHint) {
    const byExplicitId = all.find(p => String(p.id || "").toUpperCase() === rmHint);
    if (byExplicitId) {
      return { status: "matched", confidence: "exact", patient: byExplicitId, candidates: [byExplicitId], matchReason: "Cocok No. RM" };
    }
  }
  const raw = String(nameOrId || "").trim();
  if (!raw) return { status: "unmatched", confidence: "none", patient: null, candidates: [], matchReason: "Nama kosong" };

  const byId = all.find(p => String(p.id || "").toUpperCase() === raw.toUpperCase());
  if (byId) return { status: "matched", confidence: "exact", patient: byId, candidates: [byId], matchReason: "Cocok No. RM" };

  const STOP_TOKENS = new Set([
    "muhammad", "muh", "moh", "mohammad", "moch", "ahmad", "abdul", "nur", "siti", "putri",
    "kak", "bang", "bg", "ust", "ustadz", "ustadzah", "ummi", "umi", "abi", "ibu", "pak", "bapak", "bin", "binti", "m", "sy", "h", "hj"
  ]);
  const norm = s => String(s || "").toLowerCase().replace(/\([^)]*\)/g, "").replace(/[^a-z0-9]/g, "");
  const normKeepParen = s => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  // Keep hyphenated/apostrophe words both split AND joined (e.g. "Ar-Rijal" -> "ar", "rijal", "arrijal"; "Sa'ad" -> "saad")
  const tokens = s => {
    const cleaned = String(s || "").toLowerCase().replace(/['`’]/g, "").replace(/\([^)]*\)/g, " ");
    const base = cleaned.replace(/[^a-z0-9-]+/g, " ").trim().split(/\s+/).filter(Boolean);
    const out = [];
    base.forEach(w => {
      if (w.includes("-")) {
        out.push(w.replace(/-/g, ""));
        w.split("-").filter(Boolean).forEach(part => out.push(part));
      } else {
        out.push(w);
      }
    });
    return out;
  };
  const extractAliases = s => {
    const out = [];
    const re = /\(([^)]+)\)/g;
    let m;
    while ((m = re.exec(String(s || ""))) !== null) {
      const a = normKeepParen(m[1]);
      if (a) out.push(a);
    }
    return out;
  };
  const levenshtein1 = (a, b) => {
    if (a === b) return 0;
    const la = a.length;
    const lb = b.length;
    if (Math.abs(la - lb) > 1) return 2;
    let i = 0, j = 0, diffs = 0;
    while (i < la && j < lb) {
      if (a[i] === b[j]) { i++; j++; }
      else {
        diffs++;
        if (diffs > 1) return 2;
        if (la > lb) i++;
        else if (lb > la) j++;
        else { i++; j++; }
      }
    }
    if (i < la || j < lb) diffs++;
    return diffs;
  };

  const profiles = all.map(p => {
    const fullStr = `${p.name || ""} ${p.biodata?.namaLengkap || ""} ${p.biodata?.namaKtp || ""} ${(p._aliasNames || []).join(" ")}`;
    const exactKeys = new Set([
      norm(p.name),
      normKeepParen(p.name),
      norm(p.biodata?.namaLengkap),
      norm(p.biodata?.namaKtp),
      ...extractAliases(p.name),
      ...(p._aliasNames || []).flatMap(a => [norm(a), normKeepParen(a), ...extractAliases(a)])
    ].filter(Boolean));
    const tokList = Array.from(new Set([
      ...tokens(fullStr),
      ...extractAliases(p.name).flatMap(a => tokens(a)),
      ...(p._aliasNames || []).flatMap(a => tokens(a))
    ]));
    const tokSet = new Set(tokList);
    return { p, exactKeys, tokList, tokSet };
  });

  const nq = norm(raw);
  const nqFull = normKeepParen(raw);
  const qAliases = extractAliases(raw);
  const qNoHonorific = tokens(raw).filter(t => !["kak", "bang", "bg", "ust", "ustadz", "ustadzah", "pak", "bu", "ibu", "umi", "ummi", "abi"].includes(t)).join("");

  // Stage 1: Exact full name or exact RM nickname in parentheses
  const exactHits = profiles.filter(pr =>
    (nq && pr.exactKeys.has(nq)) ||
    (nqFull && pr.exactKeys.has(nqFull)) ||
    (qNoHonorific && qNoHonorific.length >= 3 && pr.exactKeys.has(qNoHonorific)) ||
    qAliases.some(a => pr.exactKeys.has(a))
  ).map(pr => pr.p);
  if (exactHits.length === 1) {
    return { status: "matched", confidence: "exact", patient: exactHits[0], candidates: exactHits, matchReason: "Cocok Persis / Panggilan RM" };
  }
  if (exactHits.length > 1) {
    return { status: "ambiguous", confidence: "none", patient: null, candidates: exactHits, matchReason: `Ada ${exactHits.length} pasien RM sama` };
  }

  // Stage 2: Significant token exact match (plus trailing initial disambiguator e.g. "Alif. Z" -> "Alif Zamzami")
  const tqAll = tokens(raw);
  const tqSig = Array.from(new Set(tqAll.filter(t => t.length >= 2 && !STOP_TOKENS.has(t))));
  const trailingInitials = tqAll.filter(t => t.length === 1 && /^[a-z]$/.test(t));
  if (tqSig.length > 0) {
    let tokenHits = profiles.filter(pr => tqSig.every(t => pr.tokSet.has(t))).map(pr => pr.p);
    if (tokenHits.length > 1 && trailingInitials.length > 0) {
      const narrowed = tokenHits.filter(p => {
        const pr = profiles.find(x => x.p === p);
        return trailingInitials.every(ch => pr.tokList.some(pt => !tqSig.includes(pt) && pt.startsWith(ch)));
      });
      if (narrowed.length === 1) {
        return { status: "matched", confidence: "unique", patient: narrowed[0], candidates: narrowed, matchReason: "Cocok Nama + Inisial RM" };
      }
      if (narrowed.length > 1) tokenHits = narrowed;
    }
    if (tokenHits.length === 1) {
      return { status: "matched", confidence: "unique", patient: tokenHits[0], candidates: tokenHits, matchReason: "Cocok Nama RM" };
    }
    if (tokenHits.length > 1) {
      return { status: "ambiguous", confidence: "none", patient: null, candidates: tokenHits, matchReason: `Mirip ${tokenHits.length} pasien RM` };
    }

    // Stage 3: Single/multi nickname substring match (require exact token for short single tokens < 6 chars so "Sy. Fahri" never falsely matches "Alfino Fahriza"!)
    const mainSig = tqSig.filter(t => t.length >= 4);
    if (mainSig.length > 0) {
      const subHits = profiles.filter(pr =>
        mainSig.every(t => pr.tokList.some(pt => {
          if (pt === t) return true;
          if (mainSig.length === 1 && t.length < 6) return false;
          return pt.length >= 4 && (pt.startsWith(t) || pt.endsWith(t) || pt.includes(t));
        }))
      ).map(pr => pr.p);
      if (subHits.length === 1) {
        return { status: "matched", confidence: "unique", patient: subHits[0], candidates: subHits, matchReason: "Panggilan → Nama RM" };
      }
      if (subHits.length > 1) {
        return { status: "ambiguous", confidence: "none", patient: null, candidates: subHits, matchReason: `Mirip ${subHits.length} pasien RM` };
      }

      // Stage 4: Gentle typo / spelling variant (e.g. "Ikrom"<->"Ikram", "Rofik"<->"Rofiq")
      const fuzzyHits = profiles.filter(pr =>
        mainSig.every(t => pr.tokList.some(pt => pt.length >= 4 && (pt === t || levenshtein1(t, pt) <= 1)))
      ).map(pr => pr.p);
      if (fuzzyHits.length === 1) {
        return { status: "matched", confidence: "fuzzy", patient: fuzzyHits[0], candidates: fuzzyHits, matchReason: "Ejaan panggilan mirip RM" };
      }
      if (fuzzyHits.length > 1) {
        return { status: "ambiguous", confidence: "none", patient: null, candidates: fuzzyHits, matchReason: `Ejaan mirip ${fuzzyHits.length} pasien RM` };
      }

      // Stage 5: Multi-word strong overlap (e.g. "Nasrel Arizal Sa'ad" -> "Nasrel Ar-Rijal Sa'ad": >=2 distinct tokens match uniquely 1 RM patient!)
      if (mainSig.length >= 2) {
        const scored = profiles.map(pr => {
          const hits = mainSig.filter(t => pr.tokList.some(pt => pt.length >= 4 && (pt === t || levenshtein1(t, pt) <= 1))).length;
          return { p: pr.p, hits };
        }).filter(x => x.hits >= 2 && x.hits / mainSig.length >= 0.6);
        if (scored.length === 1) {
          return { status: "matched", confidence: "fuzzy", patient: scored[0].p, candidates: [scored[0].p], matchReason: "Nama lengkap mirip RM" };
        }
        if (scored.length > 1) {
          scored.sort((a, b) => b.hits - a.hits);
          if (scored[0].hits > scored[1].hits) {
            return { status: "matched", confidence: "fuzzy", patient: scored[0].p, candidates: [scored[0].p], matchReason: "Nama lengkap mirip RM" };
          }
          return { status: "ambiguous", confidence: "none", patient: null, candidates: scored.map(s => s.p), matchReason: `Mirip ${scored.length} pasien RM` };
        }
      }

      // Stage 6: Indonesian phonetic spelling equivalence (e.g. "Varel Farera" -> "Farel Varrera", "Jaya Aditya" -> "Jaya Adita")
      const phoneticTok = s => String(s || "").toLowerCase()
        .replace(/v/g, "f").replace(/dh/g, "d").replace(/th/g, "t").replace(/gh/g, "g").replace(/kh/g, "k").replace(/sy/g, "s")
        .replace(/(.)\1+/g, "$1");
      const qPhon = mainSig.map(phoneticTok).filter(t => t.length >= 4);
      if (qPhon.length >= 2) {
        const phonHits = profiles.filter(pr => {
          const pPhon = pr.tokList.map(phoneticTok).filter(t => t.length >= 4);
          const matchedCnt = qPhon.filter(qt => pPhon.some(pt => pt === qt || levenshtein1(qt, pt) <= 1)).length;
          return matchedCnt >= 2 && matchedCnt >= qPhon.length - 1;
        }).map(pr => pr.p);
        if (phonHits.length === 1) {
          return { status: "matched", confidence: "fuzzy", patient: phonHits[0], candidates: phonHits, matchReason: "Ejaan fonetik cocok RM" };
        }
      }
    }
  }

  return { status: "unmatched", confidence: "none", patient: null, candidates: [], matchReason: "Tidak ada di RM" };
}

/**
 * Multi-Month Strict IMT Workbook Parser (e.g. Ashqaf Millenial 2026 Jan–Agu):
 * - Selects ONLY sheets inside [startMonth..endMonth]
 * - Drops empty sheets & no-data rows
 * - Drops 100% cloned months (e.g. FEB 2026 == JAN 2026)
 * - Drops 100% cloned cross-month rows (identical TTV+TB+BB+LP as previous month)
 * - Strictly verifies every row against official Rekam Medis (Nama + NIK + Tgl Lahir)
 */
export function parseImtMultiMonthWorkbook(wb, XLSX, allRm = [], startMonth = "2026-01", endMonth = "2026-08") {
  const MONTH_RE = [
    [/januari|\bjan\b/i, "01"], [/februari|\bfeb\b/i, "02"], [/maret|\bmar\b/i, "03"],
    [/april|\bapr\b/i, "04"], [/\bmei\b|may/i, "05"], [/juni|\bjun\b/i, "06"],
    [/juli|\bjul\b/i, "07"], [/agustus|\bags\b|\bagt\b|\bagu\b|aug/i, "08"],
    [/september|\bsept?\b/i, "09"], [/oktober|\bokt\b|oct/i, "10"], [/november|\bnov\b/i, "11"], [/desember|\bdes\b|dec/i, "12"]
  ];
  const lo = startMonth <= endMonth ? startMonth : endMonth;
  const hi = startMonth <= endMonth ? endMonth : startMonth;

  const targetSheets = [];
  for (const sn of wb.SheetNames || []) {
    const yrM = sn.match(/\b(20\d{2})\b/);
    if (!yrM) continue;
    let mm = "";
    for (const [re, code] of MONTH_RE) { if (re.test(sn)) { mm = code; break; } }
    if (!mm) continue;
    const monthId = `${yrM[1]}-${mm}`;
    if (monthId >= lo && monthId <= hi) {
      targetSheets.push({ sn, monthId, dateIso: `${monthId}-15` });
    }
  }
  targetSheets.sort((a, b) => a.monthId.localeCompare(b.monthId));

  const prevMonthFp = new Map();
  const lastPersonSig = new Map();
  const monthSummaries = [];
  const cleanRecords = [];
  const clonedDetails = [];
  const nonRmNames = new Map();
  let totalRawNamed = 0;
  let totalNoData = 0;

  for (const { sn, monthId, dateIso } of targetSheets) {
    const matrix = XLSX.utils.sheet_to_json(wb.Sheets[sn], { header: 1, raw: false, defval: "" });
    const parsed = parseImtSheetRows(matrix, "Ashqaf", "L");

    // Count named rows with no data
    let hdrIdx = -1, nameCol = 1;
    for (let r = 0; r < Math.min(10, matrix.length); r++) {
      const low = (matrix[r] || []).map(c => String(c || "").toLowerCase().trim());
      const ni = low.findIndex(c => c === "nama" || c === "nama lengkap" || c === "nama santri");
      if (ni >= 0) { hdrIdx = r; nameCol = ni; break; }
    }
    let rawNamed = 0;
    let noDataCnt = 0;
    if (hdrIdx >= 0) {
      for (let r = hdrIdx + 1; r < matrix.length; r++) {
        const row = matrix[r] || [];
        const nm = String(row[nameCol] || "").trim();
        if (!nm || /^ket|^kader|^keluar|^pindah|^libur|^total|^jumlah/i.test(nm)) continue;
        rawNamed++;
        const hasAnyMetric = row.slice(nameCol + 2, nameCol + 9).some(v => {
          const s = String(v || "").trim();
          return s && s !== "-" && /\d/.test(s);
        });
        if (!hasAnyMetric) noDataCnt++;
      }
    }
    totalRawNamed += rawNamed;
    totalNoData += noDataCnt;

    if (parsed.length === 0) {
      monthSummaries.push({ sn, monthId, status: "kosong", note: `Tidak ada data (${rawNamed} nama kosong)`, kept: 0, noData: rawNamed, cloned: 0, nonRm: 0 });
      continue;
    }

    const sheetFp = parsed.map(r => `${r.patientName}|${r.sistolik ?? ""}/${r.diastolik ?? ""}|${r.nadi ?? ""}|${r.tb ?? ""}|${r.bb ?? ""}|${r.lp ?? ""}|${r.suhu ?? ""}`).sort().join("||");
    if (prevMonthFp.has(sheetFp)) {
      const srcSheet = prevMonthFp.get(sheetFp);
      clonedDetails.push(`${sn}: Seluruh sheet (${parsed.length} baris) 100% kembar identik dengan ${srcSheet} — dilewati`);
      monthSummaries.push({ sn, monthId, status: "kembar_sheet", note: `Kembar 100% dgn ${srcSheet}`, kept: 0, noData: noDataCnt, cloned: parsed.length, nonRm: 0 });
      continue;
    }
    prevMonthFp.set(sheetFp, sn);

    let kept = 0, cloned = 0, nonRm = 0;
    const seenRmInMonth = new Set();
    for (const r of parsed) {
      const m = matchPatientStrict(r.rawSpreadsheetName || r.patientName, allRm, r.rawRmId || "");
      if (m.status !== "matched" || !m.patient) {
        nonRm++;
        const k = r.rawSpreadsheetName || r.patientName;
        nonRmNames.set(k, (nonRmNames.get(k) || 0) + 1);
        continue;
      }
      const rm = m.patient;
      if (seenRmInMonth.has(rm.id)) {
        cloned++;
        clonedDetails.push(`${sn}: Duplikat dalam sheet — ${rm.name} (${rm.id})`);
        continue;
      }
      seenRmInMonth.add(rm.id);

      const metricSig = `${r.sistolik ?? ""}/${r.diastolik ?? ""}|${r.nadi ?? ""}|${r.tb ?? ""}|${r.bb ?? ""}|${r.lp ?? ""}|${r.suhu ?? ""}`;
      if (lastPersonSig.get(rm.id) === metricSig) {
        cloned++;
        clonedDetails.push(`${sn}: Salinan identik bulan sebelumnya — ${rm.name} (${rm.id}, BB ${r.bb} kg, TD ${r.sistolik || "-"}/${r.diastolik || "-"})`);
        continue;
      }
      lastPersonSig.set(rm.id, metricSig);
      cleanRecords.push({ monthId, date: dateIso, sheetName: sn, rm, rawRow: r, matchReason: m.matchReason });
      kept++;
    }
    monthSummaries.push({ sn, monthId, status: "ok", note: `${kept} santri RM valid`, kept, noData: noDataCnt, cloned, nonRm });
  }

  return {
    startMonth: lo,
    endMonth: hi,
    targetMonths: targetSheets.map(x => x.monthId),
    monthSummaries,
    cleanRecords,
    clonedDetails,
    nonRmNames: Array.from(nonRmNames.entries()).sort((a, b) => b[1] - a[1]),
    totalRawNamed,
    totalNoData,
    uniqueRmCount: new Set(cleanRecords.map(x => x.rm.id)).size
  };
}

// ==================== CONTROLLER ====================

function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function buildDeterministicImtId(dateIso, patientId, patientName) {
  const dt = String(dateIso || "").replace(/[^0-9]/g, "").slice(0, 8) || "00000000";
  const keyBase = (patientId && String(patientId).trim())
    ? String(patientId).trim().toLowerCase().replace(/[^a-z0-9]+/g, "-")
    : String(patientName || "santri").toLowerCase().replace(/\([^)]*\)/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return `imt-${dt}-${(keyBase || "santri").slice(0, 42)}`.slice(0, 80);
}

function getDeletedImtArchiveSet() {
  try {
    const raw = localStorage.getItem("gsm_imt_deleted_archive_ids");
    return new Set(raw ? JSON.parse(raw) : []);
  } catch {
    return new Set();
  }
}

function markImtArchiveDeleted(id) {
  try {
    const set = getDeletedImtArchiveSet();
    set.add(id);
    localStorage.setItem("gsm_imt_deleted_archive_ids", JSON.stringify(Array.from(set)));
  } catch { /* ignore */ }
}

function safeImtCsvCell(v) {
  if (typeof v === "number" && Number.isFinite(v)) return `"${v}"`;
  let s = String(v ?? "");
  if (/^[\t\r]*[=+\-@\t\r]/.test(s)) s = "'" + s;
  return `"${s.replace(/"/g, '""')}"`;
}

function slugId(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function createImtController(deps) {
  const {
    db, collection, doc, setDoc, deleteDoc, onSnapshot, writeBatch,
    getState, getAllRekamMedisPatients, getRakerMergedDataset,
    canWriteClinical, isAdmin, showToast, closeModal, writeAuditLog, onImtChanged
  } = deps;

  const imtState = {
    cloudRecords: [],          // Live from /imtRecords
    records: [],               // Merged (Cloud overrides window.GSM_IMT_ARCHIVE_2026)
    selectedMonth: "2026-11",  // Legacy mirror of endMonth
    startMonth: "2026-11",     // Start of active month range (YYYY-MM)
    endMonth: "2026-11",       // End of active month range (YYYY-MM)
    listGrouping: "person",    // 'person' (1 kartu per orang + tren rentang) | 'all' (semua tanggal)
    monthAutoPicked: false,
    filterKelompok: "semua",
    filterCategory: "semua",   // 'semua' | 'under' | 'normal' | 'over' | 'flag'
    searchQuery: "",
    reportFormat: "bulanan",   // 'bulanan' | 'pekanan'
    viewMode: "data",          // 'data' | 'queue' (Antrean Kirim WA Massal)
    editingId: null,
    previewRecordId: null,
    importDraftRows: [],
    importMode: "single",        // 'single' | 'multi' (Multi-Bulan Rentang Jan-Agu)
    importMultiStart: "2026-01",
    importMultiEnd: "2026-08",
    importMultiPlan: null,
    saving: false,
    unsub: null,
    // Mode Input Satu per Satu (Per Cabang / Unit)
    seqCabang: "Ashqaf Cheng Ho",
    seqDate: "",
    seqPeriodType: "bulanan",
    seqOnlyUnchecked: true,
    seqIdx: 0,
    seqSavedIds: [],
    seqSkippedIds: [],
    // Mode Laporan Data Kesehatan per Divisi (Raker)
    divReportCabang: "semua",
    divReportDivisis: (() => {
      try {
        const raw = localStorage.getItem("gsm_div_report_selected_divisions");
        const arr = raw ? JSON.parse(raw) : [];
        return Array.isArray(arr) ? arr.filter(x => typeof x === "string" && x.trim()) : [];
      } catch { return []; }
    })(),
    divReportPickerOpen: false,
    divReportDivSearch: "",
    divReportMemberSearch: "",
    divReportActiveStartM: "",
    divReportActiveEndM: "",
    divReportHostContainerId: "",
    divReportIncludeUnchecked: true
  };

  function saveDivReportSelection(arr) {
    try {
      localStorage.setItem("gsm_div_report_selected_divisions", JSON.stringify(arr || []));
    } catch { /* ignore */ }
  }

  function normalizeLegacyKelompok(rawKel, rawName = "", rawNote = "") {
    const s = String(rawKel || "").trim();
    const ctxTxt = `${s} ${rawNote || ""}`.toLowerCase();
    // Known Cheng Ho santri not yet in master RM (e.g. Omar, Galih, Rikza, Abdillah Hafidz, Muhammad Abdullah)
    if (/^(omar|umar|galih|rikza|abdillah\s*hafidz|muhammad\s*abdullah|abdullah)$/i.test(String(rawName || "").trim())) {
      return "Ashqaf Cheng Ho";
    }
    if (/cheng\s*ho|junior|lembar\s*2/i.test(ctxTxt)) return "Ashqaf Cheng Ho";
    if (!s) return "Ashqaf Millenial";
    if (s === "Ashqaf") return "Ashqaf Millenial";
    if (PONDOK_ROLES.includes(s)) return s;
    if (/ashqaf|lembar\s*1/i.test(s)) return "Ashqaf Millenial";
    if (/maryam\s*kids/i.test(s)) return "Maryam Kids";
    if (/maryam/i.test(s)) return "Maryam College";
    if (/baby/i.test(s)) return "Baby Tahfidz";
    if (/auladul|sd/i.test(s)) return "Auladul Jannah & SD";
    if (/khusnul|husnul/i.test(s)) return "Khusnul Khotimah";
    if (/ketua\s*divisi/i.test(s)) return "Ketua Divisi";
    if (/wakil\s*wakil/i.test(s)) return "Wakil Wakil Pengasuh";
    if (/wakil\s*pengasuh/i.test(s)) return "Wakil Pengasuh";
    if (/pengurus/i.test(s)) return "Pengurus";
    return s;
  }

  function isRmNameCompatible(rm, rawName) {
    if (!rm || !rawName) return false;
    const norm = s => String(s || "").toLowerCase().replace(/\([^)]*\)/g, "").replace(/[^a-z0-9]/g, "");
    const tok = s => String(s || "").toLowerCase().replace(/['`’]/g, "").replace(/\([^)]*\)/g, " ").replace(/[^a-z0-9]+/g, " ").trim().split(/\s+/).filter(Boolean);
    const STOP = new Set(["muhammad", "muh", "moh", "ahmad", "abdul", "nur", "siti", "putri", "kak", "bang", "bg", "ust", "m", "bin", "binti"]);
    const rn = norm(rawName);
    const rmNames = [
      norm(rm.name),
      norm(rm.biodata?.namaLengkap),
      norm(rm.biodata?.namaKtp),
      ...(rm._aliasNames || []).map(norm)
    ].filter(Boolean);
    if (rn && rmNames.some(x => x === rn || (rn.length >= 4 && x.includes(rn)) || (x.length >= 4 && rn.includes(x)))) {
      return true;
    }
    const rToks = tok(rawName).filter(t => t.length >= 3 && !STOP.has(t));
    const pToks = new Set(tok(`${rm.name || ""} ${rm.biodata?.namaLengkap || ""} ${(rm._aliasNames || []).join(" ")}`));
    if (rToks.length > 0 && rToks.some(t => pToks.has(t))) return true;
    return false;
  }

  function resolveCanonicalRmForImt(rawRec, allRm, rmById) {
    const rawPid = String(rawRec.patientId || "").trim();
    const directRm = rawPid ? rmById.get(rawPid) : null;
    // 1. Trust patientId ONLY if it still exists in the official RM directory AND actually matches this person!
    if (directRm && isRmNameCompatible(directRm, rawRec.patientName)) {
      return { rm: directRm, remapped: directRm.id !== rawPid };
    }
    // 2. Otherwise (missing/stale RM ID like GSM-RM-071, or collided stale ID like GSM-RM-062!), re-resolve strictly by Name/Nickname/NIK against official RM!
    const strict = matchPatientStrict(rawRec.patientName, allRm, "");
    if (strict.status === "matched" && strict.patient) {
      return { rm: strict.patient, remapped: strict.patient.id !== rawPid };
    }
    // 3. Stale/wrong patientId that points to nobody or a different student -> unlink it cleanly
    return { rm: null, remapped: Boolean(rawPid) };
  }

  function enrichWithLiveRm(rawRec, allRm, rmById) {
    const { rm, remapped } = resolveCanonicalRmForImt(rawRec, allRm, rmById);
    const ashqafBranch = rm ? inferAshqafUnit(rm) : "";
    const kelompok = rm
      ? inferCabangUnit(rm)
      : normalizeLegacyKelompok(rawRec.kelompok, rawRec.patientName, rawRec.note);
    const rawDivTrim = (rm?.divisi || rawRec.divisi || "").trim();
    const rmDivisi = (ashqafBranch === "Ashqaf Cheng Ho" && /^ashqaf(\s+mill?enial|\s+junior)?$/i.test(rawDivTrim))
      ? "Ashqaf Cheng Ho"
      : ((ashqafBranch === "Ashqaf Millenial" && /^ashqaf\s+junior$/i.test(rawDivTrim)) ? "Ashqaf Millenial" : rawDivTrim);
    const waliHp = (rawRec.waliHp && rawRec.waliHp.trim())
      ? rawRec.waliHp.trim()
      : (rm?.biodata?.waliHp || "");
    const canonicalPatientId = rm ? rm.id : "";
    const patientName = (rm?.name && rm.name.trim()) ? rm.name.trim() : rawRec.patientName;
    const gender = (rm?.gender === "P" || rm?.gender === "L") ? rm.gender : (rawRec.gender || "L");
    const rmNik = String(rm?.biodata?.nik || "").replace(/\D/g, "");
    const rmDob = String(rm?.biodata?.tanggalLahir || decodeNikDob(rmNik)?.dob || "").slice(0, 10);
    const resolvedAge = rm ? (resolvePatientAgeYears(rm, rawRec.date) ?? rawRec.ageYears ?? null) : (rawRec.ageYears ?? null);

    let imt = rawRec.imt;
    let imtCategory = rawRec.imtCategory;
    let standardUsed = rawRec.standardUsed;
    if (rawRec.bb != null && rawRec.tb != null && (resolvedAge !== rawRec.ageYears || rawRec.imtCategory === "Usia Belum Diisi")) {
      const cls = classifyImt({ bb: rawRec.bb, tb: rawRec.tb, gender, ageYears: resolvedAge, kelompok });
      imt = cls.imt;
      imtCategory = cls.category;
      standardUsed = cls.standardUsed;
    }
    const rmRoleType = rm ? inferPatientRole(rm) : (isPengurusStatusPeran(kelompok) ? "pengurus" : "santri");
    const rmStatusPeran = rm ? inferStatusPeran(rm) : (STATUS_PERAN_OPTIONS.includes(kelompok) ? kelompok : "");
    const rmGroup = ashqafBranch || String(rm?.group || "").trim();
    const rmNormDivisi = inferPeranDivisi({ divisi: rmDivisi, group: rmGroup });
    const kelompokChanged = String(rawRec.kelompok || "").trim() !== String(kelompok || "").trim();
    return {
      ...rawRec,
      patientId: canonicalPatientId,
      patientName,
      gender,
      ageYears: resolvedAge,
      imt,
      imtCategory,
      standardUsed,
      kelompok,
      rmDivisi,
      waliHp,
      _rmNik16: rmNik.length === 16 ? rmNik : "",
      _rmDob: rmDob,
      _rmRoleType: rmRoleType,
      _rmStatusPeran: rmStatusPeran,
      _rmGroup: rmGroup,
      _rmNormDivisi: rmNormDivisi,
      _staleRmFixed: remapped || kelompokChanged
    };
  }

  function rebuildMergedRecords() {
    const byId = new Map();
    const deletedArch = getDeletedImtArchiveSet();
    const archList = window.GSM_IMT_ARCHIVE_2026?.records || [];
    archList.forEach(r => {
      if (!deletedArch.has(r.id)) byId.set(r.id, { ...r, _fromArchive: true });
    });
    imtState.cloudRecords.forEach(r => byId.set(r.id, { ...r, _fromArchive: false }));

    const allRm = getAllRekamMedisPatients() || [];
    const rmById = new Map();
    allRm.forEach(p => {
      rmById.set(p.id, p);
      (p._mergedIds || []).forEach(mid => { if (mid && !rmById.has(mid)) rmById.set(mid, p); });
    });

    const enriched = Array.from(byId.values()).map(r => enrichWithLiveRm(r, allRm, rmById));

    // Canonical Biological Identity + Date Deduplication:
    // Priority: 16-digit NIK -> Canonical RM ID -> Normalized Name + DOB
    // Prevents ANY person (e.g. Miqdad GSM-RM-071 vs GSM-RM-132) from ever showing twice on the same date!
    const normKey = s => String(s || "").toLowerCase().replace(/\([^)]*\)/g, "").replace(/[^a-z0-9]/g, "");
    const byPersonDate = new Map();
    let cloudRepairNeeded = 0;

    for (const r of enriched) {
      if (!r._fromArchive && r._staleRmFixed) cloudRepairNeeded += 1;
      const personBioKey = r._rmNik16
        ? `nik:${r._rmNik16}`
        : (r.patientId ? `rm:${r.patientId}` : `nm:${normKey(r.patientName)}${r._rmDob ? `|${r._rmDob}` : ""}`);
      const compositeKey = `${r.date || ""}|${personBioKey}`;
      if (!byPersonDate.has(compositeKey)) {
        byPersonDate.set(compositeKey, { ...r, _dupIds: [r.id], _dupCloudIds: r._fromArchive ? [] : [r.id] });
      } else {
        const cur = byPersonDate.get(compositeKey);
        const dupIds = Array.from(new Set([...(cur._dupIds || [cur.id]), r.id]));
        const dupCloudIds = Array.from(new Set([...(cur._dupCloudIds || []), ...(r._fromArchive ? [] : [r.id])]));
        if (dupCloudIds.length > 1) cloudRepairNeeded += 1;
        // Winner: Live Cloud beats Archive; between two Cloud docs, newer updatedAt wins
        const rIsNewerCloud = !r._fromArchive && (
          cur._fromArchive ||
          String(r.updatedAt || "").localeCompare(String(cur.updatedAt || "")) > 0
        );
        const winner = rIsNewerCloud ? r : cur;
        byPersonDate.set(compositeKey, { ...winner, _dupIds: dupIds, _dupCloudIds: dupCloudIds });
      }
    }

    imtState.cloudRepairCount = cloudRepairNeeded;
    imtState.records = Array.from(byPersonDate.values())
      .sort((a, b) =>
        (b.date || "").localeCompare(a.date || "") ||
        (a.kelompok || "").localeCompare(b.kelompok || "") ||
        (a.patientName || "").localeCompare(b.patientName || "")
      );
    if (!imtState.monthAutoPicked && imtState.records.length > 0) {
      const latestM = imtState.records[0].monthId || imtState.records[0].date.slice(0, 7);
      imtState.selectedMonth = latestM;
      imtState.startMonth = latestM;
      imtState.endMonth = latestM;
      imtState.monthAutoPicked = true;
    }
  }
  rebuildMergedRecords();

  function sentStorageKey() {
    return `gsm_imt_sent_${imtState.selectedMonth}_${imtState.reportFormat}`;
  }

  function getSentSet() {
    try {
      const raw = localStorage.getItem(sentStorageKey());
      return new Set(raw ? JSON.parse(raw) : []);
    } catch {
      return new Set();
    }
  }

  function saveSentSet(set) {
    try {
      localStorage.setItem(sentStorageKey(), JSON.stringify(Array.from(set)));
    } catch { /* ignore */ }
  }

  function cleanup() {
    if (typeof imtState.unsub === "function") {
      imtState.unsub();
      imtState.unsub = null;
    }
  }

  function startListeners() {
    cleanup();
    rebuildMergedRecords();
    imtState.unsub = onSnapshot(
      collection(db, "imtRecords"),
      (snap) => {
        imtState.cloudRecords = snap.docs.map(d => ({ ...d.data(), id: d.id }));
        rebuildMergedRecords();
        if (typeof onImtChanged === "function") onImtChanged();
        const st = getState();
        if (st.currentTab === "dashboard" && st.dashSubTab === "imt") render();
      },
      (err) => console.error("IMT listener error:", err)
    );
  }

  function getRecordsForPatient(patient) {
    if (!patient) return [];
    const pNik = String(patient.biodata?.nik || "").replace(/\D/g, "");
    const pNik16 = pNik.length === 16 ? pNik : "";
    const idSet = new Set([
      patient.id,
      ...(patient._dupIds || []),
      ...(patient._mergedIds || []),
      patient.matchedArchiveId,
      ...(patient.extraArchiveIds || [])
    ].filter(Boolean));
    const norm = s => String(s || "").toLowerCase().replace(/\([^)]*\)/g, "").replace(/[^a-z0-9]/g, "");
    const nameKeys = new Set([
      norm(patient.name),
      norm(patient.biodata?.namaLengkap),
      norm(patient.biodata?.namaKtp),
      ...(patient._aliasNames || []).map(norm)
    ].filter(k => k.length >= 4));
    return imtState.records
      .filter(r => {
        if (pNik16 && r._rmNik16 && r._rmNik16 === pNik16) return true;
        if (r.patientId && idSet.has(r.patientId)) return true;
        if (!r.patientId && nameKeys.size) {
          const rn = norm(r.patientName);
          if (rn && nameKeys.has(rn)) return true;
        }
        return false;
      })
      .sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  }

  function getPeriodSummary(monthId) {
    const isYear = /^\d{4}-ALL$/.test(String(monthId || ""));
    const prefix = isYear ? `${String(monthId).slice(0, 4)}-` : String(monthId || "");
    const rows = imtState.records.filter(r => {
      if (!prefix || prefix === "ALL") return true;
      return (r.date || r.monthId || "").startsWith(prefix);
    });
    const uniq = new Set(rows.map(r => r.patientId || String(r.patientName || "").toLowerCase().trim()));
    return {
      total: rows.length,
      uniqueCount: uniq.size,
      normalCount: rows.filter(r => getToneOfRecord(r) === "normal").length,
      underCount: rows.filter(r => ["danger", "under"].includes(getToneOfRecord(r))).length,
      overCount: rows.filter(r => ["over", "obese"].includes(getToneOfRecord(r))).length,
      flagCount: rows.filter(r => (r.flags || []).some(f => !/Efek AC/i.test(f))).length
    };
  }

  function openModalForPatient(patientId) {
    openModal(null);
    if (patientId) pickRmPatient(patientId);
  }

  function getAvailableMonths() {
    const years = new Set([String(getState().todayIso || "2026-12-26").slice(0, 4), "2026"]);
    imtState.records.forEach(r => {
      const y = (r.monthId || r.date || "").slice(0, 4);
      if (/^\d{4}$/.test(y)) years.add(y);
    });
    const list = [];
    Array.from(years).sort().forEach(y => {
      for (let m = 1; m <= 12; m++) {
        list.push(`${y}-${String(m).padStart(2, "0")}`);
      }
    });
    return list;
  }

  function getLatestDataMonth() {
    if (imtState.records.length > 0) {
      return imtState.records[0].monthId || (imtState.records[0].date || "").slice(0, 7) || "2026-11";
    }
    return (getState().todayIso || "2026-12-26").slice(0, 7);
  }

  function fmtRangeLabel(startM, endM) {
    if (!startM && !endM) return "Semua Periode";
    const s = startM || endM;
    const e = endM || startM;
    if (s === e) return fmtMonthLabel(s);
    const shortM = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agt", "Sep", "Okt", "Nov", "Des"];
    const [sy, sm] = s.split("-").map(Number);
    const [ey, em] = e.split("-").map(Number);
    if (sy === ey) {
      if (sm === 1 && em === 12) return `Setahun ${sy} (Jan–Des)`;
      return `${shortM[sm - 1] || sm}–${shortM[em - 1] || em} ${sy}`;
    }
    return `${shortM[sm - 1] || sm} ${sy} – ${shortM[em - 1] || em} ${ey}`;
  }

  function matchKelompokFilter(r, flt) {
    if (!flt || flt === "semua") return true;
    const kel = String(r.kelompok || "").trim();
    const grp = String(r._rmGroup || "").trim();
    const div = String(r.rmDivisi || "").trim();
    const normDiv = String(r._rmNormDivisi || "").trim();
    const sp = String(r._rmStatusPeran || "").trim();
    const hay = `${kel} ${grp} ${div} ${sp}`.toLowerCase();

    if (flt === "Pengurus") {
      return r._rmRoleType === "pengurus" || /pengurus|ketua\s+divisi|wakil\s+pengasuh|wakil\s+wakil\s+pengasuh|staff\s+kepengasuhan/i.test(hay);
    }
    if (flt === "Ashqaf Cheng Ho" || flt === "Ashqaf Junior") {
      return kel === "Ashqaf Cheng Ho" || /cheng\s*ho|ashqaf\s+junior/i.test(hay);
    }
    if (flt === "Ashqaf Millenial" || flt === "Ashqaf") {
      return (kel === "Ashqaf Millenial" || /ashqaf/i.test(hay)) && !(kel === "Ashqaf Cheng Ho" || /cheng\s*ho|ashqaf\s+junior/i.test(hay));
    }
    if (flt === "Maryam Kids") {
      return /maryam\s+kids/i.test(hay);
    }
    if (flt === "Maryam College") {
      return (/maryam\s+college/i.test(hay) || (/maryam/i.test(kel) && !/maryam\s+kids|bakery|griya\s+sehat/i.test(kel))) && !/maryam\s+kids/i.test(hay);
    }
    if (flt === "Baby Tahfidz") {
      return /baby\s+tahfidz|\bbbt\b/i.test(hay);
    }
    if (flt === "Khusnul Khotimah") {
      return /khusnul|husnul\s*kh[ao]timah/i.test(hay);
    }
    if (flt === "Auladul Jannah") {
      return /auladul|aulaadul/i.test(hay);
    }
    if (flt === "Madrasah Baitullah Generation") {
      return /madrasah\s+baitullah|\bmbg\b/i.test(hay);
    }
    if (flt.startsWith("Divisi ")) {
      return normDiv === flt || div.toLowerCase() === flt.toLowerCase();
    }
    return kel === flt || grp === flt || sp === flt;
  }

  function getPersonBioKey(r) {
    const cleanKey = s => String(s || "").toLowerCase().replace(/\([^)]*\)/g, "").replace(/[^a-z0-9]/g, "");
    if (r._rmNik16) return `nik:${r._rmNik16}`;
    if (r.patientId) return `rm:${r.patientId}`;
    return `nm:${cleanKey(r.patientName)}`;
  }

  function collapseRowsByPerson(rows) {
    // Group all records in the active range per biological person; latest record is primary card, full range timeline attached!
    const map = new Map();
    const sortedAsc = [...rows].sort((a, b) => (a.date || "").localeCompare(b.date || ""));
    for (const r of sortedAsc) {
      const k = getPersonBioKey(r);
      if (!map.has(k)) {
        map.set(k, { latest: r, history: [r] });
      } else {
        const entry = map.get(k);
        entry.history.push(r);
        if ((r.date || "") >= (entry.latest.date || "")) entry.latest = r;
      }
    }
    return Array.from(map.values())
      .map(v => ({ ...v.latest, _rangeHistory: v.history }))
      .sort((a, b) =>
        (a.kelompok || "").localeCompare(b.kelompok || "") ||
        (a.patientName || "").localeCompare(b.patientName || "")
      );
  }

  function getRangeBaseRecords() {
    const s = imtState.startMonth || "2026-01";
    const e = imtState.endMonth || "2026-12";
    const lo = s <= e ? s : e;
    const hi = s <= e ? e : s;
    return imtState.records.filter(r => {
      const m = r.monthId || (r.date || "").slice(0, 7);
      if (!m || m < lo || m > hi) return false;
      return matchKelompokFilter(r, imtState.filterKelompok);
    });
  }

  function getKelompokOptions() {
    const set = new Set(IMT_KELOMPOK_PRESETS);
    imtState.records.forEach(r => { if (r.kelompok) set.add(r.kelompok); });
    return Array.from(set);
  }

  function matchPatientFromDirectory(nameOrId) {
    const res = matchPatientStrict(nameOrId, getAllRekamMedisPatients());
    return res.status === "matched" ? res.patient : null;
  }

  function getPersonHistory(rec) {
    const cleanKey = s => String(s || "").toLowerCase().replace(/\([^)]*\)/g, "").replace(/[^a-z0-9]/g, "");
    const recKey = cleanKey(rec.patientName);
    return imtState.records
      .filter(r => {
        if (rec._rmNik16 && r._rmNik16) return rec._rmNik16 === r._rmNik16;
        if (rec.patientId && r.patientId) return r.patientId === rec.patientId;
        return cleanKey(r.patientName) === recKey;
      })
      .sort((a, b) => (a.date || "").localeCompare(b.date || ""));
  }

  function getPreviousRecord(rec) {
    const hist = getPersonHistory(rec).filter(r => r.id !== rec.id && (r.date || "") < (rec.date || ""));
    return hist.length ? hist[hist.length - 1] : null;
  }

  function getMonthlySickSummary(rec) {
    const monthId = rec.monthId || (rec.date || "").slice(0, 7);
    if (!monthId || monthId.length !== 7) {
      return { countDays: 0, episodes: 0, symptoms: [], summaryText: "Alhamdulillah tidak tercatat keluhan sakit selama bulan ini." };
    }
    const merged = getRakerMergedDataset(monthId);
    const norm = s => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
    const cleanName = String(rec.patientName || "").replace(/\([^)]*\)/g, "").trim();
    const aliasMatch = String(rec.patientName || "").match(/\(([^)]+)\)/);
    const candidates = new Set([norm(rec.patientName), norm(cleanName), aliasMatch ? norm(aliasMatch[1]) : ""].filter(Boolean));

    const days = [];
    const symptoms = new Set();
    (merged.dailyReports || []).forEach(dr => {
      if (!(dr.date || "").startsWith(monthId)) return;
      const entries = dr.entries || {};
      const hit = Object.values(entries).find(e => {
        if (rec.patientId && e.patientId === rec.patientId) return true;
        const en = norm(e.name);
        if (!en) return false;
        for (const c of candidates) {
          if (en === c || (en.length >= 4 && c.includes(en)) || (c.length >= 4 && en.includes(c))) return true;
        }
        return false;
      });
      if (hit) {
        days.push(dr.date);
        const k = String(hit.keluhan || "").trim();
        if (k && k !== "-") {
          k.split(/[,;]+/).map(x => x.trim()).filter(Boolean).slice(0, 2).forEach(s => symptoms.add(s));
        }
      }
    });

    if (days.length === 0) {
      return { countDays: 0, episodes: 0, symptoms: [], summaryText: "Alhamdulillah tidak tercatat keluhan sakit selama bulan ini." };
    }
    days.sort();
    let episodes = 1;
    for (let i = 1; i < days.length; i++) {
      const diff = Math.round((Date.parse(days[i]) - Date.parse(days[i - 1])) / 86400000);
      if (diff >= 3) episodes += 1;
    }
    const symList = Array.from(symptoms).slice(0, 3);
    const symPart = symList.length > 0 ? ` (${symList.join(", ")})` : "";
    return {
      countDays: days.length,
      episodes,
      symptoms: symList,
      summaryText: `Tercatat ${episodes}× keluhan sakit${symPart} selama ${days.length} hari pantauan — telah ditangani Tim GSM.`
    };
  }

  function getToneOfRecord(rec) {
    const c = (rec.imtCategory || "").toLowerCase();
    if (c.includes("buruk")) return "danger";
    if (c.includes("kurang") || c.includes("kurus")) return "under";
    if (c.includes("baik") || c.includes("normal")) return "normal";
    if (c.includes("obesitas")) return "obese";
    if (c.includes("lebih") || c.includes("gemuk")) return "over";
    return "neutral";
  }

  function getFilteredRecords(sourceList = null) {
    let rows = sourceList ? [...sourceList] : getRangeBaseRecords();
    if (imtState.filterCategory === "under") {
      rows = rows.filter(r => ["danger", "under"].includes(getToneOfRecord(r)));
    } else if (imtState.filterCategory === "normal") {
      rows = rows.filter(r => getToneOfRecord(r) === "normal");
    } else if (imtState.filterCategory === "over") {
      rows = rows.filter(r => ["over", "obese"].includes(getToneOfRecord(r)));
    } else if (imtState.filterCategory === "flag") {
      rows = rows.filter(r => (r.flags || []).some(f => !/Efek AC/i.test(f)));
    }
    if (imtState.searchQuery) {
      const q = imtState.searchQuery.toLowerCase();
      rows = rows.filter(r =>
        (r.patientName || "").toLowerCase().includes(q) ||
        (r.patientId || "").toLowerCase().includes(q) ||
        (r.kelompok || "").toLowerCase().includes(q) ||
        (r.rmDivisi || "").toLowerCase().includes(q) ||
        (r._rmStatusPeran || "").toLowerCase().includes(q) ||
        (r.imtCategory || "").toLowerCase().includes(q)
      );
    }
    return rows;
  }

  function resolveWaliHp(rec) {
    if (rec.waliHp && rec.waliHp.trim()) return rec.waliHp.trim();
    if (rec.patientId) {
      const p = getAllRekamMedisPatients().find(x => x.id === rec.patientId);
      if (p?.biodata?.waliHp) return p.biodata.waliHp;
    }
    return "";
  }

  // ==================== SYNC FULL 2026 IMT ARCHIVE (JAN–NOV) TO CLOUD ====================
  async function seedNovemberExcel() {
    if (!canWriteClinical()) {
      showToast("⚠️ Hanya Admin/Petugas yang dapat menyinkronkan data IMT ke Cloud.");
      return;
    }
    const sourceList = window.GSM_IMT_ARCHIVE_2026?.records || SEED_IMT_NOV_2026;
    const cloudIds = new Set(imtState.cloudRecords.map(r => r.id));
    const toUpload = sourceList.filter(r => !cloudIds.has(r.id));
    if (toUpload.length === 0) {
      showToast("✅ Seluruh data IMT 2026 sudah tersinkron di Cloud Firestore!");
      return;
    }

    const email = getState().profile?.email || "system@gsm";
    const nowIso = new Date().toISOString();
    let count = 0;

    try {
      for (let i = 0; i < toUpload.length; i += 400) {
        const chunk = toUpload.slice(i, i + 400);
        const batch = writeBatch(db);
        for (const raw of chunk) {
          const cls = raw.tb != null
            ? classifyImt({ bb: raw.bb, tb: raw.tb, gender: raw.gender, ageYears: raw.ageYears, kelompok: raw.kelompok })
            : { imt: null, category: raw.imtCategory || "Menunggu TB", standardUsed: raw.standardUsed || "IMT Dewasa" };
          const flags = Array.isArray(raw.flags) ? raw.flags : evaluateImtFlags(raw);
          const payload = {
            id: raw.id,
            date: raw.date,
            monthId: raw.monthId || raw.date.slice(0, 7),
            periodType: raw.periodType || "bulanan",
            kelompok: raw.kelompok || "Umum",
            patientId: raw.patientId || "",
            patientName: raw.patientName,
            gender: raw.gender || "L",
            ageYears: raw.ageYears ?? null,
            bb: raw.bb,
            tb: raw.tb ?? null,
            lp: raw.lp ?? null,
            sistolik: raw.sistolik ?? null,
            diastolik: raw.diastolik ?? null,
            nadi: raw.nadi ?? null,
            suhu: raw.suhu ?? null,
            imt: cls.imt ?? null,
            imtCategory: cls.category,
            standardUsed: cls.standardUsed,
            flags,
            note: raw.note || "",
            waliHp: raw.waliHp || "",
            createdBy: email,
            updatedAt: nowIso,
            updatedBy: email
          };
          batch.set(doc(db, "imtRecords", raw.id), payload);
          count++;
        }
        await batch.commit();
      }
      showToast(`✅ ${count} data IMT 2026 (Jan–Nov) berhasil disinkronkan ke Cloud!`);
      render();
    } catch (err) {
      console.error("IMT sync error:", err);
      showToast("❌ Gagal menyinkronkan data IMT: " + err.message);
    }
  }

  // ==================== RENDER MAIN IMT PANEL ====================
  function render() {
    const container = document.getElementById("dashPanelImt") || document.getElementById("rmPanelImt");
    if (!container) return;
    // Always refresh RM role/divisi mapping so edits in Tab Rekam Medis reflect immediately
    rebuildMergedRecords();

    const months = getAvailableMonths();
    const startM = imtState.startMonth || getLatestDataMonth();
    const endM = imtState.endMonth || startM;
    const isMultiMonth = startM !== endM;
    const rangeLabel = fmtRangeLabel(startM, endM);
    const activeYear = startM.slice(0, 4) || "2026";
    const latestM = getLatestDataMonth();

    const rawInRange = getRangeBaseRecords();
    const uniqueInRange = collapseRowsByPerson(rawInRange);
    // KPI mini dashboard always computes on unique santri/pengurus (latest status in active range) so headcount never doubles across months!
    const kpiPool = isMultiMonth ? uniqueInRange : rawInRange;
    const displayBase = (isMultiMonth && imtState.listGrouping === "person") ? uniqueInRange : rawInRange;
    const rows = getFilteredRecords(displayBase);

    const totalCount = kpiPool.length;
    const totalChecksCount = rawInRange.length;
    const normalCount = kpiPool.filter(r => getToneOfRecord(r) === "normal").length;
    const underCount = kpiPool.filter(r => ["danger", "under"].includes(getToneOfRecord(r))).length;
    const overCount = kpiPool.filter(r => ["over", "obese"].includes(getToneOfRecord(r))).length;
    const flagCount = kpiPool.filter(r => (r.flags || []).some(f => !/Efek AC/i.test(f))).length;
    const withImtList = kpiPool.filter(r => r.imt != null && Number.isFinite(Number(r.imt)));
    const avgImt = withImtList.length > 0
      ? (withImtList.reduce((s, r) => s + Number(r.imt), 0) / withImtList.length).toFixed(1).replace(".", ",")
      : "-";

    const isSem1 = startM === `${activeYear}-01` && endM === `${activeYear}-06`;
    const isSem2 = startM === `${activeYear}-07` && endM === `${activeYear}-12`;
    const isFullYear = startM === `${activeYear}-01` && endM === `${activeYear}-12`;
    const isLatestSingle = startM === latestM && endM === latestM;

    const filterScopeLabel = imtState.filterKelompok !== "semua"
      ? `${rangeLabel} • ${imtState.filterKelompok}`
      : rangeLabel;

    // Collect active divisions present in data for optional divisi filter
    const activeDivisions = Array.from(new Set(
      imtState.records.map(r => r._rmNormDivisi).filter(Boolean)
    )).sort();

    const writable = canWriteClinical();
    const unsyncedArchCount = imtState.records.filter(r => r._fromArchive).length;

    const seedBannerHtml = (unsyncedArchCount > 0 && writable) ? `
      <div class="info-strip-soap" style="margin-bottom:12px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
        <div>
          <strong>📂 Arsip Antropometri 2026 (Jan–Nov) Otomatis Termuat!</strong>
          <div class="muted-sm">Tersedia <strong>${imtState.records.length} data Antropometri</strong> lintas 7 bulan (Jan, Feb, Apr, Mei, Jun, Jul, Nov 2026). ${unsyncedArchCount} data masih di arsip lokal — klik tombol untuk sinkron ke Cloud.</div>
        </div>
        <button type="button" class="btn-primary" style="white-space:nowrap;" onclick="app.seedImtNovember()">☁️ Sinkron ${unsyncedArchCount} Data ke Cloud</button>
      </div>
    ` : "";

    const distBarHtml = totalCount > 0 ? `
      <div class="imt-dist-bar" title="Normal: ${normalCount}, Kurang: ${underCount}, Lebih/Obesitas: ${overCount}">
        ${underCount > 0 ? `<div class="imt-dist-seg is-under" style="width:${(underCount / totalCount * 100).toFixed(1)}%"></div>` : ""}
        ${normalCount > 0 ? `<div class="imt-dist-seg is-normal" style="width:${(normalCount / totalCount * 100).toFixed(1)}%"></div>` : ""}
        ${overCount > 0 ? `<div class="imt-dist-seg is-over" style="width:${(overCount / totalCount * 100).toFixed(1)}%"></div>` : ""}
      </div>
      <div class="imt-dist-legend">
        <span><i class="imt-dot is-normal"></i> Normal: <strong>${normalCount}</strong> (${Math.round(normalCount / totalCount * 100)}%)</span>
        <span><i class="imt-dot is-under"></i> Gizi Kurang/Kurus: <strong>${underCount}</strong> (${Math.round(underCount / totalCount * 100)}%)</span>
        <span><i class="imt-dot is-over"></i> Gizi Lebih/Obesitas: <strong>${overCount}</strong> (${Math.round(overCount / totalCount * 100)}%)</span>
        <span><i class="imt-dot is-flag"></i> Perlu Cek Ulang TTV/LP: <strong>${flagCount}</strong></span>
      </div>
    ` : "";

    const repairBannerHtml = (isAdmin() && (imtState.cloudRepairCount || 0) > 0) ? `
      <div class="info-strip-soap" style="margin-bottom:12px;background:#FFFBEB;border-color:#FDE68A;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
        <div>
          <strong>🧹 Ditemukan ${imtState.cloudRepairCount} data Cloud lama dengan No. RM lawas / duplikat tanggal sama</strong>
          <div class="muted-sm">Di layar sudah otomatis disatukan berdasarkan Nama, NIK &amp; Tgl Lahir RM. Klik tombol untuk merapikan permanen di Cloud Firestore.</div>
        </div>
        <button type="button" class="btn-primary" style="white-space:nowrap;" onclick="app.repairImtStaleRmCloud()">⚡ Rapikan Permanen di Cloud</button>
      </div>
    ` : "";

    imtState.divReportHostContainerId = "";
    imtState.viewMode = "data";
    const bodyHtml = renderImtDataCards(rows, writable, isMultiMonth);

    container.innerHTML = `
      ${repairBannerHtml}
      ${seedBannerHtml}

      <div class="card-block" style="margin-bottom:12px;">
        <div class="imt-top-bar">
          <div>
            <h2 style="font-size:17px;margin:0;">📏 Pemeriksaan Antropometri</h2>
            <p class="muted-sm" style="margin:2px 0 0;">Tensi, Detak Jantung, Tinggi Badan, Berat Badan, Suhu Badan, Lingkar Perut &amp; Nilai <strong>IMT/U Kemenkes RI (Permenkes No. 2/2020)</strong></p>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            ${writable ? `<button type="button" class="btn-primary" onclick="app.openImtSeqModal()">⚡ Input Satu per Satu</button>` : ""}
            ${writable ? `<button type="button" class="btn-secondary" onclick="app.openImtModal()">+ Input Satuan</button>` : ""}
            ${writable ? `<button type="button" class="btn-secondary" onclick="app.openImtImportModal()">📥 Impor Spreadsheet</button>` : ""}
            <button type="button" class="btn-secondary" onclick="app.openRakerDivisionReport('${esc(endM)}')">📊 Laporan Per Divisi (Raker) →</button>
          </div>
        </div>

        <div class="imt-kpi-grid">
          <div class="imt-kpi-card" onclick="app.setImtCategoryFilter('semua')">
            <div class="imt-kpi-lbl">Terdata (${esc(filterScopeLabel)})</div>
            <div class="imt-kpi-val">${totalCount}</div>
            <div class="imt-kpi-sub">${isMultiMonth ? `${totalChecksCount}× cek • ` : ""}Rata-rata IMT: ${avgImt}</div>
          </div>
          <div class="imt-kpi-card is-normal" onclick="app.setImtCategoryFilter('normal')">
            <div class="imt-kpi-lbl">✅ Gizi Baik / Normal</div>
            <div class="imt-kpi-val">${normalCount}</div>
            <div class="imt-kpi-sub">${totalCount ? Math.round(normalCount / totalCount * 100) : 0}% terdata</div>
          </div>
          <div class="imt-kpi-card is-over" onclick="app.setImtCategoryFilter('over')">
            <div class="imt-kpi-lbl">⚠️ Lebih / Obesitas</div>
            <div class="imt-kpi-val">${overCount}</div>
            <div class="imt-kpi-sub">Kurang/Kurus: ${underCount}</div>
          </div>
          <div class="imt-kpi-card is-flag" onclick="app.setImtCategoryFilter('flag')">
            <div class="imt-kpi-lbl">🩺 Catatan Klinis TTV</div>
            <div class="imt-kpi-val">${flagCount}</div>
            <div class="imt-kpi-sub">Tensi / Nadi / LP</div>
          </div>
        </div>

        ${distBarHtml}
      </div>

      <div class="card-block">
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:10px;">
          <span class="muted-sm" style="font-weight:700;">📅 Rentang Cepat:</span>
          <button type="button" class="chip ${isLatestSingle ? "active" : ""}" onclick="app.applyImtRangePreset('latest')">${esc(fmtMonthLabel(latestM))}</button>
          <button type="button" class="chip ${isSem1 ? "active" : ""}" onclick="app.applyImtRangePreset('sem1')">Jan–Jun ${esc(activeYear)}</button>
          <button type="button" class="chip ${isSem2 ? "active" : ""}" onclick="app.applyImtRangePreset('sem2')">Jul–Des ${esc(activeYear)}</button>
          <button type="button" class="chip ${isFullYear ? "active" : ""}" onclick="app.applyImtRangePreset('year')">Setahun ${esc(activeYear)}</button>
        </div>

        <div class="imt-filter-row" style="gap:8px;flex-wrap:wrap;align-items:center;">
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <select class="select-input imt-sel" style="min-width:142px;" aria-label="Dari Bulan" onchange="app.setImtMonthRange(this.value, '${esc(endM)}')">
              ${months.map(m => `<option value="${esc(m)}" ${m === startM ? "selected" : ""}>${esc(fmtMonthLabel(m))}</option>`).join("")}
            </select>
            <span class="muted-sm" style="font-weight:700;">s/d</span>
            <select class="select-input imt-sel" style="min-width:142px;" aria-label="Sampai Bulan" onchange="app.setImtMonthRange('${esc(startM)}', this.value)">
              ${months.map(m => `<option value="${esc(m)}" ${m === endM ? "selected" : ""}>${esc(fmtMonthLabel(m))}</option>`).join("")}
            </select>
          </div>

          <select class="select-input imt-sel" style="min-width:190px;" aria-label="Filter Kelompok atau Status" onchange="app.setImtKelompokFilter(this.value)">
            <option value="semua" ${imtState.filterKelompok === "semua" ? "selected" : ""}>🏛️ Semua Kelompok / Status</option>
            <optgroup label="Unit / Cabang Pondok">
              <option value="Ashqaf Millenial" ${imtState.filterKelompok === "Ashqaf Millenial" ? "selected" : ""}>Ashqaf Millenial</option>
              <option value="Ashqaf Cheng Ho" ${imtState.filterKelompok === "Ashqaf Cheng Ho" ? "selected" : ""}>Ashqaf Cheng Ho</option>
              <option value="Maryam College" ${imtState.filterKelompok === "Maryam College" ? "selected" : ""}>Maryam College</option>
              <option value="Maryam Kids" ${imtState.filterKelompok === "Maryam Kids" ? "selected" : ""}>Maryam Kids</option>
              <option value="Baby Tahfidz" ${imtState.filterKelompok === "Baby Tahfidz" ? "selected" : ""}>Baby Tahfidz</option>
              <option value="Khusnul Khotimah" ${imtState.filterKelompok === "Khusnul Khotimah" ? "selected" : ""}>Khusnul Khotimah</option>
              <option value="Auladul Jannah" ${imtState.filterKelompok === "Auladul Jannah" ? "selected" : ""}>Auladul Jannah</option>
              <option value="Madrasah Baitullah Generation" ${imtState.filterKelompok === "Madrasah Baitullah Generation" ? "selected" : ""}>Madrasah Baitullah Generation</option>
            </optgroup>
            <optgroup label="Status Peran">
              <option value="Pengurus" ${imtState.filterKelompok === "Pengurus" ? "selected" : ""}>👔 Semua Pengurus / Struktur</option>
              <option value="Santri Belajar" ${imtState.filterKelompok === "Santri Belajar" ? "selected" : ""}>🎓 Santri Belajar</option>
              <option value="Santri Khidmat" ${imtState.filterKelompok === "Santri Khidmat" ? "selected" : ""}>🎓 Santri Khidmat</option>
              <option value="Santri Profesional" ${imtState.filterKelompok === "Santri Profesional" ? "selected" : ""}>🎓 Santri Profesional</option>
              <option value="Ketua Divisi" ${imtState.filterKelompok === "Ketua Divisi" ? "selected" : ""}>👔 Ketua Divisi</option>
              <option value="Wakil Pengasuh" ${imtState.filterKelompok === "Wakil Pengasuh" ? "selected" : ""}>👔 Wakil Pengasuh</option>
              <option value="Wakil Wakil Pengasuh" ${imtState.filterKelompok === "Wakil Wakil Pengasuh" ? "selected" : ""}>👔 Wakil Wakil Pengasuh</option>
              <option value="Staff Kepengasuhan" ${imtState.filterKelompok === "Staff Kepengasuhan" ? "selected" : ""}>👔 Staff Kepengasuhan</option>
            </optgroup>
            ${activeDivisions.length ? `
              <optgroup label="Peran di Pondok (Divisi)">
                ${activeDivisions.map(d => `<option value="${esc(d)}" ${imtState.filterKelompok === d ? "selected" : ""}>${esc(d)}</option>`).join("")}
              </optgroup>
            ` : ""}
          </select>

          <div class="search-box" style="flex:1;min-width:190px;margin:0;">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
            <input type="text" value="${esc(imtState.searchQuery)}" placeholder="Cari nama santri / No. RM..." oninput="app.setImtSearch(this.value)" />
          </div>
        </div>

        <div class="imt-view-switch" style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <div class="filter-chips" style="margin:0;">
            <button type="button" class="chip ${imtState.filterCategory === "semua" ? "active" : ""}" onclick="app.setImtCategoryFilter('semua')">Semua (${totalCount})</button>
            <button type="button" class="chip ${imtState.filterCategory === "normal" ? "active" : ""}" onclick="app.setImtCategoryFilter('normal')">✅ Normal (${normalCount})</button>
            <button type="button" class="chip ${imtState.filterCategory === "under" ? "active" : ""}" onclick="app.setImtCategoryFilter('under')">📉 Kurang (${underCount})</button>
            <button type="button" class="chip ${imtState.filterCategory === "over" ? "active" : ""}" onclick="app.setImtCategoryFilter('over')">📈 Lebih/Obesitas (${overCount})</button>
            <button type="button" class="chip ${imtState.filterCategory === "flag" ? "active" : ""}" onclick="app.setImtCategoryFilter('flag')">🩺 Ada Flag (${flagCount})</button>
          </div>
          ${isMultiMonth ? `
            <div style="display:flex;gap:4px;align-items:center;">
              <button type="button" class="chip ${imtState.listGrouping === "person" ? "active" : ""}" onclick="app.setImtListGrouping('person')">👤 Ringkas per Orang (${uniqueInRange.length})</button>
              <button type="button" class="chip ${imtState.listGrouping === "all" ? "active" : ""}" onclick="app.setImtListGrouping('all')">📅 Semua Catatan (${totalChecksCount})</button>
            </div>
          ` : ""}
        </div>

        ${bodyHtml}
      </div>
    `;
  }

  function renderImtDataCards(rows, writable, isMultiMonth = false) {
    if (rows.length === 0) {
      return `<div class="empty-state" style="padding:28px 12px;">Belum ada data pemeriksaan Antropometri pada rentang &amp; filter ini. Coba ubah rentang bulan/kelompok atau klik <strong>+ Input Antropometri</strong>.</div>`;
    }
    return `
      <div class="imt-list">
        ${rows.map((r, idx) => {
          const tone = getToneOfRecord(r);
          const tdStr = (r.sistolik && r.diastolik) ? `${r.sistolik}/${r.diastolik}` : "-";
          const realFlags = (r.flags || []).filter(f => !/Efek AC/i.test(f));
          const acFlag = (r.flags || []).find(f => /Efek AC/i.test(f));
          const hist = (isMultiMonth && Array.isArray(r._rangeHistory) && r._rangeHistory.length >= 2)
            ? r._rangeHistory
            : getPersonHistory(r);
          const shortM = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agt", "Sep", "Okt", "Nov", "Des"];
          const histStr = hist.length >= 2
            ? hist.map(h => {
                const mIdx = parseInt((h.monthId || h.date || "").slice(5, 7), 10) - 1;
                const imtBit = h.imt != null ? ` (IMT ${fmtNumId(h.imt)})` : "";
                return `${shortM[mIdx] || "?"} ${fmtNumId(h.bb)} kg${isMultiMonth ? imtBit : ""}`;
              }).join(" → ")
            : "";
          const nameClickableHtml = r.patientId
            ? `<button type="button" onclick="app.openCppt('${esc(r.patientId)}')" title="Buka Biodata Lengkap &amp; Riwayat Kesehatan di Tab Rekam Medis" style="background:none;border:none;padding:0;font:inherit;font-weight:800;color:#0F172A;cursor:pointer;text-align:left;text-decoration:underline;text-decoration-color:#CBD5E1;text-underline-offset:3px;">${esc(r.patientName)}</button>`
            : `<strong>${esc(r.patientName)}</strong>`;
          return `
            <div class="imt-row-card is-${tone}">
              <div class="imt-row-head">
                <div>
                  <div class="imt-row-name">
                    <span class="imt-row-num">${idx + 1}.</span>
                    ${nameClickableHtml}
                    ${r.patientId ? `<span class="rm-id-tag">${esc(r.patientId)}</span>` : `<span class="badge-soft" style="background:#FEF3C7;color:#92400E;font-size:10px;">⚠️ Belum tertaut RM</span>`}
                  </div>
                  <div class="imt-row-meta">
                    <span>🏛️ ${esc(r.kelompok || "Ashqaf")}${r.rmDivisi && r.rmDivisi !== r.kelompok ? ` • ${esc(r.rmDivisi)}` : ""}</span> •
                    <span>${r.gender === "P" ? "Perempuan" : "Laki-laki"}</span> •
                    <span>${r.ageYears != null ? `${r.ageYears} thn` : "Usia belum diisi"}</span> •
                    <span>${esc(fmtDateId(r.date))}</span>
                  </div>
                </div>
                <div class="imt-badge-col">
                  <span class="imt-cat-pill is-${tone}">${r.imt != null ? `IMT ${fmtNumId(r.imt)} • ` : ""}${esc(r.imtCategory)}</span>
                  <span class="imt-std-tag">${esc(r.standardUsed)}</span>
                </div>
              </div>

              <div class="imt-metrics-strip">
                <span><strong>TD:</strong> ${tdStr}</span>
                <span><strong>DJ:</strong> ${r.nadi != null ? `${r.nadi} bpm` : "-"}</span>
                <span><strong>TB:</strong> ${r.tb != null ? `${fmtNumId(r.tb)} cm` : "<em>Belum diisi</em>"}</span>
                <span><strong>BB:</strong> ${fmtNumId(r.bb)} kg</span>
                <span><strong>Suhu:</strong> ${r.suhu != null ? `${fmtNumId(r.suhu)}°C` : "-"}</span>
                <span><strong>LP:</strong> ${r.lp != null ? `${fmtNumId(r.lp)} cm` : "-"}</span>
              </div>

              ${histStr ? `<div class="muted-sm" style="margin-top:5px;color:#065F46;font-weight:600;">📈 Tren ${isMultiMonth ? "Rentang" : "BB"} (${hist.length}× cek): ${esc(histStr)}</div>` : ""}
              ${r.note ? `<div class="muted-sm" style="margin-top:3px;">📝 ${esc(r.note)}</div>` : ""}

              ${realFlags.length > 0 ? `
                <div class="imt-flags-row">
                  ${realFlags.map(f => `<span class="imt-flag-chip">⚠️ ${esc(f)}</span>`).join("")}
                </div>
              ` : ""}
              ${acFlag ? `<div class="muted-sm" style="margin-top:4px;">❄️ ${esc(acFlag)}</div>` : ""}

              <div class="imt-row-actions">
                ${r.patientId ? `<button type="button" class="btn-sm btn-sm-primary" onclick="app.openCppt('${esc(r.patientId)}')">🪪 Rekam Medis &amp; Riwayat</button>` : ""}
                ${writable ? `<button type="button" class="btn-sm" onclick="app.openImtModal('${esc(r.id)}')">✏️ Edit</button>` : ""}
                ${isAdmin() ? `<button type="button" class="btn-sm btn-sm-danger" onclick="app.deleteImtRecord('${esc(r.id)}')">🗑️ Hapus</button>` : ""}
              </div>
            </div>
          `;
        }).join("")}
      </div>
    `;
  }

  function renderWaQueueList(rows, sentSet) {
    if (rows.length === 0) {
      return `<div class="empty-state" style="padding:24px;">Tidak ada data santri untuk dikirim.</div>`;
    }
    const sentCount = rows.filter(r => sentSet.has(r.id)).length;
    const pct = Math.round((sentCount / rows.length) * 100);
    return `
      <div class="imt-queue-banner">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <div>
            <strong>📤 Antrean Kirim WA ke Orang Tua (${imtState.reportFormat === "bulanan" ? "Rapor Bulanan Lengkap" : "Update Pekanan Ringkas"})</strong>
            <div class="muted-sm">Klik <strong>Kirim WA</strong> di setiap baris → WhatsApp langsung terbuka dengan rapor Ananda yang sudah jadi. Otomatis tercentang agar tidak dobel kirim!</div>
          </div>
          <div style="display:flex;align-items:center;gap:8px;">
            <span class="badge-soft" style="font-weight:800;">${sentCount}/${rows.length} (${pct}%)</span>
            ${sentCount > 0 ? `<button type="button" class="btn-sm" onclick="app.resetImtSentQueue()">↺ Reset Centang</button>` : ""}
          </div>
        </div>
        <div class="progress-track" style="margin-top:8px;"><div class="progress-fill" style="width:${pct}%"></div></div>
      </div>

      <div class="imt-queue-list">
        ${rows.map((r, idx) => {
          const isSent = sentSet.has(r.id);
          const tone = getToneOfRecord(r);
          const hp = resolveWaliHp(r);
          return `
            <div class="imt-queue-item ${isSent ? "is-sent" : ""}">
              <label class="imt-q-check">
                <input type="checkbox" ${isSent ? "checked" : ""} onchange="app.toggleImtSent('${esc(r.id)}', this.checked)" />
                <span>${idx + 1}.</span>
              </label>
              <div class="imt-q-info">
                <div class="imt-q-name">
                  <strong>${esc(r.patientName)}</strong>
                  <span class="imt-cat-pill is-${tone}" style="font-size:10.5px;padding:2px 7px;">IMT ${fmtNumId(r.imt)} • ${esc(r.imtCategory)}</span>
                </div>
                <div class="muted-sm">${esc(r.kelompok)} • BB ${fmtNumId(r.bb)} kg / TB ${fmtNumId(r.tb)} cm ${hp ? `• 📞 ${esc(hp)}` : "• <em>No. HP wali belum diisi (pilih kontak di WA)</em>"}</div>
              </div>
              <div class="imt-q-btns">
                <button type="button" class="btn-sm" onclick="app.openImtWaPreview('${esc(r.id)}')">👁️</button>
                <button type="button" class="btn-sm" onclick="app.copyImtSingleWa('${esc(r.id)}')">📋 Salin</button>
                <button type="button" class="btn-sm ${isSent ? "" : "btn-sm-wa"}" onclick="app.sendImtSingleWa('${esc(r.id)}', true)">${isSent ? "✅ Kirim Lagi" : "📤 Kirim WA"}</button>
              </div>
            </div>
          `;
        }).join("")}
      </div>
    `;
  }

  // ==================== INDIVIDUAL & BULK WA / PDF / CSV ACTIONS ====================

  function getWaTextForRecord(rec) {
    const prev = getPreviousRecord(rec);
    const sick = getMonthlySickSummary(rec);
    return buildParentWaReport(rec, prev, sick, imtState.reportFormat);
  }

  function copyToClipboard(txt, okMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(() => showToast(okMsg)).catch(() => fallbackCopy(txt, okMsg));
    } else {
      fallbackCopy(txt, okMsg);
    }
  }

  function fallbackCopy(txt, okMsg) {
    const ta = document.createElement("textarea");
    ta.value = txt;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
    showToast(okMsg);
  }

  function openWaPreview(recordId) {
    const rec = imtState.records.find(r => r.id === recordId);
    if (!rec) return;
    imtState.previewRecordId = recordId;
    document.getElementById("imtWaModalTitle").textContent = `📤 Rapor WA Wali — ${rec.patientName}`;
    document.getElementById("imtWaModalSub").textContent = `${rec.kelompok} • IMT ${fmtNumId(rec.imt)} (${rec.imtCategory}) • ${rec.standardUsed}`;
    document.getElementById("btnImtPrevBulanan").classList.toggle("active", imtState.reportFormat === "bulanan");
    document.getElementById("btnImtPrevPekanan").classList.toggle("active", imtState.reportFormat === "pekanan");
    document.getElementById("imtWaPreviewText").value = getWaTextForRecord(rec);
    document.getElementById("modalImtWaPreview").classList.remove("hidden");
  }

  function switchWaPreviewFormat(fmt) {
    imtState.reportFormat = fmt;
    if (imtState.previewRecordId) openWaPreview(imtState.previewRecordId);
    render();
  }

  function copyWaPreviewText() {
    const txt = document.getElementById("imtWaPreviewText").value;
    copyToClipboard(txt, "📋 Rapor WA orang tua berhasil disalin!");
  }

  function sendWaPreviewToWa() {
    const rec = imtState.records.find(r => r.id === imtState.previewRecordId);
    const txt = document.getElementById("imtWaPreviewText").value;
    const hp = rec ? normalizeWaPhone(resolveWaliHp(rec)) : "";
    const url = hp ? `https://wa.me/${hp}?text=${encodeURIComponent(txt)}` : `https://wa.me/?text=${encodeURIComponent(txt)}`;
    window.open(url, "_blank", "noopener,noreferrer");
    if (rec) markSent(rec.id, true);
  }

  function copySingleWa(recordId) {
    const rec = imtState.records.find(r => r.id === recordId);
    if (!rec) return;
    copyToClipboard(getWaTextForRecord(rec), `📋 Rapor WA ${rec.patientName} disalin!`);
  }

  function sendSingleWa(recordId, autoMark = true) {
    const rec = imtState.records.find(r => r.id === recordId);
    if (!rec) return;
    const txt = getWaTextForRecord(rec);
    const hp = normalizeWaPhone(resolveWaliHp(rec));
    const url = hp ? `https://wa.me/${hp}?text=${encodeURIComponent(txt)}` : `https://wa.me/?text=${encodeURIComponent(txt)}`;
    window.open(url, "_blank", "noopener,noreferrer");
    if (autoMark) markSent(rec.id, true);
  }

  function markSent(recordId, val) {
    const set = getSentSet();
    if (val) set.add(recordId);
    else set.delete(recordId);
    saveSentSet(set);
    if (imtState.viewMode === "queue") render();
  }

  function resetSentQueue() {
    saveSentSet(new Set());
    render();
    showToast("↺ Status centang antrean WA direset");
  }

  function buildAllWaPackText() {
    const rows = getFilteredRecords();
    if (rows.length === 0) return "";
    const header = [
      `PAKET RAPOR KESEHATAN & IMT SANTRI — PER ORANG TUA`,
      `Griya Sehat Maryam (Ashqaf & Maryam College)`,
      `Periode: ${fmtMonthLabel(imtState.selectedMonth)} | Format: ${imtState.reportFormat === "bulanan" ? "Rapor Bulanan Lengkap" : "Update Pekanan Ringkas"}`,
      `Total Santri: ${rows.length} orang`,
      `====================================================================`,
      ""
    ].join("\n");

    const blocks = rows.map((r, idx) => {
      const hp = resolveWaliHp(r);
      return [
        `--- [${idx + 1}/${rows.length}] WALI ANANDA: ${r.patientName.toUpperCase()} (${r.kelompok || "-"})${hp ? ` | HP: ${hp}` : ""} ---`,
        "",
        getWaTextForRecord(r),
        "",
        "====================================================================",
        ""
      ].join("\n");
    });
    return header + blocks.join("\n");
  }

  function downloadAllWaTxt() {
    const rows = getFilteredRecords();
    if (rows.length === 0) {
      showToast("⚠️ Tidak ada data IMT untuk diekspor.");
      return;
    }
    const content = buildAllWaPackText();
    const blob = new Blob(["\uFEFF" + content], { type: "text/plain;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `Rapor_WA_Wali_IMT_${imtState.selectedMonth}_${imtState.reportFormat}_${rows.length}santri.txt`;
    a.click();
    showToast(`📥 ${rows.length} rapor WA per orang tua diunduh (.txt)!`);
  }

  function copyAllWaText() {
    const rows = getFilteredRecords();
    if (rows.length === 0) {
      showToast("⚠️ Tidak ada data IMT untuk disalin.");
      return;
    }
    copyToClipboard(buildAllWaPackText(), `📋 Semua ${rows.length} rapor WA per orang tua disalin!`);
  }

  function printBulkPdf() {
    const rows = getFilteredRecords();
    if (rows.length === 0) {
      showToast("⚠️ Tidak ada data IMT untuk dicetak.");
      return;
    }
    const sheet = document.getElementById("imtBulkPrintSheet");
    if (!sheet) return;
    const isBulanan = imtState.reportFormat === "bulanan";
    const periodTitle = isBulanan
      ? `RAPOR KESEHATAN BULANAN SANTRI — ${fmtMonthLabel(imtState.selectedMonth).toUpperCase()}`
      : `LAPORAN PEKANAN PEMERIKSAAN IMT — ${fmtMonthLabel(imtState.selectedMonth).toUpperCase()}`;

    sheet.innerHTML = rows.map((r, idx) => {
      const prev = getPreviousRecord(r);
      const sick = getMonthlySickSummary(r);
      const conclusion = buildAutoConclusion(r, prev, sick).replace(/\*([^*]+)\*/g, "<strong>$1</strong>");
      const tone = getToneOfRecord(r);
      const tdStr = (r.sistolik && r.diastolik) ? `${r.sistolik}/${r.diastolik} mmHg` : "-";
      const clsInfo = classifyImt({ bb: r.bb, tb: r.tb, gender: r.gender, ageYears: r.ageYears, kelompok: r.kelompok });
      const bbDelta = (prev && prev.bb != null)
        ? (() => {
            const d = Math.round((Number(r.bb) - Number(prev.bb)) * 10) / 10;
            return `${d >= 0 ? "+" : ""}${fmtNumId(d)} kg dr ${fmtNumId(prev.bb)} kg`;
          })()
        : "Pemeriksaan awal";

      return `
        <article class="imt-print-page">
          <div class="imt-p-kop">
            <div class="imt-p-kop-brand">
              <img src="assets/logo-gsm-banner.png" alt="Griya Sehat Maryam" class="imt-p-kop-logo" />
              <div>
                <div class="imt-p-org">GRIYA SEHAT MARYAM (GSM) • PONDOK ASHQAF &amp; MARYAM COLLEGE</div>
                <h1 class="imt-p-title">${esc(periodTitle)}</h1>
                <div class="imt-p-sub">Naik level bersama Al-Qur'an, Sholat, Infaq • Standar Acuan: Kemenkes RI (Permenkes No. 2 Tahun 2020)</div>
              </div>
            </div>
            <div class="imt-p-num">Lembar ${idx + 1} / ${rows.length}</div>
          </div>

          <div class="imt-p-ident">
            <div><span>Nama Santri</span><strong>${esc(r.patientName)}</strong></div>
            <div><span>Kelompok / Unit</span><strong>${esc(r.kelompok || "-")}</strong></div>
            <div><span>No. Rekam Medis</span><strong>${esc(r.patientId || "Belum ditautkan")}</strong></div>
            <div><span>JK / Usia</span><strong>${r.gender === "P" ? "Perempuan" : "Laki-laki"} • ${r.ageYears != null ? `${r.ageYears} Tahun` : "-"}</strong></div>
            <div><span>Tanggal Pemeriksaan</span><strong>${esc(fmtDateId(r.date))}</strong></div>
            <div><span>Acuan Klasifikasi</span><strong>${esc(r.standardUsed)}</strong></div>
          </div>

          <div class="imt-p-hero is-${tone}">
            <div>
              <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.04em;">Status Gizi &amp; Indeks Massa Tubuh</div>
              <div style="font-size:24px;font-weight:800;margin-top:2px;">${r.imt != null ? `IMT ${fmtNumId(r.imt)} — ` : ""}${esc(r.imtCategory)}</div>
              <div style="font-size:11.5px;margin-top:2px;opacity:0.9;">${esc(clsInfo.detail || "Lengkapi Tinggi Badan (TB) untuk perhitungan IMT lengkap")}</div>
            </div>
            <div style="text-align:right;font-size:12px;">
              <div>Tren BB: <strong>${esc(bbDelta)}</strong></div>
            </div>
          </div>

          <div class="imt-p-sec-title">1. Data Antropometri &amp; Tanda-Tanda Vital (TTV)</div>
          <div class="imt-p-grid6">
            <div class="imt-p-box"><span>Berat Badan</span><strong>${fmtNumId(r.bb)} kg</strong></div>
            <div class="imt-p-box"><span>Tinggi Badan</span><strong>${r.tb != null ? `${fmtNumId(r.tb)} cm` : "-"}</strong></div>
            <div class="imt-p-box"><span>Lingkar Perut</span><strong>${r.lp != null ? `${fmtNumId(r.lp)} cm` : "-"}</strong></div>
            <div class="imt-p-box"><span>Tekanan Darah</span><strong>${tdStr}</strong></div>
            <div class="imt-p-box"><span>Denyut Jantung</span><strong>${r.nadi != null ? `${r.nadi} bpm` : "-"}</strong></div>
            <div class="imt-p-box"><span>Suhu Badan</span><strong>${r.suhu != null ? `${fmtNumId(r.suhu)}°C` : "-"}</strong></div>
          </div>

          ${isBulanan ? `
            <div class="imt-p-sec-title">2. Rekap Riwayat Kesehatan Bulan ${esc(fmtMonthLabel(r.monthId))}</div>
            <div class="imt-p-text-box">${esc(sick.summaryText)}</div>
          ` : ""}

          <div class="imt-p-sec-title">${isBulanan ? "3" : "2"}. Kesimpulan &amp; Saran Tim Griya Sehat Maryam</div>
          <div class="imt-p-text-box">${conclusion}</div>

          <div class="imt-p-footer">
            <div>
              <div style="font-size:11px;color:#475569;">Semoga Ananda senantiasa diberikan kesehatan, kekuatan, dan keberkahan dalam menuntut ilmu. Aamiin.</div>
              <div style="font-size:10px;color:#64748B;margin-top:4px;">Dicetak otomatis dari GSM Workspace Cloud • ${esc(fmtDateId(getState().todayIso))}</div>
            </div>
            <div style="text-align:right;min-width:190px;">
              <div style="font-size:11px;color:#475569;">Mengetahui,</div>
              <div style="font-size:12px;font-weight:800;color:#065F46;margin-top:26px;">Tim Griya Sehat Maryam (GSM)</div>
              <div style="font-size:10.5px;color:#64748B;">Ashqaf &amp; Maryam College</div>
            </div>
          </div>
        </article>
      `;
    }).join("");

    document.body.classList.add("printing-imt-bulk");
    const cleanupPrint = () => {
      document.body.classList.remove("printing-imt-bulk");
      window.removeEventListener("afterprint", cleanupPrint);
    };
    window.addEventListener("afterprint", cleanupPrint);
    setTimeout(() => window.print(), 120);
  }

  function exportCsv() {
    const rows = getFilteredRecords();
    if (rows.length === 0) {
      showToast("⚠️ Tidak ada data IMT untuk diekspor.");
      return;
    }
    const headers = [
      "No", "Tanggal", "Periode", "Kelompok", "No RM", "Nama Santri", "JK", "Usia (thn)",
      "BB (kg)", "TB (cm)", "LP (cm)", "IMT", "Kategori IMT", "Standar Acuan",
      "Tekanan Darah", "Nadi (bpm)", "Suhu (C)", "Catatan Klinis / Flag",
      "Riwayat Sakit Bulan Ini", "Kesimpulan & Saran GSM", "No HP Wali"
    ];
    const q = safeImtCsvCell;
    const lines = [headers.map(q).join(",")];
    rows.forEach((r, i) => {
      const prev = getPreviousRecord(r);
      const sick = getMonthlySickSummary(r);
      const conc = buildAutoConclusion(r, prev, sick).replace(/\*/g, "");
      const td = (r.sistolik && r.diastolik) ? `${r.sistolik}/${r.diastolik}` : "";
      lines.push([
        i + 1, r.date, r.periodType, r.kelompok, r.patientId || "", r.patientName,
        r.gender, r.ageYears ?? "", r.bb, r.tb, r.lp ?? "", r.imt, r.imtCategory,
        r.standardUsed, td, r.nadi ?? "", r.suhu ?? "", (r.flags || []).join("; "),
        sick.summaryText, conc, resolveWaliHp(r)
      ].map(q).join(","));
    });
    const blob = new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `Rekap_IMT_GSM_${imtState.selectedMonth}_${rows.length}santri.csv`;
    a.click();
    showToast(`📊 Excel CSV (${rows.length} santri) berhasil diunduh!`);
  }

  // ==================== MODAL: INPUT / EDIT 1 SANTRI ====================

  function openModal(recordId = null) {
    if (!canWriteClinical()) {
      showToast("⚠️ Hanya Admin/Petugas yang dapat mengisi pemeriksaan IMT.");
      return;
    }
    const rec = recordId ? imtState.records.find(r => r.id === recordId) : null;
    imtState.editingId = rec ? rec.id : null;

    document.getElementById("imtModalTitle").textContent = rec ? "✏️ Edit Data Pemeriksaan Antropometri" : "📏 Input Pemeriksaan Antropometri";
    document.getElementById("imtRecordId").value = rec ? rec.id : "";
    document.getElementById("imtDate").value = rec ? rec.date : getState().todayIso;
    document.getElementById("imtPeriodType").value = rec ? rec.periodType : "bulanan";
    document.getElementById("imtKelompok").value = rec ? (rec.kelompok || IMT_KELOMPOK_PRESETS[0]) : (imtState.filterKelompok !== "semua" ? imtState.filterKelompok : IMT_KELOMPOK_PRESETS[0]);
    document.getElementById("imtPatientId").value = rec ? (rec.patientId || "") : "";
    document.getElementById("imtPatientName").value = rec ? rec.patientName : "";
    document.getElementById("imtGender").value = rec ? (rec.gender || "L") : "L";
    document.getElementById("imtAgeYears").value = rec && rec.ageYears != null ? rec.ageYears : "";
    document.getElementById("imtWaliHp").value = rec ? (rec.waliHp || "") : "";
    document.getElementById("imtBb").value = rec ? rec.bb : "";
    document.getElementById("imtTb").value = rec ? rec.tb : "";
    document.getElementById("imtLp").value = rec && rec.lp != null ? rec.lp : "";
    document.getElementById("imtSistolik").value = rec && rec.sistolik != null ? rec.sistolik : "";
    document.getElementById("imtDiastolik").value = rec && rec.diastolik != null ? rec.diastolik : "";
    document.getElementById("imtNadi").value = rec && rec.nadi != null ? rec.nadi : "";
    document.getElementById("imtSuhu").value = rec && rec.suhu != null ? rec.suhu : "";
    document.getElementById("imtNote").value = rec ? (rec.note || "") : "";
    document.getElementById("imtRmLookupResults").classList.add("hidden");
    document.getElementById("imtRmSearchInput").value = "";

    const linkedRm = rec?.patientId ? getAllRekamMedisPatients().find(x => x.id === rec.patientId) : null;
    syncSingleModalIdentityUi(linkedRm, Boolean(rec && !linkedRm));
    updateLivePreview();
    document.getElementById("modalImtRecord").classList.remove("hidden");
  }

  function syncSingleModalIdentityUi(rmPatient, forceShowManual = false) {
    const card = document.getElementById("imtRmIdentityCard");
    const manualWrap = document.getElementById("imtManualIdentityWrap");
    if (!card || !manualWrap) return;
    if (rmPatient) {
      const dateVal = document.getElementById("imtDate")?.value || getState().todayIso;
      const age = resolvePatientAgeYears(rmPatient, dateVal);
      const cabang = inferCabangUnit(rmPatient);
      const statusPeran = inferStatusPeran(rmPatient);
      const divisi = inferPeranDivisi(rmPatient) || rmPatient.divisi || "";
      const jkLabel = rmPatient.gender === "P" ? "♀️ Perempuan" : "♂️ Laki-laki";
      card.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;flex-wrap:wrap;">
          <div>
            <div style="font-weight:800;font-size:14.5px;color:#0F172A;">
              ${esc(rmPatient.name)} <span class="badge-soft mono" style="font-size:11px;">${esc(rmPatient.id)}</span>
            </div>
            <div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:5px;">
              <span class="badge-soft" style="background:#ECFDF5;color:#065F46;font-size:11px;">📍 ${esc(cabang)}</span>
              <span class="badge-soft" style="font-size:11px;">🎓 ${esc(statusPeran)}</span>
              ${divisi ? `<span class="badge-soft" style="font-size:11px;">🏛️ ${esc(divisi)}</span>` : ""}
              <span class="badge-soft" style="font-size:11px;">${jkLabel}${age != null ? `, ${age} thn` : ""}</span>
            </div>
            <div class="muted-sm" style="font-size:11px;margin-top:4px;">✅ Cabang, Status Peran, JK &amp; Usia otomatis mengikuti Master Rekam Medis — cukup isi angka ukur di bawah.</div>
          </div>
          <button type="button" class="btn-secondary" style="padding:4px 8px;font-size:11px;" onclick="app.toggleImtManualIdentity()">✏️ Ubah Manual</button>
        </div>
      `;
      card.classList.remove("hidden");
      manualWrap.classList.toggle("hidden", !forceShowManual);
    } else {
      card.classList.add("hidden");
      card.innerHTML = "";
      manualWrap.classList.toggle("hidden", !forceShowManual);
    }
  }

  function toggleImtManualIdentity() {
    const manualWrap = document.getElementById("imtManualIdentityWrap");
    if (manualWrap) manualWrap.classList.toggle("hidden");
  }

  function searchRmForImt(query) {
    const box = document.getElementById("imtRmLookupResults");
    const q = String(query || "").trim().toLowerCase();
    if (q.length < 2) {
      box.classList.add("hidden");
      box.innerHTML = "";
      return;
    }
    const all = getAllRekamMedisPatients();
    const hits = all.filter(p =>
      (p.name || "").toLowerCase().includes(q) ||
      (p.id || "").toLowerCase().includes(q) ||
      (p.biodata?.namaLengkap || p.biodata?.namaKtp || "").toLowerCase().includes(q)
    ).slice(0, 8);

    if (hits.length === 0) {
      box.innerHTML = `<div class="muted-sm" style="padding:8px;">Tidak ditemukan di Direktori RM — klik <button type="button" class="btn-secondary" style="padding:2px 8px;font-size:11px;" onclick="app.toggleImtManualIdentity()">Isi Manual</button></div>`;
      box.classList.remove("hidden");
      return;
    }
    box.innerHTML = hits.map(p => {
      const age = resolvePatientAgeYears(p, document.getElementById("imtDate").value);
      const cabang = inferCabangUnit(p);
      return `
        <button type="button" class="rm-search-item" onclick="app.pickImtRmPatient('${esc(p.id)}')">
          <div><strong>${esc(p.name)}</strong> <span class="rm-id-tag">${esc(p.id)}</span></div>
          <div class="muted-sm">📍 ${esc(cabang)} • ${esc(inferStatusPeran(p))} • ${p.gender === "P" ? "P" : "L"}${age != null ? ` • ${age} thn` : ""}</div>
        </button>
      `;
    }).join("");
    box.classList.remove("hidden");
  }

  function pickRmPatient(patientId) {
    const p = getAllRekamMedisPatients().find(x => x.id === patientId);
    if (!p) return;
    const dateVal = document.getElementById("imtDate").value || getState().todayIso;
    const age = resolvePatientAgeYears(p, dateVal);
    const cabang = inferCabangUnit(p);
    document.getElementById("imtPatientId").value = p.id;
    document.getElementById("imtPatientName").value = p.name;
    document.getElementById("imtKelompok").value = cabang;
    document.getElementById("imtGender").value = p.gender === "P" ? "P" : "L";
    document.getElementById("imtAgeYears").value = age != null ? age : "";
    if (p.biodata?.waliHp) document.getElementById("imtWaliHp").value = p.biodata.waliHp;
    document.getElementById("imtRmLookupResults").classList.add("hidden");
    document.getElementById("imtRmSearchInput").value = "";
    syncSingleModalIdentityUi(p, false);
    updateLivePreview();
    setTimeout(() => document.getElementById("imtBb")?.focus(), 40);
    showToast(`✅ ${p.name} (${cabang}${age != null ? `, ${age} thn` : ""}) — siap isi angka ukur!`);
  }

  function updateLivePreview() {
    const box = document.getElementById("imtLivePreview");
    if (!box) return;
    const bb = parseDecimalInput(document.getElementById("imtBb").value);
    const tb = parseDecimalInput(document.getElementById("imtTb").value);
    const gender = document.getElementById("imtGender").value || "L";
    const kelompok = document.getElementById("imtKelompok").value || "";
    const ageRaw = document.getElementById("imtAgeYears").value.trim();
    const ageYears = ageRaw !== "" ? parseInt(ageRaw, 10) : null;
    if (!Number.isFinite(bb) || !Number.isFinite(tb) || bb < 2 || tb < 40) {
      box.innerHTML = `<div class="muted-sm">Isi <strong>Berat Badan (kg)</strong> &amp; <strong>Tinggi Badan (cm)</strong> untuk melihat hasil IMT/U Kemenkes secara langsung.</div>`;
      return;
    }
    const cls = classifyImt({ bb, tb, gender, ageYears, kelompok });
    const sis = document.getElementById("imtSistolik").value ? parseInt(document.getElementById("imtSistolik").value, 10) : null;
    const dia = document.getElementById("imtDiastolik").value ? parseInt(document.getElementById("imtDiastolik").value, 10) : null;
    const bpInvalid = sis != null && dia != null && sis <= dia;
    const flags = evaluateImtFlags({
      gender, ageYears,
      lp: document.getElementById("imtLp").value ? parseDecimalInput(document.getElementById("imtLp").value) : null,
      sistolik: bpInvalid ? null : sis,
      diastolik: bpInvalid ? null : dia,
      nadi: document.getElementById("imtNadi").value ? parseInt(document.getElementById("imtNadi").value, 10) : null,
      suhu: document.getElementById("imtSuhu").value ? parseDecimalInput(document.getElementById("imtSuhu").value) : null
    });
    if (bpInvalid) flags.unshift(`Tensi terbalik/tidak valid (${sis}/${dia}) — Sistolik wajib lebih besar dari Diastolik!`);
    box.innerHTML = `
      <div class="imt-live-card is-${cls.tone}">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <div>
            <strong>IMT ${fmtNumId(cls.imt)} — ${esc(cls.category)}</strong>
            <div style="font-size:11.5px;opacity:0.9;">${esc(cls.standardUsed)} • ${esc(cls.detail)}</div>
          </div>
        </div>
        ${flags.length > 0 ? `<div style="margin-top:6px;font-size:11.5px;">${flags.map(f => `• ⚠️ ${esc(f)}`).join("<br/>")}</div>` : ""}
      </div>
    `;
  }

  async function submitRecord(e, saveAndNext = false) {
    if (e && e.preventDefault) e.preventDefault();
    if (!canWriteClinical() || imtState.saving) return;

    // Enforce HTML5 native validation even when triggered by "Simpan & Input Berikutnya" (type="button")
    const formEl = document.getElementById("imtRecordForm");
    if (saveAndNext && formEl && !formEl.reportValidity()) return;

    imtState.saving = true;
    const btn = document.getElementById("btnSaveImtRecord");
    const btnNext = document.getElementById("btnSaveImtAndNext");
    if (btn) btn.disabled = true;
    if (btnNext) btnNext.disabled = true;

    try {
      const date = document.getElementById("imtDate").value || getState().todayIso;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        throw new Error("Format tanggal pemeriksaan harus YYYY-MM-DD yang valid.");
      }
      const monthId = date.slice(0, 7);
      const periodType = document.getElementById("imtPeriodType").value === "pekanan" ? "pekanan" : "bulanan";
      const kelompok = (document.getElementById("imtKelompok").value || "Umum").trim().slice(0, 80);
      let patientId = (document.getElementById("imtPatientId").value || "").trim().slice(0, 64);
      const patientName = (document.getElementById("imtPatientName").value || "").trim().slice(0, 120);
      // Auto-link to official Rekam Medis if exact/unique match exists so zero IMT records miss RM!
      if (!patientId && patientName) {
        const autoMatch = matchPatientFromDirectory(patientName);
        if (autoMatch?.id) patientId = autoMatch.id.slice(0, 64);
      }
      const gender = document.getElementById("imtGender").value === "P" ? "P" : "L";

      const ageRaw = document.getElementById("imtAgeYears").value.trim();
      let ageYears = null;
      if (ageRaw !== "") {
        const parsedAge = parseInt(ageRaw, 10);
        if (!Number.isInteger(parsedAge) || parsedAge < 0 || parsedAge > 120) {
          throw new Error("Usia harus berupa angka bulat antara 0–120 tahun.");
        }
        ageYears = parsedAge;
      }

      const bbParsed = parseDecimalInput(document.getElementById("imtBb").value);
      if (!patientName) throw new Error("Nama santri wajib diisi.");
      if (bbParsed == null || !Number.isFinite(bbParsed) || bbParsed < 2 || bbParsed > 300) {
        throw new Error("Berat Badan (BB) wajib angka antara 2–300 kg.");
      }
      const bb = Math.round(bbParsed * 10) / 10;

      const tbParsed = parseDecimalInput(document.getElementById("imtTb").value);
      if (tbParsed != null && (!Number.isFinite(tbParsed) || tbParsed < 40 || tbParsed > 250)) {
        throw new Error("Tinggi Badan (TB) harus antara 40–250 cm.");
      }
      const tb = tbParsed != null ? Math.round(tbParsed * 10) / 10 : null;

      const lpParsed = parseDecimalInput(document.getElementById("imtLp").value);
      if (lpParsed != null && (!Number.isFinite(lpParsed) || lpParsed < 20 || lpParsed > 200)) {
        throw new Error("Lingkar Perut (LP) harus antara 20–200 cm.");
      }
      const lp = lpParsed != null ? Math.round(lpParsed * 10) / 10 : null;

      const sisRaw = document.getElementById("imtSistolik").value.trim();
      const diaRaw = document.getElementById("imtDiastolik").value.trim();
      const nadiRaw = document.getElementById("imtNadi").value.trim();
      const suhuParsed = parseDecimalInput(document.getElementById("imtSuhu").value);

      const sistolik = sisRaw !== "" ? parseInt(sisRaw, 10) : null;
      const diastolik = diaRaw !== "" ? parseInt(diaRaw, 10) : null;
      const nadi = nadiRaw !== "" ? parseInt(nadiRaw, 10) : null;
      const suhu = suhuParsed != null ? Math.round(suhuParsed * 10) / 10 : null;

      if ((sistolik != null && diastolik == null) || (sistolik == null && diastolik != null)) {
        throw new Error("Tekanan darah harus diisi lengkap (Sistolik dan Diastolik bersamaan).");
      }
      if (sistolik != null && (!Number.isInteger(sistolik) || sistolik < 40 || sistolik > 300)) {
        throw new Error("Tensi Sistolik harus antara 40–300 mmHg.");
      }
      if (diastolik != null && (!Number.isInteger(diastolik) || diastolik < 20 || diastolik > 200)) {
        throw new Error("Tensi Diastolik harus antara 20–200 mmHg.");
      }
      if (sistolik != null && diastolik != null && sistolik <= diastolik) {
        throw new Error(`Tensi tidak valid (${sistolik}/${diastolik}): nilai Sistolik wajib lebih besar dari Diastolik.`);
      }
      if (nadi != null && (!Number.isInteger(nadi) || nadi < 20 || nadi > 250)) {
        throw new Error("Denyut Nadi harus antara 20–250 bpm.");
      }
      if (suhu != null && (!Number.isFinite(suhu) || suhu < 30 || suhu > 45)) {
        throw new Error("Suhu badan harus antara 30,0–45,0 °C.");
      }

      const note = (document.getElementById("imtNote").value || "").trim().slice(0, 400);
      const waliHp = (document.getElementById("imtWaliHp").value || "").trim().slice(0, 30);

      const cls = (tb != null && Number.isFinite(tb))
        ? classifyImt({ bb, tb, gender, ageYears, kelompok })
        : {
            imt: null,
            category: "Menunggu TB",
            standardUsed: (ageYears != null && ageYears <= 4)
              ? "IMT/U (0-4 thn)"
              : ((ageYears != null && ageYears <= 18) ? "IMT/U (5-18 thn)" : (isPediatricKelompok(kelompok) ? "Menunggu Usia" : "IMT Dewasa"))
          };
      if (cls.imt != null && (cls.imt < 5 || cls.imt > 80)) {
        throw new Error(`Hasil IMT tidak wajar (${cls.imt}). Periksa kembali input BB (${bb} kg) dan TB (${tb} cm).`);
      }

      const flags = evaluateImtFlags({ gender, ageYears, lp, sistolik, diastolik, nadi, suhu });
      const existing = imtState.editingId ? imtState.records.find(r => r.id === imtState.editingId) : null;
      const detId = buildDeterministicImtId(date, patientId, patientName);
      const sameDateExisting = !existing ? imtState.cloudRecords.find(r => r.id === detId) : null;
      const id = existing ? existing.id : detId;
      const email = getState().profile?.email || "petugas@gsm";

      const payload = {
        id, date, monthId, periodType, kelompok, patientId, patientName, gender, ageYears,
        bb, tb, lp, sistolik, diastolik, nadi, suhu,
        imt: cls.imt ?? null,
        imtCategory: cls.category,
        standardUsed: cls.standardUsed,
        flags, note, waliHp,
        createdBy: existing?.createdBy || sameDateExisting?.createdBy || email,
        updatedAt: new Date().toISOString(),
        updatedBy: email
      };

      await setDoc(doc(db, "imtRecords", id), payload);
      if (typeof writeAuditLog === "function") {
        writeAuditLog({
          entity: "imt",
          docId: id,
          action: existing ? "update" : "create",
          summary: `${existing ? "Ubah" : "Catat"} IMT ${patientName} (${date}): BB ${bb}kg, TB ${tb ?? "-"}cm, IMT ${cls.imt ?? "-"} (${cls.category})`,
          before: existing ? { bb: existing.bb, tb: existing.tb, imt: existing.imt, imtCategory: existing.imtCategory, sistolik: existing.sistolik, diastolik: existing.diastolik } : null,
          after: { bb, tb, imt: cls.imt, imtCategory: cls.category, sistolik, diastolik }
        });
      }
      imtState.selectedMonth = monthId;
      imtState.startMonth = monthId;
      imtState.endMonth = monthId;
      imtState.monthAutoPicked = true;
      showToast(`✅ IMT ${patientName} (${cls.imt != null ? `${cls.imt} — ` : ""}${cls.category}) tersimpan!`);

      if (saveAndNext) {
        // Keep date, periodType, kelompok, gender — clear patient fields for fast rounding!
        imtState.editingId = null;
        document.getElementById("imtRecordId").value = "";
        document.getElementById("imtPatientId").value = "";
        document.getElementById("imtPatientName").value = "";
        document.getElementById("imtAgeYears").value = "";
        document.getElementById("imtWaliHp").value = "";
        document.getElementById("imtBb").value = "";
        document.getElementById("imtTb").value = "";
        document.getElementById("imtLp").value = "";
        document.getElementById("imtSistolik").value = "";
        document.getElementById("imtDiastolik").value = "";
        document.getElementById("imtNadi").value = "";
        document.getElementById("imtSuhu").value = "";
        document.getElementById("imtNote").value = "";
        updateLivePreview();
        document.getElementById("imtRmSearchInput").focus();
      } else {
        closeModal("modalImtRecord");
      }
      render();
    } catch (err) {
      console.error("Save IMT error:", err);
      showToast("❌ Gagal menyimpan IMT: " + err.message);
    } finally {
      imtState.saving = false;
      if (btn) btn.disabled = false;
      if (btnNext) btnNext.disabled = false;
    }
  }

  async function deleteRecord(recordId) {
    if (!isAdmin()) return;
    const rec = imtState.records.find(r => r.id === recordId);
    if (!rec) return;
    if (!confirm(`Hapus data Antropometri "${rec.patientName}" (${fmtDateId(rec.date)}) dari Cloud?`)) return;
    try {
      const idsToDelete = Array.from(new Set([recordId, ...(rec._dupIds || [])]));
      for (const delId of idsToDelete) {
        await deleteDoc(doc(db, "imtRecords", delId)).catch(() => {});
        markImtArchiveDeleted(delId);
      }
      if (typeof writeAuditLog === "function") {
        writeAuditLog({
          entity: "imt",
          docId: recordId,
          action: "delete",
          summary: `Hapus data Antropometri ${rec.patientName} (${rec.date})`,
          before: { patientName: rec.patientName, date: rec.date, bb: rec.bb, tb: rec.tb, imt: rec.imt },
          after: null
        });
      }
      rebuildMergedRecords();
      render();
      showToast("🗑️ Data Antropometri berhasil dihapus");
    } catch (err) {
      showToast("❌ Gagal menghapus: " + err.message);
    }
  }

  // ==================== MODAL: NATIVE EXCEL (.xlsx/.xls) & SPREADSHEET AUTO-SORT IMPORT ====================

  function openImportModal() {
    if (!canWriteClinical()) return;
    imtState.importDraftRows = [];
    imtState.importSkippedRows = [];
    imtState.importWorkbook = null;
    imtState.importSourceName = "";
    imtState.importLastMatrix = null;
    imtState.importMode = "single";
    imtState.importMultiStart = "2026-01";
    imtState.importMultiEnd = "2026-08";
    imtState.importMultiPlan = null;
    document.getElementById("imtImportDate").value = getState().todayIso;
    document.getElementById("imtImportPeriod").value = "bulanan";
    const fileEl = document.getElementById("imtImportFile");
    if (fileEl) fileEl.value = "";
    document.getElementById("imtImportSheetWrap")?.classList.add("hidden");
    const ta = document.getElementById("imtImportText");
    if (ta) ta.value = "";
    document.getElementById("imtImportPreview").innerHTML = "";
    document.getElementById("btnCommitImtImport").classList.add("hidden");
    document.getElementById("modalImtImport").classList.remove("hidden");
  }

  function setImportMode(mode) {
    imtState.importMode = mode === "multi" ? "multi" : "single";
    if (imtState.importMode === "multi") {
      runMultiMonthPreview();
    } else if (imtState.importWorkbook) {
      const sel = document.getElementById("imtImportSheetSelect");
      selectImportSheet(sel?.value || imtState.importWorkbook.SheetNames[0]);
    }
  }

  function setImportRange(startM, endM) {
    imtState.importMultiStart = startM || "2026-01";
    imtState.importMultiEnd = endM || "2026-08";
    runMultiMonthPreview();
  }

  function runMultiMonthPreview() {
    const wb = imtState.importWorkbook;
    const XLSXLib = window.XLSX;
    const box = document.getElementById("imtImportPreview");
    const btn = document.getElementById("btnCommitImtImport");
    if (!wb || !XLSXLib || !box) return;

    const allRm = getAllRekamMedisPatients();
    const plan = parseImtMultiMonthWorkbook(wb, XLSXLib, allRm, imtState.importMultiStart, imtState.importMultiEnd);
    imtState.importMultiPlan = plan;

    const totalCloned = plan.monthSummaries.reduce((a, m) => a + m.cloned, 0);
    const totalNonRm = plan.monthSummaries.reduce((a, m) => a + m.nonRm, 0);
    const monthOpts = Array.from({ length: 12 }, (_, i) => `2026-${String(i + 1).padStart(2, "0")}`);

    box.innerHTML = `
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;align-items:center;">
        <button type="button" class="chip active" onclick="app.setImtImportMode('multi')">📚 Impor Multi-Bulan (Sortir Kembar &amp; RM Ketat)</button>
        <button type="button" class="chip" onclick="app.setImtImportMode('single')">📄 Pilih 1 Sheet Saja</button>
      </div>

      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:10px;background:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;padding:8px 10px;">
        <strong style="font-size:12px;">📅 Rentang Bulan:</strong>
        <select class="select-input" style="width:auto;" onchange="app.setImtImportRange(this.value, '${esc(plan.endMonth)}')">
          ${monthOpts.map(m => `<option value="${m}" ${m === plan.startMonth ? "selected" : ""}>${esc(fmtMonthLabel(m))}</option>`).join("")}
        </select>
        <span class="muted-sm"><strong>s/d</strong></span>
        <select class="select-input" style="width:auto;" onchange="app.setImtImportRange('${esc(plan.startMonth)}', this.value)">
          ${monthOpts.map(m => `<option value="${m}" ${m === plan.endMonth ? "selected" : ""}>${esc(fmtMonthLabel(m))}</option>`).join("")}
        </select>
      </div>

      <div class="info-strip-soap" style="margin-bottom:10px;background:#ECFDF5;border-color:#A7F3D0;">
        <strong>✅ Hasil Sortir Ketat (${esc(fmtRangeLabel(plan.startMonth, plan.endMonth))}):</strong>
        <div class="muted-sm" style="margin-top:3px;">
          <strong>${plan.cleanRecords.length} pemeriksaan bersih</strong> (${plan.uniqueRmCount} santri cocok RM resmi) •
          Dibuang: <strong>${plan.totalNoData}</strong> tanpa data • <strong>${totalCloned}</strong> kembar/copas • <strong>${totalNonRm}</strong> tidak ada di RM resmi
        </div>
      </div>

      <div class="table-scroll" style="max-height:260px;">
        <table class="raker-table" style="min-width:560px;font-size:11.5px;">
          <thead>
            <tr><th>Sheet</th><th>Status Sortir</th><th class="num">Masuk RM</th><th class="num">Tanpa Data</th><th class="num">Kembar</th><th class="num">Non-RM</th></tr>
          </thead>
          <tbody>
            ${plan.monthSummaries.map(m => `
              <tr style="${m.kept > 0 ? "" : "opacity:0.6;background:#F8FAFC;"}">
                <td><strong>${esc(m.sn)}</strong></td>
                <td>${esc(m.note)}</td>
                <td class="num mono"><strong style="color:${m.kept > 0 ? "#059669" : "#64748B"};">${m.kept}</strong></td>
                <td class="num mono">${m.noData}</td>
                <td class="num mono" style="color:${m.cloned > 0 ? "#B45309" : "#64748B"};">${m.cloned}</td>
                <td class="num mono" style="color:${m.nonRm > 0 ? "#DC2626" : "#64748B"};">${m.nonRm}</td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>

      ${plan.clonedDetails.length ? `
        <details style="margin-top:8px;">
          <summary class="muted-sm" style="cursor:pointer;font-weight:600;color:#92400E;">🧹 ${plan.clonedDetails.length} data kembar/salinan identik otomatis dibuang (klik rincian)</summary>
          <ul class="muted-sm" style="margin:4px 0 0 18px;font-size:11px;">
            ${plan.clonedDetails.map(d => `<li>${esc(d)}</li>`).join("")}
          </ul>
        </details>
      ` : ""}

      ${plan.nonRmNames.length ? `
        <details style="margin-top:6px;">
          <summary class="muted-sm" style="cursor:pointer;font-weight:600;color:#991B1B;">⚠️ ${plan.nonRmNames.length} nama tidak terdaftar di Rekam Medis resmi (dilewati otomatis)</summary>
          <ul class="muted-sm" style="margin:4px 0 0 18px;font-size:11px;">
            ${plan.nonRmNames.map(([nm, cnt]) => `<li><strong>${esc(nm)}</strong> (${cnt} bulan)</li>`).join("")}
          </ul>
        </details>
      ` : ""}
    `;

    if (btn) {
      btn.classList.remove("hidden");
      btn.disabled = plan.cleanRecords.length === 0;
      btn.textContent = plan.cleanRecords.length > 0
        ? `☁️ Simpan ${plan.cleanRecords.length} Data Bersih (${esc(fmtRangeLabel(plan.startMonth, plan.endMonth))}) ke Cloud`
        : "Tidak Ada Data Cocok RM";
    }
  }

  function processParsedImportRows(rows, sourceLabel = "") {
    const date = document.getElementById("imtImportDate").value || getState().todayIso;
    const allRm = getAllRekamMedisPatients();
    imtState.importSkippedRows = rows.skippedRows || [];
    imtState.importSourceName = sourceLabel;
    imtState.importDetectedColumns = rows.detectedColumns || "";

    // Auto-match by No. RM first, then by Name/Nickname against RM directory
    const enriched = rows.map(r => {
      const m = matchPatientStrict(r.rawSpreadsheetName || r.patientName, allRm, r.rawRmId || "");
      return buildImportDraftItem(r, date, m.patient, {
        status: m.status,
        confidence: m.confidence,
        matchReason: m.matchReason,
        candidates: m.candidates,
        skipRow: m.status !== "matched" // Auto-skip unmatched/ambiguous so Bang Syam doesn't have to manually sort!
      });
    });

    // Auto-deduplicate if same RM appears twice in the same sheet (keep the row with more filled metrics)
    const bestIdxByRm = new Map();
    const metricScore = (x) => [x.bb, x.tb, x.lp, x.sistolik, x.nadi, x.suhu].filter(v => v != null).length;
    enriched.forEach((x, idx) => {
      if (x.skipRow || !x.patientId) return;
      if (!bestIdxByRm.has(x.patientId)) {
        bestIdxByRm.set(x.patientId, idx);
      } else {
        const prevIdx = bestIdxByRm.get(x.patientId);
        if (metricScore(x) > metricScore(enriched[prevIdx])) {
          enriched[prevIdx].skipRow = true;
          enriched[prevIdx].matchReason = "Duplikat di sheet (pakai baris lebih lengkap)";
          bestIdxByRm.set(x.patientId, idx);
        } else {
          x.skipRow = true;
          x.matchReason = "Duplikat di sheet (otomatis dilewati)";
        }
      }
    });

    imtState.importDraftRows = enriched;
    renderImportPreviewTable();
  }

  function selectImportSheet(sheetName) {
    const wb = imtState.importWorkbook;
    if (!wb || !wb.Sheets?.[sheetName]) return;
    const XLSXLib = window.XLSX;
    if (!XLSXLib) return;

    const inferredDate = inferIsoDateFromSheetName(sheetName, document.getElementById("imtImportDate").value || getState().todayIso);
    if (inferredDate) document.getElementById("imtImportDate").value = inferredDate;

    const ws = wb.Sheets[sheetName];
    const matrix = XLSXLib.utils.sheet_to_json(ws, { header: 1, raw: false, defval: "" });
    imtState.importLastMatrix = matrix;
    const rows = parseImtSheetRows(matrix, "Ashqaf", "L");
    processParsedImportRows(rows, `Sheet "${sheetName}"`);
  }

  function refreshImportDate() {
    if (imtState.importLastMatrix) {
      const rows = parseImtSheetRows(imtState.importLastMatrix, "Ashqaf", "L");
      processParsedImportRows(rows, imtState.importSourceName);
    } else if (document.getElementById("imtImportText")?.value?.trim()) {
      previewImport();
    }
  }

  function handleImportFile(ev) {
    const file = ev?.target?.files?.[0];
    if (!file) return;
    const fname = String(file.name || "");
    const isExcelBinary = /\.(xlsx|xls|xlsm|xlsb|ods)$/i.test(fname);

    if (isExcelBinary) {
      const XLSXLib = window.XLSX;
      if (!XLSXLib) {
        showToast("❌ Pembaca Excel (.xlsx) belum termuat. Silakan refresh halaman lalu coba lagi.");
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const data = new Uint8Array(reader.result);
          const wb = XLSXLib.read(data, { type: "array" });
          imtState.importWorkbook = wb;
          const names = wb.SheetNames || [];
          if (!names.length) throw new Error("File Excel tidak memiliki sheet.");

          // Score sheets to auto-pick the smartest default sheet (prefer Rekap Gabungan or latest sheet with data!)
          const sheetMeta = names.map(sn => {
            const ws = wb.Sheets[sn];
            const mat = XLSXLib.utils.sheet_to_json(ws, { header: 1, raw: false, defval: "" });
            const parsed = parseImtSheetRows(mat, "Ashqaf", "L");
            return { name: sn, count: parsed.length };
          });
          const dataSheets = sheetMeta.filter(s => s.count > 0);
          let bestSheet = names[0];
          const rekapHit = dataSheets.find(s => /rekap|gabungan/i.test(s.name));
          if (rekapHit) bestSheet = rekapHit.name;
          else if (dataSheets.length > 0) bestSheet = dataSheets[dataSheets.length - 1].name;

          const wrap = document.getElementById("imtImportSheetWrap");
          const sel = document.getElementById("imtImportSheetSelect");
          if (wrap && sel) {
            if (names.length > 1) {
              wrap.classList.remove("hidden");
              sel.innerHTML = sheetMeta.map(s =>
                `<option value="${esc(s.name)}" ${s.name === bestSheet ? "selected" : ""}>${esc(s.name)} (${s.count} baris data)</option>`
              ).join("");
            } else {
              wrap.classList.add("hidden");
            }
          }
          const unitEl = document.getElementById("imtImportUnit");
          if (unitEl) {
            if (/cheng\s*ho|junior/i.test(fname)) unitEl.value = "Ashqaf Cheng Ho";
            else if (/mill?enial/i.test(fname)) unitEl.value = "Ashqaf Millenial";
            else if (/maryam\s*kids/i.test(fname)) unitEl.value = "Maryam Kids";
            else if (/maryam/i.test(fname)) unitEl.value = "Maryam College";
          }
          const multi2026Count = names.filter(n => /2026/.test(n)).length;
          if (multi2026Count >= 3) {
            imtState.importMode = "multi";
            imtState.importMultiStart = "2026-01";
            imtState.importMultiEnd = "2026-08";
            showToast(`📊 File multi-bulan "${fname}" terbaca — otomatis sortir Jan–Agu 2026, buang kembar & cocokkan RM!`);
            runMultiMonthPreview();
          } else {
            imtState.importMode = "single";
            showToast(`📊 File Excel "${fname}" terbaca — otomatis mensortir ke Rekam Medis...`);
            selectImportSheet(bestSheet);
          }
        } catch (err) {
          console.error("Excel parse error:", err);
          showToast("❌ Gagal membaca file Excel: " + err.message);
        }
      };
      reader.onerror = () => showToast("❌ Gagal membaca file Excel.");
      reader.readAsArrayBuffer(file);
      return;
    }

    // CSV / TSV / TXT file
    imtState.importWorkbook = null;
    imtState.importLastMatrix = null;
    document.getElementById("imtImportSheetWrap")?.classList.add("hidden");
    const reader = new FileReader();
    reader.onload = () => {
      const txt = String(reader.result || "");
      const ta = document.getElementById("imtImportText");
      if (ta) ta.value = txt;
      showToast(`📄 File "${fname}" terbaca — otomatis mensortir ke Rekam Medis...`);
      previewImport();
    };
    reader.onerror = () => showToast("❌ Gagal membaca file spreadsheet.");
    reader.readAsText(file, "UTF-8");
  }

  function buildImportDraftItem(rawRow, date, rmPatient, matchMeta) {
    const m = rmPatient || null;
    const g = m?.gender === "P" || m?.gender === "L" ? m.gender : (rawRow.gender || "L");
    const age = m ? resolvePatientAgeYears(m, date) : null;
    const importDefaultUnit = document.getElementById("imtImportUnit")?.value || "";
    const rmRole = m
      ? (inferAshqafUnit(m) || inferPondokRole(m))
      : (importDefaultUnit || normalizeLegacyKelompok(rawRow.kelompok, rawRow.rawSpreadsheetName));
    const cls = rawRow.tb != null
      ? classifyImt({ bb: rawRow.bb, tb: rawRow.tb, gender: g, ageYears: age, kelompok: rmRole })
      : {
          imt: null,
          category: "Menunggu TB",
          standardUsed: (age != null && age <= 4)
            ? "IMT/U (0-4 thn)"
            : ((age != null && age <= 18) ? "IMT/U (5-18 thn)" : (isPediatricKelompok(rmRole) ? "Menunggu Usia" : "IMT Dewasa"))
        };
    const flags = evaluateImtFlags({ ...rawRow, gender: g, ageYears: age });
    const detId = m ? buildDeterministicImtId(date, m.id, m.name) : "";
    const existsSameDate = Boolean(detId && imtState.cloudRecords.some(c => c.id === detId));
    return {
      ...rawRow,
      kelompok: rmRole,
      patientId: m?.id || "",
      patientName: m ? m.name : rawRow.rawSpreadsheetName,
      gender: g,
      ageYears: age,
      waliHp: m?.biodata?.waliHp || "",
      imt: cls.imt,
      imtCategory: cls.category,
      standardUsed: cls.standardUsed,
      flags,
      existsSameDate,
      matchStatus: matchMeta.status,         // 'matched' | 'ambiguous' | 'unmatched'
      matchConfidence: matchMeta.confidence, // 'exact' | 'unique' | 'fuzzy' | 'manual' | 'none'
      matchReason: matchMeta.matchReason || "",
      candidates: matchMeta.candidates || [],
      skipRow: Boolean(matchMeta.skipRow)
    };
  }

  function previewImport() {
    imtState.importLastMatrix = null;
    const raw = document.getElementById("imtImportText").value;
    const rows = parseImtBulkPaste(raw, "Ashqaf", "L");
    processParsedImportRows(rows, "Teks Paste");
  }

  function assignImportRm(idx, patientId) {
    const row = imtState.importDraftRows[idx];
    if (!row) return;
    const date = document.getElementById("imtImportDate").value || getState().todayIso;
    if (patientId === "__SKIP__" || !patientId) {
      imtState.importDraftRows[idx] = { ...row, skipRow: true };
      renderImportPreviewTable();
      return;
    }
    const rm = getAllRekamMedisPatients().find(p => p.id === patientId);
    if (!rm) return;
    imtState.importDraftRows[idx] = buildImportDraftItem(row, date, rm, {
      status: "matched",
      confidence: "manual",
      matchReason: "Dipilih manual dari RM",
      candidates: row.candidates || [],
      skipRow: false
    });
    renderImportPreviewTable();
  }

  function toggleSkipImportRow(idx) {
    const row = imtState.importDraftRows[idx];
    if (!row) return;
    imtState.importDraftRows[idx] = { ...row, skipRow: !row.skipRow };
    renderImportPreviewTable();
  }

  function renderImportPreviewTable() {
    const box = document.getElementById("imtImportPreview");
    const btn = document.getElementById("btnCommitImtImport");
    const rows = imtState.importDraftRows || [];
    const skippedFormat = imtState.importSkippedRows || [];

    if (rows.length === 0) {
      box.innerHTML = `<div class="wa-cc-block is-warn">Belum ada data pengukuran valid pada ${esc(imtState.importSourceName || "file ini")}.${skippedFormat.length ? ` (${skippedFormat.length} baris tidak punya angka BB valid)` : ""} Coba pilih sheet lain di atas atau pastikan ada kolom <strong>Nama, TD, DJ, TB, BB, LP, SB</strong>.</div>`;
      btn.classList.add("hidden");
      return;
    }

    const allRmSorted = [...getAllRekamMedisPatients()].sort((a, b) => (a.name || "").localeCompare(b.name || ""));
    const matchedRows = [];
    const skippedUnmatchedRows = [];
    rows.forEach((x, idx) => {
      if (!x.skipRow && x.patientId) matchedRows.push({ x, idx });
      else skippedUnmatchedRows.push({ x, idx });
    });

    const canCommit = matchedRows.length > 0;

    box.innerHTML = `
      <div class="wa-cc-block ${canCommit ? "is-ok" : "is-warn"}" style="margin-bottom:8px;">
        ${canCommit
          ? `✅ <strong>Sortir Otomatis Selesai!</strong> Ditemukan <strong>${matchedRows.length} santri cocok dengan Rekam Medis (RM)</strong> dan siap langsung disimpan.${skippedUnmatchedRows.length ? ` <em>(${skippedUnmatchedRows.length} baris lain tidak ditemukan/ambigu di RM → otomatis dilewati.)</em>` : ""}${imtState.importDetectedColumns ? `<div style="font-size:11px;margin-top:4px;color:#065F46;">📌 Kolom Excel terbaca: <strong>${esc(imtState.importDetectedColumns)}</strong></div>` : ""}`
          : `⚠️ Tidak ada baris pada ${esc(imtState.importSourceName || "sheet ini")} yang cocok otomatis dengan Direktori RM (${skippedUnmatchedRows.length} baris dilewati). Anda bisa memilih sheet lain atau menautkan manual di bawah.`
        }
      </div>

      ${matchedRows.length > 0 ? `
        <div style="max-height:280px;overflow:auto;border:1px solid #BBF7D0;border-radius:10px;margin-bottom:10px;">
          <table class="fin-table" style="font-size:11.5px;min-width:600px;">
            <thead>
              <tr>
                <th>#</th>
                <th>Nama File → Data Resmi RM</th>
                <th>TD / DJ</th>
                <th>TB / BB / LP</th>
                <th>SB</th>
                <th>IMT</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              ${matchedRows.map(({ x, idx }, n) => {
                const tdStr = (x.sistolik && x.diastolik) ? `${x.sistolik}/${x.diastolik}` : "-";
                return `
                  <tr>
                    <td>${n + 1}</td>
                    <td>
                      <div style="font-size:11px;color:#64748B;">File: ${esc(x.rawSpreadsheetName)}</div>
                      <div><strong>${esc(x.patientName)}</strong> <span class="rm-id-tag">${esc(x.patientId)}</span></div>
                      <div style="font-size:10.5px;color:#059669;">✅ ${esc(x.matchReason)} • ${x.gender === "P" ? "P" : "L"}${x.ageYears != null ? ` • ${x.ageYears} thn` : ""}${x.existsSameDate ? " • 🔄 Update tgl sama" : ""}</div>
                    </td>
                    <td class="mono" style="font-size:11px;">TD ${tdStr}<br/>DJ ${x.nadi ?? "-"}</td>
                    <td class="mono" style="font-size:11px;">TB ${x.tb ?? "-"}<br/>BB <strong>${fmtNumId(x.bb)}</strong> • LP ${x.lp ?? "-"}</td>
                    <td class="mono" style="font-size:11px;">${x.suhu != null ? `${fmtNumId(x.suhu)}°` : "-"}</td>
                    <td><strong>${x.imt != null ? fmtNumId(x.imt) : "-"}</strong><div style="font-size:10px;color:#475569;">${esc(x.imtCategory)}</div></td>
                    <td><button type="button" class="btn-sm" style="padding:2px 6px;font-size:10.5px;" onclick="app.toggleSkipImtImportRow(${idx})" title="Batalkan baris ini">×</button></td>
                  </tr>
                `;
              }).join("")}
            </tbody>
          </table>
        </div>
      ` : ""}

      ${skippedUnmatchedRows.length > 0 ? `
        <details style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;padding:8px 10px;">
          <summary style="cursor:pointer;font-size:12px;font-weight:700;color:#475569;">
            ⏭️ ${skippedUnmatchedRows.length} baris otomatis dilewati (tidak ditemukan di RM / nama ganda) — klik jika ingin tautkan manual
          </summary>
          <div style="max-height:220px;overflow:auto;margin-top:8px;">
            <table class="fin-table" style="font-size:11.5px;min-width:560px;">
              <thead><tr><th>Nama di File</th><th>Alasan</th><th>Tautkan ke RM (Opsional)</th><th>BB / TB</th></tr></thead>
              <tbody>
                ${skippedUnmatchedRows.map(({ x, idx }) => {
                  const candIds = new Set((x.candidates || []).map(c => c.id));
                  return `
                    <tr>
                      <td><strong>${esc(x.rawSpreadsheetName)}</strong></td>
                      <td><span class="badge-soft" style="background:#FEF3C7;color:#92400E;font-size:10px;">${esc(x.matchReason || "Dilewati")}</span></td>
                      <td>
                        <select class="select-input" style="font-size:11px;padding:4px 6px;width:100%;" onchange="app.assignImtImportRm(${idx}, this.value)">
                          <option value="__SKIP__">⛔ Tetap Lewati</option>
                          ${(x.candidates || []).length > 0 ? `
                            <optgroup label="⭐ Kandidat Mirip">
                              ${x.candidates.map(c => `<option value="${esc(c.id)}">${esc(c.name)} (${esc(c.id)})</option>`).join("")}
                            </optgroup>
                          ` : ""}
                          <optgroup label="📋 Semua Direktori RM">
                            ${allRmSorted.filter(c => !candIds.has(c.id)).map(c => `<option value="${esc(c.id)}">${esc(c.name)} (${esc(c.id)})</option>`).join("")}
                          </optgroup>
                        </select>
                      </td>
                      <td class="mono" style="font-size:11px;">${fmtNumId(x.bb)} / ${x.tb ?? "-"}</td>
                    </tr>
                  `;
                }).join("")}
              </tbody>
            </table>
          </div>
        </details>
      ` : ""}
    `;

    btn.classList.remove("hidden");
    btn.disabled = !canCommit;
    btn.textContent = canCommit
      ? `☁️ Simpan ${matchedRows.length} Santri Cocok RM ke Cloud`
      : `Tidak Ada Data Cocok RM`;
  }

  async function commitImport() {
    if (!canWriteClinical()) return;
    if (imtState.importMode === "multi" && imtState.importMultiPlan) {
      const plan = imtState.importMultiPlan;
      if (!plan.cleanRecords.length) {
        showToast("⚠️ Tidak ada data cocok RM untuk disimpan.");
        return;
      }
      const btn = document.getElementById("btnCommitImtImport");
      btn.disabled = true;
      try {
        const email = getState().profile?.email || "petugas@gsm";
        const nowIso = new Date().toISOString();
        const ops = [];

        // Build canonical new records first so we know exact IDs and preserve createdBy on updates!
        const cloudById = new Map(imtState.cloudRecords.map(r => [r.id, r]));
        const newIdSet = new Set();
        const setOps = [];

        for (const item of plan.cleanRecords) {
          const { rm, rawRow, date, monthId } = item;
          const g = rm.gender === "P" ? "P" : "L";
          const age = resolvePatientAgeYears(rm, date);
          const importDefaultUnit = document.getElementById("imtImportUnit")?.value || "";
          const rmRole = inferAshqafUnit(rm) || inferPondokRole(rm) || importDefaultUnit;
          const cls = rawRow.tb != null
            ? classifyImt({ bb: rawRow.bb, tb: rawRow.tb, gender: g, ageYears: age, kelompok: rmRole })
            : { imt: null, category: "Menunggu TB", standardUsed: "IMT Dewasa" };
          const flags = evaluateImtFlags({ ...rawRow, gender: g, ageYears: age });
          const id = buildDeterministicImtId(date, rm.id, rm.name);
          const prevCloud = cloudById.get(id);
          newIdSet.add(id);
          setOps.push({
            type: "set",
            id,
            data: {
              id, date, monthId, periodType: "bulanan",
              kelompok: rmRole,
              patientId: rm.id,
              patientName: rm.name.slice(0, 120),
              gender: g,
              ageYears: age ?? null,
              bb: rawRow.bb,
              tb: rawRow.tb ?? null,
              lp: rawRow.lp ?? null,
              sistolik: rawRow.sistolik ?? null,
              diastolik: rawRow.diastolik ?? null,
              nadi: rawRow.nadi ?? null,
              suhu: rawRow.suhu ?? null,
              imt: cls.imt ?? null,
              imtCategory: cls.category,
              standardUsed: cls.standardUsed,
              flags,
              note: `Impor bersih ${item.sheetName}`,
              waliHp: rm.biodata?.waliHp || prevCloud?.waliHp || "",
              createdBy: prevCloud?.createdBy || email,
              updatedAt: nowIso,
              updatedBy: email
            }
          });
        }

        // Clean any old/cloned Cloud & Archive records inside [startMonth..endMonth] that are NOT in newIdSet (e.g. old cloned Feb 2026 or stale IDs!)
        const targetMonthsSet = new Set(plan.targetMonths);
        const importedRmIds = new Set(plan.cleanRecords.map(x => x.rm.id));
        if (isAdmin()) {
          imtState.cloudRecords.forEach(c => {
            if (newIdSet.has(c.id)) return;
            const cm = c.monthId || (c.date || "").slice(0, 7);
            if (!targetMonthsSet.has(cm)) return;
            if (importedRmIds.has(c.patientId) || /^imt-260[1-8]-/i.test(c.id)) {
              ops.push({ type: "del", id: c.id });
            }
          });
        }
        (window.GSM_IMT_ARCHIVE_2026?.records || []).forEach(a => {
          const am = a.monthId || (a.date || "").slice(0, 7);
          if (targetMonthsSet.has(am)) markImtArchiveDeleted(a.id);
        });
        ops.push(...setOps);

        for (let i = 0; i < ops.length; i += 400) {
          const batch = writeBatch(db);
          ops.slice(i, i + 400).forEach(op => {
            if (op.type === "del") batch.delete(doc(db, "imtRecords", op.id));
            else batch.set(doc(db, "imtRecords", op.id), op.data);
          });
          await batch.commit();
        }
        if (typeof writeAuditLog === "function") {
          writeAuditLog({
            entity: "imt",
            docId: `import-multi-${plan.startMonth}-${plan.endMonth}`,
            action: "import",
            summary: `Impor Multi-Bulan Antropometri (${plan.startMonth}..${plan.endMonth}): ${plan.cleanRecords.length} catatan bersih (${plan.uniqueRmCount} santri RM)`,
            before: null,
            after: { count: plan.cleanRecords.length, uniqueRm: plan.uniqueRmCount, startMonth: plan.startMonth, endMonth: plan.endMonth }
          });
        }
        imtState.startMonth = plan.startMonth;
        imtState.endMonth = plan.endMonth;
        imtState.selectedMonth = plan.endMonth;
        imtState.monthAutoPicked = true;
        imtState.importMultiPlan = null;
        imtState.importWorkbook = null;
        closeModal("modalImtImport");
        rebuildMergedRecords();
        render();
        showToast(`✅ ${plan.cleanRecords.length} data bersih (${plan.uniqueRmCount} santri RM, ${fmtRangeLabel(plan.startMonth, plan.endMonth)}) tersimpan ke Cloud!`);
      } catch (err) {
        console.error("Multi-month Antropometri commit error:", err);
        showToast("❌ Gagal menyimpan impor multi-bulan: " + err.message);
      } finally {
        btn.disabled = false;
      }
      return;
    }
    if (imtState.importDraftRows.length === 0) return;
    const activeRows = imtState.importDraftRows.filter(r => !r.skipRow && r.patientId);
    if (activeRows.length === 0) {
      showToast("⚠️ Tidak ada baris cocok RM untuk disimpan.");
      return;
    }

    const btn = document.getElementById("btnCommitImtImport");
    btn.disabled = true;
    try {
      const date = document.getElementById("imtImportDate").value || getState().todayIso;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("Tanggal cek harus berformat YYYY-MM-DD.");
      const monthId = date.slice(0, 7);
      const periodType = document.getElementById("imtImportPeriod").value === "pekanan" ? "pekanan" : "bulanan";
      const email = getState().profile?.email || "petugas@gsm";
      const nowIso = new Date().toISOString();
      const cloudById = new Map(imtState.cloudRecords.map(r => [r.id, r]));

      for (let i = 0; i < activeRows.length; i += 400) {
        const chunk = activeRows.slice(i, i + 400);
        const batch = writeBatch(db);
        chunk.forEach((r) => {
          // Reuse existing Cloud doc ID if same patientId+date already exists (prevents creating twin docs with different IDs!)
          const samePersonCloud = imtState.cloudRecords.find(c => c.date === date && c.patientId && c.patientId === r.patientId);
          const id = samePersonCloud ? samePersonCloud.id : buildDeterministicImtId(date, r.patientId, r.patientName);
          const prevCloud = samePersonCloud || cloudById.get(id);
          batch.set(doc(db, "imtRecords", id), {
            id, date, monthId, periodType,
            kelompok: r.kelompok,
            patientId: r.patientId,
            patientName: r.patientName.slice(0, 120),
            gender: r.gender,
            ageYears: r.ageYears ?? null,
            bb: r.bb,
            tb: r.tb ?? null,
            lp: r.lp ?? null,
            sistolik: r.sistolik ?? null,
            diastolik: r.diastolik ?? null,
            nadi: r.nadi ?? null,
            suhu: r.suhu ?? null,
            imt: r.imt ?? null,
            imtCategory: r.imtCategory,
            standardUsed: r.standardUsed,
            flags: r.flags || [],
            note: prevCloud?.note || "",
            waliHp: r.waliHp || prevCloud?.waliHp || "",
            createdBy: prevCloud?.createdBy || email,
            updatedAt: nowIso,
            updatedBy: email
          });
        });
        await batch.commit();
      }
      const total = activeRows.length;
      if (typeof writeAuditLog === "function") {
        writeAuditLog({
          entity: "imt",
          docId: `import-${date}`,
          action: "import",
          summary: `Impor otomatis Spreadsheet Antropometri (${date}): ${total} santri cocok RM`,
          before: null,
          after: { count: total, date, periodType }
        });
      }
      imtState.selectedMonth = monthId;
      imtState.startMonth = monthId;
      imtState.endMonth = monthId;
      imtState.monthAutoPicked = true;
      imtState.importDraftRows = [];
      imtState.importSkippedRows = [];
      imtState.importWorkbook = null;
      imtState.importLastMatrix = null;
      closeModal("modalImtImport");
      render();
      showToast(`✅ ${total} data Antropometri cocok RM berhasil disimpan ke Cloud!`);
    } catch (err) {
      console.error("Bulk Antropometri commit error:", err);
      showToast("❌ Gagal menyimpan impor Antropometri: " + err.message);
    } finally {
      btn.disabled = false;
    }
  }

  async function repairStaleRmInCloud() {
    if (!isAdmin()) return;
    if (!confirm("Rapikan permanen seluruh data Antropometri di Cloud agar No. RM, Nama, Usia NIK, dan duplikat tanggal sama 100% sinkron dengan Rekam Medis resmi?")) return;
    const email = getState().profile?.email || "admin@gsm";
    const nowIso = new Date().toISOString();
    let updated = 0;
    let deleted = 0;
    try {
      rebuildMergedRecords();
      const cloudMap = new Map(imtState.cloudRecords.map(c => [c.id, c]));
      const ops = [];
      for (const rec of imtState.records) {
        if (rec._fromArchive) continue;
        const dupCloud = rec._dupCloudIds || [rec.id];
        // Update winner doc if its RM ID/name/age changed
        const rawCloud = cloudMap.get(rec.id);
        if (rawCloud && (rawCloud.patientId !== rec.patientId || rawCloud.patientName !== rec.patientName || rawCloud.ageYears !== rec.ageYears || rawCloud.kelompok !== rec.kelompok)) {
          const sis = rec.sistolik != null ? Math.round(Number(rec.sistolik)) : null;
          const dia = rec.diastolik != null ? Math.round(Number(rec.diastolik)) : null;
          const validBp = sis != null && dia != null && sis >= 40 && sis <= 300 && dia >= 20 && dia <= 200 && sis > dia;
          const cleanPayload = {
            id: rec.id,
            date: rec.date,
            monthId: rec.monthId || rec.date.slice(0, 7),
            periodType: rec.periodType === "pekanan" ? "pekanan" : "bulanan",
            kelompok: String(rec.kelompok || "Ashqaf").slice(0, 80),
            patientId: String(rec.patientId || "").slice(0, 64),
            patientName: String(rec.patientName || "").slice(0, 120),
            gender: rec.gender === "P" ? "P" : "L",
            ageYears: rec.ageYears != null && Number.isFinite(Number(rec.ageYears)) ? Math.max(0, Math.min(120, Math.round(Number(rec.ageYears)))) : null,
            bb: Number(rec.bb),
            tb: rec.tb != null ? Number(rec.tb) : null,
            lp: rec.lp != null ? Number(rec.lp) : null,
            sistolik: validBp ? sis : null,
            diastolik: validBp ? dia : null,
            nadi: rec.nadi != null && Number.isFinite(Number(rec.nadi)) ? Math.round(Number(rec.nadi)) : null,
            suhu: rec.suhu != null ? Number(rec.suhu) : null,
            imt: rec.imt != null ? Number(rec.imt) : null,
            imtCategory: String(rec.imtCategory || "-").slice(0, 60),
            standardUsed: ["IMT/U (5-18 thn)", "IMT/U (0-4 thn)", "IMT Dewasa", "Menunggu Usia"].includes(rec.standardUsed) ? rec.standardUsed : "IMT Dewasa",
            flags: Array.isArray(rec.flags) ? rec.flags.slice(0, 15) : [],
            note: String(rec.note || "").slice(0, 400),
            waliHp: String(rec.waliHp || "").slice(0, 30),
            createdBy: rawCloud.createdBy || email,
            updatedAt: nowIso,
            updatedBy: email
          };
          ops.push({ type: "set", id: rec.id, data: cleanPayload });
          updated++;
        }
        // Delete redundant twin Cloud docs on the exact same person+date
        for (const cid of dupCloud) {
          if (cid !== rec.id) {
            ops.push({ type: "del", id: cid });
            markImtArchiveDeleted(cid);
            deleted++;
          }
        }
      }
      for (let i = 0; i < ops.length; i += 400) {
        const batch = writeBatch(db);
        ops.slice(i, i + 400).forEach(op => {
          if (op.type === "set") batch.set(doc(db, "imtRecords", op.id), op.data);
          else batch.delete(doc(db, "imtRecords", op.id));
        });
        await batch.commit();
      }
      showToast(`✅ Selesai! ${updated} data RM diperbarui & ${deleted} duplikat Cloud dibersihkan.`);
      rebuildMergedRecords();
      render();
    } catch (err) {
      console.error("Repair RM Cloud error:", err);
      showToast("❌ Gagal merapikan Cloud: " + err.message);
    }
  }

  // ==================== MODE INPUT SATU PER SATU (PER CABANG / UNIT RM) ====================
  function getSeqQueueAndStats() {
    const allRm = (getAllRekamMedisPatients() || [])
      .filter(p => p && p.id && p.name)
      .sort((a, b) => String(a.name || "").localeCompare(String(b.name || ""), "id"));
    const cabang = imtState.seqCabang || "Ashqaf Cheng Ho";
    const dateVal = imtState.seqDate || getState().todayIso;
    const monthId = dateVal.slice(0, 7);

    const branchPatients = cabang === "semua"
      ? allRm
      : allRm.filter(p => inferCabangUnit(p) === cabang);

    const checkedIdsThisMonth = new Set();
    for (const r of imtState.records) {
      if ((r.monthId || (r.date || "").slice(0, 7)) !== monthId) continue;
      if (r.patientId) checkedIdsThisMonth.add(r.patientId);
    }

    const queue = branchPatients.filter(p => {
      if (imtState.seqOnlyUnchecked && checkedIdsThisMonth.has(p.id)) return false;
      return true;
    });

    const doneInBranch = branchPatients.filter(p => checkedIdsThisMonth.has(p.id)).length;
    return {
      allRm,
      branchPatients,
      queue,
      checkedIdsThisMonth,
      doneInBranch,
      totalInBranch: branchPatients.length,
      monthId,
      dateVal
    };
  }

  function getLatestImtForRmPatient(patient) {
    if (!patient) return null;
    const nik16 = String(patient.biodata?.nik || "").replace(/\D/g, "");
    const hits = imtState.records
      .filter(r => (nik16.length === 16 && r._rmNik16 === nik16) || (r.patientId && r.patientId === patient.id))
      .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
    return hits[0] || null;
  }

  function openSeqModal() {
    if (!canWriteClinical()) return;
    if (!imtState.seqDate) imtState.seqDate = getState().todayIso;
    if (CABANG_UNIT_OPTIONS.includes(imtState.filterKelompok)) {
      imtState.seqCabang = imtState.filterKelompok;
    }
    imtState.seqIdx = 0;
    imtState.seqSavedIds = [];
    imtState.seqSkippedIds = [];
    renderSeqModal();
    document.getElementById("modalImtSeq")?.classList.remove("hidden");
    setTimeout(() => document.getElementById("imtSeqBb")?.focus(), 80);
  }

  function setSeqCabang(val) {
    imtState.seqCabang = val || "Ashqaf Cheng Ho";
    imtState.seqIdx = 0;
    imtState.seqSkippedIds = [];
    renderSeqModal();
  }

  function setSeqDate(val) {
    if (val && /^\d{4}-\d{2}-\d{2}$/.test(val)) {
      imtState.seqDate = val;
      imtState.seqIdx = 0;
      renderSeqModal();
    }
  }

  function setSeqPeriodType(val) {
    imtState.seqPeriodType = val === "pekanan" ? "pekanan" : "bulanan";
  }

  function toggleSeqOnlyUnchecked(checked) {
    imtState.seqOnlyUnchecked = Boolean(checked);
    imtState.seqIdx = 0;
    renderSeqModal();
  }

  function jumpSeqIndex(idx) {
    const n = parseInt(idx, 10);
    if (Number.isFinite(n) && n >= 0) {
      imtState.seqIdx = n;
      renderSeqModal();
      setTimeout(() => document.getElementById("imtSeqBb")?.focus(), 40);
    }
  }

  function stepSeq(delta) {
    const { queue } = getSeqQueueAndStats();
    if (!queue.length) return;
    imtState.seqIdx = Math.max(0, Math.min(queue.length - 1, imtState.seqIdx + delta));
    renderSeqModal();
    setTimeout(() => document.getElementById("imtSeqBb")?.focus(), 40);
  }

  function skipSeqCurrent() {
    const { queue } = getSeqQueueAndStats();
    if (!queue.length) return;
    const cur = queue[imtState.seqIdx];
    if (cur && !imtState.seqSkippedIds.includes(cur.id)) {
      imtState.seqSkippedIds.push(cur.id);
    }
    if (imtState.seqIdx < queue.length - 1) {
      imtState.seqIdx += 1;
      showToast(`⏭️ Melewati ${cur?.name || "santri"} — lanjut berikutnya.`);
    } else {
      showToast("ℹ️ Sudah berada di santri terakhir pada daftar ini.");
    }
    renderSeqModal();
    setTimeout(() => document.getElementById("imtSeqBb")?.focus(), 40);
  }

  function useSeqPrevTb(tbVal) {
    const el = document.getElementById("imtSeqTb");
    if (el && tbVal != null) {
      el.value = String(tbVal);
      updateSeqLivePreview();
      document.getElementById("imtSeqLp")?.focus();
    }
  }

  function renderSeqModal() {
    const body = document.getElementById("modalImtSeqBody");
    if (!body) return;
    const { allRm, queue, checkedIdsThisMonth, doneInBranch, totalInBranch, monthId, dateVal } = getSeqQueueAndStats();

    const branchCounts = {};
    for (const p of allRm) {
      const c = inferCabangUnit(p);
      branchCounts[c] = (branchCounts[c] || 0) + 1;
    }

    if (imtState.seqIdx >= queue.length) imtState.seqIdx = Math.max(0, queue.length - 1);
    const cur = queue[imtState.seqIdx] || null;
    const pct = totalInBranch > 0 ? Math.round((doneInBranch / totalInBranch) * 100) : 0;

    let activeCardHtml = "";
    if (!cur) {
      activeCardHtml = `
        <div class="imt-seq-done-box">
          <div style="font-size:34px;margin-bottom:6px;">🎉</div>
          <strong>Alhamdulillah! Semua santri di ${esc(imtState.seqCabang === "semua" ? "Seluruh Pondok" : imtState.seqCabang)} sudah terdata untuk ${esc(fmtMonthLabel(monthId))}!</strong>
          <div class="muted-sm" style="margin-top:4px;">Terdata ${doneInBranch}/${totalInBranch} santri (${pct}%) • Tersimpan di sesi ini: ${imtState.seqSavedIds.length} santri.</div>
          <div style="margin-top:12px;display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">
            <button type="button" class="btn-secondary" onclick="app.toggleImtSeqUnchecked(false)">📋 Lihat / Edit Semua Santri Cabang Ini</button>
            <button type="button" class="btn-primary" onclick="app.closeModal('modalImtSeq')">✅ Selesai &amp; Lihat Rekap</button>
          </div>
        </div>
      `;
    } else {
      const age = resolvePatientAgeYears(cur, dateVal);
      const cabang = inferCabangUnit(cur);
      const statusPeran = inferStatusPeran(cur);
      const divisi = inferPeranDivisi(cur) || cur.divisi || "";
      const jkLabel = cur.gender === "P" ? "♀️ Perempuan" : "♂️ Laki-laki";
      const prevRec = getLatestImtForRmPatient(cur);
      const alreadyThisMonth = checkedIdsThisMonth.has(cur.id);
      const existingThisMonthRec = alreadyThisMonth
        ? imtState.records.find(r => r.patientId === cur.id && (r.monthId || (r.date || "").slice(0, 7)) === monthId)
        : null;

      const prevHintHtml = prevRec
        ? `
          <div class="imt-seq-prev-hint">
            <span>📌 <strong>Data Terakhir (${esc(fmtDateId(prevRec.date))}):</strong> BB ${fmtNumId(prevRec.bb)} kg${prevRec.tb != null ? ` • TB ${fmtNumId(prevRec.tb)} cm` : ""}${prevRec.lp != null ? ` • LP ${fmtNumId(prevRec.lp)} cm` : ""}${prevRec.sistolik ? ` • TD ${prevRec.sistolik}/${prevRec.diastolik}` : ""}</span>
            ${prevRec.tb != null ? `<button type="button" class="ci-mini-btn" onclick="app.useImtSeqPrevTb(${prevRec.tb})">📏 Pakai TB ${fmtNumId(prevRec.tb)} cm</button>` : ""}
          </div>
        `
        : `<div class="muted-sm" style="margin-top:6px;">ℹ️ Belum ada data antropometri sebelumnya untuk santri ini.</div>`;

      activeCardHtml = `
        <div class="imt-seq-progress-bar">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;font-size:12px;margin-bottom:5px;">
            <span><strong>Antrean ${imtState.seqIdx + 1} dari ${queue.length}</strong> • Cabang ${doneInBranch}/${totalInBranch} selesai (${pct}%)</span>
            <select class="select-input" style="max-width:230px;padding:4px 8px;font-size:12px;" onchange="app.jumpImtSeqIndex(this.value)" title="Lompat langsung ke nama santri">
              ${queue.map((p, i) => `<option value="${i}" ${i === imtState.seqIdx ? "selected" : ""}>${i + 1}. ${esc(p.name)}${checkedIdsThisMonth.has(p.id) ? " ✅" : ""}</option>`).join("")}
            </select>
          </div>
          <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
        </div>

        <div class="imt-seq-person-card">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;flex-wrap:wrap;">
            <div>
              <div style="font-size:16px;font-weight:800;color:#0F172A;">
                ${esc(cur.name)} <span class="badge-soft mono" style="font-size:11px;">${esc(cur.id)}</span>
              </div>
              <div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:5px;">
                <span class="badge-soft" style="background:#ECFDF5;color:#065F46;font-size:11px;">📍 ${esc(cabang)}</span>
                <span class="badge-soft" style="font-size:11px;">🎓 ${esc(statusPeran)}</span>
                ${divisi ? `<span class="badge-soft" style="font-size:11px;">🏛️ ${esc(divisi)}</span>` : ""}
                <span class="badge-soft" style="font-size:11px;">${jkLabel}${age != null ? `, ${age} thn` : " (Usia belum di RM)"}</span>
              </div>
            </div>
            ${alreadyThisMonth ? `<span class="consent-pill-ok">✅ Sudah Dicek Bln Ini</span>` : `<span class="consent-pill-warn">⏳ Belum Dicek</span>`}
          </div>
          ${prevHintHtml}
        </div>

        <form id="imtSeqForm" onsubmit="app.submitImtSeqAndNext(event)" style="margin-top:10px;">
          <div class="three-col-triage">
            <div class="form-group">
              <label>Berat Badan (kg) *</label>
              <input type="text" id="imtSeqBb" inputmode="decimal" required value="${existingThisMonthRec?.bb != null ? esc(String(existingThisMonthRec.bb)) : ""}" placeholder="Contoh: 46,5" oninput="app.updateImtSeqLive()" />
            </div>
            <div class="form-group">
              <label>Tinggi Badan (cm)</label>
              <input type="text" id="imtSeqTb" inputmode="decimal" value="${existingThisMonthRec?.tb != null ? esc(String(existingThisMonthRec.tb)) : ""}" placeholder="Contoh: 158" oninput="app.updateImtSeqLive()" />
            </div>
            <div class="form-group">
              <label>Lingkar Perut (cm)</label>
              <input type="text" id="imtSeqLp" inputmode="decimal" value="${existingThisMonthRec?.lp != null ? esc(String(existingThisMonthRec.lp)) : ""}" placeholder="Contoh: 68,5" oninput="app.updateImtSeqLive()" />
            </div>
          </div>

          <div class="four-col" style="margin-top:2px;">
            <div class="form-group">
              <label>Sistolik</label>
              <input type="number" id="imtSeqSistolik" min="40" max="300" value="${existingThisMonthRec?.sistolik != null ? esc(String(existingThisMonthRec.sistolik)) : ""}" placeholder="115" oninput="app.updateImtSeqLive()" />
            </div>
            <div class="form-group">
              <label>Diastolik</label>
              <input type="number" id="imtSeqDiastolik" min="20" max="200" value="${existingThisMonthRec?.diastolik != null ? esc(String(existingThisMonthRec.diastolik)) : ""}" placeholder="75" oninput="app.updateImtSeqLive()" />
            </div>
            <div class="form-group">
              <label>Nadi (bpm)</label>
              <input type="number" id="imtSeqNadi" min="20" max="250" value="${existingThisMonthRec?.nadi != null ? esc(String(existingThisMonthRec.nadi)) : ""}" placeholder="78" oninput="app.updateImtSeqLive()" />
            </div>
            <div class="form-group">
              <label>Suhu (°C)</label>
              <input type="text" id="imtSeqSuhu" inputmode="decimal" value="${existingThisMonthRec?.suhu != null ? esc(String(existingThisMonthRec.suhu)) : ""}" placeholder="36,5" oninput="app.updateImtSeqLive()" />
            </div>
          </div>

          <div class="form-group" style="margin-top:2px;">
            <label>Catatan Singkat (Opsional)</label>
            <input type="text" id="imtSeqNote" maxlength="400" value="${esc(existingThisMonthRec?.note || "")}" placeholder="Contoh: Sehat, nafsu makan baik" />
          </div>

          <div id="imtSeqLivePreview" style="margin:6px 0 10px;"></div>

          <div class="imt-seq-footer">
            <button type="button" class="btn-secondary" ${imtState.seqIdx <= 0 ? "disabled" : ""} onclick="app.stepImtSeq(-1)">⬅️ Sebelumnya</button>
            <button type="button" class="btn-secondary" onclick="app.skipImtSeqCurrent()">⏭️ Lewati</button>
            <button type="submit" id="btnImtSeqSaveNext" class="btn-primary" style="flex:1;min-width:210px;">✅ Simpan &amp; Lanjut Santri Berikutnya →</button>
          </div>
        </form>
      `;
    }

    body.innerHTML = `
      <div class="imt-seq-setup">
        <div class="two-col">
          <div class="form-group" style="margin-bottom:6px;">
            <label>📍 Pilih Cabang / Unit Pondok (Sesuai RM)</label>
            <select onchange="app.setImtSeqCabang(this.value)">
              ${CABANG_UNIT_OPTIONS.map(c => `<option value="${esc(c)}" ${imtState.seqCabang === c ? "selected" : ""}>📍 ${esc(c)} (${branchCounts[c] || 0} RM)</option>`).join("")}
              <option value="semua" ${imtState.seqCabang === "semua" ? "selected" : ""}>🏛️ Semua Santri RM (${allRm.length})</option>
            </select>
          </div>
          <div class="two-col" style="gap:6px;">
            <div class="form-group" style="margin-bottom:6px;">
              <label>Tanggal Cek</label>
              <input type="date" value="${esc(dateVal)}" onchange="app.setImtSeqDate(this.value)" />
            </div>
            <div class="form-group" style="margin-bottom:6px;">
              <label>Jenis</label>
              <select onchange="app.setImtSeqPeriodType(this.value)">
                <option value="bulanan" ${imtState.seqPeriodType === "bulanan" ? "selected" : ""}>Bulanan</option>
                <option value="pekanan" ${imtState.seqPeriodType === "pekanan" ? "selected" : ""}>Pekanan</option>
              </select>
            </div>
          </div>
        </div>
        <label class="check-row" style="margin:0;font-size:12px;">
          <input type="checkbox" ${imtState.seqOnlyUnchecked ? "checked" : ""} onchange="app.toggleImtSeqUnchecked(this.checked)" />
          <span>Hanya tampilkan santri yang <strong>belum dicek bulan ${esc(fmtMonthLabel(monthId))}</strong></span>
        </label>
      </div>

      ${activeCardHtml}
    `;

    if (cur) updateSeqLivePreview();
  }

  function updateSeqLivePreview() {
    const box = document.getElementById("imtSeqLivePreview");
    if (!box) return;
    const { queue, dateVal } = getSeqQueueAndStats();
    const cur = queue[imtState.seqIdx];
    if (!cur) return;

    const bb = parseDecimalInput(document.getElementById("imtSeqBb")?.value);
    const tb = parseDecimalInput(document.getElementById("imtSeqTb")?.value);
    const gender = cur.gender === "P" ? "P" : "L";
    const cabang = inferCabangUnit(cur);
    const ageYears = resolvePatientAgeYears(cur, dateVal);

    if (!Number.isFinite(bb) || !Number.isFinite(tb) || bb < 2 || tb < 40) {
      box.innerHTML = `<div class="muted-sm">Isi BB &amp; TB untuk melihat nilai IMT/U Kemenkes secara langsung.</div>`;
      return;
    }
    const cls = classifyImt({ bb, tb, gender, ageYears, kelompok: cabang });
    const sis = document.getElementById("imtSeqSistolik")?.value ? parseInt(document.getElementById("imtSeqSistolik").value, 10) : null;
    const dia = document.getElementById("imtSeqDiastolik")?.value ? parseInt(document.getElementById("imtSeqDiastolik").value, 10) : null;
    const bpInvalid = sis != null && dia != null && sis <= dia;
    const flags = evaluateImtFlags({
      gender,
      ageYears,
      lp: document.getElementById("imtSeqLp")?.value ? parseDecimalInput(document.getElementById("imtSeqLp").value) : null,
      sistolik: bpInvalid ? null : sis,
      diastolik: bpInvalid ? null : dia,
      nadi: document.getElementById("imtSeqNadi")?.value ? parseInt(document.getElementById("imtSeqNadi").value, 10) : null,
      suhu: document.getElementById("imtSeqSuhu")?.value ? parseDecimalInput(document.getElementById("imtSeqSuhu").value) : null
    });
    if (bpInvalid) flags.unshift(`Tensi terbalik (${sis}/${dia}) — Sistolik wajib lebih besar dari Diastolik!`);
    box.innerHTML = `
      <div class="imt-live-card is-${cls.tone}">
        <strong>IMT ${fmtNumId(cls.imt)} — ${esc(cls.category)}</strong> <span class="badge-soft" style="font-size:10.5px;">${esc(cls.standardUsed)}</span>
        ${flags.length > 0 ? `<div style="margin-top:4px;font-size:11.5px;">${flags.map(f => `• ⚠️ ${esc(f)}`).join("<br/>")}</div>` : ""}
      </div>
    `;
  }

  async function submitSeqAndNext(e) {
    if (e && e.preventDefault) e.preventDefault();
    if (!canWriteClinical() || imtState.saving) return;

    const { queue, dateVal, monthId } = getSeqQueueAndStats();
    const cur = queue[imtState.seqIdx];
    if (!cur) return;

    const bbParsed = parseDecimalInput(document.getElementById("imtSeqBb")?.value);
    if (bbParsed == null || !Number.isFinite(bbParsed) || bbParsed < 2 || bbParsed > 300) {
      showToast("⚠️ Berat Badan (BB) wajib angka antara 2–300 kg.");
      return;
    }
    const bb = Math.round(bbParsed * 10) / 10;

    const tbParsed = parseDecimalInput(document.getElementById("imtSeqTb")?.value);
    if (tbParsed != null && (!Number.isFinite(tbParsed) || tbParsed < 40 || tbParsed > 250)) {
      showToast("⚠️ Tinggi Badan (TB) harus antara 40–250 cm.");
      return;
    }
    const tb = tbParsed != null ? Math.round(tbParsed * 10) / 10 : null;

    const lpParsed = parseDecimalInput(document.getElementById("imtSeqLp")?.value);
    if (lpParsed != null && (!Number.isFinite(lpParsed) || lpParsed < 20 || lpParsed > 200)) {
      showToast("⚠️ Lingkar Perut (LP) harus antara 20–200 cm.");
      return;
    }
    const lp = lpParsed != null ? Math.round(lpParsed * 10) / 10 : null;

    const sisRaw = (document.getElementById("imtSeqSistolik")?.value || "").trim();
    const diaRaw = (document.getElementById("imtSeqDiastolik")?.value || "").trim();
    const nadiRaw = (document.getElementById("imtSeqNadi")?.value || "").trim();
    const suhuParsed = parseDecimalInput(document.getElementById("imtSeqSuhu")?.value);

    const sistolik = sisRaw !== "" ? parseInt(sisRaw, 10) : null;
    const diastolik = diaRaw !== "" ? parseInt(diaRaw, 10) : null;
    const nadi = nadiRaw !== "" ? parseInt(nadiRaw, 10) : null;
    const suhu = suhuParsed != null ? Math.round(suhuParsed * 10) / 10 : null;

    if ((sistolik != null && diastolik == null) || (sistolik == null && diastolik != null)) {
      showToast("⚠️ Tensi harus diisi lengkap (Sistolik & Diastolik bersamaan).");
      return;
    }
    if (sistolik != null && (sistolik < 40 || sistolik > 300)) { showToast("⚠️ Sistolik harus 40–300 mmHg."); return; }
    if (diastolik != null && (diastolik < 20 || diastolik > 200)) { showToast("⚠️ Diastolik harus 20–200 mmHg."); return; }
    if (sistolik != null && diastolik != null && sistolik <= diastolik) { showToast("⚠️ Sistolik harus lebih besar dari Diastolik."); return; }
    if (nadi != null && (nadi < 20 || nadi > 250)) { showToast("⚠️ Nadi harus 20–250 bpm."); return; }
    if (suhu != null && (!Number.isFinite(suhu) || suhu < 30 || suhu > 45)) { showToast("⚠️ Suhu harus 30–45°C."); return; }

    const gender = cur.gender === "P" ? "P" : "L";
    const cabang = inferCabangUnit(cur);
    const ageYears = resolvePatientAgeYears(cur, dateVal);
    const note = (document.getElementById("imtSeqNote")?.value || "").trim().slice(0, 400);
    const waliHp = String(cur.biodata?.waliHp || cur.biodata?.noHp || "").slice(0, 30);

    const cls = tb != null
      ? classifyImt({ bb, tb, gender, ageYears, kelompok: cabang })
      : {
          imt: null,
          category: "Menunggu TB",
          standardUsed: (ageYears != null && ageYears <= 4)
            ? "IMT/U (0-4 thn)"
            : ((ageYears != null && ageYears <= 18) ? "IMT/U (5-18 thn)" : "IMT Dewasa")
        };
    if (cls.imt != null && (cls.imt < 5 || cls.imt > 80)) {
      showToast(`⚠️ Hasil IMT tidak wajar (${cls.imt}). Periksa kembali BB & TB.`);
      return;
    }

    const flags = evaluateImtFlags({ gender, ageYears, lp, sistolik, diastolik, nadi, suhu }).slice(0, 15);
    const detId = buildDeterministicImtId(dateVal, cur.id, cur.name);
    const existingCloud = imtState.cloudRecords.find(r => r.id === detId);
    const email = getState().profile?.email || "petugas@gsm";

    imtState.saving = true;
    const btn = document.getElementById("btnImtSeqSaveNext");
    if (btn) btn.disabled = true;

    try {
      await setDoc(doc(db, "imtRecords", detId), {
        id: detId,
        date: dateVal,
        monthId,
        periodType: imtState.seqPeriodType === "pekanan" ? "pekanan" : "bulanan",
        kelompok: cabang.slice(0, 80),
        patientId: cur.id.slice(0, 64),
        patientName: cur.name.slice(0, 120),
        gender,
        ageYears: (ageYears != null && Number.isFinite(ageYears)) ? Math.max(0, Math.min(120, Math.round(ageYears))) : null,
        bb,
        tb,
        lp,
        sistolik,
        diastolik,
        nadi,
        suhu,
        imt: cls.imt ?? null,
        imtCategory: String(cls.category || "Menunggu TB").slice(0, 60),
        standardUsed: ["IMT/U (5-18 thn)", "IMT/U (0-4 thn)", "IMT Dewasa", "Menunggu Usia"].includes(cls.standardUsed) ? cls.standardUsed : "IMT Dewasa",
        flags,
        note,
        waliHp,
        createdBy: existingCloud?.createdBy || email,
        updatedAt: new Date().toISOString(),
        updatedBy: email
      });

      if (typeof writeAuditLog === "function") {
        writeAuditLog({
          entity: "imt",
          docId: detId,
          action: existingCloud ? "update" : "create",
          summary: `Input Berurutan (${cabang}) ${cur.name}: BB ${bb}kg, TB ${tb ?? "-"}cm, IMT ${cls.imt ?? "-"} (${cls.category})`,
          after: { bb, tb, imt: cls.imt, imtCategory: cls.category, cabang }
        });
      }

      if (!imtState.seqSavedIds.includes(cur.id)) imtState.seqSavedIds.push(cur.id);
      imtState.selectedMonth = monthId;
      imtState.endMonth = monthId;
      if (imtState.startMonth > monthId) imtState.startMonth = monthId;

      if (!imtState.seqOnlyUnchecked && imtState.seqIdx < queue.length - 1) {
        imtState.seqIdx += 1;
      }

      showToast(`✅ ${cur.name} tersimpan (${cls.imt != null ? `IMT ${fmtNumId(cls.imt)} • ${cls.category}` : `BB ${bb} kg`})!`);
      rebuildMergedRecords();
      renderSeqModal();
      setTimeout(() => document.getElementById("imtSeqBb")?.focus(), 60);
    } catch (err) {
      console.error("Seq IMT save error:", err);
      showToast("❌ Gagal menyimpan: " + err.message);
    } finally {
      imtState.saving = false;
      if (btn) btn.disabled = false;
    }
  }

  // ==================== LAPORAN DATA KESEHATAN PENGURUS & SANTRI (PER DIVISI — SIAP RAKER) ====================
  function getMonthsBetween(startM, endM) {
    const out = [];
    if (!startM || !endM) return out;
    const [sy, sm] = startM.split("-").map(Number);
    const [ey, em] = endM.split("-").map(Number);
    if (!sy || !sm || !ey || !em) return [endM];
    let y = sy, m = sm, guard = 0;
    while ((y < ey || (y === ey && m <= em)) && guard < 24) {
      out.push(`${y}-${String(m).padStart(2, "0")}`);
      m += 1;
      if (m > 12) { m = 1; y += 1; }
      guard += 1;
    }
    return out.length ? out : [endM];
  }

  function resolveCleanDivisionLabel(patient, imtRec) {
    const normDiv = patient ? inferPeranDivisi(patient) : (imtRec?._rmNormDivisi || "");
    if (normDiv) return normDiv.replace(/^Divisi\s+/i, "").trim();
    const rawDiv = String(patient?.divisi || imtRec?.rmDivisi || "").trim();
    if (rawDiv && !/^(umum|-|santri|pengurus|ashqaf|maryam)$/i.test(rawDiv)) {
      return rawDiv.replace(/^Divisi\s+/i, "").trim();
    }
    const cabang = patient ? inferCabangUnit(patient) : (imtRec?.kelompok || "Lainnya");
    return cabang || "Lainnya";
  }

  function getPeriodSickStatsForPerson(patient, imtRec, monthList) {
    const norm = s => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
    const pId = patient?.id || imtRec?.patientId || "";
    const pName = patient?.name || imtRec?.patientName || "";
    const fullName = patient?.biodata?.namaLengkap || "";
    const aliases = Array.isArray(patient?._aliasNames) ? patient._aliasNames : [];
    const cands = new Set([norm(pName), norm(fullName), ...aliases.map(norm)].filter(Boolean));
    const days = [];
    const symptoms = new Set();

    for (const mId of monthList) {
      const merged = getRakerMergedDataset(mId);
      (merged.dailyReports || []).forEach(dr => {
        if (!(dr.date || "").startsWith(mId)) return;
        const entries = dr.entries || {};
        const hit = Object.values(entries).find(e => {
          if (pId && e.patientId === pId) return true;
          const en = norm(e.name);
          if (!en) return false;
          for (const c of cands) {
            if (en === c || (en.length >= 4 && c.includes(en)) || (c.length >= 4 && en.includes(c))) return true;
          }
          return false;
        });
        if (hit) {
          if (!days.includes(dr.date)) days.push(dr.date);
          const k = String(hit.keluhan || "").trim();
          if (k && k !== "-") {
            k.split(/[,;]+/).map(x => x.trim()).filter(Boolean).slice(0, 3).forEach(s => symptoms.add(s));
          }
        }
      });
    }

    days.sort();
    let episodes = 0;
    if (days.length > 0) {
      episodes = 1;
      for (let i = 1; i < days.length; i++) {
        const diff = Math.round((Date.parse(days[i]) - Date.parse(days[i - 1])) / 86400000);
        if (diff >= 3) episodes += 1;
      }
    }
    return {
      lamaHari: days.length,
      frek: episodes,
      gejala: Array.from(symptoms).slice(0, 4).join(", ")
    };
  }

  function buildDivisionHealthReport(startM, endM) {
    const monthList = getMonthsBetween(startM, endM);
    const allRm = getAllRekamMedisPatients() || [];
    const periodImt = imtState.records.filter(r => {
      const m = r.monthId || (r.date || "").slice(0, 7);
      return m >= startM && m <= endM;
    });

    // Group IMT records per canonical person in the selected period
    const normKey = s => String(s || "").toLowerCase().replace(/\([^)]*\)/g, "").replace(/[^a-z0-9]/g, "");
    const imtByPersonKey = new Map();
    const personKeyOfImt = (r) => r._rmNik16 ? `nik:${r._rmNik16}` : (r.patientId ? `rm:${r.patientId}` : `nm:${normKey(r.patientName)}`);
    const personKeyOfRm = (p) => {
      const nik = String(p?.biodata?.nik || "").replace(/\D/g, "");
      if (nik.length === 16) return `nik:${nik}`;
      return `rm:${p.id}`;
    };

    for (const r of periodImt) {
      const k = personKeyOfImt(r);
      if (!imtByPersonKey.has(k)) imtByPersonKey.set(k, []);
      imtByPersonKey.get(k).push(r);
    }

    const rowMap = new Map();

    // 1. Seed from Master RM (so division members who haven't been checked yet still appear if includeUnchecked is true)
    for (const p of allRm) {
      if (!p || !p.id || !p.name) continue;
      const pk = personKeyOfRm(p);
      const recs = (imtByPersonKey.get(pk) || imtByPersonKey.get(`rm:${p.id}`) || imtByPersonKey.get(`nm:${normKey(p.name)}`) || [])
        .slice()
        .sort((a, b) => String(a.date || "").localeCompare(String(b.date || "")));
      const latestRec = recs.length ? recs[recs.length - 1] : null;
      const cabang = inferCabangUnit(p);
      const statusPeran = inferStatusPeran(p);
      const isLeader = isPengurusStatusPeran(statusPeran) || inferPatientRole(p) === "pengurus";
      const divisi = resolveCleanDivisionLabel(p, latestRec);

      rowMap.set(pk, {
        personKey: pk,
        patientId: p.id,
        patient: p,
        name: p.name,
        cabang,
        statusPeran,
        isLeader,
        divisi,
        recs,
        latestRec
      });
    }

    // 2. Include any IMT record in period whose person was not matched to RM
    for (const [k, recs] of imtByPersonKey.entries()) {
      const sorted = recs.slice().sort((a, b) => String(a.date || "").localeCompare(String(b.date || "")));
      const latestRec = sorted[sorted.length - 1];
      const already = rowMap.has(k) || (latestRec.patientId && Array.from(rowMap.values()).some(x => x.patientId === latestRec.patientId));
      if (already) continue;
      rowMap.set(k, {
        personKey: k,
        patientId: latestRec.patientId || "",
        patient: null,
        name: latestRec.patientName,
        cabang: latestRec.kelompok || "Umum",
        statusPeran: latestRec._rmStatusPeran || "",
        isLeader: latestRec._rmRoleType === "pengurus",
        divisi: resolveCleanDivisionLabel(null, latestRec),
        recs: sorted,
        latestRec
      });
    }

    let items = Array.from(rowMap.values());

    // Collect available divisions & cabangs BEFORE filtering divisi so dropdowns stay complete
    const allCabangs = CABANG_UNIT_OPTIONS.slice();
    const divCountMap = new Map();
    for (const it of items) {
      if (imtState.divReportCabang !== "semua" && it.cabang !== imtState.divReportCabang) continue;
      if (!imtState.divReportIncludeUnchecked && !it.latestRec) continue;
      divCountMap.set(it.divisi, (divCountMap.get(it.divisi) || 0) + 1);
    }
    const availableDivisions = Array.from(divCountMap.keys()).sort((a, b) => a.localeCompare(b, "id"));

    // Apply filters
    if (imtState.divReportCabang !== "semua") {
      items = items.filter(it => it.cabang === imtState.divReportCabang);
    }
    if (!imtState.divReportIncludeUnchecked) {
      items = items.filter(it => Boolean(it.latestRec));
    }
    const selectedDivSet = new Set(Array.isArray(imtState.divReportDivisis) ? imtState.divReportDivisis : []);
    if (selectedDivSet.size > 0) {
      items = items.filter(it => selectedDivSet.has(it.divisi));
    }
    const activeSearch = String(imtState.divReportMemberSearch || (imtState.divReportHostContainerId ? "" : imtState.searchQuery) || "").trim();
    if (activeSearch) {
      const q = activeSearch.toLowerCase();
      items = items.filter(it =>
        (it.name || "").toLowerCase().includes(q) ||
        (it.divisi || "").toLowerCase().includes(q) ||
        (it.cabang || "").toLowerCase().includes(q) ||
        (it.patientId || "").toLowerCase().includes(q)
      );
    }

    // Enrich each item with exact 14 columns
    const enriched = items.map(it => {
      const r = it.latestRec;
      const suhus = it.recs.map(x => Number(x.suhu)).filter(v => Number.isFinite(v) && v >= 30 && v <= 45);
      const avgSuhu = suhus.length ? Math.round((suhus.reduce((a, b) => a + b, 0) / suhus.length) * 10) / 10 : null;
      const sick = getPeriodSickStatsForPerson(it.patient, r, monthList);
      const riwayatParts = [];
      if (it.patient?.riwayatKronis && !/^tidak ada|-$/i.test(it.patient.riwayatKronis.trim())) {
        riwayatParts.push(it.patient.riwayatKronis.trim());
      }
      if (it.patient?.alergi && !/^tidak ada|-$/i.test(it.patient.alergi.trim())) {
        riwayatParts.push(`Alergi: ${it.patient.alergi.trim()}`);
      }

      const ketParts = [];
      const realFlags = r ? (r.flags || []).filter(f => !/Efek AC/i.test(f)) : [];
      if (r && r.imt != null) {
        const tone = getToneOfRecord(r);
        if (tone !== "normal") ketParts.push(`IMT ${fmtNumId(r.imt)} (${r.imtCategory})`);
        else ketParts.push(`IMT ${fmtNumId(r.imt)} (Normal)`);
      }
      if (realFlags.length) ketParts.push(realFlags.join("; "));
      if (r?.note && !/Auto-sinkron Triase/i.test(r.note)) ketParts.push(r.note.trim());

      const tdHigh = Boolean(r && ((r.sistolik && r.sistolik >= 140) || (r.diastolik && r.diastolik >= 90)));
      const fever = Boolean(avgSuhu != null && avgSuhu >= 37.5);
      const imtTone = r ? getToneOfRecord(r) : "neutral";
      const hasClinicalFlag = tdHigh || fever || ["over", "obese", "danger", "under"].includes(imtTone) || realFlags.length > 0;

      return {
        ...it,
        checked: Boolean(r),
        tdStr: (r?.sistolik && r?.diastolik) ? `${r.sistolik}/${r.diastolik}` : "",
        djStr: r?.nadi != null ? `${r.nadi} /m` : "",
        tbStr: r?.tb != null ? `${fmtNumId(r.tb)} cm` : "",
        bbStr: r?.bb != null ? `${fmtNumId(r.bb)} kg` : "",
        lpStr: r?.lp != null ? `${fmtNumId(r.lp)} cm` : "",
        sbStr: avgSuhu != null ? `${fmtNumId(avgSuhu)} °C` : "",
        lamaSakitStr: sick.lamaHari > 0 ? `${sick.lamaHari} hari` : "",
        frekSakitStr: sick.frek > 0 ? `${sick.frek}×` : "",
        gejalaSakitStr: sick.gejala || "",
        riwayatSakitStr: riwayatParts.join(" • "),
        keteranganStr: ketParts.join(" • "),
        lamaHari: sick.lamaHari,
        frekSakit: sick.frek,
        tdHigh,
        fever,
        imtTone,
        hasClinicalFlag
      };
    });

    // Group by division; sort Pengurus/Ketua Divisi first (bold), then alphabetically
    const groupMap = new Map();
    for (const row of enriched) {
      if (!groupMap.has(row.divisi)) groupMap.set(row.divisi, []);
      groupMap.get(row.divisi).push(row);
    }

    const groups = Array.from(groupMap.entries())
      .map(([divisi, rows]) => {
        rows.sort((a, b) => {
          if (a.isLeader !== b.isLeader) return a.isLeader ? -1 : 1;
          if (a.checked !== b.checked) return a.checked ? -1 : 1;
          return String(a.name || "").localeCompare(String(b.name || ""), "id");
        });
        const checkedCount = rows.filter(x => x.checked).length;
        const sickCount = rows.filter(x => x.frekSakit > 0).length;
        const flagCount = rows.filter(x => x.hasClinicalFlag).length;
        return { divisi, rows, checkedCount, totalCount: rows.length, sickCount, flagCount };
      })
      .sort((a, b) => {
        if ((b.checkedCount > 0) !== (a.checkedCount > 0)) return b.checkedCount > 0 ? 1 : -1;
        return a.divisi.localeCompare(b.divisi, "id");
      });

    // Assign continuous NO. 1..N
    let seqNo = 1;
    for (const g of groups) {
      for (const r of g.rows) {
        r.no = seqNo++;
      }
    }

    const totalMembers = enriched.length;
    const totalChecked = enriched.filter(x => x.checked).length;
    const totalSick = enriched.filter(x => x.frekSakit > 0).length;
    const totalFlags = enriched.filter(x => x.hasClinicalFlag).length;

    return {
      groups,
      flatRows: groups.flatMap(g => g.rows),
      availableDivisions,
      allCabangs,
      divCountMap,
      totalMembers,
      totalChecked,
      totalUnchecked: totalMembers - totalChecked,
      totalSick,
      totalFlags,
      pctChecked: totalMembers > 0 ? Math.round((totalChecked / totalMembers) * 100) : 0
    };
  }

  function getDivReportSelectedList(availableDivisions = null) {
    const arr = Array.isArray(imtState.divReportDivisis) ? imtState.divReportDivisis : [];
    if (!availableDivisions) return arr;
    const availSet = new Set(availableDivisions);
    return arr.filter(d => availSet.has(d));
  }

  function formatDivReportScopeLabel(selectedList = []) {
    const divLabel = !selectedList.length
      ? "Semua Divisi"
      : (selectedList.length <= 3
        ? `Divisi ${selectedList.join(", ")}`
        : `${selectedList.length} Divisi Terpilih (${selectedList.slice(0, 3).join(", ")}, ...)`);
    return [
      divLabel,
      imtState.divReportCabang !== "semua" ? imtState.divReportCabang : ""
    ].filter(Boolean).join(" • ");
  }

  function getActiveDivReportPeriod() {
    const startM = imtState.divReportActiveStartM || imtState.startMonth || getLatestDataMonth();
    const endM = imtState.divReportActiveEndM || imtState.endMonth || startM;
    const rangeLabel = startM === endM ? fmtMonthLabel(endM) : `${fmtMonthLabel(startM)} – ${fmtMonthLabel(endM)}`;
    return { startM, endM, rangeLabel };
  }

  function reRenderDivReportView() {
    const activeEl = document.activeElement;
    const focusId = (activeEl && (activeEl.id === "divrepDivSearchInput" || activeEl.id === "divrepMemberSearchInput")) ? activeEl.id : "";
    const selStart = focusId && typeof activeEl.selectionStart === "number" ? activeEl.selectionStart : null;

    const hostId = imtState.divReportHostContainerId;
    if (hostId && document.getElementById(hostId)) {
      const { startM, endM } = getActiveDivReportPeriod();
      renderDivisionReportInto(hostId, startM, endM);
    } else {
      render();
    }

    if (focusId) {
      const restored = document.getElementById(focusId);
      if (restored) {
        restored.focus();
        if (selStart != null && typeof restored.setSelectionRange === "function") {
          try { restored.setSelectionRange(selStart, selStart); } catch { /* ignore */ }
        }
      }
    }
  }

  function renderDivisionReportInto(containerId, startM, endM) {
    const el = document.getElementById(containerId);
    if (!el) return;
    imtState.divReportHostContainerId = containerId;
    imtState.divReportActiveStartM = startM;
    imtState.divReportActiveEndM = endM;
    const rangeLabel = startM === endM ? fmtMonthLabel(endM) : `${fmtMonthLabel(startM)} – ${fmtMonthLabel(endM)}`;
    el.innerHTML = renderDivisionHealthReportView(startM, endM, rangeLabel);
  }

  function renderDivisionHealthReportView(startM, endM, rangeLabel) {
    imtState.divReportActiveStartM = startM;
    imtState.divReportActiveEndM = endM;
    const rep = buildDivisionHealthReport(startM, endM);
    const selectedList = getDivReportSelectedList(rep.availableDivisions);
    const selectedSet = new Set(selectedList);
    const scopeLabel = formatDivReportScopeLabel(selectedList);

    const divQ = String(imtState.divReportDivSearch || "").trim().toLowerCase();
    const filteredDivChoices = rep.availableDivisions.filter(d => !divQ || d.toLowerCase().includes(divQ));

    // Official Pondok Pusat working divisions (for 1-click "Preset Divisi Kerja Pondok")
    const officialCoreDivSet = new Set(
      (PERAN_PONDOK_DIVISI_OPTIONS || []).map(d => d.replace(/^Divisi\s+/i, "").trim())
    );
    const hasOfficialInList = rep.availableDivisions.some(d => officialCoreDivSet.has(d));

    const tableRowsHtml = rep.groups.map(g => {
      return g.rows.map((r, idxInDiv) => {
        const divCell = idxInDiv === 0
          ? `<td class="divrep-div-cell" rowspan="${g.rows.length}">
               <div class="divrep-div-name">${esc(g.divisi)}</div>
               <div class="divrep-div-stat">${g.checkedCount}/${g.totalCount} cek</div>
             </td>`
          : "";
        const rowCls = [
          !r.checked ? "is-unchecked" : "",
          r.isLeader ? "is-leader" : "",
          r.hasClinicalFlag ? "has-flag" : ""
        ].filter(Boolean).join(" ");

        const tdCls = r.tdHigh ? "cell-danger" : "";
        const sbCls = r.fever ? "cell-danger" : "";
        const bbCls = (r.imtTone === "obese" || r.imtTone === "danger") ? "cell-danger" : (r.imtTone === "over" || r.imtTone === "under" ? "cell-warn" : "");
        const sickCls = r.frekSakit > 0 ? "cell-warn" : "";

        const nameHtml = r.patientId
          ? `<button type="button" class="divrep-name-link ${r.isLeader ? "is-bold" : ""}" onclick="app.openCppt('${esc(r.patientId)}')" title="Buka Rekam Medis">${esc(r.name)}</button>`
          : `<span class="${r.isLeader ? "is-bold" : ""}">${esc(r.name)}</span>`;

        return `
          <tr class="${rowCls}">
            <td class="c-no mono">${r.no}</td>
            <td class="c-name">
              ${nameHtml}
              ${r.isLeader ? `<span class="divrep-role-dot" title="${esc(r.statusPeran)}">👔</span>` : ""}
            </td>
            ${divCell}
            <td class="c-num mono ${tdCls}">${esc(r.tdStr || "-")}</td>
            <td class="c-num mono">${esc(r.djStr || "-")}</td>
            <td class="c-num mono">${esc(r.tbStr || "-")}</td>
            <td class="c-num mono ${bbCls}">${esc(r.bbStr || "-")}</td>
            <td class="c-num mono">${esc(r.lpStr || "-")}</td>
            <td class="c-num mono ${sbCls}">${esc(r.sbStr || "-")}</td>
            <td class="c-num ${sickCls}">${esc(r.lamaSakitStr || "-")}</td>
            <td class="c-num ${sickCls}">${esc(r.frekSakitStr || "-")}</td>
            <td class="c-text">${esc(r.gejalaSakitStr || "-")}</td>
            <td class="c-text">${esc(r.riwayatSakitStr || "-")}</td>
            <td class="c-text">${esc(r.keteranganStr || (r.checked ? "Stabil" : "Belum cek bulan ini"))}</td>
          </tr>
        `;
      }).join("");
    }).join("");

    const pickerBtnLabel = selectedList.length === 0
      ? `🧩 Semua Divisi (${rep.availableDivisions.length} divisi) — Klik untuk Pilih (>1)`
      : `🧩 ${selectedList.length} Divisi Dipilih (Klik untuk Tambah/Ubah)`;

    const pickerBodyHtml = imtState.divReportPickerOpen ? `
      <div class="divrep-picker-panel">
        <div class="divrep-picker-top">
          <input type="search" id="divrepDivSearchInput" class="select-input" style="flex:1;min-width:190px;" value="${esc(imtState.divReportDivSearch)}" placeholder="🔍 Cari nama divisi (mis: Tahfidz, Dapur, Advertiser, Kesantrian)..." oninput="app.setImtDivReportDivSearch(this.value)" />
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            ${hasOfficialInList ? `<button type="button" class="btn-sm" style="background:#ECFDF5;border-color:#6EE7B7;color:#065F46;font-weight:700;" onclick="app.applyImtDivReportPreset('pusat')">🏢 Pilih Divisi Kerja Pusat</button>` : ""}
            <button type="button" class="btn-sm" onclick="app.applyImtDivReportPreset('all')">↺ Reset (Semua Divisi)</button>
            <button type="button" class="btn-sm btn-sm-primary" onclick="app.toggleImtDivReportPicker()">✅ Selesai</button>
          </div>
        </div>
        <div class="divrep-picker-grid">
          ${filteredDivChoices.length === 0
            ? `<div class="muted-sm" style="padding:8px;">Divisi "${esc(imtState.divReportDivSearch)}" tidak ditemukan.</div>`
            : filteredDivChoices.map(d => {
                const isChecked = selectedSet.has(d);
                const cnt = rep.divCountMap.get(d) || 0;
                const encDiv = encodeURIComponent(d);
                return `
                  <label class="divrep-pick-item ${isChecked ? "is-checked" : ""}">
                    <input type="checkbox" ${isChecked ? "checked" : ""} onchange="app.toggleImtDivReportDivision(decodeURIComponent('${encDiv}'))" />
                    <span class="divrep-pick-name">${esc(d)}</span>
                    <span class="divrep-pick-cnt">${cnt}</span>
                  </label>
                `;
              }).join("")
          }
        </div>
      </div>
    ` : "";

    const selectedChipsHtml = selectedList.length > 0 ? `
      <div class="divrep-selected-chips">
        <span class="muted-sm" style="font-weight:700;">Divisi aktif (${selectedList.length}):</span>
        ${selectedList.map(d => `
          <span class="divrep-sel-chip">
            ${esc(d)}
            <button type="button" onclick="app.toggleImtDivReportDivision(decodeURIComponent('${encodeURIComponent(d)}'))" title="Hapus divisi ini">×</button>
          </span>
        `).join("")}
        <button type="button" class="divrep-clear-link" onclick="app.applyImtDivReportPreset('all')">↺ Tampilkan Semua</button>
      </div>
    ` : "";

    return `
      <div class="divrep-wrap">
        <div class="divrep-header-card">
          <div class="divrep-title-row">
            <div>
              <div class="divrep-kicker">GRIYA SEHAT MARYAM • PONDOK ASHQAF &amp; MARYAM COLLEGE</div>
              <h3 class="divrep-title">LAPORAN DATA KESEHATAN PENGURUS DAN SANTRI</h3>
              <div class="divrep-sub">Periode: <strong>${esc(rangeLabel)}</strong> • Cakupan: <strong>${esc(scopeLabel)}</strong></div>
            </div>
            <div class="divrep-export-btns">
              <button type="button" class="btn-primary" style="background:#0F766E;" onclick="app.printImtDivisionReport()">🖨️ Cetak / PDF (A4)</button>
              <button type="button" class="btn-primary" style="background:#15803D;" onclick="app.exportImtDivisionExcel()">📊 Unduh Excel (.xlsx)</button>
              <button type="button" class="btn-secondary" onclick="app.copyImtDivisionWa()">📋 Salin Pengantar WA</button>
            </div>
          </div>

          <div class="divrep-controls">
            <button type="button" class="divrep-picker-btn ${selectedList.length > 0 ? "has-sel" : ""}" onclick="app.toggleImtDivReportPicker()">
              <span>${esc(pickerBtnLabel)}</span>
              <span>${imtState.divReportPickerOpen ? "▲" : "▼"}</span>
            </button>
            <select class="select-input imt-sel" style="min-width:175px;" onchange="app.setImtDivReportCabang(this.value)" aria-label="Filter Cabang Pondok">
              <option value="semua" ${imtState.divReportCabang === "semua" ? "selected" : ""}>📍 Semua Cabang / Unit</option>
              ${rep.allCabangs.map(c => `<option value="${esc(c)}" ${imtState.divReportCabang === c ? "selected" : ""}>📍 ${esc(c)}</option>`).join("")}
            </select>
            <input type="search" id="divrepMemberSearchInput" class="select-input" style="min-width:180px;flex:1;" value="${esc(imtState.divReportMemberSearch)}" placeholder="🔍 Cari nama santri / pengurus..." oninput="app.setImtDivReportSearch(this.value)" />
            <label class="check-row" style="margin:0;font-size:12px;">
              <input type="checkbox" ${imtState.divReportIncludeUnchecked ? "checked" : ""} onchange="app.toggleImtDivReportUnchecked(this.checked)" />
              <span>Tampilkan anggota belum cek bln ini</span>
            </label>
          </div>

          ${pickerBodyHtml}
          ${selectedChipsHtml}

          <div class="divrep-kpi-strip">
            <span class="divrep-pill">👥 Total Anggota: <strong>${rep.totalMembers}</strong></span>
            <span class="divrep-pill is-ok">✅ Sudah Cek: <strong>${rep.totalChecked}</strong> (${rep.pctChecked}%)</span>
            <span class="divrep-pill is-muted">⏳ Belum Cek: <strong>${rep.totalUnchecked}</strong></span>
            <span class="divrep-pill is-warn">🩺 Pernah Sakit: <strong>${rep.totalSick}</strong></span>
            <span class="divrep-pill is-danger">⚠️ Catatan TTV/IMT: <strong>${rep.totalFlags}</strong></span>
          </div>
        </div>

        ${rep.flatRows.length === 0 ? `
          <div class="empty-state" style="padding:28px 12px;">Tidak ada data anggota untuk filter divisi/cabang ini.</div>
        ` : `
          <div class="divrep-table-scroll">
            <table class="divrep-table">
              <thead>
                <tr>
                  <th style="width:42px;">NO.</th>
                  <th style="min-width:165px;">NAMA</th>
                  <th style="min-width:135px;">DIVISI</th>
                  <th style="min-width:74px;">TD</th>
                  <th style="min-width:64px;">DJ</th>
                  <th style="min-width:72px;">TB</th>
                  <th style="min-width:68px;">BB</th>
                  <th style="min-width:66px;">LP</th>
                  <th style="min-width:84px;">SB (AVG/DAY)</th>
                  <th style="min-width:78px;">LAMA SAKIT</th>
                  <th style="min-width:72px;">FREK. SAKIT</th>
                  <th style="min-width:140px;">GEJALA SAKIT</th>
                  <th style="min-width:135px;">RIWAYAT SAKIT</th>
                  <th style="min-width:165px;">KETERANGAN</th>
                </tr>
              </thead>
              <tbody>
                ${tableRowsHtml}
              </tbody>
            </table>
          </div>
          <div class="muted-sm" style="margin-top:8px;font-size:11.5px;">
            💡 <strong>Tips Distribusi:</strong> Centang 1 atau beberapa divisi sekaligus (misal 10 divisi Pondok Pusat — pilihan tersimpan otomatis di perangkat), lalu klik <strong>🖨️ Cetak / PDF (A4)</strong> atau <strong>📊 Unduh Excel (.xlsx)</strong> untuk bahan Rapat Kerja Bulanan. Nama <strong>tebal (👔)</strong> menandakan Pengurus / Ketua Divisi.
          </div>
        `}
      </div>
    `;
  }

  function safeExcelText(v) {
    const s = String(v ?? "");
    if (/^[\t\r]*[=+\-@\t\r]/.test(s)) return "'" + s;
    return s;
  }

  function printDivisionReportPdf() {
    const { startM, endM, rangeLabel } = getActiveDivReportPeriod();
    const rep = buildDivisionHealthReport(startM, endM);
    if (!rep.flatRows.length) {
      showToast("⚠️ Tidak ada data untuk dicetak.");
      return;
    }
    const selectedList = getDivReportSelectedList(rep.availableDivisions);
    const scopeLabel = formatDivReportScopeLabel(selectedList);

    const bodyRows = rep.groups.map(g => g.rows.map((r, idx) => `
      <tr class="${!r.checked ? "un" : ""}">
        <td class="c">${r.no}</td>
        <td class="${r.isLeader ? "b" : ""}">${esc(r.name)}</td>
        ${idx === 0 ? `<td class="c b divc" rowspan="${g.rows.length}">${esc(g.divisi)}</td>` : ""}
        <td class="c ${r.tdHigh ? "hi" : ""}">${esc(r.tdStr)}</td>
        <td class="c">${esc(r.djStr)}</td>
        <td class="c">${esc(r.tbStr)}</td>
        <td class="c ${r.imtTone === "obese" || r.imtTone === "danger" ? "hi" : ""}">${esc(r.bbStr)}</td>
        <td class="c">${esc(r.lpStr)}</td>
        <td class="c ${r.fever ? "hi" : ""}">${esc(r.sbStr)}</td>
        <td class="c">${esc(r.lamaSakitStr)}</td>
        <td class="c">${esc(r.frekSakitStr)}</td>
        <td>${esc(r.gejalaSakitStr)}</td>
        <td>${esc(r.riwayatSakitStr)}</td>
        <td>${esc(r.keteranganStr)}</td>
      </tr>
    `).join("")).join("");

    const html = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>Laporan Data Kesehatan Pengurus &amp; Santri — ${esc(rangeLabel)}</title>
  <style>
    @page { size: A4 landscape; margin: 10mm; }
    body { font-family: 'Segoe UI', Arial, sans-serif; color: #0F172A; font-size: 10.5px; margin: 12px; }
    .no-print { margin-bottom: 10px; }
    .hdr { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2.5px solid #065F46; padding-bottom: 8px; margin-bottom: 10px; }
    .hdr h1 { margin: 0; font-size: 17px; letter-spacing: 0.4px; color: #065F46; }
    .hdr .sub { font-size: 11px; color: #475569; margin-top: 2px; }
    .period-pill { padding: 4px 12px; border: 1.5px solid #065F46; border-radius: 6px; font-weight: 800; color: #065F46; background: #ECFDF5; font-size: 12px; }
    .sum { display: flex; gap: 14px; font-size: 11px; margin-bottom: 8px; color: #334155; }
    table { width: 100%; border-collapse: collapse; }
    th, td { border: 1px solid #94A3B8; padding: 4px 5px; vertical-align: middle; }
    th { background: #065F46; color: #fff; font-size: 9.5px; text-align: center; font-weight: 700; }
    td.c { text-align: center; }
    td.b { font-weight: 700; }
    td.divc { background: #F8FAFC; font-size: 10.5px; }
    tr.un td { color: #64748B; background: #F8FAFC; }
    td.hi { background: #FEE2E2; color: #991B1B; font-weight: 700; }
    .sign { margin-top: 18px; display: flex; justify-content: space-between; font-size: 11px; padding: 0 24px; }
    .sign-box { text-align: center; min-width: 190px; }
    .sign-space { height: 48px; }
    @media print { .no-print { display: none; } body { margin: 0; } }
  </style>
</head>
<body>
  <div class="no-print">
    <button onclick="window.print()" style="padding:8px 16px;background:#059669;color:#fff;border:none;border-radius:8px;font-weight:700;cursor:pointer;">🖨️ Cetak / Simpan PDF (A4 Landscape)</button>
    <button onclick="window.close()" style="padding:8px 14px;background:#E2E8F0;color:#0F172A;border:none;border-radius:8px;font-weight:700;cursor:pointer;margin-left:6px;">Tutup</button>
  </div>
  <div class="hdr">
    <div>
      <h1>LAPORAN DATA KESEHATAN PENGURUS DAN SANTRI</h1>
      <div class="sub">Griya Sehat Maryam (Tim GSM) • Pondok Ashqaf &amp; Maryam College • Cakupan: <strong>${esc(scopeLabel)}</strong></div>
    </div>
    <div class="period-pill">${esc(rangeLabel)}</div>
  </div>
  <div class="sum">
    <span>Total Anggota: <strong>${rep.totalMembers}</strong></span>
    <span>• Sudah Cek Kesehatan: <strong>${rep.totalChecked} (${rep.pctChecked}%)</strong></span>
    <span>• Belum Cek: <strong>${rep.totalUnchecked}</strong></span>
    <span>• Pernah Sakit Bln Ini: <strong>${rep.totalSick}</strong></span>
    <span>• Catatan TTV/IMT: <strong>${rep.totalFlags}</strong></span>
  </div>
  <table>
    <thead>
      <tr>
        <th style="width:28px;">NO.</th>
        <th style="width:135px;">NAMA</th>
        <th style="width:105px;">DIVISI</th>
        <th style="width:55px;">TD</th>
        <th style="width:45px;">DJ</th>
        <th style="width:52px;">TB</th>
        <th style="width:48px;">BB</th>
        <th style="width:48px;">LP</th>
        <th style="width:62px;">SB (AVG/DAY)</th>
        <th style="width:56px;">LAMA SAKIT</th>
        <th style="width:52px;">FREK. SAKIT</th>
        <th style="width:105px;">GEJALA SAKIT</th>
        <th style="width:95px;">RIWAYAT SAKIT</th>
        <th>KETERANGAN</th>
      </tr>
    </thead>
    <tbody>${bodyRows}</tbody>
  </table>
  <div class="sign">
    <div class="sign-box">
      <div>Mengetahui,</div>
      <div><strong>Ketua Divisi / Pimpinan Unit</strong></div>
      <div class="sign-space"></div>
      <div>( _________________________ )</div>
    </div>
    <div class="sign-box">
      <div>Pontianak, ${esc(fmtDateId(getState().todayIso))}</div>
      <div><strong>Koordinator Griya Sehat Maryam</strong></div>
      <div class="sign-space"></div>
      <div>( _________________________ )</div>
    </div>
  </div>
</body>
</html>`;

    const win = window.open("", "_blank", "width=1120,height=760");
    if (!win) {
      showToast("⚠️ Pop-up diblokir browser — izinkan pop-up untuk mencetak PDF.");
      return;
    }
    win.document.open();
    win.document.write(html);
    win.document.close();
  }

  function exportDivisionReportExcel() {
    const XLSXLib = window.XLSX;
    if (!XLSXLib) {
      showToast("❌ Modul Excel (.xlsx) belum termuat. Silakan refresh halaman lalu coba lagi.");
      return;
    }
    const { startM, endM, rangeLabel } = getActiveDivReportPeriod();
    const rep = buildDivisionHealthReport(startM, endM);
    if (!rep.flatRows.length) {
      showToast("⚠️ Tidak ada data untuk diekspor ke Excel.");
      return;
    }
    const selectedList = getDivReportSelectedList(rep.availableDivisions);
    const scopeLabel = formatDivReportScopeLabel(selectedList);

    const aoa = [
      ["LAPORAN DATA KESEHATAN PENGURUS DAN SANTRI"],
      [`${rangeLabel} | ${scopeLabel} | Griya Sehat Maryam — Pondok Ashqaf & Maryam College`],
      [],
      ["NO.", "NAMA", "DIVISI", "TD", "DJ", "TB", "BB", "LP", "SB (AVG/DAY)", "LAMA SAKIT", "FREK. SAKIT", "GEJALA SAKIT", "RIWAYAT SAKIT", "KETERANGAN"]
    ];

    const merges = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: 13 } },
      { s: { r: 1, c: 0 }, e: { r: 1, c: 13 } }
    ];

    let curRow = 4; // 0-indexed row right below header
    for (const g of rep.groups) {
      const startRow = curRow;
      for (const r of g.rows) {
        aoa.push([
          r.no,
          safeExcelText(r.name),
          curRow === startRow ? safeExcelText(g.divisi) : "",
          safeExcelText(r.tdStr),
          safeExcelText(r.djStr),
          safeExcelText(r.tbStr),
          safeExcelText(r.bbStr),
          safeExcelText(r.lpStr),
          safeExcelText(r.sbStr),
          safeExcelText(r.lamaSakitStr),
          safeExcelText(r.frekSakitStr),
          safeExcelText(r.gejalaSakitStr),
          safeExcelText(r.riwayatSakitStr),
          safeExcelText(r.keteranganStr)
        ]);
        curRow += 1;
      }
      if (g.rows.length > 1) {
        merges.push({ s: { r: startRow, c: 2 }, e: { r: curRow - 1, c: 2 } });
      }
    }

    const ws = XLSXLib.utils.aoa_to_sheet(aoa);
    ws["!merges"] = merges;
    ws["!cols"] = [
      { wch: 5 }, { wch: 24 }, { wch: 22 }, { wch: 10 }, { wch: 9 },
      { wch: 10 }, { wch: 10 }, { wch: 9 }, { wch: 13 }, { wch: 11 },
      { wch: 11 }, { wch: 24 }, { wch: 22 }, { wch: 30 }
    ];

    const wb = XLSXLib.utils.book_new();
    XLSXLib.utils.book_append_sheet(wb, ws, "Laporan Kesehatan");
    const slugScope = scopeLabel.replace(/[^a-zA-Z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 32);
    const slugPeriod = rangeLabel.replace(/[^a-zA-Z0-9]+/g, "_");
    const fname = `Laporan_Kesehatan_${slugScope}_${slugPeriod}.xlsx`;
    XLSXLib.writeFile(wb, fname);
    showToast(`📊 File Excel "${fname}" berhasil diunduh!`);
  }

  function copyDivisionReportWa() {
    const { startM, endM, rangeLabel } = getActiveDivReportPeriod();
    const rep = buildDivisionHealthReport(startM, endM);
    const selectedList = getDivReportSelectedList(rep.availableDivisions);
    const scopeLabel = formatDivReportScopeLabel(selectedList);
    const uncheckedNames = rep.flatRows.filter(r => !r.checked).map(r => r.name);
    const flagRows = rep.flatRows.filter(r => r.hasClinicalFlag).slice(0, 10);

    const lines = [
      `*LAPORAN DATA KESEHATAN PENGURUS & SANTRI*`,
      `Griya Sehat Maryam — Pondok Ashqaf & Maryam College`,
      `Periode: *${rangeLabel}* | Cakupan: *${scopeLabel}*`,
      ``,
      `📊 *Ringkasan Cek Kesehatan:*`,
      `• Total Anggota: *${rep.totalMembers} orang*`,
      `• Sudah Cek Kesehatan: *${rep.totalChecked} orang (${rep.pctChecked}%)*`,
      `• Belum Cek: *${rep.totalUnchecked} orang*`,
      `• Pernah Sakit Bln Ini: *${rep.totalSick} orang*`,
      `• Catatan Khusus TTV/IMT: *${rep.totalFlags} orang*`
    ];
    if (flagRows.length) {
      lines.push(``, `⚠️ *Perhatian Klinis (TTV / IMT):*`);
      flagRows.forEach(r => lines.push(`• *${r.name}* (${r.divisi}): ${r.tdStr ? `TD ${r.tdStr} • ` : ""}${r.keteranganStr}`));
    }
    if (uncheckedNames.length > 0 && uncheckedNames.length <= 20) {
      lines.push(``, `⏳ *Belum Cek Kesehatan Bulan Ini (${uncheckedNames.length}):*`, uncheckedNames.join(", "));
    }
    lines.push(``, `Terlampir file lengkap PDF/Excel untuk bahan Rapat Kerja Bulanan divisi. Jazaakumullahu khairan 🙏`);

    const txt = lines.join("\n");
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(txt).then(() => showToast("📋 Pengantar WA Laporan Divisi berhasil disalin!"));
    } else {
      const ta = document.createElement("textarea");
      ta.value = txt;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
      showToast("📋 Pengantar WA Laporan Divisi disalin!");
    }
  }

  return {
    startListeners,
    cleanup,
    rebuildMergedRecords,
    render,
    getRecordsForPatient,
    getPeriodSummary,
    openModalForPatient,
    seedNovemberExcel,
    repairStaleRmInCloud,
    selectMonth: (m) => {
      imtState.selectedMonth = m;
      imtState.startMonth = m === "ALL" ? "2026-01" : m;
      imtState.endMonth = m === "ALL" ? "2026-12" : m;
      imtState.monthAutoPicked = true;
      render();
    },
    setMonthRange: (startM, endM) => {
      const s = String(startM || getLatestDataMonth());
      const e = String(endM || s);
      imtState.startMonth = s <= e ? s : e;
      imtState.endMonth = s <= e ? e : s;
      imtState.selectedMonth = imtState.endMonth;
      imtState.monthAutoPicked = true;
      render();
    },
    applyRangePreset: (preset) => {
      const latest = getLatestDataMonth();
      const y = (imtState.startMonth || latest || "2026-11").slice(0, 4);
      if (preset === "sem1") { imtState.startMonth = `${y}-01`; imtState.endMonth = `${y}-06`; }
      else if (preset === "sem2") { imtState.startMonth = `${y}-07`; imtState.endMonth = `${y}-12`; }
      else if (preset === "year") { imtState.startMonth = `${y}-01`; imtState.endMonth = `${y}-12`; }
      else { imtState.startMonth = latest; imtState.endMonth = latest; }
      imtState.selectedMonth = imtState.endMonth;
      imtState.monthAutoPicked = true;
      render();
    },
    setListGrouping: (mode) => { imtState.listGrouping = mode === "all" ? "all" : "person"; render(); },
    setKelompokFilter: (k) => { imtState.filterKelompok = k || "semua"; render(); },
    setCategoryFilter: (c) => { imtState.filterCategory = c; render(); },
    setSearch: (q) => { imtState.searchQuery = q; render(); },
    setReportFormat: (f) => { imtState.reportFormat = f; render(); },
    setViewMode: (v) => { imtState.viewMode = v; render(); },
    setDivReportCabang: (v) => { imtState.divReportCabang = v || "semua"; reRenderDivReportView(); },
    setDivReportSearch: (q) => { imtState.divReportMemberSearch = String(q || ""); reRenderDivReportView(); },
    toggleDivReportPicker: () => { imtState.divReportPickerOpen = !imtState.divReportPickerOpen; reRenderDivReportView(); },
    setDivReportDivSearch: (q) => { imtState.divReportDivSearch = String(q || ""); reRenderDivReportView(); },
    toggleDivReportDivision: (divName) => {
      const name = String(divName || "").trim();
      if (!name) return;
      const cur = Array.isArray(imtState.divReportDivisis) ? [...imtState.divReportDivisis] : [];
      const idx = cur.indexOf(name);
      if (idx >= 0) cur.splice(idx, 1);
      else cur.push(name);
      imtState.divReportDivisis = cur;
      saveDivReportSelection(cur);
      reRenderDivReportView();
    },
    applyImtDivReportPreset: (mode) => {
      if (mode === "all") {
        imtState.divReportDivisis = [];
        saveDivReportSelection([]);
      } else if (mode === "pusat") {
        const { startM, endM } = getActiveDivReportPeriod();
        const rep = buildDivisionHealthReport(startM, endM);
        const coreSet = new Set(
          (PERAN_PONDOK_DIVISI_OPTIONS || []).map(d => d.replace(/^Divisi\s+/i, "").trim())
        );
        const picked = rep.availableDivisions.filter(d => coreSet.has(d));
        imtState.divReportDivisis = picked;
        saveDivReportSelection(picked);
        showToast(picked.length ? `🏢 ${picked.length} Divisi Kerja Pusat dipilih!` : "ℹ️ Belum ada anggota dengan divisi kerja resmi di periode ini.");
      }
      reRenderDivReportView();
    },
    toggleDivReportUnchecked: (v) => { imtState.divReportIncludeUnchecked = Boolean(v); reRenderDivReportView(); },
    renderDivisionReportInto,
    printDivisionReportPdf,
    exportDivisionReportExcel,
    copyDivisionReportWa,
    openModal,
    toggleImtManualIdentity,
    searchRmForImt,
    pickRmPatient,
    updateLivePreview,
    submitRecord,
    deleteRecord,
    openSeqModal,
    setSeqCabang,
    setSeqDate,
    setSeqPeriodType,
    toggleSeqOnlyUnchecked,
    jumpSeqIndex,
    stepSeq,
    skipSeqCurrent,
    useSeqPrevTb,
    updateSeqLivePreview,
    submitSeqAndNext,
    openWaPreview,
    switchWaPreviewFormat,
    copyWaPreviewText,
    sendWaPreviewToWa,
    copySingleWa,
    sendSingleWa,
    toggleSent: markSent,
    resetSentQueue,
    downloadAllWaTxt,
    copyAllWaText,
    printBulkPdf,
    exportCsv,
    openImportModal,
    handleImportFile,
    selectImportSheet,
    setImportMode,
    setImportRange,
    refreshImportDate,
    assignImportRm,
    toggleSkipImportRow,
    previewImport,
    commitImport
  };
}
