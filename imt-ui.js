// ===============================================================
// GSM Workspace — Modul Pemeriksaan IMT & Rapor Kesehatan Wali
// Standar Kemenkes RI (Permenkes No. 2/2020 IMT/U 5-18 thn + IMT Dewasa)
// Fitur: Input Cepat, Impor Excel/Tabel, Antrean WA Massal, PDF 1 Hal/Santri
// ===============================================================

import { PONDOK_ROLES, inferPondokRole } from "./raker.js?v=41";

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

export function decodeNikDob(nik) {
  const s = String(nik || "").replace(/\D/g, "");
  if (s.length !== 16) return null;
  let dd = parseInt(s.slice(6, 8), 10);
  const mm = parseInt(s.slice(8, 10), 10);
  const yy = parseInt(s.slice(10, 12), 10);
  let gender = "L";
  if (dd > 40) { dd -= 40; gender = "P"; }
  if (dd < 1 || dd > 31 || mm < 1 || mm > 12) return null;
  const yyyy = yy <= 26 ? 2000 + yy : 1900 + yy;
  return {
    dob: `${yyyy}-${String(mm).padStart(2, "0")}-${String(dd).padStart(2, "0")}`,
    gender
  };
}

export function calcAgeYears(dobIso, refIso) {
  if (!dobIso || typeof dobIso !== "string" || dobIso.length < 10) return null;
  const [by, bm, bd] = dobIso.slice(0, 10).split("-").map(Number);
  if (!by || !bm || !bd) return null;
  const ref = (refIso && refIso.length >= 10) ? refIso : new Date().toISOString().slice(0, 10);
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

export function computeImtScore(bbKg, tbCm) {
  const bb = Number(bbKg);
  const tb = Number(tbCm);
  if (!Number.isFinite(bb) || !Number.isFinite(tb) || bb <= 0 || tb <= 0) return null;
  const m = tb / 100;
  return Math.round((bb / (m * m)) * 10) / 10;
}

/**
 * Klasifikasi IMT sesuai Standar Kemenkes RI:
 * - Usia 5..18 tahun: IMT/U (Permenkes No. 2 Tahun 2020 / WHO 2007)
 * - Usia >= 19 tahun atau usia belum diisi: IMT Dewasa Kemenkes RI
 */
export function classifyImt({ bb, tb, gender = "L", ageYears = null }) {
  const imt = computeImtScore(bb, tb);
  if (imt == null) {
    return { imt: null, category: "-", tone: "neutral", standardUsed: "IMT Dewasa", detail: "" };
  }
  const ageInt = (ageYears != null && ageYears !== "" && Number.isFinite(Number(ageYears)))
    ? Math.round(Number(ageYears))
    : null;

  if (ageInt != null && ageInt >= 5 && ageInt <= 18) {
    const tbl = gender === "P" ? IMTU_GIRLS : IMTU_BOYS;
    const [sdM3, sdM2, sdP1, sdP2] = tbl[ageInt];
    let category = "Gizi Baik (Normal)";
    let tone = "normal";
    if (imt < sdM3) { category = "Gizi Buruk"; tone = "danger"; }
    else if (imt < sdM2) { category = "Gizi Kurang"; tone = "under"; }
    else if (imt <= sdP1) { category = "Gizi Baik (Normal)"; tone = "normal"; }
    else if (imt <= sdP2) { category = "Gizi Lebih"; tone = "over"; }
    else { category = "Obesitas"; tone = "obese"; }
    return {
      imt,
      category,
      tone,
      standardUsed: "IMT/U (5-18 thn)",
      detail: `Rentang normal usia ${ageInt} thn (${gender === "P" ? "P" : "L"}): ${sdM2.toFixed(1)}–${sdP1.toFixed(1)}`
    };
  }

  let category = "Normal";
  let tone = "normal";
  if (imt < 18.5) { category = "Kurus"; tone = "under"; }
  else if (imt <= 25.0) { category = "Normal"; tone = "normal"; }
  else if (imt <= 27.0) { category = "Gemuk"; tone = "over"; }
  else { category = "Obesitas"; tone = "obese"; }
  return {
    imt,
    category,
    tone,
    standardUsed: "IMT Dewasa",
    detail: "Rentang normal dewasa Kemenkes RI: 18,5–25,0"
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
  } else if (/Gizi Baik|Normal/i.test(cat)) {
    parts.push("Pertumbuhan dan status gizi Ananda berada dalam kategori *baik/normal*. Pertahankan pola makan seimbang, cukup minum air putih, dan istirahat teratur.");
  } else if (/Gizi Buruk|Gizi Kurang|Kurus/i.test(cat)) {
    parts.push("Berat badan Ananda masih di bawah rentang ideal. Disarankan menambah asupan protein (telur, ikan, ayam, susu/kacang-kacangan), makan teratur 3× sehari + camilan bergizi, serta pantau kenaikan BB bulan depan.");
  } else if (/Obesitas/i.test(cat)) {
    parts.push("Status gizi berada di kategori *Obesitas*. Disarankan mengurangi minuman manis, gorengan, dan camilan berlebih, memperbanyak sayur/buah, serta rutin olahraga fisik minimal 30 menit/hari.");
  } else if (/Gizi Lebih|Gemuk/i.test(cat)) {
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
 * Parser baris tabel paste langsung dari Excel / Google Sheets:
 * Mendukung urutan:
 * - [Nama, TD, DJ, BB, TB, LP, SB] (7 kolom — format file Data Pemeriksaan IMT.xlsx)
 * - [No, Nama, TD, DJ, BB, TB, LP, SB] (8 kolom)
 * - [No, Kelompok, Nama, TD, DJ, BB, TB, LP, SB] (9 kolom — Rekap Gabungan)
 * - [Nama, BB, TB] atau [Nama, BB, TB, LP] (minimal 3 kolom)
 */
export function parseImtBulkPaste(rawText, defaultKelompok = "Ashqaf", defaultGender = "L") {
  const lines = String(rawText || "")
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean);
  const parsed = [];

  const toNum = (v) => {
    const cleaned = String(v || "").replace(",", ".").replace(/[^0-9.\-]/g, "");
    if (!cleaned) return null;
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : null;
  };
  const parseTd = (v) => {
    const m = String(v || "").match(/(\d{2,3})\s*[/\\-]\s*(\d{2,3})/);
    return m ? { sistolik: parseInt(m[1], 10), diastolik: parseInt(m[2], 10) } : { sistolik: null, diastolik: null };
  };

  for (const line of lines) {
    // Skip header / summary lines
    if (/^(no\b|nama\b|rata|data pemeriksaan|rekapitulasi|catatan)/i.test(line)) continue;
    const sep = line.includes("\t") ? "\t" : (line.includes(";") ? ";" : ",");
    const cols = line.split(sep).map(c => c.trim());
    if (cols.length < 3) continue;

    let kelompok = defaultKelompok;
    let nama = "";
    let tdRaw = "";
    let dj = null;
    let bb = null;
    let tb = null;
    let lp = null;
    let sb = null;

    if (/^\d+$/.test(cols[0]) && cols.length >= 9 && /\d+\s*\/\s*\d+/.test(cols[3])) {
      // [No, Kelompok, Nama, TD, DJ, BB, TB, LP, SB]
      kelompok = cols[1] || defaultKelompok;
      nama = cols[2];
      tdRaw = cols[3];
      dj = toNum(cols[4]);
      bb = toNum(cols[5]);
      tb = toNum(cols[6]);
      lp = toNum(cols[7]);
      sb = toNum(cols[8]);
    } else if (/^\d+$/.test(cols[0]) && cols.length >= 6 && /\d+\s*\/\s*\d+/.test(cols[2])) {
      // [No, Nama, TD, DJ, BB, TB, LP?, SB?]
      nama = cols[1];
      tdRaw = cols[2];
      dj = toNum(cols[3]);
      bb = toNum(cols[4]);
      tb = toNum(cols[5]);
      lp = cols[6] != null ? toNum(cols[6]) : null;
      sb = cols[7] != null ? toNum(cols[7]) : null;
    } else if (cols.length >= 5 && /\d+\s*\/\s*\d+/.test(cols[1])) {
      // [Nama, TD, DJ, BB, TB, LP?, SB?]
      nama = cols[0];
      tdRaw = cols[1];
      dj = toNum(cols[2]);
      bb = toNum(cols[3]);
      tb = toNum(cols[4]);
      lp = cols[5] != null ? toNum(cols[5]) : null;
      sb = cols[6] != null ? toNum(cols[6]) : null;
    } else {
      // Simple [Nama, BB, TB, LP?, TD?, DJ?, SB?]
      const start = /^\d+$/.test(cols[0]) ? 1 : 0;
      nama = cols[start];
      bb = toNum(cols[start + 1]);
      tb = toNum(cols[start + 2]);
      lp = cols[start + 3] != null ? toNum(cols[start + 3]) : null;
      if (cols[start + 4] && /\//.test(cols[start + 4])) tdRaw = cols[start + 4];
      dj = cols[start + 5] != null ? toNum(cols[start + 5]) : null;
      sb = cols[start + 6] != null ? toNum(cols[start + 6]) : null;
    }

    if (!nama || bb == null || tb == null || bb < 2 || bb > 300 || tb < 40 || tb > 250) continue;
    const td = parseTd(tdRaw);
    parsed.push({
      kelompok,
      patientName: nama.slice(0, 120),
      gender: defaultGender,
      bb: Math.round(bb * 10) / 10,
      tb: Math.round(tb * 10) / 10,
      lp: lp != null && lp >= 20 && lp <= 200 ? Math.round(lp * 10) / 10 : null,
      sistolik: td.sistolik != null && td.sistolik >= 40 && td.sistolik <= 300 ? td.sistolik : null,
      diastolik: td.diastolik != null && td.diastolik >= 20 && td.diastolik <= 200 ? td.diastolik : null,
      nadi: dj != null && dj >= 20 && dj <= 250 ? Math.round(dj) : null,
      suhu: sb != null && sb >= 30 && sb <= 45 ? Math.round(sb * 10) / 10 : null
    });
  }

  return parsed;
}

// ==================== CONTROLLER ====================

function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function slugId(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function createImtController(deps) {
  const {
    db, collection, doc, setDoc, deleteDoc, onSnapshot, writeBatch,
    getState, getAllRekamMedisPatients, getRakerMergedDataset,
    canWriteClinical, isAdmin, showToast, closeModal
  } = deps;

  const imtState = {
    cloudRecords: [],          // Live from /imtRecords
    records: [],               // Merged (Cloud overrides window.GSM_IMT_ARCHIVE_2026)
    selectedMonth: "2026-11",  // Auto-picks latest available month on first load
    monthAutoPicked: false,
    filterKelompok: "semua",
    filterCategory: "semua",   // 'semua' | 'under' | 'normal' | 'over' | 'flag'
    searchQuery: "",
    reportFormat: "bulanan",   // 'bulanan' | 'pekanan'
    viewMode: "data",          // 'data' | 'queue' (Antrean Kirim WA Massal)
    editingId: null,
    previewRecordId: null,
    importDraftRows: [],
    unsub: null
  };

  function normalizeLegacyKelompok(rawKel) {
    const s = String(rawKel || "").trim();
    if (!s) return "Ashqaf";
    if (PONDOK_ROLES.includes(s)) return s;
    if (/junior|lembar\s*2/i.test(s)) return "Ashqaf Junior";
    if (/ashqaf|cheng\s*ho|lembar\s*1/i.test(s)) return "Ashqaf";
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

  function enrichWithLiveRm(rawRec, rmById) {
    const rm = rawRec.patientId ? rmById.get(rawRec.patientId) : null;
    const kelompok = rm
      ? inferPondokRole(rm)
      : normalizeLegacyKelompok(rawRec.kelompok);
    const rmDivisi = (rm?.divisi || rawRec.divisi || "").trim();
    const waliHp = (rawRec.waliHp && rawRec.waliHp.trim())
      ? rawRec.waliHp.trim()
      : (rm?.biodata?.waliHp || "");
    return {
      ...rawRec,
      kelompok,
      rmDivisi,
      waliHp
    };
  }

  function rebuildMergedRecords() {
    const byId = new Map();
    const archList = window.GSM_IMT_ARCHIVE_2026?.records || [];
    archList.forEach(r => byId.set(r.id, { ...r, _fromArchive: true }));
    imtState.cloudRecords.forEach(r => byId.set(r.id, { ...r, _fromArchive: false }));
    const rmById = new Map((getAllRekamMedisPatients() || []).map(p => [p.id, p]));
    imtState.records = Array.from(byId.values())
      .map(r => enrichWithLiveRm(r, rmById))
      .sort((a, b) =>
        (b.date || "").localeCompare(a.date || "") ||
        (a.kelompok || "").localeCompare(b.kelompok || "") ||
        (a.patientName || "").localeCompare(b.patientName || "")
      );
    if (!imtState.monthAutoPicked && imtState.records.length > 0) {
      imtState.selectedMonth = imtState.records[0].monthId || imtState.records[0].date.slice(0, 7);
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
        const st = getState();
        if (st.currentTab === "cppt" && st.rmSubTab === "imt") render();
      },
      (err) => console.error("IMT listener error:", err)
    );
  }

  function getAvailableMonths() {
    const set = new Set([getState().todayIso.slice(0, 7), "2026-11"]);
    imtState.records.forEach(r => {
      const m = r.monthId || (r.date || "").slice(0, 7);
      if (m && m.length === 7) set.add(m);
    });
    return ["ALL", ...Array.from(set).sort().reverse()];
  }

  function getKelompokOptions() {
    const set = new Set(IMT_KELOMPOK_PRESETS);
    imtState.records.forEach(r => { if (r.kelompok) set.add(r.kelompok); });
    return Array.from(set);
  }

  function matchPatientFromDirectory(nameOrId) {
    const all = getAllRekamMedisPatients();
    if (!nameOrId) return null;
    const byId = all.find(p => p.id === nameOrId);
    if (byId) return byId;
    const norm = s => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
    const tokens = s => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().split(/\s+/).filter(Boolean);
    const nq = norm(nameOrId);
    const tq = tokens(nameOrId);
    let m = all.find(p => norm(p.name) === nq || norm(p.biodata?.namaKtp) === nq);
    if (!m && tq[0] && tq[0].length >= 4) {
      m = all.find(p => tokens(`${p.name} ${p.biodata?.namaKtp || ""}`).includes(tq[0]));
    }
    return m || null;
  }

  function getPersonHistory(rec) {
    const cleanKey = s => String(s || "").toLowerCase().replace(/\([^)]*\)/g, "").replace(/[^a-z0-9]/g, "");
    const recKey = cleanKey(rec.patientName);
    return imtState.records
      .filter(r => {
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

  function getFilteredRecords() {
    let rows = [...imtState.records];
    if (imtState.selectedMonth !== "ALL") {
      rows = rows.filter(r => (r.monthId || (r.date || "").slice(0, 7)) === imtState.selectedMonth);
    }
    if (imtState.filterKelompok !== "semua") {
      rows = rows.filter(r => r.kelompok === imtState.filterKelompok);
    }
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
    const batch = writeBatch(db);
    let count = 0;

    for (const raw of toUpload) {
      const cls = raw.tb != null
        ? classifyImt({ bb: raw.bb, tb: raw.tb, gender: raw.gender, ageYears: raw.ageYears })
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
    try {
      await batch.commit();
      showToast(`✅ ${count} data IMT 2026 (Jan–Nov) berhasil disinkronkan ke Cloud!`);
      render();
    } catch (err) {
      console.error("IMT sync error:", err);
      showToast("❌ Gagal menyinkronkan data IMT: " + err.message);
    }
  }

  // ==================== RENDER MAIN IMT PANEL ====================
  function render() {
    const container = document.getElementById("rmPanelImt");
    if (!container) return;
    // Always refresh RM role/divisi mapping so edits in Tab Rekam Medis reflect immediately
    rebuildMergedRecords();

    const months = getAvailableMonths();
    const kelompokOpts = getKelompokOptions();
    const rows = getFilteredRecords();
    const allInMonth = imtState.selectedMonth === "ALL"
      ? imtState.records
      : imtState.records.filter(r => (r.monthId || (r.date || "").slice(0, 7)) === imtState.selectedMonth);

    const totalCount = allInMonth.length;
    const normalCount = allInMonth.filter(r => getToneOfRecord(r) === "normal").length;
    const underCount = allInMonth.filter(r => ["danger", "under"].includes(getToneOfRecord(r))).length;
    const overCount = allInMonth.filter(r => ["over", "obese"].includes(getToneOfRecord(r))).length;
    const flagCount = allInMonth.filter(r => (r.flags || []).some(f => !/Efek AC/i.test(f))).length;
    const withImtList = allInMonth.filter(r => r.imt != null && Number.isFinite(Number(r.imt)));
    const avgImt = withImtList.length > 0
      ? (withImtList.reduce((s, r) => s + Number(r.imt), 0) / withImtList.length).toFixed(1).replace(".", ",")
      : "-";

    const sentSet = getSentSet();
    const sentCount = rows.filter(r => sentSet.has(r.id)).length;
    const writable = canWriteClinical();
    const unsyncedArchCount = imtState.records.filter(r => r._fromArchive).length;

    const seedBannerHtml = (unsyncedArchCount > 0 && writable) ? `
      <div class="info-strip-soap" style="margin-bottom:12px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
        <div>
          <strong>📂 Arsip Excel IMT 2026 (Jan–Nov) Otomatis Termuat!</strong>
          <div class="muted-sm">Tersedia <strong>${imtState.records.length} data IMT</strong> lintas 7 bulan (Jan, Feb, Apr, Mei, Jun, Jul, Nov 2026). ${unsyncedArchCount} data masih di arsip lokal — klik tombol untuk sinkron ke Cloud (atau langsung edit baris mana saja).</div>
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

    const bulkActionsHtml = `
      <div class="imt-bulk-bar">
        <div class="imt-bulk-head">
          <div>
            <strong>📦 Ekspor Massal Rapor Orang Tua (${rows.length} santri terfilter)</strong>
            <div class="muted-sm">Format tetap otomatis per santri • Menggabungkan IMT/U + TTV + Riwayat Sakit Bulan Ini + Kesimpulan GSM</div>
          </div>
          <div class="imt-fmt-toggle" role="group">
            <button type="button" class="imt-fmt-btn ${imtState.reportFormat === "bulanan" ? "active" : ""}" onclick="app.setImtReportFormat('bulanan')">📅 Rapor Bulanan Lengkap</button>
            <button type="button" class="imt-fmt-btn ${imtState.reportFormat === "pekanan" ? "active" : ""}" onclick="app.setImtReportFormat('pekanan')">📆 Update Pekanan Ringkas</button>
          </div>
        </div>
        <div class="imt-bulk-btns">
          <button type="button" class="btn-whatsapp imt-act-btn" onclick="app.setImtViewMode('queue')">📤 Antrean Kirim WA 1-per-1 (${sentCount}/${rows.length})</button>
          <button type="button" class="btn-primary imt-act-btn" onclick="app.printImtBulkPdf()">🖨️ Cetak PDF Semua (1 Hal = 1 Santri)</button>
          <button type="button" class="btn-secondary imt-act-btn" onclick="app.downloadImtAllWaTxt()">📥 Unduh Semua Rapor WA (.txt)</button>
          <button type="button" class="btn-secondary imt-act-btn" onclick="app.copyImtAllWaText()">📋 Salin Semua Teks WA</button>
          <button type="button" class="btn-secondary imt-act-btn" onclick="app.exportImtCsv()">📊 Ekspor Excel (CSV)</button>
        </div>
      </div>
    `;

    const bodyHtml = imtState.viewMode === "queue"
      ? renderWaQueueList(rows, sentSet)
      : renderImtDataCards(rows, writable);

    container.innerHTML = `
      ${seedBannerHtml}

      <div class="card-block" style="margin-bottom:12px;">
        <div class="imt-top-bar">
          <div>
            <h2 style="font-size:17px;margin:0;">📏 Pemeriksaan IMT &amp; Rapor Orang Tua</h2>
            <p class="muted-sm" style="margin:2px 0 0;">Otomatis hitung <strong>IMT/U Kemenkes RI (Permenkes No. 2/2020)</strong> dari usia NIK/TTL + deteksi dini TTV &amp; Lingkar Perut</p>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            ${writable ? `<button type="button" class="btn-primary" onclick="app.openImtModal()">+ Input Cek IMT</button>` : ""}
            ${writable ? `<button type="button" class="btn-secondary" onclick="app.openImtImportModal()">📥 Paste Tabel Excel</button>` : ""}
          </div>
        </div>

        <div class="imt-kpi-grid">
          <div class="imt-kpi-card" onclick="app.setImtCategoryFilter('semua')">
            <div class="imt-kpi-lbl">Terdata (${esc(fmtMonthLabel(imtState.selectedMonth))})</div>
            <div class="imt-kpi-val">${totalCount}</div>
            <div class="imt-kpi-sub">Rata-rata IMT: ${avgImt}</div>
          </div>
          <div class="imt-kpi-card is-normal" onclick="app.setImtCategoryFilter('normal')">
            <div class="imt-kpi-lbl">✅ Gizi Baik / Normal</div>
            <div class="imt-kpi-val">${normalCount}</div>
            <div class="imt-kpi-sub">${totalCount ? Math.round(normalCount / totalCount * 100) : 0}% santri</div>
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

      ${bulkActionsHtml}

      <div class="card-block">
        <div class="imt-filter-row">
          <select class="select-input imt-sel" onchange="app.selectImtMonth(this.value)">
            ${months.map(m => `<option value="${esc(m)}" ${m === imtState.selectedMonth ? "selected" : ""}>${esc(fmtMonthLabel(m))}</option>`).join("")}
          </select>
          <select class="select-input imt-sel" onchange="app.setImtKelompokFilter(this.value)">
            <option value="semua" ${imtState.filterKelompok === "semua" ? "selected" : ""}>Semua Kelompok</option>
            ${kelompokOpts.map(k => `<option value="${esc(k)}" ${k === imtState.filterKelompok ? "selected" : ""}>${esc(k)}</option>`).join("")}
          </select>
          <div class="search-box" style="flex:1;min-width:190px;margin:0;">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
            <input type="text" value="${esc(imtState.searchQuery)}" placeholder="Cari nama santri / No. RM..." oninput="app.setImtSearch(this.value)" />
          </div>
        </div>

        <div class="imt-view-switch">
          <div class="filter-chips" style="margin:0;">
            <button type="button" class="chip ${imtState.filterCategory === "semua" ? "active" : ""}" onclick="app.setImtCategoryFilter('semua')">Semua (${totalCount})</button>
            <button type="button" class="chip ${imtState.filterCategory === "normal" ? "active" : ""}" onclick="app.setImtCategoryFilter('normal')">✅ Normal (${normalCount})</button>
            <button type="button" class="chip ${imtState.filterCategory === "under" ? "active" : ""}" onclick="app.setImtCategoryFilter('under')">📉 Kurang (${underCount})</button>
            <button type="button" class="chip ${imtState.filterCategory === "over" ? "active" : ""}" onclick="app.setImtCategoryFilter('over')">📈 Lebih/Obesitas (${overCount})</button>
            <button type="button" class="chip ${imtState.filterCategory === "flag" ? "active" : ""}" onclick="app.setImtCategoryFilter('flag')">🩺 Ada Flag (${flagCount})</button>
          </div>
          <div class="imt-mode-pills">
            <button type="button" class="btn-sm ${imtState.viewMode === "data" ? "btn-sm-primary" : ""}" onclick="app.setImtViewMode('data')">📋 Daftar Data</button>
            <button type="button" class="btn-sm ${imtState.viewMode === "queue" ? "btn-sm-primary" : ""}" onclick="app.setImtViewMode('queue')">📤 Antrean WA (${sentCount}/${rows.length})</button>
          </div>
        </div>

        ${bodyHtml}
      </div>
    `;
  }

  function renderImtDataCards(rows, writable) {
    if (rows.length === 0) {
      return `<div class="empty-state" style="padding:28px 12px;">Belum ada data pemeriksaan IMT pada filter ini. Klik <strong>+ Input Cek IMT</strong> atau <strong>📥 Paste Tabel Excel</strong>.</div>`;
    }
    return `
      <div class="imt-list">
        ${rows.map((r, idx) => {
          const tone = getToneOfRecord(r);
          const tdStr = (r.sistolik && r.diastolik) ? `${r.sistolik}/${r.diastolik}` : "-";
          const realFlags = (r.flags || []).filter(f => !/Efek AC/i.test(f));
          const acFlag = (r.flags || []).find(f => /Efek AC/i.test(f));
          const waliHp = resolveWaliHp(r);
          const hist = getPersonHistory(r);
          const shortM = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agt", "Sep", "Okt", "Nov", "Des"];
          const histStr = hist.length >= 2
            ? hist.map(h => {
                const mIdx = parseInt((h.monthId || h.date || "").slice(5, 7), 10) - 1;
                return `${shortM[mIdx] || "?"} ${fmtNumId(h.bb)}`;
              }).join(" → ") + " kg"
            : "";
          return `
            <div class="imt-row-card is-${tone}">
              <div class="imt-row-head">
                <div>
                  <div class="imt-row-name">
                    <span class="imt-row-num">${idx + 1}.</span>
                    <strong>${esc(r.patientName)}</strong>
                    ${r.patientId ? `<span class="rm-id-tag">${esc(r.patientId)}</span>` : ""}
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
                <span><strong>BB:</strong> ${fmtNumId(r.bb)} kg</span>
                <span><strong>TB:</strong> ${r.tb != null ? `${fmtNumId(r.tb)} cm` : "<em>Belum diisi</em>"}</span>
                <span><strong>LP:</strong> ${r.lp != null ? `${fmtNumId(r.lp)} cm` : "-"}</span>
                <span><strong>TD:</strong> ${tdStr}</span>
                <span><strong>Nadi:</strong> ${r.nadi != null ? `${r.nadi} bpm` : "-"}</span>
                <span><strong>Suhu:</strong> ${r.suhu != null ? `${fmtNumId(r.suhu)}°C` : "-"}</span>
              </div>

              ${histStr ? `<div class="muted-sm" style="margin-top:5px;color:#065F46;font-weight:600;">📈 Tren BB 2026 (${hist.length}× cek): ${esc(histStr)}</div>` : ""}
              ${r.note ? `<div class="muted-sm" style="margin-top:3px;">📝 ${esc(r.note)}</div>` : ""}

              ${realFlags.length > 0 ? `
                <div class="imt-flags-row">
                  ${realFlags.map(f => `<span class="imt-flag-chip">⚠️ ${esc(f)}</span>`).join("")}
                </div>
              ` : ""}
              ${acFlag ? `<div class="muted-sm" style="margin-top:4px;">❄️ ${esc(acFlag)}</div>` : ""}

              <div class="imt-row-actions">
                <button type="button" class="btn-sm btn-sm-wa" onclick="app.sendImtSingleWa('${esc(r.id)}')">📤 Kirim WA Wali${waliHp ? " ✓" : ""}</button>
                <button type="button" class="btn-sm" onclick="app.openImtWaPreview('${esc(r.id)}')">👁️ Lihat Rapor</button>
                <button type="button" class="btn-sm" onclick="app.copyImtSingleWa('${esc(r.id)}')">📋 Salin WA</button>
                ${writable ? `<button type="button" class="btn-sm" onclick="app.openImtModal('${esc(r.id)}')">✏️ Edit</button>` : ""}
                ${isAdmin() ? `<button type="button" class="btn-sm btn-sm-danger" onclick="app.deleteImtRecord('${esc(r.id)}')">🗑️</button>` : ""}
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
    window.open(url, "_blank");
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
    window.open(url, "_blank");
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
      const clsInfo = classifyImt({ bb: r.bb, tb: r.tb, gender: r.gender, ageYears: r.ageYears });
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
    const q = v => `"${String(v ?? "").replace(/"/g, '""')}"`;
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

    document.getElementById("imtModalTitle").textContent = rec ? "✏️ Edit Data Pemeriksaan IMT" : "📏 Input Pemeriksaan IMT Santri";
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

    updateLivePreview();
    document.getElementById("modalImtRecord").classList.remove("hidden");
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
      (p.biodata?.namaKtp || "").toLowerCase().includes(q)
    ).slice(0, 8);

    if (hits.length === 0) {
      box.innerHTML = `<div class="muted-sm" style="padding:8px;">Tidak ditemukan di Direktori RM — silakan ketik nama manual di bawah.</div>`;
      box.classList.remove("hidden");
      return;
    }
    box.innerHTML = hits.map(p => {
      const age = resolvePatientAgeYears(p, document.getElementById("imtDate").value);
      return `
        <button type="button" class="rm-search-item" onclick="app.pickImtRmPatient('${esc(p.id)}')">
          <div><strong>${esc(p.name)}</strong> <span class="rm-id-tag">${esc(p.id)}</span></div>
          <div class="muted-sm">${esc(p.divisi || p.group || "")} • ${p.gender === "P" ? "P" : "L"}${age != null ? ` • ${age} thn` : ""}</div>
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
    const rmRole = inferPondokRole(p);
    document.getElementById("imtPatientId").value = p.id;
    document.getElementById("imtPatientName").value = p.name;
    document.getElementById("imtKelompok").value = rmRole;
    document.getElementById("imtGender").value = p.gender === "P" ? "P" : "L";
    if (age != null) document.getElementById("imtAgeYears").value = age;
    if (p.biodata?.waliHp) document.getElementById("imtWaliHp").value = p.biodata.waliHp;
    document.getElementById("imtRmLookupResults").classList.add("hidden");
    document.getElementById("imtRmSearchInput").value = "";
    updateLivePreview();
    showToast(`✅ Data ${p.name} (${rmRole}${age != null ? `, ${age} thn` : ""}) diisi otomatis!`);
  }

  function updateLivePreview() {
    const box = document.getElementById("imtLivePreview");
    if (!box) return;
    const bb = parseFloat(document.getElementById("imtBb").value);
    const tb = parseFloat(document.getElementById("imtTb").value);
    const gender = document.getElementById("imtGender").value || "L";
    const ageRaw = document.getElementById("imtAgeYears").value;
    const ageYears = ageRaw !== "" ? parseInt(ageRaw, 10) : null;
    if (!bb || !tb || bb < 2 || tb < 40) {
      box.innerHTML = `<div class="muted-sm">Isi <strong>Berat Badan (kg)</strong> &amp; <strong>Tinggi Badan (cm)</strong> untuk melihat hasil IMT/U Kemenkes secara langsung.</div>`;
      return;
    }
    const cls = classifyImt({ bb, tb, gender, ageYears });
    const flags = evaluateImtFlags({
      gender, ageYears,
      lp: document.getElementById("imtLp").value ? parseFloat(document.getElementById("imtLp").value) : null,
      sistolik: document.getElementById("imtSistolik").value ? parseInt(document.getElementById("imtSistolik").value, 10) : null,
      diastolik: document.getElementById("imtDiastolik").value ? parseInt(document.getElementById("imtDiastolik").value, 10) : null,
      nadi: document.getElementById("imtNadi").value ? parseInt(document.getElementById("imtNadi").value, 10) : null,
      suhu: document.getElementById("imtSuhu").value ? parseFloat(document.getElementById("imtSuhu").value) : null
    });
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
    if (!canWriteClinical()) return;
    const btn = document.getElementById("btnSaveImtRecord");
    if (btn) btn.disabled = true;

    try {
      const date = document.getElementById("imtDate").value || getState().todayIso;
      const monthId = date.slice(0, 7);
      const periodType = document.getElementById("imtPeriodType").value === "pekanan" ? "pekanan" : "bulanan";
      const kelompok = (document.getElementById("imtKelompok").value || "Umum").trim().slice(0, 80);
      const patientId = (document.getElementById("imtPatientId").value || "").trim().slice(0, 64);
      const patientName = (document.getElementById("imtPatientName").value || "").trim().slice(0, 120);
      const gender = document.getElementById("imtGender").value === "P" ? "P" : "L";
      const ageRaw = document.getElementById("imtAgeYears").value.trim();
      const ageYears = ageRaw !== "" ? Math.max(0, Math.min(120, parseInt(ageRaw, 10))) : null;
      const bb = Math.round(parseFloat(document.getElementById("imtBb").value) * 10) / 10;
      const tbRaw = document.getElementById("imtTb").value.trim();
      const tb = tbRaw !== "" ? Math.round(parseFloat(tbRaw) * 10) / 10 : null;
      const lpRaw = document.getElementById("imtLp").value.trim();
      const lp = lpRaw !== "" ? Math.round(parseFloat(lpRaw) * 10) / 10 : null;
      const sisRaw = document.getElementById("imtSistolik").value.trim();
      const diaRaw = document.getElementById("imtDiastolik").value.trim();
      const nadiRaw = document.getElementById("imtNadi").value.trim();
      const suhuRaw = document.getElementById("imtSuhu").value.trim();
      const sistolik = sisRaw !== "" ? parseInt(sisRaw, 10) : null;
      const diastolik = diaRaw !== "" ? parseInt(diaRaw, 10) : null;
      const nadi = nadiRaw !== "" ? parseInt(nadiRaw, 10) : null;
      const suhu = suhuRaw !== "" ? Math.round(parseFloat(suhuRaw) * 10) / 10 : null;
      const note = (document.getElementById("imtNote").value || "").trim().slice(0, 400);
      const waliHp = (document.getElementById("imtWaliHp").value || "").trim().slice(0, 30);

      if (!patientName || !Number.isFinite(bb)) {
        throw new Error("Nama santri dan Berat Badan (BB) wajib diisi dengan angka valid.");
      }

      const cls = (tb != null && Number.isFinite(tb))
        ? classifyImt({ bb, tb, gender, ageYears })
        : { imt: null, category: "Menunggu TB", standardUsed: (ageYears != null && ageYears >= 5 && ageYears <= 18) ? "IMT/U (5-18 thn)" : "IMT Dewasa" };
      const flags = evaluateImtFlags({ gender, ageYears, lp, sistolik, diastolik, nadi, suhu });
      const existing = imtState.editingId ? imtState.records.find(r => r.id === imtState.editingId) : null;
      const id = existing ? existing.id : slugId("imt");
      const email = getState().profile?.email || "petugas@gsm";

      const payload = {
        id, date, monthId, periodType, kelompok, patientId, patientName, gender, ageYears,
        bb, tb, lp, sistolik, diastolik, nadi, suhu,
        imt: cls.imt ?? null,
        imtCategory: cls.category,
        standardUsed: cls.standardUsed,
        flags, note, waliHp,
        createdBy: existing?.createdBy || email,
        updatedAt: new Date().toISOString(),
        updatedBy: email
      };

      await setDoc(doc(db, "imtRecords", id), payload);
      imtState.selectedMonth = monthId;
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
      if (btn) btn.disabled = false;
    }
  }

  async function deleteRecord(recordId) {
    if (!isAdmin()) return;
    const rec = imtState.records.find(r => r.id === recordId);
    if (!rec) return;
    if (!confirm(`Hapus data IMT "${rec.patientName}" (${fmtDateId(rec.date)}) dari Cloud?`)) return;
    try {
      await deleteDoc(doc(db, "imtRecords", recordId));
      showToast("🗑️ Data IMT berhasil dihapus");
    } catch (err) {
      showToast("❌ Gagal menghapus: " + err.message);
    }
  }

  // ==================== MODAL: BULK PASTE IMPORT FROM EXCEL ====================

  function openImportModal() {
    if (!canWriteClinical()) return;
    imtState.importDraftRows = [];
    document.getElementById("imtImportDate").value = getState().todayIso;
    document.getElementById("imtImportPeriod").value = "bulanan";
    document.getElementById("imtImportKelompok").value = IMT_KELOMPOK_PRESETS[0];
    document.getElementById("imtImportGender").value = "L";
    document.getElementById("imtImportText").value = "";
    document.getElementById("imtImportPreview").innerHTML = "";
    document.getElementById("btnCommitImtImport").classList.add("hidden");
    document.getElementById("modalImtImport").classList.remove("hidden");
  }

  function previewImport() {
    const raw = document.getElementById("imtImportText").value;
    const date = document.getElementById("imtImportDate").value || getState().todayIso;
    const kelompok = document.getElementById("imtImportKelompok").value || IMT_KELOMPOK_PRESETS[0];
    const gender = document.getElementById("imtImportGender").value || "L";
    const rows = parseImtBulkPaste(raw, kelompok, gender);

    const enriched = rows.map(r => {
      const m = matchPatientFromDirectory(r.patientName);
      const g = m?.gender === "P" || m?.gender === "L" ? m.gender : r.gender;
      const age = m ? resolvePatientAgeYears(m, date) : null;
      const rmRole = m ? inferPondokRole(m) : normalizeLegacyKelompok(r.kelompok);
      const cls = classifyImt({ bb: r.bb, tb: r.tb, gender: g, ageYears: age });
      const flags = evaluateImtFlags({ ...r, gender: g, ageYears: age });
      return {
        ...r,
        kelompok: rmRole,
        patientId: m?.id || "",
        patientName: m ? `${m.name}${m.name.toLowerCase().includes(r.patientName.toLowerCase()) ? "" : ` (${r.patientName})`}` : r.patientName,
        gender: g,
        ageYears: age,
        waliHp: m?.biodata?.waliHp || "",
        imt: cls.imt,
        imtCategory: cls.category,
        standardUsed: cls.standardUsed,
        flags
      };
    });

    imtState.importDraftRows = enriched;
    const box = document.getElementById("imtImportPreview");
    const btn = document.getElementById("btnCommitImtImport");

    if (enriched.length === 0) {
      box.innerHTML = `<div class="wa-cc-block is-warn">Belum ada baris valid yang terbaca. Pastikan menyalin kolom minimal <strong>Nama, BB, TB</strong> atau format Excel <strong>Nama | TD | DJ | BB | TB | LP | SB</strong>.</div>`;
      btn.classList.add("hidden");
      return;
    }

    box.innerHTML = `
      <div class="wa-cc-block is-ok" style="margin-bottom:8px;">
        ✅ Terbaca <strong>${enriched.length} santri</strong> (${enriched.filter(x => x.patientId).length} otomatis cocok dengan Direktori RM &amp; usia NIK).
      </div>
      <div style="max-height:220px;overflow:auto;border:1px solid #E2E8F0;border-radius:8px;">
        <table class="fin-table" style="font-size:11.5px;">
          <thead><tr><th>#</th><th>Nama (RM)</th><th>Usia</th><th>BB/TB</th><th>IMT</th><th>Kategori</th></tr></thead>
          <tbody>
            ${enriched.map((x, i) => `
              <tr>
                <td>${i + 1}</td>
                <td><strong>${esc(x.patientName)}</strong> ${x.patientId ? `<span class="rm-id-tag">${esc(x.patientId)}</span>` : ""}</td>
                <td>${x.ageYears != null ? `${x.ageYears} th` : "-"}</td>
                <td>${x.bb}/${x.tb}</td>
                <td><strong>${fmtNumId(x.imt)}</strong></td>
                <td>${esc(x.imtCategory)}</td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    `;
    btn.textContent = `☁️ Simpan ${enriched.length} Data IMT ke Cloud`;
    btn.classList.remove("hidden");
  }

  async function commitImport() {
    if (!canWriteClinical() || imtState.importDraftRows.length === 0) return;
    const btn = document.getElementById("btnCommitImtImport");
    btn.disabled = true;
    try {
      const date = document.getElementById("imtImportDate").value || getState().todayIso;
      const monthId = date.slice(0, 7);
      const periodType = document.getElementById("imtImportPeriod").value === "pekanan" ? "pekanan" : "bulanan";
      const email = getState().profile?.email || "petugas@gsm";
      const nowIso = new Date().toISOString();
      const batch = writeBatch(db);

      imtState.importDraftRows.forEach((r, idx) => {
        const id = slugId(`imt${idx}`);
        batch.set(doc(db, "imtRecords", id), {
          id, date, monthId, periodType,
          kelompok: r.kelompok,
          patientId: r.patientId || "",
          patientName: r.patientName.slice(0, 120),
          gender: r.gender,
          ageYears: r.ageYears ?? null,
          bb: r.bb,
          tb: r.tb,
          lp: r.lp ?? null,
          sistolik: r.sistolik ?? null,
          diastolik: r.diastolik ?? null,
          nadi: r.nadi ?? null,
          suhu: r.suhu ?? null,
          imt: r.imt,
          imtCategory: r.imtCategory,
          standardUsed: r.standardUsed,
          flags: r.flags || [],
          note: "",
          waliHp: r.waliHp || "",
          createdBy: email,
          updatedAt: nowIso,
          updatedBy: email
        });
      });

      await batch.commit();
      const total = imtState.importDraftRows.length;
      imtState.selectedMonth = monthId;
      imtState.monthAutoPicked = true;
      imtState.importDraftRows = [];
      closeModal("modalImtImport");
      render();
      showToast(`✅ ${total} data pemeriksaan IMT berhasil disimpan ke Cloud!`);
    } catch (err) {
      console.error("Bulk IMT commit error:", err);
      showToast("❌ Gagal menyimpan impor IMT: " + err.message);
    } finally {
      btn.disabled = false;
    }
  }

  return {
    startListeners,
    cleanup,
    render,
    seedNovemberExcel,
    selectMonth: (m) => { imtState.selectedMonth = m; imtState.monthAutoPicked = true; render(); },
    setKelompokFilter: (k) => { imtState.filterKelompok = k; render(); },
    setCategoryFilter: (c) => { imtState.filterCategory = c; render(); },
    setSearch: (q) => { imtState.searchQuery = q; render(); },
    setReportFormat: (f) => { imtState.reportFormat = f; render(); },
    setViewMode: (v) => { imtState.viewMode = v; render(); },
    openModal,
    searchRmForImt,
    pickRmPatient,
    updateLivePreview,
    submitRecord,
    deleteRecord,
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
    previewImport,
    commitImport
  };
}
