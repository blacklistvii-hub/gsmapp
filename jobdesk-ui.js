// =========================================================================
// GSM Workspace — Modul Absensi, Perizinan, Jobdesk & Rekap KPI Tim GSM
// Disesuaikan khusus untuk ritme Griya Sehat Maryam (Ashqaf & Maryam College)
// 6 Sub-tab: Hari Ini | Pengajuan Izin | Riwayat & Bukti | Rekap KPI | Jobdesk GSM | Jam Kerja
// =========================================================================

import { safeCsvCell } from "./finance.js?v=67";
import { DEFAULT_KPI_MEMBER_EMAILS } from "./kpi-catalog.js?v=67";

export const GSM_TEAM_MEMBERS = [
  { id: "syam", code: "GSM-1", name: "Syam Dwiky Amaldy", shortName: "Syam", role: "Ketua Divisi / Koordinator" },
  { id: "mita", code: "GSM-2", name: "Mita Laraswati, S.KM", shortName: "Mita", role: "Wakil Ketua / Koordinator" },
  { id: "sazkia", code: "GSM-3", name: "Sazkia Nur Azizah", shortName: "Sazkia", role: "Admin Mihrob & Terapis" },
  { id: "malika", code: "GSM-4", name: "Malika Maulia", shortName: "Malika", role: "Piket GSM, Fisio & Rujukan" },
  { id: "arifah", code: "GSM-5", name: "Arifah Raiqah Ardias", shortName: "Arifah", role: "CS GSM & Pendampingan Medis" },
  { id: "adam", code: "GSM-6", name: "M. Adam Rusel", shortName: "Adam", role: "Standby Pondok & Bekam" }
];

export const DAY_KEYS_ORDER = [
  { key: "senin", dow: 1, label: "Senin" },
  { key: "selasa", dow: 2, label: "Selasa" },
  { key: "rabu", dow: 3, label: "Rabu" },
  { key: "kamis", dow: 4, label: "Kamis" },
  { key: "jumat", dow: 5, label: "Jumat" },
  { key: "sabtu", dow: 6, label: "Sabtu" },
  { key: "ahad", dow: 0, label: "Ahad" }
];

export const LEAVE_CATEGORIES = {
  amal_sholeh: { key: "amal_sholeh", label: "Amal Sholeh di Luar Jobdesc", badgeBg: "#EDE9FE", badgeFg: "#5B21B6" },
  sakit: { key: "sakit", label: "Izin Sakit", badgeBg: "#FEE2E2", badgeFg: "#B91C1C" },
  rujukan_p3ai: { key: "rujukan_p3ai", label: "Dinas Rujukan / P3AI", badgeBg: "#DBEAFE", badgeFg: "#1D4ED8" },
  pribadi: { key: "pribadi", label: "Izin Pribadi / Keluarga", badgeBg: "#FEF3C7", badgeFg: "#92400E" }
};

export const DEFAULT_GSM_WORK_SCHEDULE = {
  attendanceWeight: 40,
  jobdeskWeight: 60,
  lateToleranceMin: 15,
  defaultTelegramChatId: "",
  days: {
    senin: { active: true, start: "07:30", end: "16:30" },
    selasa: { active: true, start: "07:30", end: "16:30" },
    rabu: { active: true, start: "07:30", end: "16:30" },
    kamis: { active: true, start: "07:30", end: "16:30" },
    jumat: { active: true, start: "07:30", end: "16:30" },
    sabtu: { active: true, start: "07:30", end: "16:30" },
    ahad: { active: false, start: "08:00", end: "14:00" }
  }
};

export const DEFAULT_GSM_JOBDESKS = [
  {
    id: "jbgsm-steril-mihrob",
    title: "Sterilisasi & Kebersihan Mihrob GSM",
    description: "Bersihkan ruang mihrob, rapikan ranjang, cek ventilasi & alat steril sebelum/sesudah layanan.",
    scheduleType: "harian",
    weekdays: [],
    dateStart: "",
    dateEnd: "",
    proofType: "foto",
    targetCount: 1,
    weight: 1,
    order: 1,
    telegramChatId: "",
    assignedMembers: ["sazkia", "malika", "arifah", "adam"],
    active: true
  },
  {
    id: "jbgsm-cek-sakit-2x",
    title: "Pendataan Pasien Sakit Pagi & Malam (Suhu + Tensi)",
    description: "Cek santri/pengurus sakit jam 07.00–10.00 & 19.00–22.00 WIB wajib lengkap suhu + tensi, input ke Tab Hari Ini.",
    scheduleType: "harian",
    weekdays: [],
    dateStart: "",
    dateEnd: "",
    proofType: "ceklis",
    targetCount: 1,
    weight: 2,
    order: 2,
    telegramChatId: "",
    assignedMembers: [],
    active: true
  },
  {
    id: "jbgsm-antar-makan-rujukan",
    title: "Pengantaran Makan & Pendampingan Berobat / Rujukan",
    description: "Pastikan pasien sakit makan teratur & dampingi rujukan (Puskesmas Korpri, RS Untan, Mak Nur, Pak Marlan).",
    scheduleType: "harian",
    weekdays: [],
    dateStart: "",
    dateEnd: "",
    proofType: "teks",
    targetCount: 1,
    weight: 1,
    order: 3,
    telegramChatId: "",
    assignedMembers: ["sazkia", "malika", "arifah", "adam"],
    active: true
  },
  {
    id: "jbgsm-kas-harian",
    title: "Pencatatan Kas & Transaksi Harian (Finance GSM)",
    description: "Input infaq terapi, penjualan herbal/produk pondok, dan pengeluaran operasional disertai nota di Tab Finance.",
    scheduleType: "harian",
    weekdays: [],
    dateStart: "",
    dateEnd: "",
    proofType: "ceklis",
    targetCount: 1,
    weight: 1,
    order: 4,
    telegramChatId: "",
    assignedMembers: ["syam", "mita", "sazkia", "arifah"],
    active: true
  },
  {
    id: "jbgsm-terapi-homecare",
    title: "Terapi GSM / Bekam / Home Care & Penanganan Pertama",
    description: "Dokumentasikan sesi terapi/bekam/fisioterapi serta edukasi penanganan pertama santri & masyarakat.",
    scheduleType: "harian",
    weekdays: [],
    dateStart: "",
    dateEnd: "",
    proofType: "foto",
    targetCount: 1,
    weight: 1,
    order: 5,
    telegramChatId: "",
    assignedMembers: ["syam", "mita", "sazkia", "malika", "adam"],
    active: true
  },
  {
    id: "jbgsm-briefing-kontrol",
    title: "Briefing, Evaluasi Jobdesc & Kontrol Tim Harian",
    description: "Pantau laporan tim, cek kepatuhan TTV, verifikasi perizinan & beri arahan evaluasi di grup koordinasi.",
    scheduleType: "harian",
    weekdays: [],
    dateStart: "",
    dateEnd: "",
    proofType: "teks",
    targetCount: 1,
    weight: 2,
    order: 6,
    telegramChatId: "",
    assignedMembers: ["syam", "mita"],
    active: true
  },
  {
    id: "jbgsm-inventaris-mihrob",
    title: "Inventaris & Cek Stok Obat / BHP Mihrob",
    description: "Cek stok Paracetamol, Flucadex, herbal pondok, jarum bekam, alkohol, & BHP agar tidak kosong.",
    scheduleType: "mingguan",
    weekdays: ["jumat"],
    dateStart: "",
    dateEnd: "",
    proofType: "teks",
    targetCount: 1,
    weight: 2,
    order: 7,
    telegramChatId: "",
    assignedMembers: ["sazkia", "malika", "arifah"],
    active: true
  },
  {
    id: "jbgsm-cfd-kelas-thibbun",
    title: "Car Free Day (CFD) / Kelas Thibbun Nabawiy / Baksos",
    description: "Pelayanan kesehatan masyarakat, baksos, atau kelas Thibbun Nabawiy (lampirkan foto dokumentasi kegiatan).",
    scheduleType: "mingguan",
    weekdays: ["sabtu", "ahad"],
    dateStart: "",
    dateEnd: "",
    proofType: "foto",
    targetCount: 1,
    weight: 2,
    order: 8,
    telegramChatId: "",
    assignedMembers: [],
    active: true
  },
  {
    id: "jbgsm-raker-audit-bulanan",
    title: "Rekap Laporan Raker, Cek Kesehatan & Audit Bagi Hasil 1/3",
    description: "Siapkan PPT Raker bulanan, cek kesehatan unit (Maryam/Ashqaf/KH), dan audit keuangan bagi hasil 3 pihak.",
    scheduleType: "bulanan",
    weekdays: [],
    dateStart: "",
    dateEnd: "",
    proofType: "teks",
    targetCount: 1,
    weight: 3,
    order: 9,
    telegramChatId: "",
    assignedMembers: ["syam", "mita"],
    active: true
  }
];

// ==================== PURE DATE, SCHEDULE & KPI ENGINE ====================

function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function getLocalTodayIsoJob() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function getNowTimeWib() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function getDayKeyFromIso(isoDate) {
  const [y, m, d] = String(isoDate || "").slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return "senin";
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return DAY_KEYS_ORDER.find(x => x.dow === dow)?.key || "senin";
}

function fmtDateShortJob(iso) {
  if (!iso || iso.length < 10) return "-";
  const months = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return `${String(d).padStart(2, "0")} ${months[(m || 1) - 1] || m} ${String(y).slice(2)}`;
}

function fmtDateFullJob(iso) {
  if (!iso || iso.length < 10) return "-";
  const months = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return `${d} ${months[(m || 1) - 1] || m} ${y}`;
}

function fmtMonthLabelJob(monthId) {
  if (!monthId || monthId.length < 7) return monthId || "-";
  const months = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
  const [y, m] = monthId.split("-").map(Number);
  return `${months[(m || 1) - 1] || m} ${y}`;
}

function parseHmToMinutes(hm) {
  const m = String(hm || "").match(/^(\d{1,2}):(\d{2})/);
  if (!m) return null;
  return parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
}

/**
 * Compute late minutes given actual check-in time (HH:MM), schedule start (HH:MM), and tolerance minutes.
 * Returns { status: 'tepat_waktu' | 'telat', lateMinutes: number }
 */
export function computeLateMinutes(checkInTime, startTime = "07:30", toleranceMin = 15) {
  const actual = parseHmToMinutes(checkInTime);
  const start = parseHmToMinutes(startTime);
  if (actual == null || start == null) return { status: "tepat_waktu", lateMinutes: 0 };
  const tol = Math.max(0, Number(toleranceMin) || 0);
  const diff = actual - start;
  if (diff <= tol) return { status: "tepat_waktu", lateMinutes: 0 };
  return { status: "telat", lateMinutes: diff };
}

/**
 * Determine whether a jobdesk is scheduled on a given ISO date for a specific memberId.
 */
export function isJobdeskScheduledOnDate(job, isoDate, memberId = "") {
  if (!job || job.active === false) return false;
  if (memberId && Array.isArray(job.assignedMembers) && job.assignedMembers.length > 0) {
    if (!job.assignedMembers.includes(memberId)) return false;
  }
  const type = job.scheduleType || "harian";
  if (type === "harian") return true;
  if (type === "mingguan") {
    const dk = getDayKeyFromIso(isoDate);
    if (Array.isArray(job.weekdays) && job.weekdays.length > 0) return job.weekdays.includes(dk);
    return dk === "jumat";
  }
  if (type === "bulanan") {
    // Active on last week of month (day >= 24) or every day if checking monthly task
    const dayNum = parseInt(String(isoDate || "").slice(8, 10), 10) || 1;
    return dayNum >= 24;
  }
  if (type === "rentang") {
    const s = job.dateStart || "";
    const e = job.dateEnd || "";
    if (s && isoDate < s) return false;
    if (e && isoDate > e) return false;
    return Boolean(s || e);
  }
  if (type === "sekali") {
    const s = job.dateStart || "";
    if (!s) return true;
    return isoDate === s;
  }
  return true;
}

function enumerateMonthDates(monthId, upToIso) {
  const [y, m] = String(monthId || "").split("-").map(Number);
  if (!y || !m) return [];
  const lastDay = new Date(y, m, 0).getDate();
  const out = [];
  for (let d = 1; d <= lastDay; d++) {
    const iso = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    if (upToIso && iso > upToIso) break;
    out.push(iso);
  }
  return out;
}

/**
 * Pure Monthly KPI Calculator (Kehadiran + Jobdesk, default 40% + 60%).
 * Approved leave requests (Izin ACC) do NOT penalize attendance or KPI!
 */
export function computeMonthlyKpiSummary({
  members = GSM_TEAM_MEMBERS,
  jobdesks = [],
  attendanceList = [],
  leaveRequests = [],
  schedule = DEFAULT_GSM_WORK_SCHEDULE,
  monthId,
  todayIso = getLocalTodayIsoJob()
}) {
  const curMonth = todayIso.slice(0, 7);
  const capIso = monthId === curMonth ? todayIso : null;
  const allDates = enumerateMonthDates(monthId, capIso);
  const daysCfg = schedule?.days || DEFAULT_GSM_WORK_SCHEDULE.days;
  const attW = Number.isFinite(Number(schedule?.attendanceWeight)) ? Number(schedule.attendanceWeight) : 40;
  const jobW = Number.isFinite(Number(schedule?.jobdeskWeight)) ? Number(schedule.jobdeskWeight) : 60;

  const workDates = allDates.filter(iso => {
    const dk = getDayKeyFromIso(iso);
    return daysCfg[dk]?.active !== false;
  });

  // Index attendance by `${memberId}|${date}`
  const attByKey = new Map();
  attendanceList.forEach(a => {
    if (a.monthId === monthId || (a.date || "").startsWith(monthId)) {
      attByKey.set(`${a.memberId}|${a.date}`, a);
    }
  });

  // Index approved leave dates per member
  const leaveDatesByMember = new Map();
  leaveRequests.forEach(req => {
    if (req.status !== "approved") return;
    const start = req.date || "";
    const end = (req.endDate && req.endDate >= start) ? req.endDate : start;
    if (!start) return;
    if (!leaveDatesByMember.has(req.memberId)) leaveDatesByMember.set(req.memberId, new Set());
    const set = leaveDatesByMember.get(req.memberId);
    allDates.forEach(iso => {
      if (iso >= start && iso <= end) set.add(iso);
    });
  });

  return members.map(m => {
    const approvedLeaveSet = leaveDatesByMember.get(m.id) || new Set();
    let izinAcc = 0;
    let hadir = 0;
    let tepatWaktu = 0;
    let telatCount = 0;
    let telatMinutes = 0;
    let alpa = 0;
    let attPoints = 0;

    workDates.forEach(iso => {
      const rec = attByKey.get(`${m.id}|${iso}`);
      if (approvedLeaveSet.has(iso) && !rec?.checkInTime) {
        izinAcc += 1;
        return;
      }
      if (rec && rec.checkInTime) {
        hadir += 1;
        if (rec.status === "telat" && (Number(rec.lateMinutes) || 0) > 0) {
          telatCount += 1;
          telatMinutes += Number(rec.lateMinutes) || 0;
          // Mild/moderate lateness penalty: still credits 70% if <=60m, 50% if >60m
          attPoints += (Number(rec.lateMinutes) <= 60 ? 0.7 : 0.5);
        } else {
          tepatWaktu += 1;
          attPoints += 1;
        }
      } else {
        alpa += 1;
      }
    });

    const effectiveWorkDays = Math.max(0, workDates.length - izinAcc);
    const skorHadir = effectiveWorkDays > 0
      ? Math.min(100, Math.round((attPoints / effectiveWorkDays) * 100))
      : (izinAcc > 0 ? 100 : 0);

    // Jobdesk completion across attended days (or scheduled days where attendance/tasks logged)
    let jobDoneCount = 0;
    let jobTargetCount = 0;
    let jobDoneWeight = 0;
    let jobTargetWeight = 0;

    allDates.forEach(iso => {
      const rec = attByKey.get(`${m.id}|${iso}`);
      const hasTaskActivity = rec && rec.tasks && Object.keys(rec.tasks).length > 0;
      const isAttended = Boolean(rec && (rec.checkInTime || hasTaskActivity));
      if (!isAttended) return;

      const scheduledToday = jobdesks.filter(j => isJobdeskScheduledOnDate(j, iso, m.id));
      scheduledToday.forEach(j => {
        const w = Math.max(1, Number(j.weight) || 1);
        jobTargetCount += 1;
        jobTargetWeight += w;
        const tRec = rec?.tasks?.[j.id];
        if (tRec && tRec.done) {
          jobDoneCount += 1;
          jobDoneWeight += w;
        }
      });
    });

    const skorJobdesk = jobTargetWeight > 0
      ? Math.min(100, Math.round((jobDoneWeight / jobTargetWeight) * 100))
      : 0;

    const skorKpiTotal = Math.round((skorHadir * (attW / 100)) + (skorJobdesk * (jobW / 100)));

    return {
      member: m,
      workDays: workDates.length,
      izinAcc,
      hadir,
      tepatWaktu,
      telatCount,
      telatMinutes,
      alpa,
      skorHadir,
      jobDoneCount,
      jobTargetCount,
      skorJobdesk,
      skorKpiTotal
    };
  });
}

function compressPhotoFile(file, maxDim = 640, quality = 0.65) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Gagal membaca file foto"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("File bukan gambar valid"));
      img.onload = () => {
        let w = img.width;
        let h = img.height;
        if (w > maxDim || h > maxDim) {
          const ratio = Math.min(maxDim / w, maxDim / h);
          w = Math.round(w * ratio);
          h = Math.round(h * ratio);
        }
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        canvas.getContext("2d").drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  });
}

function getCurrentPositionOptional() {
  return new Promise((resolve) => {
    if (!navigator.geolocation) { resolve(""); return; }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve(`${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)}`),
      () => resolve(""),
      { enableHighAccuracy: false, timeout: 4500, maximumAge: 60000 }
    );
  });
}

function slugIdJob(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

// ==================== CONTROLLER ====================

export function createJobdeskController(deps) {
  const {
    db, collection, doc, setDoc, deleteDoc, onSnapshot, writeBatch,
    getState, isAdmin, canWriteClinical, showToast, closeModal, onJobdeskChanged
  } = deps;

  const jState = {
    subTab: "hari_ini", // 'hari_ini' | 'izin' | 'riwayat' | 'rekap_kpi' | 'jobdesk' | 'jam_kerja'
    selectedMemberFilter: "ALL", // 'ALL' | memberId
    selectedMonth: getState().todayIso.slice(0, 7),
    selectedDate: getState().todayIso,
    jobdesks: [],
    attendance: [],
    leaveRequests: [],
    schedule: JSON.parse(JSON.stringify(DEFAULT_GSM_WORK_SCHEDULE)),
    notifySettings: null,
    // Modal editor state
    editingJobId: null,
    formScheduleType: "harian",
    formProofType: "foto",
    formWeekdays: [],
    formAssignedMembers: [],
    // Task proof modal state
    proofTarget: null, // { memberId, date, jobId }
    proofPhotoDataUrl: "",
    // Check-in/out modal photo
    attPhotoDataUrl: "",
    attMode: "in", // 'in' | 'out'
    attMemberId: "",
    saving: false,
    unsubs: []
  };

  function cleanup() {
    jState.unsubs.forEach(fn => { if (typeof fn === "function") fn(); });
    jState.unsubs = [];
    jState.jobdesks = [];
    jState.attendance = [];
    jState.leaveRequests = [];
  }

  function resolveOwnMemberId() {
    const myEmail = (getState().profile?.email || "").toLowerCase();
    for (const m of GSM_TEAM_MEMBERS) {
      if ((DEFAULT_KPI_MEMBER_EMAILS[m.id] || "").toLowerCase() === myEmail) return m.id;
    }
    const myName = (getState().profile?.name || "").toLowerCase();
    const byName = GSM_TEAM_MEMBERS.find(m => myName && (myName.includes(m.shortName.toLowerCase()) || m.name.toLowerCase().includes(myName)));
    return byName ? byName.id : "syam";
  }

  function getActiveMemberForToday() {
    if (!isAdmin()) return resolveOwnMemberId();
    if (jState.selectedMemberFilter && jState.selectedMemberFilter !== "ALL") return jState.selectedMemberFilter;
    return resolveOwnMemberId();
  }

  function startListeners() {
    cleanup();
    const rerenderIfActive = () => {
      if (typeof onJobdeskChanged === "function") onJobdeskChanged();
      if (getState().currentTab === "jobdesk") render();
    };

    jState.unsubs.push(onSnapshot(
      collection(db, "gsmJobdesks"),
      (snap) => {
        jState.jobdesks = snap.docs
          .map(d => ({ ...d.data(), id: d.id }))
          .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0) || (a.title || "").localeCompare(b.title || ""));
        rerenderIfActive();
      },
      (err) => console.error("gsmJobdesks listener:", err)
    ));

    jState.unsubs.push(onSnapshot(
      collection(db, "gsmAttendance"),
      (snap) => {
        jState.attendance = snap.docs
          .map(d => ({ ...d.data(), id: d.id }))
          .sort((a, b) => (b.date || "").localeCompare(a.date || "") || (a.memberName || "").localeCompare(b.memberName || ""));
        rerenderIfActive();
      },
      (err) => console.error("gsmAttendance listener:", err)
    ));

    jState.unsubs.push(onSnapshot(
      collection(db, "gsmLeaveRequests"),
      (snap) => {
        jState.leaveRequests = snap.docs
          .map(d => ({ ...d.data(), id: d.id }))
          .sort((a, b) => (b.date || "").localeCompare(a.date || ""));
        rerenderIfActive();
      },
      (err) => console.error("gsmLeaveRequests listener:", err)
    ));

    jState.unsubs.push(onSnapshot(
      doc(db, "appSettings", "gsmWorkSchedule"),
      (snap) => {
        if (snap.exists()) {
          const d = snap.data() || {};
          jState.schedule = {
            ...DEFAULT_GSM_WORK_SCHEDULE,
            ...d,
            days: { ...DEFAULT_GSM_WORK_SCHEDULE.days, ...(d.days || {}) }
          };
        } else {
          jState.schedule = JSON.parse(JSON.stringify(DEFAULT_GSM_WORK_SCHEDULE));
        }
        rerenderIfActive();
      },
      (err) => console.warn("gsmWorkSchedule listener:", err?.message)
    ));

    if (canWriteClinical()) {
      jState.unsubs.push(onSnapshot(
        doc(db, "appSettings", "rehabNotify"),
        (snap) => { jState.notifySettings = snap.exists() ? snap.data() : null; },
        () => {}
      ));
    }
  }

  async function sendTelegramOptional(htmlText, customChatId = "") {
    const cfg = jState.notifySettings;
    if (!cfg?.telegramEnabled || !cfg?.telegramBotToken) return false;
    const chatId = String(customChatId || jState.schedule.defaultTelegramChatId || cfg.telegramChatId || "").trim();
    if (!chatId) return false;
    try {
      const resp = await fetch(`https://api.telegram.org/bot${encodeURIComponent(cfg.telegramBotToken)}/sendMessage`, {
        method: "POST",
        body: new URLSearchParams({
          chat_id: chatId,
          text: htmlText,
          parse_mode: "HTML",
          disable_web_page_preview: "true"
        })
      });
      const json = await resp.json().catch(() => ({}));
      return Boolean(resp.ok && json.ok);
    } catch {
      return false;
    }
  }

  function getPendingLeaveCount() {
    return jState.leaveRequests.filter(r => r.status === "pending").length;
  }

  function getAvailableMonths() {
    const set = new Set([getState().todayIso.slice(0, 7)]);
    jState.attendance.forEach(a => { if (a.monthId) set.add(a.monthId); });
    jState.leaveRequests.forEach(l => { if (l.monthId) set.add(l.monthId); });
    return Array.from(set).sort().reverse();
  }

  function formatScheduleBadge(job) {
    if (job.scheduleType === "harian") return "Harian";
    if (job.scheduleType === "mingguan") {
      const names = (job.weekdays || []).map(k => DAY_KEYS_ORDER.find(x => x.key === k)?.label || k);
      return names.length ? `Mingguan: ${names.join(", ")}` : "Mingguan";
    }
    if (job.scheduleType === "bulanan") return "Bulanan";
    if (job.scheduleType === "rentang") return `Rutin: ${fmtDateShortJob(job.dateStart)} – ${fmtDateShortJob(job.dateEnd)}`;
    if (job.scheduleType === "sekali") return `Sekali: ${fmtDateShortJob(job.dateStart) || "Fleksibel"}`;
    return "Harian";
  }

  function formatAssignedLabel(job) {
    if (!Array.isArray(job.assignedMembers) || job.assignedMembers.length === 0) return "Semua Tim GSM";
    return job.assignedMembers
      .map(id => GSM_TEAM_MEMBERS.find(m => m.id === id)?.shortName || id)
      .join(", ");
  }

  // ==================== MAIN RENDER ====================
  function render() {
    const container = document.getElementById("jobdeskModuleRoot");
    if (!container) return;

    const todayIso = getState().todayIso || getLocalTodayIsoJob();
    const dk = getDayKeyFromIso(todayIso);
    const dayObj = DAY_KEYS_ORDER.find(x => x.key === dk);
    const daySched = jState.schedule.days?.[dk] || { active: true, start: "07:30", end: "16:30" };
    const pendingIzin = getPendingLeaveCount();
    const admin = isAdmin();
    const writable = canWriteClinical();

    const memberFilterHtml = admin ? `
      <select class="select-input" style="width:auto;min-width:190px;font-size:12.5px;padding:7px 10px;" onchange="app.setJobdeskMemberFilter(this.value)">
        <option value="ALL" ${jState.selectedMemberFilter === "ALL" ? "selected" : ""}>Semua Tim GSM (Gabungan)</option>
        ${GSM_TEAM_MEMBERS.map(m => `<option value="${esc(m.id)}" ${jState.selectedMemberFilter === m.id ? "selected" : ""}>${esc(m.shortName)} — ${esc(m.role)}</option>`).join("")}
      </select>
    ` : "";

    let bodyHtml = "";
    if (jState.subTab === "hari_ini") bodyHtml = renderHariIniPanel(todayIso, daySched, writable);
    else if (jState.subTab === "izin") bodyHtml = renderIzinPanel(writable, admin);
    else if (jState.subTab === "riwayat") bodyHtml = renderRiwayatPanel();
    else if (jState.subTab === "rekap_kpi") bodyHtml = renderRekapKpiPanel();
    else if (jState.subTab === "jobdesk") bodyHtml = renderJobdeskManagePanel(admin);
    else if (jState.subTab === "jam_kerja") bodyHtml = renderJamKerjaPanel(admin);

    container.innerHTML = `
      <div class="card-block" style="margin-bottom:14px;">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap;margin-bottom:12px;">
          <div>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <strong style="font-size:15.5px;color:#0F172A;">📋 Absensi &amp; Jobdesk Harian Tim GSM</strong>
              <button type="button" class="btn-sm" style="font-size:11.5px;" onclick="app.openMyKpiChecklist()" title="Buka Board KPI Trello 27 Habbits & Raker">🗂️ Board Habbits &amp; KPI</button>
            </div>
            <div class="muted-sm" style="margin-top:3px;">
              Hari ini: <strong>${esc(fmtDateFullJob(todayIso))}</strong> • Jam Kerja (${esc(dayObj?.label || "")}):
              <strong>${daySched.active ? `${esc(daySched.start)} – ${esc(daySched.end)} WIB` : "Hari Libur / Piket Fleksibel"}</strong>
              (Toleransi ${jState.schedule.lateToleranceMin} menit)
            </div>
          </div>
          ${memberFilterHtml}
        </div>

        <div class="jd-subtabs" role="tablist">
          <button type="button" class="jd-subtab-btn ${jState.subTab === "hari_ini" ? "active" : ""}" onclick="app.setJobdeskSubTab('hari_ini')">📷 Hari Ini</button>
          <button type="button" class="jd-subtab-btn ${jState.subTab === "izin" ? "active" : ""}" onclick="app.setJobdeskSubTab('izin')">📝 Pengajuan Izin ${pendingIzin > 0 ? `<span class="jd-mini-badge">${pendingIzin}</span>` : ""}</button>
          <button type="button" class="jd-subtab-btn ${jState.subTab === "riwayat" ? "active" : ""}" onclick="app.setJobdeskSubTab('riwayat')">🕒 Riwayat &amp; Bukti</button>
          <button type="button" class="jd-subtab-btn ${jState.subTab === "rekap_kpi" ? "active" : ""}" onclick="app.setJobdeskSubTab('rekap_kpi')">🏆 Rekap KPI</button>
          <button type="button" class="jd-subtab-btn ${jState.subTab === "jobdesk" ? "active" : ""}" onclick="app.setJobdeskSubTab('jobdesk')">📋 Jobdesk Tim GSM</button>
          <button type="button" class="jd-subtab-btn ${jState.subTab === "jam_kerja" ? "active" : ""}" onclick="app.setJobdeskSubTab('jam_kerja')">⏰ Jam Kerja</button>
        </div>
      </div>

      ${bodyHtml}
    `;
  }

  // ==================== SUB-TAB 1: HARI INI (ABSENSI + CHECKLIST JOBDESK) ====================
  function renderHariIniPanel(todayIso, daySched, writable) {
    const memberId = getActiveMemberForToday();
    const member = GSM_TEAM_MEMBERS.find(m => m.id === memberId) || GSM_TEAM_MEMBERS[0];
    const attId = `${todayIso}_${member.id}`;
    const att = jState.attendance.find(a => a.id === attId) || null;
    const myJobs = jState.jobdesks.filter(j => isJobdeskScheduledOnDate(j, todayIso, member.id));
    const doneCount = myJobs.filter(j => att?.tasks?.[j.id]?.done).length;
    const pct = myJobs.length ? Math.round((doneCount / myJobs.length) * 100) : 0;

    const statusBadge = !att?.checkInTime
      ? `<span class="jd-status-pill is-neutral">Belum Absen Masuk</span>`
      : (att.status === "telat"
          ? `<span class="jd-status-pill is-warn">Telat ${att.lateMinutes}m</span>`
          : `<span class="jd-status-pill is-ok">Tepat Waktu</span>`);

    const seedPrompt = jState.jobdesks.length === 0 && isAdmin() ? `
      <div class="info-strip-soap" style="margin-bottom:12px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
        <div>
          <strong>⚡ Daftar Jobdesk Tim GSM Masih Kosong</strong>
          <div class="muted-sm">Muat otomatis <strong>9 Jobdesk Inti SOP Griya Sehat Maryam</strong> (Steril Mihrob, Data Sakit 2×/hr, Rujukan, Kas Harian, Terapi, Inventaris, CFD, Raker) lalu bebas diedit!</div>
        </div>
        <button type="button" class="btn-primary" onclick="app.seedDefaultGsmJobdesks()">⚡ Muat 9 Jobdesk Standar GSM</button>
      </div>
    ` : "";

    return `
      ${seedPrompt}
      <div class="card-block" style="margin-bottom:14px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
          <div>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <strong style="font-size:15px;">👤 ${esc(member.name)}</strong>
              <span class="badge-soft">${esc(member.role)}</span>
              ${statusBadge}
            </div>
            <div class="muted-sm" style="margin-top:4px;">
              Masuk: <strong>${esc(att?.checkInTime || "—")}</strong>
              ${att?.checkInPhoto ? ` • <a href="#" onclick="event.preventDefault();app.previewJobdeskPhoto('${esc(attId)}','in')">📷 Foto Masuk</a>` : ""}
              ${att?.checkInLoc ? ` • 📍 ${esc(att.checkInLoc)}` : ""}
              &nbsp;|&nbsp;
              Pulang: <strong>${esc(att?.checkOutTime || "—")}</strong>
              ${att?.checkOutPhoto ? ` • <a href="#" onclick="event.preventDefault();app.previewJobdeskPhoto('${esc(attId)}','out')">📷 Foto Pulang</a>` : ""}
            </div>
          </div>
          ${writable ? `
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="btn-primary" onclick="app.openGsmAttModal('in', '${esc(member.id)}')">${att?.checkInTime ? "✏️ Ubah Masuk" : "📸 Absen Masuk"}</button>
              <button type="button" class="btn-secondary" onclick="app.openGsmAttModal('out', '${esc(member.id)}')" ${!att?.checkInTime ? "disabled" : ""}>${att?.checkOutTime ? "✏️ Ubah Pulang" : "🏠 Absen Pulang"}</button>
            </div>
          ` : ""}
        </div>
      </div>

      <div class="card-block">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
          <div>
            <h3 style="margin:0;font-size:15px;">✅ Checklist Jobdesk Hari Ini (${doneCount}/${myJobs.length} Selesai)</h3>
            <div class="muted-sm">Selesaikan tugas harian dan lampirkan bukti foto/catatan sesuai jenis bukti tiap tugas</div>
          </div>
          <span class="badge-soft" style="font-weight:800;font-size:12.5px;">${pct}%</span>
        </div>
        <div class="progress-track" style="margin-bottom:14px;"><div class="progress-fill" style="width:${pct}%"></div></div>

        ${myJobs.length === 0 ? `<div class="empty-state" style="padding:24px;">Tidak ada jobdesk terjadwal untuk ${esc(member.shortName)} hari ini.</div>` : `
          <div class="jd-list">
            ${myJobs.map(job => {
              const tRec = att?.tasks?.[job.id] || null;
              const isDone = Boolean(tRec?.done);
              const proofBadge = job.proofType === "foto"
                ? `📷 Upload Foto (Target ${job.targetCount})`
                : (job.proofType === "teks" ? "📝 Laporan Teks" : "☑️ Ceklis Saja");
              return `
                <div class="jd-task-row ${isDone ? "is-done" : ""}">
                  <div class="jd-task-main">
                    <div class="jd-task-title-line">
                      <strong>${isDone ? "✅ " : ""}${esc(job.title)}</strong>
                      <span class="jd-pill is-sched">${esc(formatScheduleBadge(job))}</span>
                      <span class="jd-pill">${esc(proofBadge)} • Bobot ${job.weight}</span>
                    </div>
                    ${job.description ? `<div class="muted-sm" style="margin-top:2px;">${esc(job.description)}</div>` : ""}
                    ${isDone ? `
                      <div style="margin-top:5px;font-size:12px;color:#065F46;display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
                        <span>Selesai pukul <strong>${esc(tRec.time || "-")}</strong></span>
                        ${tRec.note ? `<span>• 📝 ${esc(tRec.note)}</span>` : ""}
                        ${tRec.photo ? `<button type="button" class="btn-sm" style="padding:2px 8px;font-size:11px;" onclick="app.previewJobdeskPhoto('${esc(attId)}','task','${esc(job.id)}')">📷 Lihat Bukti Foto</button>` : ""}
                      </div>
                    ` : ""}
                  </div>
                  ${writable ? `
                    <div class="jd-task-acts">
                      ${job.proofType === "ceklis"
                        ? `<button type="button" class="btn-sm ${isDone ? "" : "btn-sm-primary"}" onclick="app.toggleQuickJobdeskTask('${esc(member.id)}','${esc(job.id)}')">${isDone ? "↺ Batalkan" : "✓ Tandai Selesai"}</button>`
                        : `<button type="button" class="btn-sm ${isDone ? "" : "btn-sm-primary"}" onclick="app.openJobdeskProofModal('${esc(member.id)}','${esc(job.id)}')">${isDone ? "✏️ Edit Bukti" : (job.proofType === "foto" ? "📷 Upload Bukti" : "📝 Isi Laporan")}</button>`
                      }
                    </div>
                  ` : ""}
                </div>
              `;
            }).join("")}
          </div>
        `}
      </div>
    `;
  }

  // ==================== SUB-TAB 2: PENGAJUAN IZIN & AMAL SHOLEH LUAR JOBDESC ====================
  function renderIzinPanel(writable, admin) {
    const filtered = jState.leaveRequests.filter(r =>
      jState.selectedMemberFilter === "ALL" || r.memberId === jState.selectedMemberFilter
    );
    const myDefaultId = resolveOwnMemberId();

    return `
      <div class="card-block" style="margin-bottom:14px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px;">
          <div>
            <h3 style="margin:0;font-size:15px;">📝 Pengajuan Izin &amp; Amal Sholeh di Luar Jobdesc</h3>
            <div class="muted-sm">Sesuai SOP GSM, setiap izin / amal sholeh di luar jobdesc wajib konfirmasi Koordinator (Bg Syam). Izin yang di-ACC <strong>tidak mengurangi KPI</strong>.</div>
          </div>
        </div>
        ${writable ? `
          <form onsubmit="app.submitGsmLeaveRequest(event)" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px;align-items:end;background:#F8FAFC;border:1px solid #E2E8F0;border-radius:12px;padding:12px;">
            <div class="form-group" style="margin:0;">
              <label>Anggota Tim</label>
              <select id="jdLeaveMember" ${!admin ? "disabled" : ""}>
                ${GSM_TEAM_MEMBERS.map(m => `<option value="${esc(m.id)}" ${m.id === myDefaultId ? "selected" : ""}>${esc(m.name)}</option>`).join("")}
              </select>
            </div>
            <div class="form-group" style="margin:0;">
              <label>Jenis Pengajuan *</label>
              <select id="jdLeaveCat" required>
                ${Object.values(LEAVE_CATEGORIES).map(c => `<option value="${esc(c.key)}">${esc(c.label)}</option>`).join("")}
              </select>
            </div>
            <div class="form-group" style="margin:0;">
              <label>Tanggal Mulai *</label>
              <input type="date" id="jdLeaveDate" value="${esc(getState().todayIso)}" required />
            </div>
            <div class="form-group" style="margin:0;">
              <label>Sampai Tanggal</label>
              <input type="date" id="jdLeaveEndDate" value="${esc(getState().todayIso)}" />
            </div>
            <div class="form-group" style="margin:0;grid-column:1 / -1;">
              <label>Keterangan / Alasan Lengkap *</label>
              <input type="text" id="jdLeaveReason" required maxlength="500" placeholder="Contoh: Amal sholeh membantu kepanitiaan kajian / izin kontrol kesehatan / dinas rujukan RS..." />
            </div>
            <div style="grid-column:1 / -1;display:flex;justify-content:flex-end;">
              <button type="submit" id="btnSubmitLeaveReq" class="btn-primary">📤 Ajukan Konfirmasi ke Koordinator</button>
            </div>
          </form>
        ` : ""}
      </div>

      <div class="card-block">
        <h3 style="margin:0 0 10px;font-size:15px;">📋 Daftar Pengajuan Izin (${filtered.length})</h3>
        ${filtered.length === 0 ? `<div class="empty-state" style="padding:24px;">Belum ada pengajuan izin atau amal sholeh di luar jobdesc.</div>` : `
          <div class="jd-list">
            ${filtered.map(r => {
              const cat = LEAVE_CATEGORIES[r.category] || LEAVE_CATEGORIES.pribadi;
              const stPill = r.status === "approved"
                ? `<span class="jd-status-pill is-ok">✅ Disetujui (ACC)</span>`
                : (r.status === "rejected"
                    ? `<span class="jd-status-pill is-danger">❌ Ditolak</span>`
                    : `<span class="jd-status-pill is-warn">⏳ Menunggu ACC</span>`);
              const dtSpan = r.endDate && r.endDate !== r.date ? `${fmtDateShortJob(r.date)} – ${fmtDateShortJob(r.endDate)}` : fmtDateShortJob(r.date);
              return `
                <div class="jd-task-row">
                  <div class="jd-task-main">
                    <div class="jd-task-title-line">
                      <strong>${esc(r.memberName)}</strong>
                      <span class="jd-pill" style="background:${cat.badgeBg};color:${cat.badgeFg};border-color:transparent;">${esc(cat.label)}</span>
                      <span class="jd-pill">📅 ${esc(dtSpan)}</span>
                      ${stPill}
                    </div>
                    <div style="font-size:12.5px;color:#334155;margin-top:4px;">${esc(r.reason)}</div>
                    ${r.reviewedBy ? `<div class="muted-sm" style="margin-top:3px;">Keputusan oleh ${esc(r.reviewedBy)}</div>` : ""}
                  </div>
                  ${admin ? `
                    <div class="jd-task-acts">
                      ${r.status !== "approved" ? `<button type="button" class="btn-sm btn-sm-primary" onclick="app.reviewGsmLeaveRequest('${esc(r.id)}','approved')">✅ ACC</button>` : ""}
                      ${r.status !== "rejected" ? `<button type="button" class="btn-sm btn-sm-danger" onclick="app.reviewGsmLeaveRequest('${esc(r.id)}','rejected')">❌ Tolak</button>` : ""}
                      <button type="button" class="btn-sm" onclick="app.deleteGsmLeaveRequest('${esc(r.id)}')">🗑️</button>
                    </div>
                  ` : ""}
                </div>
              `;
            }).join("")}
          </div>
        `}
      </div>
    `;
  }

  // ==================== SUB-TAB 3: RIWAYAT ABSENSI & BUKTI JOBDESK ====================
  function renderRiwayatPanel() {
    const months = getAvailableMonths();
    const rows = jState.attendance.filter(a =>
      (a.monthId === jState.selectedMonth || (a.date || "").startsWith(jState.selectedMonth)) &&
      (jState.selectedMemberFilter === "ALL" || a.memberId === jState.selectedMemberFilter)
    );

    return `
      <div class="card-block">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px;">
          <h3 style="margin:0;font-size:15.5px;">🕒 Riwayat Absensi &amp; Bukti Jobdesk (${rows.length} Catatan)</h3>
          <div style="display:flex;align-items:center;gap:8px;">
            <span class="muted-sm">Bulan:</span>
            <select class="select-input" style="width:auto;font-size:12.5px;padding:6px 10px;" onchange="app.selectJobdeskMonth(this.value)">
              ${months.map(m => `<option value="${esc(m)}" ${m === jState.selectedMonth ? "selected" : ""}>${esc(fmtMonthLabelJob(m))}</option>`).join("")}
            </select>
          </div>
        </div>

        ${rows.length === 0 ? `<div class="empty-state" style="padding:26px;">Belum ada riwayat absensi &amp; bukti jobdesk pada bulan ${esc(fmtMonthLabelJob(jState.selectedMonth))}.</div>` : `
          <div class="table-scroll">
            <table class="jd-table">
              <thead>
                <tr>
                  <th>Tanggal</th>
                  <th>Anggota Tim</th>
                  <th>Masuk &amp; Keluar</th>
                  <th>Status</th>
                  <th>Jobdesk &amp; Bukti Foto</th>
                </tr>
              </thead>
              <tbody>
                ${rows.map(a => {
                  const m = GSM_TEAM_MEMBERS.find(x => x.id === a.memberId);
                  const schedJobs = jState.jobdesks.filter(j => isJobdeskScheduledOnDate(j, a.date, a.memberId));
                  const doneJobs = schedJobs.filter(j => a.tasks?.[j.id]?.done);
                  const stHtml = a.status === "telat"
                    ? `<span class="jd-status-pill is-warn">Telat<br/>${a.lateMinutes}m</span>`
                    : (a.checkInTime ? `<span class="jd-status-pill is-ok">Tepat<br/>Waktu</span>` : `<span class="jd-status-pill is-neutral">Tugas<br/>Saja</span>`);
                  return `
                    <tr>
                      <td class="mono" style="white-space:nowrap;font-weight:700;">${esc(fmtDateShortJob(a.date))}</td>
                      <td>
                        <strong>${esc(m?.shortName || a.memberName)}</strong>
                        <div class="muted-sm" style="font-size:11px;">${esc(m?.code || "")}</div>
                      </td>
                      <td style="white-space:nowrap;font-size:12px;">
                        <div>Masuk: <strong>${esc(a.checkInTime || "—")}</strong> ${a.checkInPhoto ? `<a href="#" onclick="event.preventDefault();app.previewJobdeskPhoto('${esc(a.id)}','in')">📷 Foto</a>` : ""}</div>
                        ${a.checkInLoc ? `<div class="muted-sm" style="font-size:10.5px;">📍 ${esc(a.checkInLoc)}</div>` : ""}
                        <div>Keluar: <strong>${esc(a.checkOutTime || "—")}</strong> ${a.checkOutPhoto ? `<a href="#" onclick="event.preventDefault();app.previewJobdeskPhoto('${esc(a.id)}','out')">📷 Foto</a>` : ""}</div>
                      </td>
                      <td>${stHtml}</td>
                      <td>
                        <div style="font-weight:700;font-size:12.5px;margin-bottom:4px;">${doneJobs.length} / ${schedJobs.length} Selesai</div>
                        <div style="display:flex;flex-wrap:wrap;gap:4px;">
                          ${doneJobs.map(j => {
                            const tRec = a.tasks?.[j.id];
                            return `<button type="button" class="jd-proof-chip" onclick="app.previewJobdeskPhoto('${esc(a.id)}','task','${esc(j.id)}')" title="${esc(tRec?.note || j.title)}">${tRec?.photo ? "📷 " : "✅ "}${esc(j.title)}</button>`;
                          }).join("")}
                        </div>
                      </td>
                    </tr>
                  `;
                }).join("")}
              </tbody>
            </table>
          </div>
        `}
      </div>
    `;
  }

  // ==================== SUB-TAB 4: REKAP KPI BULANAN (40% HADIR + 60% JOBDESK) ====================
  function renderRekapKpiPanel() {
    const months = getAvailableMonths();
    const todayIso = getState().todayIso || getLocalTodayIsoJob();
    const targetMembers = jState.selectedMemberFilter === "ALL"
      ? GSM_TEAM_MEMBERS
      : GSM_TEAM_MEMBERS.filter(m => m.id === jState.selectedMemberFilter);

    const kpiRows = computeMonthlyKpiSummary({
      members: targetMembers,
      jobdesks: jState.jobdesks,
      attendanceList: jState.attendance,
      leaveRequests: jState.leaveRequests,
      schedule: jState.schedule,
      monthId: jState.selectedMonth,
      todayIso
    });

    const attW = jState.schedule.attendanceWeight ?? 40;
    const jobW = jState.schedule.jobdeskWeight ?? 60;

    return `
      <div class="card-block">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap;margin-bottom:14px;">
          <div>
            <h3 style="margin:0;font-size:15.5px;">🏆 Rekap KPI Bulanan Tim GSM (Kehadiran ${attW}% + Jobdesk ${jobW}%)</h3>
            <div class="muted-sm" style="margin-top:2px;">Evaluasi otomatis kedisiplinan absensi dan ketuntasan jobdesk harian. Izin yang di-ACC tidak mengurangi KPI.</div>
          </div>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
            <select class="select-input" style="width:auto;font-size:12.5px;padding:7px 10px;" onchange="app.selectJobdeskMonth(this.value)">
              ${months.map(m => `<option value="${esc(m)}" ${m === jState.selectedMonth ? "selected" : ""}>${esc(fmtMonthLabelJob(m))}</option>`).join("")}
            </select>
            <button type="button" class="btn-primary" onclick="app.exportJobdeskKpiCsv()">📊 Ekspor KPI (Excel/CSV)</button>
          </div>
        </div>

        <div class="table-scroll">
          <table class="jd-table jd-kpi-table">
            <thead>
              <tr>
                <th>Tim GSM</th>
                <th class="num">Hari Kerja</th>
                <th class="num">Izin (ACC)</th>
                <th class="num">Hadir</th>
                <th class="num">Tepat Waktu</th>
                <th class="num">Telat</th>
                <th class="num">Alpa</th>
                <th class="num">Skor Hadir</th>
                <th class="num">Jobdesk</th>
                <th class="num">Skor Jobdesk</th>
                <th class="num">Skor KPI Total</th>
              </tr>
            </thead>
            <tbody>
              ${kpiRows.map(r => {
                const kpiTone = r.skorKpiTotal >= 80 ? "is-ok" : (r.skorKpiTotal >= 60 ? "is-warn" : "is-danger");
                return `
                  <tr>
                    <td>
                      <strong>${esc(r.member.shortName)}</strong>
                      <div class="muted-sm" style="font-size:11px;">${esc(r.member.code)} • ${esc(r.member.role)}</div>
                    </td>
                    <td class="num mono">${r.workDays}</td>
                    <td class="num mono" style="color:#2563EB;font-weight:700;">${r.izinAcc}</td>
                    <td class="num mono" style="font-weight:700;">${r.hadir}</td>
                    <td class="num mono" style="color:#059669;font-weight:700;">${r.tepatWaktu}</td>
                    <td class="num mono" style="color:#D97706;">${r.telatCount}${r.telatMinutes ? ` (${r.telatMinutes}m)` : ""}</td>
                    <td class="num mono" style="color:#DC2626;">${r.alpa}</td>
                    <td class="num mono" style="font-weight:700;">${r.skorHadir}%</td>
                    <td class="num mono">${r.jobDoneCount}/${r.jobTargetCount}</td>
                    <td class="num mono" style="font-weight:700;">${r.skorJobdesk}%</td>
                    <td class="num"><span class="jd-kpi-badge ${kpiTone}">${r.skorKpiTotal}%</span></td>
                  </tr>
                `;
              }).join("")}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  // ==================== SUB-TAB 5: MANAJEMEN JOBDESK TIM GSM ====================
  function renderJobdeskManagePanel(admin) {
    return `
      <div class="card-block">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:14px;">
          <div>
            <h3 style="margin:0;font-size:15.5px;">📋 Daftar Jobdesk Harian, Mingguan &amp; Bulanan Tim GSM</h3>
            <div class="muted-sm">Atur daftar tugas SOP Griya Sehat Maryam, jenis bukti, bobot KPI, dan pembagian per anggota tim</div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            ${admin && jState.jobdesks.length === 0 ? `<button type="button" class="btn-secondary" onclick="app.seedDefaultGsmJobdesks()">⚡ Muat 9 Jobdesk Standar GSM</button>` : ""}
            ${admin ? `<button type="button" class="btn-primary" onclick="app.openGsmJobdeskModal()">+ Tambah Jobdesk</button>` : ""}
          </div>
        </div>

        ${jState.jobdesks.length === 0 ? `<div class="empty-state" style="padding:26px;">Belum ada daftar jobdesk. Klik <strong>⚡ Muat 9 Jobdesk Standar GSM</strong> atau <strong>+ Tambah Jobdesk</strong>.</div>` : `
          <div class="jd-list">
            ${jState.jobdesks.map(job => {
              const proofTxt = job.proofType === "foto" ? `Target ${job.targetCount} Foto` : (job.proofType === "teks" ? "Laporan Teks" : "Ceklis Saja");
              return `
                <div class="jd-task-row ${job.active === false ? "is-inactive" : ""}">
                  <div class="jd-task-main">
                    <div class="jd-task-title-line">
                      <strong>${esc(job.title)}</strong>
                      <span class="jd-pill is-sched">${esc(formatScheduleBadge(job))}</span>
                      <span class="jd-pill">${esc(proofTxt)} • Bobot ${job.weight}</span>
                      ${job.telegramChatId ? `<span class="jd-pill is-tg">TG: ${esc(job.telegramChatId)}</span>` : ""}
                      ${job.active === false ? `<span class="jd-pill is-off">Nonaktif</span>` : ""}
                    </div>
                    ${job.description ? `<div class="muted-sm" style="margin-top:3px;">${esc(job.description)}</div>` : ""}
                    <div class="muted-sm" style="margin-top:3px;font-size:11.5px;">Target Tim: <strong>${esc(formatAssignedLabel(job))}</strong></div>
                  </div>
                  ${admin ? `
                    <div class="jd-task-acts">
                      <button type="button" class="btn-sm" onclick="app.openGsmJobdeskModal('${esc(job.id)}')" title="Edit jobdesk">✏️</button>
                      <button type="button" class="btn-sm btn-sm-danger" onclick="app.deleteGsmJobdesk('${esc(job.id)}')" title="Hapus jobdesk">🗑️</button>
                    </div>
                  ` : ""}
                </div>
              `;
            }).join("")}
          </div>
        `}
      </div>
    `;
  }

  // ==================== SUB-TAB 6: PENGATURAN JAM KERJA & BOBOT KPI ====================
  function renderJamKerjaPanel(admin) {
    const s = jState.schedule;
    return `
      <div class="card-block">
        <h3 style="margin:0 0 4px;font-size:15.5px;">⏰ Pengaturan Jam Kerja, Toleransi &amp; Bobot KPI GSM</h3>
        <div class="muted-sm" style="margin-bottom:14px;">Menentukan jam masuk/pulang harian Tim GSM, toleransi keterlambatan, dan proporsi nilai Kehadiran vs Jobdesk</div>

        <form onsubmit="app.saveGsmWorkSchedule(event)">
          <div class="three-col" style="margin-bottom:12px;">
            <div class="form-group">
              <label>Bobot Kehadiran (%)</label>
              <input type="number" id="jsAttWeight" min="0" max="100" value="${s.attendanceWeight}" ${!admin ? "disabled" : ""} />
            </div>
            <div class="form-group">
              <label>Bobot Jobdesk (%)</label>
              <input type="number" id="jsJobWeight" min="0" max="100" value="${s.jobdeskWeight}" ${!admin ? "disabled" : ""} />
              <small class="ref-hint">Total Kehadiran + Jobdesk wajib 100%</small>
            </div>
            <div class="form-group">
              <label>Toleransi Telat (Menit)</label>
              <input type="number" id="jsTolerance" min="0" max="180" value="${s.lateToleranceMin}" ${!admin ? "disabled" : ""} />
            </div>
          </div>

          <div class="form-group" style="margin-bottom:14px;">
            <label>Chat ID / Grup Telegram Default Laporan Jobdesk (Opsional)</label>
            <input type="text" id="jsDefTgChat" maxlength="80" value="${esc(s.defaultTelegramChatId || "")}" placeholder="Kosongkan = pakai Telegram HP Admin dari Pengaturan Notif" ${!admin ? "disabled" : ""} />
          </div>

          <div class="table-scroll" style="margin-bottom:14px;">
            <table class="jd-table">
              <thead>
                <tr><th>Hari</th><th>Hari Kerja Aktif</th><th>Jam Masuk (WIB)</th><th>Jam Pulang (WIB)</th></tr>
              </thead>
              <tbody>
                ${DAY_KEYS_ORDER.map(d => {
                  const cfg = s.days?.[d.key] || { active: true, start: "07:30", end: "16:30" };
                  return `
                    <tr>
                      <td><strong>${esc(d.label)}</strong></td>
                      <td>
                        <label style="display:inline-flex;align-items:center;gap:6px;cursor:pointer;">
                          <input type="checkbox" id="jsDayAct_${d.key}" ${cfg.active ? "checked" : ""} ${!admin ? "disabled" : ""} />
                          <span>${cfg.active ? "Aktif" : "Libur / Fleksibel"}</span>
                        </label>
                      </td>
                      <td><input type="time" id="jsDayStart_${d.key}" value="${esc(cfg.start)}" class="select-input" style="width:130px;padding:6px 8px;" ${!admin ? "disabled" : ""} /></td>
                      <td><input type="time" id="jsDayEnd_${d.key}" value="${esc(cfg.end)}" class="select-input" style="width:130px;padding:6px 8px;" ${!admin ? "disabled" : ""} /></td>
                    </tr>
                  `;
                }).join("")}
              </tbody>
            </table>
          </div>

          ${admin ? `<button type="submit" id="btnSaveWorkSched" class="btn-primary">☁️ Simpan Jam Kerja &amp; Bobot KPI</button>` : ""}
        </form>
      </div>
    `;
  }

  // ==================== ACTIONS: SEED, JOBDESK CRUD, ATTENDANCE, PROOF, LEAVE, CSV ====================

  async function seedDefaultJobdesks() {
    if (!isAdmin()) return;
    const email = getState().profile?.email || "admin@gsm";
    const nowIso = new Date().toISOString();
    try {
      const batch = writeBatch(db);
      DEFAULT_GSM_JOBDESKS.forEach(j => {
        batch.set(doc(db, "gsmJobdesks", j.id), {
          ...j,
          createdBy: email,
          updatedAt: nowIso,
          updatedBy: email
        });
      });
      await batch.commit();
      showToast("✅ 9 Jobdesk Standar SOP GSM berhasil dimuat ke Cloud!");
    } catch (err) {
      showToast("❌ Gagal memuat jobdesk standar: " + err.message);
    }
  }

  function renderJobdeskModalChips() {
    document.querySelectorAll("#jdSchedTypeBtns button").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.val === jState.formScheduleType);
    });
    document.querySelectorAll("#jdProofTypeBtns button").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.val === jState.formProofType);
    });
    document.getElementById("jdWeekdaysRow")?.classList.toggle("hidden", jState.formScheduleType !== "mingguan");
    document.getElementById("jdDateRangeRow")?.classList.toggle("hidden", jState.formScheduleType !== "rentang" && jState.formScheduleType !== "sekali");
    document.getElementById("jdDateEndWrap")?.classList.toggle("hidden", jState.formScheduleType === "sekali");

    const wdWrap = document.getElementById("jdWeekdaysChips");
    if (wdWrap) {
      wdWrap.innerHTML = DAY_KEYS_ORDER.map(d => {
        const on = jState.formWeekdays.includes(d.key);
        return `<button type="button" class="qtag-chip ${on ? "active" : ""}" onclick="app.toggleGsmJobdeskWeekday('${d.key}')">${esc(d.label)}</button>`;
      }).join("");
    }
    const memWrap = document.getElementById("jdAssignedMemberChips");
    if (memWrap) {
      memWrap.innerHTML = GSM_TEAM_MEMBERS.map(m => {
        const on = jState.formAssignedMembers.includes(m.id);
        return `<button type="button" class="qtag-chip ${on ? "active" : ""}" onclick="app.toggleGsmJobdeskMember('${esc(m.id)}')">${on ? "✓ " : ""}${esc(m.shortName)}</button>`;
      }).join("");
    }
  }

  function openJobdeskModal(jobId = null) {
    if (!isAdmin()) return;
    const job = jobId ? jState.jobdesks.find(j => j.id === jobId) : null;
    jState.editingJobId = job ? job.id : null;
    jState.formScheduleType = job ? (job.scheduleType || "harian") : "harian";
    jState.formProofType = job ? (job.proofType || "foto") : "foto";
    jState.formWeekdays = job?.weekdays ? [...job.weekdays] : ["jumat"];
    jState.formAssignedMembers = job?.assignedMembers ? [...job.assignedMembers] : [];

    document.getElementById("jdModalTitle").textContent = job ? "✏️ Edit Jobdesk Tim GSM" : "📋 Tambah Jobdesk Tim GSM";
    document.getElementById("jdTitle").value = job ? job.title : "";
    document.getElementById("jdDesc").value = job ? (job.description || "") : "";
    document.getElementById("jdDateStart").value = job ? (job.dateStart || "") : "";
    document.getElementById("jdDateEnd").value = job ? (job.dateEnd || "") : "";
    document.getElementById("jdTargetCount").value = String(job ? (job.targetCount ?? 1) : 1);
    document.getElementById("jdWeight").value = String(job ? (job.weight ?? 1) : 1);
    document.getElementById("jdOrder").value = String(job ? (job.order ?? 1) : (jState.jobdesks.length + 1));
    document.getElementById("jdTgChat").value = job ? (job.telegramChatId || "") : "";
    document.getElementById("jdActive").checked = job ? (job.active !== false) : true;

    renderJobdeskModalChips();
    document.getElementById("modalGsmJobdesk").classList.remove("hidden");
  }

  async function saveJobdesk(e) {
    e.preventDefault();
    if (!isAdmin() || jState.saving) return;
    jState.saving = true;
    const btn = document.getElementById("btnSaveGsmJobdesk");
    if (btn) btn.disabled = true;
    try {
      const title = (document.getElementById("jdTitle").value || "").trim().slice(0, 160);
      if (!title) throw new Error("Judul tugas wajib diisi.");
      const description = (document.getElementById("jdDesc").value || "").trim().slice(0, 500);
      const targetCount = Math.max(1, Math.min(50, parseInt(document.getElementById("jdTargetCount").value, 10) || 1));
      const weight = Math.max(1, Math.min(20, parseInt(document.getElementById("jdWeight").value, 10) || 1));
      const order = Math.max(0, Math.min(999, parseInt(document.getElementById("jdOrder").value, 10) || 0));
      const telegramChatId = (document.getElementById("jdTgChat").value || "").trim().slice(0, 80);
      const active = Boolean(document.getElementById("jdActive").checked);
      const dateStart = (jState.formScheduleType === "rentang" || jState.formScheduleType === "sekali")
        ? (document.getElementById("jdDateStart").value || "")
        : "";
      const dateEnd = jState.formScheduleType === "rentang"
        ? (document.getElementById("jdDateEnd").value || "")
        : "";
      const weekdays = jState.formScheduleType === "mingguan" ? jState.formWeekdays : [];
      const existing = jState.editingJobId ? jState.jobdesks.find(j => j.id === jState.editingJobId) : null;
      const id = existing ? existing.id : slugIdJob("jbgsm");
      const email = getState().profile?.email || "admin@gsm";

      await setDoc(doc(db, "gsmJobdesks", id), {
        id, title, description,
        scheduleType: jState.formScheduleType,
        weekdays, dateStart, dateEnd,
        proofType: jState.formProofType,
        targetCount, weight, order, telegramChatId,
        assignedMembers: [...jState.formAssignedMembers],
        active,
        createdBy: existing?.createdBy || email,
        updatedAt: new Date().toISOString(),
        updatedBy: email
      });
      closeModal("modalGsmJobdesk");
      showToast(`✅ Jobdesk "${title}" tersimpan!`);
    } catch (err) {
      showToast("❌ Gagal menyimpan jobdesk: " + err.message);
    } finally {
      jState.saving = false;
      if (btn) btn.disabled = false;
    }
  }

  async function deleteJobdesk(jobId) {
    if (!isAdmin()) return;
    const job = jState.jobdesks.find(j => j.id === jobId);
    if (!job || !confirm(`Hapus jobdesk "${job.title}"?`)) return;
    try {
      await deleteDoc(doc(db, "gsmJobdesks", jobId));
      showToast("🗑️ Jobdesk dihapus");
    } catch (err) {
      showToast("❌ Gagal menghapus: " + err.message);
    }
  }

  function openAttModal(mode, memberId) {
    if (!canWriteClinical()) return;
    jState.attMode = mode === "out" ? "out" : "in";
    jState.attMemberId = memberId || getActiveMemberForToday();
    jState.attPhotoDataUrl = "";
    const m = GSM_TEAM_MEMBERS.find(x => x.id === jState.attMemberId);
    document.getElementById("jaModalTitle").textContent = mode === "out" ? `🏠 Absen Pulang — ${m?.shortName || ""}` : `📸 Absen Masuk — ${m?.shortName || ""}`;
    document.getElementById("jaTime").value = getNowTimeWib();
    document.getElementById("jaNote").value = "";
    const fileEl = document.getElementById("jaPhotoFile");
    if (fileEl) fileEl.value = "";
    const prevEl = document.getElementById("jaPhotoPreview");
    if (prevEl) prevEl.innerHTML = "";
    document.getElementById("modalGsmAttendance").classList.remove("hidden");
  }

  async function handleAttPhotoSelect(ev) {
    const file = ev?.target?.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressPhotoFile(file, 560, 0.62);
      jState.attPhotoDataUrl = dataUrl;
      const prevEl = document.getElementById("jaPhotoPreview");
      if (prevEl) prevEl.innerHTML = `<img src="${dataUrl}" alt="Preview foto absensi" style="max-height:140px;border-radius:10px;border:1px solid #CBD5E1;margin-top:6px;" />`;
    } catch (err) {
      showToast("❌ Gagal memproses foto: " + err.message);
    }
  }

  async function submitAttendance(e) {
    e.preventDefault();
    if (!canWriteClinical() || jState.saving) return;
    jState.saving = true;
    const btn = document.getElementById("btnSaveGsmAtt");
    if (btn) btn.disabled = true;
    try {
      const todayIso = getState().todayIso || getLocalTodayIsoJob();
      const member = GSM_TEAM_MEMBERS.find(x => x.id === jState.attMemberId) || GSM_TEAM_MEMBERS[0];
      const attId = `${todayIso}_${member.id}`;
      const existing = jState.attendance.find(a => a.id === attId) || null;
      const timeVal = (document.getElementById("jaTime").value || getNowTimeWib()).slice(0, 20);
      const note = (document.getElementById("jaNote").value || "").trim().slice(0, 500);
      const useGps = Boolean(document.getElementById("jaUseGps")?.checked);
      const gpsLoc = useGps ? await getCurrentPositionOptional() : "";
      const email = getState().profile?.email || "petugas@gsm";

      const dk = getDayKeyFromIso(todayIso);
      const daySched = jState.schedule.days?.[dk] || { active: true, start: "07:30", end: "16:30" };
      const lateEval = jState.attMode === "in"
        ? computeLateMinutes(timeVal, daySched.start, jState.schedule.lateToleranceMin)
        : { status: existing?.status || "tepat_waktu", lateMinutes: existing?.lateMinutes || 0 };

      const payload = {
        id: attId,
        date: todayIso,
        monthId: todayIso.slice(0, 7),
        memberId: member.id,
        memberName: member.name,
        checkInTime: jState.attMode === "in" ? timeVal : (existing?.checkInTime || ""),
        checkInPhoto: jState.attMode === "in" ? (jState.attPhotoDataUrl || existing?.checkInPhoto || "") : (existing?.checkInPhoto || ""),
        checkInLoc: jState.attMode === "in" ? (gpsLoc || existing?.checkInLoc || "") : (existing?.checkInLoc || ""),
        checkOutTime: jState.attMode === "out" ? timeVal : (existing?.checkOutTime || ""),
        checkOutPhoto: jState.attMode === "out" ? (jState.attPhotoDataUrl || existing?.checkOutPhoto || "") : (existing?.checkOutPhoto || ""),
        checkOutLoc: jState.attMode === "out" ? (gpsLoc || existing?.checkOutLoc || "") : (existing?.checkOutLoc || ""),
        status: lateEval.status,
        lateMinutes: lateEval.lateMinutes,
        tasks: existing?.tasks || {},
        notes: note || existing?.notes || "",
        createdBy: existing?.createdBy || email,
        updatedAt: new Date().toISOString(),
        updatedBy: email
      };

      await setDoc(doc(db, "gsmAttendance", attId), payload);
      closeModal("modalGsmAttendance");
      showToast(jState.attMode === "in"
        ? `✅ Absen Masuk ${member.shortName} (${timeVal} — ${lateEval.status === "telat" ? `Telat ${lateEval.lateMinutes}m` : "Tepat Waktu"}) tersimpan!`
        : `✅ Absen Pulang ${member.shortName} (${timeVal}) tersimpan!`);
    } catch (err) {
      showToast("❌ Gagal menyimpan absensi: " + err.message);
    } finally {
      jState.saving = false;
      if (btn) btn.disabled = false;
    }
  }

  async function toggleQuickTask(memberId, jobId) {
    if (!canWriteClinical()) return;
    const todayIso = getState().todayIso || getLocalTodayIsoJob();
    const member = GSM_TEAM_MEMBERS.find(x => x.id === memberId) || GSM_TEAM_MEMBERS[0];
    const attId = `${todayIso}_${member.id}`;
    const existing = jState.attendance.find(a => a.id === attId) || null;
    const curTasks = { ...(existing?.tasks || {}) };
    const wasDone = Boolean(curTasks[jobId]?.done);
    if (wasDone) delete curTasks[jobId];
    else curTasks[jobId] = { done: true, time: getNowTimeWib(), note: "", photo: "" };

    const email = getState().profile?.email || "petugas@gsm";
    try {
      await setDoc(doc(db, "gsmAttendance", attId), {
        id: attId,
        date: todayIso,
        monthId: todayIso.slice(0, 7),
        memberId: member.id,
        memberName: member.name,
        checkInTime: existing?.checkInTime || "",
        checkInPhoto: existing?.checkInPhoto || "",
        checkInLoc: existing?.checkInLoc || "",
        checkOutTime: existing?.checkOutTime || "",
        checkOutPhoto: existing?.checkOutPhoto || "",
        checkOutLoc: existing?.checkOutLoc || "",
        status: existing?.status || "",
        lateMinutes: existing?.lateMinutes || 0,
        tasks: curTasks,
        notes: existing?.notes || "",
        createdBy: existing?.createdBy || email,
        updatedAt: new Date().toISOString(),
        updatedBy: email
      });
      showToast(wasDone ? "↺ Ceklis jobdesk dibatalkan" : "✅ Jobdesk ditandai selesai!");
    } catch (err) {
      showToast("❌ Gagal memperbarui jobdesk: " + err.message);
    }
  }

  function openProofModal(memberId, jobId) {
    if (!canWriteClinical()) return;
    const todayIso = getState().todayIso || getLocalTodayIsoJob();
    const job = jState.jobdesks.find(j => j.id === jobId);
    if (!job) return;
    const attId = `${todayIso}_${memberId}`;
    const existing = jState.attendance.find(a => a.id === attId);
    const tRec = existing?.tasks?.[jobId] || null;
    jState.proofTarget = { memberId, date: todayIso, jobId };
    jState.proofPhotoDataUrl = tRec?.photo || "";

    document.getElementById("jpModalTitle").textContent = job.proofType === "foto" ? `📷 Upload Bukti — ${job.title}` : `📝 Laporan Tugas — ${job.title}`;
    document.getElementById("jpModalSub").textContent = job.description || "Lampirkan bukti penyelesaian tugas hari ini";
    document.getElementById("jpNote").value = tRec?.note || "";
    document.getElementById("jpPhotoWrap")?.classList.toggle("hidden", job.proofType !== "foto");
    const fileEl = document.getElementById("jpPhotoFile");
    if (fileEl) fileEl.value = "";
    const prevEl = document.getElementById("jpPhotoPreview");
    if (prevEl) {
      prevEl.innerHTML = jState.proofPhotoDataUrl
        ? `<img src="${jState.proofPhotoDataUrl}" alt="Bukti foto" style="max-height:160px;border-radius:10px;border:1px solid #CBD5E1;margin-top:6px;" />`
        : "";
    }
    document.getElementById("modalGsmTaskProof").classList.remove("hidden");
  }

  async function handleProofPhotoSelect(ev) {
    const file = ev?.target?.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressPhotoFile(file, 640, 0.65);
      jState.proofPhotoDataUrl = dataUrl;
      const prevEl = document.getElementById("jpPhotoPreview");
      if (prevEl) prevEl.innerHTML = `<img src="${dataUrl}" alt="Preview bukti" style="max-height:160px;border-radius:10px;border:1px solid #CBD5E1;margin-top:6px;" />`;
    } catch (err) {
      showToast("❌ Gagal memproses foto: " + err.message);
    }
  }

  async function submitTaskProof(e) {
    e.preventDefault();
    if (!canWriteClinical() || !jState.proofTarget || jState.saving) return;
    const { memberId, date, jobId } = jState.proofTarget;
    const job = jState.jobdesks.find(j => j.id === jobId);
    const note = (document.getElementById("jpNote").value || "").trim().slice(0, 400);
    if (job?.proofType === "foto" && !jState.proofPhotoDataUrl) {
      showToast("⚠️ Tugas ini mewajibkan upload foto bukti.");
      return;
    }
    if (job?.proofType === "teks" && !note) {
      showToast("⚠️ Isi laporan singkat terlebih dahulu.");
      return;
    }

    jState.saving = true;
    const btn = document.getElementById("btnSaveGsmProof");
    if (btn) btn.disabled = true;
    try {
      const member = GSM_TEAM_MEMBERS.find(x => x.id === memberId) || GSM_TEAM_MEMBERS[0];
      const attId = `${date}_${member.id}`;
      const existing = jState.attendance.find(a => a.id === attId) || null;
      const curTasks = { ...(existing?.tasks || {}) };
      curTasks[jobId] = {
        done: true,
        time: getNowTimeWib(),
        note,
        photo: jState.proofPhotoDataUrl || ""
      };
      const email = getState().profile?.email || "petugas@gsm";

      await setDoc(doc(db, "gsmAttendance", attId), {
        id: attId,
        date,
        monthId: date.slice(0, 7),
        memberId: member.id,
        memberName: member.name,
        checkInTime: existing?.checkInTime || "",
        checkInPhoto: existing?.checkInPhoto || "",
        checkInLoc: existing?.checkInLoc || "",
        checkOutTime: existing?.checkOutTime || "",
        checkOutPhoto: existing?.checkOutPhoto || "",
        checkOutLoc: existing?.checkOutLoc || "",
        status: existing?.status || "",
        lateMinutes: existing?.lateMinutes || 0,
        tasks: curTasks,
        notes: existing?.notes || "",
        createdBy: existing?.createdBy || email,
        updatedAt: new Date().toISOString(),
        updatedBy: email
      });

      if (job?.telegramChatId) {
        sendTelegramOptional(
          `✅ <b>LAPORAN JOBDESK TIM GSM</b>\n👤 <b>${esc(member.name)}</b>\n📋 ${esc(job.title)}\n🕒 ${esc(fmtDateShortJob(date))} (${getNowTimeWib()} WIB)${note ? `\n📝 ${esc(note)}` : ""}`,
          job.telegramChatId
        );
      }

      closeModal("modalGsmTaskProof");
      showToast(`✅ Bukti "${job?.title || "Jobdesk"}" tersimpan!`);
    } catch (err) {
      showToast("❌ Gagal menyimpan bukti: " + err.message);
    } finally {
      jState.saving = false;
      if (btn) btn.disabled = false;
    }
  }

  function previewPhoto(attId, kind, jobId = "") {
    const a = jState.attendance.find(x => x.id === attId);
    if (!a) return;
    let src = "";
    let caption = "";
    if (kind === "in") { src = a.checkInPhoto; caption = `Foto Absen Masuk • ${a.memberName} (${fmtDateShortJob(a.date)} ${a.checkInTime})`; }
    else if (kind === "out") { src = a.checkOutPhoto; caption = `Foto Absen Pulang • ${a.memberName} (${fmtDateShortJob(a.date)} ${a.checkOutTime})`; }
    else if (kind === "task") {
      const tRec = a.tasks?.[jobId];
      const job = jState.jobdesks.find(j => j.id === jobId);
      src = tRec?.photo || "";
      caption = `${job?.title || "Jobdesk"} • ${a.memberName} (${fmtDateShortJob(a.date)} ${tRec?.time || ""})${tRec?.note ? ` — ${tRec.note}` : ""}`;
    }
    const bodyEl = document.getElementById("jpViewBody");
    const titleEl = document.getElementById("jpViewTitle");
    if (titleEl) titleEl.textContent = "📷 Bukti Dokumentasi GSM";
    if (bodyEl) {
      bodyEl.innerHTML = `
        <div style="font-size:13px;font-weight:600;margin-bottom:10px;color:#334155;">${esc(caption)}</div>
        ${src ? `<img src="${src}" alt="Bukti" style="width:100%;max-height:460px;object-fit:contain;border-radius:10px;border:1px solid #E2E8F0;" />` : `<div class="muted-sm">Tidak ada lampiran foto (hanya catatan teks / ceklis).</div>`}
      `;
    }
    document.getElementById("modalGsmPhotoView").classList.remove("hidden");
  }

  async function submitLeaveRequest(e) {
    e.preventDefault();
    if (!canWriteClinical() || jState.saving) return;
    jState.saving = true;
    const btn = document.getElementById("btnSubmitLeaveReq");
    if (btn) btn.disabled = true;
    try {
      const memberId = isAdmin() ? (document.getElementById("jdLeaveMember").value || resolveOwnMemberId()) : resolveOwnMemberId();
      const member = GSM_TEAM_MEMBERS.find(x => x.id === memberId) || GSM_TEAM_MEMBERS[0];
      const category = document.getElementById("jdLeaveCat").value || "amal_sholeh";
      const date = document.getElementById("jdLeaveDate").value || getState().todayIso;
      const endDate = document.getElementById("jdLeaveEndDate").value || date;
      const reason = (document.getElementById("jdLeaveReason").value || "").trim().slice(0, 600);
      if (!reason) throw new Error("Keterangan alasan wajib diisi.");
      const id = slugIdJob("izin");
      const email = getState().profile?.email || "petugas@gsm";

      await setDoc(doc(db, "gsmLeaveRequests", id), {
        id, date, endDate: endDate >= date ? endDate : date,
        monthId: date.slice(0, 7),
        memberId: member.id,
        memberName: member.name,
        category, reason,
        status: "pending",
        reviewedBy: "", reviewedAt: "", reviewNote: "",
        createdBy: email,
        updatedAt: new Date().toISOString(),
        updatedBy: email
      });

      const catLabel = LEAVE_CATEGORIES[category]?.label || category;
      sendTelegramOptional(
        `📝 <b>PENGAJUAN IZIN / KONFIRMASI TIM GSM</b>\n━━━━━━━━━━━━━━━━━━━━\n👤 <b>${esc(member.name)}</b>\n🏷️ <b>Jenis:</b> ${esc(catLabel)}\n📅 <b>Tanggal:</b> ${esc(fmtDateShortJob(date))}${endDate > date ? ` – ${esc(fmtDateShortJob(endDate))}` : ""}\n📝 <b>Alasan:</b> ${esc(reason)}\n━━━━━━━━━━━━━━━━━━━━\n<i>Buka GSM Workspace → Absensi &amp; Jobdesk → Pengajuan Izin untuk ACC / Tolak.</i>`
      );

      document.getElementById("jdLeaveReason").value = "";
      showToast("✅ Pengajuan izin terkirim ke Koordinator!");
    } catch (err) {
      showToast("❌ Gagal mengajukan izin: " + err.message);
    } finally {
      jState.saving = false;
      if (btn) btn.disabled = false;
    }
  }

  async function reviewLeaveRequest(reqId, decision) {
    if (!isAdmin()) return;
    const req = jState.leaveRequests.find(r => r.id === reqId);
    if (!req) return;
    const email = getState().profile?.email || "admin@gsm";
    const name = getState().profile?.name || "Admin";
    try {
      await setDoc(doc(db, "gsmLeaveRequests", reqId), {
        ...req,
        status: decision === "approved" ? "approved" : "rejected",
        reviewedBy: name,
        reviewedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        updatedBy: email
      });
      showToast(decision === "approved" ? `✅ Izin ${req.memberName} di-ACC` : `❌ Izin ${req.memberName} ditolak`);
    } catch (err) {
      showToast("❌ Gagal memperbarui status izin: " + err.message);
    }
  }

  async function deleteLeaveRequest(reqId) {
    if (!isAdmin()) return;
    if (!confirm("Hapus pengajuan izin ini?")) return;
    try {
      await deleteDoc(doc(db, "gsmLeaveRequests", reqId));
      showToast("🗑️ Pengajuan izin dihapus");
    } catch (err) {
      showToast("❌ Gagal menghapus: " + err.message);
    }
  }

  async function saveWorkSchedule(e) {
    e.preventDefault();
    if (!isAdmin() || jState.saving) return;
    jState.saving = true;
    const btn = document.getElementById("btnSaveWorkSched");
    if (btn) btn.disabled = true;
    try {
      const attendanceWeight = parseInt(document.getElementById("jsAttWeight").value, 10);
      const jobdeskWeight = parseInt(document.getElementById("jsJobWeight").value, 10);
      const lateToleranceMin = parseInt(document.getElementById("jsTolerance").value, 10) || 0;
      const defaultTelegramChatId = (document.getElementById("jsDefTgChat").value || "").trim().slice(0, 80);
      if (attendanceWeight + jobdeskWeight !== 100) {
        throw new Error(`Total Bobot Kehadiran (${attendanceWeight}%) + Jobdesk (${jobdeskWeight}%) wajib berjumlah 100%!`);
      }
      const days = {};
      DAY_KEYS_ORDER.forEach(d => {
        days[d.key] = {
          active: Boolean(document.getElementById(`jsDayAct_${d.key}`)?.checked),
          start: document.getElementById(`jsDayStart_${d.key}`)?.value || "07:30",
          end: document.getElementById(`jsDayEnd_${d.key}`)?.value || "16:30"
        };
      });
      const email = getState().profile?.email || "admin@gsm";
      await setDoc(doc(db, "appSettings", "gsmWorkSchedule"), {
        attendanceWeight,
        jobdeskWeight,
        lateToleranceMin: Math.max(0, Math.min(180, lateToleranceMin)),
        defaultTelegramChatId,
        days,
        updatedAt: new Date().toISOString(),
        updatedBy: email
      });
      showToast("✅ Jam Kerja & Bobot KPI Tim GSM tersimpan!");
    } catch (err) {
      showToast("❌ Gagal menyimpan: " + err.message);
    } finally {
      jState.saving = false;
      if (btn) btn.disabled = false;
    }
  }

  function exportKpiCsv() {
    const todayIso = getState().todayIso || getLocalTodayIsoJob();
    const kpiRows = computeMonthlyKpiSummary({
      members: GSM_TEAM_MEMBERS,
      jobdesks: jState.jobdesks,
      attendanceList: jState.attendance,
      leaveRequests: jState.leaveRequests,
      schedule: jState.schedule,
      monthId: jState.selectedMonth,
      todayIso
    });
    const headers = [
      "Kode", "Nama Tim GSM", "Peran", "Hari Kerja", "Izin (ACC)", "Hadir",
      "Tepat Waktu", "Telat (kali)", "Total Telat (mnt)", "Alpa",
      "Skor Hadir (%)", "Jobdesk Selesai", "Jobdesk Target", "Skor Jobdesk (%)", "Skor KPI Total (%)"
    ];
    const lines = [headers.map(safeCsvCell).join(",")];
    kpiRows.forEach(r => {
      lines.push([
        r.member.code, r.member.name, r.member.role, r.workDays, r.izinAcc, r.hadir,
        r.tepatWaktu, r.telatCount, r.telatMinutes, r.alpa,
        r.skorHadir, r.jobDoneCount, r.jobTargetCount, r.skorJobdesk, r.skorKpiTotal
      ].map(safeCsvCell).join(","));
    });
    const blob = new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `Rekap_KPI_Absensi_Jobdesk_GSM_${jState.selectedMonth}.csv`;
    a.click();
    showToast(`📊 Rekap KPI Tim GSM (${fmtMonthLabelJob(jState.selectedMonth)}) diunduh!`);
  }

  return {
    startListeners,
    cleanup,
    render,
    getPendingLeaveCount,
    setSubTab: (t) => { jState.subTab = t; render(); },
    setMemberFilter: (m) => { jState.selectedMemberFilter = m; render(); },
    selectMonth: (m) => { jState.selectedMonth = m; render(); },
    seedDefaultJobdesks,
    openJobdeskModal,
    setFormScheduleType: (t) => { jState.formScheduleType = t; renderJobdeskModalChips(); },
    setFormProofType: (t) => { jState.formProofType = t; renderJobdeskModalChips(); },
    toggleFormWeekday: (k) => {
      const idx = jState.formWeekdays.indexOf(k);
      if (idx >= 0) jState.formWeekdays.splice(idx, 1);
      else jState.formWeekdays.push(k);
      renderJobdeskModalChips();
    },
    toggleFormMember: (id) => {
      const idx = jState.formAssignedMembers.indexOf(id);
      if (idx >= 0) jState.formAssignedMembers.splice(idx, 1);
      else jState.formAssignedMembers.push(id);
      renderJobdeskModalChips();
    },
    saveJobdesk,
    deleteJobdesk,
    openAttModal,
    handleAttPhotoSelect,
    submitAttendance,
    toggleQuickTask,
    openProofModal,
    handleProofPhotoSelect,
    submitTaskProof,
    previewPhoto,
    submitLeaveRequest,
    reviewLeaveRequest,
    deleteLeaveRequest,
    saveWorkSchedule,
    exportKpiCsv
  };
}
