// =====================================================================
// GSM Workspace — Hospital-Grade Clinical Engine (clinical-rs.js)
// NEWS2/EWS Scoring, Indonesian Medical Typo Fixer, Dual WA Output
// (Doctor SBAR + Pengasuh WA), and Treatment/Puskesmas Analytics
// =====================================================================

import { canonicalKey } from "./wa-import.js?v=67";

export const KELUHAN_QUICK_TAGS = [
  "Demam",
  "Batuk",
  "Pilek / Flu",
  "Pusing / Sakit Kepala",
  "Mual / Muntah",
  "Asam Lambung / Maag",
  "Nyeri Sendi / Badan",
  "Sakit Perut / Diare",
  "Radang Tenggorokan",
  "Gatal / Biduran",
  "Sakit Gigi",
  "Lemas",
  "Luka / Cedera",
  "Sesak Napas"
];

export const TINDAKAN_CATEGORIES = [
  { id: "obat_gsm", label: "💊 Obat GSM", text: "Obat GSM", rakerBucket: "obat_mihrob", group: "Layanan & Obat GSM", hint: "Paracetamol, Sanmol, Antasida, Oralit, Flucadex, obat mihrob" },
  { id: "herbal_gsm", label: "🌿 Herbal GSM", text: "Herbal GSM", rakerBucket: "terapi_gsm", group: "Layanan & Obat GSM", hint: "Madu, Jahe, MHS, Habbatussauda, Susu Kambing, herbal pondok" },
  { id: "terapi_gsm", label: "🤲 Terapi GSM", text: "Terapi GSM", rakerBucket: "terapi_gsm", group: "Layanan & Obat GSM", hint: "Bekam, Topung, Akupuntur, Pijat, Fohoway, Terapi Sinar GSM" },
  { id: "puskesmas", label: "🏥 Berobat ke puskesmas", text: "Berobat ke puskesmas", rakerBucket: "puskesmas", group: "Rujukan Faskes (Puskesmas / Klinik / RS)", hint: "Diantar berobat / periksa ke Puskesmas" },
  { id: "klinik", label: "🩺 Berobat ke klinik", text: "Berobat ke klinik", rakerBucket: "rs_klinik", group: "Rujukan Faskes (Puskesmas / Klinik / RS)", hint: "Berobat ke klinik / dokter praktik" },
  { id: "rs_untan", label: "🚑 Berobat ke RS Untan", text: "Berobat ke RS Untan", rakerBucket: "rs_klinik", group: "Rujukan Faskes (Puskesmas / Klinik / RS)", hint: "Rujuk / periksa / IGD RS Universitas Tanjungpura" },
  { id: "rs_soedarso", label: "🚑 Berobat ke RS Soedarso", text: "Berobat ke RS Soedarso", rakerBucket: "rs_klinik", group: "Rujukan Faskes (Puskesmas / Klinik / RS)", hint: "Rujuk / periksa / poli / IGD RSUD dr. Soedarso" },
  { id: "rs_kartika", label: "🚑 Berobat ke RS Kartika Husada", text: "Berobat ke RS Kartika Husada", rakerBucket: "rs_klinik", group: "Rujukan Faskes (Puskesmas / Klinik / RS)", hint: "Rujuk / periksa / IGD RS Kartika Husada" },
  { id: "mak_nur", label: "💆 Terapi di Mak Nur", text: "Terapi di Mak Nur", rakerBucket: "terapi_luar", group: "Terapi Luar & Tim Terapis GSM", hint: "Terapi pijat / tradisional di Mak Nur" },
  { id: "terapi_sazkia", label: "🤲 Terapi Sazkia", text: "Terapi Sazkia", rakerBucket: "terapi_gsm", group: "Terapi Luar & Tim Terapis GSM", hint: "Ditangani / terapi oleh Sazkia (Tim GSM)" },
  { id: "terapi_arifah", label: "🤲 Terapi Arifah", text: "Terapi Arifah", rakerBucket: "terapi_gsm", group: "Terapi Luar & Tim Terapis GSM", hint: "Ditangani / terapi oleh Arifah (Tim GSM)" },
  { id: "terapi_malika", label: "🤲 Terapi Malika", text: "Terapi Malika", rakerBucket: "terapi_gsm", group: "Terapi Luar & Tim Terapis GSM", hint: "Ditangani / terapi oleh Malika (Tim GSM)" },
  { id: "terapi_syam", label: "🤲 Terapi Master Syam", text: "Terapi Master Syam", rakerBucket: "terapi_gsm", group: "Terapi Luar & Tim Terapis GSM", hint: "Ditangani / terapi oleh Master Syam (Tim GSM)" },
  { id: "terapi_mita", label: "🤲 Terapi Master Mita", text: "Terapi Master Mita", rakerBucket: "terapi_gsm", group: "Terapi Luar & Tim Terapis GSM", hint: "Ditangani / terapi oleh Master Mita (Tim GSM)" },
  { id: "terapi_adam", label: "🤲 Terapi Adam", text: "Terapi Adam", rakerBucket: "terapi_gsm", group: "Terapi Luar & Tim Terapis GSM", hint: "Ditangani / terapi oleh Adam (Tim GSM)" }
];

const LEGACY_TINDAKAN_META = {
  obat_mihrob: { id: "obat_mihrob", label: "💊 Obat GSM", text: "Obat GSM", rakerBucket: "obat_mihrob" },
  rs_klinik: { id: "rs_klinik", label: "🚑 Berobat RS / Klinik", text: "Berobat RS / Klinik", rakerBucket: "rs_klinik" },
  terapi_luar: { id: "terapi_luar", label: "💆 Terapi Luar", text: "Terapi Luar", rakerBucket: "terapi_luar" },
  istirahat: { id: "istirahat", label: "🛏️ Istirahat / Kompres", text: "Istirahat / Kompres", rakerBucket: "istirahat" }
};

export function getTindakanCategoryMeta(id) {
  if (!id) return null;
  return TINDAKAN_CATEGORIES.find(x => x.id === id) || LEGACY_TINDAKAN_META[id] || null;
}

export const PERKEMBANGAN_QUICK_TAGS = [
  "Alhamdulillah membaik",
  "Alhamdulillah sudah tidak demam",
  "Keluhan mulai berkurang",
  "Stabil / masih observasi",
  "Baru sakit shift ini",
  "Keluhan meningkat — perlu evaluasi dokter"
];

export const CARE_MODES = {
  rawat_inap: {
    key: "rawat_inap",
    label: "Pantau Penuh (2×/hr)",
    shortLabel: "🛏️ Pantau 2×/hr",
    desc: "Wajib cek Pagi & Malam (Merah / Kuning / istirahat di mihrob)"
  },
  rawat_jalan: {
    key: "rawat_jalan",
    label: "Rawat Jalan (1×/hr)",
    shortLabel: "🚶 Rawat Jalan (1×/hr)",
    desc: "Kondisi membaik / tetap amal sholeh — cukup cek 1× sehari (standar RS)"
  },
  rumah: {
    key: "rumah",
    label: "Istirahat di Rumah / Cabang",
    shortLabel: "🏡 Rumah / Cabang",
    desc: "Izin pulang atau di pondok cabang lain — dipantau berkala / via WA"
  }
};

export const SKIP_SHIFT_REASONS = [
  "Rawat jalan — sedang amal sholeh / aktivitas",
  "Sedang pergi / di pondok cabang lain",
  "Istirahat di rumah (izin pulang)",
  "Sedang kontrol RS / Puskesmas / terapi luar",
  "Kondisi membaik — cukup cek 1× sehari (standar RS)",
  "Sedang istirahat / tidur (tunda ke shift berikutnya)"
];

/**
 * Indonesian Medical Typo Fixer & Auto-Normalizer.
 * Cleans field staff text automatically so Syam gets crisp, typo-free WhatsApp reports.
 */
export function cleanMedicalText(raw, { capitalize = true } = {}) {
  let s = String(raw || "")
    .replace(/[\u2060\u200b\u200e\u200f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!s || s === "-") return "";

  const replacements = [
    [/\balhamdulil+ah\b/gi, "Alhamdulillah"],
    [/\balhamdullil+ah\b/gi, "Alhamdulillah"],
    [/\bma+gh\b/gi, "maag"],
    [/\bcikungunya\b/gi, "chikungunya"],
    [/\bparasetamol\b/gi, "Paracetamol"],
    [/\bparacetamol\b/gi, "Paracetamol"],
    [/\bpct\b/gi, "Paracetamol"],
    [/\bsanmol\b/gi, "Sanmol"],
    [/\bbodrexin\b/gi, "Bodrexin"],
    [/\bantasida\b/gi, "Antasida"],
    [/\boralit\b/gi, "Oralit"],
    [/\bneuralgin\b/gi, "Neuralgin"],
    [/\bflucadek\b/gi, "Flucadex"],
    [/\bpuskemas\b/gi, "Puskesmas"],
    [/\bpukesmas\b/gi, "Puskesmas"],
    [/\bpuskesmas\b/gi, "Puskesmas"],
    [/\bfohowai\b/gi, "Fohoway"],
    [/\bfohoway\b/gi, "Fohoway"],
    [/\bdemem\b/gi, "demam"],
    [/\bpileg\b/gi, "pilek"],
    [/\bbatug\b/gi, "batuk"],
    [/\bmuntah2\b|\bmuntah²/gi, "muntah berulang"],
    [/\bgatal2\b|\bgatal²/gi, "gatal-gatal"],
    [/\bbatuk2\b|\bbatuk²/gi, "batuk berulang"],
    [/\bpusing2\b|\bpusing²/gi, "pusing"],
    [/\bngilu2\b|\bngilu²/gi, "ngilu"],
    [/\bdi\s+lipat\b/gi, "dilipat"],
    [/\bdi\s+beri\b/gi, "diberi"],
    [/\bdi\s+minum\b/gi, "diminum"],
    [/\bdi\s+leher\b/gi, "di leher"],
    [/\bdirumah\b/gi, "di rumah"],
    [/\bdilutut\b/gi, "di lutut"],
    [/\bdikaki\b/gi, "di kaki"],
    [/\bditangan\b/gi, "di tangan"],
    [/\bkepoli\b/gi, "ke poli"],
    [/\baktifitas\b/gi, "aktivitas"],
    [/\bnafas\b/gi, "napas"],
    [/\byg\b/gi, "yang"],
    [/\bdgn\b/gi, "dengan"],
    [/\butk\b/gi, "untuk"],
    [/\bkrn\b/gi, "karena"],
    [/\btgl\b/gi, "tanggal"],
    [/\bsdh\b|\budah\b|\budh\b/gi, "sudah"],
    [/\bblm\b/gi, "belum"],
    [/\bmasi\b/gi, "masih"],
    [/\btdk\b|\bgak\b|\bnga\b|\bngga\b|\bnda\b/gi, "tidak"],
    [/\bmak\s+nur\b/gi, "Mak Nur"],
    [/\bpak\s+marlan\b/gi, "Pak Marlan"],
    [/\brs\s+soedarso\b/gi, "RS Soedarso"],
    [/\brs\s+untan\b/gi, "RS Untan"],
    [/\brs\s+nabasa\b/gi, "RS Nabasa"],
    [/\bbag\.\s*/gi, "bagian "],
    [/\s*,\s*/g, ", "],
    [/\s*;\s*/g, "; "],
    [/,{2,}/g, ","],
    [/\s{2,}/g, " "]
  ];

  for (const [re, rep] of replacements) {
    s = s.replace(re, rep);
  }
  s = s.replace(/^[,;\s]+|[,;\s]+$/g, "").trim();
  if (capitalize && s.length > 0 && /^[a-z]/.test(s)) {
    s = s.charAt(0).toUpperCase() + s.slice(1);
  }
  return s;
}

/**
 * Hospital-standard Early Warning Score (NEWS2 adapted for Pondok GSM).
 * Returns score (0..18), triage recommendation ('hijau'|'kuning'|'merah'), and clinical alerts.
 */
export function computeEwsNews2({ suhu = null, sistolik = null, diastolik = null, nadi = null, rr = null, spo2 = null, kesadaran = "Sadar", nyeri = null } = {}) {
  let score = 0;
  let hasSingleRed = false;
  const reasons = [];

  if (suhu != null && !Number.isNaN(suhu)) {
    if (suhu <= 35.0) {
      // Note: room AC false low happens often with infrared thermometer, flag warning instead of blind red
      reasons.push(`Suhu rendah ${String(suhu).replace(".", ",")}°C (cek ulang termometer/AC)`);
    } else if (suhu >= 39.1) {
      score += 2;
      hasSingleRed = true;
      reasons.push(`Demam tinggi ${String(suhu).replace(".", ",")}°C`);
    } else if (suhu >= 38.1) {
      score += 1;
      reasons.push(`Demam ${String(suhu).replace(".", ",")}°C`);
    } else if (suhu <= 36.0) {
      score += 1;
    }
  }

  if (sistolik != null && !Number.isNaN(sistolik)) {
    if (sistolik <= 90) {
      score += 3;
      hasSingleRed = true;
      reasons.push(`Hipotensi TD ${sistolik}/${diastolik ?? "-"}`);
    } else if (sistolik <= 100) {
      score += 2;
      reasons.push(`TD rendah ${sistolik}/${diastolik ?? "-"}`);
    } else if (sistolik >= 180) {
      score += 3;
      hasSingleRed = true;
      reasons.push(`Hipertensi krisis TD ${sistolik}/${diastolik ?? "-"}`);
    } else if (sistolik >= 140 || (diastolik != null && diastolik >= 90)) {
      score += 2;
      reasons.push(`Hipertensi TD ${sistolik}/${diastolik ?? "-"}`);
    }
  }

  if (nadi != null && !Number.isNaN(nadi)) {
    if (nadi >= 131 || nadi <= 40) {
      score += 3;
      hasSingleRed = true;
      reasons.push(`Nadi kritis ${nadi}x/m`);
    } else if (nadi >= 111) {
      score += 2;
      reasons.push(`Takikardia N ${nadi}x/m`);
    } else if (nadi >= 91 || nadi <= 50) {
      score += 1;
    }
  }

  if (rr != null && !Number.isNaN(rr)) {
    if (rr >= 25 || rr <= 8) {
      score += 3;
      hasSingleRed = true;
      reasons.push(`Napas abnormal RR ${rr}x/m`);
    } else if (rr >= 21) {
      score += 2;
      reasons.push(`Napas cepat RR ${rr}x/m`);
    } else if (rr <= 11) {
      score += 1;
    }
  }

  if (spo2 != null && !Number.isNaN(spo2)) {
    if (spo2 <= 91) {
      score += 3;
      hasSingleRed = true;
      reasons.push(`Saturasi kritis SpO2 ${spo2}%`);
    } else if (spo2 <= 93) {
      score += 2;
      reasons.push(`SpO2 menurun ${spo2}%`);
    } else if (spo2 <= 95) {
      score += 1;
    }
  }

  if (kesadaran && kesadaran !== "Sadar") {
    if (kesadaran === "Bingung" || kesadaran === "Mengantuk") {
      score += 3;
      hasSingleRed = true;
      reasons.push(`Penurunan kesadaran (${kesadaran})`);
    } else if (kesadaran === "Lemah") {
      score += 1;
      reasons.push("Kondisi umum lemah");
    }
  }

  if (nyeri != null && !Number.isNaN(nyeri) && nyeri >= 7) {
    score += 2;
    reasons.push(`Nyeri berat (${nyeri}/10)`);
  }

  let level = "hijau";
  let label = "🟢 Rendah (Stabil)";
  if (score >= 5 || hasSingleRed) {
    level = "merah";
    label = "🔴 Tinggi (Evaluasi Dokter)";
  } else if (score >= 2) {
    level = "kuning";
    label = "🟡 Sedang (Observasi Ketat)";
  }

  return { score, level, label, hasSingleRed, reasons };
}

/**
 * Infer treatment category tags automatically from free-text penanganan (works on historical 2026 data too!)
 */
export function inferTindakanTags(penangananText = "", existingTags = []) {
  const set = new Set(Array.isArray(existingTags) ? existingTags.filter(Boolean) : []);
  const t = String(penangananText || "").toLowerCase();
  if (t && t !== "-") {
    if (/puskesmas|puskemas|pukesmas/i.test(t)) set.add("puskesmas");
    if (/rs\s*untan|\buntan\b/i.test(t)) set.add("rs_untan");
    if (/rs\s*soedarso|\bsoedarso\b/i.test(t)) set.add("rs_soedarso");
    if (/kartika\s*husada/i.test(t)) set.add("rs_kartika");
    if (/\bklinik\b/i.test(t)) set.add("klinik");
    if (
      !set.has("rs_untan") && !set.has("rs_soedarso") && !set.has("rs_kartika") && !set.has("klinik") &&
      /\brs\b|rumah\s+sakit|nabasa|dokter|spesialis|igd|ugd|poli\b|nebu/i.test(t)
    ) {
      set.add("rs_klinik");
    }
    // "Susu kambing Mak Nur" is an herbal product, NOT a Mak Nur therapy visit (unless terapi/pijat/ke/di Mak Nur is mentioned!)
    const hasMakNurTherapy = /terapi\s*(di\s*)?mak\s*nur|pijat\s*(di\s*)?mak\s*nur|(ke|di)\s*mak\s*nur/i.test(t) ||
      (/mak\s*nur/i.test(t) && !/susu\s*kambing\s*mak\s*nur/i.test(t));
    if (hasMakNurTherapy) set.add("mak_nur");
    else if (!set.has("mak_nur") && /pak\s*marlan|rumah\s+sehat|munzalan/i.test(t)) set.add("terapi_luar");

    if (/terapi\s*(di\s*|oleh\s*)?sazkia/i.test(t)) set.add("terapi_sazkia");
    if (/terapi\s*(di\s*|oleh\s*)?arifah/i.test(t)) set.add("terapi_arifah");
    if (/terapi\s*(di\s*|oleh\s*)?malika/i.test(t)) set.add("terapi_malika");
    if (/terapi\s*(master\s*|bg\s*|bang\s*|oleh\s*)?syam/i.test(t)) set.add("terapi_syam");
    if (/terapi\s*(master\s*|kak\s*|oleh\s*)?mita/i.test(t)) set.add("terapi_mita");
    if (/terapi\s*(di\s*|bg\s*|bang\s*|oleh\s*)?adam/i.test(t)) set.add("terapi_adam");

    if (/herbal\s*gsm|\bherbal\b|madu|jahe|habbatussauda|susu\s*kambing|\bmhs\b/i.test(t)) set.add("herbal_gsm");
    if (/terapi\s*gsm|bekam|topung|totok|akupuntur|pijat|fohoway|fohowai|terapi\s*sinar/i.test(t)) set.add("terapi_gsm");
    if (/obat\s*gsm|paracetamol|parasetamol|sanmol|bodrexin|antasida|oralit|promag|sehat\s*lambung|neuralgin|flucadex|flucadek|ambroxol|antangin|antibiotik|vitamin|\bpct\b|obat\s*mihrob|obat\s*pereda/i.test(t)) {
      set.add("obat_gsm");
    }
    if (/kompres|istirahat|air\s*kelapa|air\s*hangat|rendam/i.test(t)) set.add("istirahat");
  }

  // Upgrade/dedupe legacy aliases when a specific new category tag is present
  if (set.has("obat_gsm")) set.delete("obat_mihrob");
  if (set.has("rs_untan") || set.has("rs_soedarso") || set.has("rs_kartika") || set.has("klinik")) {
    set.delete("rs_klinik");
  }
  if (set.has("mak_nur")) set.delete("terapi_luar");
  return Array.from(set);
}

function fmtSuhu(v) {
  if (v == null || Number.isNaN(Number(v))) return "";
  return String(Number(v).toFixed(1)).replace(".", ",");
}

function fmtTtvShort(s) {
  if (!s) return "";
  const parts = [];
  if (s.suhu != null) parts.push(`S ${fmtSuhu(s.suhu)}°C`);
  if (s.sistolik != null) parts.push(`TD ${s.sistolik}/${s.diastolik ?? "-"}${s.nadi ? ` (${s.nadi})` : ""}`);
  else if (s.nadi != null) parts.push(`N ${s.nadi}x/m`);
  if (s.rr != null) parts.push(`RR ${s.rr}`);
  if (s.spo2 != null) parts.push(`SpO2 ${s.spo2}%`);
  return parts.join(" | ");
}

function fmtIndoDateFull(isoDate) {
  if (!isoDate || isoDate.length !== 10) return isoDate || "";
  const months = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
  const days = ["Ahad", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return `${days[dt.getUTCDay()]}, ${String(d).padStart(2, "0")} ${months[m - 1]} ${y}`;
}

const WA_SECTION_ORDER = [
  { key: "WAKIL PENGASUH", header: "*WAKIL PENGASUH*" },
  { key: "WAKIL WAKIL PENGASUH", header: "*WAKIL WAKIL PENGASUH*" },
  { key: "KETUA DIVISI", header: "*KETUA DIVISI*" },
  { key: "PENGURUS", header: "*PENGURUS ASHQAF / MARYAM*" },
  { key: "SANTRI/SANTRIWATI", header: "*SANTRI / SANTRIWATI*" },
  { key: "BABY TAHFIDZ", header: "*BABY TAHFIDZ*" },
  { key: "HUSNUL KHATIMAH", header: "*HUSNUL KHATIMAH*" }
];

function resolveSectionForPatient(p, pondokRole) {
  const hay = `${pondokRole || ""} ${p.group || ""} ${p.divisi || ""}`.toLowerCase();
  if (/wakil\s+wakil\s+pengasuh|\bwwp\b/.test(hay)) return "WAKIL WAKIL PENGASUH";
  if (/wakil\s+pengasuh/.test(hay)) return "WAKIL PENGASUH";
  if (/ketua\s+divisi/.test(hay)) return "KETUA DIVISI";
  if (/husnul|khusnul/.test(hay)) return "HUSNUL KHATIMAH";
  if (/baby|bbt|tahfidz\s+anak|auladul/.test(hay) && !/div\.?\s*baby/i.test(p.divisi || "")) return "BABY TAHFIDZ";
  if (p.roleType === "pengurus" || /pengurus|keluarga/.test(hay)) return "PENGURUS";
  return "SANTRI/SANTRIWATI";
}

/**
 * Extract today's Pagi & Malam shift snapshots for a patient from dailyReports + latestCheckin fallback.
 */
export function getPatientTodayShifts(p, todayReport, todayIso) {
  const entry = todayReport?.entries?.[p.id] || null;
  let pagi = entry?.pagi || null;
  let malam = entry?.malam || null;

  // Fallback to patient.latestCheckin if todayReport wasn't populated with shift snapshot yet
  const lc = p.latestCheckin || null;
  if (lc && lc.date === todayIso) {
    const snap = {
      keluhan: lc.keluhan || "",
      penanganan: lc.penanganan || "",
      perkembangan: lc.perkembangan || "",
      catatan: lc.catatan || "",
      hasilBerobat: lc.hasilBerobat || "",
      suhu: lc.suhu ?? null,
      sistolik: lc.sistolik ?? null,
      diastolik: lc.diastolik ?? null,
      nadi: lc.nadi ?? null,
      rr: lc.rr ?? null,
      spo2: lc.spo2 ?? null,
      kesadaran: lc.kesadaran || "Sadar",
      nyeri: lc.nyeri ?? null,
      ewsScore: lc.ewsScore ?? null,
      tindakanTags: lc.tindakanTags || [],
      time: lc.time || "",
      petugas: lc.petugas || ""
    };
    if (lc.shift === "Pagi" && !pagi) pagi = snap;
    if (lc.shift === "Malam" && !malam) malam = snap;
  }

  return { pagi, malam };
}

/**
 * Determine shift completion state for a patient considering:
 * 1) Physical check completed (checked)
 * 2) Explicitly marked Tidak Dicek / Rawat Jalan / Pergi (skipped)
 * 3) Hospital step-down rule: careMode === 'rawat_jalan' (1x/day) and the OTHER shift is already checked (auto_1x)
 * 4) careMode === 'rumah' (Istirahat di rumah / cabang — monitored periodically, not missing physical check)
 */
export function getShiftResolution(p, todayShifts, shiftName, viewIso = "") {
  const snap = shiftName === "Pagi" ? todayShifts?.pagi : todayShifts?.malam;
  const otherSnap = shiftName === "Pagi" ? todayShifts?.malam : todayShifts?.pagi;
  if (snap && !snap.skipped) {
    return { done: true, mode: "checked", snap, label: "Sudah dicek" };
  }
  if (snap && snap.skipped) {
    return { done: true, mode: "skipped", snap, label: snap.skipReason || "Tidak dicek (Rawat jalan)" };
  }
  // If patient was already declared Sembuh on or before viewIso, they do NOT need further shift checks!
  const dcDate = p?.dischargedDate || (p?.status === "sembuh" ? p?.lastSeen : "");
  if (p?.status === "sembuh" && (!viewIso || !dcDate || dcDate <= viewIso)) {
    return { done: true, mode: "discharged", snap: null, label: "Sudah dinyatakan sembuh" };
  }
  if (p?.careMode === "rawat_jalan" && otherSnap && !otherSnap.skipped) {
    return { done: true, mode: "auto_1x", snap: null, label: "Rawat jalan — cukup cek 1×/hari" };
  }
  if (p?.careMode === "rumah") {
    return { done: true, mode: "auto_rumah", snap: null, label: "Istirahat di rumah / cabang (pantau berkala)" };
  }
  return { done: false, mode: "pending", snap: null, label: "Belum dicek" };
}

/**
 * VERSION 2 (FOR WA GRUP PENGASUH) — Generated directly from App Check-ins!
 * Follows Syam's exact clean Pagi + Malam structure, auto-sorted by Pondok unit & typo-fixed.
 */
export function buildDailyAppWaPengasuh({
  dateIso,
  activePatients = [],
  dischargedPatients = [],
  todayReport = null,
  inferPondokRoleFn = null,
  getEffectiveHariKeFn = null,
  includeTtv = false,
  onlyCheckedToday = false,
  includeDischargedToday = true
}) {
  const buckets = Object.fromEntries(WA_SECTION_ORDER.map(s => [s.key, []]));
  let includedCount = 0;

  for (const p of activePatients) {
    if (p.status !== "aktif") continue;
    const { pagi, malam } = getPatientTodayShifts(p, todayReport, dateIso);
    if (onlyCheckedToday && !pagi && !malam) continue;

    includedCount += 1;
    const pondokRole = typeof inferPondokRoleFn === "function" ? inferPondokRoleFn(p) : (p.pondokRole || p.group || "Umum");
    const section = resolveSectionForPatient(p, pondokRole);
    const entryHari = todayReport?.entries?.[p.id]?.hariKe;
    const hariKe = (typeof getEffectiveHariKeFn === "function" ? getEffectiveHariKeFn(p, dateIso) : null) || entryHari || p.currentHariKe || 1;
    const prevLc = p.latestCheckin || {};

    const pagiChecked = pagi && !pagi.skipped ? pagi : null;
    const malamChecked = malam && !malam.skipped ? malam : null;
    const hasAnyCheckedToday = Boolean(pagiChecked || malamChecked);

    const fmtKel = (snap, otherChecked, isPagi) => {
      if (snap?.skipped) return `Tidak dicek (${cleanMedicalText(snap.skipReason || "Rawat jalan / tidak di tempat")})`;
      if (snap) return cleanMedicalText(snap.keluhan || "");
      if (p.careMode === "rawat_jalan" && otherChecked) return "Tidak dicek (Rawat jalan — cukup 1×/hari)";
      if (p.careMode === "rumah" && !hasAnyCheckedToday && isPagi) return cleanMedicalText(prevLc.keluhan || "");
      if (!pagi && !malam && isPagi) return cleanMedicalText(prevLc.keluhan || "");
      return "";
    };

    const kelPagi = fmtKel(pagi, malamChecked, true);
    const kelMalam = fmtKel(malam, pagiChecked, false);
    const penPagi = pagi?.skipped ? "-" : cleanMedicalText(pagiChecked?.penanganan || (!pagi && !malam ? prevLc.penanganan : ""));
    const penMalam = malam?.skipped ? "-" : cleanMedicalText(malamChecked?.penanganan || "");
    const perkPagi = pagi?.skipped ? "-" : cleanMedicalText(pagiChecked?.perkembangan || (!pagi && !malam ? prevLc.perkembangan : ""));
    const perkMalam = malam?.skipped ? "-" : cleanMedicalText(malamChecked?.perkembangan || "");

    const catParts = [];
    const hasil = cleanMedicalText(malamChecked?.hasilBerobat || pagiChecked?.hasilBerobat || prevLc.hasilBerobat || "");
    const catLatest = cleanMedicalText(malamChecked?.catatan || pagiChecked?.catatan || prevLc.catatan || "");
    const pantangan = cleanMedicalText(p.pantangan || "");
    if (hasil) catParts.push(`Hasil berobat: ${hasil}`);
    if (catLatest) catParts.push(catLatest);
    if (pantangan && !catLatest.toLowerCase().includes("pantangan")) catParts.push(`Pantangan: ${pantangan}`);

    const ttvPagi = pagiChecked ? fmtTtvShort(pagiChecked) : "";
    const ttvMalam = malamChecked ? fmtTtvShort(malamChecked) : "";
    const defaultModePin = p.careMode === "rawat_jalan"
      ? "Rawat Jalan (Cek 1×/hari)"
      : (p.careMode === "rumah" ? "Istirahat di Rumah / Cabang" : "");
    const locNote = malamChecked?.locationNote || pagiChecked?.locationNote || prevLc.locationNote || defaultModePin;
    const isOneLineRecovery = /masa\s+pemulihan|sudah\s+sehat/i.test(locNote) && !kelPagi && !kelMalam;

    buckets[section].push({
      name: p.name,
      divisi: p.divisi || pondokRole || "Umum",
      locationNote: locNote,
      isOneLineStatus: isOneLineRecovery,
      hariKe,
      kelPagi: kelPagi || "-",
      kelMalam: kelMalam || "-",
      penPagi: penPagi || "-",
      penMalam: penMalam || "-",
      perkPagi: perkPagi || "-",
      perkMalam: perkMalam || "-",
      catatan: catParts.join(" • ") || "-",
      ttvPagi,
      ttvMalam
    });
  }

  // Also include patients who recovered / entered recovery on this date (1-line status announcement!)
  if (includeDischargedToday && Array.isArray(dischargedPatients)) {
    for (const p of dischargedPatients) {
      if (p.status !== "sembuh") continue;
      includedCount += 1;
      const pondokRole = typeof inferPondokRoleFn === "function" ? inferPondokRoleFn(p) : (p.pondokRole || p.group || "Umum");
      const section = resolveSectionForPatient(p, pondokRole);
      const lc = p.latestCheckin || {};
      const pinNote = lc.locationNote || (
        /pemulihan/i.test(lc.perkembangan || "")
          ? "Alhamdulillah sudah masa pemulihan"
          : "Alhamdulillah sudah sehat kembali"
      );
      buckets[section].push({
        name: p.name,
        divisi: p.divisi || pondokRole || "Umum",
        locationNote: pinNote,
        isOneLineStatus: true,
        hariKe: p.currentHariKe || 1
      });
    }
  }

  const out = [];
  out.push("*UPDATE DATA SAKIT SANTRI & SANTRIWATI*");
  out.push("*Ashqaf & Maryam College*");
  out.push(`_${fmtIndoDateFull(dateIso)}_`);

  let num = 1;
  for (const sec of WA_SECTION_ORDER) {
    const list = buckets[sec.key];
    if (!list || !list.length) continue;
    list.sort((a, b) => a.divisi.localeCompare(b.divisi) || a.name.localeCompare(b.name));

    out.push("");
    out.push(sec.header);
    for (const it of list) {
      if (sec.key !== "HUSNUL KHATIMAH") {
        out.push(`▶️ ${it.divisi}`);
      }
      const pin = it.locationNote ? ` 📌 ${it.locationNote}` : "";
      out.push(`*${num++}. ${it.name}*${pin}`);
      if (it.isOneLineStatus) {
        out.push("");
        continue;
      }
      out.push(`• *Keluhan pagi:* ${it.kelPagi}`);
      out.push(`• *Keluhan malam:* ${it.kelMalam}`);
      out.push(`• *Penanganan pagi:* ${it.penPagi}`);
      out.push(`• *Penanganan malam:* ${it.penMalam}`);
      if (includeTtv && (it.ttvPagi || it.ttvMalam)) {
        const ttvCombined = [it.ttvPagi ? `Pagi: ${it.ttvPagi}` : "", it.ttvMalam ? `Malam: ${it.ttvMalam}` : ""].filter(Boolean).join(" | ");
        out.push(`• *TTV:* ${ttvCombined}`);
      }
      out.push(`• *Lama sakit:* ${it.hariKe} hari`);
      out.push(`• *Perkembangan pagi:* ${it.perkPagi}`);
      out.push(`• *Perkembangan malam:* ${it.perkMalam}`);
      out.push(`• *Catatan:* ${it.catatan}`);
      out.push("");
    }
  }

  out.push("*CATATAN PENTING DARI TIM GSM* 🙏🏻");
  out.push("1. _*NAMA TERTERA*_ diharapkan istirahat dan mengikuti arahan dari Tim GSM.");
  out.push("2. Boleh beraktivitas kembali jika sudah dicek ulang dan dinyatakan sembuh.");
  out.push("3. *Jadwal Pengecekan:* Pagi 07.00–10.00 WIB & Malam 19.00–22.00 WIB.");
  out.push("");
  out.push("Tetap jaga kesehatan semuanya, perbanyak minum air putih, bersyukur, dan istirahat cukup 🤗.");

  return {
    text: out.join("\n").replace(/\n{3,}/g, "\n\n"),
    count: includedCount
  };
}

/**
 * VERSION 1 (FOR DOKTER GSM) — Clinical SBAR + NEWS2/EWS Report directly from App Check-ins!
 */
export function buildDailyAppDoctorSbar({
  dateIso,
  activePatients = [],
  todayReport = null,
  allDailyReports = [],
  inferPondokRoleFn = null,
  getEffectiveHariKeFn = null
}) {
  // Count 2026 illness episodes per canonicalKey for medical context
  const datesByKey = new Map();
  const idToKey = new Map();
  activePatients.forEach(p => {
    const k = canonicalKey(p.name, p.group, p.divisi) || p.key;
    if (k) idToKey.set(p.id, k);
  });
  (allDailyReports || []).forEach(d => {
    if (!d?.date || !d.entries) return;
    for (const [pid, e] of Object.entries(d.entries)) {
      const k = idToKey.get(pid) || canonicalKey(e.name || "", "", e.divisi || "");
      if (!k) continue;
      if (!datesByKey.has(k)) datesByKey.set(k, new Set());
      datesByKey.get(k).add(d.date);
    }
  });
  const epCountByKey = new Map();
  for (const [k, dSet] of datesByKey.entries()) {
    const sorted = Array.from(dSet).sort();
    let eps = 0, prev = null;
    for (const dt of sorted) {
      if (!prev) eps += 1;
      else {
        const diff = Math.round((new Date(dt) - new Date(prev)) / 86400000);
        if (diff >= 3) eps += 1;
      }
      prev = dt;
    }
    epCountByKey.set(k, eps);
  }

  const rows = [];
  for (const p of activePatients) {
    if (p.status !== "aktif") continue;
    const { pagi, malam } = getPatientTodayShifts(p, todayReport, dateIso);
    const pagiChecked = pagi && !pagi.skipped ? pagi : null;
    const malamChecked = malam && !malam.skipped ? malam : null;
    const latest = malamChecked || pagiChecked || p.latestCheckin || {};
    const ews = computeEwsNews2(latest);
    const pondokRole = typeof inferPondokRoleFn === "function" ? inferPondokRoleFn(p) : (p.pondokRole || p.group || "Umum");
    const hariKe = (typeof getEffectiveHariKeFn === "function" ? getEffectiveHariKeFn(p, dateIso) : null) || todayReport?.entries?.[p.id]?.hariKe || p.currentHariKe || 1;

    const kelLatest = cleanMedicalText(latest.keluhan || "");
    const alerts = [...ews.reasons];
    if (/muntah\s+berulang|muntah.*\d+\s*x/i.test(kelLatest)) alerts.push("Muntah berulang (waspada dehidrasi)");
    if (/sesak|mimisan/i.test(kelLatest)) alerts.push("Keluhan gawat (sesak/mimisan)");

    const prio = (p.triage === "merah" || ews.level === "merah" || alerts.some(a => /kritis|Hipotensi|Hipertensi|Demam tinggi|Muntah|gawat|kesadaran/i.test(a)))
      ? "merah"
      : (p.triage === "kuning" || ews.level === "kuning" || !cleanMedicalText(latest.penanganan || ""))
        ? "kuning"
        : "hijau";

    const k = canonicalKey(p.name, p.group, p.divisi) || p.key;
    const ep2026 = epCountByKey.get(k) || 1;
    const bgParts = [];
    if (p.alergi && !/^tidak ada|-$/i.test(p.alergi.trim())) bgParts.push(`🚨 Alergi: ${p.alergi}`);
    if (p.riwayatKronis) bgParts.push(`Riwayat: ${p.riwayatKronis}`);
    if (p.pantangan) bgParts.push(`Pantangan: ${p.pantangan}`);
    if (latest.hasilBerobat) bgParts.push(`Hasil Dokter/Lab: ${cleanMedicalText(latest.hasilBerobat)}`);
    if (ep2026 >= 2) bgParts.push(`Frekuensi 2026: ${ep2026}× sakit`);
    if (p.careMode === "rawat_jalan") bgParts.push("Kategori: Rawat Jalan (1×/hari)");
    else if (p.careMode === "rumah") bgParts.push("Kategori: Istirahat di Rumah / Cabang");

    const ttvParts = [];
    if (pagi?.skipped) ttvParts.push(`Pagi: Tidak dicek (${pagi.skipReason || "Rawat jalan"})`);
    else if (pagi) ttvParts.push(`Pagi: ${fmtTtvShort(pagi) || "belum ukur"}`);
    if (malam?.skipped) ttvParts.push(`Malam: Tidak dicek (${malam.skipReason || "Rawat jalan"})`);
    else if (malam) ttvParts.push(`Malam: ${fmtTtvShort(malam) || "belum ukur"}`);
    if (!ttvParts.length) ttvParts.push(fmtTtvShort(latest) || "Belum dicek hari ini");

    const penParts = [];
    if (pagi?.penanganan) penParts.push(`Pagi: ${cleanMedicalText(pagi.penanganan)}`);
    if (malam?.penanganan) penParts.push(`Malam: ${cleanMedicalText(malam.penanganan)}`);
    if (!penParts.length && latest.penanganan) penParts.push(cleanMedicalText(latest.penanganan));

    const kelParts = [];
    if (pagi?.keluhan) kelParts.push(`Pagi: ${cleanMedicalText(pagi.keluhan)}`);
    if (malam?.keluhan) kelParts.push(`Malam: ${cleanMedicalText(malam.keluhan)}`);
    if (!kelParts.length) kelParts.push(kelLatest || "-");

    rows.push({
      prio,
      ewsScore: ews.score,
      name: p.name,
      rmId: p.id,
      pondokRole,
      divisi: p.divisi || "-",
      hariKe,
      kelLine: kelParts.join(" | "),
      ttvLine: ttvParts.join(" → "),
      kesadaran: latest.kesadaran || "Sadar",
      nyeri: latest.nyeri,
      bgLine: bgParts.join(" • "),
      penLine: penParts.join(" | ") || "_Belum ada penanganan_",
      perkLine: cleanMedicalText(malam?.perkembangan || pagi?.perkembangan || latest.perkembangan || ""),
      doctorOrder: latest.doctorOrder || p.latestCheckin?.doctorOrder || "",
      alerts
    });
  }

  const merah = rows.filter(r => r.prio === "merah").sort((a, b) => b.ewsScore - a.ewsScore);
  const kuning = rows.filter(r => r.prio === "kuning").sort((a, b) => b.ewsScore - a.ewsScore);
  const hijau = rows.filter(r => r.prio === "hijau");

  const lines = [];
  lines.push("🩺 *LAPORAN MEDIS HARIAN — CROSSCHECK DOKTER (SBAR + EWS)*");
  lines.push(`*Griya Sehat Maryam — Ashqaf & Maryam College*`);
  lines.push(`📅 _${fmtIndoDateFull(dateIso)}_`);
  lines.push(`Total Pasien Aktif: *${rows.length} orang* (🔴 ${merah.length} Prioritas | 🟡 ${kuning.length} Observasi | 🟢 ${hijau.length} Stabil)`);

  let no = 1;
  const pushGroup = (title, arr) => {
    if (!arr.length) return;
    lines.push("");
    lines.push("━━━━━━━━━━━━━━━━━━━━");
    lines.push(title);
    lines.push("━━━━━━━━━━━━━━━━━━━━");
    arr.forEach(it => {
      lines.push(`\n*${no++}. ${it.name}* (RM: \`${it.rmId}\` • ${it.pondokRole} / ${it.divisi} • *Hari ke-${it.hariKe}* • EWS: *${it.ewsScore}*)`);
      lines.push(`• *S (Keluhan):* ${it.kelLine}${it.perkLine ? ` | _Perkembangan:_ ${it.perkLine}` : ""}`);
      lines.push(`• *O (TTV & Klinis):* ${it.ttvLine}${it.kesadaran !== "Sadar" ? ` | Kesadaran: ${it.kesadaran}` : ""}${it.nyeri != null ? ` | Nyeri: ${it.nyeri}/10` : ""}`);
      if (it.bgLine) lines.push(`• *B (Riwayat RM):* ${it.bgLine}`);
      lines.push(`• *P (Penanganan):* ${it.penLine}`);
      if (it.doctorOrder) lines.push(`• *Order Dokter Sblmnya:* ${it.doctorOrder}`);
      if (it.alerts.length) {
        lines.push(`• ⚠️ *A/R (Mohon Evaluasi):* ${it.alerts.join("; ")}`);
      } else if (it.penLine.includes("Belum ada")) {
        lines.push(`• 💊 *R:* Mohon instruksi obat / penanganan.`);
      }
    });
  };

  pushGroup(`🔴 *PRIORITAS EVALUASI DOKTER (${merah.length})*`, merah);
  pushGroup(`🟡 *OBSERVASI AKTIF (${kuning.length})*`, kuning);
  pushGroup(`🟢 *STABIL / PEMULIHAN (${hijau.length})*`, hijau);

  lines.push("");
  lines.push("Mohon verifikasi & arahan terapi Dokter sebelum laporan resmi di-upload ke Grup Pengasuh. Syukron jazakumullahu khairan 🙏🏻");

  return {
    text: lines.join("\n"),
    count: rows.length,
    merah: merah.length,
    kuning: kuning.length,
    hijau: hijau.length
  };
}

/**
 * VERSION 3 (FOR TIM GSM COORDINATION GROUP) — Pre-filled "Data Pengecekan Pasien" Checklist!
 * Lists every active patient (sorted Merah -> Kuning -> Hijau) with previous shift history
 * (keluhan, penanganan, TTV, catatan/pantangan) so field staff never miss a patient or re-open old WA chats.
 * Output is 100% round-trip parseable by parseQuickCheckText in wa-import.js!
 */
export function buildTeamCheckSheetWa({
  dateIso,
  shift = "Pagi",
  activePatients = [],
  todayReport = null,
  getPrevSnapFn = null,
  getEffectiveHariKeFn = null,
  onlyUnchecked = false,
  includeRawatJalan = true,
  style = "lengkap" // 'lengkap' (with Riwayat sblmnya + blank Shift fields) | 'ringkas' (pre-filled compact format)
}) {
  const rank = { merah: 0, kuning: 1, hijau: 2 };
  const shiftLabel = shift === "Malam" ? "Malam" : "Pagi";
  const shortMonths = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agt", "Sep", "Okt", "Nov", "Des"];
  const fmtShortDate = (iso) => {
    if (!iso || iso.length < 10) return "";
    const [, m, d] = iso.slice(0, 10).split("-").map(Number);
    return `${d} ${shortMonths[(m || 1) - 1] || m}`;
  };

  const candidates = [];
  for (const p of activePatients) {
    if (p.status !== "aktif") continue;
    if (!includeRawatJalan && (p.careMode === "rawat_jalan" || p.careMode === "rumah")) continue;

    const todayShifts = getPatientTodayShifts(p, todayReport, dateIso);
    const res = getShiftResolution(p, todayShifts, shiftLabel, dateIso);
    if (onlyUnchecked && res.done) continue;

    const prev = typeof getPrevSnapFn === "function" ? getPrevSnapFn(p, dateIso, shiftLabel) : (p.latestCheckin || null);
    const hariKe = typeof getEffectiveHariKeFn === "function" ? getEffectiveHariKeFn(p, dateIso) : (p.currentHariKe || 1);
    candidates.push({ p, prev, hariKe, res });
  }

  candidates.sort((a, b) =>
    (rank[a.p.triage] ?? 9) - (rank[b.p.triage] ?? 9) ||
    (b.hariKe || 1) - (a.hariKe || 1) ||
    (a.p.name || "").localeCompare(b.p.name || "")
  );

  const merahCnt = candidates.filter(x => x.p.triage === "merah").length;
  const kuningCnt = candidates.filter(x => x.p.triage === "kuning").length;
  const hijauCnt = candidates.filter(x => x.p.triage === "hijau").length;

  const out = [];
  out.push("Data Pengecekan Pasien");
  out.push(`${fmtIndoDateFull(dateIso)} — Shift ${shiftLabel}`);
  if (candidates.length > 0) {
    out.push(`_(Target cek: ${candidates.length} pasien • 🔴 ${merahCnt} Merah, 🟡 ${kuningCnt} Kuning, 🟢 ${hijauCnt} Hijau)_`);
  }
  out.push("");

  if (candidates.length === 0) {
    out.push("Alhamdulillah, semua pasien aktif sudah dicek untuk shift ini ✅");
    return { text: out.join("\n"), count: 0 };
  }

  candidates.forEach(({ p, prev, hariKe }, idx) => {
    const num = idx + 1;
    const prevKel = cleanMedicalText(prev?.keluhan || p.latestCheckin?.keluhan || "");
    const prevPen = cleanMedicalText(prev?.penanganan || p.latestCheckin?.penanganan || "");
    const prevPerk = cleanMedicalText(prev?.perkembangan || p.latestCheckin?.perkembangan || "");
    const prevTtv = prev ? fmtTtvShort(prev) : fmtTtvShort(p.latestCheckin);
    const prevWhen = prev?.date
      ? `${prev.date === dateIso ? "Pagi tadi" : fmtShortDate(prev.date)}${prev.shift && prev.date !== dateIso ? ` ${prev.shift}` : ""}`
      : "Shift sblmnya";

    const noteParts = [];
    if (p.careMode === "rawat_jalan") noteParts.push("Rawat Jalan (1×/hr)");
    else if (p.careMode === "rumah") noteParts.push("Istirahat di Rumah / Cabang");
    if (p.pantangan && !/^tidak ada|-$/i.test(p.pantangan.trim())) noteParts.push(`Pantangan: ${p.pantangan.trim()}`);
    if (prev?.catatan && prev.catatan !== "-") noteParts.push(cleanMedicalText(prev.catatan));
    else if (p.latestCheckin?.catatan && p.latestCheckin.catatan !== "-") noteParts.push(cleanMedicalText(p.latestCheckin.catatan));
    const mergedCatatan = Array.from(new Set(noteParts.filter(Boolean))).join("; ");

    const triageIco = p.triage === "merah" ? "🔴 " : (p.triage === "kuning" ? "🟡 " : "🟢 ");
    const cleanDivLabel = String(p.divisi || p.pondokRole || p.group || "Umum").replace(/[()]/g, "").replace(/\s+/g, " ").trim();
    const unitInfo = `${cleanDivLabel} • Hr-${hariKe}`;

    if (style === "ringkas") {
      // Compact style matching Syam's exact WA screenshot (pre-filled previous keluhan/penanganan/catatan so team edits + fills Tensi/Suhu)
      out.push(`${num}. Nama: ${p.name}`);
      out.push(`• keluhan ${shiftLabel.toLowerCase()}: ${prevKel || ""}`);
      out.push(`• penanganan ${shiftLabel.toLowerCase()}: ${prevPen || ""}`);
      out.push(`• tensi ${shiftLabel.toLowerCase()}: `);
      out.push(`• suhu ${shiftLabel.toLowerCase()}: `);
      out.push(`• perkembangan ${shiftLabel.toLowerCase()}: `);
      out.push(`• catatan: ${mergedCatatan}`);
      out.push("");
    } else {
      // Lengkap style: explicit previous-shift summary line + clean shift input fields
      out.push(`${num}. Nama: ${p.name} (${triageIco}${unitInfo})`);
      const histParts = [];
      if (prevKel) histParts.push(`S: ${prevKel}`);
      if (prevPen) histParts.push(`P: ${prevPen}`);
      if (prevTtv) histParts.push(prevTtv);
      if (prevPerk) histParts.push(`Perk: ${prevPerk}`);
      if (histParts.length) {
        out.push(`• Riwayat (${prevWhen}): ${histParts.join(" | ")}`);
      }
      out.push(`• Keluhan ${shiftLabel}: `);
      out.push(`• Penanganan ${shiftLabel}: `);
      out.push(`• Tensi ${shiftLabel}: `);
      out.push(`• Suhu ${shiftLabel}: `);
      out.push(`• Perkembangan ${shiftLabel}: `);
      out.push(`• Catatan: ${mergedCatatan}`);
      out.push("");
    }
  });

  return {
    text: out.join("\n").trim(),
    count: candidates.length
  };
}

/**
 * Compute Treatment & Puskesmas/Hospital Referral Analytics for Raker or Individual Patient CPPT.
 * Counts structured tindakanTags + auto-detects keywords from historical 2026 penanganan text.
 */
export function computeTreatmentAndReferralStats(records = [], { monthPrefix = "" } = {}) {
  const counts = {
    totalRecordsWithTx: 0,
    obat_mihrob: 0,
    terapi_gsm: 0,
    puskesmas: 0,
    rs_klinik: 0,
    terapi_luar: 0,
    istirahat: 0
  };
  const byCategory = {};
  TINDAKAN_CATEGORIES.forEach(c => { byCategory[c.id] = 0; });
  const puskesmasEvents = [];
  const rsKlinikEvents = [];
  const makNurEvents = [];
  const pakMarlanEvents = [];
  const seenPuskesmasKey = new Set();
  const seenRsKey = new Set();
  const seenMakNurKey = new Set();
  const seenPakMarlanKey = new Set();

  const isYearAll = /^\d{4}-ALL$/.test(String(monthPrefix || ""));
  const effPrefix = isYearAll ? `${String(monthPrefix).slice(0, 4)}-` : monthPrefix;

  for (const r of records) {
    const dt = r.date || "";
    if (effPrefix && !dt.startsWith(effPrefix)) continue;

    // Collect treatment text from either checkin object or dailyReport entry (including pagi/malam snapshots)
    const txChunks = [];
    const tagSet = new Set();

    const addTagsFromRecord = (penText, explicitTags) => {
      if (Array.isArray(explicitTags)) {
        explicitTags.filter(Boolean).forEach(t => tagSet.add(t));
        // Only infer from free text if record had NO explicit tags AND isn't empty/dash (supports legacy WA records)
        if (explicitTags.length === 0 && penText && penText !== "-") {
          // If explicitTags was saved as [] (user intentionally selected 0 categories), do NOT force-infer tags!
          return;
        }
      } else if (penText && penText !== "-") {
        inferTindakanTags(penText, []).forEach(t => tagSet.add(t));
      }
    };

    if (r.pagi || r.malam) {
      [r.pagi, r.malam].forEach(sh => {
        if (!sh) return;
        if (sh.penanganan && sh.penanganan !== "-") txChunks.push(sh.penanganan);
        addTagsFromRecord(sh.penanganan || "", sh.tindakanTags);
      });
    }
    if (r.penanganan && r.penanganan !== "-") {
      txChunks.push(r.penanganan);
      addTagsFromRecord(r.penanganan, r.tindakanTags);
    }
    if (!r.pagi && !r.malam && !Array.isArray(r.tindakanTags) && r.hasilBerobat) {
      inferTindakanTags(r.hasilBerobat, []).forEach(t => tagSet.add(t));
    }

    const joined = txChunks.filter(x => x && x !== "-").join("; ");
    if (joined || tagSet.size > 0) counts.totalRecordsWithTx += 1;

    const bucketSet = new Set();
    for (const tag of tagSet) {
      if (byCategory[tag] != null) byCategory[tag] += 1;
      const meta = getTindakanCategoryMeta(tag);
      const bucket = meta?.rakerBucket || tag;
      bucketSet.add(bucket);
    }
    for (const bucket of bucketSet) {
      if (counts[bucket] != null) counts[bucket] += 1;
    }

    const pname = r.name || r.patientName || "Pasien";
    if (bucketSet.has("puskesmas")) {
      // Deduplicate consecutive days of the same episode mention within 3 days? Count distinct visit date per patient!
      const pk = `${dt}|${(r.patientId || pname).toLowerCase()}`;
      if (!seenPuskesmasKey.has(pk)) {
        seenPuskesmasKey.add(pk);
        puskesmasEvents.push({ date: dt, name: pname, patientId: r.patientId || "", detail: joined.slice(0, 120) });
      }
    }
    if (bucketSet.has("rs_klinik")) {
      const rk = `${dt}|${(r.patientId || pname).toLowerCase()}`;
      if (!seenRsKey.has(rk)) {
        seenRsKey.add(rk);
        rsKlinikEvents.push({ date: dt, name: pname, patientId: r.patientId || "", detail: joined.slice(0, 120) });
      }
    }
    const fullTxHay = `${joined} ${r.hasilBerobat || ""} ${r.catatan || ""}`;
    const hasMakNurMention = tagSet.has("mak_nur") ||
      /terapi\s*(di\s*)?mak\s*nur|pijat\s*(di\s*)?mak\s*nur|(ke|di)\s*mak\s*nur/i.test(fullTxHay) ||
      (/mak\s*nur/i.test(fullTxHay) && !/susu\s*kambing\s*mak\s*nur/i.test(fullTxHay));
    if (hasMakNurMention) {
      const mk = `${dt}|${(r.patientId || pname).toLowerCase()}`;
      if (!seenMakNurKey.has(mk)) {
        seenMakNurKey.add(mk);
        makNurEvents.push({ date: dt, name: pname, patientId: r.patientId || "", detail: joined.slice(0, 120) });
      }
    }
    if (/pak\s*marlan/i.test(fullTxHay)) {
      const pk = `${dt}|${(r.patientId || pname).toLowerCase()}`;
      if (!seenPakMarlanKey.has(pk)) {
        seenPakMarlanKey.add(pk);
        pakMarlanEvents.push({ date: dt, name: pname, patientId: r.patientId || "", detail: joined.slice(0, 120) });
      }
    }
  }

  // Group Puskesmas & RS events into distinct visits (gap >= 3 days for same patient = separate visit, avoiding double-counting same visit repeated across daily WA reports!)
  const collapseVisits = (events, gapDays = 3) => {
    const byPerson = new Map();
    events.sort((a, b) => a.date.localeCompare(b.date)).forEach(ev => {
      const k = (ev.patientId || ev.name).toLowerCase();
      if (!byPerson.has(k)) byPerson.set(k, []);
      const arr = byPerson.get(k);
      const last = arr[arr.length - 1];
      if (!last || Math.round((new Date(ev.date) - new Date(last.date)) / 86400000) >= gapDays) {
        arr.push(ev);
      }
    });
    return Array.from(byPerson.values()).flat().sort((a, b) => b.date.localeCompare(a.date));
  };

  const uniquePuskesmasVisits = collapseVisits(puskesmasEvents, 3);
  const uniqueRsVisits = collapseVisits(rsKlinikEvents, 3);
  const uniqueMakNurVisits = collapseVisits(makNurEvents, 2);
  const uniquePakMarlanVisits = collapseVisits(pakMarlanEvents, 3);

  return {
    ...counts,
    byCategory,
    puskesmasVisitsCount: uniquePuskesmasVisits.length,
    rsKlinikVisitsCount: uniqueRsVisits.length,
    makNurVisitsCount: uniqueMakNurVisits.length,
    pakMarlanVisitsCount: uniquePakMarlanVisits.length,
    puskesmasVisits: uniquePuskesmasVisits,
    rsKlinikVisits: uniqueRsVisits,
    makNurVisits: uniqueMakNurVisits,
    pakMarlanVisits: uniquePakMarlanVisits
  };
}
