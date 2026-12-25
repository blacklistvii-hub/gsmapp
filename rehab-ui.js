// ===============================================================
// GSM Workspace — Modul Program Fisioterapi & Monitoring Kronis
// Standar Poli Rehabilitasi Medik + Prolanis (Fisioterapi, GCU Pekanan, Uji Lab Bulanan)
// Fitur: Counter Sesi Real-Time, Reminder Jatuh Tempo, Alarm HP (.ics), Laporan WA, PDF & CSV
// ===============================================================

import { safeCsvCell } from "./finance.js?v=67";

export const REHAB_ROLE_OPTIONS = [
  "Wakil Pengasuh",
  "Wakil Wakil Pengasuh",
  "Pengasuh",
  "Khusnul Khotimah",
  "Orang Tua / Lansia",
  "Ketua Divisi",
  "Pengurus",
  "Santri",
  "Keluarga / Umum"
];

export const REHAB_MODALITIES = [
  "Stretching / Latihan ROM",
  "Massage / Release Otot",
  "Akupresur",
  "Terapi Sinar / Infrared",
  "Topung (Totok Punggung)",
  "Bekam",
  "Kompres Hangat",
  "Latihan Mandiri (PR)",
  "Mobilisasi Sendi",
  "TENS / Elektroterapi"
];

export const REHAB_ROM_PRESETS = [
  "Nyeri berkurang, sendi lebih lemas",
  "Angkat lengan/sendi lebih tinggi dari sebelumnya",
  "Sudah lebih nyaman saat takbir sholat / aktivitas harian",
  "Kekakuan masih terasa, perlu latihan bertahap",
  "Progres sangat baik, gerak hampir penuh"
];

export const REHAB_DAYS_ID = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Ahad"];

// ==================== PURE DATE, CLINICAL & REMINDER ENGINE ====================

function getLocalTodayIsoRehab() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function nowTimeRehab() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function parseDecRehab(raw) {
  const s = String(raw ?? "").trim().replace(",", ".");
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : NaN;
}

function parseIntRehab(raw) {
  const s = String(raw ?? "").trim();
  if (!s) return null;
  if (!/^-?\d+$/.test(s)) return NaN;
  const n = parseInt(s, 10);
  return Number.isInteger(n) ? n : NaN;
}

function addDaysIsoUtc(iso, delta) {
  const [y, m, d] = String(iso || "").slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return iso;
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}

export function daysBetweenIsoRehab(isoA, isoB) {
  if (!isoA || !isoB || isoA.length < 10 || isoB.length < 10) return null;
  const [ya, ma, da] = isoA.slice(0, 10).split("-").map(Number);
  const [yb, mb, db] = isoB.slice(0, 10).split("-").map(Number);
  return Math.round((Date.UTC(yb, mb - 1, db) - Date.UTC(ya, ma - 1, da)) / 86400000);
}

/**
 * Returns Monday..Sunday ISO range for the week containing isoDate.
 */
export function getWeekRangeMonSun(isoDate) {
  const [y, m, d] = String(isoDate || getLocalTodayIsoRehab()).slice(0, 10).split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dow = dt.getUTCDay(); // 0=Sun..6=Sat
  const offsetToMon = dow === 0 ? -6 : (1 - dow);
  const weekStartIso = addDaysIsoUtc(isoDate, offsetToMon);
  const weekEndIso = addDaysIsoUtc(weekStartIso, 6);
  const dayIndexMon0 = dow === 0 ? 6 : dow - 1; // 0=Mon..6=Sun
  return { weekStartIso, weekEndIso, dayIndexMon0 };
}

export function fmtDateIdRehab(iso) {
  if (!iso || iso.length < 10) return "-";
  const months = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return `${d} ${months[(m || 1) - 1] || m} ${y}`;
}

export function fmtMonthLabelRehab(monthId) {
  if (!monthId || monthId === "ALL") return "Semua Periode";
  const months = [
    "Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember"
  ];
  const [y, m] = String(monthId).split("-").map(Number);
  return `${months[(m || 1) - 1] || m} ${y || ""}`.trim();
}

export function classifyGlucoseReading(val, condition = "GDS") {
  const v = Number(val);
  if (!Number.isFinite(v)) return { label: "-", tone: "neutral" };
  if (v < 70) return { label: "Hipoglikemia (<70) ⚠️", tone: "danger" };
  if (condition === "GDP") {
    if (v <= 100) return { label: "Normal (GDP)", tone: "ok" };
    if (v <= 125) return { label: "Waspada / Prediabetes", tone: "warn" };
    return { label: "Tinggi (GDP ≥126) ⚠️", tone: "danger" };
  }
  // GDS / G2PP
  if (v < 140) return { label: "Normal", tone: "ok" };
  if (v < 200) return { label: "Waspada (140–199)", tone: "warn" };
  return { label: "Tinggi (≥200) ⚠️", tone: "danger" };
}

/**
 * Pure statistics & smart reminder engine for a single patient program.
 */
export function computeProgramStatsAndReminders(program, allLogs = [], todayIso = getLocalTodayIsoRehab(), selectedMonthId = null) {
  const curMonth = todayIso.slice(0, 7);
  const viewMonth = (selectedMonthId && selectedMonthId !== "ALL") ? selectedMonthId : curMonth;
  const pLogs = allLogs
    .filter(l => l.programId === program.id)
    .sort((a, b) => (a.date || "").localeCompare(b.date || "") || (a.time || "").localeCompare(b.time || ""));

  const fisioAll = pLogs.filter(l => l.logType === "fisio");
  const gcuAll = pLogs.filter(l => l.logType === "gcu");
  const labAll = pLogs.filter(l => l.logType === "lab");

  const inView = (arr) => selectedMonthId === "ALL" ? arr : arr.filter(l => (l.monthId || (l.date || "").slice(0, 7)) === viewMonth);
  const fisioMonth = inView(fisioAll);
  const gcuMonth = inView(gcuAll);
  const labMonth = inView(labAll);

  // Current week Mon..Sun fisio progress
  const { weekStartIso, weekEndIso, dayIndexMon0 } = getWeekRangeMonSun(todayIso);
  const fisioWeek = fisioAll.filter(l => l.date >= weekStartIso && l.date <= weekEndIso);
  const targetWeek = Number(program.targetFisioPerWeek) || 0;
  const targetMonthEst = targetWeek * 4;

  // Fisio week reminder status
  let fisioWeekStatus = "off";
  let fisioMessage = "Tidak ada target fisioterapi mingguan";
  if (targetWeek > 0) {
    const remaining = Math.max(0, targetWeek - fisioWeek.length);
    const daysLeftInWeek = 6 - dayIndexMon0; // 0 on Sunday
    if (remaining === 0) {
      fisioWeekStatus = "done";
      fisioMessage = `Target pekan ini tercapai (${fisioWeek.length}/${targetWeek} sesi)`;
    } else if (remaining > daysLeftInWeek) {
      fisioWeekStatus = "behind";
      fisioMessage = `Pekan ini ${fisioWeek.length}/${targetWeek} sesi (kurang ${remaining} sesi)`;
    } else {
      fisioWeekStatus = "progress";
      fisioMessage = `Pekan ini ${fisioWeek.length}/${targetWeek} sesi (sisa target ${remaining} sesi)`;
    }
  }

  // GCU Reminder:
  // - Jika pasien punya target sesi fisio (targetWeek > 0, mis. 5x), Cek GCU otomatis berbasis PENCAPAIAN TARGET FISIO!
  //   Contoh: target 5x -> sesi ke-5 wajib GCU ke-1, sesi ke-10 wajib GCU ke-2 (10x fisio dlm 1 bln = 2x GCU).
  // - Jika targetWeek == 0 (pasien kontrol kronis tanpa fisio), fallback ke interval hari (gcuIntervalDays).
  const gcuInterval = Number(program.gcuIntervalDays) || 0;
  const lastGcuLog = gcuAll.length ? gcuAll[gcuAll.length - 1] : null;
  const daysSinceGcu = lastGcuLog ? daysBetweenIsoRehab(lastGcuLog.date, todayIso) : null;
  let gcuMode = "off";
  let gcuStatus = "off";
  let gcuMessage = "Reminder GCU nonaktif";
  let nextGcuIso = null;
  const gcuExpectedTotal = targetWeek > 0 ? Math.floor(fisioAll.length / targetWeek) : 0;
  const gcuPendingCount = targetWeek > 0 ? Math.max(0, gcuExpectedTotal - gcuAll.length) : 0;
  const nextGcuMilestone = targetWeek > 0 ? (gcuAll.length + 1) * targetWeek : 0;
  const fisioTowardGcu = targetWeek > 0 ? Math.max(0, fisioAll.length - gcuAll.length * targetWeek) : 0;
  const fisioLeftToGcu = targetWeek > 0 ? Math.max(0, nextGcuMilestone - fisioAll.length) : 0;

  if (gcuInterval > 0 && program.status !== "selesai") {
    if (targetWeek > 0) {
      gcuMode = "milestone";
      const nextGcuNo = gcuAll.length + 1;
      if (gcuPendingCount > 0) {
        gcuStatus = "due";
        gcuMessage = `JATUH TEMPO Cek GCU ke-${nextGcuNo}! Target ${nextGcuMilestone}× fisio tercapai${gcuPendingCount > 1 ? ` (${gcuPendingCount}× GCU tertunda)` : ""}`;
      } else if (fisioLeftToGcu === 1 && targetWeek >= 2) {
        gcuStatus = "soon";
        gcuMessage = `1 sesi lagi → jadwal Cek GCU ke-${nextGcuNo} (progres ${fisioTowardGcu}/${targetWeek} sesi)`;
      } else {
        gcuStatus = "ok";
        gcuMessage = `Menuju Cek GCU ke-${nextGcuNo}: ${fisioTowardGcu}/${targetWeek} sesi (kurang ${fisioLeftToGcu} sesi)`;
      }
    } else {
      gcuMode = "days";
      if (!lastGcuLog) {
        gcuStatus = "due";
        gcuMessage = `Belum ada Cek GCU — segera jadwalkan cek GCU!`;
        nextGcuIso = todayIso;
      } else {
        nextGcuIso = addDaysIsoUtc(lastGcuLog.date, gcuInterval);
        if (daysSinceGcu >= gcuInterval) {
          gcuStatus = "due";
          gcuMessage = `JATUH TEMPO Cek GCU! Terakhir ${daysSinceGcu} hari lalu (${fmtDateIdRehab(lastGcuLog.date)})`;
        } else if (daysSinceGcu === gcuInterval - 1) {
          gcuStatus = "soon";
          gcuMessage = `Besok jadwal Cek GCU (${fmtDateIdRehab(nextGcuIso)})`;
        } else {
          const left = gcuInterval - daysSinceGcu;
          gcuStatus = "ok";
          gcuMessage = `Aman • Cek GCU berikutnya ${fmtDateIdRehab(nextGcuIso)} (${left} hari lagi)`;
        }
      }
    }
  }

  // Monthly Lab Reminder (active in current calendar month from labMonthlyDueDay..end of month)
  const labDueDay = Number(program.labMonthlyDueDay) || 0;
  const lastLabLog = labAll.length ? labAll[labAll.length - 1] : null;
  const labCurrentMonthCount = labAll.filter(l => (l.monthId || (l.date || "").slice(0, 7)) === curMonth).length;
  const todayDayNum = parseInt(todayIso.slice(8, 10), 10) || 1;
  let labStatus = "off";
  let labMessage = "Reminder Uji Lab bulanan nonaktif";

  if (labDueDay > 0 && program.status !== "selesai") {
    if (labCurrentMonthCount > 0) {
      labStatus = "done";
      labMessage = `Sudah Uji Lab bulan ini (${labCurrentMonthCount}× • terakhir ${fmtDateIdRehab(lastLabLog?.date)})`;
    } else if (todayDayNum >= labDueDay) {
      labStatus = "due";
      labMessage = `JATUH TEMPO Uji Lab Akhir Bulan! Belum ada hasil lab di ${fmtMonthLabelRehab(curMonth)}`;
    } else if (todayDayNum >= Math.max(1, labDueDay - 4)) {
      labStatus = "soon";
      labMessage = `Sebentar lagi Uji Lab Akhir Bulan (mulai tgl ${labDueDay} ${fmtMonthLabelRehab(curMonth).split(" ")[0]})`;
    } else {
      labStatus = "ok";
      labMessage = `Jadwal Uji Lab akhir bulan (diingatkan mulai tgl ${labDueDay})`;
    }
  }

  // Pain VAS progression & Glucose trend in viewMonth
  const vasLogs = fisioMonth.filter(l => l.vasPain != null);
  const vasFirst = vasLogs.length ? vasLogs[0].vasPain : null;
  const vasLatest = vasLogs.length ? vasLogs[vasLogs.length - 1].vasPain : null;
  const latestFisioLog = fisioMonth.length ? fisioMonth[fisioMonth.length - 1] : (fisioAll.length ? fisioAll[fisioAll.length - 1] : null);

  const glucoseReadings = gcuMonth
    .filter(l => l.gulaDarah != null)
    .map(l => ({ date: l.date, val: l.gulaDarah, cond: l.glucoseCondition || "GDS" }));

  const hasUrgentReminder = program.status !== "selesai" && (gcuStatus === "due" || labStatus === "due");
  const hasSoonReminder = program.status !== "selesai" && (gcuStatus === "soon" || labStatus === "soon");

  return {
    viewMonth,
    weekStartIso,
    weekEndIso,
    fisioThisWeek: fisioWeek.length,
    fisioThisMonth: fisioMonth.length,
    fisioTotal: fisioAll.length,
    targetWeek,
    targetMonthEst,
    gcuMode,
    gcuExpectedTotal,
    gcuPendingCount,
    nextGcuMilestone,
    fisioTowardGcu,
    fisioLeftToGcu,
    gcuThisMonth: gcuMonth.length,
    gcuTotal: gcuAll.length,
    lastGcuLog,
    daysSinceGcu,
    nextGcuIso,
    labThisMonth: labMonth.length,
    labCurrentMonthCount,
    labTotal: labAll.length,
    lastLabLog,
    fisioWeekStatus,
    fisioMessage,
    gcuStatus,
    gcuMessage,
    labStatus,
    labMessage,
    hasUrgentReminder,
    hasSoonReminder,
    vasFirst,
    vasLatest,
    latestFisioLog,
    glucoseReadings,
    monthLogs: inView(pLogs).reverse(),
    allLogsDesc: [...pLogs].reverse()
  };
}

/**
 * Build WhatsApp Progress Report for a Patient Program (Pak Anton / Lansia / Orang Tua).
 */
export function buildRehabWaReport(program, stats, monthId) {
  const periodLabel = fmtMonthLabelRehab(monthId);
  const fisioTargetStr = stats.targetMonthEst > 0
    ? `${stats.fisioThisMonth} / ${stats.targetMonthEst} sesi (${Math.min(100, Math.round((stats.fisioThisMonth / stats.targetMonthEst) * 100))}%)`
    : `${stats.fisioThisMonth} sesi`;
  const gcuLine = stats.gcuThisMonth > 0
    ? `${stats.gcuThisMonth} kali` + (stats.lastGcuLog ? ` (terakhir ${fmtDateIdRehab(stats.lastGcuLog.date)}: GD ${stats.lastGcuLog.gulaDarah ?? "-"} mg/dL)` : "")
    : "Belum tercatat bulan ini";
  const labLine = stats.labThisMonth > 0
    ? `${stats.labThisMonth} kali` + (stats.lastLabLog ? ` (${fmtDateIdRehab(stats.lastLabLog.date)}${stats.lastLabLog.labFacility ? ` — ${stats.lastLabLog.labFacility}` : ""})` : "")
    : "Belum dilakukan bulan ini";

  const mods = new Set();
  stats.monthLogs.filter(l => l.logType === "fisio").forEach(l => (l.modalities || []).forEach(m => mods.add(m)));
  const modStr = mods.size ? Array.from(mods).join(", ") : "-";

  const vasLine = (stats.vasFirst != null && stats.vasLatest != null)
    ? (stats.vasFirst === stats.vasLatest
        ? `${stats.vasLatest}/10`
        : `${stats.vasFirst}/10 (awal periode) → ${stats.vasLatest}/10 (terakhir)`)
    : "-";

  const romLine = stats.latestFisioLog?.romProgress || "-";
  const hwLine = stats.latestFisioLog?.homework || "-";

  const glucTrendStr = stats.glucoseReadings.length
    ? stats.glucoseReadings.map((g, i) => `Cek ${i + 1} (${fmtDateIdRehab(g.date).slice(0, 6)}): ${g.val} mg/dL [${g.cond}]`).join(" | ")
    : "Belum ada angka gula darah GCU periode ini";

  const labDetails = [];
  if (stats.lastLabLog && (monthId === "ALL" || stats.lastLabLog.monthId === monthId)) {
    const lb = stats.lastLabLog;
    const params = [];
    if (lb.gdp != null) params.push(`GDP ${lb.gdp} mg/dL`);
    if (lb.g2pp != null) params.push(`G2PP ${lb.g2pp} mg/dL`);
    if (lb.hba1c != null) params.push(`HbA1c ${String(lb.hba1c).replace(".", ",")}%`);
    if (lb.kolesterolTotal != null) params.push(`Kolesterol ${lb.kolesterolTotal} mg/dL`);
    if (lb.trigliserida != null) params.push(`Trigliserida ${lb.trigliserida} mg/dL`);
    if (params.length) labDetails.push(`• Hasil Lab (${fmtDateIdRehab(lb.date)}): ${params.join(" | ")}`);
    if (lb.labSummary) labDetails.push(`• Ringkasan Lab: ${lb.labSummary}`);
    if (lb.doctorAdvice) labDetails.push(`• Arahan Dokter: ${lb.doctorAdvice}`);
  }

  return [
    "*LAPORAN PROGRES FISIOTERAPI & KONTROL KRONIS*",
    "*Griya Sehat Maryam — Ashqaf & Maryam College*",
    `Periode: ${periodLabel}`,
    "",
    "*IDENTITAS PASIEN*",
    `• Nama: *${program.patientName}* (${program.roleLabel || "-"})${program.patientId ? ` • No. RM: ${program.patientId}` : ""}`,
    `• Program / Diagnosis: ${program.diagnosis}${program.areaFokus ? ` (${program.areaFokus})` : ""}`,
    ...(program.comorbid ? [`• Riwayat / Komorbid: ${program.comorbid}`] : []),
    ...(program.targetFisioPerWeek > 0 ? [`• Target Terapi: ${program.targetFisioPerWeek}× Fisioterapi / pekan`] : []),
    "",
    "*1. REKAP KEHADIRAN & PEMERIKSAAN*",
    `• 🦴 Fisioterapi: *${fisioTargetStr}* (Total kumulatif: ${stats.fisioTotal} sesi)`,
    `• 🩸 Cek GCU Pekanan: *${gcuLine}*`,
    `• 🧪 Uji Lab Bulanan: *${labLine}*`,
    "",
    "*2. PROGRES FISIOTERAPI*",
    `• Skala Nyeri (VAS): ${vasLine}`,
    `• Progres Gerak / ROM: ${romLine}`,
    `• Terapi Diberikan: ${modStr}`,
    ...(hwLine !== "-" ? [`• Latihan Mandiri (PR): ${hwLine}`] : []),
    "",
    "*3. PEMANTAUAN GULA DARAH (GCU & LAB)*",
    `• Tren GCU: ${glucTrendStr}`,
    ...labDetails,
    "",
    "*4. JADWAL PENGINGAT BERIKUTNYA*",
    ...(program.gcuIntervalDays > 0 ? [`• 🩸 Cek GCU Pekanan: ${stats.nextGcuIso ? fmtDateIdRehab(stats.nextGcuIso) : "Segera dijadwalkan"} (tiap ${program.gcuIntervalDays} hari)`] : []),
    ...(program.labMonthlyDueDay > 0 ? [`• 🧪 Uji Lab Bulanan: Akhir bulan (pengingat mulai tgl ${program.labMonthlyDueDay})`] : []),
    "",
    "Semoga Allah berikan kesembuhan sempurna, kekuatan, dan kesehatan yang berkah. Aamiin 🤲",
    "_Tim Griya Sehat Maryam (GSM)_"
  ].join("\n");
}

/**
 * Build RFC-5545 .ics calendar file with recurring weekly GCU & monthly Lab alarms for phone notifications!
 */
export function buildRehabCalendarIcs(program, todayIso = getLocalTodayIsoRehab()) {
  const cleanIcs = s => String(s || "").replace(/[\\;,]/g, m => "\\" + m).replace(/\r?\n/g, "\\n");
  const dtStamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
  const todayCompact = todayIso.replace(/-/g, "");
  const labDay = Math.max(1, Math.min(28, Number(program.labMonthlyDueDay) || 27));
  const labStartCompact = `${todayIso.slice(0, 7).replace("-", "")}${String(labDay).padStart(2, "0")}`;
  const gcuInterval = Math.max(1, Number(program.gcuIntervalDays) || 7);

  const events = [];
  if ((Number(program.gcuIntervalDays) || 0) > 0) {
    events.push([
      "BEGIN:VEVENT",
      `UID:gsm-gcu-${program.id}@gsmapp.web.app`,
      `DTSTAMP:${dtStamp}`,
      `DTSTART;TZID=Asia/Jakarta:${todayCompact}T073000`,
      `DTEND;TZID=Asia/Jakarta:${todayCompact}T080000`,
      `RRULE:FREQ=DAILY;INTERVAL=${gcuInterval}`,
      `SUMMARY:${cleanIcs(`🩸 Cek GCU Pekanan — ${program.patientName}`)}`,
      `DESCRIPTION:${cleanIcs(`Jadwal cek Gula Darah/Kolesterol/Asam Urat rutin (setiap ${gcuInterval} hari) untuk ${program.patientName} (${program.diagnosis}). Input hasil di GSM Workspace -> Rekam Medis -> Fisioterapi & Kronis.`)}`,
      "BEGIN:VALARM",
      "TRIGGER:-PT30M",
      "ACTION:DISPLAY",
      `DESCRIPTION:${cleanIcs(`Pengingat GSM: Cek GCU Pekanan ${program.patientName}`)}`,
      "END:VALARM",
      "END:VEVENT"
    ].join("\r\n"));
  }
  if ((Number(program.labMonthlyDueDay) || 0) > 0) {
    events.push([
      "BEGIN:VEVENT",
      `UID:gsm-lab-${program.id}@gsmapp.web.app`,
      `DTSTAMP:${dtStamp}`,
      `DTSTART;TZID=Asia/Jakarta:${labStartCompact}T073000`,
      `DTEND;TZID=Asia/Jakarta:${labStartCompact}T083000`,
      `RRULE:FREQ=MONTHLY;BYMONTHDAY=${labDay}`,
      `SUMMARY:${cleanIcs(`🧪 Uji Lab Akhir Bulan — ${program.patientName}`)}`,
      `DESCRIPTION:${cleanIcs(`Pengingat Uji Lab bulanan (GDP/HbA1c/Profil Lipid) untuk ${program.patientName} (${program.comorbid || program.diagnosis}). Input hasil di GSM Workspace.`)}`,
      "BEGIN:VALARM",
      "TRIGGER:-PT60M",
      "ACTION:DISPLAY",
      `DESCRIPTION:${cleanIcs(`Pengingat GSM: Uji Lab Akhir Bulan ${program.patientName}`)}`,
      "END:VALARM",
      "END:VEVENT"
    ].join("\r\n"));
  }

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Griya Sehat Maryam//GSM Workspace Rehab//ID",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    ...events,
    "END:VCALENDAR"
  ].join("\r\n");
}

// ==================== UI CONTROLLER ====================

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

function normalizeWaPhoneRehab(hp) {
  let d = String(hp || "").replace(/\D/g, "");
  if (!d) return "";
  if (d.startsWith("0")) d = "62" + d.slice(1);
  else if (d.startsWith("8")) d = "62" + d;
  return d.length >= 10 ? d : "";
}

export function createRehabController(deps) {
  const {
    db, collection, doc, setDoc, deleteDoc, onSnapshot, writeBatch,
    getState, getAllRekamMedisPatients, canWriteClinical, isAdmin,
    showToast, closeModal, writeAuditLog, onRehabChanged
  } = deps;

  const rState = {
    programs: [],
    logs: [],
    selectedMonth: getState().todayIso.slice(0, 7),
    filterStatus: "aktif", // 'aktif' | 'semua' | 'selesai'
    remindersExpanded: false,
    reminderFilter: "all", // 'all' | 'gcu' | 'lab' | 'fisio'
    expandedProgramId: null,
    historyTypeFilter: "all", // 'all' | 'fisio' | 'gcu' | 'lab'
    editingProgramId: null,
    editingLogId: null,
    selectedModalities: [],
    gcuLabMode: "gcu", // 'gcu' | 'lab'
    previewProgramId: null,
    notifySettings: {
      telegramEnabled: false,
      telegramBotToken: "",
      telegramChatId: "",
      adminWaPhone: ""
    },
    lastMilestoneAlert: null,
    seenAlertIds: new Set(),
    labDispatchInFlight: new Set(),
    alertsInitialized: false,
    programsLoaded: false,
    logsLoaded: false,
    notifyLoaded: false,
    sendingLabRecap: false,
    saving: false,
    unsubPrograms: null,
    unsubLogs: null,
    unsubNotify: null,
    unsubAlerts: null
  };

  function cleanup() {
    if (typeof rState.unsubPrograms === "function") { rState.unsubPrograms(); rState.unsubPrograms = null; }
    if (typeof rState.unsubLogs === "function") { rState.unsubLogs(); rState.unsubLogs = null; }
    if (typeof rState.unsubNotify === "function") { rState.unsubNotify(); rState.unsubNotify = null; }
    if (typeof rState.unsubAlerts === "function") { rState.unsubAlerts(); rState.unsubAlerts = null; }
    rState.programs = [];
    rState.logs = [];
    rState.alertsInitialized = false;
    rState.programsLoaded = false;
    rState.logsLoaded = false;
    rState.notifyLoaded = false;
    rState.labDispatchInFlight.clear();
  }

  function firePwaNotification(title, body) {
    try {
      if (typeof Notification === "undefined" || Notification.permission !== "granted") return false;
      const opts = {
        body,
        icon: "./icon-192x192.png",
        badge: "./assets/favicon-64.png",
        tag: "gsm-rehab-gcu-" + Date.now(),
        renotify: true
      };
      if (navigator.serviceWorker && navigator.serviceWorker.ready) {
        navigator.serviceWorker.ready
          .then(reg => {
            if (reg && typeof reg.showNotification === "function") reg.showNotification(title, opts);
            else new Notification(title, opts);
          })
          .catch(() => { try { new Notification(title, opts); } catch { /* ignore */ } });
      } else {
        new Notification(title, opts);
      }
      return true;
    } catch {
      return false;
    }
  }

  function escTgHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  async function sendTelegramMessage(text, opts = {}) {
    const cfg = opts.overrideCfg || rState.notifySettings || {};
    const token = String(cfg.telegramBotToken || "").trim();
    const chatId = String(cfg.telegramChatId || "").trim();
    if (!token || !chatId) return { ok: false, reason: "Bot Token atau Chat ID Telegram belum diisi." };
    try {
      const params = new URLSearchParams({
        chat_id: chatId,
        text,
        disable_web_page_preview: "true"
      });
      if (opts.parseMode) params.set("parse_mode", opts.parseMode);
      if (Array.isArray(opts.inlineKeyboard) && opts.inlineKeyboard.length > 0) {
        params.set("reply_markup", JSON.stringify({ inline_keyboard: opts.inlineKeyboard }));
      }
      const resp = await fetch(`https://api.telegram.org/bot${encodeURIComponent(token)}/sendMessage`, {
        method: "POST",
        body: params
      });
      const json = await resp.json().catch(() => ({}));
      if (!resp.ok || !json.ok) {
        return { ok: false, reason: json.description || `HTTP ${resp.status}` };
      }
      return { ok: true };
    } catch (err) {
      return { ok: false, reason: err?.message || "Gagal terhubung ke server Telegram" };
    }
  }

  function buildLabDueTelegramPayload(prog, st, todayIso) {
    const curMonthLabel = fmtMonthLabelRehab(todayIso.slice(0, 7));
    const appBase = "https://gsmapp-f1c14.web.app";
    const plainMsg = [
      `🧪 PENGINGAT UJI LAB AKHIR BULAN — ${curMonthLabel.toUpperCase()}`,
      ``,
      `Pasien: ${prog.patientName}${prog.patientId ? ` (${prog.patientId})` : ""}`,
      `Diagnosis: ${prog.diagnosis}${prog.comorbid ? ` • Komorbid: ${prog.comorbid}` : ""}`,
      `Jadwal Uji Lab: Mulai tgl ${st.labDueDay} ${curMonthLabel} (Bulan ini: 0×)`,
      `Uji Lab Terakhir: ${st.lastLabLog ? fmtDateIdRehab(st.lastLabLog.date) : "Belum ada"}`,
      ``,
      `Segera jadwalkan Uji Lab bulanan (GDP/G2PP/HbA1c/Profil Lipid) & input hasilnya di GSM Workspace:`,
      `${appBase}/?tab=rehab`
    ].join("\n");

    const htmlMsg = [
      `🧪 <b>PENGINGAT UJI LAB AKHIR BULAN!</b>`,
      `━━━━━━━━━━━━━━━━━━━━`,
      `👤 <b>Pasien:</b> ${escTgHtml(prog.patientName)}${prog.patientId ? ` (<code>${escTgHtml(prog.patientId)}</code>)` : ""}`,
      `🩺 <b>Diagnosis:</b> ${escTgHtml(prog.diagnosis)}${prog.comorbid ? ` • <i>${escTgHtml(prog.comorbid)}</i>` : ""}`,
      `📅 <b>Jadwal Uji Lab:</b> Mulai tgl <b>${st.labDueDay} ${escTgHtml(curMonthLabel)}</b> (Bulan ini: <b>0×</b>)`,
      `📋 <b>Uji Lab Terakhir:</b> ${escTgHtml(st.lastLabLog ? fmtDateIdRehab(st.lastLabLog.date) : "Belum ada")}`,
      `━━━━━━━━━━━━━━━━━━━━`,
      `<i>Segera jadwalkan Uji Lab bulanan &amp; input hasilnya di aplikasi GSM:</i>`
    ].join("\n");

    const patientWa = normalizeWaPhoneRehab(prog.waliHp || "");
    const row2 = [];
    if (patientWa) {
      const greet = `Assalamu'alaikum Wr. Wb. Mengingatkan jadwal Uji Lab akhir bulan ${curMonthLabel} untuk ${prog.patientName} (pantauan ${prog.comorbid || prog.diagnosis}) bersama Tim Griya Sehat Maryam 🌿`;
      row2.push({ text: "💬 WA Pasien / Wali", url: `https://wa.me/${patientWa}?text=${encodeURIComponent(greet)}` });
    }
    row2.push({ text: "📤 Teruskan ke WA Tim", url: `https://wa.me/?text=${encodeURIComponent(plainMsg)}` });
    if (!patientWa) row2.push({ text: "📁 Rekam Medis", url: `${appBase}/?tab=cppt` });

    const inlineKeyboard = [
      [{ text: "🧪 Buka GSM & Input Uji Lab", url: `${appBase}/?tab=rehab` }],
      row2
    ];
    return { plainMsg, htmlMsg, inlineKeyboard };
  }

  async function maybeAutoDispatchDueLabAlerts() {
    if (!canWriteClinical()) return;
    if (!rState.programsLoaded || !rState.logsLoaded || !rState.notifyLoaded || !rState.alertsInitialized) return;
    const cfg = rState.notifySettings;
    if (!cfg?.telegramEnabled || !cfg?.telegramBotToken || !cfg?.telegramChatId) return;

    const todayIso = getState().todayIso || getLocalTodayIsoRehab();
    const curMonth = todayIso.slice(0, 7);
    const email = getState().profile?.email || "petugas@gsm";
    const petugas = (getState().profile?.name || "Tim GSM").slice(0, 100);

    for (const prog of rState.programs) {
      if (prog.status === "selesai") continue;
      const st = computeProgramStatsAndReminders(prog, rState.logs, todayIso, curMonth);
      if (st.labStatus !== "due") continue;

      const alertId = `lab_${curMonth}_${prog.id}`.slice(0, 100);
      if (rState.seenAlertIds.has(alertId) || rState.labDispatchInFlight.has(alertId)) continue;
      rState.labDispatchInFlight.add(alertId);

      try {
        const { plainMsg, htmlMsg, inlineKeyboard } = buildLabDueTelegramPayload(prog, st, todayIso);
        // Reserve deterministic monthly alert ID first to prevent duplicates across multiple phones
        rState.seenAlertIds.add(alertId);
        const tgRes = await sendTelegramMessage(htmlMsg, { parseMode: "HTML", inlineKeyboard });
        await setDoc(doc(db, "rehabAlerts", alertId), {
          id: alertId,
          alertType: "lab",
          monthId: curMonth,
          programId: prog.id,
          patientName: prog.patientName,
          patientId: prog.patientId || "",
          fisioTotal: st.fisioTotal,
          targetFisio: st.targetWeek || 0,
          gcuIndex: 0,
          date: todayIso,
          petugas,
          message: plainMsg.slice(0, 1000),
          telegramSent: Boolean(tgRes.ok),
          createdAt: new Date().toISOString(),
          createdBy: email
        });
        if (tgRes.ok) {
          firePwaNotification(
            `🧪 Jatuh Tempo Uji Lab — ${prog.patientName}`,
            `Jadwal Uji Lab akhir bulan (${fmtMonthLabelRehab(curMonth)}) telah dikirim ke Telegram HP Admin.`
          );
          showToast(`📲 Pengingat Uji Lab ${prog.patientName} otomatis dikirim ke Telegram!`);
        }
      } catch (err) {
        console.warn("Auto Lab Telegram alert skipped:", err?.message);
      } finally {
        rState.labDispatchInFlight.delete(alertId);
      }
    }
  }

  async function sendLabRecapToTelegram() {
    if (rState.sendingLabRecap) return;
    const cfg = rState.notifySettings;
    if (!cfg?.telegramEnabled || !cfg?.telegramBotToken || !cfg?.telegramChatId) {
      showToast("⚠️ Aktifkan Telegram dulu di tombol ⚙️ Notif HP Admin.");
      if (isAdmin()) openNotifySettingsModal();
      return;
    }
    const todayIso = getState().todayIso || getLocalTodayIsoRehab();
    const curMonth = todayIso.slice(0, 7);
    const curMonthLabel = fmtMonthLabelRehab(curMonth);
    const labItems = [];
    rState.programs.forEach(prog => {
      if (prog.status === "selesai") return;
      const st = computeProgramStatsAndReminders(prog, rState.logs, todayIso, curMonth);
      if (st.labStatus === "due" || st.labStatus === "soon") {
        labItems.push({ prog, st, urgent: st.labStatus === "due" });
      }
    });
    if (!labItems.length) {
      showToast("✅ Tidak ada jadwal Uji Lab jatuh tempo / mendekati jatuh tempo bulan ini.");
      return;
    }

    rState.sendingLabRecap = true;
    try {
      const appBase = "https://gsmapp-f1c14.web.app";
      const htmlLines = [
        `🧪 <b>REKAP PENGINGAT UJI LAB BULANAN (${escTgHtml(curMonthLabel.toUpperCase())})</b>`,
        `━━━━━━━━━━━━━━━━━━━━`,
        ...labItems.map((x, idx) => {
          const stTag = x.urgent ? "🔴 <b>JATUH TEMPO</b>" : `🟡 <i>Mulai tgl ${x.st.labDueDay}</i>`;
          return `${idx + 1}. <b>${escTgHtml(x.prog.patientName)}</b> — ${stTag}\n    🩺 ${escTgHtml(x.prog.comorbid || x.prog.diagnosis)}`;
        }),
        `━━━━━━━━━━━━━━━━━━━━`,
        `Total: <b>${labItems.length} pasien</b> menunggu hasil Uji Lab bulan ${escTgHtml(curMonthLabel)}.`
      ];
      const plainLines = [
        `🧪 REKAP PENGINGAT UJI LAB BULANAN (${curMonthLabel.toUpperCase()})`,
        ...labItems.map((x, idx) => `${idx + 1}. ${x.prog.patientName} — ${x.urgent ? "JATUH TEMPO" : `Mulai tgl ${x.st.labDueDay}`} (${x.prog.comorbid || x.prog.diagnosis})`),
        `Link input: ${appBase}/?tab=rehab`
      ];
      const res = await sendTelegramMessage(htmlLines.join("\n"), {
        parseMode: "HTML",
        inlineKeyboard: [
          [{ text: "🧪 Buka GSM & Input Hasil Lab", url: `${appBase}/?tab=rehab` }],
          [{ text: "📤 Teruskan ke WA Tim", url: `https://wa.me/?text=${encodeURIComponent(plainLines.join("\n"))}` }]
        ]
      });
      if (res.ok) showToast(`📲 Rekap Uji Lab (${labItems.length} pasien) berhasil dikirim ke Telegram!`);
      else showToast(`❌ Gagal kirim Telegram: ${res.reason}`);
    } finally {
      rState.sendingLabRecap = false;
    }
  }

  function startListeners() {
    cleanup();
    rState.unsubPrograms = onSnapshot(
      collection(db, "rehabPrograms"),
      (snap) => {
        rState.programs = snap.docs
          .map(d => ({ ...d.data(), id: d.id }))
          .sort((a, b) => (a.status === "aktif" ? -1 : 1) - (b.status === "aktif" ? -1 : 1) || (a.patientName || "").localeCompare(b.patientName || ""));
        rState.programsLoaded = true;
        if (typeof onRehabChanged === "function") onRehabChanged();
        const st = getState();
        if (st.currentTab === "dashboard" && st.dashSubTab === "rehab") render();
        maybeAutoDispatchDueLabAlerts();
      },
      (err) => console.error("Rehab programs listener error:", err)
    );

    rState.unsubLogs = onSnapshot(
      collection(db, "rehabLogs"),
      (snap) => {
        rState.logs = snap.docs
          .map(d => ({ ...d.data(), id: d.id }))
          .sort((a, b) => (b.date || "").localeCompare(a.date || "") || (b.time || "").localeCompare(a.time || ""));
        rState.logsLoaded = true;
        if (typeof onRehabChanged === "function") onRehabChanged();
        const st = getState();
        if (st.currentTab === "dashboard" && st.dashSubTab === "rehab") render();
        maybeAutoDispatchDueLabAlerts();
      },
      (err) => console.error("Rehab logs listener error:", err)
    );

    if (canWriteClinical()) {
      rState.unsubNotify = onSnapshot(
        doc(db, "appSettings", "rehabNotify"),
        (snap) => {
          if (snap.exists()) {
            const d = snap.data() || {};
            rState.notifySettings = {
              telegramEnabled: Boolean(d.telegramEnabled),
              telegramBotToken: String(d.telegramBotToken || ""),
              telegramChatId: String(d.telegramChatId || ""),
              adminWaPhone: String(d.adminWaPhone || "")
            };
          } else {
            rState.notifySettings = { telegramEnabled: false, telegramBotToken: "", telegramChatId: "", adminWaPhone: "" };
          }
          rState.notifyLoaded = true;
          const st = getState();
          if (st.currentTab === "dashboard" && st.dashSubTab === "rehab") render();
          maybeAutoDispatchDueLabAlerts();
        },
        (err) => console.warn("Rehab notify settings listener:", err?.message)
      );
    }

    rState.unsubAlerts = onSnapshot(
      collection(db, "rehabAlerts"),
      (snap) => {
        if (!rState.alertsInitialized) {
          snap.docs.forEach(d => rState.seenAlertIds.add(d.id));
          rState.alertsInitialized = true;
          maybeAutoDispatchDueLabAlerts();
          return;
        }
        const nowMs = Date.now();
        snap.docChanges().forEach(ch => {
          if (ch.type !== "added") return;
          const id = ch.doc.id;
          if (rState.seenAlertIds.has(id)) return;
          rState.seenAlertIds.add(id);
          const a = ch.doc.data() || {};
          const createdMs = Date.parse(a.createdAt || "");
          if (Number.isFinite(createdMs) && nowMs - createdMs > 5 * 60 * 1000) return;
          if (isAdmin()) {
            if (a.alertType === "lab" || id.startsWith("lab_")) {
              const title = `🧪 Jatuh Tempo Uji Lab — ${a.patientName || "Pasien"}`;
              const body = `Jadwal Uji Lab akhir bulan telah masuk untuk ${a.patientName || "Pasien"}.`;
              firePwaNotification(title, body);
              showToast(`🧪 ${a.patientName}: Jatuh tempo Uji Lab bulanan!`);
            } else {
              const title = `🔔 Target Fisio Tercapai — ${a.patientName || "Pasien"}`;
              const body = `Sesi ke-${a.fisioTotal} (target ${a.targetFisio}×) tercapai! Wajib Cek GCU ke-${a.gcuIndex}.`;
              firePwaNotification(title, body);
              showToast(`🔔 ${a.patientName}: Target ${a.fisioTotal}× fisio tercapai — Wajib Cek GCU ke-${a.gcuIndex}!`);
            }
          }
        });
      },
      (err) => console.warn("Rehab alerts listener:", err?.message)
    );
  }

  function getAllPrograms() {
    return rState.programs;
  }

  function getBadgeInfo() {
    const todayIso = getState().todayIso || getLocalTodayIsoRehab();
    const active = rState.programs.filter(p => p.status !== "selesai");
    let urgentCount = 0;
    let soonCount = 0;
    active.forEach(prog => {
      const st = computeProgramStatsAndReminders(prog, rState.logs, todayIso, todayIso.slice(0, 7));
      if (st.hasUrgentReminder) urgentCount += 1;
      else if (st.hasSoonReminder) soonCount += 1;
    });
    return { activeCount: active.length, urgentCount, soonCount };
  }

  function getDataForPatient(patient) {
    if (!patient) return { programs: [], logs: [] };
    const cleanNik = s => String(s || "").replace(/\D/g, "");
    const targetNik = cleanNik(patient.biodata?.nik);
    const allRm = (typeof getAllRekamMedisPatients === "function" ? getAllRekamMedisPatients() : []) || [];
    const rmById = new Map();
    allRm.forEach(p => {
      rmById.set(p.id, p);
      (p._mergedIds || []).forEach(mid => { if (mid && !rmById.has(mid)) rmById.set(mid, p); });
    });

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
    const tokSet = s => String(s || "").toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter(t => t.length >= 3 && !["kak", "bg", "bang", "pak", "bu", "ibu", "ummi", "ust", "ustadz", "ustadzah", "mas", "mbak", "dr", "hj"].includes(t));
    const targetToks = tokSet(patient.name);

    const namesCompatible = (a, b) => {
      const na = norm(a);
      const nb = norm(b);
      if (!na || !nb) return true;
      if (na === nb) return true;
      const ta = tokSet(a);
      const tb = tokSet(b);
      if (ta.length === 0 || tb.length === 0) return true;
      return ta.some(t => tb.some(tt => tt === t || (t.length >= 4 && tt.startsWith(t)) || (tt.length >= 4 && t.startsWith(tt))));
    };

    const programs = rState.programs.filter(pr => {
      // 1. Canonical 16-digit NIK match via live RM directory (ONLY if stored patientName matches linked RM!)
      if (targetNik.length === 16 && pr.patientId) {
        const linkedRm = rmById.get(pr.patientId);
        if (linkedRm && namesCompatible(pr.patientName, linkedRm.name)) {
          const prNik = cleanNik(linkedRm.biodata?.nik);
          if (prNik.length === 16) return prNik === targetNik;
        }
      }
      // 2. RM ID match guarded against stale collided RM IDs
      if ((pr.patientId && idSet.has(pr.patientId)) || pr.id === patient.id) {
        const pn = norm(pr.patientName);
        if (!pn || nameKeys.has(pn)) return true;
        return namesCompatible(pr.patientName, patient.name);
      }
      // 3. Exact normalized name/alias match
      const pn = norm(pr.patientName);
      return Boolean(pn && nameKeys.has(pn));
    });
    const progIdSet = new Set(programs.map(pr => pr.id));
    const logs = rState.logs.filter(l => progIdSet.has(l.programId) || (l.patientId && idSet.has(l.patientId) && (!l.patientName || nameKeys.has(norm(l.patientName)))));
    const todayIso = getState().todayIso || getLocalTodayIsoRehab();
    return {
      programs: programs.map(pr => ({
        prog: pr,
        st: computeProgramStatsAndReminders(pr, rState.logs, todayIso, todayIso.slice(0, 7))
      })),
      logs
    };
  }

  function getPeriodSummary(monthId) {
    const isYear = /^\d{4}-ALL$/.test(String(monthId || ""));
    const prefix = isYear ? `${String(monthId).slice(0, 4)}-` : String(monthId || "");
    const rows = rState.logs.filter(l => {
      if (!prefix || prefix === "ALL") return true;
      return (l.date || l.monthId || "").startsWith(prefix);
    });
    return {
      activePrograms: rState.programs.filter(p => p.status !== "selesai").length,
      totalPrograms: rState.programs.length,
      fisioCount: rows.filter(l => l.logType === "fisio").length,
      gcuCount: rows.filter(l => l.logType === "gcu").length,
      labCount: rows.filter(l => l.logType === "lab").length
    };
  }

  function openProgramForPatient(patientId) {
    openProgramModal(null, null);
    if (patientId) pickRmPatient(patientId);
  }

  function getAvailableMonths() {
    const set = new Set([getState().todayIso.slice(0, 7)]);
    rState.logs.forEach(l => {
      const m = l.monthId || (l.date || "").slice(0, 7);
      if (m && m.length === 7) set.add(m);
    });
    return ["ALL", ...Array.from(set).sort().reverse()];
  }

  // ==================== DASHBOARD LIVE REMINDER STRIP (TAB HARI INI) ====================
  function renderDashboardReminderStrip(containerId = "rehabDashboardReminderStrip") {
    const el = document.getElementById(containerId);
    if (!el) return;
    const todayIso = getState().todayIso || getLocalTodayIsoRehab();
    const activeProgs = rState.programs.filter(p => p.status !== "selesai");
    if (!activeProgs.length) {
      el.classList.add("hidden");
      el.innerHTML = "";
      return;
    }

    const alerts = [];
    for (const prog of activeProgs) {
      const st = computeProgramStatsAndReminders(prog, rState.logs, todayIso, todayIso.slice(0, 7));
      if (st.gcuStatus === "due" || st.gcuStatus === "soon") {
        alerts.push({ prog, st, kind: "gcu", urgent: st.gcuStatus === "due", text: `🩸 ${prog.patientName}: ${st.gcuMessage}` });
      }
      if (st.labStatus === "due" || st.labStatus === "soon") {
        alerts.push({ prog, st, kind: "lab", urgent: st.labStatus === "due", text: `🧪 ${prog.patientName}: ${st.labMessage}` });
      }
      if (st.fisioWeekStatus === "behind") {
        alerts.push({ prog, st, kind: "fisio", urgent: false, text: `🦴 ${prog.patientName}: ${st.fisioMessage}` });
      }
    }

    if (!alerts.length) {
      el.classList.add("hidden");
      el.innerHTML = "";
      return;
    }

    const writable = canWriteClinical();
    const urgentCount = alerts.filter(a => a.urgent).length;
    el.classList.remove("hidden");
    el.innerHTML = `
      <div class="card-block" style="margin-bottom:12px;border-left:4px solid ${urgentCount > 0 ? "#DC2626" : "#D97706"};background:${urgentCount > 0 ? "#FEF2F2" : "#FFFBEB"};">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px;">
          <strong style="font-size:13px;color:${urgentCount > 0 ? "#991B1B" : "#92400E"};">🔔 Pengingat Fisioterapi &amp; Kontrol Kronis (${alerts.length} jadwal)</strong>
          <button type="button" class="btn-sm" onclick="app.openRehabQuick()">Buka Modul Fisioterapi →</button>
        </div>
        <div style="display:flex;flex-direction:column;gap:6px;">
          ${alerts.map(a => `
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;font-size:12.5px;background:#fff;padding:7px 10px;border-radius:8px;border:1px solid ${a.urgent ? "#FECACA" : "#FDE68A"};">
              <span>${esc(a.text)}</span>
              ${writable ? `
                <button type="button" class="btn-sm ${a.urgent ? "btn-sm-primary" : ""}" onclick="${a.kind === "fisio" ? `app.openRehabFisioModal('${esc(a.prog.id)}')` : `app.openRehabGcuLabModal('${esc(a.prog.id)}', '${a.kind}')`}">
                  ${a.kind === "fisio" ? "+ Catat Fisio" : (a.kind === "gcu" ? "+ Input GCU" : "+ Input Lab")}
                </button>
              ` : ""}
            </div>
          `).join("")}
        </div>
      </div>
    `;
  }

  // ==================== MAIN PANEL RENDER ====================
  function render() {
    const container = document.getElementById("dashPanelRehab") || document.getElementById("rmPanelRehab");
    if (!container) return;

    const todayIso = getState().todayIso || getLocalTodayIsoRehab();
    const writable = canWriteClinical();
    const admin = isAdmin();
    const months = getAvailableMonths();
    if (!months.includes(rState.selectedMonth)) rState.selectedMonth = todayIso.slice(0, 7);

    const progWithStats = rState.programs.map(p => ({
      prog: p,
      st: computeProgramStatsAndReminders(p, rState.logs, todayIso, rState.selectedMonth)
    }));

    const filtered = progWithStats.filter(x => {
      if (rState.filterStatus === "aktif") return x.prog.status !== "selesai";
      if (rState.filterStatus === "selesai") return x.prog.status === "selesai";
      return true;
    });

    const activeCount = progWithStats.filter(x => x.prog.status !== "selesai").length;
    const dueCount = progWithStats.filter(x => x.st.hasUrgentReminder).length;
    const totalFisioMonth = progWithStats.reduce((s, x) => s + x.st.fisioThisMonth, 0);
    const totalGcuLabMonth = progWithStats.reduce((s, x) => s + x.st.gcuThisMonth + x.st.labThisMonth, 0);

    const groupedReminders = [];
    let gcuAlertCount = 0;
    let labAlertCount = 0;
    let hasUrgentAny = false;

    progWithStats.forEach(({ prog, st }) => {
      if (prog.status === "selesai") return;
      const items = [];
      if (st.gcuStatus === "due" || st.gcuStatus === "soon") {
        const urgent = st.gcuStatus === "due";
        if (urgent) hasUrgentAny = true;
        gcuAlertCount += 1;
        items.push({
          kind: "gcu",
          urgent,
          shortLabel: urgent ? `🩸 GCU ke-${st.gcuTotal + 1} (${st.fisioTotal}× fisio)` : `🩸 1 sesi lagi → GCU`,
          fullMsg: st.gcuMessage
        });
      }
      if (st.labStatus === "due" || st.labStatus === "soon") {
        const urgent = st.labStatus === "due";
        if (urgent) hasUrgentAny = true;
        labAlertCount += 1;
        items.push({
          kind: "lab",
          urgent,
          shortLabel: urgent ? "🧪 Lab" : `🧪 Lab tgl ${st.labDueDay}`,
          fullMsg: st.labMessage
        });
      }
      if (items.length) {
        groupedReminders.push({ prog, st, items, hasUrgent: items.some(i => i.urgent) });
      }
    });

    const filteredReminders = groupedReminders.filter(g =>
      rState.reminderFilter === "all" || g.items.some(i => i.kind === rState.reminderFilter)
    );

    const summaryPills = [
      gcuAlertCount ? `<span class="rehab-rem-pill is-due">🩸 ${gcuAlertCount} GCU</span>` : "",
      labAlertCount ? `<span class="rehab-rem-pill is-soon">🧪 ${labAlertCount} Lab</span>` : ""
    ].filter(Boolean).join("");

    const alertsHtml = groupedReminders.length ? `
      <div class="rehab-rem-box ${hasUrgentAny ? "is-urgent" : ""}">
        <div class="rehab-rem-bar" onclick="app.toggleRehabReminders()" role="button" tabindex="0">
          <div class="rehab-rem-left">
            <strong class="rehab-rem-title">🔔 Pengingat (${groupedReminders.length} pasien)</strong>
            <div class="rehab-rem-summary">${summaryPills}</div>
          </div>
          <span class="rehab-rem-toggle">${rState.remindersExpanded ? "Tutup ▴" : "Rincian ▾"}</span>
        </div>
        ${rState.remindersExpanded ? `
          <div class="rehab-rem-body">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:7px;">
              <div class="rehab-rem-filters" style="margin-bottom:0;">
                <button type="button" class="rehab-rem-fbtn ${rState.reminderFilter === "all" ? "active" : ""}" onclick="app.setRehabReminderFilter('all')">Semua (${groupedReminders.length})</button>
                ${gcuAlertCount ? `<button type="button" class="rehab-rem-fbtn ${rState.reminderFilter === "gcu" ? "active" : ""}" onclick="app.setRehabReminderFilter('gcu')">🩸 GCU (${gcuAlertCount})</button>` : ""}
                ${labAlertCount ? `<button type="button" class="rehab-rem-fbtn ${rState.reminderFilter === "lab" ? "active" : ""}" onclick="app.setRehabReminderFilter('lab')">🧪 Lab (${labAlertCount})</button>` : ""}
              </div>
              ${writable && labAlertCount ? `<button type="button" class="rehab-rem-act is-primary" onclick="app.sendRehabLabRecapTelegram()" title="Kirim rekap pengingat Uji Lab bulan ini ke Telegram HP Admin">📲 Kirim Rekap Lab ke Telegram</button>` : ""}
            </div>
            <div class="rehab-rem-list">
              ${filteredReminders.map(g => {
                const visItems = rState.reminderFilter === "all"
                  ? g.items
                  : g.items.filter(i => i.kind === rState.reminderFilter);
                return `
                  <div class="rehab-rem-row">
                    <div class="rehab-rem-person">
                      <strong class="rehab-rem-name">${esc(g.prog.patientName)}</strong>
                      <div class="rehab-rem-tags">
                        ${visItems.map(it => `<span class="rehab-rem-pill ${it.urgent ? "is-due" : (it.kind === "fisio" ? "is-fisio" : "is-soon")}" title="${esc(it.fullMsg)}">${esc(it.shortLabel)}</span>`).join("")}
                      </div>
                    </div>
                    ${writable ? `
                      <div class="rehab-rem-acts">
                        ${visItems.map(it => `
                          <button type="button" class="rehab-rem-act ${it.urgent ? "is-primary" : ""}" title="${esc(it.fullMsg)}" onclick="${it.kind === "fisio" ? `app.openRehabFisioModal('${esc(g.prog.id)}')` : `app.openRehabGcuLabModal('${esc(g.prog.id)}', '${it.kind}')`}">
                            ${it.kind === "fisio" ? "+ Fisio" : (it.kind === "gcu" ? "+ GCU" : "+ Lab")}
                          </button>
                        `).join("")}
                      </div>
                    ` : ""}
                  </div>
                `;
              }).join("")}
            </div>
          </div>
        ` : ""}
      </div>
    ` : "";

    const emptyQuickHtml = rState.programs.length === 0 && writable ? `
      <div class="empty-state" style="padding:26px 14px;">
        <div style="font-size:28px;margin-bottom:6px;">🦴</div>
        <strong>Belum ada pasien Program Fisioterapi &amp; Kontrol Kronis.</strong>
        <div class="muted-sm" style="margin:6px auto 12px;max-width:460px;">
          Daftarkan pasien (mis. <strong>Pak Anton — Frozen Shoulder + Pantauan Gula Darah</strong> atau orang tua/lansia lainnya) untuk mencatat sesi fisioterapi, cek GCU pekanan, uji lab bulanan, dan reminder otomatis.
        </div>
        <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">
          <button type="button" class="btn-primary" onclick="app.openRehabProgramModal(null, 'pak_anton')">⚡ Mulai Cepat: Pak Anton (5×/Pkn + GCU + Lab)</button>
          <button type="button" class="btn-secondary" onclick="app.openRehabProgramModal()">+ Tambah Pasien Lain</button>
        </div>
      </div>
    ` : (filtered.length === 0 ? `<div class="empty-state" style="padding:24px;">Tidak ada program pada filter status ini.</div>` : "");

    const cardsHtml = filtered.map(({ prog, st }) => {
      const isExpanded = rState.expandedProgramId === prog.id;
      const gcuTone = st.gcuStatus === "due" ? "#DC2626" : (st.gcuStatus === "soon" ? "#D97706" : "#059669");
      const labTone = st.labStatus === "due" ? "#DC2626" : (st.labStatus === "soon" ? "#D97706" : "#059669");
      const fisioPct = st.targetWeek > 0 ? Math.min(100, Math.round((Math.min(st.fisioTowardGcu, st.targetWeek) / st.targetWeek) * 100)) : 100;
      const lastGcuVal = st.lastGcuLog?.gulaDarah != null
        ? `${st.lastGcuLog.gulaDarah} mg/dL (${st.lastGcuLog.glucoseCondition || "GDS"})`
        : "Belum ada";

      const logsToShow = st.allLogsDesc.filter(l => rState.historyTypeFilter === "all" || l.logType === rState.historyTypeFilter);

      return `
        <div class="card-block" style="margin-bottom:12px;border-left:4px solid ${st.hasUrgentReminder ? "#DC2626" : (prog.status === "selesai" ? "#94A3B8" : "#059669")};">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;flex-wrap:wrap;">
            <div>
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                <strong style="font-size:15.5px;">${esc(prog.patientName)}</strong>
                ${prog.patientId ? `<span class="rm-id-tag">${esc(prog.patientId)}</span>` : ""}
                <span class="pill pill-hari">${esc(prog.roleLabel || "Umum")}</span>
                <span class="pill ${prog.status === "selesai" ? "pill-sembuh" : (prog.status === "pemeliharaan" ? "pill-kuning" : "pill-hijau")}">${prog.status === "selesai" ? "Selesai" : (prog.status === "pemeliharaan" ? "Pemeliharaan" : "Aktif")}</span>
              </div>
              <div class="muted-sm" style="margin-top:3px;">
                <strong>Diagnosis:</strong> ${esc(prog.diagnosis)}${prog.areaFokus ? ` (${esc(prog.areaFokus)})` : ""}
                ${prog.comorbid ? ` • <strong>Komorbid:</strong> ${esc(prog.comorbid)}` : ""}
              </div>
            </div>
            <div style="display:flex;gap:4px;flex-wrap:wrap;">
              ${writable ? `<button type="button" class="btn-sm" onclick="app.openRehabProgramModal('${esc(prog.id)}')">✏️ Edit Program</button>` : ""}
              ${admin ? `<button type="button" class="btn-sm btn-sm-danger" onclick="app.deleteRehabProgram('${esc(prog.id)}')">🗑️</button>` : ""}
            </div>
          </div>

          <div class="rehab-counter-grid" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px;margin-top:10px;">
            <div style="background:#F0FDF4;border:1px solid #BBF7D0;border-radius:10px;padding:9px 11px;">
              <div class="muted-sm" style="font-weight:700;color:#065F46;">🦴 Fisioterapi</div>
              <div style="font-size:16px;font-weight:800;margin:2px 0;">${st.fisioThisMonth}× <span style="font-size:11.5px;font-weight:600;color:#475569;">(${rState.selectedMonth === "ALL" ? "semua" : "bln ini"})</span></div>
              <div class="muted-sm">Menuju GCU: <strong>${st.targetWeek > 0 ? `${st.fisioTowardGcu}/${st.targetWeek}` : "-"}</strong> • Total: <strong>${st.fisioTotal}×</strong></div>
              ${st.targetWeek > 0 ? `<div class="progress-track" style="margin-top:5px;height:5px;"><div class="progress-fill" style="width:${fisioPct}%;${st.gcuStatus === "due" ? "background:#DC2626;" : ""}"></div></div>` : ""}
            </div>

            <div style="background:#FEFCE8;border:1px solid #FDE68A;border-radius:10px;padding:9px 11px;">
              <div class="muted-sm" style="font-weight:700;color:#92400E;">🩸 Cek GCU ${st.targetWeek > 0 ? `(Tiap ${st.targetWeek}× Fisio)` : "Berkala"}</div>
              <div style="font-size:16px;font-weight:800;margin:2px 0;">${st.gcuThisMonth}× <span style="font-size:11.5px;font-weight:600;color:#475569;">(${rState.selectedMonth === "ALL" ? "semua" : "bln ini"} • total ${st.gcuTotal}×)</span></div>
              <div class="muted-sm">Terakhir: <strong>${esc(lastGcuVal)}</strong></div>
              <div style="font-size:11px;font-weight:700;color:${gcuTone};margin-top:3px;">${esc(st.gcuMessage)}</div>
            </div>

            <div style="background:#EFF6FF;border:1px solid #BFDBFE;border-radius:10px;padding:9px 11px;">
              <div class="muted-sm" style="font-weight:700;color:#1E40AF;">🧪 Uji Lab Bulanan</div>
              <div style="font-size:16px;font-weight:800;margin:2px 0;">${st.labThisMonth}× <span style="font-size:11.5px;font-weight:600;color:#475569;">(${rState.selectedMonth === "ALL" ? "semua" : "bln ini"} • total ${st.labTotal}×)</span></div>
              <div class="muted-sm">Terakhir: <strong>${st.lastLabLog ? fmtDateIdRehab(st.lastLabLog.date) : "Belum ada"}</strong></div>
              <div style="font-size:11px;font-weight:700;color:${labTone};margin-top:3px;">${esc(st.labMessage)}</div>
            </div>
          </div>

          ${(st.vasLatest != null || st.latestFisioLog?.romProgress) ? `
            <div class="muted-sm" style="margin-top:8px;padding:6px 10px;background:#F8FAFC;border-radius:8px;">
              📈 <strong>Progres Terakhir:</strong>
              ${st.vasLatest != null ? `Nyeri VAS <strong>${st.vasFirst != null && st.vasFirst !== st.vasLatest ? `${st.vasFirst} → ${st.vasLatest}` : st.vasLatest}/10</strong>` : ""}
              ${st.latestFisioLog?.romProgress ? ` • ${esc(st.latestFisioLog.romProgress)}` : ""}
            </div>
          ` : ""}

          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:10px;">
            ${writable ? `<button type="button" class="btn-sm btn-sm-primary" onclick="app.openRehabFisioModal('${esc(prog.id)}')">🦴 + Sesi Fisio</button>` : ""}
            ${writable ? `<button type="button" class="btn-sm" style="background:#FEF3C7;color:#92400E;border-color:#FCD34D;" onclick="app.openRehabGcuLabModal('${esc(prog.id)}', 'gcu')">🩸 + Cek GCU</button>` : ""}
            ${writable ? `<button type="button" class="btn-sm" style="background:#DBEAFE;color:#1E40AF;border-color:#93C5FD;" onclick="app.openRehabGcuLabModal('${esc(prog.id)}', 'lab')">🧪 + Uji Lab</button>` : ""}
            <button type="button" class="btn-sm btn-sm-wa" onclick="app.openRehabWaPreview('${esc(prog.id)}')">📤 Laporan WA</button>
            <button type="button" class="btn-sm" onclick="app.downloadRehabIcs('${esc(prog.id)}')">📅 Alarm HP (.ics)</button>
            <button type="button" class="btn-sm" onclick="app.toggleRehabHistory('${esc(prog.id)}')">${isExpanded ? "▲ Tutup Riwayat" : `📋 Riwayat (${st.allLogsDesc.length})`}</button>
          </div>

          ${isExpanded ? `
            <div style="margin-top:12px;border-top:1px dashed #CBD5E1;padding-top:10px;">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:8px;">
                <div class="filter-chips" style="margin:0;">
                  <button type="button" class="chip ${rState.historyTypeFilter === "all" ? "active" : ""}" onclick="app.setRehabHistoryFilter('all')">Semua (${st.allLogsDesc.length})</button>
                  <button type="button" class="chip ${rState.historyTypeFilter === "fisio" ? "active" : ""}" onclick="app.setRehabHistoryFilter('fisio')">🦴 Fisio (${st.fisioTotal})</button>
                  <button type="button" class="chip ${rState.historyTypeFilter === "gcu" ? "active" : ""}" onclick="app.setRehabHistoryFilter('gcu')">🩸 GCU (${st.gcuTotal})</button>
                  <button type="button" class="chip ${rState.historyTypeFilter === "lab" ? "active" : ""}" onclick="app.setRehabHistoryFilter('lab')">🧪 Lab (${st.labTotal})</button>
                </div>
                <button type="button" class="btn-sm" onclick="app.exportRehabCsv('${esc(prog.id)}')">📊 Excel (CSV)</button>
              </div>
              ${logsToShow.length === 0 ? `<div class="muted-sm" style="padding:10px 0;">Belum ada riwayat pada filter ini.</div>` : `
                <div style="display:flex;flex-direction:column;gap:6px;max-height:340px;overflow-y:auto;">
                  ${logsToShow.map(l => {
                    const icon = l.logType === "fisio" ? "🦴 Fisioterapi" : (l.logType === "gcu" ? "🩸 Cek GCU" : "🧪 Uji Lab");
                    let detail = "";
                    if (l.logType === "fisio") {
                      const bits = [];
                      if (l.modalities?.length) bits.push(`Tindakan: ${l.modalities.join(", ")}`);
                      if (l.vasPain != null) bits.push(`Nyeri VAS: ${l.vasPain}/10`);
                      if (l.romProgress) bits.push(`Progres: ${l.romProgress}`);
                      if (l.sistolik && l.diastolik) bits.push(`TD: ${l.sistolik}/${l.diastolik}`);
                      if (l.homework) bits.push(`PR: ${l.homework}`);
                      detail = bits.join(" • ");
                    } else if (l.logType === "gcu") {
                      const bits = [];
                      if (l.gulaDarah != null) {
                        const gc = classifyGlucoseReading(l.gulaDarah, l.glucoseCondition || "GDS");
                        bits.push(`Gula Darah (${l.glucoseCondition || "GDS"}): ${l.gulaDarah} mg/dL [${gc.label}]`);
                      }
                      if (l.asamUrat != null) bits.push(`Asam Urat: ${l.asamUrat} mg/dL`);
                      if (l.kolesterol != null) bits.push(`Kolesterol: ${l.kolesterol} mg/dL`);
                      if (l.sistolik && l.diastolik) bits.push(`TD: ${l.sistolik}/${l.diastolik}`);
                      detail = bits.join(" • ");
                    } else {
                      const bits = [];
                      if (l.labFacility) bits.push(`Lab: ${l.labFacility}`);
                      if (l.gdp != null) bits.push(`GDP: ${l.gdp}`);
                      if (l.g2pp != null) bits.push(`G2PP: ${l.g2pp}`);
                      if (l.hba1c != null) bits.push(`HbA1c: ${l.hba1c}%`);
                      if (l.kolesterolTotal != null) bits.push(`Kol: ${l.kolesterolTotal}`);
                      if (l.trigliserida != null) bits.push(`TG: ${l.trigliserida}`);
                      if (l.labSummary) bits.push(l.labSummary);
                      if (l.doctorAdvice) bits.push(`Dokter: ${l.doctorAdvice}`);
                      detail = bits.join(" • ");
                    }
                    return `
                      <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:8px;padding:8px 10px;font-size:12px;">
                        <div style="display:flex;justify-content:space-between;gap:6px;flex-wrap:wrap;">
                          <strong>${icon} • ${esc(fmtDateIdRehab(l.date))}${l.time ? ` (${esc(l.time)})` : ""}</strong>
                          <div style="display:flex;gap:4px;align-items:center;">
                            <span class="muted-sm">${esc(l.petugas || "-")}</span>
                            ${writable ? `<button type="button" class="btn-sm" style="padding:2px 6px;font-size:11px;" onclick="${l.logType === "fisio" ? `app.openRehabFisioModal('${esc(prog.id)}', '${esc(l.id)}')` : `app.openRehabGcuLabModal('${esc(prog.id)}', '${l.logType}', '${esc(l.id)}')`}">✏️</button>` : ""}
                            ${admin ? `<button type="button" class="btn-sm btn-sm-danger" style="padding:2px 6px;font-size:11px;" onclick="app.deleteRehabLog('${esc(l.id)}')">🗑️</button>` : ""}
                          </div>
                        </div>
                        <div style="margin-top:3px;color:#334155;">${esc(detail || "-")}</div>
                        ${l.notes ? `<div class="muted-sm" style="margin-top:2px;">📝 ${esc(l.notes)}</div>` : ""}
                      </div>
                    `;
                  }).join("")}
                </div>
              `}
            </div>
          ` : ""}
        </div>
      `;
    }).join("");

    const tgActive = Boolean(rState.notifySettings?.telegramEnabled && rState.notifySettings?.telegramBotToken && rState.notifySettings?.telegramChatId);

    container.innerHTML = `
      <div class="card-block" style="margin-bottom:12px;">
        <div class="imt-top-bar">
          <div>
            <h2 style="font-size:17px;margin:0;">🦴 Program Fisioterapi &amp; Kontrol Kronis (GCU / Uji Lab)</h2>
            <p class="muted-sm" style="margin:2px 0 0;">Cek GCU otomatis menyala &amp; kirim pengingat ke <strong>HP Admin</strong> setiap target sesi fisioterapi tercapai (mis. tiap 5× sesi)</p>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            ${writable ? `<button type="button" class="btn-primary" onclick="app.openRehabProgramModal()">+ Tambah Pasien Program</button>` : ""}
            ${admin ? `<button type="button" class="btn-secondary" onclick="app.openRehabNotifyModal()">⚙️ Notif HP Admin ${tgActive ? `<span style="color:#059669;font-weight:800;">● Aktif</span>` : ""}</button>` : ""}
            <button type="button" class="btn-secondary" onclick="app.exportRehabCsv('')">📊 Ekspor Semua (CSV)</button>
          </div>
        </div>

        <div class="imt-kpi-grid">
          <div class="imt-kpi-card">
            <div class="imt-kpi-lbl">Program Aktif</div>
            <div class="imt-kpi-val">${activeCount}</div>
            <div class="imt-kpi-sub">Total terdaftar: ${rState.programs.length}</div>
          </div>
          <div class="imt-kpi-card ${dueCount > 0 ? "is-flag" : "is-normal"}">
            <div class="imt-kpi-lbl">🔔 Jatuh Tempo GCU / Lab</div>
            <div class="imt-kpi-val">${dueCount}</div>
            <div class="imt-kpi-sub">${dueCount > 0 ? "Segera cek / jadwalkan" : "Semua tepat waktu"}</div>
          </div>
          <div class="imt-kpi-card is-normal">
            <div class="imt-kpi-lbl">🦴 Sesi Fisioterapi</div>
            <div class="imt-kpi-val">${totalFisioMonth}×</div>
            <div class="imt-kpi-sub">${esc(fmtMonthLabelRehab(rState.selectedMonth))}</div>
          </div>
          <div class="imt-kpi-card">
            <div class="imt-kpi-lbl">🩸 GCU &amp; 🧪 Uji Lab</div>
            <div class="imt-kpi-val">${totalGcuLabMonth}×</div>
            <div class="imt-kpi-sub">${esc(fmtMonthLabelRehab(rState.selectedMonth))}</div>
          </div>
        </div>

        <div class="imt-filter-row" style="margin-top:10px;">
          <select class="select-input imt-sel" onchange="app.selectRehabMonth(this.value)">
            ${months.map(m => `<option value="${esc(m)}" ${m === rState.selectedMonth ? "selected" : ""}>${esc(fmtMonthLabelRehab(m))}</option>`).join("")}
          </select>
          <div class="filter-chips" style="margin:0;">
            <button type="button" class="chip ${rState.filterStatus === "aktif" ? "active" : ""}" onclick="app.setRehabStatusFilter('aktif')">Aktif (${activeCount})</button>
            <button type="button" class="chip ${rState.filterStatus === "semua" ? "active" : ""}" onclick="app.setRehabStatusFilter('semua')">Semua (${rState.programs.length})</button>
            <button type="button" class="chip ${rState.filterStatus === "selesai" ? "active" : ""}" onclick="app.setRehabStatusFilter('selesai')">Selesai</button>
          </div>
        </div>
      </div>

      ${alertsHtml}
      ${emptyQuickHtml}
      ${cardsHtml}
    `;
  }

  // ==================== MODAL 1: PROGRAM PASIEN ====================
  function openProgramModal(programId = null, presetKey = null) {
    if (!canWriteClinical()) {
      showToast("⚠️ Hanya Admin/Petugas yang dapat mengelola Program Fisioterapi.");
      return;
    }
    const prog = programId ? rState.programs.find(p => p.id === programId) : null;
    rState.editingProgramId = prog ? prog.id : null;

    document.getElementById("rpModalTitle").textContent = prog ? "✏️ Edit Program Fisioterapi & Kronis" : "🦴 Daftar Program Fisioterapi / Kronis Baru";
    document.getElementById("rpRmSearch").value = "";
    document.getElementById("rpRmResults").classList.add("hidden");
    document.getElementById("rpPatientId").value = prog ? (prog.patientId || "") : "";
    document.getElementById("rpPatientName").value = prog ? prog.patientName : (presetKey === "pak_anton" ? "Pak Anton" : "");
    document.getElementById("rpRoleLabel").value = prog ? (prog.roleLabel || "Wakil Pengasuh") : (presetKey === "pak_anton" ? "Wakil Pengasuh" : "Orang Tua / Lansia");
    document.getElementById("rpDiagnosis").value = prog ? prog.diagnosis : (presetKey === "pak_anton" ? "Frozen Shoulder" : "");
    document.getElementById("rpAreaFokus").value = prog ? (prog.areaFokus || "") : (presetKey === "pak_anton" ? "Bahu" : "");
    document.getElementById("rpComorbid").value = prog ? (prog.comorbid || "") : (presetKey === "pak_anton" ? "Riwayat Gula Darah Tinggi (DM)" : "");
    document.getElementById("rpTargetFisio").value = prog ? String(prog.targetFisioPerWeek ?? 5) : "5";
    document.getElementById("rpGcuInterval").value = prog ? String(prog.gcuIntervalDays ?? 7) : "7";
    document.getElementById("rpGcuDay").value = prog ? (prog.gcuPreferredDay || "Jumat") : "Jumat";
    document.getElementById("rpLabDueDay").value = prog ? String(prog.labMonthlyDueDay ?? 25) : "25";
    document.getElementById("rpWaliHp").value = prog ? (prog.waliHp || "") : "";
    document.getElementById("rpStatus").value = prog ? (prog.status || "aktif") : "aktif";
    document.getElementById("rpStartDate").value = prog ? prog.startDate : getState().todayIso;
    document.getElementById("rpNotes").value = prog ? (prog.notes || "") : "";

    document.getElementById("modalRehabProgram").classList.remove("hidden");
  }

  function searchRmForRehab(query) {
    const box = document.getElementById("rpRmResults");
    const q = String(query || "").trim().toLowerCase();
    if (!box) return;
    if (q.length < 2) {
      box.classList.add("hidden");
      box.innerHTML = "";
      return;
    }
    const hits = (getAllRekamMedisPatients() || []).filter(p =>
      (p.name || "").toLowerCase().includes(q) ||
      (p.id || "").toLowerCase().includes(q) ||
      (p.biodata?.namaLengkap || "").toLowerCase().includes(q)
    ).slice(0, 8);
    if (!hits.length) {
      box.innerHTML = `<div class="muted-sm" style="padding:7px;">Tidak ada di Direktori RM — ketik nama manual di bawah (cocok untuk pasien orang tua / eksternal).</div>`;
      box.classList.remove("hidden");
      return;
    }
    box.innerHTML = hits.map(p => `
      <button type="button" class="rm-search-item" onclick="app.pickRehabRmPatient('${esc(p.id)}')">
        <div><strong>${esc(p.name)}</strong> <span class="rm-id-tag">${esc(p.id)}</span></div>
        <div class="muted-sm">${esc(p.pondokRole || p.group || "")} • ${esc(p.divisi || "")}</div>
      </button>
    `).join("");
    box.classList.remove("hidden");
  }

  function pickRmPatient(patientId) {
    const p = (getAllRekamMedisPatients() || []).find(x => x.id === patientId);
    if (!p) return;
    document.getElementById("rpPatientId").value = p.id;
    document.getElementById("rpPatientName").value = p.name;
    const roleSel = document.getElementById("rpRoleLabel");
    if (roleSel && p.pondokRole && Array.from(roleSel.options).some(o => o.value === p.pondokRole)) {
      roleSel.value = p.pondokRole;
    }
    if (p.biodata?.noHp || p.biodata?.waliHp) {
      document.getElementById("rpWaliHp").value = p.biodata.noHp || p.biodata.waliHp;
    }
    if (p.riwayatKronis && !document.getElementById("rpComorbid").value.trim()) {
      document.getElementById("rpComorbid").value = p.riwayatKronis;
    }
    document.getElementById("rpRmResults").classList.add("hidden");
    document.getElementById("rpRmSearch").value = "";
    showToast(`✅ Data RM ${p.name} (${p.id}) ditautkan!`);
  }

  async function submitProgram(e) {
    e.preventDefault();
    if (!canWriteClinical() || rState.saving) return;
    rState.saving = true;
    const btn = document.getElementById("btnSaveRehabProgram");
    if (btn) btn.disabled = true;

    try {
      let patientId = (document.getElementById("rpPatientId").value || "").trim().slice(0, 64);
      const patientName = (document.getElementById("rpPatientName").value || "").trim().slice(0, 120);
      // Auto-link unique exact RM match so patient's rehab records always appear in Rekam Medis!
      if (!patientId && patientName) {
        const norm = s => String(s || "").toLowerCase().replace(/\([^)]*\)/g, "").replace(/[^a-z0-9]/g, "");
        const nq = norm(patientName);
        const hits = (getAllRekamMedisPatients() || []).filter(p => norm(p.name) === nq || norm(p.biodata?.namaLengkap) === nq);
        if (hits.length === 1) patientId = hits[0].id.slice(0, 64);
      }
      const roleLabel = (document.getElementById("rpRoleLabel").value || "Umum").trim().slice(0, 60);
      const diagnosis = (document.getElementById("rpDiagnosis").value || "").trim().slice(0, 200);
      const areaFokus = (document.getElementById("rpAreaFokus").value || "").trim().slice(0, 120);
      const comorbid = (document.getElementById("rpComorbid").value || "").trim().slice(0, 250);
      const targetFisioPerWeek = parseIntRehab(document.getElementById("rpTargetFisio").value) ?? 0;
      const gcuIntervalDays = parseIntRehab(document.getElementById("rpGcuInterval").value) ?? 0;
      const gcuPreferredDay = (document.getElementById("rpGcuDay").value || "").trim().slice(0, 20);
      const labMonthlyDueDay = parseIntRehab(document.getElementById("rpLabDueDay").value) ?? 0;
      const waliHp = (document.getElementById("rpWaliHp").value || "").trim().slice(0, 30);
      const status = document.getElementById("rpStatus").value || "aktif";
      const startDate = document.getElementById("rpStartDate").value || getState().todayIso;
      const notes = (document.getElementById("rpNotes").value || "").trim().slice(0, 500);

      if (!patientName || !diagnosis) throw new Error("Nama pasien dan Diagnosis utama wajib diisi.");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) throw new Error("Tanggal mulai tidak valid.");
      if (!Number.isInteger(targetFisioPerWeek) || targetFisioPerWeek < 0 || targetFisioPerWeek > 14) throw new Error("Target fisioterapi/pekan harus 0–14.");
      if (!Number.isInteger(gcuIntervalDays) || gcuIntervalDays < 0 || gcuIntervalDays > 90) throw new Error("Interval reminder GCU harus 0–90 hari.");
      if (!Number.isInteger(labMonthlyDueDay) || labMonthlyDueDay < 0 || labMonthlyDueDay > 31) throw new Error("Tanggal pengingat Uji Lab harus 0–31.");

      const existing = rState.editingProgramId ? rState.programs.find(p => p.id === rState.editingProgramId) : null;
      const id = existing ? existing.id : slugId("rehab");
      const email = getState().profile?.email || "petugas@gsm";

      const payload = {
        id, patientId, patientName, roleLabel, diagnosis, comorbid, areaFokus,
        targetFisioPerWeek, gcuIntervalDays, gcuPreferredDay, labMonthlyDueDay,
        waliHp, status, startDate, notes,
        createdBy: existing?.createdBy || email,
        updatedAt: new Date().toISOString(),
        updatedBy: email
      };

      await setDoc(doc(db, "rehabPrograms", id), payload);
      if (typeof writeAuditLog === "function") {
        writeAuditLog({
          entity: "rehabProgram",
          docId: id,
          action: existing ? "update" : "create",
          summary: `${existing ? "Ubah" : "Buat"} program fisioterapi ${patientName} (${diagnosis}, target ${targetFisioPerWeek}×/pkn, GCU ${gcuIntervalDays}hr, Lab tgl ${labMonthlyDueDay})`,
          before: existing ? { diagnosis: existing.diagnosis, targetFisioPerWeek: existing.targetFisioPerWeek, status: existing.status } : null,
          after: { diagnosis, targetFisioPerWeek, gcuIntervalDays, labMonthlyDueDay, status }
        });
      }
      closeModal("modalRehabProgram");
      showToast(`✅ Program ${patientName} tersimpan ke Cloud!`);
    } catch (err) {
      console.error("Save rehab program error:", err);
      showToast("❌ Gagal menyimpan program: " + err.message);
    } finally {
      rState.saving = false;
      if (btn) btn.disabled = false;
    }
  }

  async function deleteProgram(programId) {
    if (!isAdmin()) return;
    const prog = rState.programs.find(p => p.id === programId);
    if (!prog) return;
    const progLogs = rState.logs.filter(l => l.programId === programId);
    if (!confirm(`Hapus Program "${prog.patientName}" beserta ${progLogs.length} riwayat sesi/GCU/Lab-nya dari Cloud?`)) return;
    try {
      const refs = [doc(db, "rehabPrograms", programId), ...progLogs.map(l => doc(db, "rehabLogs", l.id))];
      for (let i = 0; i < refs.length; i += 400) {
        const batch = writeBatch(db);
        refs.slice(i, i + 400).forEach(r => batch.delete(r));
        await batch.commit();
      }
      if (typeof writeAuditLog === "function") {
        writeAuditLog({
          entity: "rehabProgram",
          docId: programId,
          action: "delete",
          summary: `Hapus program fisioterapi ${prog.patientName} (+${progLogs.length} log)`,
          before: { patientName: prog.patientName, diagnosis: prog.diagnosis },
          after: null
        });
      }
      showToast("🗑️ Program & riwayat fisioterapi dihapus.");
    } catch (err) {
      showToast("❌ Gagal menghapus: " + err.message);
    }
  }

  // ==================== MODAL 2: INPUT SESI FISIOTERAPI ====================
  function renderModalityChips() {
    const wrap = document.getElementById("rfModalityChips");
    if (!wrap) return;
    wrap.innerHTML = REHAB_MODALITIES.map(m => {
      const active = rState.selectedModalities.includes(m);
      return `<button type="button" class="qtag-chip ${active ? "active" : ""}" onclick="app.toggleRehabModality('${esc(m)}')">${active ? "✓ " : "+ "}${esc(m)}</button>`;
    }).join("");
  }

  function toggleModality(mod) {
    const idx = rState.selectedModalities.indexOf(mod);
    if (idx >= 0) rState.selectedModalities.splice(idx, 1);
    else rState.selectedModalities.push(mod);
    renderModalityChips();
  }

  function pickRomPreset(txt) {
    const el = document.getElementById("rfRomProgress");
    if (el) el.value = txt;
  }

  function openFisioModal(programId, editLogId = null) {
    if (!canWriteClinical()) return;
    const prog = rState.programs.find(p => p.id === programId);
    if (!prog) return;
    const log = editLogId ? rState.logs.find(l => l.id === editLogId) : null;
    rState.editingLogId = log ? log.id : null;
    rState.selectedModalities = log?.modalities ? [...log.modalities] : ["Stretching / Latihan ROM"];

    const st = computeProgramStatsAndReminders(prog, rState.logs, getState().todayIso, getState().todayIso.slice(0, 7));
    document.getElementById("rfProgramId").value = prog.id;
    document.getElementById("rfModalTitle").textContent = log ? `✏️ Edit Sesi Fisioterapi — ${prog.patientName}` : `🦴 Catat Sesi Fisioterapi — ${prog.patientName}`;
    document.getElementById("rfModalSub").textContent = `${prog.diagnosis} • Pekan ini: ${st.fisioThisWeek}/${st.targetWeek || "-"} • Total kumulatif: ${st.fisioTotal} sesi`;
    document.getElementById("rfDate").value = log ? log.date : getState().todayIso;
    document.getElementById("rfTime").value = log ? (log.time || nowTimeRehab()) : nowTimeRehab();
    document.getElementById("rfVasPain").value = log && log.vasPain != null ? String(log.vasPain) : "";
    document.getElementById("rfRomProgress").value = log ? (log.romProgress || "") : "";
    document.getElementById("rfSistolik").value = log && log.sistolik != null ? String(log.sistolik) : "";
    document.getElementById("rfDiastolik").value = log && log.diastolik != null ? String(log.diastolik) : "";
    document.getElementById("rfNadi").value = log && log.nadi != null ? String(log.nadi) : "";
    document.getElementById("rfHomework").value = log ? (log.homework || "") : "";
    document.getElementById("rfNotes").value = log ? (log.notes || "") : "";

    renderModalityChips();
    const romWrap = document.getElementById("rfRomChips");
    if (romWrap) {
      romWrap.innerHTML = REHAB_ROM_PRESETS.map(t => `<button type="button" class="qtag-chip" onclick="app.pickRehabRomPreset('${esc(t)}')">${esc(t)}</button>`).join("");
    }
    document.getElementById("modalRehabFisio").classList.remove("hidden");
  }

  async function submitFisio(e) {
    e.preventDefault();
    if (!canWriteClinical() || rState.saving) return;
    rState.saving = true;
    const btn = document.getElementById("btnSaveRehabFisio");
    if (btn) btn.disabled = true;

    try {
      const programId = document.getElementById("rfProgramId").value;
      const prog = rState.programs.find(p => p.id === programId);
      if (!prog) throw new Error("Program pasien tidak ditemukan.");

      const date = document.getElementById("rfDate").value || getState().todayIso;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("Format tanggal tidak valid.");
      const time = (document.getElementById("rfTime").value || nowTimeRehab()).slice(0, 20);
      const vasPain = parseIntRehab(document.getElementById("rfVasPain").value);
      const sistolik = parseIntRehab(document.getElementById("rfSistolik").value);
      const diastolik = parseIntRehab(document.getElementById("rfDiastolik").value);
      const nadi = parseIntRehab(document.getElementById("rfNadi").value);

      if (vasPain != null && (!Number.isInteger(vasPain) || vasPain < 0 || vasPain > 10)) throw new Error("Skala Nyeri (VAS) wajib angka bulat 0–10.");
      if ((sistolik != null && diastolik == null) || (sistolik == null && diastolik != null)) throw new Error("Tensi wajib diisi lengkap (Sistolik & Diastolik).");
      if (sistolik != null && (!Number.isInteger(sistolik) || sistolik < 40 || sistolik > 300)) throw new Error("Sistolik harus 40–300 mmHg.");
      if (diastolik != null && (!Number.isInteger(diastolik) || diastolik < 20 || diastolik > 200)) throw new Error("Diastolik harus 20–200 mmHg.");
      if (sistolik != null && diastolik != null && sistolik <= diastolik) throw new Error(`Tensi terbalik (${sistolik}/${diastolik}): Sistolik wajib lebih besar dari Diastolik.`);
      if (nadi != null && (!Number.isInteger(nadi) || nadi < 20 || nadi > 250)) throw new Error("Nadi harus 20–250 bpm.");

      const romProgress = (document.getElementById("rfRomProgress").value || "").trim().slice(0, 300);
      const homework = (document.getElementById("rfHomework").value || "").trim().slice(0, 300);
      const notes = (document.getElementById("rfNotes").value || "").trim().slice(0, 500);
      const existing = rState.editingLogId ? rState.logs.find(l => l.id === rState.editingLogId) : null;
      const id = existing ? existing.id : slugId("rfis");
      const email = getState().profile?.email || "petugas@gsm";

      const payload = {
        id, programId: prog.id, patientId: prog.patientId || "", patientName: prog.patientName,
        logType: "fisio", date, monthId: date.slice(0, 7), time,
        petugas: (getState().profile?.name || "Tim GSM").slice(0, 100),
        modalities: rState.selectedModalities.slice(0, 15),
        vasPain, romProgress, sistolik, diastolik, nadi, homework, notes,
        createdBy: existing?.createdBy || email,
        updatedAt: new Date().toISOString(),
        updatedBy: email
      };

      // Check GCU milestone BEFORE saving so we detect exact crossing (e.g. 4->5, 9->10, etc.)
      const prevFisioTotal = rState.logs.filter(l => l.programId === prog.id && l.logType === "fisio").length;
      const gcuTotal = rState.logs.filter(l => l.programId === prog.id && l.logType === "gcu").length;
      const targetFisio = Number(prog.targetFisioPerWeek) || 0;
      const gcuEnabled = (Number(prog.gcuIntervalDays) || 0) > 0;
      const newFisioTotal = existing ? prevFisioTotal : prevFisioTotal + 1;
      const nextMilestone = (gcuTotal + 1) * targetFisio;
      const milestoneHit = !existing && prog.status !== "selesai" && targetFisio > 0 && gcuEnabled &&
        newFisioTotal >= nextMilestone && (prevFisioTotal < nextMilestone || newFisioTotal % targetFisio === 0);

      await setDoc(doc(db, "rehabLogs", id), payload);
      if (typeof writeAuditLog === "function") {
        writeAuditLog({
          entity: "rehabLog",
          docId: id,
          action: existing ? "update" : "create",
          summary: `${existing ? "Ubah" : "Catat"} sesi Fisioterapi ${prog.patientName} (${date}, VAS ${vasPain ?? "-"}/10)`,
          before: existing ? { vasPain: existing.vasPain, romProgress: existing.romProgress } : null,
          after: { vasPain, romProgress, modalities: payload.modalities }
        });
      }
      rState.selectedMonth = payload.monthId;
      closeModal("modalRehabFisio");
      showToast(`✅ Sesi Fisioterapi ${prog.patientName} tersimpan!`);

      if (milestoneHit) {
        const gcuIndex = Math.max(gcuTotal + 1, Math.floor(newFisioTotal / targetFisio));
        const alertMsg = [
          `🔔 PENGINGAT CEK GCU — TARGET FISIO TERCAPAI!`,
          ``,
          `Pasien: ${prog.patientName}${prog.patientId ? ` (${prog.patientId})` : ""}`,
          `Diagnosis: ${prog.diagnosis}${prog.comorbid ? ` • Komorbid: ${prog.comorbid}` : ""}`,
          `Progres Fisio: ${newFisioTotal} sesi (Target tiap ${targetFisio}× tercapai!)`,
          `Jadwal GCU: Wajib Cek GCU ke-${gcuIndex} (sudah GCU: ${gcuTotal}×)`,
          `Tanggal Sesi: ${fmtDateIdRehab(date)} • Petugas: ${payload.petugas}`,
          ``,
          `Segera lakukan Cek GCU & input di GSM Workspace:`,
          `https://gsmapp-f1c14.web.app`
        ].join("\n");

        const tgHtmlText = [
          `🔔 <b>PENGINGAT CEK GCU — TARGET FISIO TERCAPAI!</b>`,
          `━━━━━━━━━━━━━━━━━━━━`,
          `👤 <b>Pasien:</b> ${escTgHtml(prog.patientName)}${prog.patientId ? ` (<code>${escTgHtml(prog.patientId)}</code>)` : ""}`,
          `🩺 <b>Diagnosis:</b> ${escTgHtml(prog.diagnosis)}${prog.comorbid ? ` • <i>${escTgHtml(prog.comorbid)}</i>` : ""}`,
          `🦴 <b>Progres Fisio:</b> <b>${newFisioTotal} sesi</b> (Target tiap ${targetFisio}× tercapai ✅)`,
          `🩸 <b>Jadwal GCU:</b> <b>Wajib Cek GCU ke-${gcuIndex}</b> <i>(sudah GCU: ${gcuTotal}×)</i>`,
          `📅 <b>Sesi Terakhir:</b> ${escTgHtml(fmtDateIdRehab(date))} • Petugas: ${escTgHtml(payload.petugas)}`,
          `━━━━━━━━━━━━━━━━━━━━`,
          `<i>Ketuk tombol di bawah untuk langsung input GCU atau teruskan ke WA Tim:</i>`
        ].join("\n");

        const appBase = "https://gsmapp-f1c14.web.app";
        const patientWa = normalizeWaPhoneRehab(prog.waliHp || "");
        const row2Btns = [];
        if (patientWa) {
          const patientGreeting = `Assalamu'alaikum Wr. Wb. Menginfokan untuk ${prog.patientName}, sesi fisioterapi sudah mencapai target ${newFisioTotal}× sesi sehingga saatnya penjadwalan Cek GCU ke-${gcuIndex} bersama Tim Griya Sehat Maryam 🌿`;
          row2Btns.push({ text: "💬 WA Pasien / Wali", url: `https://wa.me/${patientWa}?text=${encodeURIComponent(patientGreeting)}` });
        }
        row2Btns.push({ text: "📤 Teruskan ke WA Tim", url: `https://wa.me/?text=${encodeURIComponent(alertMsg)}` });
        if (!patientWa) {
          row2Btns.push({ text: "📁 Rekam Medis", url: `${appBase}/?tab=cppt` });
        }

        const inlineKeyboard = [
          [{ text: "🩸 Buka GSM & Input Cek GCU", url: `${appBase}/?tab=rehab` }],
          row2Btns
        ];

        let tgRes = { ok: false, skipped: true, reason: "Telegram belum diaktifkan" };
        if (rState.notifySettings?.telegramEnabled && rState.notifySettings?.telegramBotToken && rState.notifySettings?.telegramChatId) {
          tgRes = await sendTelegramMessage(tgHtmlText, { parseMode: "HTML", inlineKeyboard });
        }

        const alertId = slugId("ralert");
        rState.seenAlertIds.add(alertId);
        try {
          await setDoc(doc(db, "rehabAlerts", alertId), {
            id: alertId,
            programId: prog.id,
            patientName: prog.patientName,
            patientId: prog.patientId || "",
            fisioTotal: newFisioTotal,
            targetFisio,
            gcuIndex,
            date,
            petugas: payload.petugas,
            message: alertMsg.slice(0, 1000),
            telegramSent: Boolean(tgRes.ok),
            createdAt: new Date().toISOString(),
            createdBy: email
          });
        } catch (alertErr) {
          console.warn("Save rehabAlert skipped:", alertErr?.message);
        }

        firePwaNotification(
          `🔔 Target Fisio Tercapai — ${prog.patientName}`,
          `Sesi ke-${newFisioTotal} (target ${targetFisio}×) tercapai! Wajib Cek GCU ke-${gcuIndex}.`
        );

        openMilestoneAlertModal({
          programId: prog.id,
          patientName: prog.patientName,
          fisioTotal: newFisioTotal,
          targetFisio,
          gcuIndex,
          gcuTotal,
          alertMsg,
          tgRes
        });
      }
    } catch (err) {
      console.error("Save fisio error:", err);
      showToast("❌ Gagal menyimpan fisioterapi: " + err.message);
    } finally {
      rState.saving = false;
      if (btn) btn.disabled = false;
    }
  }

  // ==================== MODAL 3: INPUT CEK GCU PEKANAN / UJI LAB BULANAN ====================
  function switchGcuLabMode(mode) {
    rState.gcuLabMode = mode === "lab" ? "lab" : "gcu";
    document.getElementById("btnRehabModeGcu")?.classList.toggle("active", rState.gcuLabMode === "gcu");
    document.getElementById("btnRehabModeLab")?.classList.toggle("active", rState.gcuLabMode === "lab");
    document.getElementById("rehabGcuFields")?.classList.toggle("hidden", rState.gcuLabMode !== "gcu");
    document.getElementById("rehabLabFields")?.classList.toggle("hidden", rState.gcuLabMode !== "lab");
    updateGcuLivePreview();
  }

  function updateGcuLivePreview() {
    const box = document.getElementById("rgLivePreview");
    if (!box) return;
    if (rState.gcuLabMode !== "gcu") {
      box.innerHTML = "";
      return;
    }
    const gd = parseDecRehab(document.getElementById("rgGulaDarah").value);
    const cond = document.getElementById("rgGlucoseCond").value || "GDS";
    if (gd == null || !Number.isFinite(gd)) {
      box.innerHTML = "";
      return;
    }
    const cls = classifyGlucoseReading(gd, cond);
    const bg = cls.tone === "danger" ? "#FEF2F2" : (cls.tone === "warn" ? "#FFFBEB" : "#F0FDF4");
    const bd = cls.tone === "danger" ? "#FECACA" : (cls.tone === "warn" ? "#FDE68A" : "#BBF7D0");
    box.innerHTML = `<div style="background:${bg};border:1px solid ${bd};border-radius:8px;padding:7px 10px;font-size:12px;">🩸 <strong>Gula Darah (${esc(cond)}): ${gd} mg/dL — ${esc(cls.label)}</strong></div>`;
  }

  function openGcuLabModal(programId, mode = "gcu", editLogId = null) {
    if (!canWriteClinical()) return;
    const prog = rState.programs.find(p => p.id === programId);
    if (!prog) return;
    const log = editLogId ? rState.logs.find(l => l.id === editLogId) : null;
    rState.editingLogId = log ? log.id : null;
    const actualMode = log ? log.logType : (mode === "lab" ? "lab" : "gcu");

    document.getElementById("rgProgramId").value = prog.id;
    document.getElementById("rgModalTitle").textContent = log
      ? `✏️ Edit ${actualMode === "lab" ? "Uji Lab" : "Cek GCU"} — ${prog.patientName}`
      : `🩸 Input Cek GCU / Uji Lab — ${prog.patientName}`;
    document.getElementById("rgModalSub").textContent = `${prog.diagnosis}${prog.comorbid ? ` • ${prog.comorbid}` : ""}`;
    document.getElementById("rgDate").value = log ? log.date : getState().todayIso;
    document.getElementById("rgTime").value = log ? (log.time || nowTimeRehab()) : nowTimeRehab();

    // Mode toggle locked when editing an existing log (logType immutable in rules)
    document.getElementById("rgModeToggleWrap")?.classList.toggle("hidden", Boolean(log));

    // GCU fields
    document.getElementById("rgGlucoseCond").value = log?.glucoseCondition || "GDS";
    document.getElementById("rgGulaDarah").value = log && log.gulaDarah != null ? String(log.gulaDarah) : "";
    document.getElementById("rgAsamUrat").value = log && log.asamUrat != null ? String(log.asamUrat) : "";
    document.getElementById("rgKolesterol").value = log && log.kolesterol != null ? String(log.kolesterol) : "";
    document.getElementById("rgSistolik").value = log && log.sistolik != null ? String(log.sistolik) : "";
    document.getElementById("rgDiastolik").value = log && log.diastolik != null ? String(log.diastolik) : "";

    // Lab fields
    document.getElementById("rlFacility").value = log ? (log.labFacility || "") : "";
    document.getElementById("rlGdp").value = log && log.gdp != null ? String(log.gdp) : "";
    document.getElementById("rlG2pp").value = log && log.g2pp != null ? String(log.g2pp) : "";
    document.getElementById("rlHba1c").value = log && log.hba1c != null ? String(log.hba1c) : "";
    document.getElementById("rlKolTotal").value = log && log.kolesterolTotal != null ? String(log.kolesterolTotal) : "";
    document.getElementById("rlTrigliserida").value = log && log.trigliserida != null ? String(log.trigliserida) : "";
    document.getElementById("rlSummary").value = log ? (log.labSummary || "") : "";
    document.getElementById("rlDoctorAdvice").value = log ? (log.doctorAdvice || "") : "";
    document.getElementById("rgNotes").value = log ? (log.notes || "") : "";

    switchGcuLabMode(actualMode);
    document.getElementById("modalRehabGcuLab").classList.remove("hidden");
  }

  async function submitGcuLab(e) {
    e.preventDefault();
    if (!canWriteClinical() || rState.saving) return;
    rState.saving = true;
    const btn = document.getElementById("btnSaveRehabGcuLab");
    if (btn) btn.disabled = true;

    try {
      const programId = document.getElementById("rgProgramId").value;
      const prog = rState.programs.find(p => p.id === programId);
      if (!prog) throw new Error("Program pasien tidak ditemukan.");

      const date = document.getElementById("rgDate").value || getState().todayIso;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("Format tanggal tidak valid.");
      const time = (document.getElementById("rgTime").value || nowTimeRehab()).slice(0, 20);
      const notes = (document.getElementById("rgNotes").value || "").trim().slice(0, 500);
      const existing = rState.editingLogId ? rState.logs.find(l => l.id === rState.editingLogId) : null;
      const logType = existing ? existing.logType : rState.gcuLabMode;
      const id = existing ? existing.id : slugId(logType === "lab" ? "rlab" : "rgcu");
      const email = getState().profile?.email || "petugas@gsm";

      let payload = {
        id, programId: prog.id, patientId: prog.patientId || "", patientName: prog.patientName,
        logType, date, monthId: date.slice(0, 7), time,
        petugas: (getState().profile?.name || "Tim GSM").slice(0, 100),
        notes,
        createdBy: existing?.createdBy || email,
        updatedAt: new Date().toISOString(),
        updatedBy: email
      };

      if (logType === "gcu") {
        const glucoseCondition = document.getElementById("rgGlucoseCond").value || "GDS";
        const gulaDarah = parseDecRehab(document.getElementById("rgGulaDarah").value);
        const asamUrat = parseDecRehab(document.getElementById("rgAsamUrat").value);
        const kolesterol = parseDecRehab(document.getElementById("rgKolesterol").value);
        const sistolik = parseIntRehab(document.getElementById("rgSistolik").value);
        const diastolik = parseIntRehab(document.getElementById("rgDiastolik").value);

        if (gulaDarah == null && asamUrat == null && kolesterol == null) {
          throw new Error("Isi minimal satu hasil pemeriksaan (Gula Darah, Asam Urat, atau Kolesterol).");
        }
        if (gulaDarah != null && (!Number.isFinite(gulaDarah) || gulaDarah < 20 || gulaDarah > 1000)) throw new Error("Gula darah harus antara 20–1000 mg/dL.");
        if (asamUrat != null && (!Number.isFinite(asamUrat) || asamUrat < 0 || asamUrat > 30)) throw new Error("Asam urat harus antara 0–30 mg/dL.");
        if (kolesterol != null && (!Number.isFinite(kolesterol) || kolesterol < 50 || kolesterol > 800)) throw new Error("Kolesterol harus antara 50–800 mg/dL.");
        if ((sistolik != null && diastolik == null) || (sistolik == null && diastolik != null)) throw new Error("Tensi wajib diisi lengkap (Sistolik & Diastolik).");
        if (sistolik != null && diastolik != null && sistolik <= diastolik) throw new Error(`Tensi terbalik (${sistolik}/${diastolik}): Sistolik wajib lebih besar dari Diastolik.`);

        payload = {
          ...payload,
          glucoseCondition,
          gulaDarah: gulaDarah != null ? Math.round(gulaDarah * 10) / 10 : null,
          asamUrat: asamUrat != null ? Math.round(asamUrat * 10) / 10 : null,
          kolesterol: kolesterol != null ? Math.round(kolesterol * 10) / 10 : null,
          sistolik, diastolik
        };
      } else {
        const labFacility = (document.getElementById("rlFacility").value || "").trim().slice(0, 120);
        const gdp = parseDecRehab(document.getElementById("rlGdp").value);
        const g2pp = parseDecRehab(document.getElementById("rlG2pp").value);
        const hba1c = parseDecRehab(document.getElementById("rlHba1c").value);
        const kolesterolTotal = parseDecRehab(document.getElementById("rlKolTotal").value);
        const trigliserida = parseDecRehab(document.getElementById("rlTrigliserida").value);
        const labSummary = (document.getElementById("rlSummary").value || "").trim().slice(0, 600);
        const doctorAdvice = (document.getElementById("rlDoctorAdvice").value || "").trim().slice(0, 500);

        if (gdp == null && g2pp == null && hba1c == null && kolesterolTotal == null && trigliserida == null && !labSummary) {
          throw new Error("Isi minimal satu angka hasil lab atau ringkasan hasil uji lab.");
        }
        if (gdp != null && (!Number.isFinite(gdp) || gdp < 20 || gdp > 1000)) throw new Error("GDP harus 20–1000 mg/dL.");
        if (g2pp != null && (!Number.isFinite(g2pp) || g2pp < 20 || g2pp > 1000)) throw new Error("G2PP harus 20–1000 mg/dL.");
        if (hba1c != null && (!Number.isFinite(hba1c) || hba1c < 2 || hba1c > 25)) throw new Error("HbA1c harus 2–25%.");
        if (kolesterolTotal != null && (!Number.isFinite(kolesterolTotal) || kolesterolTotal < 50 || kolesterolTotal > 800)) throw new Error("Kolesterol total harus 50–800 mg/dL.");
        if (trigliserida != null && (!Number.isFinite(trigliserida) || trigliserida < 20 || trigliserida > 2000)) throw new Error("Trigliserida harus 20–2000 mg/dL.");

        payload = {
          ...payload,
          labFacility,
          gdp: gdp != null ? Math.round(gdp * 10) / 10 : null,
          g2pp: g2pp != null ? Math.round(g2pp * 10) / 10 : null,
          hba1c: hba1c != null ? Math.round(hba1c * 10) / 10 : null,
          kolesterolTotal: kolesterolTotal != null ? Math.round(kolesterolTotal * 10) / 10 : null,
          trigliserida: trigliserida != null ? Math.round(trigliserida * 10) / 10 : null,
          labSummary, doctorAdvice
        };
      }

      await setDoc(doc(db, "rehabLogs", id), payload);
      if (typeof writeAuditLog === "function") {
        writeAuditLog({
          entity: "rehabLog",
          docId: id,
          action: existing ? "update" : "create",
          summary: `${existing ? "Ubah" : "Catat"} ${logType === "lab" ? "Uji Lab" : "Cek GCU"} ${prog.patientName} (${date})`,
          before: existing ? { date: existing.date, gulaDarah: existing.gulaDarah ?? null, hba1c: existing.hba1c ?? null } : null,
          after: logType === "gcu" ? { gulaDarah: payload.gulaDarah, asamUrat: payload.asamUrat, kolesterol: payload.kolesterol } : { gdp: payload.gdp, hba1c: payload.hba1c, labFacility: payload.labFacility }
        });
      }
      rState.selectedMonth = payload.monthId;
      closeModal("modalRehabGcuLab");
      showToast(`✅ ${logType === "lab" ? "Hasil Uji Lab" : "Hasil Cek GCU"} ${prog.patientName} tersimpan — reminder otomatis diperbarui!`);
    } catch (err) {
      console.error("Save GCU/Lab error:", err);
      showToast("❌ Gagal menyimpan: " + err.message);
    } finally {
      rState.saving = false;
      if (btn) btn.disabled = false;
    }
  }

  async function deleteLog(logId) {
    if (!isAdmin()) return;
    const log = rState.logs.find(l => l.id === logId);
    if (!log) return;
    if (!confirm(`Hapus catatan ${log.logType.toUpperCase()} "${log.patientName}" (${fmtDateIdRehab(log.date)})?`)) return;
    try {
      await deleteDoc(doc(db, "rehabLogs", logId));
      if (typeof writeAuditLog === "function") {
        writeAuditLog({
          entity: "rehabLog",
          docId: logId,
          action: "delete",
          summary: `Hapus log ${log.logType} ${log.patientName} (${log.date})`,
          before: { logType: log.logType, date: log.date },
          after: null
        });
      }
      showToast("🗑️ Catatan dihapus.");
    } catch (err) {
      showToast("❌ Gagal menghapus: " + err.message);
    }
  }

  // ==================== WA REPORT, ICS CALENDAR & CSV EXPORT ====================
  function openWaPreview(programId) {
    const prog = rState.programs.find(p => p.id === programId);
    if (!prog) return;
    rState.previewProgramId = programId;
    const todayIso = getState().todayIso || getLocalTodayIsoRehab();
    const st = computeProgramStatsAndReminders(prog, rState.logs, todayIso, rState.selectedMonth);
    const txt = buildRehabWaReport(prog, st, rState.selectedMonth);
    document.getElementById("rwModalTitle").textContent = `📤 Laporan Progres — ${prog.patientName}`;
    document.getElementById("rwModalSub").textContent = `${fmtMonthLabelRehab(rState.selectedMonth)} • Fisio ${st.fisioThisMonth}× | GCU ${st.gcuThisMonth}× | Lab ${st.labThisMonth}×`;
    document.getElementById("rwPreviewText").value = txt;
    document.getElementById("modalRehabWa").classList.remove("hidden");
  }

  function copyWaPreview() {
    const txt = document.getElementById("rwPreviewText")?.value || "";
    if (!txt) return;
    navigator.clipboard?.writeText(txt)
      .then(() => showToast("📋 Laporan progres berhasil disalin!"))
      .catch(() => {
        const ta = document.createElement("textarea");
        ta.value = txt;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        ta.remove();
        showToast("📋 Laporan progres berhasil disalin!");
      });
  }

  function sendWaPreview() {
    const prog = rState.programs.find(p => p.id === rState.previewProgramId);
    const txt = document.getElementById("rwPreviewText")?.value || "";
    if (!txt) return;
    const hp = normalizeWaPhoneRehab(prog?.waliHp || "");
    const url = hp ? `https://wa.me/${hp}?text=${encodeURIComponent(txt)}` : `https://wa.me/?text=${encodeURIComponent(txt)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  }

  function downloadIcs(programId) {
    const prog = rState.programs.find(p => p.id === programId);
    if (!prog) return;
    const ics = buildRehabCalendarIcs(prog, getState().todayIso || getLocalTodayIsoRehab());
    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `Pengingat_GSM_${prog.patientName.replace(/[^a-zA-Z0-9]+/g, "_")}_GCU_Lab.ics`;
    a.click();
    showToast(`📅 File pengingat kalender HP (.ics) untuk ${prog.patientName} diunduh — buka file untuk pasang alarm rutin!`);
  }

  function exportCsv(programId = "") {
    const logs = rState.logs.filter(l => {
      if (programId && l.programId !== programId) return false;
      if (rState.selectedMonth !== "ALL" && (l.monthId || (l.date || "").slice(0, 7)) !== rState.selectedMonth) return false;
      return true;
    }).sort((a, b) => (a.date || "").localeCompare(b.date || ""));

    if (!logs.length) {
      showToast("⚠️ Belum ada catatan fisioterapi/GCU/Lab pada periode ini untuk diekspor.");
      return;
    }
    const headers = [
      "No", "Tanggal", "Jam", "Nama Pasien", "No RM", "Jenis Log", "Petugas",
      "Modalitas Fisio", "Nyeri VAS (0-10)", "Progres ROM", "PR Latihan",
      "Kondisi GD", "Gula Darah (mg/dL)", "Asam Urat", "Kolesterol", "Tensi", "Nadi",
      "Faskes Lab", "GDP Lab", "G2PP Lab", "HbA1c (%)", "Kol Total Lab", "Trigliserida Lab",
      "Ringkasan Lab", "Arahan Dokter", "Catatan"
    ];
    const lines = [headers.map(safeCsvCell).join(",")];
    logs.forEach((l, i) => {
      const td = (l.sistolik && l.diastolik) ? `${l.sistolik}/${l.diastolik}` : "";
      lines.push([
        i + 1, l.date, l.time || "", l.patientName, l.patientId || "",
        l.logType === "fisio" ? "Fisioterapi" : (l.logType === "gcu" ? "Cek GCU" : "Uji Lab"),
        l.petugas || "", (l.modalities || []).join("; "), l.vasPain ?? "", l.romProgress || "", l.homework || "",
        l.glucoseCondition || "", l.gulaDarah ?? "", l.asamUrat ?? "", l.kolesterol ?? "", td, l.nadi ?? "",
        l.labFacility || "", l.gdp ?? "", l.g2pp ?? "", l.hba1c ?? "", l.kolesterolTotal ?? "", l.trigliserida ?? "",
        l.labSummary || "", l.doctorAdvice || "", l.notes || ""
      ].map(safeCsvCell).join(","));
    });
    const blob = new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `Rekap_Fisioterapi_Kronis_GSM_${rState.selectedMonth}.csv`;
    a.click();
    showToast(`📊 Excel CSV (${logs.length} catatan) berhasil diunduh!`);
  }

  // ==================== ADMIN HP NOTIFICATION SETTINGS & MILESTONE ALERT ====================

  function updatePwaPermissionLabel() {
    const el = document.getElementById("rnPwaStatusLabel");
    if (!el) return;
    if (typeof Notification === "undefined") {
      el.innerHTML = `<span style="color:#64748B;">Browser ini tidak mendukung Notifikasi PWA (gunakan Telegram Bot di bawah).</span>`;
    } else if (Notification.permission === "granted") {
      el.innerHTML = `<span style="color:#059669;font-weight:700;">✅ Notifikasi PWA Aktif di perangkat ini</span>`;
    } else if (Notification.permission === "denied") {
      el.innerHTML = `<span style="color:#DC2626;font-weight:700;">❌ Diblokir browser — izinkan di pengaturan situs browser</span>`;
    } else {
      el.innerHTML = `<span style="color:#D97706;font-weight:700;">⏳ Belum diaktifkan — klik tombol di samping</span>`;
    }
  }

  function openNotifySettingsModal() {
    if (!isAdmin()) {
      showToast("⚠️ Hanya Admin yang dapat mengatur notifikasi HP Admin.");
      return;
    }
    const cfg = rState.notifySettings || {};
    document.getElementById("rnTelegramEnabled").checked = Boolean(cfg.telegramEnabled);
    document.getElementById("rnBotToken").value = cfg.telegramBotToken || "";
    document.getElementById("rnChatId").value = cfg.telegramChatId || "";
    document.getElementById("rnAdminWa").value = cfg.adminWaPhone || "";
    const statusBox = document.getElementById("rnTestStatus");
    if (statusBox) statusBox.innerHTML = "";
    updatePwaPermissionLabel();
    document.getElementById("modalRehabNotifySettings").classList.remove("hidden");
  }

  async function requestPwaNotif() {
    if (typeof Notification === "undefined") {
      showToast("⚠️ Browser ini tidak mendukung notifikasi web. Gunakan Telegram Bot di bawah.");
      return;
    }
    try {
      const perm = await Notification.requestPermission();
      updatePwaPermissionLabel();
      if (perm === "granted") {
        firePwaNotification("✅ Notifikasi GSM Workspace Aktif", "Pengingat target fisioterapi & Cek GCU akan tampil di perangkat ini.");
        showToast("✅ Notifikasi PWA berhasil diaktifkan!");
      } else {
        showToast("⚠️ Izin notifikasi belum diberikan.");
      }
    } catch (err) {
      showToast("❌ Gagal meminta izin notifikasi: " + err.message);
    }
  }

  async function detectTelegramChatId() {
    const token = (document.getElementById("rnBotToken").value || "").trim();
    const box = document.getElementById("rnTestStatus");
    if (!token) {
      showToast("⚠️ Masukkan Bot Token dari @BotFather terlebih dahulu.");
      return;
    }
    if (box) box.innerHTML = `<div class="muted-sm">🔍 Membaca Chat ID dari bot Telegram...</div>`;
    try {
      const resp = await fetch(`https://api.telegram.org/bot${encodeURIComponent(token)}/getUpdates`);
      const json = await resp.json().catch(() => ({}));
      if (!resp.ok || !json.ok) {
        throw new Error(json.description || `HTTP ${resp.status}`);
      }
      const updates = Array.isArray(json.result) ? json.result : [];
      const chats = [];
      const seen = new Set();
      for (let i = updates.length - 1; i >= 0; i--) {
        const u = updates[i];
        const chat = u.message?.chat || u.edited_message?.chat || u.channel_post?.chat;
        if (chat && chat.id != null && !seen.has(String(chat.id))) {
          seen.add(String(chat.id));
          chats.push({
            id: String(chat.id),
            name: [chat.first_name, chat.last_name].filter(Boolean).join(" ") || chat.title || chat.username || "User"
          });
        }
      }
      if (!chats.length) {
        if (box) box.innerHTML = `<div class="wa-cc-block is-warn">Belum ada pesan masuk ke bot. Buka bot Anda di Telegram, klik tombol <strong>Start (/start)</strong>, lalu klik <strong>Ambil Chat ID Otomatis</strong> lagi.</div>`;
        return;
      }
      document.getElementById("rnChatId").value = chats[0].id;
      document.getElementById("rnTelegramEnabled").checked = true;
      if (box) box.innerHTML = `<div class="wa-cc-block is-ok">✅ Chat ID ditemukan otomatis: <strong>${esc(chats[0].id)}</strong> (${esc(chats[0].name)}). Klik <strong>Tes Kirim</strong> lalu <strong>Simpan Pengaturan</strong>!</div>`;
    } catch (err) {
      if (box) box.innerHTML = `<div class="wa-cc-block is-warn">❌ Gagal membaca Chat ID: ${esc(err.message)}. Pastikan Bot Token benar.</div>`;
    }
  }

  async function testNotifyAdmin() {
    const token = (document.getElementById("rnBotToken").value || "").trim();
    const chatId = (document.getElementById("rnChatId").value || "").trim();
    const box = document.getElementById("rnTestStatus");
    firePwaNotification("🧪 Tes Notifikasi GSM Workspace", "Notifikasi PWA di perangkat ini berjalan normal!");
    if (!token || !chatId) {
      if (box) box.innerHTML = `<div class="wa-cc-block is-warn">ℹ️ Isi <strong>Bot Token</strong> &amp; <strong>Chat ID</strong> terlebih dahulu untuk mengetes Telegram ke HP Admin.</div>`;
      return;
    }
    if (box) box.innerHTML = `<div class="muted-sm">⏳ Mengirim pesan tes ke Telegram HP Admin...</div>`;
    const testHtml = [
      `✅ <b>TES NOTIFIKASI GSM WORKSPACE BERHASIL!</b>`,
      `━━━━━━━━━━━━━━━━━━━━`,
      `📲 Bot pengingat otomatis <b>Fisioterapi &amp; Cek GCU</b> sudah terhubung ke HP Admin.`,
      `🦴 Setiap pasien mencapai target sesi fisioterapi (mis. sesi ke-5, ke-10), pengingat Cek GCU + tombol cepat langsung masuk otomatis ke Telegram ini.`,
      `━━━━━━━━━━━━━━━━━━━━`,
      `<i>Coba ketuk salah satu tombol cepat di bawah:</i>`
    ].join("\n");
    const testButtons = [
      [{ text: "🦴 Buka Menu Fisioterapi & GCU", url: "https://gsmapp-f1c14.web.app/?tab=rehab" }],
      [
        { text: "📏 Antropometri", url: "https://gsmapp-f1c14.web.app/?tab=antropometri" },
        { text: "📁 Rekam Medis", url: "https://gsmapp-f1c14.web.app/?tab=cppt" }
      ]
    ];
    const res = await sendTelegramMessage(testHtml, {
      overrideCfg: { telegramBotToken: token, telegramChatId: chatId },
      parseMode: "HTML",
      inlineKeyboard: testButtons
    });
    if (res.ok) {
      if (box) box.innerHTML = `<div class="wa-cc-block is-ok">✅ <strong>Pesan tes terkirim ke Telegram HP Admin!</strong> Cek Telegram di HP Anda sekarang, lalu klik <strong>Simpan Pengaturan</strong>.</div>`;
    } else {
      if (box) box.innerHTML = `<div class="wa-cc-block is-warn">❌ Gagal kirim Telegram: ${esc(res.reason)}. Pastikan Anda sudah klik <strong>/start</strong> di bot Telegram Anda.</div>`;
    }
  }

  async function saveNotifySettings(e) {
    e.preventDefault();
    if (!isAdmin() || rState.saving) return;
    rState.saving = true;
    const btn = document.getElementById("btnSaveRehabNotify");
    if (btn) btn.disabled = true;
    try {
      const telegramEnabled = Boolean(document.getElementById("rnTelegramEnabled").checked);
      const telegramBotToken = (document.getElementById("rnBotToken").value || "").trim().slice(0, 160);
      const telegramChatId = (document.getElementById("rnChatId").value || "").trim().slice(0, 64);
      const adminWaPhone = (document.getElementById("rnAdminWa").value || "").trim().slice(0, 30);
      if (telegramEnabled && (!telegramBotToken || !telegramChatId)) {
        throw new Error("Jika Telegram diaktifkan, Bot Token dan Chat ID wajib diisi.");
      }
      const email = getState().profile?.email || "admin@gsm";
      await setDoc(doc(db, "appSettings", "rehabNotify"), {
        telegramEnabled,
        telegramBotToken,
        telegramChatId,
        adminWaPhone,
        updatedAt: new Date().toISOString(),
        updatedBy: email
      });
      closeModal("modalRehabNotifySettings");
      showToast("✅ Pengaturan Notifikasi HP Admin tersimpan ke Cloud!");
    } catch (err) {
      showToast("❌ Gagal menyimpan pengaturan: " + err.message);
    } finally {
      rState.saving = false;
      if (btn) btn.disabled = false;
    }
  }

  function openMilestoneAlertModal(info) {
    rState.lastMilestoneAlert = info;
    const titleEl = document.getElementById("rmAlertTitle");
    const bodyEl = document.getElementById("rmAlertBody");
    if (titleEl) titleEl.textContent = `🎯 Target Fisioterapi Tercapai — ${info.patientName}`;
    if (bodyEl) {
      const tgHtml = info.tgRes?.ok
        ? `<div class="wa-cc-block is-ok" style="margin-top:8px;">📲 <strong>Notifikasi otomatis sudah terkirim ke Telegram HP Admin!</strong></div>`
        : (info.tgRes?.skipped
            ? `<div class="wa-cc-block is-warn" style="margin-top:8px;">ℹ️ Telegram HP Admin belum diaktifkan. Admin bisa mengaturnya di tombol <strong>⚙️ Notif HP Admin</strong> (gratis, 2 menit). Sementara itu bisa kirim via WA 1-klik di bawah.</div>`
            : `<div class="wa-cc-block is-warn" style="margin-top:8px;">⚠️ Pengiriman Telegram terkendala (${esc(info.tgRes?.reason || "error")}). Gunakan tombol <strong>Kirim WA ke HP Admin</strong> di bawah.</div>`);
      bodyEl.innerHTML = `
        <div style="background:#FEF2F2;border:1px solid #FECACA;border-radius:10px;padding:12px;">
          <div style="font-size:15px;font-weight:800;color:#991B1B;">🩸 Jadwal Cek GCU ke-${info.gcuIndex} Jatuh Tempo!</div>
          <div style="font-size:13px;color:#334155;margin-top:4px;">
            Pasien <strong>${esc(info.patientName)}</strong> telah mencapai <strong>${info.fisioTotal} sesi fisioterapi</strong> (target kesepakatan tiap <strong>${info.targetFisio}× sesi</strong>).
          </div>
          <div class="muted-sm" style="margin-top:4px;">Total Cek GCU tercatat sejauh ini: <strong>${info.gcuTotal}×</strong>.</div>
        </div>
        ${tgHtml}
      `;
    }
    document.getElementById("modalRehabMilestoneAlert").classList.remove("hidden");
  }

  function sendMilestoneWaToAdmin() {
    const info = rState.lastMilestoneAlert;
    if (!info) return;
    const hp = normalizeWaPhoneRehab(rState.notifySettings?.adminWaPhone || "");
    const url = hp
      ? `https://wa.me/${hp}?text=${encodeURIComponent(info.alertMsg)}`
      : `https://wa.me/?text=${encodeURIComponent(info.alertMsg)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  }

  function openGcuFromAlert() {
    const info = rState.lastMilestoneAlert;
    closeModal("modalRehabMilestoneAlert");
    if (info?.programId) openGcuLabModal(info.programId, "gcu");
  }

  return {
    startListeners,
    cleanup,
    render,
    renderDashboardReminderStrip,
    getAllPrograms,
    getBadgeInfo,
    getDataForPatient,
    getPeriodSummary,
    openProgramForPatient,
    selectMonth: (m) => { rState.selectedMonth = m; render(); },
    setStatusFilter: (f) => { rState.filterStatus = f; render(); },
    toggleReminders: () => { rState.remindersExpanded = !rState.remindersExpanded; render(); },
    setReminderFilter: (f) => { rState.reminderFilter = f; rState.remindersExpanded = true; render(); },
    toggleHistory: (pid) => { rState.expandedProgramId = rState.expandedProgramId === pid ? null : pid; rState.historyTypeFilter = "all"; render(); },
    setHistoryFilter: (f) => { rState.historyTypeFilter = f; render(); },
    openProgramModal,
    searchRmForRehab,
    pickRmPatient,
    submitProgram,
    deleteProgram,
    openFisioModal,
    toggleModality,
    pickRomPreset,
    submitFisio,
    openGcuLabModal,
    switchGcuLabMode,
    updateGcuLivePreview,
    submitGcuLab,
    deleteLog,
    openWaPreview,
    copyWaPreview,
    sendWaPreview,
    downloadIcs,
    exportCsv,
    openNotifySettingsModal,
    requestPwaNotif,
    detectTelegramChatId,
    testNotifyAdmin,
    saveNotifySettings,
    sendMilestoneWaToAdmin,
    openGcuFromAlert,
    sendLabRecapToTelegram
  };
}
