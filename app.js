import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  writeBatch,
  runTransaction,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";
import { firebaseConfig, BOOTSTRAP_ADMIN_EMAIL } from "./firebase-config.js";
import {
  VERIFIED_FISIO_BY_MONTH,
  createDefaultKpiTeam,
  createDefaultJikaMetrics,
  calcKpiScore,
  formatRp,
  isFullYearMonthId,
  formatMonthId,
  formatShortMonth,
  PONDOK_ROLES,
  CABANG_UNIT_OPTIONS,
  STATUS_PERAN_OPTIONS,
  PERAN_PONDOK_DIVISI_OPTIONS,
  isPengurusStatusPeran,
  inferCabangUnit,
  inferStatusPeran,
  inferPeranDivisi,
  classifyRakerUnit,
  inferPatientGender,
  inferPatientRole,
  inferPondokRole,
  computeMonthlyRakerAnalytics,
  computeThreeMonthComparison
} from "./raker.js?v=95";
import {
  parseWhatsAppText,
  buildMergePlan,
  canonicalKey,
  parseQuickCheckText,
  composeOfficialPengasuhReport,
  composeDoctorSbarReport
} from "./wa-import.js?v=67";
import {
  KELUHAN_QUICK_TAGS,
  TINDAKAN_CATEGORIES,
  getTindakanCategoryMeta,
  PERKEMBANGAN_QUICK_TAGS,
  CARE_MODES,
  SKIP_SHIFT_REASONS,
  cleanMedicalText,
  computeEwsNews2,
  inferTindakanTags,
  getPatientTodayShifts,
  getShiftResolution,
  buildDailyAppWaPengasuh,
  buildDailyAppDoctorSbar,
  buildTeamCheckSheetWa,
  computeTreatmentAndReferralStats
} from "./clinical-rs.js?v=78";
import { createFinanceController } from "./finance-ui.js?v=103";
import { createKpiController } from "./kpi-ui.js?v=67";
import { createP3aiController } from "./p3ai-ui.js?v=67";
import { createImtController } from "./imt-ui.js?v=97";
import { createRehabController } from "./rehab-ui.js?v=81";
import { createJobdeskController } from "./jobdesk-ui.js?v=102";
import {
  CLINICAL_ROLES,
  DEFAULT_MASTER_POLI,
  normalizeClinicalRoles,
  getClinicalRoleMeta,
  hasClinicalRole,
  slugifyPoliId,
  cleanNik16,
  generateNoRmForPatient,
  findDuplicatePatientsByNikOrDob
} from "./poli-catalog.js?v=93";
import { createPoliController } from "./poli-ui.js?v=97";

// Initialize Firebase App, Auth, and Firestore (with multi-tab offline persistence)
const fbApp = initializeApp(firebaseConfig);
const auth = getAuth(fbApp);
const db = initializeFirestore(fbApp, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() })
});
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

// ==================== AUDIT LOG & PRIVATE CLOUD ARCHIVES ====================
const _inFlightOps = new Set();
let _auditLogCache = [];
let _auditLogFilter = "all";

async function writeAuditLog({ entity, docId, action, summary, before = null, after = null }) {
  try {
    if (!state.profile?.email || !canWriteClinical()) return;
    const nowIso = new Date().toISOString();
    const rand = Math.random().toString(36).slice(2, 7);
    const id = `aud-${Date.now().toString(36)}-${rand}`;
    const trunc = (obj) => {
      if (obj == null) return "";
      const s = typeof obj === "string" ? obj : JSON.stringify(obj);
      return s.length > 1950 ? s.slice(0, 1950) + "…" : s;
    };
    const payload = {
      id,
      entity,
      docId: String(docId || "-").slice(0, 100),
      action,
      summary: String(summary || "-").slice(0, 300),
      actorEmail: state.profile.email.toLowerCase(),
      actorName: (state.profile.name || state.profile.email).slice(0, 100),
      ...(before != null ? { before: trunc(before) } : {}),
      ...(after != null ? { after: trunc(after) } : {}),
      createdAt: nowIso
    };
    await setDoc(doc(db, "auditLogs", id), payload);
  } catch (err) {
    console.warn("Audit log skipped:", err?.code || err?.message);
  }
}

async function loadPrivateArchivesFromCloud() {
  const docIds = ["masyarakatRm", "archive2026_patients", "archive2026_daily", "imtArchive2026", "initialNov2026"];
  try {
    const snaps = await Promise.all(docIds.map(id => getDoc(doc(db, "privateArchives", id))));
    const map = {};
    snaps.forEach((s, i) => {
      if (s.exists() && typeof s.data()?.payloadJson === "string") {
        try { map[docIds[i]] = JSON.parse(s.data().payloadJson); } catch { /* ignore */ }
      }
    });
    if (map.masyarakatRm) {
      window.GSM_MASYARAKAT_RM = map.masyarakatRm;
      state.privateArchivesLoaded.masyarakatRm = map.masyarakatRm.records?.length || 0;
    }
    if (map.archive2026_patients || map.archive2026_daily) {
      const prev = window.GSM_ARCHIVE_2026 || {};
      window.GSM_ARCHIVE_2026 = {
        meta: map.archive2026_patients?.meta || prev.meta || {},
        patients: map.archive2026_patients?.patients || prev.patients || [],
        dailyReports: map.archive2026_daily?.dailyReports || prev.dailyReports || []
      };
      state.privateArchivesLoaded.archive2026Patients = window.GSM_ARCHIVE_2026.patients.length;
      state.privateArchivesLoaded.archive2026Daily = window.GSM_ARCHIVE_2026.dailyReports.length;
    }
    if (map.imtArchive2026) {
      window.GSM_IMT_ARCHIVE_2026 = map.imtArchive2026;
      state.privateArchivesLoaded.imtArchive2026 = map.imtArchive2026.records?.length || 0;
      if (typeof imtCtrl.rebuildMergedRecords === "function") imtCtrl.rebuildMergedRecords();
    }
    if (map.initialNov2026) {
      window.GSM_INITIAL_DATA = map.initialNov2026;
      state.privateArchivesLoaded.initialNov2026 = map.initialNov2026.patients?.length || 0;
    }
  } catch (err) {
    console.warn("Private archive cloud load skipped:", err?.code || err?.message);
  }
}

async function migratePrivateArchivesToCloud() {
  if (!isAdmin() || _inFlightOps.has("migratePrivateArchives")) return;
  _inFlightOps.add("migratePrivateArchives");
  const btn = document.getElementById("btnMigratePrivateArchives");
  const metaEl = document.getElementById("privateArchiveStatusMeta");
  if (btn) btn.disabled = true;
  if (metaEl) metaEl.textContent = "⏳ Mengunggah & memverifikasi 4 arsip privat ke Cloud Firestore...";

  try {
    const email = state.profile.email;
    const nowIso = new Date().toISOString();
    const version = "v65";

    const items = [];
    if (window.GSM_MASYARAKAT_RM?.records?.length) {
      items.push({
        id: "masyarakatRm",
        recordCount: window.GSM_MASYARAKAT_RM.records.length,
        payloadJson: JSON.stringify(window.GSM_MASYARAKAT_RM)
      });
    }
    if (window.GSM_ARCHIVE_2026?.patients?.length) {
      items.push({
        id: "archive2026_patients",
        recordCount: window.GSM_ARCHIVE_2026.patients.length,
        payloadJson: JSON.stringify({ meta: window.GSM_ARCHIVE_2026.meta || {}, patients: window.GSM_ARCHIVE_2026.patients })
      });
    }
    if (window.GSM_ARCHIVE_2026?.dailyReports?.length) {
      items.push({
        id: "archive2026_daily",
        recordCount: window.GSM_ARCHIVE_2026.dailyReports.length,
        payloadJson: JSON.stringify({ dailyReports: window.GSM_ARCHIVE_2026.dailyReports })
      });
    }
    if (window.GSM_IMT_ARCHIVE_2026?.records?.length) {
      items.push({
        id: "imtArchive2026",
        recordCount: window.GSM_IMT_ARCHIVE_2026.records.length,
        payloadJson: JSON.stringify(window.GSM_IMT_ARCHIVE_2026)
      });
    }
    if (window.GSM_INITIAL_DATA?.patients?.length) {
      items.push({
        id: "initialNov2026",
        recordCount: window.GSM_INITIAL_DATA.patients.length,
        payloadJson: JSON.stringify(window.GSM_INITIAL_DATA)
      });
    }

    if (items.length < 5) {
      await loadPrivateArchivesFromCloud();
      const s = state.privateArchivesLoaded;
      if (s.masyarakatRm && s.archive2026Patients && s.archive2026Daily && s.imtArchive2026) {
        const msg = `5/5 arsip privat sudah aktif & terkunci di Cloud Firestore (${s.masyarakatRm} RM/NIK, ${s.archive2026Patients} pasien 2026, ${s.archive2026Daily} hari 2026, ${s.imtArchive2026} IMT).`;
        if (metaEl) metaEl.innerHTML = `<span style="color:#059669;font-weight:700;">✅ ${esc(msg)}</span>`;
        showToast("✅ Verifikasi Cloud Privat sukses — semua 5 arsip aman!");
        return;
      }
      throw new Error(`Hanya ditemukan ${items.length}/5 dataset lokal — pastikan halaman sudah termuat penuh sebelum migrasi.`);
    }

    for (const it of items) {
      await setDoc(doc(db, "privateArchives", it.id), {
        id: it.id,
        version,
        recordCount: it.recordCount,
        payloadJson: it.payloadJson,
        updatedAt: nowIso,
        updatedBy: email
      });
    }

    // Immediate read-back verification!
    await loadPrivateArchivesFromCloud();
    const s = state.privateArchivesLoaded;
    const summary = `5/5 arsip privat terverifikasi di Cloud: ${s.masyarakatRm || 0} RM/NIK, ${s.archive2026Patients || 0} pasien 2026, ${s.archive2026Daily || 0} hari 2026, ${s.imtArchive2026 || 0} IMT, ${s.initialNov2026 || 0} seed Nov`;
    await writeAuditLog({ entity: "archive", docId: "privateArchives", action: "migrate", summary, before: null, after: s });
    if (metaEl) metaEl.innerHTML = `<span style="color:#059669;font-weight:700;">✅ ${esc(summary)}</span>`;
    showToast("✅ 5/5 Arsip Privat tersimpan & terverifikasi di Cloud!");
  } catch (err) {
    console.error("Private archive migration error:", err);
    if (metaEl) metaEl.innerHTML = `<span style="color:#DC2626;">❌ Gagal migrasi: ${esc(err.message)}</span>`;
    showToast("❌ Gagal migrasi arsip privat: " + err.message);
  } finally {
    _inFlightOps.delete("migratePrivateArchives");
    if (btn) btn.disabled = false;
  }
}

function isFinanceOrAuditViewer() {
  return state.profile?.role === "admin" || state.profile?.role === "pimpinan";
}

async function openAuditLogModal() {
  if (!isFinanceOrAuditViewer()) {
    showToast("⚠️ Hanya Admin & Pengawas yang dapat melihat Audit Log.");
    return;
  }
  closeModal("modalStaff");
  const wrap = document.getElementById("auditLogListWrap");
  if (wrap) wrap.innerHTML = `<div class="muted-sm" style="padding:18px;text-align:center;">⏳ Memuat riwayat audit dari Cloud...</div>`;
  document.getElementById("modalAuditLog").classList.remove("hidden");
  try {
    const snap = await getDocs(collection(db, "auditLogs"));
    _auditLogCache = snap.docs
      .map(d => ({ ...d.data(), id: d.id }))
      .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""))
      .slice(0, 150);
    filterAuditLogs("all");
  } catch (err) {
    if (wrap) wrap.innerHTML = `<div class="muted-sm" style="color:#DC2626;padding:16px;">❌ Gagal memuat Audit Log: ${esc(err.message)}</div>`;
  }
}

function filterAuditLogs(f) {
  _auditLogFilter = f || "all";
  document.querySelectorAll("[data-audit-f]").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.auditF === _auditLogFilter);
  });
  const wrap = document.getElementById("auditLogListWrap");
  if (!wrap) return;
  let rows = _auditLogCache;
  if (_auditLogFilter === "clinical") rows = rows.filter(r => ["patient", "checkin", "biodata", "medicalProfile"].includes(r.entity));
  else if (_auditLogFilter === "imt") rows = rows.filter(r => r.entity === "imt");
  else if (_auditLogFilter === "finance") rows = rows.filter(r => ["financeSale", "financeExpense", "p3ai"].includes(r.entity));

  if (!rows.length) {
    wrap.innerHTML = `<div class="empty-state" style="padding:22px;">Belum ada catatan perubahan pada filter ini. Setiap edit/hapus RM, IMT, dan Keuangan otomatis tercatat permanen di sini.</div>`;
    return;
  }
  const actLabel = { create: "➕ Tambah", update: "✏️ Ubah", delete: "🗑️ Hapus", migrate: "🔀 Migrasi", discharge: "✅ Sembuh" };
  wrap.innerHTML = rows.map(r => {
    const dt = r.createdAt ? new Date(r.createdAt).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) + " WIB" : "-";
    return `
      <div class="au-row" style="flex-direction:column;align-items:flex-start;gap:4px;">
        <div style="display:flex;justify-content:space-between;width:100%;gap:8px;flex-wrap:wrap;">
          <span><strong>${esc(actLabel[r.action] || r.action)}</strong> • <code>${esc(r.entity)}/${esc(r.docId)}</code></span>
          <span class="muted-sm mono" style="font-size:11px;">${esc(dt)}</span>
        </div>
        <div style="font-size:12.5px;">${esc(r.summary)}</div>
        <div class="muted-sm" style="font-size:11px;">👤 ${esc(r.actorName)} (${esc(r.actorEmail)})</div>
        ${(r.before || r.after) ? `<details style="width:100%;font-size:11px;margin-top:2px;"><summary style="cursor:pointer;color:#0F766E;">Lihat Sebelum / Sesudah</summary><div class="mono" style="white-space:pre-wrap;word-break:break-all;background:#F8FAFC;padding:6px;border-radius:6px;margin-top:4px;">${r.before ? `SEBELUM: ${esc(r.before)}\n` : ""}${r.after ? `SESUDAH: ${esc(r.after)}` : ""}</div></details>` : ""}
      </div>
    `;
  }).join("");
}

// ==================== BATCH & CSV & ID HELPERS ====================
function safeCsvCell(v) {
  if (typeof v === "number" && Number.isFinite(v)) return `"${v}"`;
  let s = String(v ?? "");
  if (/^[\t\r]*[=+\-@\t\r]/.test(s)) s = "'" + s;
  return `"${s.replace(/"/g, '""')}"`;
}

async function commitOpsInBatches(ops, chunkSize = 400) {
  for (let i = 0; i < ops.length; i += chunkSize) {
    const chunk = ops.slice(i, i + chunkSize);
    const batch = writeBatch(db);
    for (const op of chunk) {
      if (op.type === "delete") batch.delete(op.ref);
      else if (op.merge) batch.set(op.ref, op.data, { merge: true });
      else batch.set(op.ref, op.data);
    }
    await batch.commit();
  }
}

function generateUniquePatientId(targetIso) {
  const ym = targetIso.slice(2, 4) + targetIso.slice(5, 7);
  const used = new Set([
    ...state.patients.map(p => p.id),
    ...(window.GSM_ARCHIVE_2026?.patients || []).map(p => p.id),
    ...(window.GSM_MASYARAKAT_RM?.records || []).map(r => r.id)
  ]);
  for (let attempt = 0; attempt < 20; attempt++) {
    const randPart = (typeof crypto !== "undefined" && crypto.getRandomValues)
      ? Array.from(crypto.getRandomValues(new Uint8Array(3)), b => (b % 36).toString(36)).join("").toUpperCase()
      : Math.random().toString(36).slice(2, 5).toUpperCase();
    const tPart = Date.now().toString(36).slice(-3).toUpperCase();
    const cand = `GSM-${ym}-${tPart}${randPart}`;
    if (!used.has(cand)) return cand;
  }
  return `GSM-${ym}-${Date.now().toString(36).toUpperCase()}`;
}

// ==================== DATE & SHIFT HELPERS ====================
function getLocalTodayIso() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function defaultShiftByClock() {
  return new Date().getHours() >= 15 ? "Malam" : "Pagi";
}

function nowTimeStr() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function formatDateId(iso) {
  if (!iso) return "-";
  const months = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${months[m - 1]} ${y}`;
}

function formatFullDayDateId(iso) {
  const days = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  return `${days[dt.getDay()]}, ${formatDateId(iso)}`;
}

function daysBetween(isoA, isoB) {
  if (!isoA || !isoB) return 0;
  const [ya, ma, da] = isoA.split("-").map(Number);
  const [yb, mb, dbDay] = isoB.split("-").map(Number);
  const a = Date.UTC(ya, ma - 1, da);
  const b = Date.UTC(yb, mb - 1, dbDay);
  return Math.max(0, Math.round((b - a) / 86400000));
}

function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function showToast(msg) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.classList.remove("hidden");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.classList.add("hidden"), 2800);
}

// ==================== APP STATE ====================
const state = {
  user: null,          // Firebase Auth User
  profile: null,       // { email, name, role: 'admin'|'petugas'|'pimpinan' }
  patients: [],        // Live array from Firestore collection('patients')
  dailyReports: [],    // Live array from Firestore collection('dailyReports')
  allowedUsers: [],    // Live array (admin only)
  presenceList: [],    // Live online users from collection('activePresence')
  knownOnlineEmails: null,
  unsubPresence: null,
  presenceHeartbeatTimer: null,
  presenceRefreshTimer: null,
  privateArchivesLoaded: {},
  cpptCheckins: [],    // Live array for selected patient's checkins subcollection
  cpptLoading: false,

  todayIso: getLocalTodayIso(),
  viewDateIso: getLocalTodayIso(),
  currentShift: defaultShiftByClock(),
  currentTab: "dashboard",
  dashSubTab: "sakit", // 'sakit' | 'rehab' | 'imt' (Daily Input Hub on Tab Hari Ini)
  rmSubTab: "rm", // kept for backward compatibility (Tab RM is now pure Master RME)
  currentFilter: "aktif",
  selectedCpptId: null,
  selectedRekapDate: null,
  selectedRakerUnit: null,
  rakerUnitStatusFilter: "semua",
  rakerUnitGenderFilter: "semua",
  rakerUnitRoleFilter: "semua",
  rakerUnitCarryoverFilter: "semua",
  rakerFreqFilter: "semua",
  waMode: "pengasuh", // 'pengasuh' (Penerjemah Teks Petugas -> WA) | 'app' (Input Aplikasi) | 'rs'
  waAppVersion: "pengasuh", // 'dokter' | 'pengasuh'
  dailyWaModalVersion: "pengasuh",
  waOutputType: "pengasuh", // 'dokter' (SBAR) | 'pengasuh' (Resmi Grup Pengasuh)
  waLastQuickParsed: null,
  waSelectedExtraIds: [],
  ciSelectedTindakanTags: [],
  ciSelectedKeluhanTags: [],
  ciCarrySource: null,
  ciSuggestedPerkembangan: "",
  selectedRakerMonth: getLocalTodayIso().slice(0, 7),
  rakerSubTab: "main",  // 'main' (Raker Bulanan Sakit & KPI) | 'divisi' (Laporan Kesehatan Per Divisi)
  rakerDocs: {},       // map YYYY-MM -> Cloud Firestore monthlyRaker doc
  kpiView: "checklist", // 'checklist' (Trello Board) | 'zona' | 'detail'
  selectedKpiMemberId: "syam",

  unsubPatients: null,
  unsubDaily: null,
  unsubCppt: null,
  unsubUsers: null,
  unsubRaker: null,
  unsubRmRoleOptions: null,
  unsubMasterPoli: null,
  masterPoli: [],
  customStatusPeran: null,   // null = use STATUS_PERAN_OPTIONS defaults
  customPeranPondok: null,   // null = use PERAN_PONDOK_DIVISI_OPTIONS defaults
  rmRoleDraftStatus: [],
  rmRoleDraftPeran: [],
  seedingLock: false
};

function getEffectiveStatusPeranList() {
  return (Array.isArray(state.customStatusPeran) && state.customStatusPeran.length)
    ? state.customStatusPeran
    : STATUS_PERAN_OPTIONS;
}

function getEffectivePeranPondokList() {
  return (Array.isArray(state.customPeranPondok) && state.customPeranPondok.length)
    ? state.customPeranPondok
    : PERAN_PONDOK_DIVISI_OPTIONS;
}

function syncDynamicRoleSelects() {
  const spList = getEffectiveStatusPeranList();
  const ppList = getEffectivePeranPondokList();
  const spHtml = spList.map(r => `<option value="${esc(r)}">${isPengurusStatusPeran(r) ? "👔" : "🎓"} ${esc(r)}</option>`).join("");
  const ppHtml = `<option value="">🏛️ -- Pilih Peran di Pondok --</option>` + ppList.map(d => `<option value="${esc(d)}">🏛️ ${esc(d)}</option>`).join("");

  ["npGroup", "epiPondokRole"].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    const prev = el.value;
    el.innerHTML = spHtml;
    if (prev && spList.includes(prev)) el.value = prev;
  });
  ["npDivisi", "epiDivisi"].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    const prev = el.value;
    el.innerHTML = ppHtml;
    if (prev && ppList.includes(prev)) el.value = prev;
  });
}

function isAdmin() {
  return state.profile?.role === "admin";
}

function canWriteClinical() {
  return state.profile?.role === "admin" || state.profile?.role === "petugas";
}

const financeCtrl = createFinanceController({
  db, collection, doc, setDoc, deleteDoc, onSnapshot, writeBatch,
  getState: () => state,
  isAdmin,
  canWriteClinical,
  showToast,
  closeModal,
  writeAuditLog
});

const kpiCtrl = createKpiController({
  db, collection, doc, setDoc, deleteDoc, onSnapshot,
  getState: () => state,
  isAdmin,
  canWriteClinical,
  showToast,
  closeModal,
  onKpiChanged: () => {
    if (state.currentTab === "rekap") renderRekap();
  }
});

const p3aiCtrl = createP3aiController({
  db, collection, doc, setDoc, deleteDoc, onSnapshot,
  getState: () => state,
  isAdmin,
  showToast,
  closeModal,
  writeAuditLog
});

const rehabCtrl = createRehabController({
  db, collection, doc, setDoc, deleteDoc, onSnapshot, writeBatch,
  getState: () => state,
  getAllRekamMedisPatients: () => getAllRekamMedisPatients(),
  canWriteClinical,
  isAdmin,
  showToast,
  closeModal,
  writeAuditLog,
  onRehabChanged: () => {
    updateDashSubTabBadges();
    if (state.currentTab === "cppt") renderCppt();
    if (state.currentTab === "rekap") renderRekap();
  }
});

const imtCtrl = createImtController({
  db, collection, doc, setDoc, deleteDoc, onSnapshot, writeBatch,
  getState: () => state,
  getAllRekamMedisPatients: () => getAllRekamMedisPatients(),
  getRakerMergedDataset: () => getRakerMergedDataset(),
  canWriteClinical,
  isAdmin,
  showToast,
  closeModal,
  writeAuditLog,
  onImtChanged: () => {
    updateDashSubTabBadges();
    if (state.currentTab === "cppt") renderCppt();
    if (state.currentTab === "rekap") renderRekap();
  }
});

const jobdeskCtrl = createJobdeskController({
  db, collection, doc, setDoc, deleteDoc, onSnapshot, writeBatch,
  getState: () => state,
  getIdToken: () => (auth.currentUser ? auth.currentUser.getIdToken() : Promise.resolve("")),
  isAdmin,
  canWriteClinical,
  showToast,
  closeModal,
  onJobdeskChanged: () => {
    const pCount = jobdeskCtrl.getPendingLeaveCount();
    const sb = document.getElementById("sideBadgeIzin");
    if (sb) {
      sb.textContent = String(pCount);
      sb.classList.toggle("hidden", pCount === 0);
    }
  }
});

const poliCtrl = createPoliController({
  db, collection, doc, getDoc, getDocs, setDoc, onSnapshot, runTransaction,
  getState: () => state,
  getAllRekamMedisPatients: () => getAllRekamMedisPatients(),
  getEffectiveStatusPeranList: () => getEffectiveStatusPeranList(),
  getEffectivePeranPondokList: () => getEffectivePeranPondokList(),
  isPengurusStatusPeran,
  getRehabPrograms: () => rehabCtrl.getAllPrograms(),
  getFinanceProducts: () => [
    { id: "jahe-santri", name: "Jahe Santri" },
    { id: "qaf-madu", name: "Qaf Madu" },
    { id: "gurah-mata", name: "Gurah Mata" }
  ],
  canWriteClinical,
  isAdmin,
  showToast,
  closeModal,
  openCppt: (pid) => openCppt(pid),
  writeAuditLog,
  onPoliChanged: () => {
    updateDashSubTabBadges();
    if (state.currentTab === "cppt") renderCppt();
  }
});

function addDaysIso(iso, deltaDays) {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}

/**
 * Automatically compute accurate calendar-based "Hari ke-X" across a patient's
 * chronological check-in timeline (immune to manual typos in WhatsApp reports).
 * Automatically starts a new Episode (Hari ke-1) if there is a >= 3-day gap
 * or after a DISCHARGE / SEMBUH check-in.
 */
function computeAutoHariTimeline(sortedCheckins) {
  let episodeNum = 0;
  let episodeStartIso = null;
  let prevDate = null;
  let prevWasDischarge = false;

  return sortedCheckins.map((c, idx) => {
    const gap = prevDate ? daysBetween(prevDate, c.date) : 999;
    const isNewEpisode = idx === 0 || prevWasDischarge || gap >= 3;

    if (isNewEpisode) {
      episodeNum += 1;
      // On the very first record of an episode, if it's a pre-existing chronic case (idx===0 & hariKe>1),
      // anchor onset date back by (hariKe - 1) days; otherwise onset = this check-in's date (Hari ke-1).
      const initialOffset = (idx === 0 && c.hariKe && c.hariKe > 1 && c.hariKe <= 3650) ? (c.hariKe - 1) : 0;
      episodeStartIso = addDaysIso(c.date, -initialOffset);
    }

    const autoHariKe = Math.max(1, daysBetween(episodeStartIso, c.date) + 1);
    const hadWaTypo = c.hariKe != null && c.hariKe !== autoHariKe;

    prevDate = c.date;
    prevWasDischarge = /DISCHARGE|SEMBUH\s*\(DISCHARGE\)/i.test(`${c.id} ${c.perkembangan}`);

    return {
      ...c,
      autoHariKe,
      episodeNum,
      episodeStartIso,
      hadWaTypo
    };
  });
}

function getEpisodeFromDailyReports(p, targetIso) {
  if (!p || !targetIso || targetIso.length !== 10) return null;
  const pKey = canonicalKey(p.name, p.group, p.divisi) || p.key || "";
  const dates = new Set();
  for (const rep of state.dailyReports) {
    if (!rep?.date || rep.date.length !== 10 || rep.date > targetIso) continue;
    const entries = rep.entries || {};
    if (entries[p.id]) {
      dates.add(rep.date);
      continue;
    }
    if (pKey) {
      for (const e of Object.values(entries)) {
        if (e && canonicalKey(e.name, e.group || "", e.divisi || "") === pKey) {
          dates.add(rep.date);
          break;
        }
      }
    }
  }
  // Also include 2026 Archive dates so episode boundary matches Rekam Medis 100%
  const archCheckins = window.GSM_ARCHIVE_2026?.checkinsByPatientId?.[p.id];
  if (Array.isArray(archCheckins)) {
    for (const ac of archCheckins) {
      if (ac?.date && ac.date.length === 10 && ac.date <= targetIso) dates.add(ac.date);
    }
  }
  if (p.latestCheckin?.date && p.latestCheckin.date.length === 10 && p.latestCheckin.date <= targetIso) {
    dates.add(p.latestCheckin.date);
  }
  const sorted = Array.from(dates).sort();
  if (!sorted.length) return null;

  const eps = [];
  let cur = null;
  for (const d of sorted) {
    const gap = cur ? daysBetween(cur.endDate, d) : 999;
    if (!cur || gap >= 3) {
      if (cur) eps.push(cur);
      cur = { startDate: d, endDate: d };
    } else {
      cur.endDate = d;
    }
  }
  if (cur) eps.push(cur);
  const last = eps[eps.length - 1];
  const prev = eps.length >= 2 ? eps[eps.length - 2] : null;
  return {
    startDate: last.startDate,
    endDate: last.endDate,
    hasPriorEpisode: Boolean(prev),
    priorEndDate: prev ? prev.endDate : null
  };
}

function getEffectiveHariKe(p) {
  if (!p) return 1;
  if (p.status !== "aktif") return p.currentHariKe || 1;
  return getEffectiveHariKeForDate(p, state.todayIso);
}

function isCheckedThisShift(p) {
  const viewIso = state.viewDateIso || state.todayIso;
  const rep = state.dailyReports.find(d => d.date === viewIso) || null;
  const shifts = getPatientTodayShifts(p, rep, viewIso);
  const res = getShiftResolution(p, shifts, state.currentShift, viewIso);
  if (res.done) return true;
  const lsc = p.lastShiftChecked;
  if (!lsc) return false;
  return lsc.date === viewIso && lsc.shift === state.currentShift;
}

function computeFlagsFromCheckin(c, keluhanText, hariKe) {
  const flags = [];
  const txt = `${keluhanText || ""} ${c.perkembangan || ""} ${c.catatan || ""} ${c.hasilBerobat || ""}`.toLowerCase();
  if (c.nadi && c.nadi >= 110) flags.push(`Takikardia (Nadi ${c.nadi}x/mnt)`);
  if ((c.sistolik && c.sistolik < 95) || (c.diastolik && c.diastolik < 50)) {
    flags.push(`Hipotensi (TD ${c.sistolik || "?"}/${c.diastolik || "?"})`);
  }
  if (c.sistolik && c.sistolik >= 140) flags.push(`Hipertensi (TD ${c.sistolik}/${c.diastolik})`);
  if (c.suhu && c.suhu >= 38.5) flags.push(`Demam Tinggi (${c.suhu}°C)`);
  if (c.spo2 && c.spo2 < 95) flags.push(`SpO2 Rendah (${c.spo2}%)`);
  if (c.rr && c.rr >= 24) flags.push(`Napas Cepat (RR ${c.rr}x/mnt)`);
  if (/mimisan/i.test(keluhanText || "")) flags.push("Riwayat Mimisan (Waspada DBD)");
  if (/nafas\s+(terasa\s+)?berat|sesak/i.test(keluhanText || "") && !/berkurang signifikan/i.test(c.catatan || "")) {
    flags.push("Keluhan Napas Berat (Wajib Cek RR/SpO2)");
  }
  if (/sakit kuning/i.test(keluhanText || "") && (hariKe || 0) >= 30) {
    flags.push(`Sakit Kuning Kronis (${hariKe} hari)`);
  }
  if (/menggigil/i.test(keluhanText || "") && /nyeri pinggang/i.test(keluhanText || "") && (hariKe || 0) >= 7) {
    flags.push(`Demam + Nyeri Pinggang ${hariKe} Hari`);
  }
  if (/chikungunya/i.test(txt)) {
    flags.push(/positif\s+chikungunya/i.test(txt) ? "Klaster: Positif Chikungunya" : "Klaster: Suspek Chikungunya");
  }
  return flags;
}

// ==================== AUTHENTICATION & RBAC ====================
function showAuthScreen(mode) {
  // mode: 'loading' | 'login' | 'pending' | 'app'
  const gate = document.getElementById("authGate");
  const shell = document.getElementById("appShell");
  if (mode === "app") {
    gate.classList.add("hidden");
    shell.classList.remove("hidden");
    return;
  }
  gate.classList.remove("hidden");
  shell.classList.add("hidden");
  document.getElementById("authLoading").classList.toggle("hidden", mode !== "loading");
  document.getElementById("authLoginBox").classList.toggle("hidden", mode !== "login");
  document.getElementById("authPendingBox").classList.toggle("hidden", mode !== "pending");
}

async function loginWithGoogle() {
  const errEl = document.getElementById("authErrorMsg");
  errEl.classList.add("hidden");
  try {
    await signInWithPopup(auth, googleProvider);
  } catch (err) {
    if (err.code === "auth/popup-blocked" || err.code === "auth/cancelled-popup-request") {
      await signInWithRedirect(auth, googleProvider);
      return;
    }
    errEl.textContent = `Gagal masuk: ${err.message}`;
    errEl.classList.remove("hidden");
  }
}

async function logout() {
  await stopPresenceTracking(true);
  cleanupListeners();
  closeModal("modalStaff");
  await signOut(auth);
  state.user = null;
  state.profile = null;
  showAuthScreen("login");
  showToast("Berhasil keluar dari akun");
}

function copyPendingEmail() {
  const email = state.user?.email || "";
  navigator.clipboard?.writeText(email);
  showToast("📋 Email berhasil disalin!");
}

function cleanupListeners() {
  [state.unsubPatients, state.unsubDaily, state.unsubCppt, state.unsubUsers, state.unsubRaker, state.unsubPresence, state.unsubRmRoleOptions, state.unsubMasterPoli].forEach(fn => {
    if (typeof fn === "function") fn();
  });
  state.unsubPatients = state.unsubDaily = state.unsubCppt = state.unsubUsers = state.unsubRaker = state.unsubPresence = state.unsubRmRoleOptions = state.unsubMasterPoli = null;
  state.masterPoli = [];
  if (state.presenceHeartbeatTimer) { clearInterval(state.presenceHeartbeatTimer); state.presenceHeartbeatTimer = null; }
  if (state.presenceRefreshTimer) { clearInterval(state.presenceRefreshTimer); state.presenceRefreshTimer = null; }
  state.presenceList = [];
  state.knownOnlineEmails = null;
  document.getElementById("livePresenceWrap")?.classList.add("hidden");
  document.getElementById("presencePopover")?.classList.add("hidden");
  financeCtrl.cleanup();
  kpiCtrl.cleanup();
  p3aiCtrl.cleanup();
  imtCtrl.cleanup();
  rehabCtrl.cleanup();
  jobdeskCtrl.cleanup();
  poliCtrl.cleanup();
}

// ==================== LIVE ONLINE PRESENCE (ALA GOOGLE SHEETS) ====================
const PRESENCE_TTL_MS = 95000; // Consider user active if heartbeat within last 95s
const PRESENCE_PALETTE = ["#2563EB", "#9333EA", "#EA580C", "#DB2777", "#0D9488", "#4F46E5", "#CA8A04", "#059669"];

function getPresenceTabLabel(tab = state.currentTab) {
  if (tab === "cppt" && state.rmSubTab === "imt") return "Tab IMT";
  return {
    dashboard: "Tab Hari Ini",
    cppt: "Tab Rekam Medis",
    wa: "Tab Lapor WA",
    rekap: "Tab Raker",
    finance: "Tab Finance",
    p3ai: "Tab P3AI",
    jobdesk: "Tab Absensi & Jobdesk"
  }[tab] || "GSM Workspace";
}

function getPresenceAvatarColor(email) {
  let h = 0;
  const s = String(email || "u");
  for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0;
  return PRESENCE_PALETTE[Math.abs(h) % PRESENCE_PALETTE.length];
}

function getPresenceInitials(name) {
  const parts = String(name || "?").trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return (parts[0] || "?").slice(0, 2).toUpperCase();
}

function getPresenceRoleMeta(role) {
  if (role === "admin") return { label: "🛡️ Admin", cls: "is-admin" };
  if (role === "pimpinan") return { label: "👔 Pengawas", cls: "is-pimpinan" };
  return { label: "🩺 Petugas", cls: "is-petugas" };
}

async function writePresenceHeartbeat(isOnline = true) {
  const email = (state.profile?.email || "").toLowerCase();
  if (!email || !state.user) return;
  try {
    await setDoc(doc(db, "activePresence", email), {
      email,
      name: String(state.profile.name || email.split("@")[0]).slice(0, 100),
      role: ["admin", "petugas", "pimpinan"].includes(state.profile.role) ? state.profile.role : "petugas",
      currentTab: getPresenceTabLabel().slice(0, 40),
      online: Boolean(isOnline),
      lastSeenMs: Date.now(),
      updatedAt: new Date().toISOString()
    });
  } catch (err) {
    console.warn("Presence heartbeat skipped:", err?.code || err?.message);
  }
}

async function stopPresenceTracking(markOffline = false) {
  if (state.presenceHeartbeatTimer) { clearInterval(state.presenceHeartbeatTimer); state.presenceHeartbeatTimer = null; }
  if (state.presenceRefreshTimer) { clearInterval(state.presenceRefreshTimer); state.presenceRefreshTimer = null; }
  if (markOffline) await writePresenceHeartbeat(false);
  if (typeof state.unsubPresence === "function") {
    state.unsubPresence();
    state.unsubPresence = null;
  }
}

function startPresenceTracking() {
  if (!state.profile?.email) return;
  writePresenceHeartbeat(true);

  if (state.presenceHeartbeatTimer) clearInterval(state.presenceHeartbeatTimer);
  state.presenceHeartbeatTimer = setInterval(() => {
    if (!document.hidden && state.profile?.email) writePresenceHeartbeat(true);
  }, 35000);

  if (state.presenceRefreshTimer) clearInterval(state.presenceRefreshTimer);
  state.presenceRefreshTimer = setInterval(() => renderPresenceBar(), 20000);

  state.unsubPresence = onSnapshot(
    collection(db, "activePresence"),
    (snapshot) => {
      state.presenceList = snapshot.docs.map(d => ({ ...d.data(), email: d.id }));
      renderPresenceBar();
    },
    (err) => console.warn("Presence listener error:", err?.code || err?.message)
  );
}

function renderPresenceBar() {
  const wrap = document.getElementById("livePresenceWrap");
  const avWrap = document.getElementById("presenceAvatars");
  const cntBadge = document.getElementById("presenceCountBadge");
  const popMeta = document.getElementById("presencePopMeta");
  const popList = document.getElementById("presencePopList");
  if (!wrap || !avWrap || !cntBadge) return;

  const myEmail = (state.profile?.email || "").toLowerCase();
  if (!myEmail) {
    wrap.classList.add("hidden");
    return;
  }

  const now = Date.now();
  const activeUsers = state.presenceList
    .filter(u => u && u.online === true && typeof u.lastSeenMs === "number" && (now - u.lastSeenMs) <= PRESENCE_TTL_MS)
    .sort((a, b) => {
      const aMe = a.email === myEmail ? 1 : 0;
      const bMe = b.email === myEmail ? 1 : 0;
      if (aMe !== bMe) return aMe - bMe;
      return (b.lastSeenMs || 0) - (a.lastSeenMs || 0);
    });

  if (!activeUsers.some(u => u.email === myEmail) && state.profile) {
    activeUsers.push({
      email: myEmail,
      name: state.profile.name,
      role: state.profile.role,
      currentTab: getPresenceTabLabel(),
      online: true,
      lastSeenMs: now
    });
  }

  // Toast alert when another team member / pengawas newly joins while you are using the app!
  const currentOtherEmails = new Set(activeUsers.filter(u => u.email !== myEmail).map(u => u.email));
  if (state.knownOnlineEmails instanceof Set) {
    for (const u of activeUsers) {
      if (u.email !== myEmail && !state.knownOnlineEmails.has(u.email)) {
        const rm = getPresenceRoleMeta(u.role);
        showToast(`🟢 ${u.name} (${rm.label.replace(/^[^\s]+\s*/, "")}) sedang membuka aplikasi`);
        break;
      }
    }
  }
  state.knownOnlineEmails = currentOtherEmails;

  wrap.classList.remove("hidden");
  const maxShown = 4;
  const shown = activeUsers.slice(0, maxShown);
  const extra = activeUsers.length - shown.length;

  avWrap.innerHTML = shown.map(u => {
    const col = getPresenceAvatarColor(u.email);
    const ini = getPresenceInitials(u.name);
    const isMe = u.email === myEmail;
    return `<span class="presence-av" style="background:${col};" title="${esc(u.name)}${isMe ? " (Anda)" : ""} — ${esc(u.currentTab || "Online")}">${esc(ini)}<span class="presence-dot"></span></span>`;
  }).join("") + (extra > 0 ? `<span class="presence-av presence-av-more">+${extra}</span>` : "");

  const otherCount = currentOtherEmails.size;
  cntBadge.textContent = otherCount > 0 ? `${activeUsers.length} online` : "1 online";

  if (popMeta) {
    popMeta.textContent = otherCount > 0 ? `${activeUsers.length} pengguna aktif` : "Hanya Anda saat ini";
  }
  if (popList) {
    popList.innerHTML = activeUsers.map(u => {
      const col = getPresenceAvatarColor(u.email);
      const ini = getPresenceInitials(u.name);
      const rm = getPresenceRoleMeta(u.role);
      const isMe = u.email === myEmail;
      const secs = Math.max(0, Math.round((now - (u.lastSeenMs || now)) / 1000));
      const ago = secs < 15 ? "Aktif barusan" : `Aktif ${secs} dtk lalu`;
      return `
        <div class="presence-row">
          <div class="presence-row-av" style="background:${col};">${esc(ini)}<span class="presence-dot"></span></div>
          <div class="presence-row-info">
            <div class="presence-row-name">
              <span>${esc(u.name)}${isMe ? " <em>(Anda)</em>" : ""}</span>
              <span class="presence-role-tag ${rm.cls}">${rm.label}</span>
            </div>
            <div class="presence-row-meta">📍 ${esc(u.currentTab || "GSM Workspace")} • ${ago}</div>
          </div>
        </div>
      `;
    }).join("");
  }
}

function togglePresencePopover(ev) {
  if (ev) ev.stopPropagation();
  const pop = document.getElementById("presencePopover");
  if (!pop) return;
  const opening = pop.classList.contains("hidden");
  pop.classList.toggle("hidden", !opening);
  if (opening) renderPresenceBar();
}

async function handleSignedInUser(user) {
  state.user = user;
  showAuthScreen("loading");
  const emailLower = (user.email || "").toLowerCase();

  try {
    const userDocRef = doc(db, "allowedUsers", emailLower);
    const snap = await getDoc(userDocRef);

    if (emailLower === BOOTSTRAP_ADMIN_EMAIL.toLowerCase()) {
      // Ensure bootstrap admin profile doc exists in Firestore
      if (!snap.exists()) {
        await setDoc(userDocRef, {
          email: emailLower,
          name: user.displayName || "Syam Ajmal (Admin)",
          role: "admin",
          active: true,
          addedAt: new Date().toISOString(),
          addedBy: emailLower
        });
      }
      const data = snap.exists() ? snap.data() : {};
      state.profile = {
        email: emailLower,
        name: data.name || user.displayName || "Syam Ajmal",
        role: "admin",
        clinicalRoles: normalizeClinicalRoles(data.clinicalRoles),
        nikNakes: String(data.nikNakes || ""),
        ihsPractitionerId: String(data.ihsPractitionerId || "")
      };
    } else if (snap.exists() && snap.data().active === true) {
      const data = snap.data();
      state.profile = {
        email: emailLower,
        name: data.name || user.displayName || emailLower.split("@")[0],
        role: data.role || "petugas",
        clinicalRoles: normalizeClinicalRoles(data.clinicalRoles),
        nikNakes: String(data.nikNakes || ""),
        ihsPractitionerId: String(data.ihsPractitionerId || "")
      };
    } else {
      // Signed in with Google, but not whitelisted yet
      document.getElementById("pendingEmailText").textContent = emailLower;
      showAuthScreen("pending");
      return;
    }

    // Update topbar & sidebar UI with authenticated role & name
    const roleEmoji = { admin: "🛡️", petugas: "🩺", pimpinan: "👔" }[state.profile.role] || "🩺";
    const roleLabelMap = { admin: "Administrator", petugas: "Petugas GSM", pimpinan: "Pengawas / Pimpinan" };
    document.getElementById("currentRoleEmoji").textContent = roleEmoji;
    document.getElementById("currentStaffLabel").textContent = state.profile.name.split(" ")[0];
    const sideAv = document.getElementById("sideProfileAvatar");
    const sideNm = document.getElementById("sideProfileName");
    const sideMt = document.getElementById("sideProfileMeta");
    if (sideAv) sideAv.textContent = (state.profile.name || "G").trim().charAt(0).toUpperCase();
    if (sideNm) sideNm.textContent = state.profile.name || "Tim GSM";
    if (sideMt) sideMt.textContent = `${roleLabelMap[state.profile.role] || "Tim GSM"} • ${state.profile.email}`;
    document.getElementById("btnShiftPagi").classList.toggle("active", state.currentShift === "Pagi");
    document.getElementById("btnShiftMalam").classList.toggle("active", state.currentShift === "Malam");
    updateTopbarHeaderMeta();

    // Hydrate private authenticated archives from Firestore BEFORE rendering any tab!
    await loadPrivateArchivesFromCloud();

    showAuthScreen("app");
    startRealtimeListeners();

    // Deep-link support from Telegram inline buttons (?tab=rehab | ?tab=antropometri | ?tab=cppt)
    const deepTab = new URLSearchParams(window.location.search).get("tab");
    if (deepTab === "rehab") openRehabQuick();
    else if (deepTab === "antropometri" || deepTab === "imt") openImtQuick();
    else if (deepTab === "cppt") switchTab("cppt");
    else if (deepTab === "jobdesk") switchTab("jobdesk");
  } catch (err) {
    console.error("Auth profile error:", err);
    document.getElementById("authErrorMsg").textContent = `Gagal memverifikasi akses: ${err.message}`;
    document.getElementById("authErrorMsg").classList.remove("hidden");
    showAuthScreen("login");
  }
}

// ==================== REAL-TIME FIRESTORE LISTENERS ====================
function startRealtimeListeners() {
  cleanupListeners();

  // 1. Patients collection (real-time across all 5 phones + pimpinan!)
  state.unsubPatients = onSnapshot(
    collection(db, "patients"),
    (snapshot) => {
      // Filter out any legacy docs from earlier March 2026 tests (e.g. P-005) that lack GSM Care schema fields
      state.patients = snapshot.docs
        .map(d => ({ ...d.data(), id: d.id }))
        .filter(p => typeof p.firstSeen === "string" && p.firstSeen.length === 10 && p.name && p.status);
      // Show 1-click November import banner for Admin if database is empty (never hide while seeding/error is shown!)
      if (!state.seedingLock) {
        const showSeed = isAdmin() && state.patients.length === 0 && Boolean(window.GSM_INITIAL_DATA);
        document.getElementById("seedBanner").classList.toggle("hidden", !showSeed);
      }
      refreshAll();
    },
    (err) => {
      console.error("Patients listener error:", err);
      showToast("⚠️ Gagal sinkron pasien: " + err.code);
    }
  );

  // 2. Daily Reports collection (Rekap Harian)
  state.unsubDaily = onSnapshot(
    collection(db, "dailyReports"),
    (snapshot) => {
      state.dailyReports = snapshot.docs
        .map(d => ({ ...d.data(), date: d.id }))
        .sort((a, b) => a.date.localeCompare(b.date));
      if (!state.selectedRekapDate && state.dailyReports.length > 0) {
        state.selectedRekapDate = state.dailyReports[state.dailyReports.length - 1].date;
      }
      if (state.currentTab === "dashboard") renderDashboard();
      if (state.currentTab === "rekap") renderRekap();
      if (state.currentTab === "cppt" && state.rmSubTab === "rm") renderCppt();
      if (state.currentTab === "wa") renderWaReport();
    },
    (err) => console.error("Daily reports listener error:", err)
  );

  // 3. Monthly Raker Docs (KPI, Zona Amal Sholeh, Slide "Jika...")
  state.unsubRaker = onSnapshot(
    collection(db, "monthlyRaker"),
    (snapshot) => {
      const map = {};
      snapshot.docs.forEach(d => { map[d.id] = { ...d.data(), monthId: d.id }; });
      state.rakerDocs = map;
      if (state.currentTab === "rekap") renderRekap();
    },
    (err) => console.error("Monthly Raker listener error:", err)
  );

  // 4. Allowed Users (Admin only)
  if (isAdmin()) {
    state.unsubUsers = onSnapshot(
      collection(db, "allowedUsers"),
      (snapshot) => {
        state.allowedUsers = snapshot.docs
          .map(d => ({ ...d.data(), email: d.id }))
          .sort((a, b) => a.role.localeCompare(b.role) || a.name.localeCompare(b.name));
        renderAllowedUsersList();
      },
      (err) => console.error("Users listener error:", err)
    );
  }

  // 5. Finance GSM Listeners (Catalog, Daily Sales, Expenses)
  financeCtrl.startListeners();

  // 6. Self-Service Daily KPI Checklist Listeners (kpiMembers, kpiLogs)
  kpiCtrl.startListeners();

  // 7. P3AI Kalimantan Barat Listeners (p3aiCashflow)
  p3aiCtrl.startListeners();

  // 8. Pemeriksaan Antropometri, Fisioterapi & Absensi/Jobdesk Tim GSM
  imtCtrl.startListeners();
  rehabCtrl.startListeners();
  jobdeskCtrl.startListeners();
  poliCtrl.startListeners();

  // 9. Live Online Presence (Google Sheets-style active viewers indicator)
  startPresenceTracking();

  // 10. Custom RM Status Peran & Peran di Pondok Options (/appSettings/rmRoleOptions)
  if (typeof state.unsubRmRoleOptions === "function") {
    state.unsubRmRoleOptions();
    state.unsubRmRoleOptions = null;
  }
  state.unsubRmRoleOptions = onSnapshot(
    doc(db, "appSettings", "rmRoleOptions"),
    (snap) => {
      if (snap.exists()) {
        const d = snap.data() || {};
        state.customStatusPeran = Array.isArray(d.statusPeranList) && d.statusPeranList.length ? d.statusPeranList : null;
        state.customPeranPondok = Array.isArray(d.peranPondokList) && d.peranPondokList.length ? d.peranPondokList : null;
      } else {
        state.customStatusPeran = null;
        state.customPeranPondok = null;
      }
      syncDynamicRoleSelects();
      if (state.currentTab === "cppt") renderCppt();
    },
    (err) => console.warn("RM role options listener:", err?.message)
  );

  // 11. Master Poli / Unit Layanan (E-Ashqaf × GSM App Pusat)
  if (typeof state.unsubMasterPoli === "function") {
    state.unsubMasterPoli();
    state.unsubMasterPoli = null;
  }
  state.unsubMasterPoli = onSnapshot(
    collection(db, "masterPoli"),
    (snapshot) => {
      state.masterPoli = snapshot.docs
        .map(d => ({ ...d.data(), id: d.id }))
        .sort((a, b) => (Number(a.order) || 999) - (Number(b.order) || 999) || String(a.name || "").localeCompare(String(b.name || "")));
      renderMasterPoliList();
      if (state.currentTab === "dashboard" && state.dashSubTab === "poli") poliCtrl.render();
    },
    (err) => console.warn("Master Poli listener:", err?.message)
  );
}

function subscribeCpptCheckins(patientId) {
  if (typeof state.unsubCppt === "function") {
    state.unsubCppt();
    state.unsubCppt = null;
  }
  if (!patientId) return;
  state.cpptLoading = true;
  renderCppt();

  state.unsubCppt = onSnapshot(
    collection(db, "patients", patientId, "checkins"),
    (snapshot) => {
      state.cpptLoading = false;
      state.cpptCheckins = snapshot.docs
        .map(d => ({ ...d.data(), id: d.id }))
        .sort((a, b) => {
          if (a.date !== b.date) return a.date.localeCompare(b.date);
          if (a.shift !== b.shift) return a.shift === "Pagi" ? -1 : 1;
          return (a.time || "").localeCompare(b.time || "");
        });
      if (state.currentTab === "cppt") renderCppt();
    },
    (err) => {
      state.cpptLoading = false;
      console.error("CPPT subcollection error:", err);
      showToast("⚠️ Gagal memuat CPPT: " + err.code);
    }
  );
}

// ==================== 1-CLICK CLOUD MIGRATION (NOVEMBER 2026) ====================
async function seedNovemberToCloud() {
  if (!isAdmin() || !window.GSM_INITIAL_DATA) return;
  if (state.patients.length > 0) {
    if (!confirm("Data cloud sudah terisi. Tetap sinkronkan/timpa data dasar November 2026 (69 pasien & 733 riwayat cek)?")) {
      return;
    }
  }

  const btn = document.getElementById("btnRunSeed");
  const progWrap = document.getElementById("seedProgressWrap");
  const progFill = document.getElementById("seedProgressFill");
  const progText = document.getElementById("seedProgressText");
  state.seedingLock = true;
  if (btn) btn.disabled = true;
  if (progWrap) progWrap.classList.remove("hidden");
  if (progText) {
    progText.style.color = "";
    progText.style.fontWeight = "600";
    progText.textContent = "Menyiapkan 69 pasien & 733 riwayat cek...";
  }
  closeModal("modalStaff");
  switchTab("dashboard");
  document.getElementById("seedBanner").classList.remove("hidden");
  window.scrollTo({ top: 0, behavior: "smooth" });

  try {
    const seed = window.GSM_INITIAL_DATA;
    const patientOps = [];
    const checkinsByPatient = []; // array of arrays (grouped per patient so each batch hits <= 5 distinct existsAfter() calls!)
    const dailyOps = [];
    const clampNum = (v, min, max) => (v != null && typeof v === "number" && v >= min && v <= max ? v : null);
    const clampInt = (v, min, max) => (v != null && Number.isInteger(v) && v >= min && v <= max ? v : null);

    // 1. Build patient docs & subcollection checkin docs
    const dailyEntriesMap = new Map(); // isoDate -> { date, day, shifts: Set, entries: {} }

    for (const p of seed.patients) {
      const latest = p.checkins[p.checkins.length - 1] || {};
      const patientDoc = {
        id: p.id,
        key: (p.key || "").slice(0, 100),
        name: p.name.slice(0, 100),
        group: (p.group || "Umum").slice(0, 60),
        divisi: (p.divisi || "Umum").slice(0, 80),
        firstSeen: p.firstSeen,
        lastSeen: p.lastSeen,
        triage: p.triage,
        status: p.status,
        trend: p.trend || "stabil",
        flags: Array.isArray(p.flags) ? p.flags.slice(0, 20) : [],
        currentHariKe: Math.max(1, Math.min(3650, Math.round(p.currentHariKe || 1))),
        dischargedDate: p.dischargedDate || null,
        isCluster: Boolean(p.isCluster),
        checkinCount: p.checkins.length,
        latestCheckin: {
          id: (latest.id || `${p.id}-latest`).slice(0, 100),
          date: latest.date || p.lastSeen,
          shift: latest.shift === "Malam" ? "Malam" : "Pagi",
          time: (latest.time || "09:00").slice(0, 20),
          petugas: (latest.petugas || "Tim GSM").slice(0, 100),
          hariKe: clampInt(latest.hariKe ?? p.currentHariKe ?? 1, 1, 3650),
          keluhan: (latest.keluhan || "-").slice(0, 500),
          penanganan: (latest.penanganan || "-").slice(0, 500),
          keterangan: (latest.keterangan || "").slice(0, 300),
          hasilBerobat: (latest.hasilBerobat || "").slice(0, 500),
          perkembangan: (latest.perkembangan || "").slice(0, 500),
          catatan: (latest.catatan || "").slice(0, 500),
          suhu: clampNum(latest.suhu, 30, 45),
          sistolik: clampInt(latest.sistolik, 40, 300),
          diastolik: clampInt(latest.diastolik, 20, 200),
          nadi: clampInt(latest.nadi, 20, 250),
          rr: clampInt(latest.rr, 5, 80),
          spo2: clampInt(latest.spo2, 50, 100),
          asamUrat: clampNum(latest.asamUrat, 0, 30),
          ttvVerified: Boolean(latest.ttvVerified)
        },
        lastShiftChecked: {
          date: latest.date || p.lastSeen,
          shift: latest.shift === "Malam" ? "Malam" : "Pagi",
          time: (latest.time || "09:00").slice(0, 20),
          petugas: (latest.petugas || "Tim GSM").slice(0, 100),
          ttvVerified: Boolean(latest.ttvVerified)
        },
        updatedAt: new Date().toISOString(),
        updatedBy: state.profile.email
      };
      patientOps.push({ ref: doc(db, "patients", p.id), data: patientDoc });

      const thisPatientCheckins = [];
      for (const c of p.checkins) {
        const cid = `${c.date}_${c.shift === "Malam" ? "Malam" : "Pagi"}`;
        const checkinDoc = {
          id: cid,
          date: c.date,
          shift: c.shift === "Malam" ? "Malam" : "Pagi",
          time: (c.time || "09:00").slice(0, 20),
          petugas: (c.petugas || "Tim GSM").slice(0, 100),
          hariKe: clampInt(c.hariKe, 1, 3650),
          keluhan: (c.keluhan || "-").slice(0, 500),
          penanganan: (c.penanganan || "-").slice(0, 500),
          keterangan: (c.keterangan || "").slice(0, 300),
          hasilBerobat: (c.hasilBerobat || "").slice(0, 500),
          perkembangan: (c.perkembangan || "").slice(0, 500),
          catatan: (c.catatan || "").slice(0, 500),
          locationNote: (c.locationNote || "").slice(0, 120),
          suhu: clampNum(c.suhu, 30, 45),
          sistolik: clampInt(c.sistolik, 40, 300),
          diastolik: clampInt(c.diastolik, 20, 200),
          nadi: clampInt(c.nadi, 20, 250),
          rr: clampInt(c.rr, 5, 80),
          spo2: clampInt(c.spo2, 50, 100),
          asamUrat: clampNum(c.asamUrat, 0, 30),
          ttvVerified: Boolean(c.ttvVerified),
          createdBy: state.profile.email,
          updatedAt: new Date().toISOString()
        };
        thisPatientCheckins.push({ ref: doc(db, "patients", p.id, "checkins", cid), data: checkinDoc });

        // Aggregate dailyReports map
        if (!dailyEntriesMap.has(c.date)) {
          dailyEntriesMap.set(c.date, {
            date: c.date,
            day: parseInt(c.date.slice(8, 10), 10),
            shifts: new Set(),
            entries: {}
          });
        }
        const dayBucket = dailyEntriesMap.get(c.date);
        dayBucket.shifts.add(checkinDoc.shift);
        const existingEntry = dayBucket.entries[p.id];
        const entryShifts = existingEntry ? Array.from(new Set([...existingEntry.shifts, checkinDoc.shift])) : [checkinDoc.shift];
        dayBucket.entries[p.id] = {
          patientId: p.id,
          name: p.name,
          divisi: p.divisi || "Umum",
          keluhan: checkinDoc.keluhan.slice(0, 120),
          suhu: checkinDoc.suhu ?? existingEntry?.suhu ?? null,
          shifts: entryShifts
        };
      }
      if (thisPatientCheckins.length) checkinsByPatient.push(thisPatientCheckins);
    }

    // 2. Build dailyReports docs (include empty days 1..28 Nov for continuous chart)
    for (let d = 1; d <= 28; d++) {
      const iso = `2026-11-${String(d).padStart(2, "0")}`;
      const bucket = dailyEntriesMap.get(iso);
      const entriesObj = bucket ? bucket.entries : {};
      dailyOps.push({
        ref: doc(db, "dailyReports", iso),
        data: {
          date: iso,
          day: d,
          totalSakit: Object.keys(entriesObj).length,
          shifts: bucket ? Array.from(bucket.shifts) : [],
          entries: entriesObj,
          updatedAt: new Date().toISOString()
        }
      });
    }

    // 3. App metadata doc
    dailyOps.push({
      ref: doc(db, "appConfig", "meta"),
      data: {
        institution: "Ashqaf & Maryam College",
        unit: "Griya Sehat Maryam (Tim GSM)",
        novemberSeeded: true,
        seededAt: new Date().toISOString(),
        seededBy: state.profile.email
      }
    });

    // Build safe batches:
    // - Batch 1: All 69 patients (0 existsAfter calls)
    // - Checkin batches: STRICTLY max 15 checkins per batch (guaranteed <= 15 existsAfter() calls, under Firestore's 20/batch hard limit!)
    // - Final batch: All 28 dailyReports + appConfig/meta (0 existsAfter calls)
    const allCheckins = checkinsByPatient.flat();
    const batches = [{ label: "Data Pasien (69)", ops: patientOps }];
    const CHECKIN_CHUNK = 50;
    for (let i = 0; i < allCheckins.length; i += CHECKIN_CHUNK) {
      batches.push({
        label: `Riwayat CPPT (${Math.min(i + CHECKIN_CHUNK, allCheckins.length)}/${allCheckins.length})`,
        ops: allCheckins.slice(i, i + CHECKIN_CHUNK)
      });
    }
    batches.push({ label: "Rekap Harian (28 hari) & Config", ops: dailyOps });

    const totalBatches = batches.length;
    for (let b = 0; b < totalBatches; b++) {
      const cur = batches[b];
      if (progText) progText.textContent = `Mengunggah [${b + 1}/${totalBatches}] ${cur.label}...`;
      try {
        const batch = writeBatch(db);
        cur.ops.forEach(item => batch.set(item.ref, item.data));
        await batch.commit();
      } catch (batchErr) {
        // Pinpoint exact failing document in this batch for crystal-clear diagnostics
        let badPath = cur.label;
        for (const item of cur.ops.slice(0, 10)) {
          try {
            await setDoc(item.ref, item.data);
          } catch (docErr) {
            badPath = `${item.ref.path} (${docErr.code}: ${docErr.message})`;
            break;
          }
        }
        throw new Error(`Batch "${cur.label}" gagal di ${badPath} — user: ${state.user?.email} (verified: ${state.user?.emailVerified})`);
      }
      const pct = Math.round(((b + 1) / totalBatches) * 100);
      if (progFill) progFill.style.width = `${pct}%`;
      if (progText) progText.textContent = `Selesai [${b + 1}/${totalBatches}] ${cur.label} — ${pct}%`;
    }

    state.seedingLock = false;
    document.getElementById("seedBanner").classList.add("hidden");
    showToast("🎉 69 Pasien & 733 Data November berhasil masuk Cloud Firestore!");
  } catch (err) {
    console.error("Seed error:", err);
    const fullMsg = err.message || err.code || String(err);
    showToast("❌ Gagal impor — lihat detail error");
    document.getElementById("seedBanner").classList.remove("hidden");
    if (progWrap) progWrap.classList.remove("hidden");
    if (progText) {
      progText.style.color = "#DC2626";
      progText.style.fontWeight = "700";
      progText.textContent = "❌ " + fullMsg;
    }
    if (btn) btn.disabled = false;
    alert("Detail Error Impor Cloud:\n\n" + fullMsg);
  }
}

function setDashboardDate(iso) {
  if (!iso || iso.length !== 10) return;
  state.viewDateIso = iso;
  renderDashboard();
}

function shiftDashboardDate(deltaDays) {
  const base = state.viewDateIso || state.todayIso;
  const [y, m, d] = base.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const nextIso = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
  state.viewDateIso = nextIso;
  renderDashboard();
}

function resetDashboardDateToday() {
  state.todayIso = getLocalTodayIso();
  state.viewDateIso = state.todayIso;
  renderDashboard();
}

function syncClockDateIfRolledOver() {
  const nowIso = getLocalTodayIso();
  if (nowIso !== state.todayIso) {
    const wasOnToday = state.viewDateIso === state.todayIso;
    state.todayIso = nowIso;
    if (wasOnToday) state.viewDateIso = nowIso;
    if (state.profile) refreshAll();
  }
}

// ==================== DASHBOARD LIVE PATIENT DEDUPLICATION ====================
// Unifies Cloud spelling duplicates (e.g. "Celfia"+"Celvia", "Salsa"+"Salsabila"+"Salsabilla") across Tab Hari Ini & Daily WA Reports!
function normalizeLiveDisplayName(name) {
  const s = String(name || "")
    .replace(/\s*\([^)]*(?:🔴|🟡|🟢|hr-\d+|hari\s+ke-\d+)[^)]*(?:\([^)]*\)[^)]*)*\)\s*$/i, "")
    .replace(/\s*[•·]\s*(?:hr-\d+|hari\s+ke-\d+)\)?\s*$/i, "")
    .replace(/\)\s*$/, "")
    .trim();
  if (/^(celfia|selfia|celfi)$/i.test(s)) return "Celvia";
  if (/^(salsa|salsabilla|salsabiila|salshabila)$/i.test(s)) return "Salsabila";
  return s;
}

function isGenericUnit(v) {
  const s = String(v || "").trim().toLowerCase();
  return !s || s === "umum" || s === "-";
}

function getUnifiedLivePatients(todayRep = null) {
  const byKey = new Map();
  const idToPrimary = new Map();
  const scoreLive = (p) => {
    let sc = 0;
    if (p.status === "aktif") sc += 1000;
    if (!isGenericUnit(p.divisi)) sc += 50; // Prefer record that already has a specific divisi over "Umum"
    if (!isGenericUnit(p.pondokRole || p.group)) sc += 30;
    // Prefer official RM ID or full name when deduplicating e.g. "Nasrel" + "Nasrel Ar-Rijal Sa'ad"
    if (/^GSM-RM-/.test(p.id || "")) sc += 25;
    if ((p.name || "").trim().split(/\s+/).length >= 2) sc += 15;
    if (/^(celvia|salsabila)$/i.test((p.name || "").trim())) sc += 20;
    if (p.lastSeen) sc += parseInt(p.lastSeen.replace(/-/g, ""), 10) / 1e6;
    sc += Math.min(50, p.checkinCount || 0) * 0.1;
    return sc;
  };
  const sorted = [...state.patients].sort((a, b) => scoreLive(b) - scoreLive(a));
  for (const raw of sorted) {
    const p = { ...raw, name: normalizeLiveDisplayName(raw.name) };
    const mRec = findMasyarakatRecord(p);
    // Enrich blank/"Umum" divisi & pondokRole from Master Excel RM so no known santri/pengurus falls into "Umum"
    if (mRec && (isGenericUnit(p.divisi) || isGenericUnit(p.pondokRole || p.group))) {
      if (isGenericUnit(p.divisi) && mRec.divisi) p.divisi = mRec.divisi;
      if (isGenericUnit(p.pondokRole) && mRec.pondokRole) p.pondokRole = mRec.pondokRole;
      if (isGenericUnit(p.group) && mRec.group) p.group = mRec.group;
    }
    // Group by Master RM ID when matched so e.g. "Nasrel" & "Nasrel Ar-Rijal Sa'ad" ALWAYS merge into 1 unified live card!
    const k = mRec ? `RM:${mRec.id}` : (canonicalKey(p.name, p.group, p.divisi) || p.key || p.id);
    if (!byKey.has(k)) {
      byKey.set(k, { ...p, _dupIds: [p.id], _matchedMasyarakatId: mRec?.id || null });
      idToPrimary.set(p.id, p.id);
    } else {
      const prim = byKey.get(k);
      prim._dupIds.push(p.id);
      idToPrimary.set(p.id, prim.id);
      if (isGenericUnit(prim.divisi) && !isGenericUnit(p.divisi)) prim.divisi = p.divisi;
      if (isGenericUnit(prim.pondokRole) && !isGenericUnit(p.pondokRole)) prim.pondokRole = p.pondokRole;
      if (isGenericUnit(prim.group) && !isGenericUnit(p.group)) prim.group = p.group;
      if (p.firstSeen && (!prim.firstSeen || p.firstSeen < prim.firstSeen)) prim.firstSeen = p.firstSeen;
      if (p.lastSeen && (!prim.lastSeen || p.lastSeen > prim.lastSeen)) prim.lastSeen = p.lastSeen;
      if (p.status === "aktif" && prim.status !== "aktif") {
        prim.status = "aktif";
        prim.triage = p.triage;
      }
      if ((p.latestCheckin?.date || "") > (prim.latestCheckin?.date || "")) {
        prim.latestCheckin = p.latestCheckin;
      }
    }
  }
  const patients = Array.from(byKey.values());
  if (!todayRep) return { patients, mergedTodayRep: null };

  // Also merge shift snapshots (pagi/malam) inside todayRep.entries for any deduplicated pair (e.g. Celfia + Celvia, Salsa + Salsabila)
  const rawEntries = todayRep.entries || {};
  const mergedEntries = {};
  for (const [eid, ent] of Object.entries(rawEntries)) {
    const pid = idToPrimary.get(eid) || eid;
    if (!mergedEntries[pid]) {
      mergedEntries[pid] = { ...ent, patientId: pid, name: normalizeLiveDisplayName(ent.name) };
    } else {
      const ex = mergedEntries[pid];
      mergedEntries[pid] = {
        ...ex,
        pagi: ex.pagi || ent.pagi || null,
        malam: ex.malam || ent.malam || null,
        shifts: Array.from(new Set([...(ex.shifts || []), ...(ent.shifts || [])])),
        keluhan: ex.keluhan || ent.keluhan || "",
        penanganan: ex.penanganan || ent.penanganan || ""
      };
    }
  }
  return { patients, mergedTodayRep: { ...todayRep, entries: mergedEntries } };
}

// ==================== RENDER DASHBOARD ====================
function updateDashSubTabBadges() {
  const activeList = getUnifiedLivePatients().patients.filter(p => p.status === "aktif");
  const activeSick = activeList.length;
  const merahCount = activeList.filter(p => p.triage === "merah").length;
  const bSakit = document.getElementById("dashBadgeSakit");
  if (bSakit) bSakit.textContent = String(activeSick);
  const sideSakit = document.getElementById("sideBadgeSakit");
  if (sideSakit) {
    sideSakit.textContent = String(activeSick);
    sideSakit.classList.toggle("hidden", activeSick === 0);
  }
  let rehabUrgent = 0;
  const bRehab = document.getElementById("dashBadgeRehab");
  if (bRehab && typeof rehabCtrl.getBadgeInfo === "function") {
    const info = rehabCtrl.getBadgeInfo();
    rehabUrgent = info.urgentCount || 0;
    if (info.urgentCount > 0) {
      bRehab.textContent = `${info.activeCount} • ${info.urgentCount} 🔔`;
      bRehab.style.background = "#FEE2E2";
      bRehab.style.color = "#B91C1C";
    } else {
      bRehab.textContent = String(info.activeCount);
      bRehab.style.background = "";
      bRehab.style.color = "";
    }
  }
  const bImt = document.getElementById("dashBadgeImt");
  if (bImt && typeof imtCtrl.getPeriodSummary === "function") {
    const sum = imtCtrl.getPeriodSummary(state.todayIso.slice(0, 7));
    bImt.textContent = String(sum.total);
  }
  const bPoli = document.getElementById("dashBadgePoli");
  if (bPoli && typeof poliCtrl.getBadgeCount === "function") {
    const pCnt = poliCtrl.getBadgeCount();
    bPoli.textContent = String(pCnt);
    bPoli.style.background = pCnt > 0 ? "#DCFCE7" : "";
    bPoli.style.color = pCnt > 0 ? "#166534" : "";
  }
  const totalNotif = rehabUrgent + merahCount;
  const bellBadge = document.getElementById("topNotifBadge");
  if (bellBadge) {
    bellBadge.textContent = String(totalNotif);
    bellBadge.classList.toggle("hidden", totalNotif === 0);
  }
}

function renderDashboard() {
  syncDashSubTabDom();
  updateDashSubTabBadges();
  if (state.dashSubTab === "poli") {
    poliCtrl.render();
    return;
  }
  if (state.dashSubTab === "rehab") {
    rehabCtrl.render();
    return;
  }
  if (state.dashSubTab === "imt") {
    imtCtrl.render();
    return;
  }
  const viewIso = state.viewDateIso || state.todayIso;
  const isViewingToday = viewIso === state.todayIso;
  const rawTodayRep = state.dailyReports.find(d => d.date === viewIso) || null;
  const { patients, mergedTodayRep: todayRep } = getUnifiedLivePatients(rawTodayRep);
  const dayEntryIds = new Set(Object.keys(todayRep?.entries || {}));

  // Determine which patients belong on viewIso:
  // - Today: all currently active patients.
  // - Past date (e.g. 14 Des): patients recorded in dailyReports[viewIso] PLUS active patients whose
  //   CURRENT illness episode had already started on/before viewIso (NEVER patients who only got sick on 15 Des!).
  const getCurrentEpisodeOnset = (p) => {
    if (!p?.lastSeen || p.lastSeen.length !== 10) return p?.firstSeen || "";
    const hk = Math.max(1, parseInt(p.currentHariKe, 10) || 1);
    return addDaysIso(p.lastSeen, -(hk - 1));
  };

  const isActiveOnViewDate = (p) => {
    if (isViewingToday) return p.status === "aktif";
    if (dayEntryIds.has(p.id)) return true;
    if (p.status === "aktif") {
      const onset = getCurrentEpisodeOnset(p);
      if (onset && onset <= viewIso) return true;
    }
    return false;
  };

  const active = patients.filter(isActiveOnViewDate);
  const merah = active.filter(p => p.triage === "merah");
  const kuning = active.filter(p => p.triage === "kuning");
  const hijau = active.filter(p => p.triage === "hijau");
  const sembuh = patients.filter(p => p.status === "sembuh");

  document.getElementById("shiftDateHeading").textContent = `${formatFullDayDateId(viewIso)} • Shift ${state.currentShift}${isViewingToday ? "" : " (Arsip Tanggal)"}`;
  document.getElementById("shiftWindowMeta").textContent =
    (state.currentShift === "Pagi" ? "Jam Cek: 06.00–09.00 WIB" : "Jam Cek: 18.00–21.00 WIB") +
    (!canWriteClinical() ? " • 👔 Mode Pantau (Read-Only)" : " • ☁️ Sinkron Real-Time 5 HP");
  document.getElementById("btnAddPatientTop").classList.toggle("hidden", !canWriteClinical());

  const dateInput = document.getElementById("dashDateInput");
  if (dateInput && dateInput.value !== viewIso) dateInput.value = viewIso;
  document.getElementById("btnDashBackToday")?.classList.toggle("hidden", isViewingToday);

  // Quick recent dates pill strip (shows exact recorded patient counts per recent date so there's zero confusion between 14 Des vs 15 Des!)
  const recentBar = document.getElementById("dashRecentDatesBar");
  if (recentBar) {
    const recentReps = state.dailyReports
      .filter(d => d?.date && Object.keys(d.entries || {}).length > 0)
      .slice(-4);
    const hasTodayInRecent = recentReps.some(d => d.date === state.todayIso);
    const pills = recentReps.map(d => ({
      iso: d.date,
      cnt: Object.keys(d.entries || {}).length
    }));
    if (!hasTodayInRecent) pills.push({ iso: state.todayIso, cnt: 0 });
    recentBar.innerHTML = pills.map(it => {
      const isCur = it.iso === viewIso;
      const isTod = it.iso === state.todayIso;
      return `<button type="button" class="dash-rec-pill ${isCur ? "active" : ""}" onclick="app.setDashboardDate('${esc(it.iso)}')">${isTod ? "📍 " : "📅 "}${formatDateId(it.iso).replace(/\s+\d{4}$/, "")} <strong>(${it.cnt})</strong></button>`;
    }).join("");
  }

  // Shift Progress (Dual Pagi + Malam Hospital Rounding for selected viewIso)
  // Exclude patients already declared Sembuh before a shift from that shift's required target denominator!
  let pagiDone = 0;
  let pagiTarget = 0;
  let malamDone = 0;
  let malamTarget = 0;
  let physicalCheckedCount = 0;
  let ttvVerifiedCount = 0;
  let rawatJalanSkippedCount = 0;
  let dischargedOnShiftCount = 0;

  active.forEach(p => {
    const sh = getPatientTodayShifts(p, todayRep, viewIso);
    const resPagi = getShiftResolution(p, sh, "Pagi", viewIso);
    const resMalam = getShiftResolution(p, sh, "Malam", viewIso);

    if (resPagi.mode !== "discharged") {
      pagiTarget += 1;
      if (resPagi.done) pagiDone += 1;
    }
    if (resMalam.mode !== "discharged") {
      malamTarget += 1;
      if (resMalam.done) malamDone += 1;
    }

    const curRes = state.currentShift === "Pagi" ? resPagi : resMalam;
    if (curRes.mode === "discharged") {
      dischargedOnShiftCount += 1;
    } else if (curRes.mode === "checked") {
      physicalCheckedCount += 1;
      const cur = curRes.snap;
      if (cur && (cur.suhu != null || cur.sistolik != null || cur.nadi != null)) ttvVerifiedCount += 1;
    } else if (curRes.done) {
      rawatJalanSkippedCount += 1;
    }
  });

  const curShiftTarget = state.currentShift === "Pagi" ? pagiTarget : malamTarget;
  const resolvedShiftCount = physicalCheckedCount + rawatJalanSkippedCount;
  const pct = curShiftTarget ? Math.round((resolvedShiftCount / curShiftTarget) * 100) : (active.length ? 100 : 0);

  document.getElementById("progressTitle").textContent = `Visit Harian RS — Shift ${state.currentShift} (${formatDateId(viewIso)})`;
  document.getElementById("progressPct").textContent = `${resolvedShiftCount}/${curShiftTarget} (${pct}%)`;
  document.getElementById("progressFill").style.width = `${pct}%`;

  // Helpful hint banner when today has 0 checks yet but yesterday / recent imported date has data!
  const hintBanner = document.getElementById("dashDateHintBanner");
  if (hintBanner) {
    const latestRep = state.dailyReports.length ? state.dailyReports[state.dailyReports.length - 1] : null;
    if (isViewingToday && pagiDone === 0 && malamDone === 0 && latestRep && latestRep.date < state.todayIso) {
      hintBanner.classList.remove("hidden");
      hintBanner.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <span>ℹ️ Belum ada data cek pada <strong>${formatDateId(state.todayIso)}</strong>. Data impor WA terakhir tercatat pada <strong>${formatDateId(latestRep.date)}</strong> (${latestRep.totalSakit || Object.keys(latestRep.entries || {}).length} pasien).</span>
          <button type="button" class="btn-sm btn-sm-primary" onclick="app.setDashboardDate('${esc(latestRep.date)}')">📅 Lihat Data ${formatDateId(latestRep.date)}</button>
        </div>
      `;
    } else {
      hintBanner.classList.add("hidden");
    }
  }

  const dualEl = document.getElementById("progressDualShifts");
  if (dualEl) {
    dualEl.innerHTML = `
      <span class="dual-shift-pill ${pagiDone === pagiTarget && pagiTarget > 0 ? "is-done" : ""}">☀️ Shift Pagi: <strong>${pagiDone}/${pagiTarget}</strong></span>
      <span class="dual-shift-pill ${malamDone === malamTarget && malamTarget > 0 ? "is-done" : ""}">🌙 Shift Malam: <strong>${malamDone}/${malamTarget}</strong></span>
    `;
  }

  const missingTtvCount = physicalCheckedCount - ttvVerifiedCount;
  const notCheckedYet = Math.max(0, curShiftTarget - resolvedShiftCount);
  document.getElementById("progressFoot").innerHTML = `
    <span>✅ <strong>${ttvVerifiedCount}</strong> TTV Lengkap</span>
    ${missingTtvCount > 0 ? `<span style="color:#B45309">⚠️ <strong>${missingTtvCount}</strong> Dicek tanpa angka TTV</span>` : ""}
    ${rawatJalanSkippedCount > 0 ? `<span style="color:#0369A1">🚶 <strong>${rawatJalanSkippedCount}</strong> Rawat Jalan / Tidak Dicek</span>` : ""}
    ${dischargedOnShiftCount > 0 ? `<span style="color:#059669">🌿 <strong>${dischargedOnShiftCount}</strong> Sudah Sembuh</span>` : ""}
    <span>⏳ <strong>${notCheckedYet}</strong> Belum dicek shift ${state.currentShift}</span>
  `;

  // Alert Cluster Banner
  const clusterPatients = active.filter(p => p.isCluster);
  const ttvRedPatients = active.filter(p => (p.flags || []).some(f => /Takikardia|Hipotensi|Demam Tinggi|SpO2/i.test(f)));
  const alertEl = document.getElementById("alertClusterCard");
  if (clusterPatients.length > 0 || ttvRedPatients.length > 0) {
    alertEl.classList.remove("hidden");
    alertEl.innerHTML = `
      <div class="alert-banner-title">
        <span>⚠️ PERINGATAN KLINIS &amp; KLASTER AKTIF</span>
        <span class="mono" style="font-size:11px;">${clusterPatients.length} Klaster • ${ttvRedPatients.length} TTV Kritis</span>
      </div>
      <p>
        ${clusterPatients.length ? `<strong>Klaster Nyamuk (Chikungunya/Waspada DBD):</strong> ${clusterPatients.map(p => esc(p.name)).join(", ")}.<br/>` : ""}
        ${ttvRedPatients.length ? `<strong>TTV Abnormal Segera Cek Ulang:</strong> ${ttvRedPatients.map(p => `${esc(p.name)} (${esc(p.flags.find(f => /Takikardia|Hipotensi|Demam Tinggi|SpO2/i.test(f)))})`).join(" • ")}.` : ""}
      </p>
    `;
  } else {
    alertEl.classList.add("hidden");
  }

  document.getElementById("kpiMerah").textContent = merah.length;
  document.getElementById("kpiKuning").textContent = kuning.length;
  document.getElementById("kpiHijau").textContent = hijau.length;
  document.getElementById("kpiSembuh").textContent = sembuh.length;

  document.querySelectorAll("#filterChips .chip").forEach(ch => {
    ch.classList.toggle("active", ch.dataset.filter === state.currentFilter);
  });

  const q = (document.getElementById("searchInput").value || "").trim().toLowerCase();
  document.getElementById("btnClearSearch").classList.toggle("hidden", !q);

  let list = patients.filter(p => {
    if (state.currentFilter === "aktif") return isActiveOnViewDate(p);
    if (state.currentFilter === "merah") return isActiveOnViewDate(p) && p.triage === "merah";
    if (state.currentFilter === "kuning") return isActiveOnViewDate(p) && p.triage === "kuning";
    if (state.currentFilter === "hijau") return isActiveOnViewDate(p) && p.triage === "hijau";
    if (state.currentFilter === "klaster") return isActiveOnViewDate(p) && p.isCluster;
    if (state.currentFilter === "sembuh") return p.status === "sembuh";
    if (state.currentFilter === "rawat_jalan") return isActiveOnViewDate(p) && (p.careMode === "rawat_jalan" || p.careMode === "rumah");
    if (state.currentFilter === "belum_cek") return isActiveOnViewDate(p) && !isCheckedThisShift(p);
    return true;
  });

  if (q) {
    list = list.filter(p => {
      const latest = p.latestCheckin || {};
      const hay = `${p.name} ${p.divisi} ${p.group} ${latest.keluhan || ""} ${latest.hasilBerobat || ""} ${(p.flags || []).join(" ")}`.toLowerCase();
      return hay.includes(q);
    });
  }

  const rank = { merah: 0, kuning: 1, hijau: 2, sembuh: 3 };
  list.sort((a, b) => (rank[a.triage] ?? 9) - (rank[b.triage] ?? 9) || (b.lastSeen || "").localeCompare(a.lastSeen || ""));

  const container = document.getElementById("patientList");
  if (list.length === 0) {
    container.innerHTML = `<div class="empty-state">${state.patients.length === 0 ? "Belum ada data di Cloud Firestore. Admin dapat menekan tombol Impor Data November di atas." : "Tidak ada pasien pada filter ini."}</div>`;
    return;
  }

  container.innerHTML = list.map(p => renderPatientCard(p, todayRep)).join("");
}

function getEffectiveHariKeForDate(p, targetIso) {
  if (!p) return 1;
  const base = Math.max(1, parseInt(p.currentHariKe, 10) || 1);
  if (!targetIso || targetIso.length !== 10) return base;

  const rep = state.dailyReports.find(d => d.date === targetIso);
  const entryHari = rep?.entries?.[p.id]?.hariKe || null;
  const isManualOverride = /\(manual\)|\(otomatis sejak /i.test(p.latestCheckin?.keterangan || "");

  // Projected day count from stored patient anchor (currentHariKe @ lastSeen)
  let storedHari = base;
  if (p.status === "aktif" && p.lastSeen && p.lastSeen.length === 10) {
    if (targetIso <= p.lastSeen) storedHari = Math.max(1, base - daysBetween(targetIso, p.lastSeen));
    else storedHari = Math.max(1, base + daysBetween(p.lastSeen, targetIso));
  } else if (entryHari) {
    storedHari = entryHari;
  }

  // Always honor explicit manual edit from Rekam Medis or explicit onset date set during admission
  if (isManualOverride) return storedHari;

  // Align active episode day count with Rekam Medis episode grouping (>=3-day gap = new episode!)
  const ep = getEpisodeFromDailyReports(p, targetIso);
  if (ep && daysBetween(ep.endDate, targetIso) <= 14) {
    const epDays = Math.max(1, daysBetween(ep.startDate, targetIso) + 1);
    const startRep = state.dailyReports.find(d => d.date === ep.startDate);
    const startEntryHari = startRep?.entries?.[p.id]?.hariKe || null;
    // If patient has a prior separate episode (gap >= 3 days, e.g. Sakit ke-6 then Sakit ke-7),
    // prevent stale/carried-over day counts from leaking into the new episode!
    if (ep.hasPriorEpisode && storedHari > epDays) {
      return epDays;
    }
    // If the episode clearly began at Hari ke-1 on ep.startDate, enforce exact calendar days
    if (startEntryHari === 1 && storedHari > epDays) {
      return epDays;
    }
    // Never report fewer days than the actual recorded span of the current episode
    if (epDays > storedHari) return epDays;
  }

  return storedHari;
}

function renderPatientCard(p, overrideTodayRep = null) {
  const viewIso = state.viewDateIso || state.todayIso;
  const todayRep = overrideTodayRep || state.dailyReports.find(d => d.date === viewIso) || null;
  const todayShifts = getPatientTodayShifts(p, todayRep, viewIso);
  const pagiReal = todayShifts.pagi && !todayShifts.pagi.skipped ? todayShifts.pagi : null;
  const malamReal = todayShifts.malam && !todayShifts.malam.skipped ? todayShifts.malam : null;
  const latest = malamReal || pagiReal || p.latestCheckin || {};
  const hariKe = getEffectiveHariKeForDate(p, viewIso);
  const viewMonthStart = viewIso && viewIso.length >= 7 ? `${viewIso.slice(0, 7)}-01` : "";
  const onsetIso = (p.status === "aktif" && viewMonthStart && hariKe > 1)
    ? addDaysIso(viewIso, -(hariKe - 1))
    : "";
  const isCardCarryover = Boolean(onsetIso && viewMonthStart && onsetIso < viewMonthStart);
  const carryoverBadgeHtml = isCardCarryover
    ? `<span class="pill pill-carryover" title="Sakit berlanjut sejak ${formatDateId(onsetIso)}">↩️ Lanjutan ${esc(formatShortMonth(onsetIso.slice(0, 7)))}</span>`
    : "";
  const triageLabel = { merah: "🔴 Merah", kuning: "🟡 Kuning", hijau: "🟢 Hijau", sembuh: "✅ Sembuh" }[p.triage] || "🟡";
  const trendIcon = { membaik: "⬆️ Membaik", stabil: "➡️ Stabil", waspada: "⬇️ Waspada" }[p.trend] || "";
  const ews = computeEwsNews2(latest);

  const vChips = [];
  if (latest.suhu != null) {
    const abn = latest.suhu >= 38.0 || latest.suhu < 35.5;
    vChips.push(`<span class="vital-chip ${abn ? "abnormal" : ""}">S ${latest.suhu}°C</span>`);
  }
  if (latest.sistolik != null) {
    const abn = latest.sistolik < 95 || latest.diastolik < 50 || latest.sistolik >= 140;
    vChips.push(`<span class="vital-chip ${abn ? "abnormal" : ""}">TD ${latest.sistolik}/${latest.diastolik}</span>`);
  }
  if (latest.nadi != null) {
    const abn = latest.nadi >= 110 || latest.nadi < 55;
    vChips.push(`<span class="vital-chip ${abn ? "abnormal" : ""}">N ${latest.nadi}/m</span>`);
  }
  if (latest.rr != null) vChips.push(`<span class="vital-chip ${latest.rr >= 24 ? "abnormal" : ""}">RR ${latest.rr}/m</span>`);
  if (latest.spo2 != null) vChips.push(`<span class="vital-chip ${latest.spo2 < 95 ? "abnormal" : ""}">SpO2 ${latest.spo2}%</span>`);
  if (latest.kesadaran && latest.kesadaran !== "Sadar") vChips.push(`<span class="vital-chip abnormal">${esc(latest.kesadaran)}</span>`);
  if (latest.nyeri != null && latest.nyeri > 0) vChips.push(`<span class="vital-chip ${latest.nyeri >= 7 ? "abnormal" : ""}">Nyeri ${latest.nyeri}/10</span>`);
  if (vChips.length === 0 && p.status === "aktif") {
    vChips.push(`<span class="vital-chip missing">⚠️ TTV belum diukur</span>`);
  }

  const flagsHtml = p.status === "aktif" && (p.flags || []).length
    ? `<div class="p-flags">${p.flags.map(f => `<span class="flag-tag ${/Klaster/i.test(f) ? "flag-cluster" : ""}">${esc(f)}</span>`).join("")}</div>`
    : "";

  const gender = inferPatientGender(p);
  const roleType = inferPatientRole(p);
  const pondokRole = inferPondokRole(p);
  const genderPill = gender === "L"
    ? `<span class="pill pill-male">♂️ Laki-laki</span>`
    : `<span class="pill pill-female">♀️ Perempuan</span>`;
  const rolePill = roleType === "pengurus"
    ? `<span class="pill pill-pengurus">👔 Pengurus</span>`
    : `<span class="pill pill-santri">🎓 Santri</span>`;
  const pondokPill = `<span class="pill pill-pondok">🏛️ ${esc(pondokRole)}</span>`;
  const cmKey = CARE_MODES[p.careMode] ? p.careMode : "rawat_inap";
  const cmObj = CARE_MODES[cmKey];
  const careModePill = p.status === "aktif"
    ? (canWriteClinical()
        ? `<button type="button" class="pill pill-care-${cmKey}" onclick="app.cyclePatientCareMode('${esc(p.id)}')" title="${esc(cmObj.desc)} — Ketuk untuk ganti kategori perawatan">${esc(cmObj.shortLabel)} ↻</button>`
        : `<span class="pill pill-care-${cmKey}" title="${esc(cmObj.desc)}">${esc(cmObj.shortLabel)}</span>`)
    : "";

  // Hospital Dual-Shift Rounding Strip (Pagi + Malam side by side — supports Rawat Jalan 1x/hr, Lewati Shift & Sudah Sembuh)
  const fmtShiftSlot = (shiftName) => {
    const ico = shiftName === "Pagi" ? "☀️" : "🌙";
    const res = getShiftResolution(p, todayShifts, shiftName, viewIso);
    if (res.mode === "checked") {
      const snap = res.snap;
      const ttvBrief = [snap.suhu != null ? `${snap.suhu}°C` : "", snap.sistolik ? `${snap.sistolik}/${snap.diastolik}` : ""].filter(Boolean).join(" • ");
      return `
        <div class="rs-shift-slot is-done">
          <div class="rs-shift-slot-top">
            <span>${ico} <strong>${shiftName}</strong> ✅ ${esc(snap.time || "")}</span>
            ${canWriteClinical() ? `<button type="button" class="rs-slot-btn" onclick="app.openCheckinModal('${esc(p.id)}','${shiftName}')">✏️ Edit</button>` : ""}
          </div>
          <div class="rs-shift-slot-body">${esc(snap.keluhan || "-").slice(0, 65)}${ttvBrief ? ` <span class="mono">(${ttvBrief})</span>` : ""}</div>
        </div>
      `;
    }
    if (res.mode === "discharged") {
      return `
        <div class="rs-shift-slot is-stepdown" style="background:#ECFDF5;border-color:#A7F3D0;">
          <div class="rs-shift-slot-top">
            <span style="color:#065F46;">${ico} <strong>${shiftName}</strong> ✅ Sudah Sembuh</span>
          </div>
          <div class="rs-shift-slot-body" style="color:#047857;">Dinyatakan sembuh (${formatDateId(p.dischargedDate || p.lastSeen)}) — tidak perlu dicek lagi</div>
        </div>
      `;
    }
    if (res.mode === "skipped") {
      const snap = res.snap;
      return `
        <div class="rs-shift-slot is-skipped">
          <div class="rs-shift-slot-top">
            <span>${ico} <strong>${shiftName}</strong> ⏭️ Tidak Dicek</span>
            ${canWriteClinical() ? `
              <div style="display:flex;gap:4px;">
                <button type="button" class="rs-slot-btn" onclick="app.openSkipShiftModal('${esc(p.id)}','${shiftName}')" title="Ubah alasan">✏️</button>
                <button type="button" class="rs-slot-btn is-primary" onclick="app.openCheckinModal('${esc(p.id)}','${shiftName}')">+ Cek</button>
              </div>
            ` : ""}
          </div>
          <div class="rs-shift-slot-body">${esc(snap.skipReason || "Rawat jalan / tidak di tempat")}</div>
        </div>
      `;
    }
    if (res.mode === "auto_1x" || res.mode === "auto_rumah") {
      const badgeTxt = res.mode === "auto_1x" ? "🌿 Cukup 1×/hr" : "🏡 Rumah / Cabang";
      return `
        <div class="rs-shift-slot is-stepdown">
          <div class="rs-shift-slot-top">
            <span>${ico} <strong>${shiftName}</strong> ${badgeTxt}</span>
            ${canWriteClinical() ? `<button type="button" class="rs-slot-btn" onclick="app.openCheckinModal('${esc(p.id)}','${shiftName}')">+ Cek</button>` : ""}
          </div>
          <div class="rs-shift-slot-body">${esc(res.label)}</div>
        </div>
      `;
    }
    return `
      <div class="rs-shift-slot is-pending">
        <div class="rs-shift-slot-top">
          <span>${ico} <strong>${shiftName}</strong> ⏳ Belum dicek</span>
          ${canWriteClinical() ? `
            <div style="display:flex;gap:4px;">
              <button type="button" class="rs-slot-btn is-skip" onclick="app.openSkipShiftModal('${esc(p.id)}','${shiftName}')" title="Catat tidak dicek (Rawat jalan / pergi / di cabang lain)">⏭️ Lewati</button>
              <button type="button" class="rs-slot-btn is-primary" onclick="app.openCheckinModal('${esc(p.id)}','${shiftName}')">+ Cek ${shiftName}</button>
            </div>
          ` : ""}
        </div>
      </div>
    `;
  };

  const dualRoundingHtml = (p.status === "aktif" || Boolean(todayShifts.pagi || todayShifts.malam))
    ? `<div class="rs-shift-grid">${fmtShiftSlot("Pagi")}${fmtShiftSlot("Malam")}</div>`
    : `<div class="p-audit" style="margin-top:8px;">✅ Sembuh: <strong>${formatDateId(p.dischargedDate || p.lastSeen)}</strong> • ${p.checkinCount || 0}x cek</div>`;

  return `
    <article class="p-card triage-${p.triage}">
      <div class="p-head">
        <div>
          <div class="p-name">${esc(p.name)} <span class="mono muted-sm" style="font-size:10.5px;font-weight:600;">${esc(p.id)}</span></div>
          <div class="p-sub">${esc(pondokRole)} • ${esc(p.divisi)}</div>
          <div class="p-demo-pills">${genderPill}${rolePill}${pondokPill}${careModePill}</div>
        </div>
        <div class="p-badges">
          <span class="pill pill-${p.triage}">${triageLabel}</span>
          ${p.status === "aktif" ? `<span class="pill pill-${ews.level}" title="Skor NEWS2 / EWS Standar RS">EWS ${ews.score}</span>` : ""}
          <span class="pill pill-hari">${p.status === "sembuh" ? `${p.checkinCount || 0}x Cek` : `Hari ke-${hariKe}`}</span>
          ${carryoverBadgeHtml}
        </div>
      </div>
      ${flagsHtml}
      <div class="p-keluhan">
        <strong>S:</strong> ${esc(latest.keluhan || "-")}
        ${latest.penanganan && latest.penanganan !== "-" ? `<br/><span class="muted-sm"><strong>P:</strong> ${esc(latest.penanganan)}</span>` : ""}
        ${latest.perkembangan ? `<br/><span class="muted-sm"><strong>Perkembangan:</strong> ${esc(latest.perkembangan)}</span>` : ""}
      </div>
      <div class="vitals-strip">
        ${vChips.join("")}
        ${p.status === "aktif" && trendIcon ? `<span class="vital-chip">${trendIcon}</span>` : ""}
      </div>
      ${dualRoundingHtml}
      <div class="p-foot">
        <div class="p-audit">${p.alergi && !/^tidak ada|-$/i.test(p.alergi) ? `<span class="flag-tag">🚨 Alergi: ${esc(p.alergi)}</span>` : `<span class="muted-sm">Terakhir: ${formatDateId(p.lastSeen)}</span>`}</div>
        <div class="p-actions">
          ${canWriteClinical() ? `<button class="btn-sm" onclick="app.openEditPatientIdentityModal('${esc(p.id)}')" title="Ubah nama, tautkan ke Rekam Medis resmi, atau perbaiki status di pondok">✏️ Ubah Data</button>` : ""}
          <button class="btn-sm" onclick="app.openCppt('${p.id}')">🗂️ Rekam Medis</button>
          ${p.status === "aktif" && canWriteClinical()
            ? `<button class="btn-sm" style="color:#047857;border-color:#A7F3D0;background:#ECFDF5;" onclick="app.openDischargeModal('${p.id}')">✅ Sembuh</button>`
            : (p.status === "sembuh" && canWriteClinical()
              ? `<button class="btn-sm" style="color:#B45309;border-color:#FDE68A;background:#FFFBEB;" onclick="app.reactivatePatient('${p.id}')">🔄 Aktifkan Lagi</button>`
              : "")}
        </div>
      </div>
    </article>
  `;
}

// ==================== REKAM MEDIS DIRECTORY & SEARCH ====================
function isFamilyRelationName(s) {
  return /\b(ayah|ibu|mamak|uti|oma|nenek|kakek|suami|istri)\b/i.test(String(s || ""));
}

function normRmSearchStr(s) {
  return String(s || "")
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ")
    // Only strip peer honorifics (NEVER strip family-relation words like uti/ayah/ibu/mamak/oma!)
    .replace(/\b(kak|kk|bg|bang|mas|mbak|ms|mr|ust|ustadz|ustadzah|kh|hj|h)\b\.?/g, " ")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function foldDoubleLetters(w) {
  return String(w || "").replace(/(.)\1+/g, "$1").replace(/ph/g, "f").replace(/v/g, "f");
}

function getRmOfficialName(p) {
  if (!p) return "";
  const full = (p.biodata?.namaLengkap || p._masterFullName || "").trim();
  return full || p.name || "";
}

function findMasyarakatRecord(pOrId) {
  const recs = window.GSM_MASYARAKAT_RM?.records;
  if (!Array.isArray(recs) || !recs.length) return null;
  if (typeof pOrId === "string") {
    return recs.find(r =>
      r.id === pOrId ||
      r.matchedArchiveId === pOrId ||
      (Array.isArray(r.extraArchiveIds) && r.extraArchiveIds.includes(pOrId))
    ) || null;
  }
  if (!pOrId) return null;

  // 1. Exact ID / matchedArchiveId / extraArchiveIds match
  const byId = recs.find(r =>
    r.id === pOrId.id ||
    (r.matchedArchiveId && r.matchedArchiveId === pOrId.id) ||
    (Array.isArray(r.extraArchiveIds) && r.extraArchiveIds.includes(pOrId.id))
  );
  if (byId) return byId;

  const rawName = String(pOrId.name || "").trim();
  const rawLow = rawName.toLowerCase().replace(/\s+/g, " ");
  const stripped = normRmSearchStr(rawName);
  const pk = canonicalKey(pOrId.name, pOrId.group, pOrId.divisi) || pOrId.key || "";
  const pkStripped = normRmSearchStr(pk);

  // 2. Exact full name, key, or explicitly verified alias match
  const byAliasOrKey = recs.find(r => {
    const aliasList = (r.aliases || []).map(a => String(a).toLowerCase().trim());
    const exactFull = String(r.name || "").toLowerCase().trim();
    if (rawLow && (rawLow === exactFull || aliasList.includes(rawLow))) return true;
    const rKeys = new Set([
      String(r.key || "").toLowerCase(),
      canonicalKey(r.name, r.group, r.divisi),
      normRmSearchStr(r.name),
      ...aliasList.map(a => normRmSearchStr(a))
    ].filter(Boolean));
    // Never match family-relation names (e.g. "Uti bg syam", "Ayah Bg Syam") via stripped key!
    if (isFamilyRelationName(rawName)) {
      return Boolean(pk && (r.key === pk || aliasList.includes(pk)));
    }
    return (pk && rKeys.has(pk)) || (pkStripped && rKeys.has(pkStripped)) || (stripped && rKeys.has(stripped));
  });
  if (byAliasOrKey) return byAliasOrKey;

  // Never fuzzy-match family-relation names like "Uti bg syam" or "Ayah Bg Syam" into a santri/pengurus!
  if (isFamilyRelationName(rawName)) return null;

  // 3. Strict unique token match (same gender if known, no adult-to-toddler collision)
  const pToks = stripped.split(/\s+/).filter(w => w.length >= 4);
  if (pToks.length > 0) {
    const pFold = pToks.map(foldDoubleLetters);
    const pGender = pOrId.gender || "";
    const isAdultHint = /\b(kak|kk|bg|bang|ust|ustadz|ustadzah|bunda|bu|umi|ummi|oma|uti|abi)\b/i.test(rawName) || pOrId.roleType === "pengurus";
    const cands = recs.filter(r => {
      if (pGender && r.gender && pGender !== r.gender) return false;
      if (isAdultHint && r.pondokRole === "Baby Tahfidz") return false;
      const dobYr = r.biodata?.tanggalLahir ? parseInt(r.biodata.tanggalLahir.slice(0, 4), 10) : null;
      if (isAdultHint && dobYr && dobYr >= 2016) return false;
      const rToks = normRmSearchStr(r.name).split(/\s+/).filter(Boolean);
      const rFold = rToks.map(foldDoubleLetters);
      return pFold.every(pt => rFold.some(rt => rt === pt));
    });
    if (cands.length === 1) return cands[0];
    if (cands.length > 1 && isAdultHint) {
      const withDob = [...cands].filter(c => c.biodata?.tanggalLahir).sort((a, b) => a.biodata.tanggalLahir.localeCompare(b.biodata.tanggalLahir));
      if (withDob.length) return withDob[0];
    }
  }
  return null;
}

function isSamePersonBio(liveName, masterName) {
  if (!liveName || !masterName) return true;
  const a = normRmSearchStr(liveName).split(/\s+/).filter(Boolean);
  const b = normRmSearchStr(masterName).split(/\s+/).filter(Boolean);
  if (!a.length || !b.length) return true;
  // If both have >=2 words (e.g. "Ajeng Rofila" vs "Ajeng Salsabila"), require second/surname token overlap!
  if (a.length >= 2 && b.length >= 2) {
    const overlap = a.filter(w => b.includes(w));
    return overlap.length >= 2;
  }
  return a.some(w => b.includes(w));
}

function mergeMasterBiodata(p) {
  if (!p) return p;
  const mRec = findMasyarakatRecord(p);
  if (!mRec) return p;
  const masterBio = { ...(mRec.biodata || {}) };
  const liveBio = p.biodata || {};
  // Detect stale mismatched biodata saved from an earlier buggy link (e.g. "Ajeng Rofila" saved onto Kak Ajeng = "Ajeng Salsabila")
  const liveBioBelongsToSamePerson = isSamePersonBio(liveBio.namaLengkap, mRec.name);
  const mergedBio = { ...masterBio };
  if (liveBioBelongsToSamePerson) {
    for (const [k, v] of Object.entries(liveBio)) {
      // Master Excel is authoritative for core identity fields when present; keep manual edits for extra/blank fields
      if (v != null && String(v).trim() !== "") {
        if (["namaLengkap", "nik", "tempatLahir", "tanggalLahir"].includes(k) && masterBio[k]) continue;
        mergedBio[k] = v;
      }
    }
  }
  const officialFullName = (masterBio.namaLengkap || mRec.name || mergedBio.namaLengkap || p.name || "").trim();
  mergedBio.namaLengkap = officialFullName;

  const mergedIds = new Set([p.id, mRec.id]);
  if (mRec.matchedArchiveId) mergedIds.add(mRec.matchedArchiveId);
  if (Array.isArray(mRec.extraArchiveIds)) mRec.extraArchiveIds.forEach(x => mergedIds.add(x));
  if (Array.isArray(p._mergedIds)) p._mergedIds.forEach(x => mergedIds.add(x));

  const aliases = new Set(Array.isArray(p._aliasNames) ? p._aliasNames : []);
  const cleanPName = normalizeLiveDisplayName(p.name);
  if (cleanPName && cleanPName.toLowerCase() !== officialFullName.toLowerCase()) {
    aliases.add(cleanPName);
  }

  return {
    ...p,
    golDarah: (liveBioBelongsToSamePerson ? p.golDarah : "") || mRec.golDarah || "",
    riwayatKronis: p.riwayatKronis || mRec.riwayatKronis || "",
    biodata: mergedBio,
    _matchedMasyarakatId: mRec.id,
    _masterFullName: officialFullName,
    _sickName: p._sickName || cleanPName,
    _mergedIds: Array.from(mergedIds).filter(Boolean),
    _aliasNames: Array.from(aliases).filter(Boolean)
  };
}

function getAllRekamMedisPatients() {
  const { patients: merged } = getRakerMergedDataset();
  const byMasterId = new Map();
  const standalone = [];
  const seenIds = new Set();
  const seenKeys = new Set();
  const matchedMasyarakatIds = new Set();

  const scoreRec = (x) => {
    let s = 0;
    if (!x._fromArchive2026 && !x._fromMasyarakatRm) s += 100; // Live Cloud wins
    if (x.status === "aktif") s += 50;
    if (x.biodata?.nik) s += 10;
    s += Math.min(20, x.checkinCount || 0);
    return s;
  };

  for (const rawP of merged) {
    const enriched = mergeMasterBiodata(rawP);
    const officialName = getRmOfficialName(enriched);
    const rmRecord = {
      ...enriched,
      name: officialName, // Utamakan nama lengkap resmi dari data Excel di Rekam Medis!
      _sickName: enriched._sickName || rawP.name
    };

    if (rmRecord._matchedMasyarakatId) {
      const mid = rmRecord._matchedMasyarakatId;
      matchedMasyarakatIds.add(mid);
      if (!byMasterId.has(mid)) {
        byMasterId.set(mid, rmRecord);
      } else {
        // Leburkan 2+ record data sakit yang merujuk ke 1 orang yang sama di Excel RM menjadi 1 Rekam Medis tunggal!
        const cur = byMasterId.get(mid);
        const primary = scoreRec(rmRecord) > scoreRec(cur) ? rmRecord : cur;
        const secondary = primary === rmRecord ? cur : rmRecord;
        const mergedIds = Array.from(new Set([
          ...(primary._mergedIds || [primary.id]),
          ...(secondary._mergedIds || [secondary.id]),
          primary.id,
          secondary.id
        ].filter(Boolean)));
        const aliasSet = new Set([
          ...(primary._aliasNames || []),
          ...(secondary._aliasNames || [])
        ]);
        if (secondary._sickName && secondary._sickName.toLowerCase() !== primary.name.toLowerCase()) {
          aliasSet.add(secondary._sickName);
        }
        const mergedBio = { ...(secondary.biodata || {}), ...(primary.biodata || {}) };
        for (const [bk, bv] of Object.entries(secondary.biodata || {})) {
          if ((!mergedBio[bk] || String(mergedBio[bk]).trim() === "") && bv) mergedBio[bk] = bv;
        }
        byMasterId.set(mid, {
          ...primary,
          firstSeen: (primary.firstSeen && secondary.firstSeen)
            ? (primary.firstSeen < secondary.firstSeen ? primary.firstSeen : secondary.firstSeen)
            : (primary.firstSeen || secondary.firstSeen),
          alergi: primary.alergi || secondary.alergi || "",
          riwayatKronis: primary.riwayatKronis || secondary.riwayatKronis || "",
          pantangan: primary.pantangan || secondary.pantangan || "",
          golDarah: primary.golDarah || secondary.golDarah || "",
          biodata: mergedBio,
          _mergedIds: mergedIds,
          _aliasNames: Array.from(aliasSet).filter(Boolean)
        });
      }
    } else {
      standalone.push(rmRecord);
    }
  }

  const result = [...byMasterId.values(), ...standalone];
  result.forEach(p => {
    seenIds.add(p.id);
    (p._mergedIds || []).forEach(id => seenIds.add(id));
    const k = canonicalKey(p.name, p.group, p.divisi) || p.key;
    if (k) seenKeys.add(k);
    if (p._sickName) {
      const sk = canonicalKey(p._sickName, p.group, p.divisi);
      if (sk) seenKeys.add(sk);
    }
  });

  // Append all healthy Ponpes Ashqaf & Maryam College directory members not yet in Cloud/Archive
  // Match strictly by master ID / matchedArchiveId so distinct people with similar first names (e.g. Ajeng Salsabila vs Ajeng Rofila) are NEVER hidden!
  const mRecs = window.GSM_MASYARAKAT_RM?.records || [];
  for (const mr of mRecs) {
    if (matchedMasyarakatIds.has(mr.id) || seenIds.has(mr.id) || (mr.matchedArchiveId && seenIds.has(mr.matchedArchiveId))) continue;
    seenIds.add(mr.id);
    result.push({
      id: mr.id,
      key: mr.key,
      name: mr.name,
      group: mr.group,
      pondokRole: mr.pondokRole,
      divisi: mr.divisi,
      gender: mr.gender,
      roleType: mr.roleType,
      firstSeen: state.todayIso,
      lastSeen: state.todayIso,
      status: "sehat",
      triage: "sehat",
      trend: "stabil",
      flags: [],
      currentHariKe: 0,
      checkinCount: 0,
      golDarah: mr.golDarah || "",
      riwayatKronis: mr.riwayatKronis || "",
      biodata: mr.biodata || {},
      _matchedMasyarakatId: mr.id,
      _masterFullName: mr.name,
      _mergedIds: [mr.id, ...(mr.matchedArchiveId ? [mr.matchedArchiveId] : []), ...(mr.extraArchiveIds || [])],
      _aliasNames: [],
      _fromMasyarakatRm: true,
      _sheet: mr.sheet || ""
    });
  }

  // Also include any external/elder Rehab program patients not yet in Cloud/Archive/Masyarakat directory
  // so 100% of Fisioterapi/Kronis patients are searchable & visible in Tab Rekam Medis!
  const rehabProgs = typeof rehabCtrl.getAllPrograms === "function" ? rehabCtrl.getAllPrograms() : [];
  const normRm = s => String(s || "").toLowerCase().replace(/\([^)]*\)/g, "").replace(/[^a-z0-9]/g, "");
  const existingNameKeys = new Set(result.map(x => normRm(x.name)));
  for (const pr of rehabProgs) {
    if (pr.patientId && seenIds.has(pr.patientId)) continue;
    if (seenIds.has(pr.id)) continue;
    if (existingNameKeys.has(normRm(pr.patientName))) continue;
    seenIds.add(pr.id);
    result.push({
      id: pr.id,
      key: normRm(pr.patientName),
      name: pr.patientName,
      group: pr.roleLabel || "Keluarga / Umum",
      pondokRole: pr.roleLabel || "Keluarga / Umum",
      divisi: pr.diagnosis || "Program Fisioterapi",
      gender: "L",
      roleType: /pengasuh|pengurus|ketua/i.test(pr.roleLabel || "") ? "pengurus" : "santri",
      firstSeen: pr.startDate || state.todayIso,
      lastSeen: pr.startDate || state.todayIso,
      status: "sehat",
      triage: "sehat",
      trend: "stabil",
      flags: [],
      currentHariKe: 0,
      checkinCount: 0,
      golDarah: "",
      riwayatKronis: pr.comorbid || pr.diagnosis || "",
      biodata: { namaLengkap: pr.patientName, noHp: pr.waliHp || "" },
      _mergedIds: [pr.id],
      _aliasNames: [],
      _fromMasyarakatRm: true,
      _fromRehabOnly: true
    });
  }

  // Final strict biological identity deduplication pass (16-digit NIK -> Normalized Name + Tanggal Lahir)
  // Guarantees zero duplicate RM entries for the same person across Cloud, Archive, Masyarakat RM, & Rehab!
  const deduped = [];
  const byBioKey = new Map();
  const normBioName = s => String(s || "").toLowerCase().replace(/\([^)]*\)/g, "").replace(/[^a-z0-9]/g, "");
  const getNik16 = x => {
    const n = String(x?.biodata?.nik || "").replace(/\D/g, "");
    return n.length === 16 ? n : "";
  };
  const mergePair = (a, b) => {
    const primary = scoreRec(b) > scoreRec(a) ? b : a;
    const secondary = primary === b ? a : b;
    const mergedIds = Array.from(new Set([
      ...(primary._mergedIds || [primary.id]),
      ...(secondary._mergedIds || [secondary.id]),
      primary.id,
      secondary.id
    ].filter(Boolean)));
    const aliasSet = new Set([...(primary._aliasNames || []), ...(secondary._aliasNames || [])]);
    if (secondary._sickName && secondary._sickName.toLowerCase() !== primary.name.toLowerCase()) aliasSet.add(secondary._sickName);
    if (secondary.name && secondary.name.toLowerCase() !== primary.name.toLowerCase()) aliasSet.add(secondary.name);
    const mergedBio = { ...(secondary.biodata || {}), ...(primary.biodata || {}) };
    for (const [bk, bv] of Object.entries(secondary.biodata || {})) {
      if ((!mergedBio[bk] || String(mergedBio[bk]).trim() === "") && bv) mergedBio[bk] = bv;
    }
    return {
      ...primary,
      firstSeen: (primary.firstSeen && secondary.firstSeen)
        ? (primary.firstSeen < secondary.firstSeen ? primary.firstSeen : secondary.firstSeen)
        : (primary.firstSeen || secondary.firstSeen),
      alergi: primary.alergi || secondary.alergi || "",
      riwayatKronis: primary.riwayatKronis || secondary.riwayatKronis || "",
      pantangan: primary.pantangan || secondary.pantangan || "",
      golDarah: primary.golDarah || secondary.golDarah || "",
      biodata: mergedBio,
      _mergedIds: mergedIds,
      _aliasNames: Array.from(aliasSet).filter(Boolean)
    };
  };

  for (const item of result) {
    const nik16 = getNik16(item);
    const nmKey = normBioName(item.name);
    const dob = String(item.biodata?.tanggalLahir || "").slice(0, 10);
    const nikKey = nik16 ? `nik:${nik16}` : "";
    const nameDobKey = (nmKey && dob) ? `nd:${nmKey}|${dob}` : "";
    const nameOnlyKey = nmKey ? `nm:${nmKey}` : "";

    let matchIdx = -1;
    if (nikKey && byBioKey.has(nikKey)) matchIdx = byBioKey.get(nikKey);
    else if (nameDobKey && byBioKey.has(nameDobKey)) matchIdx = byBioKey.get(nameDobKey);
    else if (nameOnlyKey && byBioKey.has(nameOnlyKey)) {
      const existing = deduped[byBioKey.get(nameOnlyKey)];
      const exNik = getNik16(existing);
      const exDob = String(existing.biodata?.tanggalLahir || "").slice(0, 10);
      // Merge exact same full name only if neither NIK nor DOB contradicts each other!
      const nikConflict = Boolean(nik16 && exNik && nik16 !== exNik);
      const dobConflict = Boolean(dob && exDob && dob !== exDob);
      if (!nikConflict && !dobConflict) matchIdx = byBioKey.get(nameOnlyKey);
    }

    if (matchIdx >= 0) {
      deduped[matchIdx] = mergePair(deduped[matchIdx], item);
      const mNik = getNik16(deduped[matchIdx]);
      const mDob = String(deduped[matchIdx].biodata?.tanggalLahir || "").slice(0, 10);
      if (mNik) byBioKey.set(`nik:${mNik}`, matchIdx);
      if (nmKey && mDob) byBioKey.set(`nd:${nmKey}|${mDob}`, matchIdx);
      if (nmKey) byBioKey.set(`nm:${nmKey}`, matchIdx);
    } else {
      const idx = deduped.length;
      deduped.push(item);
      if (nikKey) byBioKey.set(nikKey, idx);
      if (nameDobKey) byBioKey.set(nameDobKey, idx);
      if (nameOnlyKey && !byBioKey.has(nameOnlyKey)) byBioKey.set(nameOnlyKey, idx);
    }
  }

  return deduped.sort((a, b) => {
    const rankOf = x => (!x._fromArchive2026 && !x._fromMasyarakatRm && x.status === "aktif") ? 0 : (!x._fromArchive2026 && !x._fromMasyarakatRm ? 1 : (x._fromArchive2026 ? 2 : 3));
    const ra = rankOf(a), rb = rankOf(b);
    if (ra !== rb) return ra - rb;
    return (a.name || "").localeCompare(b.name || "");
  });
}

function populateCpptSelector() {
  const sel = document.getElementById("cpptPatientSelect");
  const allRm = getAllRekamMedisPatients();
  const dirBadge = document.getElementById("rmTotalDirectoryBadge");
  if (dirBadge) dirBadge.textContent = `${allRm.length} Rekam Medis`;

  if (!state.selectedCpptId && allRm.length) {
    const preferred = allRm.find(p => !p._fromArchive2026 && !p._fromMasyarakatRm && p.triage === "merah") || allRm[0];
    state.selectedCpptId = preferred.id;
    if (!preferred._fromArchive2026 && !preferred._fromMasyarakatRm) subscribeCpptCheckins(preferred.id);
  }
  if (!sel) return;
  sel.innerHTML = allRm.map(p => {
    const icon = p._fromMasyarakatRm
      ? "🪪"
      : (p._fromArchive2026 ? "📁" : ({ merah: "🔴", kuning: "🟡", hijau: "🟢", sembuh: "✅" }[p.triage] || "🟡"));
    const statusLbl = p._fromMasyarakatRm
      ? "Sehat • Direktori RM"
      : (p._fromArchive2026
        ? "Arsip 2026"
        : (p.status === "aktif" ? `Aktif • Hari ke-${getEffectiveHariKe(p)}` : "Sembuh"));
    const aliasTag = (p._aliasNames && p._aliasNames.length) ? ` (${p._aliasNames[0]})` : "";
    return `<option value="${esc(p.id)}" ${p.id === state.selectedCpptId ? "selected" : ""}>
      ${icon} [${esc(p.id)}] ${esc(p.name)}${esc(aliasTag)} — ${esc(p.divisi || "Umum")} (${statusLbl})
    </option>`;
  }).join("");
}

function searchRekamMedis(rawQuery) {
  const q = String(rawQuery || "").trim().toLowerCase();
  const clearBtn = document.getElementById("btnClearRmSearch");
  const resEl = document.getElementById("rmSearchResults");
  if (clearBtn) clearBtn.classList.toggle("hidden", !q);
  if (!resEl) return;

  if (!q) {
    resEl.classList.add("hidden");
    resEl.innerHTML = "";
    return;
  }

  const allRm = getAllRekamMedisPatients();
  const matches = allRm.filter(p => {
    const b = p.biodata || {};
    const aliasesStr = (p._aliasNames || []).join(" ");
    const idsStr = (p._mergedIds || []).join(" ");
    const hay = `${p.id || ""} ${idsStr} ${p.name || ""} ${p._sickName || ""} ${aliasesStr} ${b.namaLengkap || ""} ${b.nik || ""} ${b.noHp || ""} ${b.waliNama || ""} ${b.waliHp || ""} ${p.divisi || ""} ${p.group || ""} ${p.pondokRole || ""}`.toLowerCase();
    return hay.includes(q);
  }).slice(0, 15);

  resEl.classList.remove("hidden");
  if (!matches.length) {
    resEl.innerHTML = `<div class="muted-sm" style="padding:8px 10px;">Tidak ditemukan Rekam Medis untuk "<strong>${esc(rawQuery)}</strong>".</div>`;
    return;
  }

  resEl.innerHTML = matches.map(p => {
    const isAct = !p._fromArchive2026 && !p._fromMasyarakatRm && p.status === "aktif";
    const badge = p._fromMasyarakatRm
      ? `<span class="pill pill-hijau">🪪 Sehat (RM)</span>`
      : (p._fromArchive2026
        ? `<span class="pill pill-sembuh">📁 Arsip 2026</span>`
        : (isAct ? `<span class="pill pill-${p.triage}">Aktif • Hr-${getEffectiveHariKe(p)}</span>` : `<span class="pill pill-sembuh">✅ Sembuh</span>`));
    const nikSub = p.biodata?.nik ? ` • NIK ${p.biodata.nik}` : "";
    const aliasSub = (p._aliasNames && p._aliasNames.length)
      ? ` <span class="muted-sm" style="font-size:11.5px;">(Panggilan: ${esc(p._aliasNames.join(", "))})</span>`
      : "";
    return `
      <button type="button" class="rm-res-item" onclick="app.pickRekamMedis('${esc(p.id)}')">
        <div>
          <strong>${esc(p.name)}</strong>${aliasSub} <span class="mono muted-sm" style="font-size:11px;">(${esc(p.id)})</span>
          <div class="muted-sm">${esc(inferPondokRole(p))} • ${esc(p.divisi || "Umum")}${esc(nikSub)}</div>
        </div>
        ${badge}
      </button>
    `;
  }).join("");
}

function clearRmSearch() {
  const inp = document.getElementById("rmSearchInput");
  if (inp) inp.value = "";
  searchRekamMedis("");
}

function pickRekamMedis(patientId) {
  clearRmSearch();
  openCppt(patientId);
}

function getRakerMergedDataset() {
  const arch = window.GSM_ARCHIVE_2026;
  const hasArch = arch && Array.isArray(arch.patients);

  // 1. Deduplicate Cloud Firestore patients themselves by updated canonicalKey
  //    (e.g., merges legacy "Habib Aji" + "Habib Fakhrurrazi", "Celfia" + "Celvia" into 1 unique person)
  const cloudByKey = new Map();
  const idRemap = new Map();
  const sortedCloud = [...state.patients].sort((a, b) => {
    const editA = (a.pondokRole || a.gender || a.roleType) ? 1 : 0;
    const editB = (b.pondokRole || b.gender || b.roleType) ? 1 : 0;
    if (editA !== editB) return editB - editA;
    return (b.lastSeen || "").localeCompare(a.lastSeen || "");
  });

  const mergedPatients = [];
  const cloudById = new Map();
  sortedCloud.forEach(p => {
    const k = canonicalKey(p.name, p.group, p.divisi) || p.key;
    if (k && cloudByKey.has(k)) {
      const primary = cloudByKey.get(k);
      idRemap.set(p.id, primary.id);
    } else {
      if (k) cloudByKey.set(k, p);
      cloudById.set(p.id, p);
      idRemap.set(p.id, p.id);
      mergedPatients.push(p);
    }
  });

  if (hasArch) {
    arch.patients.forEach(ap => {
      const k = canonicalKey(ap.name, ap.group, ap.divisi) || ap.key;
      const hit = cloudById.get(ap.id) || (k ? cloudByKey.get(k) : null);
      if (hit) {
        idRemap.set(ap.id, hit.id);
      } else {
        idRemap.set(ap.id, ap.id);
        mergedPatients.push({ ...ap, _fromArchive2026: true });
      }
    });
  }

  // 2. Merge dailyReports by ISO date with unified canonical patientIds
  const mergeEntryInto = (bucket, mPid, e, preferIncoming) => {
    const ex = bucket[mPid];
    if (!ex) {
      bucket[mPid] = { ...e, patientId: mPid, shifts: [...(e.shifts || ["Pagi"])] };
    } else {
      bucket[mPid] = {
        ...(preferIncoming ? ex : e),
        ...(preferIncoming ? e : ex),
        patientId: mPid,
        shifts: Array.from(new Set([...(ex.shifts || []), ...(e.shifts || [])])),
        hariKe: Math.max(ex.hariKe || 0, e.hariKe || 0) || 1
      };
    }
  };

  const dayMap = new Map();
  if (hasArch) {
    (arch.dailyReports || []).forEach(d => {
      const remapped = {};
      for (const [origPid, e] of Object.entries(d.entries || {})) {
        const mPid = idRemap.get(origPid) || origPid;
        mergeEntryInto(remapped, mPid, e, false);
      }
      dayMap.set(d.date, {
        date: d.date,
        day: d.day,
        shifts: [...(d.shifts || [])],
        entries: remapped,
        totalSakit: Object.keys(remapped).length
      });
    });
  }

  state.dailyReports.forEach(cd => {
    const ex = dayMap.get(cd.date);
    const entries = ex ? { ...ex.entries } : {};
    for (const [origPid, e] of Object.entries(cd.entries || {})) {
      const mPid = idRemap.get(origPid) || origPid;
      mergeEntryInto(entries, mPid, e, true);
    }
    const shifts = Array.from(new Set([...(ex?.shifts || []), ...(cd.shifts || [])]));
    dayMap.set(cd.date, {
      date: cd.date,
      day: cd.day || ex?.day || parseInt(cd.date.slice(8, 10), 10),
      shifts,
      entries,
      totalSakit: Object.keys(entries).length
    });
  });

  return {
    patients: mergedPatients,
    dailyReports: Array.from(dayMap.values()).sort((a, b) => a.date.localeCompare(b.date))
  };
}

function findPatientAnywhere(patientId) {
  if (!patientId) return null;
  // First check unified Rekam Medis directory so merged records (e.g. Kak Ajeng + Ajeng Salsabila) always resolve to 1 unified record with full official name!
  const allRm = getAllRekamMedisPatients();
  const unified = allRm.find(p => p.id === patientId || (Array.isArray(p._mergedIds) && p._mergedIds.includes(patientId)));
  if (unified) return unified;

  const live = state.patients.find(x => x.id === patientId);
  if (live) {
    const enr = mergeMasterBiodata(live);
    return { ...enr, name: getRmOfficialName(enr) };
  }
  const arch = window.GSM_ARCHIVE_2026?.patients?.find(x => x.id === patientId);
  if (arch) {
    const enr = mergeMasterBiodata({ ...arch, _fromArchive2026: true });
    return { ...enr, name: getRmOfficialName(enr) };
  }
  const mRec = window.GSM_MASYARAKAT_RM?.records?.find(r => r.id === patientId);
  if (mRec) {
    return {
      id: mRec.id,
      key: mRec.key,
      name: mRec.name,
      group: mRec.group,
      pondokRole: mRec.pondokRole,
      divisi: mRec.divisi,
      gender: mRec.gender,
      roleType: mRec.roleType,
      firstSeen: state.todayIso,
      lastSeen: state.todayIso,
      status: "sehat",
      triage: "sehat",
      trend: "stabil",
      flags: [],
      currentHariKe: 0,
      checkinCount: 0,
      golDarah: mRec.golDarah || "",
      riwayatKronis: mRec.riwayatKronis || "",
      biodata: mRec.biodata || {},
      _matchedMasyarakatId: mRec.id,
      _masterFullName: mRec.name,
      _mergedIds: [mRec.id],
      _aliasNames: [],
      _fromMasyarakatRm: true,
      _sheet: mRec.sheet || ""
    };
  }
  return null;
}

function getArchiveCheckinsForPatient(patientOrId) {
  const arch = window.GSM_ARCHIVE_2026;
  if (!arch) return [];
  const pObj = typeof patientOrId === "object" ? patientOrId : findPatientAnywhere(patientOrId);
  const pid = typeof patientOrId === "string" ? patientOrId : patientOrId?.id;

  // Collect ALL merged IDs & alias keys so history from both nickname & full name records combine seamlessly!
  const matchedIds = new Set();
  if (pid) matchedIds.add(pid);
  if (Array.isArray(pObj?._mergedIds)) pObj._mergedIds.forEach(x => matchedIds.add(x));

  const keySet = new Set();
  if (pObj) {
    const k1 = canonicalKey(pObj.name, pObj.group, pObj.divisi);
    if (k1) keySet.add(k1);
    if (pObj.key) keySet.add(pObj.key);
    if (pObj._sickName) {
      const ks = canonicalKey(pObj._sickName, pObj.group, pObj.divisi);
      if (ks) keySet.add(ks);
    }
    (pObj._aliasNames || []).forEach(al => {
      const ka = canonicalKey(al, pObj.group, pObj.divisi);
      if (ka) keySet.add(ka);
    });
  }

  if (keySet.size && Array.isArray(arch.patients)) {
    arch.patients.forEach(ap => {
      const ak = canonicalKey(ap.name, ap.group, ap.divisi) || ap.key;
      if (ak && keySet.has(ak)) matchedIds.add(ap.id);
    });
  }

  const rows = [];
  (arch.dailyReports || []).forEach(d => {
    if (!d?.entries) return;
    let hit = null;
    for (const idCandidate of matchedIds) {
      if (d.entries[idCandidate]) { hit = d.entries[idCandidate]; break; }
    }
    if (hit) {
      rows.push({
        id: `arch_${pid || "p"}_${d.date}`,
        date: d.date,
        shift: (hit.shifts && hit.shifts[0]) || "Pagi",
        time: "-",
        petugas: "Arsip WA 2026",
        hariKe: hit.hariKe || 1,
        keluhan: hit.keluhan || "-",
        penanganan: hit.penanganan || "-",
        perkembangan: "",
        catatan: "",
        hasilBerobat: "",
        suhu: hit.suhu ?? null,
        sistolik: null,
        diastolik: null,
        nadi: null,
        rr: null,
        spo2: null,
        _fromArchive: true
      });
    }
  });
  return rows.sort((a, b) => a.date.localeCompare(b.date));
}

function buildEmrEpisodesSummary(allChecks) {
  if (!allChecks || !allChecks.length) return { episodes: [], allMeds: [] };
  const sorted = [...allChecks].sort((a, b) => a.date.localeCompare(b.date));
  const eps = [];
  let cur = null;
  for (const c of sorted) {
    const gap = cur ? daysBetween(cur.endDate, c.date) : 999;
    if (!cur || gap >= 3) {
      if (cur) eps.push(cur);
      cur = {
        startDate: c.date,
        endDate: c.date,
        daysCount: 1,
        keluhanSet: new Set(),
        txSet: new Set(),
        hasilSet: new Set(),
        doctorOrders: []
      };
    } else {
      if (c.date !== cur.endDate) cur.daysCount += 1;
      cur.endDate = c.date;
    }
    if (c.keluhan && c.keluhan !== "-" && !/tidak ada keluhan/i.test(c.keluhan)) cur.keluhanSet.add(c.keluhan.trim());
    if (c.penanganan && c.penanganan !== "-" && !/discharge/i.test(c.penanganan)) cur.txSet.add(c.penanganan.trim());
    if (c.hasilBerobat && c.hasilBerobat !== "-") cur.hasilSet.add(c.hasilBerobat.trim());
    if (c.doctorOrder) cur.doctorOrders.push(`${c.doctorOrder}${c.doctorName ? ` (${c.doctorName})` : ""}`);
  }
  if (cur) eps.push(cur);

  // Extract distinct short medication/therapy tags across the patient's entire history
  const medSet = new Set();
  eps.forEach(ep => {
    ep.txSet.forEach(tx => {
      tx.split(/[,;+&]+/).map(s => s.trim()).filter(s => s.length >= 3 && s.length <= 45).forEach(m => medSet.add(m));
    });
  });

  return {
    episodes: eps.reverse(), // newest episode first
    allMeds: Array.from(medSet).slice(0, 14)
  };
}

function renderCppt() {
  populateCpptSelector();
  const p = findPatientAnywhere(state.selectedCpptId);
  const wrap = document.getElementById("cpptContainer");
  if (!p) {
    wrap.innerHTML = `<div class="empty-state">Pilih pasien di atas untuk melihat rekam medis (CPPT) harian.</div>`;
    return;
  }
  const isArchivedOnly = !!p._fromArchive2026;
  const isMasyarakatOnly = !!p._fromMasyarakatRm;

  const triageLabel = { merah: "🔴 Prioritas Merah", kuning: "🟡 Observasi Kuning", hijau: "🟢 Pemulihan Hijau", sembuh: "✅ Sembuh / Discharge", sehat: "🪪 Sehat (Direktori RM)" }[p.triage] || "🪪 Direktori RM";
  const flagsHtml = (p.flags || []).length
    ? `<div class="p-flags" style="margin-top:8px;">${p.flags.map(f => `<span class="flag-tag ${/Klaster/i.test(f) ? "flag-cluster" : ""}">${esc(f)}</span>`).join("")}</div>`
    : "";

  const ctaHtml = `
    <div class="cppt-cta-row">
      ${isMasyarakatOnly && canWriteClinical() ? `<button class="btn-primary" onclick="app.openNewPatientFromRm('${esc(p.id)}')">➕ Daftarkan Sakit Hari Ini</button>` : ""}
      ${!isArchivedOnly && !isMasyarakatOnly && p.status === "aktif" && canWriteClinical() ? `<button class="btn-primary" onclick="app.openCheckinModal('${esc(p.id)}')">+ Cek Shift ${state.currentShift}</button>` : ""}
      ${!isArchivedOnly && !isMasyarakatOnly && canWriteClinical() ? `<button class="btn-secondary" onclick="app.openDoctorOrderModal('${esc(p.id)}')">🩺 + Instruksi Dokter</button>` : ""}
      <button class="btn-secondary" onclick="app.openResumeMedisModal('${esc(p.id)}')">📄 Resume Rujukan</button>
      ${!isArchivedOnly && !isMasyarakatOnly && p.status === "aktif" && canWriteClinical() ? `<button class="btn-success" onclick="app.openDischargeModal('${esc(p.id)}')">✅ Nyatakan Sembuh</button>` : ""}
      ${!isArchivedOnly && !isMasyarakatOnly && p.status === "sembuh" && canWriteClinical() ? `<button class="btn-secondary" onclick="app.reactivatePatient('${esc(p.id)}')">🔄 Aktifkan Lagi</button>` : ""}
      ${!isArchivedOnly && !isMasyarakatOnly && isAdmin() ? `<button class="btn-danger-outline" style="padding:9px 12px;font-size:12.5px;" onclick="app.deletePatientRecord('${esc(p.id)}')">🗑️ Hapus RM</button>` : ""}
    </div>
    ${isMasyarakatOnly ? `<div class="info-strip-soap" style="margin-top:10px;margin-bottom:0;">🪪 <strong>Direktori Rekam Medis Masyarakat Ponpes Ashqaf</strong> — Belum pernah tercatat sakit di 2026. Klik <strong>+ Daftarkan Sakit Hari Ini</strong> bila suatu saat perlu ditangani GSM.</div>` : ""}
    ${isArchivedOnly ? `<div class="info-strip-soap" style="margin-top:10px;margin-bottom:0;">📦 <strong>Arsip Historis WA 2026</strong> — Riwayat tercatat dari ${formatDateId(p.firstSeen)} s.d. ${formatDateId(p.lastSeen)}.</div>` : ""}
    ${!isArchivedOnly && !isMasyarakatOnly && p.status === "sembuh" ? `<div class="info-strip-soap" style="margin-top:10px;margin-bottom:0;">✅ Pasien dinyatakan <strong>SEMBUH (Discharge)</strong> per ${formatDateId(p.dischargedDate || p.lastSeen)}.</div>` : ""}
  `;

  // Merge Archive 2026 history + Live Cloud checkins (Cloud wins on same date!)
  const archChecks = isMasyarakatOnly ? [] : getArchiveCheckinsForPatient(p);
  const liveDates = new Set(state.cpptCheckins.map(c => c.date));
  const combinedHistory = (isArchivedOnly || isMasyarakatOnly)
    ? archChecks
    : [...archChecks.filter(ac => !liveDates.has(ac.date)), ...state.cpptCheckins].sort((a, b) => a.date.localeCompare(b.date));

  const rawChecks = isArchivedOnly ? archChecks : state.cpptCheckins;
  const checks = computeAutoHariTimeline(rawChecks);
  const emrHistory = buildEmrEpisodesSummary(combinedHistory);
  const ttvPoints = checks.filter(c => c.suhu != null || c.nadi != null);
  const chartHtml = state.cpptLoading
    ? `<div class="muted-sm">Memuat grafik tanda vital dari Cloud...</div>`
    : (ttvPoints.length >= 2
      ? buildTtvSvgChart(ttvPoints)
      : `<div class="muted-sm" style="padding:6px 0;">Data angka TTV (Suhu/Nadi) baru tercatat ${ttvPoints.length} kali. Lengkapi TTV saat cek berikutnya untuk grafik tren.</div>`);

  const hasMultipleEpisodes = checks.some(c => c.episodeNum > 1);
  const revChecks = [...checks].reverse();
  const timelineHtml = state.cpptLoading
    ? `<div class="empty-state">Memuat riwayat pengecekan harian dari Firebase...</div>`
    : revChecks.map((c, idx) => {
        const vList = [];
        if (c.suhu != null) vList.push(`Suhu: <strong>${c.suhu}°C</strong>`);
        if (c.sistolik != null) vList.push(`TD: <strong>${c.sistolik}/${c.diastolik}</strong>`);
        if (c.nadi != null) vList.push(`Nadi: <strong style="${c.nadi >= 110 ? "color:#DC2626" : ""}">${c.nadi}x/mnt</strong>`);
        if (c.rr != null) vList.push(`RR: <strong>${c.rr}x/mnt</strong>`);
        if (c.spo2 != null) vList.push(`SpO2: <strong>${c.spo2}%</strong>`);
        if (c.asamUrat != null) vList.push(`Asam Urat: <strong>${c.asamUrat}</strong>`);
        if (c.kesadaran && c.kesadaran !== "Sadar") vList.push(`Kesadaran: <strong style="color:#DC2626">${esc(c.kesadaran)}</strong>`);
        if (c.nyeri != null && c.nyeri > 0) vList.push(`Nyeri: <strong>${c.nyeri}/10</strong>`);
        const objStr = vList.length ? vList.join(" • ") : '<span style="color:#B45309">TTV tidak tercatat pada shift ini</span>';
        const cTags = Array.isArray(c.tindakanTags)
          ? c.tindakanTags
          : inferTindakanTags(c.penanganan || "", []);
        const tagBadges = cTags.length
          ? `<div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:4px;">${cTags.map(tid => {
              const meta = getTindakanCategoryMeta(tid);
              return meta ? `<span class="pill pill-hari" style="font-size:10px;">${meta.label}</span>` : "";
            }).join("")}</div>`
          : "";
        const cEws = c.ewsScore != null ? c.ewsScore : computeEwsNews2(c).score;

        const asesmenParts = [];
        if (c.hasilBerobat) asesmenParts.push(`<strong>Hasil Dokter/Lab:</strong> ${esc(c.hasilBerobat)}`);
        if (c.perkembangan) asesmenParts.push(esc(c.perkembangan));
        const asesmenStr = asesmenParts.join(" — ") || "Observasi lanjutan";

        const planParts = [];
        if (c.penanganan && c.penanganan !== "-") planParts.push(esc(c.penanganan));
        if (c.catatan) planParts.push(`<em>Catatan/Plan:</em> ${esc(c.catatan)}`);
        const planStr = planParts.join(" • ") || "-";

        const typoHint = c.hadWaTypo
          ? `<span class="muted-sm" style="margin-left:5px;" title="Dikoreksi otomatis oleh sistem berdasarkan tanggal kalender (di WA tercatat ${c.hariKe} hari)">(auto ✓)</span>`
          : "";

        const docBox = c.doctorOrder
          ? `<div class="soap-doc-order">
               <strong>🩺 Instruksi / Verifikasi Dokter${c.doctorName ? ` (${esc(c.doctorName)})` : ""}:</strong>
               <div>${esc(c.doctorOrder)}</div>
             </div>`
          : "";

        const docEditBtn = !isArchivedOnly && canWriteClinical() && !c._fromArchive
          ? `<button type="button" class="btn-doc-inline no-print" onclick="app.openDoctorOrderModal('${esc(p.id)}','${esc(c.id)}')">${c.doctorOrder ? "✏️ Edit Order Dokter" : "🩺 + Order Dokter"}</button>`
          : "";

        return `
          <div class="soap-card ${idx === 0 ? "latest" : ""}">
            <div class="soap-head">
              <div class="soap-day">
                ${formatDateId(c.date)} • Shift ${esc(c.shift)}
                <span class="pill pill-hari" style="margin-left:5px;">Hari ke-${c.autoHariKe}</span>
                ${c.ttvVerified ? `<span class="pill ${cEws >= 5 ? "pill-merah" : cEws >= 2 ? "pill-kuning" : "pill-hijau"}" style="margin-left:4px;">EWS ${cEws}</span>` : ""}
                ${hasMultipleEpisodes ? `<span class="pill pill-sembuh" style="margin-left:4px;">Ep. ${c.episodeNum}</span>` : ""}
                ${typoHint}
              </div>
              <div class="soap-meta">🩺 ${esc(c.petugas)} • ${esc(c.time)} WIB ${docEditBtn}</div>
            </div>
            <div class="soap-row"><span class="soap-letter sl-s">S</span><div>${esc(c.keluhan)}</div></div>
            <div class="soap-row"><span class="soap-letter sl-o">O</span><div>${objStr}</div></div>
            <div class="soap-row"><span class="soap-letter sl-a">A</span><div>${asesmenStr}</div></div>
            <div class="soap-row"><span class="soap-letter sl-p">P</span><div>${planStr}${tagBadges}</div></div>
            ${docBox}
          </div>
        `;
      }).join("");

  const spList = getEffectiveStatusPeranList();
  const ppList = getEffectivePeranPondokList();
  const cpptGender = inferPatientGender(p);
  const cpptRole = inferPatientRole(p);
  const rawPondokRole = String(p?.pondokRole || "").trim();
  const cpptPondokRole = spList.includes(rawPondokRole) ? rawPondokRole : inferStatusPeran(p);
  const cpptCabangUnit = inferCabangUnit(p);
  const cpptUnit = classifyRakerUnit(p);
  const cpptStatusPeran = cpptPondokRole;
  const rawDivisi = String(p?.divisi || "").trim();
  const cpptPeranDivisi = ppList.includes(rawDivisi) ? rawDivisi : inferPeranDivisi(p);
  const cpptLegacyDivisi = !cpptPeranDivisi && rawDivisi && !/^umum|-$/i.test(rawDivisi)
    ? rawDivisi
    : "";
  const cpptMetaEditHtml = canWriteClinical()
    ? `<div class="cppt-meta-edit no-print">
         <label>Jenis Kelamin:
           <select onchange="app.updatePatientMeta('${esc(p.id)}','gender',this.value)">
             <option value="L" ${cpptGender === "L" ? "selected" : ""}>♂️ Laki-laki</option>
             <option value="P" ${cpptGender === "P" ? "selected" : ""}>♀️ Perempuan</option>
           </select>
         </label>
         <label>Cabang / Unit:
           <select onchange="app.updatePatientMeta('${esc(p.id)}','cabangUnit',this.value)">
             ${!CABANG_UNIT_OPTIONS.includes(cpptCabangUnit) && cpptCabangUnit ? `<option value="${esc(cpptCabangUnit)}" selected>📍 ${esc(cpptCabangUnit)}</option>` : ""}
             ${CABANG_UNIT_OPTIONS.map(c => `<option value="${esc(c)}" ${cpptCabangUnit === c ? "selected" : ""}>📍 ${esc(c)}</option>`).join("")}
           </select>
         </label>
         <label>Status Peran:
           <select onchange="app.updatePatientMeta('${esc(p.id)}','pondokRole',this.value)">
             ${!spList.includes(cpptStatusPeran) && cpptStatusPeran ? `<option value="${esc(cpptStatusPeran)}" selected>🎓 ${esc(cpptStatusPeran)}</option>` : ""}
             ${spList.map(r => `<option value="${esc(r)}" ${cpptStatusPeran === r ? "selected" : ""}>${isPengurusStatusPeran(r) ? "👔" : "🎓"} ${esc(r)}</option>`).join("")}
           </select>
         </label>
         <label>Peran di Pondok:
           <select onchange="app.updatePatientMeta('${esc(p.id)}','divisi',this.value)">
             <option value="" ${!cpptPeranDivisi && !cpptLegacyDivisi ? "selected" : ""}>🏛️ -- Pilih Peran di Pondok --</option>
             ${cpptLegacyDivisi ? `<option value="${esc(cpptLegacyDivisi)}" selected>🏛️ ${esc(cpptLegacyDivisi)} (lama)</option>` : ""}
             ${ppList.map(d => `<option value="${esc(d)}" ${cpptPeranDivisi === d ? "selected" : ""}>🏛️ ${esc(d)}</option>`).join("")}
           </select>
         </label>
         <label>Hari ke-:
           <input type="number" min="1" max="3650" value="${getEffectiveHariKe(p)}" style="width:70px;padding:4px 8px;border:1px solid #CBD5E1;border-radius:8px;font-weight:700;" onchange="app.updatePatientMeta('${esc(p.id)}','currentHariKe',this.value)" />
         </label>
         ${isAdmin() ? `<button type="button" class="btn-sm" style="margin-left:auto;background:#F8FAFC;border-color:#CBD5E1;font-weight:700;" onclick="app.openManageRmRolesModal()" title="Tambah / Ubah daftar pilihan Status Peran &amp; Peran di Pondok">⚙️ Kelola Pilihan</button>` : ""}
       </div>`
    : "";

  // Permanent Medical Profile Card (EMR: Allergies, Chronic History, Restrictions, Blood Type)
  const hasAlergi = Boolean(p.alergi && !/^tidak ada|-$/i.test(p.alergi.trim()));
  const medicalProfileHtml = `
    <div class="emr-profile-box">
      <div class="emr-profile-head">
        <strong>🧬 Profil Medis Permanen (Rekam Medis RS)</strong>
        ${canWriteClinical() ? `<button type="button" class="btn-sm no-print" onclick="app.openMedicalProfileModal('${esc(p.id)}')">✏️ Edit Profil Medis</button>` : ""}
      </div>
      <div class="emr-profile-grid">
        <div class="emr-pf-item ${hasAlergi ? "is-alergi" : ""}">
          <span class="emr-pf-lbl">🚨 Alergi Obat/Makanan</span>
          <div class="emr-pf-val">${esc(p.alergi || "Belum dicatat")}</div>
        </div>
        <div class="emr-pf-item">
          <span class="emr-pf-lbl">🧬 Riwayat Kronis / Kambuhan</span>
          <div class="emr-pf-val">${esc(p.riwayatKronis || "Belum dicatat")}</div>
        </div>
        <div class="emr-pf-item">
          <span class="emr-pf-lbl">🚫 Pantangan</span>
          <div class="emr-pf-val">${esc(p.pantangan || "Belum dicatat")}</div>
        </div>
        <div class="emr-pf-item">
          <span class="emr-pf-lbl">🩸 Gol. Darah &amp; Frekuensi 2026</span>
          <div class="emr-pf-val">${p.golDarah ? `Gol. ${esc(p.golDarah)} • ` : ""}<strong>${emrHistory.episodes.length}× sakit</strong> di 2026</div>
        </div>
      </div>
    </div>
  `;

  // Longitudinal Past Episodes & Medication History Card (Jan-Des 2026 + Cloud)
  const historyCardHtml = `
    <div class="card-block">
      <div class="card-block-head">
        <div>
          <h3>📚 Riwayat Sakit &amp; Terapi Dahulu–Sekarang (2026)</h3>
          <p class="muted-sm">Gabungan otomatis arsip WA 2026 + catatan Cloud — memudahkan dokter melihat pola kambuh &amp; obat yang pernah dipakai</p>
        </div>
        <span class="badge-soft">${emrHistory.episodes.length}× Sakit • ${combinedHistory.length} Catatan</span>
      </div>
      ${emrHistory.allMeds.length ? `
        <div style="margin-bottom:10px;">
          <div class="muted-sm" style="font-weight:700;margin-bottom:5px;">💊 Obat / Herbal / Terapi yang Pernah Diberikan:</div>
          <div class="wa-cc-chips">${emrHistory.allMeds.map(m => `<span class="pill pill-hari">${esc(m)}</span>`).join("")}</div>
        </div>
      ` : ""}
      <div class="emr-ep-list">
        ${emrHistory.episodes.length
          ? emrHistory.episodes.map((ep, idx) => {
              const epNum = emrHistory.episodes.length - idx;
              const kel = Array.from(ep.keluhanSet).slice(0, 2).join("; ") || "-";
              const tx = Array.from(ep.txSet).slice(0, 2).join("; ") || "-";
              const hasil = Array.from(ep.hasilSet).join("; ");
              return `
                <div class="emr-ep-row">
                  <div class="emr-ep-top">
                    <span class="pill ${idx === 0 ? "pill-kuning" : "pill-sembuh"}">Sakit ke-${epNum}</span>
                    <strong class="mono" style="font-size:12px;">${formatDateId(ep.startDate)}${ep.endDate !== ep.startDate ? ` – ${formatDateId(ep.endDate)}` : ""}</strong>
                    <span class="muted-sm">(${ep.daysCount} hari lapor)</span>
                  </div>
                  <div class="emr-ep-body">
                    <div><strong>Keluhan:</strong> ${esc(kel).slice(0, 140)}</div>
                    <div><strong>Penanganan:</strong> ${esc(tx).slice(0, 140)}</div>
                    ${hasil ? `<div><strong>Hasil Lab/Dokter:</strong> ${esc(hasil).slice(0, 140)}</div>` : ""}
                    ${ep.doctorOrders.length ? `<div style="color:#0369A1;"><strong>🩺 Order Dokter:</strong> ${esc(ep.doctorOrders[ep.doctorOrders.length - 1])}</div>` : ""}
                  </div>
                </div>
              `;
            }).join("")
          : `<div class="muted-sm">Belum ada riwayat episode terdahulu.</div>`
        }
      </div>
    </div>
  `;

  // Patient-level Treatment & Puskesmas/RS Stats + Today's Hospital Flowsheet (Pagi vs Malam)
  const pTxStats = computeTreatmentAndReferralStats(combinedHistory);
  const todayRepCppt = state.dailyReports.find(d => d.date === state.todayIso) || null;
  const todayShiftsCppt = getPatientTodayShifts(p, todayRepCppt, state.todayIso);

  const renderFlowShiftCol = (shiftName, snap) => {
    const ico = shiftName === "Pagi" ? "☀️" : "🌙";
    const ttv = snap ? [
      snap.suhu != null ? `S ${snap.suhu}°C` : "",
      snap.sistolik ? `TD ${snap.sistolik}/${snap.diastolik}` : "",
      snap.nadi ? `N ${snap.nadi}` : "",
      snap.spo2 ? `SpO2 ${snap.spo2}%` : ""
    ].filter(Boolean).join(" • ") : "";
    return `
      <div class="cppt-flow-col ${snap ? "is-filled" : ""}">
        <div class="cppt-flow-head">
          <strong>${ico} Shift ${shiftName} (${formatDateId(state.todayIso)})</strong>
          ${!isArchivedOnly && canWriteClinical() && p.status === "aktif"
            ? `<button type="button" class="btn-sm ${snap ? "" : "btn-sm-primary"}" onclick="app.openCheckinModal('${esc(p.id)}','${shiftName}')">${snap ? "✏️ Edit" : `+ Isi ${shiftName}`}</button>`
            : ""}
        </div>
        ${snap ? `
          <div class="cppt-flow-body">
            <div><strong>TTV:</strong> ${ttv || "Belum diukur"} ${snap.ewsScore != null ? `• <span class="pill ${snap.ewsScore >= 5 ? "pill-merah" : snap.ewsScore >= 2 ? "pill-kuning" : "pill-hijau"}">EWS ${snap.ewsScore}</span>` : ""}</div>
            <div><strong>Keluhan:</strong> ${esc(snap.keluhan || "-")}</div>
            <div><strong>Penanganan:</strong> ${esc(snap.penanganan || "-")}</div>
            <div><strong>Perkembangan:</strong> ${esc(snap.perkembangan || "-")}</div>
            <div class="muted-sm" style="margin-top:4px;">🩺 ${esc(snap.petugas || "Tim GSM")} • ${esc(snap.time || "")} WIB</div>
          </div>
        ` : `<div class="muted-sm" style="padding:10px 0;">Belum ada input visit shift ${shiftName.toLowerCase()} hari ini.</div>`}
      </div>
    `;
  };

  // Patient-level IMT & Fisioterapi/GCU/Lab linked live from Cloud so Rekam Medis is 100% unified (zero miss data!)
  const patientImtList = typeof imtCtrl.getRecordsForPatient === "function" ? imtCtrl.getRecordsForPatient(p) : [];
  const patientRehabData = typeof rehabCtrl.getDataForPatient === "function" ? rehabCtrl.getDataForPatient(p) : { programs: [], logs: [] };
  const rehabFisioCount = patientRehabData.logs.filter(l => l.logType === "fisio").length;
  const rehabGcuCount = patientRehabData.logs.filter(l => l.logType === "gcu").length;
  const rehabLabCount = patientRehabData.logs.filter(l => l.logType === "lab").length;

  const imtTrendBannerHtml = (() => {
    if (patientImtList.length < 2) return "";
    const asc = [...patientImtList].sort((a, b) => (a.date || "").localeCompare(b.date || ""));
    const first = asc[0];
    const last = asc[asc.length - 1];
    const fmtDelta = (a, b, unit) => {
      if (a == null || b == null || !Number.isFinite(Number(a)) || !Number.isFinite(Number(b))) return "";
      const d = Math.round((Number(b) - Number(a)) * 10) / 10;
      const sign = d > 0 ? "+" : "";
      return `${String(a).replace(".", ",")} → ${String(b).replace(".", ",")} ${unit} (${sign}${String(d).replace(".", ",")})`;
    };
    const parts = [
      first.bb != null && last.bb != null ? `<strong>BB:</strong> ${fmtDelta(first.bb, last.bb, "kg")}` : "",
      first.tb != null && last.tb != null ? `<strong>TB:</strong> ${fmtDelta(first.tb, last.tb, "cm")}` : "",
      first.lp != null && last.lp != null ? `<strong>LP:</strong> ${fmtDelta(first.lp, last.lp, "cm")}` : "",
      first.imt != null && last.imt != null ? `<strong>IMT:</strong> ${fmtDelta(first.imt, last.imt, "")}` : ""
    ].filter(Boolean);
    if (!parts.length) return "";
    return `<div class="info-strip-soap" style="margin-bottom:10px;background:#F0FDF4;border-color:#BBF7D0;color:#065F46;font-size:12.5px;">📈 <strong>Perkembangan (${formatDateId(first.date)} → ${formatDateId(last.date)}):</strong> ${parts.join(" &nbsp;•&nbsp; ")}</div>`;
  })();

  const imtHistoryCardHtml = `
    <div class="card-block">
      <div class="card-block-head">
        <div>
          <h3>📏 Riwayat Pemeriksaan Antropometri (IMT &amp; TTV)</h3>
          <p class="muted-sm">Terhubung otomatis dari input <strong>Tab Hari Ini → Antropometri</strong> (Tensi, Detak Jantung, TB, BB, Suhu, Lingkar Perut &amp; IMT)</p>
        </div>
        <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
          <span class="badge-soft">${patientImtList.length}× Pemeriksaan</span>
          ${canWriteClinical() ? `<button type="button" class="btn-sm btn-sm-primary no-print" onclick="app.openImtModalForPatient('${esc(p.id)}')">+ Input Antropometri</button>` : ""}
        </div>
      </div>
      ${imtTrendBannerHtml}
      ${patientImtList.length ? `
        <div class="table-scroll">
          <table class="raker-table" style="min-width:560px;font-size:12px;">
            <thead>
              <tr><th>Tanggal</th><th>BB (kg)</th><th>TB (cm)</th><th>LP (cm)</th><th>IMT &amp; Kategori</th><th>TD / Nadi / Suhu</th><th class="no-print">Aksi</th></tr>
            </thead>
            <tbody>
              ${patientImtList.map(r => {
                const td = (r.sistolik && r.diastolik) ? `${r.sistolik}/${r.diastolik}` : "-";
                return `
                  <tr>
                    <td class="mono" style="white-space:nowrap;">${formatDateId(r.date)}</td>
                    <td class="mono"><strong>${r.bb ?? "-"}</strong></td>
                    <td class="mono">${r.tb ?? "-"}</td>
                    <td class="mono">${r.lp ?? "-"}</td>
                    <td><strong>${r.imt != null ? String(r.imt).replace(".", ",") : "-"}</strong> • ${esc(r.imtCategory || "-")} <span class="muted-sm">(${esc(r.standardUsed || "")})</span></td>
                    <td class="mono" style="font-size:11.5px;">TD ${td} • N ${r.nadi ?? "-"} • S ${r.suhu ?? "-"}°C</td>
                    <td class="no-print"><button type="button" class="btn-sm" onclick="app.openImtWaPreview('${esc(r.id)}')">👁️ Rapor WA</button></td>
                  </tr>
                `;
              }).join("")}
            </tbody>
          </table>
        </div>
      ` : `<div class="muted-sm" style="padding:4px 0;">Belum ada riwayat pemeriksaan Antropometri untuk pasien ini. Klik <strong>+ Input Antropometri</strong> untuk mencatat pengukuran pertama.</div>`}
    </div>
  `;

  const rehabHistoryCardHtml = `
    <div class="card-block">
      <div class="card-block-head">
        <div>
          <h3>🦴 Riwayat Program Fisioterapi, Cek GCU &amp; Uji Lab</h3>
          <p class="muted-sm">Terhubung otomatis dari input <strong>Tab Hari Ini → Fisioterapi &amp; Kronis</strong> (sesi terapi, tren nyeri VAS, GCU pekanan &amp; uji lab)</p>
        </div>
        <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
          <span class="badge-soft">Fisio ${rehabFisioCount}× • GCU ${rehabGcuCount}× • Lab ${rehabLabCount}×</span>
          ${canWriteClinical() && !patientRehabData.programs.length ? `<button type="button" class="btn-sm btn-sm-primary no-print" onclick="app.openRehabProgramForPatient('${esc(p.id)}')">+ Daftarkan Program Fisio</button>` : ""}
        </div>
      </div>
      ${patientRehabData.programs.length ? patientRehabData.programs.map(({ prog, st }) => `
        <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;padding:10px 12px;margin-bottom:8px;">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;flex-wrap:wrap;">
            <div>
              <strong>${esc(prog.diagnosis)}</strong>${prog.areaFokus ? ` (${esc(prog.areaFokus)})` : ""}
              ${prog.comorbid ? `<div class="muted-sm">Komorbid: ${esc(prog.comorbid)}</div>` : ""}
              <div class="muted-sm" style="margin-top:3px;">
                🦴 Fisio: <strong>${st.fisioThisWeek}/${st.targetWeek || "-"}</strong> pkn ini • <strong>${st.fisioThisMonth}×</strong> bln ini • <strong>${st.fisioTotal}×</strong> total |
                🩸 GCU: <strong>${st.gcuThisMonth}×</strong> bln ini (${st.gcuTotal}× total) |
                🧪 Lab: <strong>${st.labThisMonth}×</strong> bln ini (${st.labTotal}× total)
              </div>
              <div class="muted-sm" style="margin-top:2px;">
                🔔 GCU: <strong>${esc(st.gcuMessage)}</strong> • Lab: <strong>${esc(st.labMessage)}</strong>
              </div>
            </div>
            <div class="no-print" style="display:flex;gap:5px;flex-wrap:wrap;">
              ${canWriteClinical() ? `<button type="button" class="btn-sm btn-sm-primary" onclick="app.openRehabFisioModal('${esc(prog.id)}')">🦴 + Fisio</button>` : ""}
              ${canWriteClinical() ? `<button type="button" class="btn-sm" onclick="app.openRehabGcuLabModal('${esc(prog.id)}','gcu')">🩸 + GCU</button>` : ""}
              ${canWriteClinical() ? `<button type="button" class="btn-sm" onclick="app.openRehabGcuLabModal('${esc(prog.id)}','lab')">🧪 + Lab</button>` : ""}
              <button type="button" class="btn-sm btn-sm-wa" onclick="app.openRehabWaPreview('${esc(prog.id)}')">📤 Laporan WA</button>
            </div>
          </div>
          ${st.allLogsDesc.length ? `
            <div style="margin-top:8px;display:flex;flex-direction:column;gap:4px;">
              ${st.allLogsDesc.slice(0, 6).map(l => {
                const ico = l.logType === "fisio" ? "🦴 Fisio" : (l.logType === "gcu" ? "🩸 GCU" : "🧪 Lab");
                const desc = l.logType === "fisio"
                  ? `${(l.modalities || []).join(", ") || "Fisioterapi"}${l.vasPain != null ? ` • VAS ${l.vasPain}/10` : ""}${l.romProgress ? ` • ${l.romProgress}` : ""}`
                  : (l.logType === "gcu"
                      ? `GD (${l.glucoseCondition || "GDS"}): ${l.gulaDarah ?? "-"} mg/dL${l.asamUrat != null ? ` • AU: ${l.asamUrat}` : ""}${l.kolesterol != null ? ` • Kol: ${l.kolesterol}` : ""}`
                      : `${l.labFacility || "Lab"}${l.gdp != null ? ` • GDP ${l.gdp}` : ""}${l.hba1c != null ? ` • HbA1c ${l.hba1c}%` : ""}${l.labSummary ? ` • ${l.labSummary}` : ""}`);
                return `<div style="font-size:12px;background:#fff;border:1px solid #E2E8F0;border-radius:6px;padding:5px 8px;"><strong>${ico} (${formatDateId(l.date)}):</strong> ${esc(desc)}</div>`;
              }).join("")}
            </div>
          ` : `<div class="muted-sm" style="margin-top:6px;">Belum ada log sesi/GCU/Lab pada program ini.</div>`}
        </div>
      `).join("") : `<div class="muted-sm" style="padding:4px 0;">Belum terdaftar pada program fisioterapi / kontrol kronis.</div>`}
    </div>
  `;

  const todayFlowsheetHtml = `
    <div class="card-block">
      <div class="card-block-head">
        <div>
          <h3>📊 Statistik Rekam Medis Terpadu (2026) &amp; Pantauan Visit Hari Ini</h3>
          <p class="muted-sm">Ringkasan sakit, IMT, fisioterapi/GCU/Lab, rujukan RS/Puskesmas, Terapi Mak Nur, &amp; Pak Marlan / GSM</p>
        </div>
        <span class="badge-soft">Hari ke-${getEffectiveHariKe(p)}</span>
      </div>
      <div class="txref-kpi-grid" style="margin-bottom:12px;">
        <div class="txref-kpi"><div class="txref-kpi-val">${emrHistory.episodes.length}×</div><div class="txref-kpi-lbl">🔁 Frekuensi Sakit</div></div>
        <div class="txref-kpi"><div class="txref-kpi-val">${patientImtList.length}×</div><div class="txref-kpi-lbl">📏 Antropometri</div></div>
        <div class="txref-kpi"><div class="txref-kpi-val">${rehabFisioCount}×</div><div class="txref-kpi-lbl">🦴 Sesi Fisioterapi</div></div>
        <div class="txref-kpi"><div class="txref-kpi-val">${rehabGcuCount}/${rehabLabCount}</div><div class="txref-kpi-lbl">🩸 GCU / 🧪 Lab</div></div>
        <div class="txref-kpi is-pusk"><div class="txref-kpi-val">${pTxStats.puskesmasVisitsCount}×</div><div class="txref-kpi-lbl">🏥 Ke Puskesmas</div></div>
        <div class="txref-kpi is-rs"><div class="txref-kpi-val">${pTxStats.rsKlinikVisitsCount}×</div><div class="txref-kpi-lbl">🚑 Ke RS / Klinik</div></div>
        <div class="txref-kpi is-maknur"><div class="txref-kpi-val">${pTxStats.makNurVisitsCount}×</div><div class="txref-kpi-lbl">💆 Terapi Mak Nur</div></div>
        <div class="txref-kpi"><div class="txref-kpi-val">${pTxStats.pakMarlanVisitsCount + pTxStats.terapi_gsm}×</div><div class="txref-kpi-lbl">🌿 GSM / Pak Marlan</div></div>
      </div>
      ${p.status === "aktif" ? `<div class="cppt-flow-grid">${renderFlowShiftCol("Pagi", todayShiftsCppt.pagi)}${renderFlowShiftCol("Malam", todayShiftsCppt.malam)}</div>` : ""}
    </div>
  `;

  const bio = p.biodata || {};
  const calcAge = (dob) => {
    if (!dob || dob.length !== 10) return "";
    const [y, m, d] = dob.split("-").map(Number);
    const now = new Date();
    let age = now.getFullYear() - y;
    if (now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d)) age -= 1;
    return age >= 0 && age <= 120 ? `${age} thn` : "";
  };
  const ageStr = calcAge(bio.tanggalLahir);
  const ttlStr = [bio.tempatLahir || "", bio.tanggalLahir ? `${formatDateId(bio.tanggalLahir)}${ageStr ? ` (${ageStr})` : ""}` : ""].filter(Boolean).join(", ");
  const waliStr = [bio.waliNama || "", bio.waliHp || ""].filter(Boolean).join(" • ");
  const bioCell = (lbl, val, wide = false) => `
    <div class="rm-bio-item ${wide ? "is-wide" : ""}">
      <span class="rm-bio-lbl">${lbl}</span>
      <div class="rm-bio-val ${val ? "" : "is-empty"}">${esc(val || "Belum diisi")}</div>
    </div>
  `;
  const gc = p.generalConsent || null;
  const gcBadgeHtml = gc?.agreed
    ? `<span class="consent-pill-ok">✅ General Consent Disetujui${gc.agreedAt ? ` (${formatDateId(String(gc.agreedAt).slice(0, 10))})` : ""}</span>`
    : `<span class="consent-pill-warn">⚠️ General Consent Belum Tercatat</span>`;
  const effectiveNoRm = String(p.noRm || p.id || "").trim();
  const biodataCardHtml = `
    <div class="rm-biodata-box">
      <div class="rm-biodata-head">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <strong>🪪 Biodata Identitas Pasien (Standar Rekam Medis)</strong>
          ${gcBadgeHtml}
        </div>
        ${canWriteClinical() ? `<button type="button" class="btn-sm btn-sm-primary no-print" onclick="app.openBiodataModal('${esc(p.id)}')">✏️ Edit Biodata</button>` : ""}
      </div>
      <div class="rm-bio-grid">
        ${bioCell("No. Rekam Medis (No. RM)", effectiveNoRm)}
        ${bioCell("ID Pasien GSM Pusat", p.ihsNumber || "")}
        ${bioCell("Nama Lengkap (KTP/KK)", bio.namaLengkap || p.name)}
        ${bioCell("NIK (16 Digit)", bio.nik || "")}
        ${bioCell("Tempat / Tgl Lahir", ttlStr)}
        ${bioCell("Agama", bio.agama || "Islam")}
        ${bioCell("Status Pernikahan", bio.statusNikah || "")}
        ${bioCell("No. HP / WhatsApp", bio.noHp || "")}
        ${bioCell("Pendidikan", bio.pendidikan || "")}
        ${bioCell("Pekerjaan / Amanah", bio.pekerjaan || "")}
        ${bioCell("No. BPJS / KIS", bio.bpjsNo || "")}
        ${bioCell("Wali / Kontak Darurat", waliStr, true)}
        ${bioCell("Alamat Lengkap", bio.alamat || "", true)}
      </div>
    </div>
  `;

  const poliHistoryCardHtml = (typeof poliCtrl.renderCpptHistoryCard === "function")
    ? poliCtrl.renderCpptHistoryCard(p)
    : "";

  wrap.innerHTML = `
    <div class="cppt-hero">
      <div class="cppt-hero-top">
        <div>
          <div class="cppt-id">No. RM: ${esc(effectiveNoRm)}${p.ihsNumber ? ` • GSM Pusat: ${esc(p.ihsNumber)}` : ""}</div>
          <div class="cppt-name">${esc(getRmOfficialName(p))}${(p._aliasNames && p._aliasNames.length) ? ` <span class="muted-sm" style="font-size:12.5px;font-weight:600;">(Panggilan: ${esc(p._aliasNames.join(", "))})</span>` : ""}</div>
          <div class="muted-sm">${esc(cpptPondokRole)} • ${esc(cpptPeranDivisi || p.divisi || "Belum ditentukan")} • Unit: <strong>${esc(cpptUnit)}</strong> • Masuk: ${formatDateId(p.firstSeen)}${ageStr ? ` • Usia: <strong>${ageStr}</strong>` : ""}</div>
          <div class="p-demo-pills" style="margin-top:6px;">
            <span class="pill ${cpptGender === "L" ? "pill-male" : "pill-female"}">${cpptGender === "L" ? "♂️ Laki-laki" : "♀️ Perempuan"}</span>
            <span class="pill" style="background:#ECFDF5;color:#065F46;border:1px solid #A7F3D0;">📍 ${esc(cpptCabangUnit)}</span>
            <span class="pill ${cpptRole === "pengurus" ? "pill-pengurus" : "pill-santri"}">${cpptRole === "pengurus" ? "👔" : "🎓"} ${esc(cpptPondokRole)}</span>
            ${(cpptPeranDivisi || cpptLegacyDivisi) ? `<span class="pill pill-pondok">🏛️ ${esc(cpptPeranDivisi || cpptLegacyDivisi)}</span>` : ""}
          </div>
        </div>
        <span class="pill pill-${p.triage}">${triageLabel}</span>
      </div>
      ${biodataCardHtml}
      ${medicalProfileHtml}
      ${cpptMetaEditHtml}
      ${flagsHtml}
      ${ctaHtml}
    </div>

    ${todayFlowsheetHtml}
    ${poliHistoryCardHtml}
    ${rehabHistoryCardHtml}
    ${imtHistoryCardHtml}
    ${historyCardHtml}

    <div class="card-block">
      <div class="card-block-head">
        <div>
          <h3>Grafik Tren Suhu (°C) &amp; Nadi</h3>
          <p class="muted-sm">Pemantauan tanda vital lintas hari</p>
        </div>
        <span class="badge-soft">${checks.length} Riwayat Cek</span>
      </div>
      <div class="svg-chart-wrap">${chartHtml}</div>
    </div>

    <div class="section-head" style="margin-top:14px;">
      <h3 style="font-size:15px;font-weight:800;">Catatan Perkembangan Pasien Terintegrasi (CPPT — SOAP)</h3>
      <p class="muted-sm">Urutan terbaru di atas (Hari ke-N → Hari ke-1)</p>
    </div>
    <div class="soap-timeline">${timelineHtml}</div>
  `;
}

// ==================== EMR MODALS: BIODATA, PROFIL MEDIS, INSTRUKSI DOKTER & RESUME RUJUKAN ====================
function openBiodataModal(patientId) {
  if (!canWriteClinical()) return;
  const p = findPatientAnywhere(patientId);
  if (!p) return;
  const b = p.biodata || {};
  const allRm = getAllRekamMedisPatients();
  const autoNoRm = generateNoRmForPatient(p, allRm);
  document.getElementById("bdPatientId").value = p.id;
  document.getElementById("bdModalSub").textContent = `${p.name} (RM: ${autoNoRm}) • Tersimpan permanen ke Rekam Medis Cloud`;
  document.getElementById("bdNoRm").value = autoNoRm;
  document.getElementById("bdIhsNumber").value = p.ihsNumber || "";
  document.getElementById("bdNamaLengkap").value = b.namaLengkap || "";
  document.getElementById("bdNik").value = b.nik || "";
  document.getElementById("bdTempatLahir").value = b.tempatLahir || "";
  document.getElementById("bdTanggalLahir").value = b.tanggalLahir || "";
  document.getElementById("bdAgama").value = b.agama || "Islam";
  document.getElementById("bdStatusNikah").value = b.statusNikah || "";
  document.getElementById("bdNoHp").value = b.noHp || "";
  document.getElementById("bdBpjsNo").value = b.bpjsNo || "";
  document.getElementById("bdAlamat").value = b.alamat || "";
  document.getElementById("bdPendidikan").value = b.pendidikan || "";
  document.getElementById("bdPekerjaan").value = b.pekerjaan || "";
  document.getElementById("bdWaliNama").value = b.waliNama || "";
  document.getElementById("bdWaliHp").value = b.waliHp || "";
  const gc = p.generalConsent || null;
  const gcChk = document.getElementById("bdGeneralConsentAgreed");
  const gcMeta = document.getElementById("bdGeneralConsentMeta");
  if (gcChk) gcChk.checked = Boolean(gc?.agreed);
  if (gcMeta) {
    gcMeta.textContent = gc?.agreed
      ? `✅ Tercatat disetujui pada ${gc.agreedAt ? formatDateId(String(gc.agreedAt).slice(0, 10)) : "-"} oleh ${gc.recordedBy || "-"}`
      : "Centang jika pasien/wali telah menyetujui General Consent pelayanan & RME.";
  }
  checkBiodataDuplicateLive();
  document.getElementById("modalBiodata").classList.remove("hidden");
}

function checkBiodataDuplicateLive() {
  const alertEl = document.getElementById("bdDuplicateAlert");
  if (!alertEl) return [];
  const patientId = document.getElementById("bdPatientId")?.value || "";
  const nik = document.getElementById("bdNik")?.value || "";
  const name = document.getElementById("bdNamaLengkap")?.value || "";
  const tanggalLahir = document.getElementById("bdTanggalLahir")?.value || "";
  const dups = findDuplicatePatientsByNikOrDob({ nik, name, tanggalLahir }, getAllRekamMedisPatients(), patientId);
  if (!dups.length) {
    alertEl.classList.add("hidden");
    alertEl.innerHTML = "";
    return [];
  }
  alertEl.classList.remove("hidden");
  alertEl.innerHTML = `
    <strong>⚠️ Terdeteksi Potensi Duplikasi Identitas RM!</strong>
    <ul style="margin:4px 0 0 18px;padding:0;font-size:12px;">
      ${dups.slice(0, 3).map(d => `<li><strong>${esc(d.patient.name)}</strong> (${esc(d.patient.noRm || d.patient.id)}) — ${esc(d.reasons.join(" & "))}</li>`).join("")}
    </ul>
  `;
  return dups;
}

async function submitBiodata(e) {
  e.preventDefault();
  if (!canWriteClinical()) return;
  const btn = document.getElementById("btnSaveBiodata");
  const patientId = document.getElementById("bdPatientId").value;
  const cleanNik = cleanNik16(document.getElementById("bdNik").value);
  if (cleanNik && cleanNik.length !== 16) {
    showToast("⚠️ NIK harus tepat 16 digit angka (atau kosongkan jika belum ada).");
    return;
  }
  const dups = checkBiodataDuplicateLive();
  if (dups.length) {
    const summaryDup = dups.map(d => `${d.patient.name} (${d.patient.noRm || d.patient.id}): ${d.reasons.join(", ")}`).join("\n");
    if (!confirm(`⚠️ PERINGATAN DUPLIKASI RM (NIK / Tanggal Lahir):\n${summaryDup}\n\nYakin tetap menyimpan perubahan ini? (Disarankan tekan Batal dan periksa RM yang sudah ada)`)) {
      return;
    }
  }
  btn.disabled = true;
  try {
    const existingLive = state.patients.find(x => x.id === patientId);
    const existingAny = findPatientAnywhere(patientId);
    const noRmVal = (document.getElementById("bdNoRm")?.value || "").trim().slice(0, 40)
      || generateNoRmForPatient(existingAny || { id: patientId }, getAllRekamMedisPatients());
    const ihsVal = (document.getElementById("bdIhsNumber")?.value || "").trim().slice(0, 64);
    const gcChecked = Boolean(document.getElementById("bdGeneralConsentAgreed")?.checked);
    const prevGc = existingAny?.generalConsent || null;
    const biodata = {
      namaLengkap: document.getElementById("bdNamaLengkap").value.trim().slice(0, 120),
      nik: cleanNik,
      tempatLahir: document.getElementById("bdTempatLahir").value.trim().slice(0, 80),
      tanggalLahir: document.getElementById("bdTanggalLahir").value.trim().slice(0, 10),
      agama: document.getElementById("bdAgama").value.trim().slice(0, 30),
      statusNikah: document.getElementById("bdStatusNikah").value.trim().slice(0, 30),
      noHp: document.getElementById("bdNoHp").value.trim().slice(0, 30),
      bpjsNo: document.getElementById("bdBpjsNo").value.trim().slice(0, 30),
      alamat: document.getElementById("bdAlamat").value.trim().slice(0, 260),
      pendidikan: document.getElementById("bdPendidikan").value.trim().slice(0, 40),
      pekerjaan: document.getElementById("bdPekerjaan").value.trim().slice(0, 80),
      waliNama: document.getElementById("bdWaliNama").value.trim().slice(0, 100),
      waliHp: document.getElementById("bdWaliHp").value.trim().slice(0, 30)
    };
    const nowIso = new Date().toISOString();
    const generalConsent = gcChecked
      ? {
          agreed: true,
          agreedAt: (prevGc?.agreed && prevGc?.agreedAt) ? prevGc.agreedAt : nowIso,
          recordedBy: (prevGc?.agreed && prevGc?.recordedBy) ? prevGc.recordedBy : state.profile.email
        }
      : { agreed: false, agreedAt: null, recordedBy: state.profile.email };
    const patch = {
      noRm: noRmVal,
      ihsNumber: ihsVal,
      generalConsent,
      biodata,
      updatedAt: nowIso,
      updatedBy: state.profile.email
    };

    if (existingLive) {
      await setDoc(doc(db, "patients", patientId), patch, { merge: true });
    } else {
      const arch = window.GSM_ARCHIVE_2026?.patients?.find(x => x.id === patientId)
        || window.GSM_MASYARAKAT_RM?.records?.find(x => x.id === patientId);
      if (!arch) throw new Error("Data pasien tidak ditemukan.");
      const isDirOnly = !arch.firstSeen;
      const statusVal = (isDirOnly || arch.status === "sembuh") ? "sembuh" : "aktif";
      const triageVal = statusVal === "sembuh" ? "sembuh" : (["merah", "kuning", "hijau"].includes(arch.triage) ? arch.triage : "kuning");
      const trendVal = ["membaik", "stabil", "waspada"].includes(arch.trend) ? arch.trend : "stabil";
      const firstSeen = (typeof arch.firstSeen === "string" && arch.firstSeen.length === 10) ? arch.firstSeen : state.todayIso;
      const lastSeen = (typeof arch.lastSeen === "string" && arch.lastSeen.length === 10) ? arch.lastSeen : firstSeen;
      await setDoc(doc(db, "patients", patientId), {
        id: patientId,
        key: String(arch.key || "").slice(0, 100),
        name: String(arch.name || "Pasien").slice(0, 100),
        group: String(arch.group || "Umum").slice(0, 60),
        divisi: String(arch.divisi || "").slice(0, 80),
        firstSeen,
        lastSeen,
        triage: triageVal,
        status: statusVal,
        trend: trendVal,
        flags: Array.isArray(arch.flags) ? arch.flags.slice(0, 20) : [],
        currentHariKe: Math.max(1, Math.min(3650, parseInt(arch.currentHariKe, 10) || 1)),
        dischargedDate: (typeof arch.dischargedDate === "string" && arch.dischargedDate.length === 10) ? arch.dischargedDate : null,
        isCluster: Boolean(arch.isCluster),
        checkinCount: Math.max(0, Math.min(10000, parseInt(arch.checkinCount, 10) || 0)),
        latestCheckin: arch.latestCheckin && typeof arch.latestCheckin === "object" ? arch.latestCheckin : null,
        ...(arch.gender === "L" || arch.gender === "P" ? { gender: arch.gender } : {}),
        ...(arch.roleType === "pengurus" || arch.roleType === "santri" ? { roleType: arch.roleType } : {}),
        ...(arch.pondokRole ? { pondokRole: String(arch.pondokRole).slice(0, 60) } : {}),
        ...(arch.alergi ? { alergi: arch.alergi } : {}),
        ...(arch.riwayatKronis ? { riwayatKronis: arch.riwayatKronis } : {}),
        ...(arch.pantangan ? { pantangan: arch.pantangan } : {}),
        ...(arch.golDarah ? { golDarah: arch.golDarah } : {}),
        ...patch
      });
      Object.assign(arch, patch);
    }
    closeModal("modalBiodata");
    writeAuditLog({
      entity: "biodata",
      docId: patientId,
      action: "update",
      summary: `Update biodata RM ${biodata.namaLengkap || patientId}`,
      before: existingLive?.biodata ? { namaLengkap: existingLive.biodata.namaLengkap, nik: existingLive.biodata.nik, waliHp: existingLive.biodata.waliHp } : null,
      after: { namaLengkap: biodata.namaLengkap, nik: biodata.nik, waliHp: biodata.waliHp }
    });
    renderCppt();
    showToast("✅ Biodata Rekam Medis tersimpan ke Cloud!");
  } catch (err) {
    console.error("Biodata save error:", err);
    showToast("❌ Gagal menyimpan biodata: " + err.message);
  } finally {
    btn.disabled = false;
  }
}

function openMedicalProfileModal(patientId) {
  if (!canWriteClinical()) return;
  const p = findPatientAnywhere(patientId);
  if (!p) return;
  document.getElementById("mpPatientId").value = p.id;
  document.getElementById("mpModalSub").textContent = `${p.name} (RM: ${p.id}) • Tersimpan permanen di Rekam Medis Cloud`;
  document.getElementById("mpAlergi").value = p.alergi || "";
  document.getElementById("mpKronis").value = p.riwayatKronis || "";
  document.getElementById("mpPantangan").value = p.pantangan || "";
  document.getElementById("mpGolDarah").value = p.golDarah || "";
  document.getElementById("modalMedicalProfile").classList.remove("hidden");
}

async function submitMedicalProfile(e) {
  e.preventDefault();
  if (!canWriteClinical()) return;
  const btn = document.getElementById("btnSaveMedicalProfile");
  btn.disabled = true;
  try {
    const patientId = document.getElementById("mpPatientId").value;
    const alergi = document.getElementById("mpAlergi").value.trim().slice(0, 300);
    const riwayatKronis = document.getElementById("mpKronis").value.trim().slice(0, 400);
    const pantangan = document.getElementById("mpPantangan").value.trim().slice(0, 300);
    const golDarah = document.getElementById("mpGolDarah").value.trim().slice(0, 10);
    const nowIso = new Date().toISOString();
    const patch = {
      alergi,
      riwayatKronis,
      pantangan,
      golDarah,
      updatedAt: nowIso,
      updatedBy: state.profile.email
    };

    const existingLive = state.patients.find(x => x.id === patientId);
    if (existingLive) {
      await setDoc(doc(db, "patients", patientId), patch, { merge: true });
    } else {
      const arch = window.GSM_ARCHIVE_2026?.patients?.find(x => x.id === patientId)
        || window.GSM_MASYARAKAT_RM?.records?.find(x => x.id === patientId);
      if (!arch) throw new Error("Data pasien tidak ditemukan.");
      const isDirOnly = !arch.firstSeen;
      const statusVal = (isDirOnly || arch.status === "sembuh") ? "sembuh" : "aktif";
      const triageVal = statusVal === "sembuh" ? "sembuh" : (["merah", "kuning", "hijau"].includes(arch.triage) ? arch.triage : "kuning");
      const trendVal = ["membaik", "stabil", "waspada"].includes(arch.trend) ? arch.trend : "stabil";
      const firstSeen = (typeof arch.firstSeen === "string" && arch.firstSeen.length === 10) ? arch.firstSeen : state.todayIso;
      const lastSeen = (typeof arch.lastSeen === "string" && arch.lastSeen.length === 10) ? arch.lastSeen : firstSeen;
      await setDoc(doc(db, "patients", patientId), {
        id: patientId,
        key: String(arch.key || "").slice(0, 100),
        name: String(arch.name || "Pasien").slice(0, 100),
        group: String(arch.group || "Umum").slice(0, 60),
        divisi: String(arch.divisi || "").slice(0, 80),
        firstSeen,
        lastSeen,
        triage: triageVal,
        status: statusVal,
        trend: trendVal,
        flags: Array.isArray(arch.flags) ? arch.flags.slice(0, 20) : [],
        currentHariKe: Math.max(1, Math.min(3650, parseInt(arch.currentHariKe, 10) || 1)),
        dischargedDate: (typeof arch.dischargedDate === "string" && arch.dischargedDate.length === 10) ? arch.dischargedDate : null,
        isCluster: Boolean(arch.isCluster),
        checkinCount: Math.max(0, Math.min(10000, parseInt(arch.checkinCount, 10) || 0)),
        latestCheckin: arch.latestCheckin && typeof arch.latestCheckin === "object" ? arch.latestCheckin : null,
        ...(arch.gender === "L" || arch.gender === "P" ? { gender: arch.gender } : {}),
        ...(arch.roleType === "pengurus" || arch.roleType === "santri" ? { roleType: arch.roleType } : {}),
        ...(arch.pondokRole ? { pondokRole: String(arch.pondokRole).slice(0, 60) } : {}),
        ...patch
      });
      Object.assign(arch, patch);
    }
    closeModal("modalMedicalProfile");
    writeAuditLog({
      entity: "medicalProfile",
      docId: patientId,
      action: "update",
      summary: `Update profil medis permanen ${existingLive?.name || patientId}`,
      before: existingLive ? { alergi: existingLive.alergi || "", riwayatKronis: existingLive.riwayatKronis || "", golDarah: existingLive.golDarah || "" } : null,
      after: { alergi, riwayatKronis, pantangan, golDarah }
    });
    renderCppt();
    showToast("✅ Profil Medis Permanen tersimpan ke Rekam Medis Cloud!");
  } catch (err) {
    console.error("Medical profile save error:", err);
    showToast("❌ Gagal menyimpan profil medis: " + err.message);
  } finally {
    btn.disabled = false;
  }
}

function openDoctorOrderModal(patientId, checkinId = null) {
  if (!canWriteClinical()) return;
  const p = state.patients.find(x => x.id === patientId);
  if (!p) {
    showToast("⚠️ Instruksi dokter hanya untuk pasien aktif di Cloud.");
    return;
  }
  const targetCheck = checkinId
    ? state.cpptCheckins.find(c => c.id === checkinId)
    : (state.cpptCheckins[state.cpptCheckins.length - 1] || p.latestCheckin);
  if (!targetCheck || !targetCheck.id) {
    showToast("⚠️ Belum ada catatan cek shift untuk diberi instruksi dokter.");
    return;
  }
  document.getElementById("doPatientId").value = p.id;
  document.getElementById("doCheckinId").value = targetCheck.id;
  document.getElementById("doModalSub").textContent = `${p.name} • Shift ${targetCheck.shift} (${formatDateId(targetCheck.date)})`;
  document.getElementById("doDoctorName").value = targetCheck.doctorName || localStorage.getItem("gsm_last_doctor_name") || "Dokter GSM";
  document.getElementById("doOrderText").value = targetCheck.doctorOrder || "";
  document.getElementById("modalDoctorOrder").classList.remove("hidden");
}

async function submitDoctorOrder(e) {
  e.preventDefault();
  if (!canWriteClinical()) return;
  const btn = document.getElementById("btnSaveDoctorOrder");
  btn.disabled = true;
  try {
    const pid = document.getElementById("doPatientId").value;
    const cid = document.getElementById("doCheckinId").value;
    const doctorName = document.getElementById("doDoctorName").value.trim().slice(0, 100);
    const doctorOrder = document.getElementById("doOrderText").value.trim().slice(0, 500);
    if (!pid || !cid || !doctorOrder) return;

    localStorage.setItem("gsm_last_doctor_name", doctorName);
    const nowIso = new Date().toISOString();
    const orderPatch = {
      doctorOrder,
      doctorName,
      doctorVerifiedAt: nowIso,
      updatedAt: nowIso
    };

    const p = state.patients.find(x => x.id === pid);
    const batch = writeBatch(db);
    batch.set(doc(db, "patients", pid, "checkins", cid), orderPatch, { merge: true });
    if (p && p.latestCheckin && p.latestCheckin.id === cid) {
      batch.set(doc(db, "patients", pid), {
        latestCheckin: { ...p.latestCheckin, ...orderPatch },
        updatedAt: nowIso,
        updatedBy: state.profile.email
      }, { merge: true });
    }
    await batch.commit();
    closeModal("modalDoctorOrder");
    showToast(`🩺 Instruksi ${doctorName} tersimpan di CPPT!`);
  } catch (err) {
    console.error("Doctor order error:", err);
    showToast("❌ Gagal menyimpan instruksi dokter: " + err.message);
  } finally {
    btn.disabled = false;
  }
}

let _lastResumeMedisWaText = "";

function openResumeMedisModal(patientId) {
  const p = findPatientAnywhere(patientId);
  if (!p) return;
  const isArchivedOnly = !!p._fromArchive2026;
  const archChecks = getArchiveCheckinsForPatient(p);
  const liveDates = new Set(state.cpptCheckins.map(c => c.date));
  const combined = isArchivedOnly
    ? archChecks
    : [...archChecks.filter(ac => !liveDates.has(ac.date)), ...state.cpptCheckins].sort((a, b) => a.date.localeCompare(b.date));
  const emr = buildEmrEpisodesSummary(combined);
  const latest = p.latestCheckin || combined[combined.length - 1] || {};
  const jk = inferPatientGender(p) === "L" ? "Laki-laki" : "Perempuan";
  const pr = inferPondokRole(p);

  const vParts = [];
  if (latest.suhu != null) vParts.push(`Suhu: ${latest.suhu}°C`);
  if (latest.sistolik != null) vParts.push(`TD: ${latest.sistolik}/${latest.diastolik} mmHg`);
  if (latest.nadi != null) vParts.push(`Nadi: ${latest.nadi}x/mnt`);
  if (latest.rr != null) vParts.push(`RR: ${latest.rr}x/mnt`);
  if (latest.spo2 != null) vParts.push(`SpO₂: ${latest.spo2}%`);
  const ttvStr = vParts.length ? vParts.join(" • ") : "Belum tercatat";

  const contentEl = document.getElementById("resumeMedisContent");
  if (contentEl) {
      const rBio = p.biodata || {};
      const rTtl = [rBio.tempatLahir || "", rBio.tanggalLahir ? formatDateId(rBio.tanggalLahir) : ""].filter(Boolean).join(", ");
      const rWali = [rBio.waliNama || "", rBio.waliHp || ""].filter(Boolean).join(" / ");
      contentEl.innerHTML = `
      <div class="resume-kop">
        <div class="resume-kop-sub">GRIYA SEHAT MARYAM • PONDOK ASHQAF &amp; MARYAM COLLEGE</div>
        <div class="resume-kop-title">RESUME MEDIS &amp; RINGKASAN RUJUKAN PASIEN</div>
        <div class="resume-kop-meta">Dicetak: ${formatFullDayDateId(state.todayIso)} • No. Rekam Medis: <strong>${esc(p.id)}</strong></div>
      </div>

      <table class="resume-id-table">
        <tr><th>Nama Pasien</th><td><strong>${esc(rBio.namaLengkap || p.name)}</strong> (${jk})</td><th>Peran / Divisi</th><td>${esc(pr)} — ${esc(p.divisi)}</td></tr>
        ${rBio.nik || rTtl ? `<tr><th>NIK</th><td class="mono">${esc(rBio.nik || "-")}</td><th>Tempat / Tgl Lahir</th><td>${esc(rTtl || "-")}</td></tr>` : ""}
        ${rBio.noHp || rBio.bpjsNo ? `<tr><th>No. HP</th><td>${esc(rBio.noHp || "-")}</td><th>No. BPJS / KIS</th><td class="mono">${esc(rBio.bpjsNo || "-")}</td></tr>` : ""}
        ${rBio.agama || rBio.statusNikah ? `<tr><th>Agama</th><td>${esc(rBio.agama || "Islam")}</td><th>Status Nikah</th><td>${esc(rBio.statusNikah || "-")}</td></tr>` : ""}
        ${rBio.alamat ? `<tr><th>Alamat</th><td colspan="3">${esc(rBio.alamat)}</td></tr>` : ""}
        ${rWali ? `<tr><th>Wali / Darurat</th><td colspan="3">${esc(rWali)}</td></tr>` : ""}
        <tr><th>Status Pantauan</th><td>${p.status === "sembuh" ? "Sembuh" : `Aktif (Hari ke-${getEffectiveHariKe(p)})`}</td><th>Gol. Darah</th><td>${esc(p.golDarah || "-")}</td></tr>
        <tr><th>🚨 Alergi</th><td colspan="3" style="color:${p.alergi && !/^tidak ada|-$/i.test(p.alergi) ? "#DC2626;font-weight:700;" : "inherit"}">${esc(p.alergi || "Tidak ada catatan alergi")}</td></tr>
        <tr><th>🧬 Riwayat Kronis</th><td colspan="3">${esc(p.riwayatKronis || "-")}</td></tr>
        <tr><th>🚫 Pantangan</th><td colspan="3">${esc(p.pantangan || "-")}</td></tr>
      </table>

      <div class="resume-sec-title">1. Kondisi Klinis &amp; Tanda Vital Terakhir (${formatDateId(latest.date || p.lastSeen)})</div>
      <div class="resume-box">
        <div><strong>Keluhan Utama:</strong> ${esc(latest.keluhan || "-")}</div>
        <div><strong>Tanda Vital (TTV):</strong> ${esc(ttvStr)}</div>
        <div><strong>Perkembangan / Asesmen:</strong> ${esc(latest.perkembangan || "-")}${latest.hasilBerobat ? ` | <strong>Hasil Lab/Dokter:</strong> ${esc(latest.hasilBerobat)}` : ""}</div>
        <div><strong>Penanganan / Obat Diberikan:</strong> ${esc(latest.penanganan || "-")}</div>
        ${latest.doctorOrder ? `<div style="margin-top:4px;color:#0369A1;"><strong>🩺 Instruksi Dokter GSM (${esc(latest.doctorName || "Dokter")}):</strong> ${esc(latest.doctorOrder)}</div>` : ""}
      </div>

      <div class="resume-sec-title">2. Riwayat Episode Sakit &amp; Terapi Terdahulu (2026 — Total ${emr.episodes.length}× Sakit)</div>
      <div class="resume-box">
        ${emr.episodes.slice(0, 6).map((ep, i) => `
          <div style="margin-bottom:5px;padding-bottom:5px;border-bottom:1px dashed #E2E8F0;">
            <strong>${formatDateId(ep.startDate)}${ep.endDate !== ep.startDate ? ` – ${formatDateId(ep.endDate)}` : ""} (${ep.daysCount} hr):</strong>
            ${esc(Array.from(ep.keluhanSet).slice(0, 2).join(", ") || "-")}
            <span style="color:#475569;"> → Terapi: ${esc(Array.from(ep.txSet).slice(0, 2).join(", ") || "-")}</span>
          </div>
        `).join("")}
      </div>
    `;
  }

  // Build plain-text WA Referral Summary
  const wb = p.biodata || {};
  const waLines = [
    `*📄 RESUME MEDIS RUJUKAN — GRIYA SEHAT MARYAM*`,
    `No. RM: \`${p.id}\` | Tgl: ${formatDateId(state.todayIso)}`,
    ``,
    `*Identitas:* ${wb.namaLengkap || p.name} (${jk}) — ${pr} / ${p.divisi}`,
    ...(wb.nik ? [`*NIK:* ${wb.nik}`] : []),
    ...(wb.tempatLahir || wb.tanggalLahir ? [`*TTL:* ${[wb.tempatLahir || "", wb.tanggalLahir ? formatDateId(wb.tanggalLahir) : ""].filter(Boolean).join(", ")}`] : []),
    ...(wb.noHp ? [`*No. HP:* ${wb.noHp}`] : []),
    ...(wb.bpjsNo ? [`*No. BPJS:* ${wb.bpjsNo}`] : []),
    ...(wb.alamat ? [`*Alamat:* ${wb.alamat}`] : []),
    ...(wb.waliNama || wb.waliHp ? [`*Wali / Darurat:* ${[wb.waliNama || "", wb.waliHp || ""].filter(Boolean).join(" / ")}`] : []),
    `*🚨 Alergi:* ${p.alergi || "Tidak ada catatan"}`,
    ...(p.riwayatKronis ? [`*🧬 Riwayat Kronis:* ${p.riwayatKronis}`] : []),
    ...(p.pantangan ? [`*🚫 Pantangan:* ${p.pantangan}`] : []),
    ``,
    `*Kondisi Terakhir (${formatDateId(latest.date || p.lastSeen)}, Hari ke-${getEffectiveHariKe(p)}):*`,
    `• Keluhan: ${latest.keluhan || "-"}`,
    `• TTV: ${ttvStr}`,
    `• Obat/Terapi Diberikan: ${latest.penanganan || "-"}`,
    ...(latest.hasilBerobat ? [`• Hasil Lab/Dokter Sblmnya: ${latest.hasilBerobat}`] : []),
    ...(latest.doctorOrder ? [`• 🩺 Instruksi Dokter GSM: ${latest.doctorOrder}`] : []),
    ``,
    `*Riwayat 2026 (${emr.episodes.length}× sakit):*`,
    ...emr.episodes.slice(0, 5).map(ep => `• ${formatDateId(ep.startDate)}: ${Array.from(ep.keluhanSet).slice(0, 2).join(", ") || "-"} (${Array.from(ep.txSet).slice(0, 2).join(", ") || "-"})`)
  ];
  _lastResumeMedisWaText = waLines.join("\n");

  document.getElementById("modalResumeMedis").classList.remove("hidden");
}

function copyResumeMedisWa() {
  if (!_lastResumeMedisWaText) return;
  navigator.clipboard.writeText(_lastResumeMedisWaText)
    .then(() => showToast("📋 Resume Medis Rujukan disalin — siap kirim ke WA Dokter/RS!"))
    .catch(() => {
      const ta = document.createElement("textarea");
      ta.value = _lastResumeMedisWaText;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
      showToast("📋 Resume Medis Rujukan disalin!");
    });
}

function printResumeMedisPdf() {
  document.body.classList.add("printing-resume");
  const cleanup = () => document.body.classList.remove("printing-resume");
  window.addEventListener("afterprint", cleanup, { once: true });
  window.print();
  setTimeout(cleanup, 2000);
}

function buildTtvSvgChart(points) {
  const pts = points.slice(-14);
  const w = Math.max(320, pts.length * 46);
  const h = 130;
  const padL = 44, padR = 18, padT = 18, padB = 26;
  const innerW = w - padL - padR;
  const innerH = h - padT - padB;

  const suhuPts = pts.map((p, i) => ({ i, v: p.suhu })).filter(x => x.v != null);
  const minS = 35.5, maxS = 40.0;
  const xAt = i => padL + (pts.length === 1 ? innerW / 2 : (i / (pts.length - 1)) * innerW);
  const yAt = v => padT + innerH - ((Math.max(minS, Math.min(maxS, v)) - minS) / (maxS - minS)) * innerH;
  const yFever = yAt(37.5);

  let pathD = "";
  suhuPts.forEach((pt, idx) => {
    pathD += `${idx === 0 ? "M" : "L"}${xAt(pt.i).toFixed(1)},${yAt(pt.v).toFixed(1)} `;
  });

  const dots = suhuPts.map(pt => {
    const cx = xAt(pt.i).toFixed(1);
    const cy = yAt(pt.v).toFixed(1);
    const col = pt.v >= 37.5 ? "#DC2626" : "#0F766E";
    return `
      <circle cx="${cx}" cy="${cy}" r="4" fill="${col}" stroke="#fff" stroke-width="1.5"/>
      <text x="${cx}" y="${(yAt(pt.v) - 7).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="700" fill="${col}" font-family="JetBrains Mono">${pt.v}</text>
    `;
  }).join("");

  const xLabels = pts.map((p, i) => `
    <text x="${xAt(i).toFixed(1)}" y="${h - 6}" text-anchor="middle" font-size="9.5" fill="#64748B">${p.date.slice(8)} ${p.shift[0]}</text>
  `).join("");

  return `
    <svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
      <line x1="${padL}" y1="${yFever.toFixed(1)}" x2="${w - padR}" y2="${yFever.toFixed(1)}" stroke="#FCA5A5" stroke-dasharray="4 3" stroke-width="1.2"/>
      <text x="4" y="${(yFever + 3).toFixed(1)}" font-size="9" fill="#DC2626" font-weight="700">37.5°</text>
      <line x1="${padL}" y1="${padT + innerH}" x2="${w - padR}" y2="${padT + innerH}" stroke="#E2E8F0"/>
      ${pathD ? `<path d="${pathD}" fill="none" stroke="#0F766E" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>` : ""}
      ${dots}
      ${xLabels}
    </svg>
  `;
}

// ==================== RENDER DASHBOARD LAPORAN RAKER BULANAN ====================
function getAvailableRakerMonths() {
  const set = new Set([state.todayIso.slice(0, 7), "2026-11"]);
  const { patients: mergedPts, dailyReports: mergedDays } = getRakerMergedDataset();
  mergedDays.forEach(d => { if (d.date?.length >= 7) set.add(d.date.slice(0, 7)); });
  mergedPts.forEach(p => {
    if (p.firstSeen?.length >= 7) set.add(p.firstSeen.slice(0, 7));
    if (p.lastSeen?.length >= 7) set.add(p.lastSeen.slice(0, 7));
  });
  Object.keys(state.rakerDocs || {}).forEach(m => set.add(m));
  const normalMonths = Array.from(set).filter(x => /^\d{4}-\d{2}$/.test(x)).sort().reverse();
  const years = Array.from(new Set([state.todayIso.slice(0, 4), ...normalMonths.map(m => m.slice(0, 4))])).sort().reverse();
  const fullYearEntries = years.map(y => `${y}-ALL`);
  return [...fullYearEntries, ...normalMonths];
}

function getEffectiveRakerDoc(monthId, analytics) {
  const saved = state.rakerDocs[monthId];
  const baseTeam = Array.isArray(saved?.kpiTeam) && saved.kpiTeam.length ? saved.kpiTeam : createDefaultKpiTeam();
  const rehabSum = typeof rehabCtrl.getPeriodSummary === "function" ? rehabCtrl.getPeriodSummary(monthId) : { fisioCount: 0, gcuCount: 0 };
  const mergedAutoJika = {
    ...(analytics.autoJikaCounts || {}),
    fisioterapi: (analytics.autoJikaCounts?.fisioterapi || 0) + (rehabSum.fisioCount || 0),
    cekGcu: (analytics.autoJikaCounts?.cekGcu || 0) + (rehabSum.gcuCount || 0)
  };
  return {
    monthId,
    kpiTeam: kpiCtrl.enrichKpiTeamWithLiveLogs(baseTeam, monthId),
    jikaMetrics: Array.isArray(saved?.jikaMetrics) && saved.jikaMetrics.length
      ? saved.jikaMetrics
      : createDefaultJikaMetrics(mergedAutoJika, monthId),
    notes: saved?.notes || ""
  };
}

function buildUnitGroupedBarSvg(a, cmp3) {
  const units = a.unitOrder;
  const shortNames = {
    "Maryam College": "Maryam",
    "Ashqaf Millenial": "Ashqaf",
    "Baby, Auladul & SD": "Baby/SD",
    "Khusnul Khotimah": "Khusnul K.",
    "Wakil Pengasuh": "Wkl Pngsh",
    "Wakil Wakil Pengasuh": "WWP",
    "Ketua Divisi": "Ketua Div.",
    "Pengurus": "Pengurus"
  };

  if (a.isFullYear) {
    // Donut + Proportion Bars for Full Year 2026
    const total = Math.max(1, a.totalPatients);
    const items = units.map(u => ({
      name: u,
      short: shortNames[u] || u,
      val: a.unitCounts[u].total,
      pct: Math.round((a.unitCounts[u].total / total) * 100),
      color: a.unitCounts[u].color
    }));
    const R = 56, C = 2 * Math.PI * R;
    let offset = 0;
    const arcs = items.filter(it => it.val > 0).map(it => {
      const len = (it.val / total) * C;
      const seg = `<circle cx="76" cy="76" r="${R}" fill="none" stroke="${it.color}" stroke-width="22" stroke-dasharray="${len.toFixed(2)} ${(C - len).toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}" transform="rotate(-90 76 76)"/>`;
      offset += len;
      return seg;
    }).join("");
    const barsHtml = items.map(it => `
      <div class="svg-leg-row">
        <div class="svg-leg-top">
          <span><span class="unit-color-dot" style="display:inline-block;background:${it.color};margin-right:6px;"></span><strong>${esc(it.name)}</strong></span>
          <span class="mono"><strong>${it.val}</strong> (${it.pct}%)</span>
        </div>
        <div class="svg-leg-track"><div class="svg-leg-fill" style="width:${Math.max(2, it.pct)}%;background:${it.color};"></div></div>
      </div>
    `).join("");
    return `
      <div class="raker-chart-title">📈 Diagram Proporsi Pasien per Unit — Setahun ${esc(a.yearStr || "2026")}</div>
      <div class="donut-layout">
        <svg class="donut-svg" viewBox="0 0 152 152" width="152" height="152" role="img" aria-label="Diagram Proporsi Unit ${esc(a.yearStr || "2026")}">
          <circle cx="76" cy="76" r="${R}" fill="none" stroke="#E2EAE6" stroke-width="22"/>
          ${arcs}
          <text x="76" y="72" text-anchor="middle" font-size="22" font-weight="800" fill="#022C22" font-family="JetBrains Mono">${a.totalPatients}</text>
          <text x="76" y="89" text-anchor="middle" font-size="10" font-weight="700" fill="#64748B">PASIEN ${esc(a.yearStr || "2026")}</text>
        </svg>
        <div class="donut-legend">${barsHtml}</div>
      </div>
    `;
  }

  // Monthly Mode: 3-Month Grouped Bar Chart (M-2, M-1, M) across all 8 units
  const [s2, s1, s0] = cmp3.snapshots;
  const cols = ["#94A3B8", "#38BDF8", "#059669"];
  const labels = [s2.shortLabel, s1.shortLabel, s0.shortLabel];
  const valsPerUnit = units.map(u => [
    s2.unitTotals?.[u] ?? 0,
    s1.unitTotals?.[u] ?? 0,
    a.unitCounts[u].total ?? 0
  ]);
  const maxV = Math.max(4, ...valsPerUnit.flat());
  const W = 760, H = 205, padL = 32, padR = 14, padT = 24, padB = 34;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const grpW = plotW / units.length;
  const barW = 14, gap = 3;

  const gridLines = [0, 0.25, 0.5, 0.75, 1].map(f => {
    const y = padT + plotH * (1 - f);
    const v = Math.round(maxV * f);
    return `
      <line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="#E2EAE6" stroke-dasharray="${f === 0 ? "" : "3 3"}"/>
      <text x="${padL - 6}" y="${(y + 3.5).toFixed(1)}" text-anchor="end" font-size="9.5" fill="#64748B" font-family="JetBrains Mono">${v}</text>
    `;
  }).join("");

  const groupsSvg = units.map((u, ui) => {
    const cx = padL + grpW * ui + grpW / 2;
    const totalW = barW * 3 + gap * 2;
    const startX = cx - totalW / 2;
    const bars = valsPerUnit[ui].map((val, bi) => {
      const h = val > 0 ? Math.max(4, (val / maxV) * plotH) : 2;
      const x = startX + bi * (barW + gap);
      const y = padT + plotH - h;
      const fill = bi === 2 ? a.unitCounts[u].color : cols[bi];
      return `
        <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW}" height="${h.toFixed(1)}" rx="4" fill="${fill}" opacity="${bi === 2 ? "1" : "0.85"}"/>
        ${val > 0 ? `<text x="${(x + barW / 2).toFixed(1)}" y="${(y - 4).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="${bi === 2 ? "800" : "600"}" fill="${bi === 2 ? "#022C22" : "#475569"}" font-family="JetBrains Mono">${val}</text>` : ""}
      `;
    }).join("");
    return `
      ${bars}
      <text x="${cx.toFixed(1)}" y="${H - 12}" text-anchor="middle" font-size="10.5" font-weight="700" fill="#334155">${esc(shortNames[u] || u)}</text>
    `;
  }).join("");

  return `
    <div class="raker-chart-head">
      <div class="raker-chart-title">📊 Diagram Perbandingan 3 Bulan per Unit</div>
      <div class="chart-legend-inline">
        <span><i style="background:${cols[0]}"></i>${esc(labels[0])}</span>
        <span><i style="background:${cols[1]}"></i>${esc(labels[1])}</span>
        <span><i style="background:${cols[2]}"></i><strong>${esc(labels[2])}</strong> (warna unit)</span>
      </div>
    </div>
    <div class="svg-chart-wrap">
      <svg viewBox="0 0 ${W} ${H}" style="width:100%;max-width:${W}px;height:auto;display:block;margin:0 auto;" role="img" aria-label="Diagram Perbandingan 3 Bulan per Unit">
        ${gridLines}
        ${groupsSvg}
      </svg>
    </div>
  `;
}

function buildFreqDistSvg(freq) {
  const buckets = freq.buckets || [];
  const total = Math.max(1, freq.totalUniquePatients || 1);
  const maxC = Math.max(2, ...buckets.map(b => b.count));
  const W = 540, H = 148, padL = 28, padR = 16, padT = 22, padB = 32;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const colW = plotW / buckets.length;
  const barW = Math.min(58, colW * 0.56);

  const bars = buckets.map((b, i) => {
    const cx = padL + colW * i + colW / 2;
    const h = b.count > 0 ? Math.max(6, (b.count / maxC) * plotH) : 3;
    const x = cx - barW / 2;
    const y = padT + plotH - h;
    const pct = Math.round((b.count / total) * 100);
    return `
      <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${h.toFixed(1)}" rx="6" fill="${b.color}" opacity="${b.count > 0 ? "0.92" : "0.25"}"/>
      <text x="${cx.toFixed(1)}" y="${(y - 5).toFixed(1)}" text-anchor="middle" font-size="11" font-weight="800" fill="${b.color}" font-family="JetBrains Mono">${b.count} org (${pct}%)</text>
      <text x="${cx.toFixed(1)}" y="${H - 12}" text-anchor="middle" font-size="10.5" font-weight="700" fill="#334155">${esc(b.label)}</text>
    `;
  }).join("");

  return `
    <div class="raker-chart-title">📊 Distribusi Frekuensi Sakit per Orang (1x vs Kambuh Berulang)</div>
    <svg class="raker-svg-bar" viewBox="0 0 ${W} ${H}" role="img" aria-label="Diagram Distribusi Frekuensi Sakit">
      <line x1="${padL}" y1="${padT + plotH}" x2="${W - padR}" y2="${padT + plotH}" stroke="#CBD5E1"/>
      ${bars}
    </svg>
  `;
}

function buildFourPillarsSvg(pt) {
  const items = [
    { name: "🌿 Herbal (Alami)", val: pt.herbal || 0, color: "#059669" },
    { name: "🤲 Terapi (Alami)", val: pt.terapi || 0, color: "#0D9488" },
    { name: "💊 Obat Medis", val: pt.obat || 0, color: "#DC2626" },
    { name: "🏥 Medis & Rujukan", val: pt.medis || 0, color: "#0284C7" }
  ];
  const total = items.reduce((s, x) => s + x.val, 0);
  if (total === 0) return `<div class="muted-sm">Belum ada data tindakan pada periode ini untuk ditampilkan sebagai diagram.</div>`;

  const R = 56, C = 2 * Math.PI * R;
  let offset = 0;
  const arcs = items.filter(it => it.val > 0).map(it => {
    const len = (it.val / total) * C;
    const seg = `<circle cx="76" cy="76" r="${R}" fill="none" stroke="${it.color}" stroke-width="22" stroke-dasharray="${len.toFixed(2)} ${(C - len).toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}" transform="rotate(-90 76 76)"/>`;
    offset += len;
    return seg;
  }).join("");

  const maxV = Math.max(...items.map(i => i.val), 1);
  const barsHtml = items.map(it => {
    const pct = Math.round((it.val / total) * 100);
    const barW = Math.round((it.val / maxV) * 100);
    return `
      <div class="svg-leg-row">
        <div class="svg-leg-top">
          <span><span class="unit-color-dot" style="display:inline-block;background:${it.color};margin-right:6px;"></span><strong>${it.name}</strong></span>
          <span class="mono"><strong>${it.val}x</strong> (${pct}%)</span>
        </div>
        <div class="svg-leg-track"><div class="svg-leg-fill" style="width:${Math.max(2, barW)}%;background:${it.color};"></div></div>
      </div>
    `;
  }).join("");

  return `
    <div class="raker-chart-title">🍩 Diagram Proporsi 4 Pilar Penanganan (${total}x total tindakan)</div>
    <div class="donut-layout">
      <svg class="donut-svg" viewBox="0 0 152 152" width="152" height="152" role="img" aria-label="Diagram Donut 4 Pilar Penanganan">
        <circle cx="76" cy="76" r="${R}" fill="none" stroke="#E2EAE6" stroke-width="22"/>
        ${arcs}
        <text x="76" y="72" text-anchor="middle" font-size="22" font-weight="800" fill="#059669" font-family="JetBrains Mono">${pt.alamiRatioPct}%</text>
        <text x="76" y="89" text-anchor="middle" font-size="9.5" font-weight="800" fill="#065F46">ALAMI</text>
      </svg>
      <div class="donut-legend">${barsHtml}</div>
    </div>
  `;
}

function buildJikaChartHtml(jikaList, grandTotal) {
  const palette = ["#059669", "#0D9488", "#0284C7", "#D97706", "#7C3AED", "#DB2777"];
  const rows = (jikaList || [])
    .map((it, idx) => ({
      label: it.label,
      count: Number(it.count) || 0,
      unit: it.unit || "sesi",
      sub: (Number(it.count) || 0) * (Number(it.unitPrice) || 0),
      color: palette[idx % palette.length]
    }))
    .sort((a, b) => b.sub - a.sub);

  const maxSub = Math.max(...rows.map(r => r.sub), 1);
  const denom = Math.max(1, grandTotal);

  return `
    <div class="raker-chart-box" style="margin-bottom:12px;">
      <div class="raker-chart-title">💰 Diagram Kontribusi Penghematan Layanan Internal GSM</div>
      <div class="jika-chart-bars">
        ${rows.map(r => {
          const pct = Math.round((r.sub / denom) * 100);
          const wPct = r.sub > 0 ? Math.max(4, Math.round((r.sub / maxSub) * 100)) : 0;
          return `
            <div class="svg-leg-row">
              <div class="svg-leg-top">
                <span><span class="unit-color-dot" style="display:inline-block;background:${r.color};margin-right:6px;"></span><strong>${esc(r.label)}</strong> <span class="muted-sm">(${r.count} ${esc(r.unit)})</span></span>
                <span class="mono"><strong>${formatRp(r.sub)}</strong> <span class="muted-sm">(${pct}%)</span></span>
              </div>
              <div class="svg-leg-track" style="height:10px;"><div class="svg-leg-fill" style="width:${wPct}%;background:${r.color};"></div></div>
            </div>
          `;
        }).join("")}
      </div>
    </div>
  `;
}

function renderRekap() {
  const months = getAvailableRakerMonths();
  if (!months.includes(state.selectedRakerMonth)) {
    const firstNormal = months.find(m => !isFullYearMonthId(m));
    state.selectedRakerMonth = firstNormal || months[0] || "2026-11";
  }
  const monthSel = document.getElementById("rakerMonthSelect");
  if (monthSel) {
    monthSel.innerHTML = months.map(m => {
      const lbl = isFullYearMonthId(m) ? `🌟 ${formatMonthId(m)}` : `📅 ${formatMonthId(m)}`;
      return `<option value="${m}" ${m === state.selectedRakerMonth ? "selected" : ""}>${lbl}</option>`;
    }).join("");
  }

  const mId = state.selectedRakerMonth;
  const sub = state.rakerSubTab === "divisi" ? "divisi" : "main";
  document.getElementById("btnRakerSubMain")?.classList.toggle("active", sub === "main");
  document.getElementById("btnRakerSubDivisi")?.classList.toggle("active", sub === "divisi");
  document.getElementById("rakerPanelMain")?.classList.toggle("hidden", sub !== "main");
  document.getElementById("rakerPanelDivisi")?.classList.toggle("hidden", sub !== "divisi");
  document.getElementById("btnPrintRakerAll")?.classList.toggle("hidden", sub !== "main");
  document.getElementById("btnExportRakerCsv")?.classList.toggle("hidden", sub !== "main");

  if (sub === "divisi") {
    const isYear = isFullYearMonthId(mId);
    const yr = isYear ? mId.slice(0, 4) : mId.slice(0, 4);
    const divStart = isYear ? `${yr}-01` : mId;
    const divEnd = isYear ? `${yr}-12` : mId;
    document.getElementById("rakerHeading").textContent = `Laporan Kesehatan Per Divisi — ${formatMonthId(mId)}`;
    document.getElementById("btnOpenWaImportRaker")?.classList.toggle("hidden", !isAdmin());
    imtCtrl.renderDivisionReportInto("rakerPanelDivisi", divStart, divEnd);
    return;
  }

  const { patients: rakerPatients, dailyReports: rakerDaily } = getRakerMergedDataset();
  const a = computeMonthlyRakerAnalytics(rakerPatients, rakerDaily, mId);
  const rakerDoc = getEffectiveRakerDoc(mId, a);
  const cmp3 = a.isFullYear
    ? { snapshots: [{ shortLabel: "-" }, { shortLabel: "-" }, { shortLabel: a.yearStr || "2026" }] }
    : computeThreeMonthComparison(rakerPatients, rakerDaily, mId, (mid, an) => getEffectiveRakerDoc(mid, an));
  const [mPrev2, mPrev1, mCurr] = cmp3.snapshots;

  const fmtDelta = (currVal, prevVal, { unit = "", invertGood = false, isPct = false } = {}) => {
    if (currVal == null || prevVal == null) return "";
    const diff = Math.round((currVal - prevVal) * 10) / 10;
    if (diff === 0) return `<span class="delta-pill delta-flat">= 0${unit}</span>`;
    const up = diff > 0;
    const isGood = invertGood ? !up : up;
    const cls = isGood ? "delta-good" : "delta-bad";
    const numStr = isPct ? Math.abs(diff).toFixed(1).replace(".", ",") : Math.abs(diff);
    return `<span class="delta-pill ${cls}">${up ? "▲ +" : "▼ −"}${numStr}${unit}</span>`;
  };

  // Headings & Print Header
  document.getElementById("rakerHeading").textContent = `Laporan Raker — ${a.monthLabel}`;
  document.getElementById("printRakerTitle").textContent = `LAPORAN RAKER BULANAN — ${a.monthLabel.toUpperCase()}`;
  document.getElementById("printRakerMeta").textContent = `Dicetak dari GSM Workspace Cloud • ${formatFullDayDateId(state.todayIso)} ${nowTimeStr()} WIB • Petugas: ${state.profile?.name || "-"}`;

  // Admin Edit Buttons Visibility
  document.getElementById("btnEditKpi").classList.toggle("hidden", !isAdmin());
  document.getElementById("btnEditJika").classList.toggle("hidden", !isAdmin());
  document.getElementById("btnOpenWaImportRaker")?.classList.toggle("hidden", !isAdmin());

  // MODUL 1A: Executive Clinical KPI Strip (with vs M-1 comparison)
  const patDelta = fmtDelta(mCurr.totalPatients, mPrev1.totalPatients, { invertGood: true });
  const recDelta = fmtDelta(mCurr.recoveryRate, mPrev1.recoveryRate, { unit: "%" });
  const ttvDelta = fmtDelta(mCurr.ttvCompliancePct, mPrev1.ttvCompliancePct, { unit: "%" });
  const clsDelta = fmtDelta(mCurr.clusterCount, mPrev1.clusterCount, { invertGood: true });

  document.getElementById("monthlyStatsGrid").innerHTML = `
    <div class="stat-box">
      <div class="stat-box-label">${a.isFullYear ? "Total Kali Sakit (Setahun)" : `Pasien Unik (${a.monthLabel.split(" ")[0]})`}</div>
      <div class="stat-box-val">${a.isFullYear ? `${a.frequencyStats.totalEpisodes}×` : a.totalPatients}</div>
      ${a.isFullYear
        ? `<div class="muted-sm"><strong>${a.totalPatients} org unik</strong> (akumulasi ${a.cumulativeMonthlyPatients} org-bln • ${a.totalDailyCheckInstances} cek)</div>`
        : (!a.isFullYear && a.carryoverCount > 0
            ? `<div class="muted-sm">🆕 ${a.newInMonthCount} baru • <strong style="color:#9A3412;">↩️ ${a.carryoverCount} lanjutan bln lalu</strong></div>`
            : `<div class="muted-sm">${a.frequencyStats.totalEpisodes}× kejadian • ${a.totalDailyCheckInstances} sesi cek harian</div>`)}
      ${mPrev1.totalPatients != null ? `<div class="stat-cmp">vs ${esc(mPrev1.shortLabel)} (${mPrev1.totalPatients}): ${patDelta}</div>` : ""}
    </div>
    <div class="stat-box">
      <div class="stat-box-label">Tingkat Kesembuhan</div>
      <div class="stat-box-val" style="color:#059669">${a.recoveryRate}%</div>
      <div class="muted-sm">${a.sembuhCount} sembuh • ${a.aktifCount} aktif${a.isFullYear ? " saat ini" : ""}</div>
      ${mPrev1.recoveryRate != null ? `<div class="stat-cmp">vs ${esc(mPrev1.shortLabel)} (${mPrev1.recoveryRate}%): ${recDelta}</div>` : ""}
    </div>
    <div class="stat-box">
      <div class="stat-box-label">Kepatuhan Cek TTV</div>
      <div class="stat-box-val" style="color:#0284C7">${a.ttvCompliancePct}%</div>
      <div class="muted-sm">Rata-rata rawat: ${a.avgDuration} hari</div>
      ${mPrev1.ttvCompliancePct != null ? `<div class="stat-cmp">vs ${esc(mPrev1.shortLabel)} (${mPrev1.ttvCompliancePct}%): ${ttvDelta}</div>` : ""}
    </div>
    <div class="stat-box">
      <div class="stat-box-label">Kasus Klaster / Alert</div>
      <div class="stat-box-val" style="color:${a.clusterCount > 0 ? "#DC2626" : "#0F766E"}">${a.clusterCount}</div>
      <div class="muted-sm">${a.clusterCount > 0 ? "Perlu evaluasi preventif" : "Terkendali"}</div>
      ${mPrev1.clusterCount != null ? `<div class="stat-cmp">vs ${esc(mPrev1.shortLabel)} (${mPrev1.clusterCount}): ${clsDelta}</div>` : ""}
    </div>
  `;

  // Live synced Rehab (Fisioterapi/GCU/Lab) & IMT summary strip pulled from Tab Hari Ini -> Rekam Medis
  const rehabImtEl = document.getElementById("rakerRehabImtStrip");
  if (rehabImtEl) {
    const rSum = typeof rehabCtrl.getPeriodSummary === "function" ? rehabCtrl.getPeriodSummary(mId) : { fisioCount: 0, gcuCount: 0, labCount: 0, activePrograms: 0 };
    const iSum = typeof imtCtrl.getPeriodSummary === "function" ? imtCtrl.getPeriodSummary(mId) : { total: 0, uniqueCount: 0, normalCount: 0, underCount: 0, overCount: 0 };
    rehabImtEl.innerHTML = `
      <div class="card-block" style="padding:12px 14px;background:#F8FAFC;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
          <strong style="font-size:13px;color:#0F766E;">🔗 Rekap Terintegrasi Layanan Preventif &amp; Rehabilitasi (${esc(a.monthLabel)})</strong>
          <span class="muted-sm">Otomatis tersinkron dari input Tab Hari Ini → Rekam Medis</span>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:8px;">
          <div style="background:#fff;border:1px solid #E2E8F0;border-radius:8px;padding:8px 10px;">
            <div class="muted-sm">🦴 Sesi Fisioterapi</div>
            <div style="font-size:17px;font-weight:800;color:#059669;">${rSum.fisioCount}×</div>
            <div class="muted-sm">${rSum.activePrograms} program aktif</div>
          </div>
          <div style="background:#fff;border:1px solid #E2E8F0;border-radius:8px;padding:8px 10px;">
            <div class="muted-sm">🩸 Cek GCU &amp; 🧪 Uji Lab</div>
            <div style="font-size:17px;font-weight:800;color:#0284C7;">${rSum.gcuCount}× / ${rSum.labCount}×</div>
            <div class="muted-sm">GCU Pekanan / Lab Bulanan</div>
          </div>
          <div style="background:#fff;border:1px solid #E2E8F0;border-radius:8px;padding:8px 10px;">
            <div class="muted-sm">📏 Pemeriksaan Antropometri (IMT)</div>
            <div style="font-size:17px;font-weight:800;color:#7C3AED;">${iSum.total}×</div>
            <div class="muted-sm">${iSum.uniqueCount} santri (✅ ${iSum.normalCount} • 📉 ${iSum.underCount} • 📈 ${iSum.overCount})</div>
          </div>
        </div>
      </div>
    `;
  }

  // MODUL 1B: KPI Tim GSM (6 Anggota) & Zona Amal Sholeh
  document.getElementById("btnKpiViewChecklist")?.classList.toggle("btn-sm-primary", state.kpiView === "checklist");
  document.getElementById("btnKpiViewZona").classList.toggle("btn-sm-primary", state.kpiView === "zona");
  document.getElementById("btnKpiViewDetail").classList.toggle("btn-sm-primary", state.kpiView === "detail");
  renderRakerKpiSection(rakerDoc, a, cmp3);

  // MODUL 2: Unit Breakdown (4 Unit + Pengurus — Slide 12, interaktif klik + Gender L/P + Pengurus vs Santri)
  document.getElementById("rakerUnitTotalBadge").textContent = `${a.totalPatients} pasien`;
  const demoBar = document.getElementById("rakerDemoSummary");
  if (demoBar) {
    const monthShortName = a.monthLabel.split(" ")[0];
    demoBar.innerHTML = `
      <span class="demo-chip demo-male">♂️ Laki-laki: <strong>${a.totalLaki}</strong></span>
      <span class="demo-chip demo-female">♀️ Perempuan: <strong>${a.totalPerempuan}</strong></span>
      <span class="demo-sep">•</span>
      <span class="demo-chip demo-pengurus">👔 Pengurus: <strong>${a.totalPengurus}</strong></span>
      <span class="demo-chip demo-santri">🎓 Santri: <strong>${a.totalSantri}</strong></span>
      ${!a.isFullYear ? `
        <span class="demo-sep">•</span>
        <span class="demo-chip demo-baru">🆕 Baru ${esc(monthShortName)}: <strong>${a.newInMonthCount}</strong></span>
        <span class="demo-chip demo-carryover">↩️ Lanjutan Bln Lalu: <strong>${a.carryoverCount}</strong></span>
      ` : ""}
    `;
  }
  const unitSvgEl = document.getElementById("rakerUnitSvgChart");
  if (unitSvgEl) unitSvgEl.innerHTML = buildUnitGroupedBarSvg(a, cmp3);

  document.getElementById("rakerUnitChart").innerHTML = a.unitOrder.map(unitName => {
    const u = a.unitCounts[unitName];
    const isSel = state.selectedRakerUnit === unitName;
    const safeArg = esc(unitName.replace(/'/g, "\\'"));
    const isStrukturUnit = ["Wakil Pengasuh", "Wakil Wakil Pengasuh", "Ketua Divisi", "Pengurus"].includes(unitName);
    const roleTag = isStrukturUnit
      ? `<span class="unit-role-tag is-pengurus">👔 ${unitName === "Pengurus" ? "Pengurus" : "Struktur"}</span>`
      : `<span class="unit-role-tag is-santri">🎓 Santri</span>`;
    const v2 = mPrev2.unitTotals?.[unitName];
    const v1 = mPrev1.unitTotals?.[unitName];
    const unitDelta = fmtDelta(u.total, v1, { invertGood: true });
    const trendHtml = (v2 != null || v1 != null)
      ? `<div class="unit-trend-mini">${v2 != null ? `${esc(mPrev2.shortLabel.split(" ")[0])} ${v2} → ` : ""}${v1 != null ? `${esc(mPrev1.shortLabel.split(" ")[0])} ${v1}` : ""} ${unitDelta}</div>`
      : "";
    return `
      <button type="button" class="unit-card ${isSel ? "selected" : ""}" style="--u-color:${u.color};border-top-color:${u.color}" onclick="app.selectRakerUnit('${safeArg}')">
        <div class="unit-top-row">
          <div class="unit-name">${esc(unitName)}</div>
          ${roleTag}
        </div>
        <div class="unit-num" style="color:${u.color}">${u.total} <span class="unit-num-sub">org</span></div>
        <div class="unit-meta">🔁 ${u.episodes}× sakit${u.repeatCount > 0 ? ` • ${u.repeatCount} kambuh` : ""}</div>
        <div class="unit-meta">✅ ${u.sembuh} sembuh • ⏳ ${u.aktif} aktif</div>
        ${!a.isFullYear && u.carryover > 0 ? `<div class="unit-meta" style="color:#9A3412;font-weight:700;">↩️ ${u.carryover} lanjutan bln lalu • 🆕 ${u.newInMonth} baru</div>` : ""}
        <div class="unit-gender-meta">
          <span class="ug-male">♂️ ${u.laki} L</span>
          <span class="ug-female">♀️ ${u.perempuan} P</span>
        </div>
        ${trendHtml}
        <div class="unit-tap-hint">${isSel ? "▴ Tutup daftar" : "▾ Lihat data"}</div>
      </button>
    `;
  }).join("");
  renderRakerUnitDetail(a);

  // 3-Month Comparison Table for Poin 2 (OR 12-Month Full-Year Table when "2026-ALL")
  const unitCmpWrap = document.getElementById("rakerUnitCompareWrap");
  if (unitCmpWrap) {
    if (a.isFullYear && Array.isArray(a.yearlyMonths)) {
      unitCmpWrap.innerHTML = `
        <div class="compare-head">
          <strong>🌟 Rekapitulasi Bulanan Setahun Penuh 2026 (Januari – Desember 2026)</strong>
          <span class="muted-sm"> • Ketuk baris bulan untuk masuk ke detail bulan tersebut</span>
        </div>
        <div class="table-scroll">
          <table class="raker-table compare-table">
            <thead>
              <tr>
                <th>Bulan</th>
                <th class="num-col">Hari Lapor</th>
                <th class="num-col">Pasien</th>
                <th class="num-col">Kali Sakit</th>
                <th class="num-col">Sesi Cek</th>
                <th class="num-col">♂️ L</th>
                <th class="num-col">♀️ P</th>
                <th class="num-col">👔 Pgr</th>
                <th class="num-col">🎓 Str</th>
                <th class="num-col">Alami</th>
                <th>Keluhan Terbanyak</th>
              </tr>
            </thead>
            <tbody>
              ${a.yearlyMonths.map(ym => `
                <tr style="cursor:pointer;" onclick="app.selectRakerMonth('${ym.ym}')">
                  <td><strong>${esc(ym.shortLabel)}</strong></td>
                  <td class="mono num-col">${ym.daysCount}</td>
                  <td class="mono num-col"><strong>${ym.totalPatients}</strong>${ym.carryoverCount > 0 ? `<div style="font-size:10px;color:#9A3412;font-weight:600;">↩️ ${ym.carryoverCount} lanj.</div>` : ""}</td>
                  <td class="mono num-col">${ym.totalEpisodes}</td>
                  <td class="mono num-col">${ym.totalChecks}</td>
                  <td class="mono num-col">${ym.laki}</td>
                  <td class="mono num-col">${ym.perempuan}</td>
                  <td class="mono num-col">${ym.pengurus}</td>
                  <td class="mono num-col">${ym.santri}</td>
                  <td class="mono num-col">${ym.alamiRatioPct}%</td>
                  <td>${esc(ym.topComplaint)}</td>
                </tr>
              `).join("")}
              <tr style="background:#ECFDF5;font-weight:800;">
                <td>TOTAL 2026</td>
                <td class="mono num-col">${a.monthDays.length}</td>
                <td class="mono num-col">${a.totalPatients}</td>
                <td class="mono num-col">${a.frequencyStats.totalEpisodes}</td>
                <td class="mono num-col">${a.totalDailyCheckInstances}</td>
                <td class="mono num-col">${a.totalLaki}</td>
                <td class="mono num-col">${a.totalPerempuan}</td>
                <td class="mono num-col">${a.totalPengurus}</td>
                <td class="mono num-col">${a.totalSantri}</td>
                <td class="mono num-col">${a.pillarTotals.alamiRatioPct}%</td>
                <td>${esc(a.topComplaints[0]?.key || "-")}</td>
              </tr>
            </tbody>
          </table>
        </div>
      `;
    } else {
      const srcNote = [mPrev2, mPrev1].some(s => s.source === "arsip")
        ? ` • <span class="muted-sm">Data ${[mPrev2, mPrev1].filter(s => s.source === "arsip").map(s => s.shortLabel).join(" &amp; ")} dari arsip Raker Okt 2026</span>`
        : "";
      unitCmpWrap.innerHTML = `
        <div class="compare-head">
          <strong>📊 Perbandingan 3 Bulan per Unit (${esc(mPrev2.shortLabel)} → ${esc(mPrev1.shortLabel)} → ${esc(mCurr.shortLabel)})</strong>${srcNote}
        </div>
        <div class="table-scroll">
          <table class="raker-table compare-table">
            <thead>
              <tr>
                <th>Kategori Unit</th>
                <th class="num-col">${esc(mPrev2.shortLabel)}</th>
                <th class="num-col">${esc(mPrev1.shortLabel)}</th>
                <th class="num-col">${esc(mCurr.shortLabel)}</th>
                <th>Tren vs ${esc(mPrev1.shortLabel)}</th>
              </tr>
            </thead>
            <tbody>
              ${a.unitOrder.map(un => {
                const c2 = mPrev2.unitTotals?.[un];
                const c1 = mPrev1.unitTotals?.[un];
                const c0 = a.unitCounts[un].total;
                return `
                  <tr>
                    <td><span class="unit-color-dot" style="display:inline-block;background:${a.unitCounts[un].color};margin-right:6px;"></span><strong>${esc(un)}</strong></td>
                    <td class="mono num-col">${c2 != null ? c2 : "—"}</td>
                    <td class="mono num-col">${c1 != null ? c1 : "—"}</td>
                    <td class="mono num-col"><strong>${c0}</strong></td>
                    <td>${c1 != null ? fmtDelta(c0, c1, { unit: " org", invertGood: true }) : `<span class="muted-sm">Baru terpisah</span>`}</td>
                  </tr>
                `;
              }).join("")}
              <tr style="background:#ECFDF5;font-weight:800;">
                <td>TOTAL PASIEN</td>
                <td class="mono num-col">${mPrev2.totalPatients != null ? mPrev2.totalPatients : "—"}</td>
                <td class="mono num-col">${mPrev1.totalPatients != null ? mPrev1.totalPatients : "—"}</td>
                <td class="mono num-col">${a.totalPatients}</td>
                <td>${mPrev1.totalPatients != null ? fmtDelta(a.totalPatients, mPrev1.totalPatients, { unit: " org", invertGood: true }) : "—"}</td>
              </tr>
            </tbody>
          </table>
        </div>
      `;
    }
  }

  // Daily Bar Chart for selected month (OR 12-Month Bar Chart when "2026-ALL")
  const daily = a.monthDays;
  if (a.isFullYear && Array.isArray(a.yearlyMonths)) {
    const maxY = Math.max(...a.yearlyMonths.map(x => x.totalPatients), 1);
    document.getElementById("selectedDayBadge").textContent = `12 Bulan (Jan–Des ${a.yearStr || "2026"})`;
    document.getElementById("dailyBarChart").innerHTML = a.yearlyMonths.map(ym => {
      const hPct = Math.round((ym.totalPatients / maxY) * 100);
      return `
        <div class="day-bar-col" onclick="app.selectRakerMonth('${ym.ym}')" title="Klik untuk buka ${esc(ym.shortLabel)}">
          <div class="day-bar-num">${ym.totalPatients || ""}</div>
          <div class="day-bar-rect" style="height:${Math.max(4, hPct)}%"></div>
          <div class="day-bar-lbl">${esc(ym.shortLabel.split(" ")[0])}</div>
        </div>
      `;
    }).join("");
    document.getElementById("dayDetailTitle").textContent = `Ringkasan Setahun Penuh ${a.yearStr || "2026"}`;
    document.getElementById("dayDetailCount").textContent = `${a.totalPatients} pasien unik`;
    document.getElementById("dayPatientTable").innerHTML = `<div class="info-strip-soap" style="margin:0;">🌟 Ketuk salah satu batang bulan di atas (Jan–Des) atau klik baris bulan pada tabel Poin 2 untuk membuka rincian harian bulan tersebut.</div>`;
  } else {
    const maxVal = Math.max(...daily.map(d => Object.keys(d.entries || {}).length || d.totalSakit || 0), 1);
    if (!state.selectedRekapDate || !state.selectedRekapDate.startsWith(mId)) {
      state.selectedRekapDate = daily.length ? daily[daily.length - 1].date : `${mId}-01`;
    }
    document.getElementById("dailyBarChart").innerHTML = daily.length
      ? daily.map(d => {
          const cnt = Object.keys(d.entries || {}).length || d.totalSakit || 0;
          const hPct = Math.round((cnt / maxVal) * 100);
          const isSel = d.date === state.selectedRekapDate;
          return `
            <div class="day-bar-col ${isSel ? "selected" : ""}" onclick="app.selectRekapDate('${d.date}')">
              <div class="day-bar-num">${cnt || ""}</div>
              <div class="day-bar-rect" style="height:${Math.max(4, hPct)}%"></div>
              <div class="day-bar-lbl">${d.day}</div>
            </div>
          `;
        }).join("")
      : `<div class="muted-sm">Belum ada laporan harian pada ${a.monthLabel}.</div>`;

    // Day Detail Table (interactive)
    const selDoc = daily.find(d => d.date === state.selectedRekapDate);
    const iso = selDoc?.date || state.selectedRekapDate;
    document.getElementById("selectedDayBadge").textContent = formatDateId(iso);
    document.getElementById("dayDetailTitle").textContent = `Pasien Terdata pada ${formatDateId(iso)}`;
    const entriesArr = selDoc && selDoc.entries ? Object.values(selDoc.entries) : [];
    document.getElementById("dayDetailCount").textContent = `${entriesArr.length} orang`;
    const tableEl = document.getElementById("dayPatientTable");
    tableEl.innerHTML = entriesArr.length
      ? entriesArr.map(e => {
          const co = a.carryoverMap?.[e.patientId];
          return `
          <div class="day-p-row" onclick="app.openCppt('${e.patientId}')">
            <div>
              <strong>${esc(e.name)}</strong> <span class="muted-sm">(${esc(e.divisi)})</span>
              ${co ? `<span class="pill pill-carryover" style="margin-left:4px;">↩️ ${esc(co.originLabel)}</span>` : ""}
              <div class="muted-sm">${esc(e.keluhan || "-")}</div>
            </div>
            <div style="text-align:right;white-space:nowrap;">
              <span class="pill pill-hari">${(e.shifts || []).join(" + ")}</span>
              <div class="muted-sm" style="margin-top:2px;">${e.suhu ? `S ${e.suhu}°C` : "Lihat CPPT →"}</div>
            </div>
          </div>
        `;
        }).join("")
      : `<div class="empty-state">Tidak ada pengecekan tercatat pada ${formatDateId(iso)}.</div>`;
  }

  // MODUL 3: Data Sakit Terlama (Slide 13) + Perbandingan 3 Bulan
  const longCmpWrap = document.getElementById("rakerLongestCompareWrap");
  if (longCmpWrap) {
    longCmpWrap.innerHTML = a.isFullYear ? "" : `
      <div class="compare-3cards">
        ${cmp3.snapshots.map((sn, i) => `
          <div class="cmp-mini-card ${i === 2 ? "is-curr" : ""}">
            <div class="cmp-mini-lbl">${esc(sn.shortLabel)}</div>
            <div class="cmp-mini-val mono">${sn.topLongest ? `${sn.topLongest.hariKe} hr` : "—"}</div>
            <div class="cmp-mini-sub">${sn.topLongest ? esc(sn.topLongest.name) : "Belum ada data"}</div>
          </div>
        `).join("")}
      </div>
    `;
  }

  document.getElementById("rakerLongestList").innerHTML = a.longestList.length
    ? a.longestList.map((item, i) => `
        <div class="raker-item" onclick="app.openCppt('${item.id}')">
          <div>
            <div class="raker-item-title">
              ${i + 1}. ${esc(item.name)} <span class="muted-sm">(${esc(item.unit)})</span>
              ${item.isCarryover ? `<span class="pill pill-carryover" style="margin-left:4px;">↩️ ${esc(item.carryoverLabel)}</span>` : ""}
            </div>
            <div class="raker-item-sub">${esc(item.keluhan).slice(0, 70)}</div>
          </div>
          <div style="text-align:right;white-space:nowrap;">
            <span class="pill ${item.hariKe >= 14 ? "pill-merah" : "pill-kuning"}">${item.hariKe} hari</span>
            <div class="muted-sm" style="margin-top:2px;">${item.status === "sembuh" ? "✅ Sembuh" : "⏳ Aktif"}</div>
          </div>
        </div>
      `).join("")
    : `<div class="muted-sm">Belum ada data pada bulan ini.</div>`;

  // MODUL 4: Data Sakit Terbanyak & Klaster — Matriks Perbandingan 3 Bulan per Kategori (Slide 14) + Grafik
  const compCmpWrap = document.getElementById("rakerComplaintsCompareWrap");
  if (compCmpWrap) {
    const fmtList = (arr) => (arr && arr.length)
      ? arr.map(x => `<div class="cmp-bullet">• ${esc(x)}</div>`).join("")
      : `<span class="muted-sm">—</span>`;
    compCmpWrap.innerHTML = a.isFullYear ? `
      <div class="compare-head">
        <strong>📋 Keluhan Terbanyak Setahun 2026 per Kategori Unit</strong>
      </div>
      <div class="table-scroll">
        <table class="raker-table compare-matrix-table">
          <thead>
            <tr>
              <th>Kategori Unit</th>
              <th class="col-curr">Keluhan Terbanyak 2026 (Jan–Des)</th>
            </tr>
          </thead>
          <tbody>
            ${a.unitOrder.map(un => `
              <tr>
                <td><span class="unit-cat-badge" style="background:${a.unitCounts[un].color}18;color:${a.unitCounts[un].color};border:1px solid ${a.unitCounts[un].color}44;">${esc(un)}</span></td>
                <td class="col-curr">${fmtList(a.unitTopComplaints?.[un])}</td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    ` : `
      <div class="compare-head">
        <strong>📋 Evaluasi Sakit Terbanyak 3 Bulan per Kategori</strong>
      </div>
      <div class="table-scroll">
        <table class="raker-table compare-matrix-table">
          <thead>
            <tr>
              <th>${esc(mPrev2.shortLabel)}</th>
              <th>${esc(mPrev1.shortLabel)}</th>
              <th class="col-curr">${esc(mCurr.shortLabel)}</th>
              <th>Kategori</th>
            </tr>
          </thead>
          <tbody>
            ${a.unitOrder.map(un => `
              <tr>
                <td>${fmtList(mPrev2.unitTopComplaints?.[un])}</td>
                <td>${fmtList(mPrev1.unitTopComplaints?.[un])}</td>
                <td class="col-curr">${fmtList(mCurr.unitTopComplaints?.[un])}</td>
                <td><span class="unit-cat-badge" style="background:${a.unitCounts[un].color}18;color:${a.unitCounts[un].color};border:1px solid ${a.unitCounts[un].color}44;">${esc(un)}</span></td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    `;
  }

  const nonZeroComp = a.topComplaints.filter(c => c.count > 0);
  const maxC = nonZeroComp[0]?.count || 1;
  document.getElementById("rakerComplaintsChart").innerHTML = nonZeroComp.length
    ? nonZeroComp.map(c => {
        const prevC = mPrev1.source === "cloud" ? (mPrev1.complaintMap?.[c.key] ?? 0) : null;
        const dHtml = prevC != null ? ` ${fmtDelta(c.count, prevC, { invertGood: true })}` : "";
        const epNote = c.episodeCount > c.count
          ? ` • <strong style="color:#0F766E;">${c.episodeCount}× sakit</strong>${c.repeatPatients > 0 ? ` <span class="pill pill-repeat">🔁 ${c.repeatPatients} kambuh</span>` : ""}`
          : "";
        return `
          <div class="div-bar-item">
            <div class="div-bar-top">
              <span>${esc(c.key)}</span>
              <span class="mono"><strong>${c.count} orang</strong>${epNote}${dHtml}</span>
            </div>
            <div class="div-bar-bg"><div class="div-bar-fill" style="width:${Math.round((c.count / maxC) * 100)}%"></div></div>
          </div>
        `;
      }).join("")
    : `<div class="muted-sm">Belum ada keluhan tercatat pada bulan ini.</div>`;

  const top1 = nonZeroComp[0]?.key || "-";
  document.getElementById("rakerPreventiveBox").innerHTML = `
    <strong>🛡️ Rekomendasi Intervensi Preventif (Slide 16):</strong><br/>
    Keluhan terbanyak periode ini adalah <strong>${esc(top1)}</strong>${nonZeroComp[0] ? ` (${nonZeroComp[0].count} orang / ${nonZeroComp[0].episodeCount}× sakit)` : ""}${a.clusterCount > 0 ? ` disertai <strong>${a.clusterCount} kasus klaster nyamuk (Chikungunya/Waspada DBD)</strong>` : ""}.
    Prioritas bulan depan: PSN 3M Plus lingkungan asrama, proteksi anti-nyamuk, pemantauan hidrasi min. 2L/hari &amp; olahraga/berjemur rutin.
  `;

  // MODUL FREKUENSI SAKIT & RIWAYAT KAMBUH (Anti-Bingung: Orang Unik vs Episode Berulang)
  renderRakerFrequencyModule(a);

  // MODUL 5: Rekap 4 Pilar Penanganan + Rasio Herbal vs Obat Kimia (Slide 3, 6, 15) + Tren 3 Bulan
  const pt = a.pillarTotals;
  const pilCmpWrap = document.getElementById("rakerPillarCompareWrap");
  if (pilCmpWrap) {
    pilCmpWrap.innerHTML = a.isFullYear ? "" : `
      <div class="compare-3cards">
        ${cmp3.snapshots.map((sn, i) => `
          <div class="cmp-mini-card ${i === 2 ? "is-curr" : ""}">
            <div class="cmp-mini-lbl">${esc(sn.shortLabel)}</div>
            <div class="cmp-mini-val mono">${sn.alamiRatioPct != null ? `${sn.alamiRatioPct}%` : "—"}</div>
            <div class="cmp-mini-sub">${sn.pillarTotals ? `Alami ${sn.pillarTotals.herbal + sn.pillarTotals.terapi}x · Obat ${sn.pillarTotals.obat}x` : "Arsip tanpa rasio"}</div>
          </div>
        `).join("")}
      </div>
    `;
  }
  // MODUL REKAP PENANGANAN & RUJUKAN PUSKESMAS / RS (Menjawab Tujuan #2)
  const txRecords = [];
  (rakerDaily || []).forEach(d => {
    if (!d?.date || !d.entries) return;
    for (const [pid, e] of Object.entries(d.entries)) {
      txRecords.push({
        date: d.date,
        patientId: e.patientId || pid,
        name: e.name || "Pasien",
        penanganan: e.penanganan || "",
        hasilBerobat: e.hasilBerobat || "",
        pagi: e.pagi || null,
        malam: e.malam || null
      });
    }
  });
  const txStats = computeTreatmentAndReferralStats(txRecords, { monthPrefix: mId });
  const txBadgeEl = document.getElementById("rakerTxRefBadge");
  if (txBadgeEl) txBadgeEl.textContent = `${txStats.puskesmasVisitsCount}× Puskesmas • ${txStats.rsKlinikVisitsCount}× RS/Klinik`;
  const txGridEl = document.getElementById("rakerTxRefGrid");
  if (txGridEl) {
    txGridEl.innerHTML = `
      <div class="txref-kpi"><div class="txref-kpi-val">${txStats.totalRecordsWithTx}×</div><div class="txref-kpi-lbl">Total Penanganan</div></div>
      <div class="txref-kpi"><div class="txref-kpi-val">${txStats.obat_mihrob}×</div><div class="txref-kpi-lbl">💊 Obat Mihrob</div></div>
      <div class="txref-kpi"><div class="txref-kpi-val">${txStats.terapi_gsm}×</div><div class="txref-kpi-lbl">🌿 Terapi GSM</div></div>
      <div class="txref-kpi is-pusk"><div class="txref-kpi-val">${txStats.puskesmasVisitsCount}×</div><div class="txref-kpi-lbl">🏥 Berobat Puskesmas</div></div>
      <div class="txref-kpi is-rs"><div class="txref-kpi-val">${txStats.rsKlinikVisitsCount}×</div><div class="txref-kpi-lbl">🚑 Rujuk RS / Klinik</div></div>
      <div class="txref-kpi"><div class="txref-kpi-val">${txStats.terapi_luar}×</div><div class="txref-kpi-lbl">💆 Terapi Luar</div></div>
    `;
  }
  const txListsEl = document.getElementById("rakerTxRefLists");
  if (txListsEl) {
    const renderRefCol = (title, arr, emptyTxt) => `
      <div class="txref-list-box">
        <div class="txref-list-head"><strong>${title}</strong><span class="mono">${arr.length} kunjungan</span></div>
        ${arr.length
          ? arr.slice(0, 15).map(ev => `
              <div class="txref-row" ${ev.patientId ? `onclick="app.openCppt('${esc(ev.patientId)}')"` : ""}>
                <div><strong>${esc(ev.name)}</strong><div class="muted-sm">${esc(ev.detail || "-").slice(0, 85)}</div></div>
                <span class="mono muted-sm" style="white-space:nowrap;">${formatDateId(ev.date)}</span>
              </div>
            `).join("")
          : `<div class="muted-sm" style="padding:8px 0;">${emptyTxt}</div>`}
      </div>
    `;
    txListsEl.innerHTML =
      renderRefCol("🏥 Daftar Kunjungan Berobat ke Puskesmas", txStats.puskesmasVisits, "Belum ada kunjungan Puskesmas pada periode ini.") +
      renderRefCol("🚑 Daftar Rujukan RS / Klinik / Dokter", txStats.rsKlinikVisits, "Belum ada rujukan RS/Klinik pada periode ini.");
  }

  const pillarSvgEl = document.getElementById("rakerPillarSvgChart");
  if (pillarSvgEl) pillarSvgEl.innerHTML = buildFourPillarsSvg(pt);
  document.getElementById("rakerAlamiBadge").textContent = `Pendekatan Alami ${pt.alamiRatioPct}%`;
  document.getElementById("rakerAlamiBarWrap").innerHTML = `
    <div style="display:flex;justify-content:space-between;font-size:12px;font-weight:700;margin-bottom:4px;">
      <span style="color:#047857">🌿 Herbal + 🤲 Terapi Alami (${pt.herbal + pt.terapi}x)</span>
      <span style="color:#B91C1C">💊 Obat Medis (${pt.obat}x)</span>
    </div>
    <div class="alami-bar-track"><div class="alami-bar-fill" style="width:${pt.alamiRatioPct}%"></div></div>
  `;

  const renderPillarCard = (title, total, items) => `
    <div class="pillar-card">
      <div class="pillar-head"><span>${title}</span><span class="mono">${total}x</span></div>
      ${items.map(it => `<div class="pillar-row"><span>${esc(it.name)}</span><strong class="mono">${it.count}x</strong></div>`).join("")}
    </div>
  `;
  document.getElementById("rakerFourPillars").innerHTML = [
    renderPillarCard("🌿 HERBAL", pt.herbal, a.pillars.herbal),
    renderPillarCard("💊 OBAT MEDIS", pt.obat, a.pillars.obat),
    renderPillarCard("🤲 TERAPI", pt.terapi, a.pillars.terapi),
    renderPillarCard("🏥 MEDIS & RUJUKAN", pt.medis, a.pillars.medis)
  ].join("");

  // MODUL 6: Slide "Jika..." (Cost Avoidance — Slide 25) + Rincian Fisioterapi Lansia Terverifikasi
  const verifiedFisio = VERIFIED_FISIO_BY_MONTH[mId];
  const jikaList = rakerDoc.jikaMetrics || [];
  let grandTotalJika = 0;
  const jikaCards = jikaList.map(it => {
    const sub = (Number(it.count) || 0) * (Number(it.unitPrice) || 0);
    grandTotalJika += sub;
    return `
      <div class="jika-card">
        <div>
          <div style="font-weight:700;font-size:13px;">${esc(it.label)}</div>
          <div class="muted-sm">${it.count} ${esc(it.unit || "sesi")} × ${formatRp(it.unitPrice)}</div>
        </div>
        <div class="mono" style="font-weight:800;color:var(--primary-dark);">${formatRp(sub)}</div>
      </div>
    `;
  }).join("");

  const savedFisioItem = jikaList.find(x => x.key === "fisioterapi");
  const needsSyncBanner = isAdmin() && verifiedFisio && state.rakerDocs[mId] && savedFisioItem && savedFisioItem.count !== verifiedFisio.total;

  const fisioBreakdownHtml = verifiedFisio ? `
    <div style="margin-top:14px;padding-top:12px;border-top:1px dashed var(--border);">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;flex-wrap:wrap;">
        <div>
          <strong style="font-size:13px;">📋 Rincian Fisioterapi Lansia / Khusnul Khotimah (${verifiedFisio.total} Sesi Terverifikasi)</strong>
          <div class="muted-sm">${esc(verifiedFisio.sourceNote)} • Bekam: ${verifiedFisio.bekamTotal} org, Gurah: ${verifiedFisio.gurahTotal} org</div>
        </div>
        ${needsSyncBanner ? `<button class="btn-sm btn-sm-primary no-print" onclick="app.applyVerifiedFisioToCloud()">📌 Terapkan 35 Fisio &amp; 17 Bekam ke Cloud</button>` : ""}
      </div>
      <div class="table-scroll">
        <table class="raker-table" style="min-width:460px;">
          <thead>
            <tr><th>Pasien Fisioterapi</th><th>Jumlah Sesi</th><th>Rincian Tanggal / Keterangan</th></tr>
          </thead>
          <tbody>
            ${verifiedFisio.patients.map(fp => `
              <tr>
                <td><strong>${esc(fp.name)}</strong></td>
                <td class="mono"><strong>${fp.sessions} sesi</strong></td>
                <td>${esc(fp.note)}</td>
              </tr>
            `).join("")}
            <tr style="background:#F0FDFA;font-weight:800;">
              <td>TOTAL TERVERIFIKASI</td>
              <td class="mono">${verifiedFisio.total} sesi</td>
              <td>Nilai layanan @ Rp 200.000 = ${formatRp(verifiedFisio.total * 200000)}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  ` : "";

  const jikaCmpHtml = a.isFullYear ? "" : `
    <div class="compare-3cards" style="margin-top:12px;">
      ${cmp3.snapshots.map((sn, i) => {
        const val = i === 2 ? grandTotalJika : sn.jikaTotal;
        const delta = (i === 2 && mPrev1.jikaTotal != null)
          ? fmtDelta(grandTotalJika, mPrev1.jikaTotal, { unit: "" })
          : "";
        return `
          <div class="cmp-mini-card ${i === 2 ? "is-curr" : ""}">
            <div class="cmp-mini-lbl">${esc(sn.shortLabel)} ${sn.source === "arsip" ? "(Arsip)" : ""}</div>
            <div class="cmp-mini-val mono" style="font-size:14.5px;">${val != null ? formatRp(val) : "—"}</div>
            <div class="cmp-mini-sub">${i === 2 && mPrev1.jikaTotal != null ? `vs ${esc(mPrev1.shortLabel)}: ${delta}` : (val != null ? "Estimasi layanan internal" : "Belum tercatat")}</div>
          </div>
        `;
      }).join("")}
    </div>
  `;

  const jikaChartHtml = buildJikaChartHtml(jikaList, grandTotalJika);

  document.getElementById("rakerJikaContainer").innerHTML = `
    ${jikaChartHtml}
    <div class="jika-grid">${jikaCards}</div>
    <div class="jika-total-bar">
      <div>
        <div style="font-size:11.5px;opacity:0.9;">TOTAL ESTIMASI NILAI LAYANAN INTERNAL GSM (${a.monthLabel.toUpperCase()})</div>
        <div style="font-size:11px;opacity:0.8;">Jika seluruh layanan dilakukan di luar pesantren</div>
      </div>
      <div class="mono" style="font-size:21px;font-weight:800;">${formatRp(grandTotalJika)}</div>
    </div>
    ${jikaCmpHtml}
    ${fisioBreakdownHtml}
  `;
}

function renderRakerKpiSection(rakerDoc, analytics, cmp3) {
  const team = rakerDoc.kpiTeam || [];
  const wrap = document.getElementById("rakerKpiContainer");
  const [mPrev2, mPrev1, mCurr] = cmp3?.snapshots || [{}, {}, {}];

  if (state.kpiView === "checklist") {
    kpiCtrl.renderChecklistPanel(wrap, rakerDoc, state.selectedRakerMonth);
    document.getElementById("rakerStaffActivityStrip").innerHTML = `
      <strong>🩺 Log Kontribusi Cek Data Sakit di GSM Workspace (${analytics.monthLabel}):</strong>
      ${analytics.staffActivity.length
        ? analytics.staffActivity.map(([name, cnt]) => `<span class="pill pill-hari">${esc(name)}: ${cnt}x cek</span>`).join("")
        : "<span>Belum ada log cek bulan ini</span>"}
    `;
    return;
  }

  if (state.kpiView === "zona") {
    wrap.innerHTML = `
      <div class="table-scroll">
        <table class="raker-table">
          <thead>
            <tr>
              <th>Nama Tim GSM</th>
              <th>Nilai KPI %</th>
              <th>Tren 3 Bulan (${esc(mPrev2.shortLabel || "M-2")} → ${esc(mPrev1.shortLabel || "M-1")} → ${esc(mCurr.shortLabel || "M")})</th>
              <th>Denda Habbit</th>
              <th>%</th>
              <th>Mustator</th>
              <th>Hafalan</th>
              <th>Amal Sholeh</th>
            </tr>
          </thead>
          <tbody>
            ${team.map(m => {
              const { totalScore } = calcKpiScore(m);
              const cls = totalScore >= 75 ? "score-hi" : totalScore >= 60 ? "score-mid" : "score-lo";
              const s2 = mPrev2.kpiScores?.[m.id];
              const s1 = mPrev1.kpiScores?.[m.id];
              const fmtS = v => v != null ? `${Number(v).toFixed(1).replace(".", ",")}%` : "—";
              let deltaBadge = "";
              if (s1 != null && totalScore > 0) {
                const d = Math.round((totalScore - s1) * 10) / 10;
                const dc = d > 0 ? "delta-good" : d < 0 ? "delta-bad" : "delta-flat";
                deltaBadge = `<span class="delta-pill ${dc}">${d > 0 ? "▲ +" : d < 0 ? "▼ −" : "= "}${Math.abs(d).toFixed(1).replace(".", ",")}%</span>`;
              }
              return `
                <tr>
                  <td>
                    <strong>${esc(m.name)}</strong>
                    <div class="muted-sm">${esc(m.bidang)}</div>
                  </td>
                  <td><span class="score-pill ${cls}">${totalScore.toFixed(1).replace(".", ",")}%</span></td>
                  <td class="mono" style="white-space:nowrap;font-size:11.5px;">
                    ${fmtS(s2)} → ${fmtS(s1)} → <strong>${totalScore > 0 ? fmtS(totalScore) : "—"}</strong>
                    ${deltaBadge ? `<div style="margin-top:3px;">${deltaBadge}</div>` : ""}
                  </td>
                  <td class="mono">${formatRp(m.dendaHabbit)}</td>
                  <td class="mono">${esc(m.persenHabbit || "-")}</td>
                  <td class="mono">${formatRp(m.mustator)}</td>
                  <td>${esc(m.hafalan || "-")}</td>
                  <td style="white-space:pre-line;font-size:11px;">${esc(m.amalSholeh || "-")}</td>
                </tr>
              `;
            }).join("")}
          </tbody>
        </table>
      </div>
    `;
  } else {
    const member = team.find(m => m.id === state.selectedKpiMemberId) || team[0];
    const { rows, totalScore } = calcKpiScore(member);
    const cls = totalScore >= 75 ? "score-hi" : totalScore >= 60 ? "score-mid" : "score-lo";
    wrap.innerHTML = `
      <div class="kpi-member-tabs no-print">
        ${team.map(m => `<button class="chip ${m.id === member.id ? "active" : ""}" onclick="app.selectKpiMember('${m.id}')">${esc(m.name.split(" ")[0])}</button>`).join("")}
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;flex-wrap:wrap;gap:6px;">
        <div>
          <strong style="font-size:15px;">${esc(member.name)}</strong>
          <div class="muted-sm">${esc(member.bidang)} • ${member.hariKerja || 30} Hari Kerja • ${analytics.monthLabel}</div>
        </div>
        <div>SCORE: <span class="score-pill ${cls}" style="font-size:15px;">${totalScore.toFixed(1).replace(".", ",")}</span></div>
      </div>
      <div class="table-scroll">
        <table class="raker-table">
          <thead>
            <tr>
              <th>No</th>
              <th>Bidang</th>
              <th>Indikator KPI</th>
              <th>Waktu</th>
              <th>Bobot</th>
              <th>Target</th>
              <th>Realisasi</th>
              <th>Pencapaian</th>
              <th>Score</th>
            </tr>
          </thead>
          <tbody>
            ${rows.map(r => `
              <tr>
                <td class="mono">${esc(r.no)}</td>
                <td>${esc(r.bidang)}</td>
                <td>${esc(r.kpi)}</td>
                <td>${esc(r.waktu)}</td>
                <td class="mono">${r.bobot}%</td>
                <td class="mono">${r.target}</td>
                <td class="mono"><strong>${r.realisasi}</strong></td>
                <td class="mono">${r.pctDisplay}%</td>
                <td class="mono"><strong>${r.score.toFixed(1).replace(".", ",")}</strong></td>
              </tr>
            `).join("")}
            <tr style="background:#F0FDFA;font-weight:800;">
              <td colspan="4">TOTAL SCORE KPI</td>
              <td class="mono">100%</td>
              <td colspan="3"></td>
              <td class="mono">${totalScore.toFixed(1).replace(".", ",")}</td>
            </tr>
          </tbody>
        </table>
      </div>
    `;
  }

  // Automatic GSM Workspace Check-in Activity Contribution Strip
  document.getElementById("rakerStaffActivityStrip").innerHTML = `
    <strong>🩺 Log Kontribusi Cek Data Sakit di GSM Workspace (${analytics.monthLabel}):</strong>
    ${analytics.staffActivity.length
      ? analytics.staffActivity.map(([name, cnt]) => `<span class="pill pill-hari">${esc(name)}: ${cnt}x cek</span>`).join("")
      : "<span>Belum ada log cek bulan ini</span>"}
  `;
}

// ==================== ADMIN RAKER EDITORS (KPI & SLIDE "JIKA...") ====================
let _kpiDraftTeam = null;

function renderRakerUnitDetail(analytics) {
  const panel = document.getElementById("rakerUnitDetailPanel");
  if (!panel) return;
  const unitName = state.selectedRakerUnit;
  if (!unitName || !analytics?.unitCounts?.[unitName]) {
    panel.classList.add("hidden");
    panel.innerHTML = "";
    return;
  }

  const u = analytics.unitCounts[unitName];
  const allPts = u.patients || [];
  const flt = state.rakerUnitStatusFilter || "semua";
  const gFlt = state.rakerUnitGenderFilter || "semua";
  const rFlt = state.rakerUnitRoleFilter || "semua";
  const coFlt = state.rakerUnitCarryoverFilter || "semua";
  const list = allPts.filter(p => {
    if (flt !== "semua" && p.status !== flt) return false;
    if (gFlt !== "semua" && p.gender !== gFlt) return false;
    if (rFlt !== "semua" && p.roleType !== rFlt) return false;
    if (!analytics.isFullYear && coFlt === "carryover" && !p.isCarryover) return false;
    if (!analytics.isFullYear && coFlt === "baru" && p.isCarryover) return false;
    return true;
  });

  const triageBadge = (p) => {
    if (p.status === "sembuh") return `<span class="pill pill-sembuh">✅ Sembuh</span>`;
    if (p.triage === "merah") return `<span class="pill pill-merah">🔴 Merah</span>`;
    if (p.triage === "kuning") return `<span class="pill pill-kuning">🟡 Kuning</span>`;
    return `<span class="pill pill-hijau">🟢 Hijau</span>`;
  };

  panel.classList.remove("hidden");
  panel.style.setProperty("--u-color", u.color);
  panel.innerHTML = `
    <div class="unit-detail-head">
      <div>
        <div class="unit-detail-title">
          <span class="unit-color-dot" style="background:${u.color}"></span>
          <span>Data Pasien — ${esc(unitName)}</span>
        </div>
        <div class="muted-sm">${analytics.monthLabel} • ${u.total} pasien (♂️ ${u.laki} Laki-laki, ♀️ ${u.perempuan} Perempuan • 👔 ${u.pengurus} Pengurus, 🎓 ${u.santri} Santri) • Ketuk nama untuk buka CPPT</div>
      </div>
      <button type="button" class="unit-close-btn no-print" onclick="app.selectRakerUnit(null)" title="Tutup panel">✕ Tutup</button>
    </div>

    <div class="unit-detail-filters no-print">
      <button type="button" class="chip ${flt === "semua" ? "active" : ""}" onclick="app.setRakerUnitFilter('semua')">Semua (${u.total})</button>
      <button type="button" class="chip ${flt === "aktif" ? "active" : ""}" onclick="app.setRakerUnitFilter('aktif')">⏳ Aktif (${u.aktif})</button>
      <button type="button" class="chip ${flt === "sembuh" ? "active" : ""}" onclick="app.setRakerUnitFilter('sembuh')">✅ Sembuh (${u.sembuh})</button>
      <span class="filter-divider">|</span>
      <button type="button" class="chip ${gFlt === "semua" ? "active" : ""}" onclick="app.setRakerUnitGenderFilter('semua')">L &amp; P</button>
      <button type="button" class="chip ${gFlt === "L" ? "active" : ""}" onclick="app.setRakerUnitGenderFilter('L')">♂️ Laki-laki (${u.laki})</button>
      <button type="button" class="chip ${gFlt === "P" ? "active" : ""}" onclick="app.setRakerUnitGenderFilter('P')">♀️ Perempuan (${u.perempuan})</button>
      ${!analytics.isFullYear ? `
        <span class="filter-divider">|</span>
        <button type="button" class="chip ${coFlt === "semua" ? "active" : ""}" onclick="app.setRakerUnitCarryoverFilter('semua')">Baru &amp; Lanjutan</button>
        <button type="button" class="chip ${coFlt === "baru" ? "active" : ""}" onclick="app.setRakerUnitCarryoverFilter('baru')">🆕 Baru (${u.newInMonth ?? (u.total - (u.carryover || 0))})</button>
        <button type="button" class="chip ${coFlt === "carryover" ? "active" : ""}" onclick="app.setRakerUnitCarryoverFilter('carryover')">↩️ Lanjutan Bln Lalu (${u.carryover || 0})</button>
      ` : ""}
    </div>

    <div class="unit-patient-list">
      ${list.length
        ? list.map((p, idx) => `
            <div class="unit-p-row" onclick="app.openCppt('${esc(p.id)}')">
              <div class="unit-p-main">
                <div class="unit-p-name">
                  <span class="unit-p-idx">${idx + 1}.</span>
                  <strong>${esc(p.name)}</strong>
                  <span class="muted-sm">(${esc(p.divisi)})</span>
                </div>
                <div class="p-demo-pills" style="margin:3px 0 4px;">
                  <span class="pill ${p.gender === "L" ? "pill-male" : "pill-female"}">${p.gender === "L" ? "♂️ Laki-laki" : "♀️ Perempuan"}</span>
                  <span class="pill ${p.roleType === "pengurus" ? "pill-pengurus" : "pill-santri"}">${p.roleType === "pengurus" ? "👔 Pengurus" : "🎓 Santri"}</span>
                  <span class="pill pill-pondok">🏛️ ${esc(p.pondokRole || p.group)}</span>
                  ${p.isCarryover ? `<span class="pill pill-carryover" title="Sakit berlanjut sejak ${formatDateId(p.carryoverFromDate)}">↩️ ${esc(p.carryoverLabel)}</span>` : ""}
                </div>
                <div class="unit-p-keluhan">${esc(p.keluhan)}</div>
                ${p.penanganan && p.penanganan !== "-" ? `<div class="unit-p-tx">💊 ${esc(p.penanganan).slice(0, 110)}${p.penanganan.length > 110 ? "…" : ""}</div>` : ""}
              </div>
              <div class="unit-p-right">
                <div class="unit-p-badges">
                  ${triageBadge(p)}
                  <span class="pill pill-hari">Hari ke-${p.hariKe}</span>
                  ${p.episodeCount >= 2 ? `<span class="pill pill-repeat">🔁 ${p.episodeCount}x sakit</span>` : ""}
                </div>
                <div class="unit-p-meta">
                  ${p.suhu ? `S ${esc(p.suhu)}°C` : ""}${p.suhu && p.tensi ? " • " : ""}${p.tensi ? `TD ${esc(p.tensi)}` : ""}
                  ${(!p.suhu && !p.tensi && p.lastSeen) ? `Update ${formatDateId(p.lastSeen)}` : ""}
                </div>
                <div class="unit-p-link">Lihat CPPT →</div>
              </div>
            </div>
          `).join("")
        : `<div class="empty-state" style="padding:20px;">Tidak ada pasien sesuai filter pada kategori ${esc(unitName)}.</div>`
      }
    </div>
  `;
}

function selectRakerUnit(unitName) {
  if (!unitName || state.selectedRakerUnit === unitName) {
    state.selectedRakerUnit = null;
  } else {
    state.selectedRakerUnit = unitName;
    state.rakerUnitStatusFilter = "semua";
    state.rakerUnitGenderFilter = "semua";
    state.rakerUnitRoleFilter = "semua";
    state.rakerUnitCarryoverFilter = "semua";
  }
  renderRekap();
  if (state.selectedRakerUnit) {
    setTimeout(() => {
      document.getElementById("rakerUnitDetailPanel")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }, 60);
  }
}

function setRakerUnitFilter(flt) {
  state.rakerUnitStatusFilter = flt;
  renderRekap();
}

function setRakerUnitCarryoverFilter(flt) {
  state.rakerUnitCarryoverFilter = flt;
  renderRekap();
}

function renderRakerFrequencyModule(a) {
  const fs = a.frequencyStats;
  if (!fs) return;
  const badgeEl = document.getElementById("rakerFreqBadge");
  if (badgeEl) badgeEl.textContent = `${fs.totalUniquePatients} pasien • ${fs.totalEpisodes}× sakit`;

  const repeatParts = (fs.buckets || [])
    .filter(b => b.key !== "1x" && b.count > 0)
    .map(b => `${b.count} org (${b.key})`);
  const repeatDetail = repeatParts.length ? repeatParts.join(" + ") : "Belum ada pasien kambuh";

  const kpiEl = document.getElementById("rakerFreqKpiGrid");
  if (kpiEl) {
    kpiEl.innerHTML = `
      <div class="freq-kpi-card">
        <div class="freq-kpi-val" style="color:#059669;">${fs.totalUniquePatients}</div>
        <div class="freq-kpi-lbl">Total Pasien</div>
        <div class="freq-kpi-sub">Jumlah santri &amp; pengurus sakit</div>
      </div>
      <div class="freq-kpi-card">
        <div class="freq-kpi-val" style="color:#0284C7;">${fs.totalEpisodes}</div>
        <div class="freq-kpi-lbl">Total Kali Sakit</div>
        <div class="freq-kpi-sub">Rata-rata ${fs.avgEpisodesPerPatient}× sakit per pasien</div>
      </div>
      <div class="freq-kpi-card">
        <div class="freq-kpi-val" style="color:#D97706;">${fs.repeatCount} <span style="font-size:13px;font-weight:700;">(${fs.repeatPct}%)</span></div>
        <div class="freq-kpi-lbl">Sakit Berulang (≥ 2×)</div>
        <div class="freq-kpi-sub">${esc(repeatDetail)}</div>
      </div>
      <div class="freq-kpi-card">
        <div class="freq-kpi-val" style="color:#047857;">${fs.onceCount}</div>
        <div class="freq-kpi-lbl">Sakit 1× Saja</div>
        <div class="freq-kpi-sub">Tidak berulang pada periode ini</div>
      </div>
    `;
  }

  const svgEl = document.getElementById("rakerFreqSvgChart");
  if (svgEl) svgEl.innerHTML = buildFreqDistSvg(fs);

  const flt = state.rakerFreqFilter || "semua";
  const highThresh = a.isFullYear ? 5 : 3;
  const highCount = fs.ranking.filter(r => r.episodeCount >= highThresh).length;
  const fltWrap = document.getElementById("rakerFreqFilterBar");
  if (fltWrap) {
    fltWrap.innerHTML = `
      <button type="button" class="chip ${flt === "semua" ? "active" : ""}" onclick="app.setRakerFreqFilter('semua')">Semua (${fs.ranking.length})</button>
      <button type="button" class="chip ${flt === "kambuh" ? "active" : ""}" onclick="app.setRakerFreqFilter('kambuh')">🔁 Kambuh ≥ 2x (${fs.repeatCount})</button>
      <button type="button" class="chip ${flt === "sering" ? "active" : ""}" onclick="app.setRakerFreqFilter('sering')">🔥 Sering ≥ ${highThresh}x (${highCount})</button>
      ${!a.isFullYear && a.carryoverCount > 0 ? `<button type="button" class="chip ${flt === "carryover" ? "active" : ""}" onclick="app.setRakerFreqFilter('carryover')">↩️ Lanjutan Bln Lalu (${a.carryoverCount})</button>` : ""}
    `;
  }

  let rows = fs.ranking;
  if (flt === "kambuh") rows = rows.filter(r => r.episodeCount >= 2);
  else if (flt === "sering") rows = rows.filter(r => r.episodeCount >= highThresh);
  else if (flt === "carryover") rows = rows.filter(r => r.isCarryover);

  const limit = flt === "semua" ? 20 : 40;
  const shown = rows.slice(0, limit);
  const shortM = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agt", "Sep", "Okt", "Nov", "Des"];
  const fmtEpDate = (iso) => {
    if (!iso || iso.length < 10) return "-";
    const m = parseInt(iso.slice(5, 7), 10) - 1;
    const d = parseInt(iso.slice(8, 10), 10);
    return `${d} ${shortM[m] || ""}`;
  };

  const listEl = document.getElementById("rakerFreqList");
  if (listEl) {
    listEl.innerHTML = shown.length
      ? shown.map((r, idx) => {
          const epPreview = r.episodes.slice(-5).reverse();
          const moreCnt = Math.max(0, r.episodes.length - epPreview.length);
          const freqPillCls = r.episodeCount >= highThresh
            ? "pill-merah"
            : r.episodeCount >= 2 ? "pill-repeat" : "pill-sembuh";
          return `
            <div class="freq-row" onclick="app.openCppt('${esc(r.id)}')">
              <div class="freq-row-main">
                <div class="freq-row-head">
                  <span class="unit-p-idx">${idx + 1}.</span>
                  <strong>${esc(r.name)}</strong>
                  <span class="pill pill-pondok">🏛️ ${esc(r.pondokRole)}</span>
                  <span class="pill ${r.gender === "L" ? "pill-male" : "pill-female"}">${r.gender === "L" ? "♂️ L" : "♀️ P"}</span>
                  ${r.isCarryover ? `<span class="pill pill-carryover">↩️ ${esc(r.carryoverLabel)}</span>` : ""}
                </div>
                <div class="freq-ep-chips">
                  ${epPreview.map(ep => {
                    const kShort = String(ep.primaryKeluhan || "-").split(/[;,]/)[0].trim().slice(0, 26);
                    return `<span class="freq-ep-chip"><strong>${fmtEpDate(ep.startDate)}</strong>: ${esc(kShort)}</span>`;
                  }).join("")}
                  ${moreCnt > 0 ? `<span class="freq-ep-chip is-more">+${moreCnt} riwayat lainnya</span>` : ""}
                </div>
              </div>
              <div class="freq-row-right">
                <span class="pill ${freqPillCls}">🔁 ${r.episodeCount}x sakit</span>
                <div class="muted-sm mono" style="margin-top:3px;">${r.totalDaysReported} hari lapor</div>
              </div>
            </div>
          `;
        }).join("") + (rows.length > limit ? `<div class="muted-sm" style="text-align:center;padding:8px;">Menampilkan ${limit} teratas dari ${rows.length} pasien. Gunakan filter di atas untuk menyaring.</div>` : "")
      : `<div class="empty-state" style="padding:18px;">Tidak ada pasien yang memenuhi filter frekuensi ini pada ${esc(a.monthLabel)}.</div>`;
  }
}

function setRakerFreqFilter(flt) {
  state.rakerFreqFilter = flt;
  renderRekap();
}

function setRakerUnitGenderFilter(gFlt) {
  state.rakerUnitGenderFilter = gFlt;
  renderRekap();
}

async function updatePatientMeta(patientId, field, value) {
  if (!canWriteClinical()) return;
  if (field !== "gender" && field !== "roleType" && field !== "pondokRole" && field !== "divisi" && field !== "currentHariKe" && field !== "cabangUnit") return;
  try {
    const nowIso = new Date().toISOString();
    const existingLive = state.patients.find(x => x.id === patientId);
    let normalizedVal = value;
    const patch = {
      updatedAt: nowIso,
      updatedBy: state.profile.email
    };
    if (field === "cabangUnit") {
      normalizedVal = String(value || "").trim().slice(0, 60);
      patch.cabangUnit = normalizedVal;
    } else if (field === "currentHariKe") {
      const hNum = Math.max(1, Math.min(3650, parseInt(value, 10) || 1));
      normalizedVal = hNum;
      patch.currentHariKe = hNum;
      const viewIso = state.viewDateIso || state.todayIso;
      if (existingLive?.status === "aktif" && viewIso && viewIso.length === 10) {
        patch.lastSeen = existingLive.lastSeen && existingLive.lastSeen >= viewIso ? existingLive.lastSeen : viewIso;
      }
      if (existingLive?.latestCheckin && typeof existingLive.latestCheckin === "object") {
        patch.latestCheckin = {
          ...existingLive.latestCheckin,
          hariKe: hNum,
          keterangan: `${hNum} hari (manual)`
        };
      }
    } else if (field === "divisi") {
      normalizedVal = String(value || "").trim().slice(0, 80);
      patch.divisi = normalizedVal;
    } else {
      patch[field] = value;
    }
    if (field === "pondokRole") {
      const cleanPr = String(value || "").trim().slice(0, 60);
      normalizedVal = cleanPr;
      patch.pondokRole = cleanPr;
      const isPengurusRole = isPengurusStatusPeran(cleanPr);
      patch.roleType = isPengurusRole ? "pengurus" : "santri";
      // Preserve specific unit group (Maryam College/Ashqaf/Khusnul Khotimah) for general santri statuses,
      // otherwise sync group directly to the chosen Status Peran
      const existingGrp = String(existingLive?.group || "").trim();
      const keepUnitGrp = /^Santri\s+(Belajar|Khidmat|Profesional)$/i.test(cleanPr) &&
        /^(Maryam College|Maryam Kids|Ashqaf|Ashqaf Millenial|Ashqaf Cheng Ho|Ashqaf Junior|Khusnul Khotimah)$/i.test(existingGrp);
      if (!keepUnitGrp) patch.group = cleanPr;
      if (cleanPr === "Maryam College" || cleanPr === "Maryam Kids") patch.gender = "P";
      else if (cleanPr === "Ashqaf" || cleanPr === "Ashqaf Millenial" || cleanPr === "Ashqaf Cheng Ho" || cleanPr === "Ashqaf Junior") patch.gender = "L";
    }
    if (existingLive) {
      await setDoc(doc(db, "patients", patientId), patch, { merge: true });
      // Keep today's dailyReports entry in sync when admin updates currentHariKe or divisi
      if (field === "currentHariKe" || field === "divisi" || field === "pondokRole") {
        const targetIso = state.viewDateIso || state.todayIso;
        const rep = state.dailyReports.find(d => d.date === targetIso);
        if (rep?.entries?.[patientId]) {
          const entryPatch = { ...rep.entries[patientId] };
          if (field === "currentHariKe") entryPatch.hariKe = normalizedVal;
          if (field === "divisi") entryPatch.divisi = normalizedVal || entryPatch.divisi || "";
          if (field === "pondokRole" && patch.group) entryPatch.group = patch.group;
          await setDoc(doc(db, "dailyReports", targetIso), {
            entries: { [patientId]: entryPatch },
            updatedAt: nowIso
          }, { merge: true });
        }
      }
    } else {
      const arch = window.GSM_ARCHIVE_2026?.patients?.find(x => x.id === patientId)
        || window.GSM_MASYARAKAT_RM?.records?.find(x => x.id === patientId);
      if (arch) {
        const isDirOnly = !arch.firstSeen;
        const statusVal = (isDirOnly || arch.status === "sembuh") ? "sembuh" : "aktif";
        const triageVal = statusVal === "sembuh"
          ? "sembuh"
          : (["merah", "kuning", "hijau"].includes(arch.triage) ? arch.triage : "kuning");
        const trendVal = ["membaik", "stabil", "waspada"].includes(arch.trend) ? arch.trend : "stabil";
        const firstSeen = (typeof arch.firstSeen === "string" && arch.firstSeen.length === 10) ? arch.firstSeen : state.todayIso;
        const lastSeen = (typeof arch.lastSeen === "string" && arch.lastSeen.length === 10) ? arch.lastSeen : firstSeen;
        const promotedDoc = {
          id: patientId,
          key: String(arch.key || "").slice(0, 100),
          name: String(arch.name || "Pasien").slice(0, 100),
          group: String(patch.group || arch.group || "Umum").slice(0, 60),
          divisi: String(patch.divisi !== undefined ? patch.divisi : (arch.divisi || "")).slice(0, 80),
          firstSeen,
          lastSeen,
          triage: triageVal,
          status: statusVal,
          trend: trendVal,
          flags: Array.isArray(arch.flags) ? arch.flags.slice(0, 20) : [],
          currentHariKe: Math.max(1, Math.min(3650, parseInt(arch.currentHariKe, 10) || 1)),
          dischargedDate: (typeof arch.dischargedDate === "string" && arch.dischargedDate.length === 10) ? arch.dischargedDate : null,
          isCluster: Boolean(arch.isCluster),
          checkinCount: Math.max(0, Math.min(10000, parseInt(arch.checkinCount, 10) || 0)),
          latestCheckin: arch.latestCheckin && typeof arch.latestCheckin === "object" ? arch.latestCheckin : null,
          ...(arch.gender === "L" || arch.gender === "P" ? { gender: arch.gender } : {}),
          ...(arch.roleType === "pengurus" || arch.roleType === "santri" ? { roleType: arch.roleType } : {}),
          ...(arch.pondokRole ? { pondokRole: String(arch.pondokRole).slice(0, 60) } : {}),
          ...patch
        };
        await setDoc(doc(db, "patients", patientId), promotedDoc);
        Object.assign(arch, patch);
      } else {
        throw new Error("Data pasien tidak ditemukan.");
      }
    }
    const msg = field === "gender"
      ? `✅ Jenis kelamin diperbarui (${normalizedVal === "L" ? "Laki-laki" : "Perempuan"}) — sinkron ke semua tab!`
      : field === "roleType"
        ? `✅ Kategori peran diperbarui (${normalizedVal === "pengurus" ? "Pengurus" : "Santri"}) — sinkron ke semua tab!`
        : field === "currentHariKe"
          ? `✅ Durasi sakit diperbarui ke Hari ke-${normalizedVal} — otomatis sinkron ke Lapor WA & CPPT!`
          : field === "divisi"
            ? `✅ Peran di pondok diperbarui (${normalizedVal || "-"}) — otomatis sinkron ke semua tab!`
            : `✅ Status peran diperbarui (${normalizedVal}) — otomatis sinkron ke semua tab!`;
    showToast(msg);
  } catch (err) {
    console.error(err);
    showToast("❌ Gagal memperbarui data pasien: " + err.message);
  }
}

// ==================== KELOLA PILIHAN STATUS PERAN & PERAN DI PONDOK (ADMIN) ====================
function openManageRmRolesModal() {
  if (!isAdmin()) return;
  state.rmRoleDraftStatus = [...getEffectiveStatusPeranList()];
  state.rmRoleDraftPeran = [...getEffectivePeranPondokList()];
  const inSp = document.getElementById("rmRoleNewStatusInput");
  const inPp = document.getElementById("rmRoleNewPeranInput");
  if (inSp) inSp.value = "";
  if (inPp) inPp.value = "";
  renderManageRmRolesLists();
  document.getElementById("modalManageRmRoles")?.classList.remove("hidden");
}

function renderManageRmRolesLists() {
  const spBox = document.getElementById("rmRoleStatusList");
  const ppBox = document.getElementById("rmRolePeranList");
  const renderList = (arr, kind) => arr.map((val, idx) => `
    <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;padding:6px 9px;background:#F8FAFC;border:1px solid #E2E8F0;border-radius:8px;font-size:12.5px;">
      <span style="font-weight:600;color:#0F172A;">${idx + 1}. ${esc(val)}</span>
      <div style="display:flex;gap:4px;flex-shrink:0;">
        <button type="button" class="btn-sm" style="padding:2px 7px;font-size:11px;" onclick="app.renameRmRoleOption('${kind}',${idx})" title="Ubah nama">✏️</button>
        <button type="button" class="btn-sm btn-sm-danger" style="padding:2px 7px;font-size:11px;" onclick="app.removeRmRoleOption('${kind}',${idx})" title="Hapus">🗑️</button>
      </div>
    </div>
  `).join("");
  if (spBox) spBox.innerHTML = renderList(state.rmRoleDraftStatus, "status") || `<div class="muted-sm">Belum ada pilihan.</div>`;
  if (ppBox) ppBox.innerHTML = renderList(state.rmRoleDraftPeran, "peran") || `<div class="muted-sm">Belum ada pilihan.</div>`;
}

function addRmRoleOption(kind) {
  const inputId = kind === "status" ? "rmRoleNewStatusInput" : "rmRoleNewPeranInput";
  const el = document.getElementById(inputId);
  const val = (el?.value || "").trim().slice(0, kind === "status" ? 60 : 80);
  if (!val) {
    showToast("⚠️ Ketik nama pilihan terlebih dahulu.");
    return;
  }
  const arr = kind === "status" ? state.rmRoleDraftStatus : state.rmRoleDraftPeran;
  const maxLen = kind === "status" ? 60 : 80;
  if (arr.length >= maxLen) {
    showToast(`⚠️ Maksimal ${maxLen} pilihan.`);
    return;
  }
  if (arr.some(x => x.toLowerCase() === val.toLowerCase())) {
    showToast(`⚠️ "${val}" sudah ada dalam daftar.`);
    return;
  }
  arr.push(val);
  if (el) { el.value = ""; el.focus(); }
  renderManageRmRolesLists();
}

function renameRmRoleOption(kind, idx) {
  const arr = kind === "status" ? state.rmRoleDraftStatus : state.rmRoleDraftPeran;
  const oldVal = arr[idx];
  if (!oldVal) return;
  const next = prompt(`Ubah nama ${kind === "status" ? "Status Peran" : "Peran di Pondok"}:`, oldVal);
  if (next === null) return;
  const clean = next.trim().slice(0, kind === "status" ? 60 : 80);
  if (!clean) return;
  if (arr.some((x, i) => i !== idx && x.toLowerCase() === clean.toLowerCase())) {
    showToast(`⚠️ "${clean}" sudah ada dalam daftar.`);
    return;
  }
  arr[idx] = clean;
  renderManageRmRolesLists();
}

function removeRmRoleOption(kind, idx) {
  const arr = kind === "status" ? state.rmRoleDraftStatus : state.rmRoleDraftPeran;
  if (arr.length <= 1) {
    showToast("⚠️ Minimal harus tersisa 1 pilihan.");
    return;
  }
  arr.splice(idx, 1);
  renderManageRmRolesLists();
}

function resetRmRoleOptionsDefault() {
  if (!confirm("Kembalikan daftar Status Peran (10) & Peran di Pondok (15) ke bawaan awal? (Klik Simpan ke Cloud setelahnya untuk menerapkan)")) return;
  state.rmRoleDraftStatus = [...STATUS_PERAN_OPTIONS];
  state.rmRoleDraftPeran = [...PERAN_PONDOK_DIVISI_OPTIONS];
  renderManageRmRolesLists();
}

async function saveRmRoleOptionsToCloud() {
  if (!isAdmin()) return;
  if (!state.rmRoleDraftStatus.length || !state.rmRoleDraftPeran.length) {
    showToast("⚠️ Daftar Status Peran & Peran di Pondok tidak boleh kosong.");
    return;
  }
  const btn = document.getElementById("btnSaveRmRoleOptions");
  if (btn) btn.disabled = true;
  try {
    const email = state.profile?.email || "admin@gsm";
    const nowIso = new Date().toISOString();
    await setDoc(doc(db, "appSettings", "rmRoleOptions"), {
      statusPeranList: state.rmRoleDraftStatus.map(s => String(s).trim().slice(0, 60)).filter(Boolean),
      peranPondokList: state.rmRoleDraftPeran.map(s => String(s).trim().slice(0, 80)).filter(Boolean),
      updatedAt: nowIso,
      updatedBy: email
    });
    if (typeof writeAuditLog === "function") {
      writeAuditLog({
        entity: "appSettings",
        docId: "rmRoleOptions",
        action: "update",
        summary: `Perbarui pilihan RM: ${state.rmRoleDraftStatus.length} Status Peran & ${state.rmRoleDraftPeran.length} Peran di Pondok`,
        before: null,
        after: { statusCount: state.rmRoleDraftStatus.length, peranCount: state.rmRoleDraftPeran.length }
      });
    }
    closeModal("modalManageRmRoles");
    showToast("✅ Daftar Status Peran & Peran di Pondok tersimpan ke Cloud & otomatis aktif di semua form!");
  } catch (err) {
    console.error("Save RM role options error:", err);
    showToast("❌ Gagal menyimpan pilihan: " + err.message);
  } finally {
    if (btn) btn.disabled = false;
  }
}

function selectRakerMonth(ym) {
  state.selectedRakerMonth = ym;
  state.selectedRakerUnit = null;
  renderRekap();
}

function setRakerSubTab(sub) {
  state.rakerSubTab = sub === "divisi" ? "divisi" : "main";
  renderRekap();
}

function openRakerDivisionReport(monthId = "") {
  if (monthId && /^\d{4}-\d{2}$/.test(monthId)) {
    state.selectedRakerMonth = monthId;
  }
  state.rakerSubTab = "divisi";
  switchTab("rekap");
}

function openMyKpiChecklist() {
  state.selectedRakerMonth = state.todayIso.slice(0, 7);
  state.kpiView = "checklist";
  const own = kpiCtrl.getOwnLinkedMemberId();
  if (own) state.selectedKpiMemberId = own;
  switchTab("rekap");
  setTimeout(() => {
    document.getElementById("rakerKpiContainer")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, 120);
}

function setKpiView(view) {
  state.kpiView = view;
  renderRekap();
}

function selectKpiMember(memberId) {
  state.selectedKpiMemberId = memberId;
  renderRekap();
}

function openKpiEditorModal() {
  if (!isAdmin()) return;
  const a = computeMonthlyRakerAnalytics(state.patients, state.dailyReports, state.selectedRakerMonth);
  const rakerDoc = getEffectiveRakerDoc(state.selectedRakerMonth, a);
  _kpiDraftTeam = JSON.parse(JSON.stringify(rakerDoc.kpiTeam));

  document.getElementById("kpiEditorSub").textContent = `Periode ${a.monthLabel} • Otomatis menghitung Pencapaian & Score`;
  const sel = document.getElementById("kpiMemberSelect");
  sel.innerHTML = _kpiDraftTeam.map(m => `<option value="${m.id}" ${m.id === state.selectedKpiMemberId ? "selected" : ""}>${esc(m.name)} — ${esc(m.bidang)}</option>`).join("");
  loadKpiMemberIntoForm(sel.value);
  document.getElementById("modalKpiEditor").classList.remove("hidden");
}

function loadKpiMemberIntoForm(memberId) {
  state.selectedKpiMemberId = memberId;
  const m = _kpiDraftTeam.find(x => x.id === memberId) || _kpiDraftTeam[0];
  if (!m) return;

  const itemsHtml = m.items.map((it, idx) => `
    <div class="kpi-edit-item">
      <div style="font-weight:700;font-size:12.5px;margin-bottom:6px;">${esc(it.no)}. ${esc(it.kpi)} <span class="pill pill-hari">Bobot ${it.bobot}%</span></div>
      <div class="two-col">
        <div class="form-group" style="margin-bottom:0;">
          <label>Target Checklist</label>
          <input type="number" min="1" id="keTgt_${idx}" value="${it.target}" />
        </div>
        <div class="form-group" style="margin-bottom:0;">
          <label>Realisasi Bulan Ini</label>
          <input type="number" min="0" id="keReal_${idx}" value="${it.realisasi}" />
        </div>
      </div>
    </div>
  `).join("");

  document.getElementById("kpiEditorFormBody").innerHTML = `
    <div class="form-section-title" style="margin-top:4px;">🛡️ Data Zona Amal Sholeh &amp; Denda Habbit (Khusus Admin)</div>
    <div class="two-col">
      <div class="form-group"><label>Denda Habbit (Rp) *</label><input type="number" id="keDenda" value="${m.dendaHabbit || 0}" /></div>
      <div class="form-group"><label>Persentase (%)</label><input type="text" id="kePersen" value="${esc(m.persenHabbit || "10%")}" /></div>
      <div class="form-group"><label>Mustator (Rp)</label><input type="number" id="keMustator" value="${m.mustator || 0}" /></div>
      <div class="form-group"><label>Hafalan Bulan Ini</label><input type="text" id="keHafalan" value="${esc(m.hafalan || "")}" /></div>
    </div>
    <div class="form-group">
      <label>Daftar Amal Sholeh</label>
      <textarea id="keAmal" rows="3">${esc(m.amalSholeh || "")}</textarea>
    </div>
    <div class="form-section-title">Indikator &amp; Override Manual KPI (${esc(m.name)})</div>
    ${m.hasChecklistLogs
      ? `<div class="info-strip-soap" style="margin-bottom:8px;">✅ <strong>Otomatis dari Checklist Harian (${m.checklistDaysCount} hari terisi):</strong> Nilai realisasi di bawah sudah terhitung otomatis dari input harian di aplikasi.</div>`
      : `<div class="muted-sm" style="margin-bottom:8px;">Belum ada Checklist Harian di bulan ini — Anda bisa isi manual di sini atau isi lewat tab <strong>✅ Checklist Harian</strong>.</div>`}
    ${itemsHtml}
  `;
}

async function saveKpiMemberToCloud() {
  if (!isAdmin() || !_kpiDraftTeam) return;
  const btn = document.getElementById("btnSaveKpiCloud");
  btn.disabled = true;
  try {
    const memberId = document.getElementById("kpiMemberSelect").value;
    const m = _kpiDraftTeam.find(x => x.id === memberId);
    if (!m) return;

    m.items.forEach((it, idx) => {
      it.target = Math.max(1, parseInt(document.getElementById(`keTgt_${idx}`).value, 10) || it.target);
      it.realisasi = Math.max(0, parseInt(document.getElementById(`keReal_${idx}`).value, 10) || 0);
    });
    m.dendaHabbit = Math.max(0, parseInt(document.getElementById("keDenda").value, 10) || 0);
    m.persenHabbit = (document.getElementById("kePersen").value || "").trim().slice(0, 20);
    m.mustator = Math.max(0, parseInt(document.getElementById("keMustator").value, 10) || 0);
    m.hafalan = (document.getElementById("keHafalan").value || "").trim().slice(0, 120);
    m.amalSholeh = (document.getElementById("keAmal").value || "").trim().slice(0, 500);

    const a = computeMonthlyRakerAnalytics(state.patients, state.dailyReports, state.selectedRakerMonth);
    const existing = getEffectiveRakerDoc(state.selectedRakerMonth, a);

    await setDoc(doc(db, "monthlyRaker", state.selectedRakerMonth), {
      monthId: state.selectedRakerMonth,
      kpiTeam: _kpiDraftTeam,
      jikaMetrics: existing.jikaMetrics,
      notes: existing.notes || "",
      updatedAt: new Date().toISOString(),
      updatedBy: state.profile.email
    });

    const { totalScore } = calcKpiScore(m);
    showToast(`☁️ KPI ${m.name} tersimpan (Score: ${totalScore.toFixed(1)})!`);
  } catch (err) {
    console.error("Save KPI error:", err);
    showToast("❌ Gagal menyimpan KPI: " + err.message);
  } finally {
    btn.disabled = false;
  }
}

let _jikaDraft = null;

function openJikaEditorModal() {
  if (!isAdmin()) return;
  const a = computeMonthlyRakerAnalytics(state.patients, state.dailyReports, state.selectedRakerMonth);
  const rakerDoc = getEffectiveRakerDoc(state.selectedRakerMonth, a);
  _jikaDraft = JSON.parse(JSON.stringify(rakerDoc.jikaMetrics));

  document.getElementById("jikaEditorRows").innerHTML = _jikaDraft.map((it, idx) => `
    <div class="kpi-edit-item">
      <div style="font-weight:700;font-size:12.5px;margin-bottom:6px;">${esc(it.label)}</div>
      <div class="two-col">
        <div class="form-group" style="margin-bottom:0;">
          <label>Jumlah (${esc(it.unit || "sesi")})</label>
          <input type="number" min="0" id="jkCnt_${idx}" value="${it.count}" />
        </div>
        <div class="form-group" style="margin-bottom:0;">
          <label>Tarif Estimasi (Rp)</label>
          <input type="number" min="0" step="1000" id="jkPrc_${idx}" value="${it.unitPrice}" />
        </div>
      </div>
    </div>
  `).join("");
  document.getElementById("modalJikaEditor").classList.remove("hidden");
}

async function saveJikaToCloud() {
  if (!isAdmin() || !_jikaDraft) return;
  const btn = document.getElementById("btnSaveJikaCloud");
  btn.disabled = true;
  try {
    _jikaDraft.forEach((it, idx) => {
      it.count = Math.max(0, parseInt(document.getElementById(`jkCnt_${idx}`).value, 10) || 0);
      it.unitPrice = Math.max(0, parseInt(document.getElementById(`jkPrc_${idx}`).value, 10) || 0);
    });
    const a = computeMonthlyRakerAnalytics(state.patients, state.dailyReports, state.selectedRakerMonth);
    const existing = getEffectiveRakerDoc(state.selectedRakerMonth, a);

    await setDoc(doc(db, "monthlyRaker", state.selectedRakerMonth), {
      monthId: state.selectedRakerMonth,
      kpiTeam: existing.kpiTeam,
      jikaMetrics: _jikaDraft,
      notes: existing.notes || "",
      updatedAt: new Date().toISOString(),
      updatedBy: state.profile.email
    });

    closeModal("modalJikaEditor");
    showToast('☁️ Slide "Jika..." berhasil diperbarui di Cloud!');
  } catch (err) {
    console.error("Save Jika error:", err);
    showToast("❌ Gagal menyimpan: " + err.message);
  } finally {
    btn.disabled = false;
  }
}

async function applyVerifiedFisioToCloud() {
  if (!isAdmin() || _inFlightOps.has("applyFisio")) return;
  const mId = state.selectedRakerMonth;
  const verified = VERIFIED_FISIO_BY_MONTH[mId];
  if (!verified) return;
  _inFlightOps.add("applyFisio");
  try {
    const a = computeMonthlyRakerAnalytics(state.patients, state.dailyReports, mId);
    const existing = getEffectiveRakerDoc(mId, a);
    const updatedJika = existing.jikaMetrics.map(it => {
      if (it.key === "fisioterapi") return { ...it, count: verified.total };
      if (it.key === "bekam") return { ...it, count: verified.bekamTotal };
      return it;
    });
    await setDoc(doc(db, "monthlyRaker", mId), {
      monthId: mId,
      kpiTeam: existing.kpiTeam,
      jikaMetrics: updatedJika,
      notes: existing.notes || "",
      updatedAt: new Date().toISOString(),
      updatedBy: state.profile.email
    });
    showToast(`☁️ Data 35 sesi Fisioterapi & ${verified.bekamTotal} Bekam tersimpan ke Cloud!`);
  } catch (err) {
    showToast("❌ Gagal menyimpan: " + err.message);
  } finally {
    _inFlightOps.delete("applyFisio");
  }
}

function printRakerPdf(scope = "all") {
  const validScopes = ["all", "p1", "p2", "trend", "p3", "p4", "freq", "txref", "p5", "p6"];
  const sc = validScopes.includes(scope) ? scope : "all";
  const monthLabel = formatMonthId(state.selectedRakerMonth).toUpperCase();
  const titles = {
    all: `LAPORAN RAKER BULANAN — ${monthLabel}`,
    p1: `1. KPI TIM GSM & ZONA AMAL SHOLEH — ${monthLabel}`,
    p2: `2. DIAGRAM DATA SAKIT PER UNIT — ${monthLabel}`,
    trend: `TREN PASIEN SAKIT HARIAN — ${monthLabel}`,
    p3: `3. DATA SAKIT TERLAMA — ${monthLabel}`,
    p4: `4. DATA SAKIT TERBANYAK & KLASTER — ${monthLabel}`,
    freq: `DATA FREKUENSI SAKIT & RIWAYAT KAMBUH — ${monthLabel}`,
    txref: `REKAP PENANGANAN & KUNJUNGAN PUSKESMAS / RS — ${monthLabel}`,
    p5: `5. REKAP 4 PILAR PENANGANAN — ${monthLabel}`,
    p6: `6. SLIDE "JIKA..." — ESTIMASI NILAI LAYANAN GSM — ${monthLabel}`
  };

  const titleEl = document.getElementById("printRakerTitle");
  const prevTitle = titleEl ? titleEl.textContent : "";
  if (titleEl) titleEl.textContent = titles[sc];

  const allScopeClasses = validScopes.map(k => `raker-print-${k}`);
  document.body.classList.remove("printing-finance", ...allScopeClasses);
  document.body.classList.add(`raker-print-${sc}`);

  const cleanup = () => {
    document.body.classList.remove(...allScopeClasses);
    if (titleEl && prevTitle) titleEl.textContent = prevTitle;
    window.removeEventListener("afterprint", cleanup);
  };
  window.addEventListener("afterprint", cleanup);
  window.print();
  setTimeout(cleanup, 60000);
}

function exportRakerCsv() {
  const { patients: rakerPatients, dailyReports: rakerDaily } = getRakerMergedDataset();
  const a = computeMonthlyRakerAnalytics(rakerPatients, rakerDaily, state.selectedRakerMonth);
  const csvEsc = safeCsvCell;
  const headers = ["ID Kasus", "Nama", "Asal Kasus", "Jenis Kelamin", "Peran", "Peran di Pondok", "Unit Raker", "Divisi", "Frekuensi Sakit (Kali)", "Tgl Masuk", "Tgl Terakhir", "Lama Hari", "Status", "Triase", "Keluhan Terakhir", "Penanganan Terakhir", "Suhu", "Tensi", "Nadi", "Hasil Dokter/Lab"];
  const freqById = new Map((a.frequencyStats?.ranking || []).map(r => [r.id, r.episodeCount]));
  const rows = a.monthPatients.map(p => {
    const c = p.latestCheckin || {};
    const jk = inferPatientGender(p) === "L" ? "Laki-laki" : "Perempuan";
    const peran = inferPatientRole(p) === "pengurus" ? "Pengurus" : "Santri";
    const co = a.carryoverMap?.[p.id];
    const asalKasus = a.isFullYear ? (a.yearStr || "2026") : (co ? co.originLabel : `Baru ${formatShortMonth(a.monthId)}`);
    return [
      p.id, p.name, asalKasus, jk, peran, inferPondokRole(p), classifyRakerUnit(p), p.divisi, freqById.get(p.id) || 1, p.firstSeen, p.lastSeen,
      p.currentHariKe, p.status, p.triage, c.keluhan || "", c.penanganan || "",
      c.suhu ?? "", c.sistolik ? `${c.sistolik}/${c.diastolik}` : "", c.nadi ?? "", c.hasilBerobat || ""
    ].map(csvEsc).join(",");
  });
  const csv = "\uFEFF" + [headers.map(csvEsc).join(","), ...rows].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `Laporan-Raker-GSM-${state.selectedRakerMonth}.csv`;
  link.click();
  showToast(`📊 Excel CSV Raker ${a.monthLabel} diunduh!`);
}

// ==================== IMPOR CHAT WHATSAPP (.TXT / PASTE) ====================
let _waFileRawText = "";
let _waMergePlan = null;

function openWaImportModal() {
  if (!canWriteClinical()) return;
  closeModal("modalStaff");
  _waFileRawText = "";
  _waMergePlan = null;

  // Smart default date range: from latest date in Cloud (e.g. 2026-11-28) to today
  const latestCloudDate = state.dailyReports.length
    ? state.dailyReports[state.dailyReports.length - 1].date
    : "2026-11-28";
  document.getElementById("wiFromDate").value = latestCloudDate;
  document.getElementById("wiToDate").value = state.todayIso;
  document.getElementById("wiFileInput").value = "";
  document.getElementById("wiRawText").value = "";
  document.getElementById("wiAutoDischarge").checked = false;
  document.getElementById("wiFileMeta").textContent = "Tips: Bisa upload Export Chat WA (.txt) atau paste langsung *UPDATE DATA SAKIT* / Data Pengecekan Pasien — otomatis sinkron ke Tab Hari Ini & Rekam Medis.";
  document.getElementById("wiPreviewBox").classList.add("hidden");
  document.getElementById("wiProgressWrap").classList.add("hidden");
  document.getElementById("btnCommitWaImport").disabled = true;

  document.getElementById("modalWaImport").classList.remove("hidden");
}

function handleWaFileSelect(e) {
  const file = e.target.files?.[0];
  if (!file) {
    _waFileRawText = "";
    previewWaImport();
    return;
  }
  const reader = new FileReader();
  reader.onload = (ev) => {
    _waFileRawText = String(ev.target?.result || "");
    const kb = Math.round(file.size / 1024);
    document.getElementById("wiFileMeta").textContent = `✅ File "${file.name}" terbaca (${kb} KB). Menyaring laporan sesuai rentang tanggal...`;
    previewWaImport();
  };
  reader.onerror = () => {
    showToast("❌ Gagal membaca file .txt");
  };
  reader.readAsText(file, "UTF-8");
}

/**
 * Smart RM & Cloud Patient Resolver for WhatsApp Paste / Import!
 * Automatically recognizes nicknames/variants (e.g. "Nasrel" -> "Nasrel Ar-Rijal Sa'ad" [GSM-RM-051],
 * "Kak Ajeng" -> "Ajeng Salsabila", "Asep" -> "Asep Akmal Rizq Ramadhan", or unique active Cloud patient)
 * so pasted WA check-ins NEVER create duplicate new patients!
 */
function resolveWaEntryToPatient(entry, mergedPts = null) {
  const cloudPts = state.patients || [];
  const allMerged = Array.isArray(mergedPts) ? mergedPts : getRakerMergedDataset().patients;
  const rawName = normalizeLiveDisplayName(entry?.rawName || entry?.name || "");
  const entryKey = entry?.key || canonicalKey(rawName, entry?.group || "", entry?.divisi || "");

  // 1. Check Master Excel Rekam Medis (172 people)
  const mRec = findMasyarakatRecord({
    id: entry?.resolvedPatientId || "",
    name: rawName,
    key: entryKey,
    group: entry?.group || "",
    divisi: entry?.divisi || ""
  });

  // Helper to rank candidate Cloud patients (prefer active, then RM ID, then newest lastSeen)
  const pickBestCloud = (list) => {
    if (!list.length) return null;
    return [...list].sort((a, b) => {
      const sa = (a.status === "aktif" ? 1000 : 0) + (/^GSM-RM-/.test(a.id || "") ? 50 : 0) + ((a.name || "").split(/\s+/).length >= 2 ? 20 : 0);
      const sb = (b.status === "aktif" ? 1000 : 0) + (/^GSM-RM-/.test(b.id || "") ? 50 : 0) + ((b.name || "").split(/\s+/).length >= 2 ? 20 : 0);
      if (sb !== sa) return sb - sa;
      return (b.lastSeen || "").localeCompare(a.lastSeen || "");
    })[0];
  };

  let cloudHit = null;
  // 2A. If Master RM matched, find ANY Cloud patient pointing to that same Master RM (e.g. "Nasrel Ar-Rijal Sa'ad" already active in Cloud!)
  if (mRec) {
    const mIds = new Set([mRec.id, mRec.matchedArchiveId, ...(mRec.extraArchiveIds || [])].filter(Boolean));
    const matchesByMaster = cloudPts.filter(p => {
      if (mIds.has(p.id)) return true;
      const pm = findMasyarakatRecord(p);
      return Boolean(pm && pm.id === mRec.id);
    });
    cloudHit = pickBestCloud(matchesByMaster);
  }

  // 2B. Exact canonicalKey match against Cloud patients
  if (!cloudHit && entryKey) {
    const matchesByKey = cloudPts.filter(p => {
      const pk = canonicalKey(p.name, p.group, p.divisi) || p.key;
      return pk === entryKey || p.key === entryKey;
    });
    cloudHit = pickBestCloud(matchesByKey);
  }

  // 2C. Unique token match against existing Cloud patients (handles patients not in Excel, e.g. shift 1 "Muhammad Fauzan" vs shift 2 "Fauzan")
  if (!cloudHit && rawName && !isFamilyRelationName(rawName)) {
    const toks = normRmSearchStr(rawName).split(/\s+/).filter(w => w.length >= 4).map(foldDoubleLetters);
    if (toks.length > 0) {
      const activePool = cloudPts.filter(p => p.status === "aktif");
      const matchToks = (pool) => pool.filter(p => {
        if (isFamilyRelationName(p.name)) return false;
        const pToks = normRmSearchStr(p.name).split(/\s+/).filter(Boolean).map(foldDoubleLetters);
        return toks.every(t => pToks.includes(t));
      });
      const actCands = matchToks(activePool);
      if (actCands.length === 1) cloudHit = actCands[0];
      else if (actCands.length === 0) {
        const allCands = matchToks(cloudPts);
        if (allCands.length === 1) cloudHit = allCands[0];
      }
    }
  }

  // 3. Fallback to 2026 Archive patient if not yet in Cloud
  let archHit = null;
  if (!cloudHit) {
    const archPool = allMerged.filter(p => p._fromArchive2026);
    if (mRec?.matchedArchiveId) {
      archHit = archPool.find(p => p.id === mRec.matchedArchiveId) || null;
    }
    if (!archHit && entryKey) {
      archHit = archPool.find(p => (canonicalKey(p.name, p.group, p.divisi) || p.key) === entryKey) || null;
    }
  }

  const dbHit = cloudHit || archHit || null;
  const resolvedPatientId = cloudHit?.id || mRec?.id || archHit?.id || null;
  const resolvedName = cloudHit?.name || mRec?.name || archHit?.name || rawName || entry?.name || "";
  const resolvedKey = mRec ? `rm_${mRec.id.toLowerCase()}` : (cloudHit ? (canonicalKey(cloudHit.name, cloudHit.group, cloudHit.divisi) || cloudHit.key || entryKey) : entryKey);
  const resolvedPondokRole = (!isGenericUnit(cloudHit?.pondokRole || cloudHit?.group) ? (cloudHit?.pondokRole || cloudHit?.group) : "") || mRec?.pondokRole || archHit?.pondokRole || archHit?.group || entry?.group || "Umum";
  const resolvedDivisi = (!isGenericUnit(cloudHit?.divisi) ? cloudHit?.divisi : "") || mRec?.divisi || archHit?.divisi || entry?.divisi || "Umum";
  const autoMappedLabel = (rawName && resolvedName && rawName.toLowerCase() !== resolvedName.toLowerCase())
    ? `${rawName} → ${resolvedName}${resolvedPatientId ? ` [${resolvedPatientId}]` : ""}`
    : "";

  return {
    ...entry,
    group: resolvedPondokRole,
    divisi: resolvedDivisi,
    resolvedPatientId,
    resolvedName,
    resolvedKey,
    resolvedDivisi,
    resolvedPondokRole,
    resolvedGender: cloudHit?.gender || mRec?.gender || null,
    resolvedRoleType: cloudHit?.roleType || mRec?.roleType || null,
    resolvedBiodata: cloudHit?.biodata || mRec?.biodata || null,
    resolvedGolDarah: cloudHit?.golDarah || mRec?.golDarah || null,
    resolvedRiwayatKronis: cloudHit?.riwayatKronis || mRec?.riwayatKronis || null,
    resolvedFromRm: Boolean(mRec || dbHit),
    _resolvedDbHit: dbHit,
    _autoMappedLabel: autoMappedLabel
  };
}

function enrichWaReportsWithRm(reports, mergedPts = null) {
  const allMerged = Array.isArray(mergedPts) ? mergedPts : getRakerMergedDataset().patients;
  return (reports || []).map(rep => ({
    ...rep,
    entries: (rep.entries || []).map(e => {
      const res = resolveWaEntryToPatient(e, allMerged);
      const hit = res._resolvedDbHit;
      const daysSince = (hit?.lastSeen && hit.lastSeen.length === 10) ? daysBetween(hit.lastSeen, rep.isoDate) : 999;
      const isOngoing = Boolean(hit && !e.isNewOnset && hit.status === "aktif" && daysSince >= 0 && daysSince < 3);
      const baseHari = isOngoing ? getEffectiveHariKeForDate(hit, hit.lastSeen) : 1;
      const nextHari = isOngoing ? Math.max(1, baseHari + Math.max(0, daysSince)) : 1;
      return {
        ...res,
        keluhan: e.keluhan || hit?.latestCheckin?.keluhan || "-",
        penanganan: e.penanganan || hit?.latestCheckin?.penanganan || "",
        keterangan: e.keterangan || (isOngoing ? `${nextHari} hari` : "1 hari")
      };
    })
  }));
}

function previewWaImport() {
  const pasted = (document.getElementById("wiRawText").value || "").trim();
  const sourceText = pasted.length > 50 ? pasted : _waFileRawText;
  const box = document.getElementById("wiPreviewBox");
  const btn = document.getElementById("btnCommitWaImport");

  if (!sourceText || sourceText.trim().length < 50) {
    _waMergePlan = null;
    box.classList.add("hidden");
    btn.disabled = true;
    return;
  }

  const fromDate = document.getElementById("wiFromDate").value || "";
  const toDate = document.getElementById("wiToDate").value || "";
  const autoDischargeMissing = document.getElementById("wiAutoDischarge").checked;

  let reports = parseWhatsAppText(sourceText, fromDate, toDate, state.profile?.name || "Tim GSM");
  let detectedMode = "Laporan Resmi WA";

  // Smart fallback: also accept "Data Pengecekan Pasien" quick-check text directly!
  if (!reports.length) {
    const q = parseQuickCheckText(sourceText, state.todayIso, state.currentShift);
    if (q && q.entries && q.entries.length > 0) {
      reports = [{
        isoDate: q.isoDate,
        shift: q.shift,
        time24: q.time24,
        sender: state.profile?.name || "Tim GSM",
        entries: q.entries
      }];
      detectedMode = "Data Pengecekan Pasien";
    }
  }

  // Always run Smart RM & Cloud Patient Resolver on ALL imported reports so nicknames ("Nasrel") auto-match RM ("Nasrel Ar-Rijal Sa'ad")!
  if (reports.length) {
    reports = enrichWaReportsWithRm(reports);
  }

  if (!reports.length) {
    _waMergePlan = null;
    box.classList.remove("hidden");
    box.classList.add("empty");
    box.innerHTML = `⚠️ Tidak ditemukan pesan laporan <strong>UPDATE DATA SAKIT</strong> maupun format <strong>Data Pengecekan Pasien</strong> pada rentang <strong>${formatDateId(fromDate)} – ${formatDateId(toDate)}</strong>. Coba perlebar rentang tanggal atau periksa format teks.`;
    btn.disabled = true;
    return;
  }

  _waMergePlan = buildMergePlan(reports, state.patients, state.dailyReports, {
    adminEmail: state.profile.email,
    autoDischargeMissing,
    archivePatients: window.GSM_ARCHIVE_2026?.patients || []
  });

  box.classList.remove("hidden", "empty");
  const shiftPills = _waMergePlan.reports
    .map(r => `<span class="pill pill-verified">✅ ${formatDateId(r.isoDate)} ${r.shift} (${r.entries.length} org)</span>`)
    .join("");

  const newNames = _waMergePlan.patientWrites.filter(w => w.isNew).map(w => esc(w.name));
  const dcNames = _waMergePlan.autoDischargedNames.map(esc);

  box.innerHTML = `
    <div style="font-weight:800;color:var(--primary-dark);">📋 Pratinjau Siap Impor — ${detectedMode} (${_waMergePlan.reports.length} Laporan Shift)</div>
    <div class="wi-shift-list">${shiftPills}</div>
    <div>• <strong>${_waMergePlan.matchedPatients}</strong> pasien lama cocok ke No. RM &amp; <strong>${_waMergePlan.newPatients}</strong> pasien baru${newNames.length ? ` (${newNames.join(", ")})` : ""}</div>
    <div>• Total <strong>${_waMergePlan.totalCheckins}</strong> catatan visit langsung sinkron ke <strong>Tab Hari Ini</strong> (slot Pagi/Malam), <strong>Tab Rekam Medis</strong>, &amp; <strong>Tab Raker</strong> (${_waMergePlan.dailyWrites.length} hari).</div>
    ${dcNames.length ? `<div style="margin-top:4px;color:#0369A1;">• Otomatis ditandai <strong>✅ SEMBUH (${dcNames.length})</strong>: ${dcNames.join(", ")}</div>` : ""}
  `;
  btn.disabled = false;
}

async function commitWaImportToCloud() {
  if (!canWriteClinical() || !_waMergePlan || !_waMergePlan.reports.length) return;
  const btn = document.getElementById("btnCommitWaImport");
  const progWrap = document.getElementById("wiProgressWrap");
  const progFill = document.getElementById("wiProgressFill");
  const progText = document.getElementById("wiProgressText");

  btn.disabled = true;
  progWrap.classList.remove("hidden");
  progText.style.color = "";
  progText.textContent = "Menyiapkan batch unggahan ke Cloud Firestore...";

  try {
    const batches = [];
    // 1. Patients first (chunks of 100)
    for (let i = 0; i < _waMergePlan.patientWrites.length; i += 100) {
      batches.push({
        label: `Update Pasien (${Math.min(i + 100, _waMergePlan.patientWrites.length)}/${_waMergePlan.patientWrites.length})`,
        ops: _waMergePlan.patientWrites.slice(i, i + 100).map(w => ({ ref: doc(db, "patients", w.patientId), data: w.data }))
      });
    }
    // 2. Checkins subcollection (chunks of 50)
    for (let i = 0; i < _waMergePlan.checkinWrites.length; i += 50) {
      batches.push({
        label: `Riwayat CPPT (${Math.min(i + 50, _waMergePlan.checkinWrites.length)}/${_waMergePlan.checkinWrites.length})`,
        ops: _waMergePlan.checkinWrites.slice(i, i + 50).map(w => ({ ref: doc(db, "patients", w.patientId, "checkins", w.checkinId), data: w.data }))
      });
    }
    // 3. Daily reports
    if (_waMergePlan.dailyWrites.length) {
      batches.push({
        label: `Rekap Harian (${_waMergePlan.dailyWrites.length} hari)`,
        ops: _waMergePlan.dailyWrites.map(w => ({ ref: doc(db, "dailyReports", w.isoDate), data: w.data, merge: true }))
      });
    }

    for (let b = 0; b < batches.length; b++) {
      const cur = batches[b];
      progText.textContent = `Mengunggah [${b + 1}/${batches.length}] ${cur.label}...`;
      const batch = writeBatch(db);
      cur.ops.forEach(item => item.merge ? batch.set(item.ref, item.data, { merge: true }) : batch.set(item.ref, item.data));
      await batch.commit();
      const pct = Math.round(((b + 1) / batches.length) * 100);
      progFill.style.width = `${pct}%`;
    }

    const totalShifts = _waMergePlan.reports.length;
    const totalChecks = _waMergePlan.totalCheckins;
    const latestImportedIso = _waMergePlan.reports[_waMergePlan.reports.length - 1]?.isoDate || state.todayIso;
    state.viewDateIso = latestImportedIso;
    closeModal("modalWaImport");
    refreshAll();
    showToast(`🎉 Berhasil impor ${totalShifts} shift (${totalChecks} cek, terakhir ${formatDateId(latestImportedIso)}) — langsung tampil di Hari Ini & RM!`);
  } catch (err) {
    console.error("WA import commit error:", err);
    progText.style.color = "#DC2626";
    progText.textContent = "❌ Gagal menyimpan: " + (err.message || err.code);
    showToast("❌ Gagal impor WA: " + (err.code || err.message));
    btn.disabled = false;
  }
}

// ==================== GENERATOR LAPORAN WA ====================
function buildWaText() {
  const onlyChecked = document.getElementById("optOnlyChecked")?.checked ?? true;
  const includeCluster = document.getElementById("optIncludeCluster")?.checked ?? true;

  const active = state.patients.filter(p => p.status === "aktif");
  const dischargedToday = state.patients.filter(p => p.status === "sembuh" && p.dischargedDate === state.todayIso);

  const verifiedActive = active.filter(isCheckedThisShift);
  const pendingActive = active.filter(p => !isCheckedThisShift(p));

  const sourceList = onlyChecked ? verifiedActive : active;
  const merah = sourceList.filter(p => p.triage === "merah");
  const kuning = sourceList.filter(p => p.triage === "kuning");
  const hijau = sourceList.filter(p => p.triage === "hijau");

  const lines = [];
  lines.push(`🏥 *LAPORAN HARIAN KESEHATAN (SHIFT ${state.currentShift.toUpperCase()})*`);
  lines.push(`*Ashqaf & Maryam College — Tim GSM*`);
  lines.push(`📅 ${formatFullDayDateId(state.todayIso)} | ⏰ Sesi: ${state.currentShift === "Pagi" ? "06.00–09.00" : "18.00–21.00"} WIB`);
  lines.push("");
  lines.push(`📊 *RINGKASAN EKSEKUTIF*`);
  lines.push(`• Total Pasien Aktif : *${active.length} orang* (🔴 ${active.filter(p => p.triage === "merah").length} Merah | 🟡 ${active.filter(p => p.triage === "kuning").length} Kuning | 🟢 ${active.filter(p => p.triage === "hijau").length} Hijau)`);
  lines.push(`• Sudah Dicek Shift ${state.currentShift} : *${verifiedActive.length}/${active.length} orang*`);
  lines.push(`• Sembuh / Keluar Hari Ini : *${dischargedToday.length} orang*`);

  if (includeCluster) {
    const cl = active.filter(p => p.isCluster);
    if (cl.length) {
      lines.push(`⚠️ *ALERT KLASTER:* ${cl.map(p => p.name).join(", ")} (Waspada Chikungunya/DBD — rekomendasi proteksi nyamuk & PSN 3M).`);
    }
  }

  let num = 1;
  function formatGroup(title, arr) {
    if (!arr.length) return;
    lines.push("");
    lines.push("━━━━━━━━━━━━━━━━━━━━");
    lines.push(title);
    lines.push("━━━━━━━━━━━━━━━━━━━━");
    arr.forEach(p => {
      const c = p.latestCheckin || {};
      const checkedNow = isCheckedThisShift(p);
      const vParts = [];
      if (c.suhu != null) vParts.push(`S ${c.suhu}°C`);
      if (c.sistolik != null) vParts.push(`TD ${c.sistolik}/${c.diastolik}`);
      if (c.nadi != null) vParts.push(`N ${c.nadi}/m`);
      if (c.rr != null) vParts.push(`RR ${c.rr}/m`);
      if (c.spo2 != null) vParts.push(`SpO2 ${c.spo2}%`);
      const ttvText = vParts.length ? vParts.join(" | ") : "_[TTV belum diukur]_";
      const statusTag = checkedNow ? `✅ ${p.lastShiftChecked.time} (${p.lastShiftChecked.petugas})` : `⏳ Belum cek ${state.currentShift}`;

      const pRoleLbl = inferPondokRole(p);
      lines.push(`\n*${num++}. ${p.name}* [${pRoleLbl} • ${p.divisi}] — *Hari ke-${getEffectiveHariKe(p)}*`);
      lines.push(`• *S:* ${c.keluhan || "-"}`);
      lines.push(`• *O:* ${ttvText}${c.hasilBerobat ? ` | ${c.hasilBerobat}` : ""}`);
      if (c.perkembangan || (p.flags || []).length) {
        lines.push(`• *A:* ${(p.flags || []).length ? `⚠️ ${p.flags.join(", ")}. ` : ""}${c.perkembangan || ""}`);
      }
      lines.push(`• *P:* ${c.penanganan || "-"}${c.catatan ? ` (${c.catatan})` : ""}`);
      lines.push(`• _Verifikasi:_ ${statusTag}`);
    });
  }

  formatGroup(`🔴 *PRIORITAS MERAH — PANTAU KETAT (${merah.length})*`, merah);
  formatGroup(`🟡 *PRIORITAS KUNING — OBSERVASI AKTIF (${kuning.length})*`, kuning);
  formatGroup(`🟢 *PRIORITAS HIJAU — PEMULIHAN (${hijau.length})*`, hijau);

  if (onlyChecked && pendingActive.length > 0) {
    lines.push("");
    lines.push(`⏳ *BELUM DICEK SHIFT ${state.currentShift.toUpperCase()} (${pendingActive.length} orang — belum dimasukkan data terverifikasi):*`);
    lines.push(pendingActive.map((p, i) => `${i + 1}. ${p.name} (${p.divisi})`).join("\n"));
  }

  if (dischargedToday.length > 0) {
    lines.push("");
    lines.push(`✅ *PASIEN SEMBUH / KELUAR HARI INI (${dischargedToday.length})*`);
    dischargedToday.forEach((p, idx) => {
      lines.push(`${idx + 1}. *${p.name}* [${p.divisi}] — Status: *SEMBUH*`);
    });
  }

  lines.push("");
  lines.push(`📌 *SOP TIM GSM:* Jadwal cek Pagi 06.00–09.00 & Malam 18.00–21.00. Boleh beraktivitas kembali setelah cek ulang & dinyatakan SEMBUH.`);
  return lines.join("\n");
}

function setWaMode(mode) {
  state.waMode = ["app", "pengasuh", "rs"].includes(mode) ? mode : "app";
  document.querySelectorAll(".wa-mode-btn").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.wamode === state.waMode);
  });
  document.getElementById("waModeApp")?.classList.toggle("hidden", state.waMode !== "app");
  document.getElementById("waModePengasuh")?.classList.toggle("hidden", state.waMode !== "pengasuh");
  document.getElementById("waModeRs")?.classList.toggle("hidden", state.waMode !== "rs");
  renderWaReport();
}

function setWaAppVersion(ver) {
  state.waAppVersion = ver === "dokter" ? "dokter" : "pengasuh";
  renderWaAppReport(true);
  showToast(state.waAppVersion === "dokter"
    ? "🩺 Versi 1: Format Crosscheck Dokter (SBAR + EWS) siap!"
    : "📋 Versi 2: Format Grup WA (Pagi + Malam, bebas typo) siap!");
}

function getDischargedStrictlyOnDate(viewIso, unifiedList = null) {
  const src = Array.isArray(unifiedList) ? unifiedList : getUnifiedLivePatients().patients;
  const activeKeys = new Set(
    src.filter(p => p.status === "aktif").map(p => canonicalKey(p.name, p.group, p.divisi) || p.key || p.id)
  );
  return src.filter(p => {
    if (p.status !== "sembuh" || !(p.checkinCount > 0)) return false;
    const pk = canonicalKey(p.name, p.group, p.divisi) || p.key || p.id;
    if (activeKeys.has(pk)) return false; // Never duplicate a patient who is already in active list
    // STRICT: gunakan tanggal sembuh resmi (dischargedDate) agar hanya muncul di tanggal pengecekan tersebut!
    const dcIso = (typeof p.dischargedDate === "string" && p.dischargedDate.length === 10)
      ? p.dischargedDate
      : p.lastSeen;
    return dcIso === viewIso;
  });
}

function composeAppDualWa(version, { includeTtv = false, onlyCheckedToday = false, includeDischargedToday = true } = {}) {
  const viewIso = state.viewDateIso || state.todayIso;
  const rawTodayRep = state.dailyReports.find(d => d.date === viewIso) || null;
  const { patients: unifiedLive, mergedTodayRep: todayRep } = getUnifiedLivePatients(rawTodayRep);
  const active = unifiedLive.filter(p => p.status === "aktif");
  const dischargedOnDate = getDischargedStrictlyOnDate(viewIso, unifiedLive);
  const { dailyReports: allDaily } = getRakerMergedDataset();
  if (version === "dokter") {
    const out = buildDailyAppDoctorSbar({
      dateIso: viewIso,
      activePatients: active,
      todayReport: todayRep,
      allDailyReports: allDaily,
      inferPondokRoleFn: inferPondokRole,
      getEffectiveHariKeFn: getEffectiveHariKeForDate
    });
    return { ...out, viewIso, dischargedCount: dischargedOnDate.length };
  }
  const out = buildDailyAppWaPengasuh({
    dateIso: viewIso,
    activePatients: active,
    dischargedPatients: dischargedOnDate,
    todayReport: todayRep,
    inferPondokRoleFn: inferPondokRole,
    getEffectiveHariKeFn: getEffectiveHariKeForDate,
    includeTtv,
    onlyCheckedToday,
    includeDischargedToday
  });
  return { ...out, viewIso, dischargedCount: dischargedOnDate.length };
}

function renderWaAppReport(forceOverwrite = false) {
  const isDoc = state.waAppVersion === "dokter";
  const includeTtv = document.getElementById("optWaAppIncludeTtv")?.checked || false;
  const onlyToday = document.getElementById("optWaAppOnlyToday")?.checked || false;
  const includeDischarged = document.getElementById("optWaAppIncludeDischarged")?.checked ?? true;
  const res = composeAppDualWa(state.waAppVersion, { includeTtv, onlyCheckedToday: onlyToday, includeDischargedToday: includeDischarged });

  const bDoc = document.getElementById("btnWaAppDoc");
  const bPng = document.getElementById("btnWaAppPengasuh");
  if (bDoc) { bDoc.classList.toggle("btn-primary", isDoc); bDoc.classList.toggle("btn-secondary", !isDoc); }
  if (bPng) { bPng.classList.toggle("btn-primary", !isDoc); bPng.classList.toggle("btn-secondary", isDoc); }
  document.getElementById("waAppOptsWrap")?.classList.toggle("hidden", isDoc);

  const lblAppDc = document.getElementById("lblWaAppDischarged");
  if (lblAppDc) {
    lblAppDc.textContent = `Sertakan yang sembuh tgl ${formatDateId(res.viewIso).replace(/\s+\d{4}$/, "")} (${res.dischargedCount} org)`;
  }
  const badge = document.getElementById("waAppCountBadge");
  if (badge) badge.textContent = `${res.count} pasien aktif`;
  const hdr = document.getElementById("waAppDraftHeader");
  if (hdr) {
    hdr.textContent = isDoc
      ? "🩺 Versi 1: Crosscheck Dokter (SBAR + EWS + Riwayat RM)"
      : "📋 Versi 2: Laporan Grup WA (Pagi + Malam — Auto Bebas Typo)";
  }
  const ta = document.getElementById("waAppEditableReport");
  if (ta && (forceOverwrite || !ta.value.trim())) {
    ta.value = res.text;
  }
}

// 1-Click Daily WA Send Modal directly from Tab Hari Ini
function openDailyWaModal(version = "pengasuh") {
  state.dailyWaModalVersion = ["dokter", "tim", "pengasuh"].includes(version) ? version : "pengasuh";
  refreshDailyWaModalText();
  document.getElementById("modalDailyWaSend").classList.remove("hidden");
}

function switchDailyWaModalVersion(version) {
  state.dailyWaModalVersion = ["dokter", "tim", "pengasuh"].includes(version) ? version : "pengasuh";
  refreshDailyWaModalText();
}

function refreshDailyWaModalText() {
  const mode = state.dailyWaModalVersion;
  const isDoc = mode === "dokter";
  const isTim = mode === "tim";
  const isPng = mode === "pengasuh";

  const bTim = document.getElementById("btnModalWaTim");
  const bDoc = document.getElementById("btnModalWaDoc");
  const bPng = document.getElementById("btnModalWaPengasuh");
  if (bTim) { bTim.classList.toggle("btn-primary", isTim); bTim.classList.toggle("btn-secondary", !isTim); }
  if (bDoc) { bDoc.classList.toggle("btn-primary", isDoc); bDoc.classList.toggle("btn-secondary", !isDoc); }
  if (bPng) { bPng.classList.toggle("btn-primary", isPng); bPng.classList.toggle("btn-secondary", !isPng); }

  document.getElementById("dailyWaModalOpts")?.classList.toggle("hidden", !isPng);
  document.getElementById("dailyWaTimOpts")?.classList.toggle("hidden", !isTim);

  if (isTim) {
    const viewIso = state.viewDateIso || state.todayIso;
    const shift = state.currentShift || "Pagi";
    const rawTodayRep = state.dailyReports.find(d => d.date === viewIso) || null;
    const { patients: unifiedLive, mergedTodayRep: todayRep } = getUnifiedLivePatients(rawTodayRep);
    const style = document.getElementById("optModalTimStyle")?.value || "lengkap";
    const onlyUnchecked = document.getElementById("optModalTimUnchecked")?.checked ?? true;
    const includeRawatJalan = document.getElementById("optModalTimRawatJalan")?.checked ?? true;
    const res = buildTeamCheckSheetWa({
      dateIso: viewIso,
      shift,
      activePatients: unifiedLive.filter(p => p.status === "aktif"),
      todayReport: todayRep,
      getPrevSnapFn: (p, dIso, sh) => {
        const hist = getRecentShiftHistoryForCheckin(p, dIso, sh);
        return hist.length ? hist[hist.length - 1] : (p.latestCheckin || null);
      },
      getEffectiveHariKeFn: getEffectiveHariKeForDate,
      onlyUnchecked,
      includeRawatJalan,
      style
    });
    document.getElementById("dailyWaModalTitle").textContent = `📝 Lembar Cek Tim — Shift ${shift} (${res.count} pasien)`;
    document.getElementById("dailyWaModalSub").textContent = `Siap paste ke Grup Koordinasi Tim GSM (${formatDateId(viewIso)}) — lengkap riwayat shift sebelumnya agar tidak ada yang terlewat`;
    document.getElementById("dailyWaModalText").value = res.text;
    return;
  }

  const includeTtv = document.getElementById("optModalWaTtv")?.checked || false;
  const onlyToday = document.getElementById("optModalWaOnlyToday")?.checked || false;
  const includeDischarged = document.getElementById("optModalWaDischarged")?.checked ?? true;
  const res = composeAppDualWa(mode, { includeTtv, onlyCheckedToday: onlyToday, includeDischargedToday: includeDischarged });

  const lblModDc = document.getElementById("lblModalWaDischarged");
  if (lblModDc) {
    lblModDc.textContent = `Sertakan yang sembuh tgl ${formatDateId(res.viewIso).replace(/\s+\d{4}$/, "")} (${res.dischargedCount} org)`;
  }
  document.getElementById("dailyWaModalTitle").textContent = isDoc
    ? `🩺 Versi 1: Crosscheck Dokter (${res.count} pasien)`
    : `📋 Versi 2: Laporan Grup WA (${res.count} pasien)`;
  document.getElementById("dailyWaModalSub").textContent = "Otomatis dari input Visit Pagi & Malam Tim GSM — sudah disortir & bebas typo";
  document.getElementById("dailyWaModalText").value = res.text;
}

function copyDailyWaModalText() {
  const txt = document.getElementById("dailyWaModalText")?.value || "";
  navigator.clipboard.writeText(txt)
    .then(() => showToast("📋 Laporan WA berhasil disalin!"))
    .catch(() => showToast("❌ Gagal menyalin otomatis, silakan salin manual"));
}

function sendDailyWaModalToWa() {
  const txt = document.getElementById("dailyWaModalText")?.value || "";
  window.open(`https://wa.me/?text=${encodeURIComponent(txt)}`, "_blank", "noopener");
}

function handleWaQuickFile(event) {
  const file = event?.target?.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const rawEl = document.getElementById("waQuickRawInput");
    if (rawEl) rawEl.value = String(reader.result || "");
    processWaQuickCheck(true);
    showToast(`📂 File "${file.name}" dimuat & disusun!`);
  };
  reader.readAsText(file, "utf-8");
  event.target.value = "";
}

function clearWaQuickCheck() {
  const rawEl = document.getElementById("waQuickRawInput");
  if (rawEl) rawEl.value = "";
  state.waLastQuickParsed = null;
  state.waSelectedExtraIds = [];
  processWaQuickCheck(true);
  showToast("🗑️ Input cek cepat dibersihkan");
}

function toggleWaExtraPatient(patientId) {
  const idx = state.waSelectedExtraIds.indexOf(patientId);
  if (idx >= 0) state.waSelectedExtraIds.splice(idx, 1);
  else state.waSelectedExtraIds.push(patientId);
  processWaQuickCheck(true);
}

function renderWaExtraPicker(quick, mergedPts) {
  const wrap = document.getElementById("waExtraActiveWrap");
  if (!wrap) return;
  if (!quick || !quick.entries || quick.entries.length === 0) {
    wrap.classList.add("hidden");
    wrap.innerHTML = "";
    return;
  }
  const checkedIds = new Set(quick.entries.map(e => e.resolvedPatientId).filter(Boolean));
  const checkedKeys = new Set(quick.entries.flatMap(e => [e.key, e.resolvedKey].filter(Boolean)));
  const candidates = mergedPts
    .filter(p => !p._fromArchive2026 && p.status === "aktif")
    .filter(p => {
      if (checkedIds.has(p.id)) return false;
      const pk = canonicalKey(p.name, p.group, p.divisi) || p.key;
      if (pk && checkedKeys.has(pk)) return false;
      const pm = findMasyarakatRecord(p);
      if (pm && (checkedIds.has(pm.id) || checkedKeys.has(`rm_${pm.id.toLowerCase()}`))) return false;
      return true;
    })
    .sort((a, b) => a.name.localeCompare(b.name));

  if (!candidates.length) {
    wrap.classList.add("hidden");
    wrap.innerHTML = "";
    return;
  }
  wrap.classList.remove("hidden");
  wrap.innerHTML = `
    <div style="font-size:12px;font-weight:700;color:#065F46;margin-bottom:6px;">
      ➕ Tambah Pasien Aktif Lain (Opsional — hanya yang dicentang yang ikut masuk laporan, misal istirahat di rumah / kontrol RS):
    </div>
    <div class="wa-cc-chips">
      ${candidates.map(p => {
        const sel = state.waSelectedExtraIds.includes(p.id);
        return `<button type="button" class="chip ${sel ? "active" : ""}" onclick="app.toggleWaExtraPatient('${esc(p.id)}')">${sel ? "☑️" : "⬜"} ${esc(p.name)}</button>`;
      }).join("")}
    </div>
  `;
}

function setWaOutputType(outType) {
  state.waOutputType = outType === "dokter" ? "dokter" : "pengasuh";
  processWaQuickCheck(true);
  showToast(state.waOutputType === "dokter"
    ? "🩺 Format SBAR Crosscheck Dokter siap dikirim ke Dokter GSM!"
    : "📋 Format Resmi Grup Pengasuh siap disalin!");
}

function processWaQuickCheck(forceOverwriteText = false) {
  const rawTxt = document.getElementById("waQuickRawInput")?.value || "";
  const { patients: mergedPts, dailyReports: mergedDaily } = getRakerMergedDataset();

  const quickRaw = rawTxt.trim()
    ? parseQuickCheckText(rawTxt, state.todayIso, state.currentShift)
    : null;
  const quick = quickRaw
    ? { ...quickRaw, entries: (quickRaw.entries || []).map(e => resolveWaEntryToPatient(e, mergedPts)) }
    : null;
  state.waLastQuickParsed = quick;
  const autoMappedLabels = (quick?.entries || []).map(e => e._autoMappedLabel).filter(Boolean);

  const saveBtn = document.getElementById("btnSaveWaQuickCloud");
  if (saveBtn) {
    saveBtn.classList.toggle("hidden", !(canWriteClinical() && quick && quick.entries.length > 0));
  }

  renderWaExtraPicker(quick, mergedPts);

  const composed = composeOfficialPengasuhReport({
    quickReport: quick || { isoDate: state.todayIso, shift: state.currentShift, entries: [], mergedDuplicates: [] },
    mergedPatients: mergedPts,
    includeOtherActive: !quick,
    selectedExtraIds: quick ? state.waSelectedExtraIds : null,
    inferPondokRoleFn: inferPondokRole
  });

  const sbarText = composeDoctorSbarReport({
    quickReport: quick || { isoDate: state.todayIso, shift: state.currentShift, entries: [], mergedDuplicates: [] },
    mergedPatients: mergedPts,
    dailyReports: mergedDaily,
    includeOtherActive: !quick,
    selectedExtraIds: quick ? state.waSelectedExtraIds : null,
    inferPondokRoleFn: inferPondokRole
  });

  // Update active state on the 2 Output buttons & Draft header
  const isDocOut = state.waOutputType === "dokter";
  const btnDoc = document.getElementById("btnWaOutDoctor");
  const btnPng = document.getElementById("btnWaOutPengasuh");
  if (btnDoc) { btnDoc.classList.toggle("btn-primary", isDocOut); btnDoc.classList.toggle("btn-secondary", !isDocOut); }
  if (btnPng) { btnPng.classList.toggle("btn-primary", !isDocOut); btnPng.classList.toggle("btn-secondary", isDocOut); }
  const hdrTitle = document.getElementById("waDraftHeaderTitle");
  if (hdrTitle) {
    hdrTitle.textContent = isDocOut
      ? "🩺 Draft Output 1: Format SBAR Crosscheck Dokter (Siap Kirim ke Dokter GSM)"
      : "📋 Draft Output 2: Laporan Resmi Grup Pengasuh (Bisa Langsung Diedit Dokter / Koordinator)";
  }

  const editEl = document.getElementById("waEditableReport");
  if (editEl && (forceOverwriteText || !editEl.dataset.userEdited || rawTxt.trim().length > 0)) {
    editEl.value = isDocOut ? sbarText : composed.text;
  }

  // Render Doctor Crosscheck Panel
  const ccEl = document.getElementById("waDoctorCrosscheck");
  if (!ccEl) return;
  const cc = composed.crosscheck;
  const hasQuick = Boolean(quick && quick.entries.length > 0);
  const hasAnyAlert = cc.redFlags.length > 0 || cc.thermometerChecks.length > 0 || cc.missingPenanganan.length > 0 || cc.mergedDuplicates.length > 0;

  if (!hasQuick && !hasAnyAlert) {
    ccEl.classList.add("hidden");
    ccEl.innerHTML = "";
    return;
  }

  ccEl.classList.remove("hidden");
  ccEl.innerHTML = `
    <div class="wa-cc-head">
      <div>
        <strong>🩺 Checklist Crosscheck Dokter &amp; Koordinator</strong>
        <div class="muted-sm">
          Periode: <strong>${esc(composed.meta.dayName)} ${esc(composed.meta.shift)}, ${esc(composed.meta.dateLong)}</strong>
          • ${cc.totalChecked} dicek (${cc.matchedDbCount} otomatis cocok database GSM)${cc.otherActiveCount > 0 ? ` + ${cc.otherActiveCount} pasien aktif lain` : ""} = <strong>${cc.totalIncluded} pasien di laporan</strong>
        </div>
      </div>
      <span class="pill ${cc.redFlags.length > 0 ? "pill-merah" : "pill-sembuh"}">${cc.redFlags.length > 0 ? `🔴 ${cc.redFlags.length} Perlu Perhatian Dokter` : "✅ Siap Kirim"}</span>
    </div>

    ${cc.redFlags.length > 0 ? `
      <div class="wa-cc-block is-danger">
        <div class="wa-cc-title">🔴 Prioritas Crosscheck Dokter (${cc.redFlags.length})</div>
        <ul>${cc.redFlags.map(f => `<li><strong>${esc(f.name)}:</strong> ${esc(f.detail)}</li>`).join("")}</ul>
      </div>
    ` : ""}

    ${cc.thermometerChecks.length > 0 ? `
      <div class="wa-cc-block is-warn">
        <div class="wa-cc-title">🌡️ Suhu Terbaca &lt; 35,0°C — Cek Termometer / Pengaruh Ruang AC (${cc.thermometerChecks.length})</div>
        <div class="wa-cc-chips">${cc.thermometerChecks.map(t => `<span class="pill pill-kuning">${esc(t.name)}: ${esc(t.suhu)}°C</span>`).join("")}</div>
      </div>
    ` : ""}

    ${cc.missingPenanganan.length > 0 ? `
      <div class="wa-cc-block is-info">
        <div class="wa-cc-title">💊 Belum Ada Penanganan Tertulis — Silakan Lengkapi di Draft (${cc.missingPenanganan.length})</div>
        <div class="wa-cc-chips">${cc.missingPenanganan.map(n => `<span class="pill pill-hari">${esc(n)}</span>`).join("")}</div>
      </div>
    ` : ""}

    ${autoMappedLabels.length > 0 ? `
      <div class="wa-cc-block is-ok">
        <div class="wa-cc-title">🔗 Otomatis Dikenali &amp; Disatukan ke Rekam Medis (${autoMappedLabels.length})</div>
        <div class="wa-cc-chips">${autoMappedLabels.map(lbl => `<span class="pill pill-sembuh">${esc(lbl)}</span>`).join("")}</div>
      </div>
    ` : ""}

    ${cc.mergedDuplicates.length > 0 ? `
      <div class="wa-cc-block is-ok">
        <div class="wa-cc-title">🔁 Nama Ganda dalam Teks Otomatis Digabung</div>
        <div class="wa-cc-chips">${cc.mergedDuplicates.map(d => `<span class="pill pill-sembuh">${esc(d)}</span>`).join("")}</div>
      </div>
    ` : ""}
  `;
}

async function saveWaQuickToCloud() {
  if (!canWriteClinical()) return;
  const quick = state.waLastQuickParsed;
  if (!quick || !quick.entries || !quick.entries.length) {
    showToast("⚠️ Belum ada data cek cepat untuk disimpan.");
    return;
  }
  const btn = document.getElementById("btnSaveWaQuickCloud");
  if (btn) btn.disabled = true;
  try {
    // Smart RM & Cloud Resolver: auto-link nicknames (e.g. "Nasrel" -> "Nasrel Ar-Rijal Sa'ad") to existing Cloud/RM record!
    const [enrichedReport] = enrichWaReportsWithRm([{
      isoDate: quick.isoDate,
      shift: quick.shift,
      time24: quick.time24,
      sender: state.profile?.name || "Tim GSM",
      entries: quick.entries
    }]);

    const plan = buildMergePlan(
      [enrichedReport],
      state.patients,
      state.dailyReports,
      { adminEmail: state.profile.email, autoDischargeMissing: false, archivePatients: window.GSM_ARCHIVE_2026?.patients || [] }
    );

    const ops = [
      ...plan.patientWrites.map(w => ({ ref: doc(db, "patients", w.patientId), data: w.data })),
      ...plan.checkinWrites.map(w => ({ ref: doc(db, "patients", w.patientId, "checkins", w.checkinId), data: w.data })),
      ...plan.dailyWrites.map(w => ({ ref: doc(db, "dailyReports", w.isoDate), data: w.data, merge: true }))
    ];
    await commitOpsInBatches(ops, 400);

    refreshAll();
    showToast(`☁️ ${plan.checkinWrites.length} hasil cek (${quick.isoDate} ${quick.shift}) tersinkron ke Tab Hari Ini & Rekam Medis!`);
  } catch (err) {
    console.error("Save quick check error:", err);
    showToast("❌ Gagal menyimpan ke Cloud: " + err.message);
  } finally {
    if (btn) btn.disabled = false;
  }
}

function getActiveWaOutputText() {
  if (state.waMode === "app") {
    const ta = document.getElementById("waAppEditableReport");
    if (ta && ta.value.trim()) return ta.value;
    renderWaAppReport(true);
    return document.getElementById("waAppEditableReport")?.value || "";
  }
  if (state.waMode === "pengasuh") {
    const editEl = document.getElementById("waEditableReport");
    if (editEl && editEl.value.trim()) return editEl.value;
    processWaQuickCheck(true);
    return document.getElementById("waEditableReport")?.value || "";
  }
  return buildWaText();
}

function renderWaReport() {
  document.getElementById("btnOpenWaImportTab")?.classList.toggle("hidden", !canWriteClinical());
  if (state.waMode === "app") {
    renderWaAppReport(true);
  } else if (state.waMode === "pengasuh") {
    processWaQuickCheck(false);
  } else {
    document.getElementById("waPreviewText").textContent = buildWaText();
  }
}

// ==================== WRITE OPERATIONS (HOSPITAL ROUNDING + ATOMIC CLOUD SYNC) ====================
function renderCheckinQuickChips() {
  // 1. Keluhan dropdown + compact selected pills
  const kelSel = document.getElementById("ciKeluhanSelect");
  if (kelSel) {
    kelSel.innerHTML = `<option value="">-- + Pilih Keluhan Cepat (bisa pilih lebih dari satu) --</option>` +
      KELUHAN_QUICK_TAGS.map(tag => {
        const active = state.ciSelectedKeluhanTags.includes(tag);
        return `<option value="${esc(tag)}">${active ? "✓ " : "+ "}${esc(tag)}</option>`;
      }).join("");
    kelSel.value = "";
  }
  const kelPills = document.getElementById("ciKeluhanSelectedPills");
  if (kelPills) {
    if (state.ciSelectedKeluhanTags.length > 0) {
      kelPills.classList.remove("hidden");
      kelPills.innerHTML = state.ciSelectedKeluhanTags.map(tag =>
        `<span class="ci-sel-pill">${esc(tag)} <button type="button" class="ci-sel-pill-x" onclick="app.toggleCiKeluhanTag('${esc(tag)}')" title="Hapus tag">×</button></span>`
      ).join("");
    } else {
      kelPills.classList.add("hidden");
      kelPills.innerHTML = "";
    }
  }

  // 2. Penanganan & Rujukan grouped dropdown (15 categories) + compact selected pills
  const tinSel = document.getElementById("ciTindakanSelect");
  if (tinSel) {
    const groups = new Map();
    TINDAKAN_CATEGORIES.forEach(cat => {
      const g = cat.group || "Lainnya";
      if (!groups.has(g)) groups.set(g, []);
      groups.get(g).push(cat);
    });
    let optsHtml = `<option value="">-- + Pilih Penanganan / Rujukan / Terapis (15 kategori) --</option>`;
    for (const [grpLabel, items] of groups.entries()) {
      optsHtml += `<optgroup label="${esc(grpLabel)}">` +
        items.map(cat => {
          const active = state.ciSelectedTindakanTags.includes(cat.id);
          return `<option value="${esc(cat.id)}">${active ? "✓ " : ""}${esc(cat.label)}</option>`;
        }).join("") +
        `</optgroup>`;
    }
    tinSel.innerHTML = optsHtml;
    tinSel.value = "";
  }
  const tinPills = document.getElementById("ciTindakanSelectedPills");
  if (tinPills) {
    const visibleTags = state.ciSelectedTindakanTags.filter(id => !!getTindakanCategoryMeta(id));
    if (visibleTags.length > 0) {
      tinPills.classList.remove("hidden");
      tinPills.innerHTML = visibleTags.map(catId => {
        const meta = getTindakanCategoryMeta(catId);
        return `<span class="ci-sel-pill is-tx">${esc(meta.label)} <button type="button" class="ci-sel-pill-x" onclick="app.toggleCiTindakanTag('${esc(catId)}')" title="Hapus kategori">×</button></span>`;
      }).join("");
    } else {
      tinPills.classList.add("hidden");
      tinPills.innerHTML = "";
    }
  }

  // 3. Perkembangan template dropdown
  const perkSel = document.getElementById("ciPerkembanganSelect");
  if (perkSel) {
    perkSel.innerHTML = `<option value="">-- Pilih Template Perkembangan Cepat --</option>` +
      PERKEMBANGAN_QUICK_TAGS.map(txt => `<option value="${esc(txt)}">${esc(txt)}</option>`).join("");
    perkSel.value = "";
  }
}

function onCiKeluhanSelect(selEl) {
  const tag = selEl?.value || "";
  if (!tag) return;
  if (!state.ciSelectedKeluhanTags.includes(tag) && state.ciSelectedKeluhanTags.length < 15) {
    state.ciSelectedKeluhanTags.push(tag);
  }
  const el = document.getElementById("ciKeluhan");
  if (el) {
    const cur = el.value.trim();
    if (!cur.toLowerCase().includes(tag.toLowerCase())) {
      el.value = cur ? `${cur}, ${tag.toLowerCase()}` : tag;
    }
  }
  if (selEl) selEl.value = "";
  renderCheckinQuickChips();
  evaluateLiveFormFlags();
}

function toggleCiKeluhanTag(tag) {
  const idx = state.ciSelectedKeluhanTags.indexOf(tag);
  const el = document.getElementById("ciKeluhan");
  if (idx >= 0) {
    state.ciSelectedKeluhanTags.splice(idx, 1);
  } else {
    if (state.ciSelectedKeluhanTags.length < 15) state.ciSelectedKeluhanTags.push(tag);
    if (el) {
      const cur = el.value.trim();
      if (!cur.toLowerCase().includes(tag.toLowerCase())) {
        el.value = cur ? `${cur}, ${tag.toLowerCase()}` : tag;
      }
    }
  }
  renderCheckinQuickChips();
  evaluateLiveFormFlags();
}

function onCiTindakanSelect(selEl) {
  const catId = selEl?.value || "";
  if (!catId) return;
  const meta = getTindakanCategoryMeta(catId);
  if (!state.ciSelectedTindakanTags.includes(catId) && state.ciSelectedTindakanTags.length < 10) {
    state.ciSelectedTindakanTags.push(catId);
  }
  const penEl = document.getElementById("ciPenanganan");
  if (penEl && meta?.text) {
    const cur = penEl.value.trim();
    if (!cur.toLowerCase().includes(meta.text.toLowerCase())) {
      penEl.value = cur ? `${cur}, ${meta.text}` : meta.text;
    }
  }
  if (selEl) selEl.value = "";
  renderCheckinQuickChips();
}

function toggleCiTindakanTag(catId) {
  const idx = state.ciSelectedTindakanTags.indexOf(catId);
  if (idx >= 0) {
    state.ciSelectedTindakanTags.splice(idx, 1);
  } else {
    if (state.ciSelectedTindakanTags.length < 10) state.ciSelectedTindakanTags.push(catId);
    const meta = getTindakanCategoryMeta(catId);
    const penEl = document.getElementById("ciPenanganan");
    if (penEl && meta?.text) {
      const cur = penEl.value.trim();
      if (!cur.toLowerCase().includes(meta.text.toLowerCase())) {
        penEl.value = cur ? `${cur}, ${meta.text}` : meta.text;
      }
    }
  }
  renderCheckinQuickChips();
}

function onCiPerkembanganSelect(selEl) {
  const txt = selEl?.value || "";
  if (!txt) return;
  pickCiPerkembanganTag(txt);
  if (selEl) selEl.value = "";
}

function pickCiPerkembanganTag(txt) {
  const el = document.getElementById("ciPerkembangan");
  if (el) el.value = txt;
  const trendEl = document.getElementById("ciTrend");
  if (trendEl) {
    if (/membaik|tidak demam|berkurang/i.test(txt)) trendEl.value = "membaik";
    else if (/meningkat|evaluasi/i.test(txt)) trendEl.value = "waspada";
    else trendEl.value = "stabil";
  }
}

function getRecentShiftHistoryForCheckin(p, targetIso, currentShift) {
  const rows = [];
  const shiftRank = (s) => (s === "Pagi" ? 0 : 1);
  const curRank = shiftRank(currentShift);

  const isStrictlyBefore = (dIso, shName) => {
    if (!dIso) return false;
    if (dIso < targetIso) return true;
    if (dIso === targetIso && shiftRank(shName) < curRank) return true;
    return false;
  };

  // Scan Cloud dailyReports for this patient
  (state.dailyReports || []).forEach(day => {
    if (!day?.date || day.date > targetIso) return;
    const entry = day.entries?.[p.id];
    if (!entry) return;
    const pushSnap = (shName, snap) => {
      if (!snap || snap.skipped) return;
      if (!isStrictlyBefore(day.date, shName)) return;
      rows.push({
        date: day.date,
        shift: shName,
        keluhan: snap.keluhan || entry.keluhan || "",
        penanganan: snap.penanganan || entry.penanganan || "",
        perkembangan: snap.perkembangan || "",
        hasilBerobat: snap.hasilBerobat || entry.hasilBerobat || "",
        catatan: snap.catatan || "",
        locationNote: snap.locationNote || "",
        suhu: snap.suhu ?? null,
        sistolik: snap.sistolik ?? null,
        diastolik: snap.diastolik ?? null,
        nadi: snap.nadi ?? null,
        tindakanTags: snap.tindakanTags || [],
        keluhanTags: snap.keluhanTags || []
      });
    };
    if (entry.pagi) pushSnap("Pagi", entry.pagi);
    if (entry.malam) pushSnap("Malam", entry.malam);
    if (!entry.pagi && !entry.malam && isStrictlyBefore(day.date, "Pagi")) {
      rows.push({
        date: day.date,
        shift: (entry.shifts || [])[0] || "Pagi",
        keluhan: entry.keluhan || "",
        penanganan: entry.penanganan || "",
        perkembangan: "",
        hasilBerobat: entry.hasilBerobat || "",
        catatan: "",
        locationNote: "",
        suhu: entry.suhu ?? null,
        sistolik: null,
        diastolik: null,
        nadi: null,
        tindakanTags: [],
        keluhanTags: []
      });
    }
  });

  // Fallback to p.latestCheckin if no prior dailyReports entry matches its date+shift
  const lc = p.latestCheckin;
  if (lc && lc.date && isStrictlyBefore(lc.date, lc.shift || "Pagi")) {
    const dup = rows.some(r => r.date === lc.date && r.shift === (lc.shift || "Pagi"));
    if (!dup) {
      rows.push({
        date: lc.date,
        shift: lc.shift || "Pagi",
        keluhan: lc.keluhan || "",
        penanganan: lc.penanganan || "",
        perkembangan: lc.perkembangan || "",
        hasilBerobat: lc.hasilBerobat || "",
        catatan: lc.catatan || "",
        locationNote: lc.locationNote || "",
        suhu: lc.suhu ?? null,
        sistolik: lc.sistolik ?? null,
        diastolik: lc.diastolik ?? null,
        nadi: lc.nadi ?? null,
        tindakanTags: lc.tindakanTags || [],
        keluhanTags: lc.keluhanTags || []
      });
    }
  }

  rows.sort((a, b) => (a.date !== b.date ? a.date.localeCompare(b.date) : shiftRank(a.shift) - shiftRank(b.shift)));
  return rows.slice(-3);
}

function formatRelShiftLabel(iso, shiftName, targetIso) {
  const diff = daysBetween(iso, targetIso);
  const ico = shiftName === "Pagi" ? "☀️" : "🌙";
  if (diff === 0) return `${ico} ${shiftName} Tadi (${formatDateId(iso).replace(/\s+\d{4}$/, "")})`;
  if (diff === 1) return `${ico} Kemarin ${shiftName} (${formatDateId(iso).replace(/\s+\d{4}$/, "")})`;
  return `${ico} ${formatDateId(iso).replace(/\s+\d{4}$/, "")} ${shiftName}`;
}

function splitSymptomItems(text) {
  return String(text || "")
    .split(/[,;]+|\bdan\b/gi)
    .map(s => s.replace(/^[-•–\s]+|[-•–\s.]+$/g, "").trim())
    .filter(s => s && s !== "-" && s.length >= 2);
}

function renderCiHistoryCompare(p, history, targetIso) {
  const wrap = document.getElementById("ciHistoryCompareWrap");
  if (!wrap) return;
  const rmAlerts = [];
  if (p.alergi && !/^tidak ada|-$/i.test(p.alergi.trim())) rmAlerts.push(`🚨 Alergi: ${p.alergi}`);
  if (p.pantangan && !/^tidak ada|-$/i.test(p.pantangan.trim())) rmAlerts.push(`🚫 Pantangan: ${p.pantangan}`);
  if (p.riwayatKronis && !/^tidak ada|-$/i.test(p.riwayatKronis.trim())) rmAlerts.push(`🧬 Kronis: ${p.riwayatKronis}`);

  if (!history.length && !rmAlerts.length) {
    wrap.classList.add("hidden");
    wrap.innerHTML = "";
    return;
  }

  wrap.classList.remove("hidden");
  wrap.innerHTML = `
    <div class="ci-hist-head">
      <strong>📋 Jejak Rekam Medis &amp; Perbandingan Shift Sebelumnya</strong>
      <span class="muted-sm">Tidak perlu bolak-balik buka WA</span>
    </div>
    ${rmAlerts.length ? `<div class="ci-hist-alert">${rmAlerts.map(a => `<span>${esc(a)}</span>`).join(" • ")}</div>` : ""}
    ${history.length ? `
      <div class="ci-hist-timeline">
        ${history.map((h, idx) => {
          const isLatest = idx === history.length - 1;
          const ttvParts = [
            h.suhu != null ? `S ${String(h.suhu).replace(".", ",")}°C` : "",
            h.sistolik ? `TD ${h.sistolik}/${h.diastolik ?? "-"}` : "",
            h.nadi != null ? `N ${h.nadi}` : ""
          ].filter(Boolean);
          return `
            <div class="ci-hist-item ${isLatest ? "is-latest" : ""}">
              <div class="ci-hist-item-top">
                <strong>${esc(formatRelShiftLabel(h.date, h.shift, targetIso))}</strong>
                ${ttvParts.length ? `<span class="mono ci-hist-ttv">${esc(ttvParts.join(" • "))}</span>` : ""}
              </div>
              <div class="ci-hist-line"><strong>S:</strong> ${esc(h.keluhan || "-")}</div>
              ${h.penanganan && h.penanganan !== "-" ? `<div class="ci-hist-line"><strong>P:</strong> ${esc(h.penanganan)}</div>` : ""}
              ${h.perkembangan ? `<div class="ci-hist-line is-prog"><strong>Perkembangan:</strong> ${esc(h.perkembangan)}</div>` : ""}
            </div>
          `;
        }).join("")}
      </div>
    ` : ""}
  `;
}

function updateLiveSymptomComparison() {
  const box = document.getElementById("ciDiffCompareBox");
  if (!box) return;
  const src = state.ciCarrySource;
  if (!src || (!src.keluhan && src.suhu == null)) {
    box.classList.add("hidden");
    state.ciSuggestedPerkembangan = "";
    return;
  }
  const curKel = (document.getElementById("ciKeluhan")?.value || "").trim();
  const curSuhu = parseFloat(document.getElementById("ciSuhu")?.value) || null;
  const prevItems = splitSymptomItems(src.keluhan);
  const curItems = splitSymptomItems(curKel);
  const curLow = curKel.toLowerCase();
  const prevLow = (src.keluhan || "").toLowerCase();

  const reduced = prevItems.filter(it => !curLow.includes(it.toLowerCase()));
  const remaining = prevItems.filter(it => curLow.includes(it.toLowerCase()));
  const added = curItems.filter(it => !prevLow.includes(it.toLowerCase()));
  const feverDown = Boolean(src.suhu != null && src.suhu >= 37.6 && curSuhu != null && curSuhu <= 37.2);

  if (!reduced.length && !added.length && !feverDown) {
    box.classList.add("hidden");
    state.ciSuggestedPerkembangan = "";
    return;
  }

  const partsHtml = [];
  const suggestParts = [];
  if (feverDown) {
    partsHtml.push(`<span class="ci-diff-good">🌡️ Suhu turun normal (${String(src.suhu).replace(".", ",")}°C → ${String(curSuhu).replace(".", ",")}°C)</span>`);
    suggestParts.push("Alhamdulillah suhu sudah turun normal");
  }
  if (reduced.length) {
    partsHtml.push(`<span class="ci-diff-good">✅ Berkurang/hilang: <strong>${esc(reduced.join(", "))}</strong></span>`);
    suggestParts.push(`${suggestParts.length ? "" : "Alhamdulillah "}${reduced.join(", ")} sudah berkurang`);
  }
  if (added.length) {
    partsHtml.push(`<span class="ci-diff-new">🆕 Keluhan baru: <strong>${esc(added.join(", "))}</strong></span>`);
    suggestParts.push(`keluhan baru: ${added.join(", ")}`);
  }
  if (remaining.length && (reduced.length || feverDown)) {
    partsHtml.push(`<span class="ci-diff-stay">Sisa: ${esc(remaining.join(", "))}</span>`);
    suggestParts.push(`sisa ${remaining.join(", ")}`);
  }

  state.ciSuggestedPerkembangan = suggestParts.join("; ");
  box.classList.remove("hidden");
  box.innerHTML = `
    <div style="flex:1;">
      <div style="font-size:11px;font-weight:700;color:#475569;margin-bottom:2px;">📊 Perbandingan vs ${esc(src.label || "Shift Sebelumnya")}:</div>
      <div class="ci-diff-lines">${partsHtml.join(" • ")}</div>
    </div>
    <button type="button" class="ci-mini-btn is-accent" onclick="app.applyCiSuggestedPerkembangan()">✨ Isi ke Perkembangan</button>
  `;
}

function applyCiSuggestedPerkembangan() {
  if (!state.ciSuggestedPerkembangan) return;
  const el = document.getElementById("ciPerkembangan");
  if (el) el.value = state.ciSuggestedPerkembangan;
  const trendEl = document.getElementById("ciTrend");
  if (trendEl) {
    if (/Alhamdulillah|berkurang|turun normal/i.test(state.ciSuggestedPerkembangan) && !/keluhan baru/i.test(state.ciSuggestedPerkembangan)) {
      trendEl.value = "membaik";
    }
  }
  showToast("✨ Perkembangan otomatis terisi dari perbandingan shift!");
}

function clearCiField(which) {
  if (which === "keluhan") {
    const el = document.getElementById("ciKeluhan");
    if (el) { el.value = ""; el.focus(); }
    state.ciSelectedKeluhanTags = [];
    renderCheckinQuickChips();
    evaluateLiveFormFlags();
  } else if (which === "penanganan") {
    const el = document.getElementById("ciPenanganan");
    if (el) { el.value = ""; el.focus(); }
    state.ciSelectedTindakanTags = [];
    renderCheckinQuickChips();
  }
}

function restoreCiFromPrev(which) {
  const src = state.ciCarrySource;
  if (!src) { showToast("ℹ️ Belum ada data shift sebelumnya"); return; }
  if (which === "keluhan") {
    const el = document.getElementById("ciKeluhan");
    if (el) el.value = src.keluhan || "";
    evaluateLiveFormFlags();
    showToast("📋 Keluhan disalin dari shift sebelumnya");
  } else if (which === "penanganan") {
    const el = document.getElementById("ciPenanganan");
    if (el) el.value = (src.penanganan && src.penanganan !== "-") ? src.penanganan : "";
    state.ciSelectedTindakanTags = Array.isArray(src.tindakanTags) ? [...src.tindakanTags] : [];
    renderCheckinQuickChips();
    showToast("📋 Penanganan disalin dari shift sebelumnya");
  }
}

function setCheckinModalShift(shift) {
  const sh = shift === "Malam" ? "Malam" : "Pagi";
  document.getElementById("ciShiftValue").value = sh;
  document.getElementById("ciBtnShiftPagi")?.classList.toggle("active", sh === "Pagi");
  document.getElementById("ciBtnShiftMalam")?.classList.toggle("active", sh === "Malam");

  const pid = document.getElementById("ciPatientId").value;
  const p = state.patients.find(x => x.id === pid);
  if (!p) return;
  const targetIso = state.viewDateIso || state.todayIso;
  const hariKe = getEffectiveHariKeForDate(p, targetIso);
  document.getElementById("ciModalTitle").textContent = `Visit ${sh} (Standar RS) — ${p.name}`;
  document.getElementById("ciModalSub").textContent = `RM: ${p.id} • ${p.divisi} • ${formatDateId(targetIso)} • Hari ke-${hariKe} • Petugas: ${state.profile.name}`;

  // Build recent comparison timeline (Kemarin -> Pagi Tadi -> Shift Ini)
  const history = getRecentShiftHistoryForCheckin(p, targetIso, sh);
  renderCiHistoryCompare(p, history, targetIso);

  const latestPrev = history.length ? history[history.length - 1] : null;
  const carrySource = latestPrev
    ? { ...latestPrev, label: formatRelShiftLabel(latestPrev.date, latestPrev.shift, targetIso) }
    : (p.latestCheckin && p.latestCheckin.keluhan
        ? { ...p.latestCheckin, label: p.latestCheckin.date ? formatRelShiftLabel(p.latestCheckin.date, p.latestCheckin.shift || "Pagi", targetIso) : "Shift Sebelumnya" }
        : null);
  state.ciCarrySource = carrySource;

  // Update reference hints from most recent previous shift
  const refSrc = carrySource || p.latestCheckin || {};
  document.getElementById("refSuhu").textContent = refSrc.suhu != null ? `Sblm: ${refSrc.suhu}°C` : "Sblm: kosong";
  document.getElementById("refNadi").textContent = refSrc.nadi != null ? `Sblm: ${refSrc.nadi}x/m` : "Sblm: kosong";
  document.getElementById("refTensi").textContent = refSrc.sistolik != null ? `Sblm: ${refSrc.sistolik}/${refSrc.diastolik}` : "Sblm: kosong";
  document.getElementById("refKeluhan").textContent = `Keluhan sebelumnya: ${refSrc.keluhan || "-"}`;
  document.getElementById("refPenanganan").textContent = `Penanganan sebelumnya: ${refSrc.penanganan || "-"}`;

  // Pre-fill if this shift already has data on active viewDateIso;
  // otherwise AUTO CARRY-FORWARD keluhan & penanganan from previous shift so petugas doesn't re-type or open WA!
  const todayRep = state.dailyReports.find(d => d.date === targetIso) || null;
  const shifts = getPatientTodayShifts(p, todayRep, targetIso);
  const rawExisting = sh === "Pagi" ? shifts.pagi : shifts.malam;
  const existing = rawExisting && !rawExisting.skipped ? rawExisting : null;
  const isCarryForward = Boolean(!existing && carrySource && (carrySource.keluhan || carrySource.penanganan));

  document.getElementById("ciSuhu").value = existing?.suhu ?? "";
  document.getElementById("ciNadi").value = existing?.nadi ?? "";
  document.getElementById("ciSistolik").value = existing?.sistolik ?? "";
  document.getElementById("ciDiastolik").value = existing?.diastolik ?? "";
  document.getElementById("ciRr").value = existing?.rr ?? "";
  document.getElementById("ciSpo2").value = existing?.spo2 ?? "";
  document.getElementById("ciKesadaran").value = existing?.kesadaran || "Sadar";
  document.getElementById("ciNyeri").value = existing?.nyeri ?? "";

  const cleanPrevKel = (carrySource?.keluhan && carrySource.keluhan !== "-") ? carrySource.keluhan : "";
  const existingPen = (existing?.penanganan && existing.penanganan !== "-") ? existing.penanganan : "";
  document.getElementById("ciKeluhan").value = existing ? (existing.keluhan || "") : cleanPrevKel;
  // Penanganan & kategori tindakan TIDAK auto-isi dari shift sebelumnya — hanya sesuai fakta tindakan pada shift ini!
  // (Referensi penanganan sebelumnya tetap tampil di bawah input & bisa disalin 1-klik lewat tombol "Sama Sblmnya".)
  document.getElementById("ciPenanganan").value = existing ? existingPen : "";
  document.getElementById("ciHasilBerobat").value = existing ? (existing.hasilBerobat || "") : (carrySource?.hasilBerobat || p.latestCheckin?.hasilBerobat || "");
  document.getElementById("ciPerkembangan").value = existing?.perkembangan || "";
  document.getElementById("ciCatatan").value = existing ? (existing.catatan || "") : (carrySource?.catatan || "");
  const locEl = document.getElementById("ciLocationNote");
  if (locEl) locEl.value = existing ? (existing.locationNote || "") : (carrySource?.locationNote || p.latestCheckin?.locationNote || "");

  const carryBanner = document.getElementById("ciCarryBanner");
  if (carryBanner) {
    if (isCarryForward && cleanPrevKel) {
      carryBanner.classList.remove("hidden");
      carryBanner.innerHTML = `✨ <strong>Keluhan terisi dari ${esc(carrySource.label)}</strong> — tinggal hapus keluhan yang hilang atau tambah keluhan baru. <em>(Kolom Penanganan dikosongkan otomatis agar sesuai fakta tindakan shift ini.)</em>`;
    } else {
      carryBanner.classList.add("hidden");
    }
  }

  // Strictly restore ONLY tags explicitly saved on THIS existing shift (never hallucinate tags from text or prior shifts!)
  state.ciSelectedTindakanTags = (existing && Array.isArray(existing.tindakanTags)) ? [...existing.tindakanTags] : [];
  state.ciSelectedKeluhanTags = existing?.keluhanTags ? [...existing.keluhanTags] : [];
  renderCheckinQuickChips();
  evaluateLiveFormFlags();
}

function openCheckinModal(patientId, preferredShift = null) {
  if (!canWriteClinical()) return;
  const p = state.patients.find(x => x.id === patientId);
  if (!p) return;
  const prev = p.latestCheckin || {};

  document.getElementById("ciPatientId").value = p.id;
  document.getElementById("refSuhu").textContent = prev.suhu != null ? `Sblm: ${prev.suhu}°C` : "Sblm: kosong";
  document.getElementById("refNadi").textContent = prev.nadi != null ? `Sblm: ${prev.nadi}x/m` : "Sblm: kosong";
  document.getElementById("refTensi").textContent = prev.sistolik != null ? `Sblm: ${prev.sistolik}/${prev.diastolik}` : "Sblm: kosong";
  document.getElementById("refKeluhan").textContent = `Keluhan sebelumnya: ${prev.keluhan || "-"}`;
  document.getElementById("refPenanganan").textContent = `Penanganan sebelumnya: ${prev.penanganan || "-"}`;

  document.getElementById("ciTrend").value = p.trend || "stabil";
  document.getElementById("ciTriage").value = p.triage === "sembuh" ? "hijau" : p.triage;

  setCheckinModalShift(preferredShift || state.currentShift);
  document.getElementById("modalCheckin").classList.remove("hidden");
}

function evaluateLiveFormFlags() {
  const suhu = parseOptDecimal(document.getElementById("ciSuhu").value);
  const nadi = parseOptInt(document.getElementById("ciNadi").value);
  const sistolik = parseOptInt(document.getElementById("ciSistolik").value);
  const diastolik = parseOptInt(document.getElementById("ciDiastolik").value);
  const rr = parseOptInt(document.getElementById("ciRr").value);
  const spo2 = parseOptInt(document.getElementById("ciSpo2").value);
  const kesadaran = document.getElementById("ciKesadaran")?.value || "Sadar";
  const nyeri = parseOptInt(document.getElementById("ciNyeri")?.value);
  const keluhan = document.getElementById("ciKeluhan").value || "";

  const bpInverted = Number.isInteger(sistolik) && Number.isInteger(diastolik) && sistolik <= diastolik;
  const effSis = bpInverted ? null : (Number.isInteger(sistolik) ? sistolik : null);
  const effDia = bpInverted ? null : (Number.isInteger(diastolik) ? diastolik : null);
  const effSuhu = Number.isFinite(suhu) ? suhu : null;
  const effNadi = Number.isInteger(nadi) ? nadi : null;
  const effRr = Number.isInteger(rr) ? rr : null;
  const effSpo2 = Number.isInteger(spo2) ? spo2 : null;
  const effNyeri = Number.isInteger(nyeri) ? nyeri : null;

  const ews = computeEwsNews2({ suhu: effSuhu, sistolik: effSis, diastolik: effDia, nadi: effNadi, rr: effRr, spo2: effSpo2, kesadaran, nyeri: effNyeri });
  const ewsEl = document.getElementById("ciEwsBadge");
  if (ewsEl) {
    ewsEl.className = `pill pill-${ews.level}`;
    ewsEl.textContent = `EWS ${ews.score} • ${ews.level === "merah" ? "Prioritas Dokter" : ews.level === "kuning" ? "Observasi" : "Stabil"}`;
  }

  const flags = Array.from(new Set([
    ...(bpInverted ? [`Tensi terbalik (${sistolik}/${diastolik}) — Sistolik wajib lebih besar dari Diastolik!`] : []),
    ...computeFlagsFromCheckin({ suhu: effSuhu, nadi: effNadi, sistolik: effSis, diastolik: effDia, rr: effRr, spo2: effSpo2 }, keluhan, 1),
    ...ews.reasons
  ]));
  const alertBox = document.getElementById("ciLiveAlert");
  if (flags.length > 0) {
    alertBox.classList.remove("hidden");
    alertBox.innerHTML = `🚨 <strong>Peringatan Klinis RS (EWS ${ews.score}):</strong> ${flags.join(" • ")}`;
    if (ews.level === "merah" || /Takikardia|Hipotensi|Demam Tinggi|Mimisan|Napas Berat|kesadaran/i.test(flags.join(" "))) {
      document.getElementById("ciTriage").value = "merah";
    }
  } else {
    alertBox.classList.add("hidden");
  }
  updateLiveSymptomComparison();
}

function parseOptDecimal(raw) {
  const s = String(raw ?? "").trim().replace(",", ".");
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : NaN;
}

function parseOptInt(raw) {
  const s = String(raw ?? "").trim();
  if (!s) return null;
  if (!/^-?\d+$/.test(s)) return NaN;
  const n = parseInt(s, 10);
  return Number.isInteger(n) ? n : NaN;
}

function validateClinicalVitals({ suhu, sistolik, diastolik, nadi, rr = null, spo2 = null, nyeri = null }) {
  if (suhu != null && (!Number.isFinite(suhu) || suhu < 30 || suhu > 45)) {
    throw new Error("Suhu badan tidak valid — wajib antara 30,0 sampai 45,0 °C (gunakan titik/koma, mis. 36.8).");
  }
  if ((sistolik != null && diastolik == null) || (sistolik == null && diastolik != null)) {
    throw new Error("Tensi harus diisi lengkap: Sistolik dan Diastolik bersamaan.");
  }
  if (sistolik != null && (!Number.isInteger(sistolik) || sistolik < 40 || sistolik > 300)) {
    throw new Error("Tensi Sistolik tidak valid — wajib antara 40–300 mmHg.");
  }
  if (diastolik != null && (!Number.isInteger(diastolik) || diastolik < 20 || diastolik > 200)) {
    throw new Error("Tensi Diastolik tidak valid — wajib antara 20–200 mmHg.");
  }
  if (sistolik != null && diastolik != null && sistolik <= diastolik) {
    throw new Error(`Tensi terbalik/tidak valid (${sistolik}/${diastolik}): nilai Sistolik wajib lebih besar dari Diastolik.`);
  }
  if (nadi != null && (!Number.isInteger(nadi) || nadi < 20 || nadi > 250)) {
    throw new Error("Denyut Nadi tidak valid — wajib antara 20–250 x/menit.");
  }
  if (rr != null && (!Number.isInteger(rr) || rr < 5 || rr > 80)) {
    throw new Error("Laju Napas (RR) tidak valid — wajib antara 5–80 x/menit.");
  }
  if (spo2 != null && (!Number.isInteger(spo2) || spo2 < 50 || spo2 > 100)) {
    throw new Error("Saturasi Oksigen (SpO2) tidak valid — wajib antara 50–100%.");
  }
  if (nyeri != null && (!Number.isInteger(nyeri) || nyeri < 0 || nyeri > 10)) {
    throw new Error("Skala Nyeri tidak valid — wajib angka bulat 0–10.");
  }
}

async function submitCheckin(e) {
  e.preventDefault();
  if (!canWriteClinical()) return;
  const btn = document.getElementById("btnSubmitCheckin");
  if (btn.disabled) return;
  btn.disabled = true;

  try {
    const pid = document.getElementById("ciPatientId").value;
    const p = state.patients.find(x => x.id === pid);
    if (!p) return;

    const shiftVal = document.getElementById("ciShiftValue")?.value === "Malam" ? "Malam" : "Pagi";
    const suhuRaw = parseOptDecimal(document.getElementById("ciSuhu").value);
    const suhu = suhuRaw != null && Number.isFinite(suhuRaw) ? Math.round(suhuRaw * 10) / 10 : suhuRaw;
    const nadi = parseOptInt(document.getElementById("ciNadi").value);
    const sistolik = parseOptInt(document.getElementById("ciSistolik").value);
    const diastolik = parseOptInt(document.getElementById("ciDiastolik").value);
    const rr = parseOptInt(document.getElementById("ciRr").value);
    const spo2 = parseOptInt(document.getElementById("ciSpo2").value);
    const kesadaran = document.getElementById("ciKesadaran")?.value || "Sadar";
    const nyeri = parseOptInt(document.getElementById("ciNyeri")?.value);
    validateClinicalVitals({ suhu, sistolik, diastolik, nadi, rr, spo2, nyeri });

    // Auto-fix typos & normalize field staff text before saving!
    const keluhan = (cleanMedicalText(document.getElementById("ciKeluhan").value) || "-").slice(0, 500);
    const perkembangan = cleanMedicalText(document.getElementById("ciPerkembangan").value).slice(0, 400);
    const penanganan = (cleanMedicalText(document.getElementById("ciPenanganan").value) || "-").slice(0, 500);
    const hasilBerobat = cleanMedicalText(document.getElementById("ciHasilBerobat")?.value || "").slice(0, 500);
    const catatan = cleanMedicalText(document.getElementById("ciCatatan").value).slice(0, 400);
    const locationNote = (document.getElementById("ciLocationNote")?.value || "").trim().slice(0, 120);
    const trend = document.getElementById("ciTrend").value;
    const triage = document.getElementById("ciTriage").value;

    const ews = computeEwsNews2({ suhu, sistolik, diastolik, nadi, rr, spo2, kesadaran, nyeri });
    // Save ONLY the treatment categories explicitly selected by petugas for THIS shift (never re-add deleted tags!)
    const tindakanTags = Array.from(new Set(state.ciSelectedTindakanTags.filter(Boolean))).slice(0, 10);
    const keluhanTags = state.ciSelectedKeluhanTags.slice(0, 15);

    const targetIso = state.viewDateIso || state.todayIso;
    const hariKe = getEffectiveHariKeForDate(p, targetIso);
    const cid = `${targetIso}_${shiftVal}`;
    const timeStr = nowTimeStr();
    const ttvVerified = Boolean(suhu != null || sistolik != null || nadi != null || rr != null || spo2 != null);

    const preservedCreator = (p.latestCheckin?.id === cid && p.latestCheckin?.createdBy)
      ? p.latestCheckin.createdBy
      : state.profile.email;

    const checkinDoc = {
      id: cid,
      date: targetIso,
      shift: shiftVal,
      time: timeStr,
      petugas: state.profile.name.slice(0, 100),
      hariKe,
      keluhan,
      penanganan,
      keterangan: `${hariKe} hari`,
      hasilBerobat,
      perkembangan,
      catatan,
      locationNote,
      suhu, sistolik, diastolik, nadi, rr, spo2, asamUrat: null,
      kesadaran,
      nyeri,
      ewsScore: ews.score,
      tindakanTags,
      keluhanTags,
      ttvVerified,
      createdBy: preservedCreator,
      updatedAt: new Date().toISOString()
    };

    const flags = computeFlagsFromCheckin(checkinDoc, keluhan, hariKe);
    const existingDay = state.dailyReports.find(d => d.date === targetIso);
    const prevEntry = existingDay?.entries?.[p.id] || {};
    const alreadyHadThisShift = Boolean(shiftVal === "Pagi" ? prevEntry.pagi : prevEntry.malam);
    const newCount = (p.checkinCount || 0) + (alreadyHadThisShift ? 0 : 1);
    const effectiveLastSeen = (!p.lastSeen || targetIso >= p.lastSeen) ? targetIso : p.lastSeen;

    // Partial merge update on patients/{id} so concurrent offline/multi-phone edits NEVER overwrite biodata, alergi, or careMode!
    const patientPatch = {
      lastSeen: effectiveLastSeen,
      triage,
      status: "aktif",
      trend,
      flags: flags.slice(0, 20),
      currentHariKe: hariKe,
      dischargedDate: null,
      isCluster: flags.some(f => /Klaster|Mimisan/i.test(f)),
      checkinCount: newCount,
      latestCheckin: checkinDoc,
      lastShiftChecked: {
        date: targetIso,
        shift: shiftVal,
        time: timeStr,
        petugas: state.profile.name,
        ttvVerified
      },
      updatedAt: new Date().toISOString(),
      updatedBy: state.profile.email
    };

    // Preserve BOTH Pagi and Malam snapshots inside dailyReports/{targetIso}.entries[patientId]
    // Use per-patient entry merge so concurrent edits from multiple phones never clobber other patients!
    const prevEntryShifts = prevEntry.shifts || [];
    const shiftSnap = {
      keluhan,
      penanganan,
      perkembangan,
      catatan,
      hasilBerobat,
      locationNote,
      suhu, sistolik, diastolik, nadi, rr, spo2,
      kesadaran, nyeri,
      ewsScore: ews.score,
      tindakanTags,
      time: timeStr,
      petugas: state.profile.name.slice(0, 80)
    };
    const nextEntry = {
      ...prevEntry,
      patientId: p.id,
      name: p.name,
      divisi: p.divisi,
      keluhan: keluhan.slice(0, 140),
      penanganan: penanganan.slice(0, 140),
      hasilBerobat: hasilBerobat.slice(0, 140),
      hariKe,
      suhu: suhu ?? prevEntry.suhu ?? null,
      shifts: Array.from(new Set([...prevEntryShifts, shiftVal])),
      ...(shiftVal === "Pagi" ? { pagi: shiftSnap } : { malam: shiftSnap })
    };
    const totalCountEstimate = Object.keys({ ...(existingDay?.entries || {}), [p.id]: nextEntry }).length;
    const mergedShifts = Array.from(new Set([...(existingDay?.shifts || []), shiftVal]));

    const batch = writeBatch(db);
    batch.set(doc(db, "patients", p.id, "checkins", cid), checkinDoc);
    batch.set(doc(db, "patients", p.id), patientPatch, { merge: true });
    batch.set(doc(db, "dailyReports", targetIso), {
      date: targetIso,
      day: parseInt(targetIso.slice(8, 10), 10),
      totalSakit: totalCountEstimate,
      shifts: mergedShifts,
      entries: { [p.id]: nextEntry },
      updatedAt: new Date().toISOString()
    }, { merge: true });
    await batch.commit();

    if (alreadyHadThisShift) {
      const prevSnap = shiftVal === "Pagi" ? prevEntry.pagi : prevEntry.malam;
      writeAuditLog({
        entity: "checkin",
        docId: `${p.id}/${cid}`,
        action: "update",
        summary: `Edit visit ${shiftVal} ${p.name} (${targetIso})`,
        before: prevSnap ? { keluhan: prevSnap.keluhan, suhu: prevSnap.suhu, sistolik: prevSnap.sistolik, diastolik: prevSnap.diastolik, penanganan: prevSnap.penanganan } : null,
        after: { keluhan, suhu, sistolik, diastolik, penanganan }
      });
    }

    closeModal("modalCheckin");
    showToast(`☁️ Visit ${shiftVal} ${p.name} tersimpan (EWS ${ews.score}) — siap kirim WA!`);
  } catch (err) {
    console.error("Submit checkin error:", err);
    showToast("❌ Gagal menyimpan: " + err.message);
  } finally {
    btn.disabled = false;
  }
}

// ==================== LEWATI SHIFT (RAWAT JALAN / TIDAK DI TEMPAT) & CARE MODE ====================
function openSkipShiftModal(patientId, shiftName) {
  if (!canWriteClinical()) return;
  const p = state.patients.find(x => x.id === patientId);
  if (!p) return;
  const targetIso = state.viewDateIso || state.todayIso;
  const existingDay = state.dailyReports.find(d => d.date === targetIso);
  const existingEntry = existingDay?.entries?.[p.id] || {};
  const existingSnap = shiftName === "Pagi" ? existingEntry.pagi : existingEntry.malam;

  document.getElementById("skipPatientId").value = p.id;
  document.getElementById("skipShiftName").value = shiftName;
  document.getElementById("skipModalTitle").textContent = `⏭️ Shift ${shiftName} Tidak Dicek — ${p.name}`;
  document.getElementById("skipModalSub").textContent = `Tanggal ${formatDateId(targetIso)} • Tercatat rapi di Visit Harian & Laporan WA`;
  document.getElementById("skipReasonInput").value = existingSnap?.skipReason || SKIP_SHIFT_REASONS[0];
  document.getElementById("skipCareModeSelect").value = CARE_MODES[p.careMode] ? p.careMode : "rawat_inap";

  const chipsEl = document.getElementById("skipReasonChips");
  if (chipsEl) {
    chipsEl.innerHTML = SKIP_SHIFT_REASONS.map(r => `
      <button type="button" class="quick-tag-chip" onclick="app.pickSkipReason('${esc(r.replace(/'/g, "\\'"))}')">${esc(r)}</button>
    `).join("");
  }
  document.getElementById("modalSkipShift").classList.remove("hidden");
}

function pickSkipReason(reason) {
  const inp = document.getElementById("skipReasonInput");
  if (inp) inp.value = reason;
  const sel = document.getElementById("skipCareModeSelect");
  if (sel) {
    if (/cukup cek 1×|rawat jalan/i.test(reason)) sel.value = "rawat_jalan";
    else if (/istirahat di rumah|izin pulang|cabang lain/i.test(reason)) sel.value = "rumah";
  }
}

async function submitSkipShift(e) {
  e.preventDefault();
  if (!canWriteClinical()) return;
  const btn = document.getElementById("btnSaveSkipShift");
  btn.disabled = true;
  try {
    const pid = document.getElementById("skipPatientId").value;
    const shiftVal = document.getElementById("skipShiftName").value || state.currentShift;
    const skipReason = (document.getElementById("skipReasonInput").value || "").trim().slice(0, 180);
    const nextCareMode = document.getElementById("skipCareModeSelect").value || "rawat_inap";
    const p = state.patients.find(x => x.id === pid);
    if (!p || !skipReason) throw new Error("Alasan wajib diisi.");

    const targetIso = state.viewDateIso || state.todayIso;
    const timeStr = nowTimeStr();
    const existingDay = state.dailyReports.find(d => d.date === targetIso);
    const mergedEntries = { ...(existingDay?.entries || {}) };
    const prevEntry = mergedEntries[p.id] || {};
    const prevShifts = prevEntry.shifts || [];
    const hariKe = getEffectiveHariKeForDate(p, targetIso);

    const skippedSnap = {
      skipped: true,
      skipReason,
      time: timeStr,
      petugas: state.profile.name.slice(0, 80)
    };
    const nextSkipEntry = {
      ...prevEntry,
      patientId: p.id,
      name: p.name,
      divisi: p.divisi,
      keluhan: prevEntry.keluhan || (p.latestCheckin?.keluhan || "-").slice(0, 140),
      hariKe: prevEntry.hariKe || hariKe,
      shifts: Array.from(new Set([...prevShifts, shiftVal])),
      ...(shiftVal === "Pagi" ? { pagi: skippedSnap } : { malam: skippedSnap })
    };
    const skipTotalCount = Object.keys({ ...(existingDay?.entries || {}), [p.id]: nextSkipEntry }).length;
    const mergedShifts = Array.from(new Set([...(existingDay?.shifts || []), shiftVal]));

    const batch = writeBatch(db);
    batch.set(doc(db, "dailyReports", targetIso), {
      date: targetIso,
      day: parseInt(targetIso.slice(8, 10), 10),
      totalSakit: skipTotalCount,
      shifts: mergedShifts,
      entries: { [p.id]: nextSkipEntry },
      updatedAt: new Date().toISOString()
    }, { merge: true });
    batch.set(doc(db, "patients", p.id), {
      careMode: nextCareMode,
      lastShiftChecked: {
        date: targetIso,
        shift: shiftVal,
        time: timeStr,
        petugas: state.profile.name,
        ttvVerified: false,
        skipped: true
      },
      updatedAt: new Date().toISOString(),
      updatedBy: state.profile.email
    }, { merge: true });
    await batch.commit();

    closeModal("modalSkipShift");
    showToast(`⏭️ Shift ${shiftVal} ${p.name} dicatat: ${skipReason}`);
  } catch (err) {
    console.error("Skip shift error:", err);
    showToast("❌ Gagal menyimpan status shift: " + err.message);
  } finally {
    btn.disabled = false;
  }
}

async function cyclePatientCareMode(patientId) {
  if (!canWriteClinical()) return;
  const p = state.patients.find(x => x.id === patientId);
  if (!p) return;
  const order = ["rawat_inap", "rawat_jalan", "rumah"];
  const curIdx = order.indexOf(p.careMode || "rawat_inap");
  const nextKey = order[(curIdx + 1) % order.length];
  const nextObj = CARE_MODES[nextKey];
  try {
    await setDoc(doc(db, "patients", p.id), {
      careMode: nextKey,
      updatedAt: new Date().toISOString(),
      updatedBy: state.profile.email
    }, { merge: true });
    showToast(`${nextObj.shortLabel} — ${p.name}: ${nextObj.desc}`);
  } catch (err) {
    console.error("Care mode update error:", err);
    showToast("❌ Gagal mengubah kategori perawatan: " + err.message);
  }
}

function onNewPatientGroupChange() {
  const grp = document.getElementById("npGroup")?.value || "";
  const roleEl = document.getElementById("npRoleType");
  const genderEl = document.getElementById("npGender");
  if (roleEl) {
    roleEl.value = isPengurusStatusPeran(grp) ? "pengurus" : "santri";
  }
  if (genderEl) {
    if (grp === "Maryam College" || grp === "Maryam Kids") genderEl.value = "P";
    else if (grp === "Ashqaf" || grp === "Ashqaf Millenial" || grp === "Ashqaf Cheng Ho" || grp === "Ashqaf Junior") genderEl.value = "L";
  }
}

// ==================== EDIT IDENTITAS & TAUTKAN RM (TAB HARI INI) ====================
function openEditPatientIdentityModal(patientId) {
  if (!canWriteClinical()) return;
  const live = state.patients.find(x => x.id === patientId);
  if (!live) {
    showToast("⚠️ Data pasien tidak ditemukan di Cloud.");
    return;
  }
  const viewIso = state.viewDateIso || state.todayIso;
  document.getElementById("epiSourceId").value = live.id;
  document.getElementById("epiTargetRmId").value = live.id;
  document.getElementById("epiModalTitle").textContent = `✏️ Ubah Identitas — ${live.name}`;
  document.getElementById("epiModalSub").textContent = `Saat ini: ${live.name} (${live.id}) • ${inferPondokRole(live)} • ${live.divisi || "Umum"}`;

  const nameEl = document.getElementById("epiName");
  nameEl.value = live.name || "";
  nameEl.readOnly = true;
  nameEl.style.background = "#F8FAFC";
  const unlockBtn = document.getElementById("btnEpiUnlockName");
  if (unlockBtn) unlockBtn.textContent = "🔓 Ketik manual (jika tamu luar)";

  const roleVal = inferStatusPeran(live);
  const roleSel = document.getElementById("epiPondokRole");
  if (roleSel && Array.from(roleSel.options).some(o => o.value === roleVal)) roleSel.value = roleVal;
  const divSel = document.getElementById("epiDivisi");
  const mappedDiv = inferPeranDivisi(live);
  if (divSel) {
    if (mappedDiv && Array.from(divSel.options).some(o => o.value === mappedDiv)) divSel.value = mappedDiv;
    else divSel.value = "";
  }
  document.getElementById("epiRoleType").value = inferPatientRole(live);
  document.getElementById("epiGender").value = inferPatientGender(live);
  document.getElementById("epiHariKe").value = getEffectiveHariKeForDate(live, viewIso);

  const banner = document.getElementById("epiSelectedRmBanner");
  if (banner) {
    banner.innerHTML = `Ketuk salah satu nama dari <strong>Rekam Medis Resmi</strong> di bawah ini agar nama, NIK, &amp; status di pondok otomatis akurat tanpa typo.`;
  }
  const mergeNotice = document.getElementById("epiMergeNotice");
  if (mergeNotice) { mergeNotice.classList.add("hidden"); mergeNotice.innerHTML = ""; }

  // Auto-prefill search with the first meaningful word of current name (e.g. "Cinta bma" -> searches "Cinta" immediately!)
  const firstWord = normRmSearchStr(live.name || "").split(/\s+/).find(w => w.length >= 3) || (live.name || "").trim();
  const searchEl = document.getElementById("epiRmSearch");
  if (searchEl) {
    searchEl.value = firstWord;
    searchEditIdentityRm(firstWord);
  }
  document.getElementById("modalEditPatientIdentity").classList.remove("hidden");
}

function searchEditIdentityRm(rawQuery) {
  const q = String(rawQuery || "").trim().toLowerCase();
  const resEl = document.getElementById("epiRmResults");
  if (!resEl) return;
  if (!q) {
    resEl.classList.add("hidden");
    resEl.innerHTML = "";
    return;
  }
  const sourceId = document.getElementById("epiSourceId")?.value || "";
  const allRm = getAllRekamMedisPatients();
  const mRecs = window.GSM_MASYARAKAT_RM?.records || [];
  const seen = new Set();
  const pool = [];

  // Prioritize official Master Excel records first so every santri/pengurus in Pondok appears cleanly (e.g. BOTH Cinta Adelia & Cinta)
  for (const mr of mRecs) {
    const liveSame = state.patients.find(p => p.id === mr.id || (mr.matchedArchiveId && p.id === mr.matchedArchiveId));
    const entryId = liveSame ? liveSame.id : mr.id;
    seen.add(entryId);
    seen.add(mr.id);
    pool.push({
      id: entryId,
      masterId: mr.id,
      name: mr.name,
      pondokRole: liveSame ? inferPondokRole(liveSame) : mr.pondokRole,
      divisi: liveSame?.divisi && !isGenericUnit(liveSame.divisi) ? liveSame.divisi : mr.divisi,
      gender: liveSame?.gender || mr.gender || "P",
      roleType: liveSame ? inferPatientRole(liveSame) : (mr.roleType || "santri"),
      biodata: mr.biodata || {},
      golDarah: mr.golDarah || "",
      riwayatKronis: mr.riwayatKronis || "",
      aliases: mr.aliases || [],
      isLiveCloud: Boolean(liveSame),
      isMasterExcel: true
    });
  }
  for (const p of allRm) {
    if (seen.has(p.id)) continue;
    seen.add(p.id);
    pool.push({
      id: p.id,
      masterId: p._matchedMasyarakatId || null,
      name: getRmOfficialName(p),
      pondokRole: inferPondokRole(p),
      divisi: p.divisi || inferPondokRole(p) || "Umum",
      gender: inferPatientGender(p),
      roleType: inferPatientRole(p),
      biodata: p.biodata || {},
      golDarah: p.golDarah || "",
      riwayatKronis: p.riwayatKronis || "",
      aliases: p._aliasNames || [],
      isLiveCloud: !p._fromArchive2026 && !p._fromMasyarakatRm,
      isMasterExcel: Boolean(p._matchedMasyarakatId)
    });
  }

  const hits = pool.filter(it => {
    const b = it.biodata || {};
    const hay = `${it.id} ${it.masterId || ""} ${it.name} ${(it.aliases || []).join(" ")} ${b.namaLengkap || ""} ${b.nik || ""} ${it.divisi || ""} ${it.pondokRole || ""}`.toLowerCase();
    return hay.includes(q);
  }).slice(0, 12);

  resEl.classList.remove("hidden");
  if (!hits.length) {
    resEl.innerHTML = `<div class="muted-sm" style="padding:8px 10px;">Tidak ditemukan di Rekam Medis untuk "<strong>${esc(rawQuery)}</strong>". Coba kata lain atau klik <em>Ketik manual</em>.</div>`;
    return;
  }

  resEl.innerHTML = hits.map(it => {
    const isSame = it.id === sourceId;
    const dob = it.biodata?.tanggalLahir ? ` • Lahir ${formatDateId(it.biodata.tanggalLahir)}` : "";
    const nik = it.biodata?.nik ? ` • NIK ${it.biodata.nik}` : "";
    const tag = isSame
      ? `<span class="pill pill-hijau">Kartu Ini</span>`
      : (it.isLiveCloud
          ? `<span class="pill pill-kuning">🔗 Gabung ke RM Cloud</span>`
          : `<span class="pill pill-sembuh">🪪 Pilih RM Resmi</span>`);
    return `
      <button type="button" class="rm-res-item" onclick="app.pickEditIdentityRm('${esc(it.id)}','${esc(it.masterId || "")}')">
        <div>
          <strong>${esc(it.name)}</strong> <span class="mono muted-sm" style="font-size:11px;">(${esc(it.id)})</span>
          <div class="muted-sm">${esc(it.pondokRole)} • ${esc(it.divisi)}${esc(dob)}${esc(nik)}</div>
        </div>
        ${tag}
      </button>
    `;
  }).join("");
}

function pickEditIdentityRm(targetId, masterId = "") {
  const sourceId = document.getElementById("epiSourceId")?.value || "";
  const mRec = (masterId ? window.GSM_MASYARAKAT_RM?.records?.find(r => r.id === masterId) : null)
    || window.GSM_MASYARAKAT_RM?.records?.find(r => r.id === targetId || r.matchedArchiveId === targetId)
    || null;
  const liveHit = state.patients.find(p => p.id === targetId) || null;
  const anyHit = liveHit || findPatientAnywhere(targetId) || null;

  const officialName = (mRec?.name || anyHit?.biodata?.namaLengkap || anyHit?.name || "").trim();
  const pondokRole = (liveHit && !isGenericUnit(liveHit.pondokRole || liveHit.group))
    ? inferPondokRole(liveHit)
    : (mRec?.pondokRole || (anyHit ? inferPondokRole(anyHit) : "Maryam College"));
  const divisi = (liveHit && !isGenericUnit(liveHit.divisi))
    ? liveHit.divisi
    : (mRec?.divisi || anyHit?.divisi || pondokRole);
  const gender = mRec?.gender || (anyHit ? inferPatientGender(anyHit) : "P");
  const roleType = liveHit ? inferPatientRole(liveHit) : (mRec?.roleType || (anyHit ? inferPatientRole(anyHit) : "santri"));

  document.getElementById("epiTargetRmId").value = targetId;
  const nameEl = document.getElementById("epiName");
  nameEl.value = officialName;
  nameEl.readOnly = true;
  nameEl.style.background = "#ECFDF5";
  const unlockBtn = document.getElementById("btnEpiUnlockName");
  if (unlockBtn) unlockBtn.textContent = "🔒 Terkunci sesuai RM (klik utk ubah manual)";

  const roleSel = document.getElementById("epiPondokRole");
  const statusPeranPick = inferStatusPeran({ pondokRole, group: pondokRole, divisi, roleType });
  if (roleSel && Array.from(roleSel.options).some(o => o.value === statusPeranPick)) roleSel.value = statusPeranPick;
  const divSel = document.getElementById("epiDivisi");
  const mappedDivPick = inferPeranDivisi({ divisi, group: pondokRole });
  if (divSel) divSel.value = (mappedDivPick && Array.from(divSel.options).some(o => o.value === mappedDivPick)) ? mappedDivPick : "";
  document.getElementById("epiRoleType").value = roleType;
  document.getElementById("epiGender").value = gender;

  const resEl = document.getElementById("epiRmResults");
  if (resEl) { resEl.classList.add("hidden"); resEl.innerHTML = ""; }
  const searchEl = document.getElementById("epiRmSearch");
  if (searchEl) searchEl.value = `${officialName} (${targetId})`;

  const banner = document.getElementById("epiSelectedRmBanner");
  if (banner) {
    const dob = mRec?.biodata?.tanggalLahir ? ` • Lahir ${formatDateId(mRec.biodata.tanggalLahir)}` : "";
    const nik = mRec?.biodata?.nik ? ` • NIK ${mRec.biodata.nik}` : "";
    banner.innerHTML = `✅ <strong>Terpilih dari Rekam Medis:</strong> ${esc(officialName)} (<code>${esc(targetId)}</code>${esc(dob)}${esc(nik)})`;
  }

  const mergeNotice = document.getElementById("epiMergeNotice");
  if (mergeNotice) {
    if (targetId && targetId !== sourceId) {
      mergeNotice.classList.remove("hidden");
      mergeNotice.innerHTML = `🔄 <strong>Otomatis Pindah &amp; Gabung ke No. RM <code>${esc(targetId)}</code>:</strong> Seluruh catatan visit shift Pagi/Malam dari kartu lama (<code>${esc(sourceId)}</code>) akan dipindahkan ke <strong>${esc(officialName)}</strong> dan kartu salah-nama lama akan dibersihkan agar tidak ganda!`;
    } else {
      mergeNotice.classList.add("hidden");
      mergeNotice.innerHTML = "";
    }
  }
}

function unlockEditIdentityName() {
  const nameEl = document.getElementById("epiName");
  if (!nameEl) return;
  nameEl.readOnly = false;
  nameEl.style.background = "#FFFFFF";
  nameEl.focus();
  const unlockBtn = document.getElementById("btnEpiUnlockName");
  if (unlockBtn) unlockBtn.textContent = "✏️ Mode ketik manual aktif";
}

function onEditIdentityRoleChange() {
  const grp = document.getElementById("epiPondokRole")?.value || "";
  const roleEl = document.getElementById("epiRoleType");
  const genderEl = document.getElementById("epiGender");
  if (roleEl) {
    roleEl.value = isPengurusStatusPeran(grp) ? "pengurus" : "santri";
  }
  if (genderEl) {
    if (grp === "Maryam College" || grp === "Maryam Kids") genderEl.value = "P";
    else if (grp === "Ashqaf" || grp === "Ashqaf Millenial" || grp === "Ashqaf Cheng Ho" || grp === "Ashqaf Junior") genderEl.value = "L";
  }
}

async function submitEditPatientIdentity(e) {
  e.preventDefault();
  if (!canWriteClinical()) return;
  const btn = document.getElementById("btnSaveEditIdentity");
  btn.disabled = true;

  try {
    const sourceId = (document.getElementById("epiSourceId")?.value || "").trim();
    const targetId = (document.getElementById("epiTargetRmId")?.value || sourceId).trim();
    const name = (document.getElementById("epiName")?.value || "").trim().slice(0, 100);
    const pondokRole = (document.getElementById("epiPondokRole")?.value || "Umum").trim().slice(0, 60);
    const divisi = (document.getElementById("epiDivisi")?.value || pondokRole || "Umum").trim().slice(0, 80);
    const roleType = document.getElementById("epiRoleType")?.value === "pengurus" ? "pengurus" : "santri";
    const gender = document.getElementById("epiGender")?.value === "L" ? "L" : "P";
    const hariKeInput = Math.max(1, Math.min(3650, parseInt(document.getElementById("epiHariKe")?.value, 10) || 1));

    const src = state.patients.find(p => p.id === sourceId);
    if (!src || !name) throw new Error("Data pasien asal atau nama tidak valid.");

    const nowIso = new Date().toISOString();
    const viewIso = state.viewDateIso || state.todayIso;
    const mRec = window.GSM_MASYARAKAT_RM?.records?.find(r => r.id === targetId || r.matchedArchiveId === targetId || r.name.toLowerCase() === name.toLowerCase()) || null;
    const newKey = (mRec?.key || canonicalKey(name, pondokRole, divisi) || name.toLowerCase().replace(/[^a-z0-9]/g, "_")).slice(0, 100);

    const buildCleanBio = (baseBio, masterBio) => {
      const merged = { ...(masterBio || {}) };
      if (baseBio && isSamePersonBio(baseBio.namaLengkap, name)) {
        for (const [k, v] of Object.entries(baseBio)) {
          if (v != null && String(v).trim() !== "" && !(["namaLengkap", "nik", "tempatLahir", "tanggalLahir"].includes(k) && merged[k])) {
            merged[k] = v;
          }
        }
      }
      merged.namaLengkap = name;
      return merged;
    };

    const isMigratingToDifferentId = Boolean(targetId && targetId !== sourceId);

    if (!isMigratingToDifferentId) {
      const updatedBio = buildCleanBio(src.biodata, mRec?.biodata);
      const updatedLatest = src.latestCheckin && typeof src.latestCheckin === "object"
        ? { ...src.latestCheckin, hariKe: hariKeInput, keterangan: `${hariKeInput} hari (manual)` }
        : src.latestCheckin;

      const patch = {
        key: newKey,
        name,
        group: pondokRole,
        pondokRole,
        divisi,
        gender,
        roleType,
        currentHariKe: hariKeInput,
        ...(updatedLatest ? { latestCheckin: updatedLatest } : {}),
        ...(mRec?.golDarah && !src.golDarah ? { golDarah: mRec.golDarah } : {}),
        ...(mRec?.riwayatKronis && !src.riwayatKronis ? { riwayatKronis: mRec.riwayatKronis } : {}),
        biodata: updatedBio,
        updatedAt: nowIso,
        updatedBy: state.profile.email
      };

      const ops = [{ ref: doc(db, "patients", sourceId), data: patch, merge: true }];

      state.dailyReports.forEach(rep => {
        if (rep?.entries?.[sourceId]) {
          ops.push({
            ref: doc(db, "dailyReports", rep.date),
            data: {
              entries: {
                [sourceId]: {
                  ...rep.entries[sourceId],
                  name,
                  divisi,
                  ...(rep.date === viewIso ? { hariKe: hariKeInput } : {})
                }
              },
              updatedAt: nowIso
            },
            merge: true
          });
        }
      });
      await commitOpsInBatches(ops, 400);
      writeAuditLog({
        entity: "patient",
        docId: sourceId,
        action: "update",
        summary: `Ubah identitas pasien ${src.name} → ${name} (${pondokRole} • ${divisi}, Hr-${hariKeInput})`,
        before: { name: src.name, pondokRole: src.pondokRole || src.group, divisi: src.divisi, hariKe: src.currentHariKe },
        after: { name, pondokRole, divisi, hariKe: hariKeInput }
      });
      closeModal("modalEditPatientIdentity");
      showToast(`✅ Identitas diperbarui: ${name} (${pondokRole} • ${divisi})`);
      return;
    }

    // CASE 2: Migrate & Merge sourceId (e.g. "Cinta bma" GSM-2612-4768) into official RM targetId
    const targetLive = state.patients.find(p => p.id === targetId) || null;
    const srcCheckinsSnap = await getDocs(collection(db, "patients", sourceId, "checkins"));
    const srcCheckins = srcCheckinsSnap.docs.map(d => ({ id: d.id, data: d.data() }));

    const mergedBio = buildCleanBio(targetLive?.biodata || src.biodata, mRec?.biodata);
    const effFirstSeen = (targetLive?.firstSeen && targetLive.firstSeen.length === 10)
      ? targetLive.firstSeen
      : (src.firstSeen && src.firstSeen.length === 10 ? src.firstSeen : viewIso);
    const effLastSeen = (!targetLive?.lastSeen || (src.lastSeen || "") >= targetLive.lastSeen)
      ? (src.lastSeen || viewIso)
      : targetLive.lastSeen;
    const useSrcLatest = !targetLive?.latestCheckin || (src.latestCheckin?.date || "") >= (targetLive.latestCheckin?.date || "");
    const mergedLatest = useSrcLatest
      ? (src.latestCheckin ? { ...src.latestCheckin, hariKe: hariKeInput, keterangan: `${hariKeInput} hari` } : null)
      : targetLive.latestCheckin;
    const mergedLastShift = (!targetLive?.lastShiftChecked || (src.lastShiftChecked?.date || "") >= (targetLive.lastShiftChecked?.date || ""))
      ? (src.lastShiftChecked || null)
      : targetLive.lastShiftChecked;
    const effStatus = (src.status === "aktif" || targetLive?.status === "aktif") ? "aktif" : (targetLive?.status || src.status || "aktif");
    const effTriage = effStatus === "sembuh"
      ? "sembuh"
      : (["merah", "kuning", "hijau"].includes(src.triage) ? src.triage : (["merah", "kuning", "hijau"].includes(targetLive?.triage) ? targetLive.triage : "kuning"));

    const targetDoc = {
      id: targetId,
      key: newKey,
      name,
      group: pondokRole,
      pondokRole,
      divisi,
      gender,
      roleType,
      ...(targetLive?.alergi || src.alergi ? { alergi: targetLive?.alergi || src.alergi } : {}),
      ...(targetLive?.riwayatKronis || src.riwayatKronis || mRec?.riwayatKronis ? { riwayatKronis: targetLive?.riwayatKronis || src.riwayatKronis || mRec?.riwayatKronis } : {}),
      ...(targetLive?.pantangan || src.pantangan ? { pantangan: targetLive?.pantangan || src.pantangan } : {}),
      ...(targetLive?.golDarah || src.golDarah || mRec?.golDarah ? { golDarah: targetLive?.golDarah || src.golDarah || mRec?.golDarah } : {}),
      ...(targetLive?.careMode || src.careMode ? { careMode: targetLive?.careMode || src.careMode } : {}),
      biodata: mergedBio,
      firstSeen: effFirstSeen,
      lastSeen: effLastSeen,
      triage: effTriage,
      status: effStatus,
      trend: ["membaik", "stabil", "waspada"].includes(src.trend) ? src.trend : (targetLive?.trend || "stabil"),
      flags: Array.from(new Set([...(targetLive?.flags || []), ...(src.flags || [])])).slice(0, 20),
      currentHariKe: hariKeInput,
      dischargedDate: effStatus === "sembuh" ? (targetLive?.dischargedDate || src.dischargedDate || effLastSeen) : null,
      isCluster: Boolean(targetLive?.isCluster || src.isCluster),
      checkinCount: Math.min(10000, Math.max(1, (targetLive?.checkinCount || 0) + (src.checkinCount || srcCheckins.length || 1))),
      latestCheckin: mergedLatest,
      lastShiftChecked: mergedLastShift,
      updatedAt: nowIso,
      updatedBy: state.profile.email
    };

    const ops = [{ ref: doc(db, "patients", targetId), data: targetDoc }];

    for (const c of srcCheckins) {
      ops.push({
        ref: doc(db, "patients", targetId, "checkins", c.id),
        data: {
          ...c.data,
          id: c.id,
          createdBy: c.data?.createdBy || state.profile.email,
          updatedAt: nowIso
        }
      });
    }

    for (const rep of state.dailyReports) {
      if (!rep?.entries?.[sourceId]) continue;
      const nextEntries = { ...rep.entries };
      const oldEnt = nextEntries[sourceId];
      const existingTargetEnt = nextEntries[targetId] || null;
      delete nextEntries[sourceId];
      nextEntries[targetId] = {
        ...(existingTargetEnt || {}),
        ...oldEnt,
        patientId: targetId,
        name,
        divisi,
        pagi: existingTargetEnt?.pagi || oldEnt.pagi || null,
        malam: existingTargetEnt?.malam || oldEnt.malam || null,
        shifts: Array.from(new Set([...(existingTargetEnt?.shifts || []), ...(oldEnt.shifts || [])])),
        ...(rep.date === viewIso ? { hariKe: hariKeInput } : {})
      };
      if (!nextEntries[targetId].pagi) delete nextEntries[targetId].pagi;
      if (!nextEntries[targetId].malam) delete nextEntries[targetId].malam;

      ops.push({
        ref: doc(db, "dailyReports", rep.date),
        data: {
          date: rep.date,
          day: rep.day || parseInt(rep.date.slice(8, 10), 10),
          totalSakit: Object.keys(nextEntries).length,
          shifts: rep.shifts || ["Pagi"],
          entries: nextEntries,
          updatedAt: nowIso,
          updatedBy: state.profile.email
        }
      });
    }

    // Also migrate any IMT records referencing sourceId -> targetId so no orphaned relations remain!
    try {
      const imtSnap = await getDocs(collection(db, "imtRecords"));
      imtSnap.forEach(d => {
        const imtData = d.data();
        if (imtData?.patientId === sourceId) {
          ops.push({
            ref: d.ref,
            data: { ...imtData, patientId: targetId, patientName: name, updatedAt: nowIso, updatedBy: state.profile.email }
          });
        }
      });
    } catch (imtErr) {
      console.warn("IMT relation sync skipped:", imtErr?.message);
    }

    if (isAdmin()) {
      for (const c of srcCheckins) {
        ops.push({ type: "delete", ref: doc(db, "patients", sourceId, "checkins", c.id) });
      }
      ops.push({ type: "delete", ref: doc(db, "patients", sourceId) });
    } else {
      ops.push({
        ref: doc(db, "patients", sourceId),
        data: {
          status: "sembuh",
          triage: "sembuh",
          dischargedDate: viewIso,
          updatedAt: nowIso,
          updatedBy: state.profile.email
        },
        merge: true
      });
    }

    await commitOpsInBatches(ops, 400);
    writeAuditLog({
      entity: "patient",
      docId: `${sourceId}->${targetId}`,
      action: "migrate",
      summary: `Migrasi & gabungkan RM ${src.name} (${sourceId}) → ${name} (${targetId})`,
      before: { sourceId, name: src.name, checkins: srcCheckins.length },
      after: { targetId, name, pondokRole, divisi }
    });
    if (state.selectedCpptId === sourceId) state.selectedCpptId = targetId;
    closeModal("modalEditPatientIdentity");
    showToast(`✅ Berhasil dipindahkan ke Rekam Medis resmi: ${name} (${targetId})!`);
  } catch (err) {
    console.error("Edit patient identity error:", err);
    showToast("❌ Gagal mengubah identitas pasien: " + err.message);
  } finally {
    btn.disabled = false;
  }
}

function openNewPatientModal() {
  if (!canWriteClinical()) return;
  syncClockDateIfRolledOver();
  document.getElementById("newPatientForm").reset();
  const linkEl = document.getElementById("npLinkedRmId");
  if (linkEl) linkEl.value = "";
  const lkEl = document.getElementById("npRmLookup");
  if (lkEl) lkEl.value = "";
  const resEl = document.getElementById("npRmResults");
  if (resEl) { resEl.classList.add("hidden"); resEl.innerHTML = ""; }
  const hintEl = document.getElementById("npRmHint");
  if (hintEl) hintEl.textContent = "Atau ketik manual di bawah jika pasien belum ada di direktori Ponpes.";
  const targetIso = state.viewDateIso || getLocalTodayIso();
  const cdEl = document.getElementById("npCheckDate");
  if (cdEl) cdEl.value = targetIso;
  const sdEl = document.getElementById("npStartDate");
  if (sdEl) sdEl.value = targetIso;
  const shEl = document.getElementById("npShift");
  if (shEl) shEl.value = state.currentShift || "Pagi";
  const metaEl = document.getElementById("npTargetMeta");
  if (metaEl) metaEl.textContent = `Default tanggal cek: ${formatDateId(targetIso)} (bisa diubah di bawah) • Langsung tercentang di Shift & masuk Laporan WA`;
  onNewPatientGroupChange();
  document.getElementById("modalNewPatient").classList.remove("hidden");
}

function searchNewPatientRm(rawQuery) {
  const q = String(rawQuery || "").trim().toLowerCase();
  const resEl = document.getElementById("npRmResults");
  if (!resEl) return;
  if (!q) {
    resEl.classList.add("hidden");
    resEl.innerHTML = "";
    return;
  }
  const allRm = getAllRekamMedisPatients();
  const hits = allRm.filter(p => {
    const b = p.biodata || {};
    const aliasesStr = (p._aliasNames || []).join(" ");
    const hay = `${p.id || ""} ${p.name || ""} ${p._sickName || ""} ${aliasesStr} ${b.namaLengkap || ""} ${b.nik || ""} ${b.waliNama || ""} ${p.divisi || ""}`.toLowerCase();
    return hay.includes(q);
  }).slice(0, 8);
  resEl.classList.remove("hidden");
  if (!hits.length) {
    resEl.innerHTML = `<div class="muted-sm" style="padding:7px 10px;">Belum ada di direktori — silakan isi manual di bawah.</div>`;
    return;
  }
  resEl.innerHTML = hits.map(p => `
    <button type="button" class="rm-res-item" onclick="app.pickNewPatientRm('${esc(p.id)}')">
      <div>
        <strong>${esc(p.name)}</strong>${(p._aliasNames && p._aliasNames.length) ? ` <span class="muted-sm" style="font-size:11px;">(${esc(p._aliasNames[0])})</span>` : ""} <span class="mono muted-sm" style="font-size:11px;">(${esc(p.id)})</span>
        <div class="muted-sm">${esc(inferPondokRole(p))} • ${esc(p.divisi || "Umum")}${p.biodata?.nik ? ` • NIK ${esc(p.biodata.nik)}` : ""}</div>
      </div>
      <span class="pill pill-hijau">Pilih</span>
    </button>
  `).join("");
}

function pickNewPatientRm(patientId) {
  const p = findPatientAnywhere(patientId);
  if (!p) return;
  const linkEl = document.getElementById("npLinkedRmId");
  if (linkEl) linkEl.value = p.id;
  document.getElementById("npName").value = p.name || "";
  const roleVal = inferStatusPeran(p);
  const grpEl = document.getElementById("npGroup");
  if (grpEl && Array.from(grpEl.options).some(o => o.value === roleVal)) grpEl.value = roleVal;
  document.getElementById("npGender").value = inferPatientGender(p);
  document.getElementById("npRoleType").value = inferPatientRole(p);
  const divEl = document.getElementById("npDivisi");
  const mappedDiv = inferPeranDivisi(p);
  if (divEl) divEl.value = (mappedDiv && Array.from(divEl.options).some(o => o.value === mappedDiv)) ? mappedDiv : "";
  const resEl = document.getElementById("npRmResults");
  if (resEl) { resEl.classList.add("hidden"); resEl.innerHTML = ""; }
  const lkEl = document.getElementById("npRmLookup");
  if (lkEl) lkEl.value = `${p.name} (${p.id})`;
  const hintEl = document.getElementById("npRmHint");
  if (hintEl) hintEl.innerHTML = `✅ Terhubung ke <strong>No. RM ${esc(p.id)}</strong>${p.biodata?.nik ? ` (NIK ${esc(p.biodata.nik)})` : ""} — seluruh biodata otomatis ikut tersimpan!`;
}

function openNewPatientFromRm(patientId) {
  openNewPatientModal();
  pickNewPatientRm(patientId);
}

async function submitNewPatient(e) {
  e.preventDefault();
  if (!canWriteClinical()) return;
  const btn = document.getElementById("btnSubmitNewPatient");
  btn.disabled = true;

  try {
    const linkedRmId = (document.getElementById("npLinkedRmId")?.value || "").trim();
    const linkedRec = linkedRmId ? findPatientAnywhere(linkedRmId) : null;
    const name = document.getElementById("npName").value.trim().slice(0, 100);
    const group = document.getElementById("npGroup").value;
    const gender = document.getElementById("npGender")?.value || inferPatientGender({ name, group });
    const roleType = document.getElementById("npRoleType")?.value || inferPatientRole({ name, group });
    const divisi = document.getElementById("npDivisi").value.trim().slice(0, 80);
    const checkDateRaw = document.getElementById("npCheckDate")?.value || "";
    const targetIso = /^\d{4}-\d{2}-\d{2}$/.test(checkDateRaw) ? checkDateRaw : (state.viewDateIso || getLocalTodayIso());
    const shiftVal = document.getElementById("npShift")?.value || state.currentShift || "Pagi";
    const startDateRaw = document.getElementById("npStartDate")?.value || targetIso;
    const onsetIso = /^\d{4}-\d{2}-\d{2}$/.test(startDateRaw) && startDateRaw <= targetIso ? startDateRaw : targetIso;
    const autoHariKe = Math.max(1, Math.min(3650, daysBetween(onsetIso, targetIso) + 1));
    const keluhan = (cleanMedicalText(document.getElementById("npKeluhan").value.trim()) || "-").slice(0, 500);
    const suhuRaw = parseOptDecimal(document.getElementById("npSuhu").value);
    const suhu = suhuRaw != null && Number.isFinite(suhuRaw) ? Math.round(suhuRaw * 10) / 10 : suhuRaw;
    const nadi = parseOptInt(document.getElementById("npNadi").value);
    const sistolik = parseOptInt(document.getElementById("npSistolik").value);
    const diastolik = parseOptInt(document.getElementById("npDiastolik").value);
    validateClinicalVitals({ suhu, sistolik, diastolik, nadi });
    const penanganan = (cleanMedicalText(document.getElementById("npPenanganan").value.trim()) || "-").slice(0, 500);

    const id = linkedRec ? linkedRec.id : generateUniquePatientId(targetIso);
    const cid = `${targetIso}_${shiftVal}`;
    const timeStr = nowTimeStr();
    const ttvVerified = Boolean(suhu != null || sistolik != null || nadi != null);
    const ews = computeEwsNews2({ suhu, sistolik, diastolik, nadi, kesadaran: "Sadar" });
    const tindakanTags = inferTindakanTags(penanganan);
    const perkembangan = autoHariKe === 1
      ? "Admisi baru (Hari ke-1)"
      : `Admisi baru (mulai sakit ${formatDateId(onsetIso)}, Hari ke-${autoHariKe})`;

    const check = {
      id: cid,
      date: targetIso,
      shift: shiftVal,
      time: timeStr,
      petugas: state.profile.name.slice(0, 100),
      hariKe: autoHariKe,
      keluhan,
      penanganan,
      keterangan: `${autoHariKe} hari (otomatis sejak ${formatDateId(onsetIso)})`,
      hasilBerobat: "",
      perkembangan,
      catatan: "",
      locationNote: "",
      suhu, sistolik, diastolik, nadi, rr: null, spo2: null, asamUrat: null,
      kesadaran: "Sadar",
      nyeri: null,
      ewsScore: ews.score,
      tindakanTags,
      ttvVerified,
      createdBy: state.profile.email,
      updatedAt: new Date().toISOString()
    };

    const flags = computeFlagsFromCheckin(check, keluhan, autoHariKe);
    const triage = (ews.level === "merah" || flags.some(f => /Takikardia|Hipotensi|Demam Tinggi|Mimisan|Napas Berat/i.test(f))) ? "merah" : "kuning";

    const patientDoc = {
      id,
      key: (linkedRec?.key || canonicalKey(name, group, divisi) || name.toLowerCase().replace(/[^a-z0-9]/g, "_")).slice(0, 100),
      name,
      group,
      pondokRole: group,
      divisi,
      gender,
      roleType,
      ...(linkedRec?.alergi ? { alergi: linkedRec.alergi } : {}),
      ...(linkedRec?.riwayatKronis ? { riwayatKronis: linkedRec.riwayatKronis } : {}),
      ...(linkedRec?.pantangan ? { pantangan: linkedRec.pantangan } : {}),
      ...(linkedRec?.golDarah ? { golDarah: linkedRec.golDarah } : {}),
      ...(linkedRec?.biodata ? { biodata: linkedRec.biodata } : {}),
      firstSeen: (linkedRec?.firstSeen && linkedRec.firstSeen.length === 10 && !linkedRec._fromMasyarakatRm) ? linkedRec.firstSeen : onsetIso,
      lastSeen: targetIso,
      triage,
      status: "aktif",
      trend: "stabil",
      flags: flags.slice(0, 20),
      currentHariKe: autoHariKe,
      dischargedDate: null,
      isCluster: flags.some(f => /Klaster|Mimisan/i.test(f)),
      checkinCount: (linkedRec?.checkinCount || 0) + 1,
      latestCheckin: check,
      lastShiftChecked: {
        date: targetIso,
        shift: shiftVal,
        time: timeStr,
        petugas: state.profile.name,
        ttvVerified
      },
      updatedAt: new Date().toISOString(),
      updatedBy: state.profile.email
    };

    const existingDay = state.dailyReports.find(d => d.date === targetIso);
    const mergedEntries = { ...(existingDay?.entries || {}) };
    const prevEntry = mergedEntries[id] || {};
    const prevEntryShifts = prevEntry.shifts || [];
    const shiftSnap = {
      keluhan,
      penanganan,
      perkembangan,
      catatan: "",
      hasilBerobat: "",
      locationNote: "",
      suhu, sistolik, diastolik, nadi, rr: null, spo2: null,
      kesadaran: "Sadar",
      nyeri: null,
      ewsScore: ews.score,
      tindakanTags,
      time: timeStr,
      petugas: state.profile.name.slice(0, 80)
    };
    const nextNewEntry = {
      ...prevEntry,
      patientId: id,
      name,
      divisi,
      keluhan: keluhan.slice(0, 140),
      penanganan: penanganan.slice(0, 140),
      hasilBerobat: prevEntry.hasilBerobat || "",
      hariKe: autoHariKe,
      suhu: suhu ?? prevEntry.suhu ?? null,
      shifts: Array.from(new Set([...prevEntryShifts, shiftVal])),
      ...(shiftVal === "Pagi" ? { pagi: shiftSnap } : { malam: shiftSnap })
    };
    const newTotalCount = Object.keys({ ...(existingDay?.entries || {}), [id]: nextNewEntry }).length;
    const mergedShifts = Array.from(new Set([...(existingDay?.shifts || []), shiftVal]));

    const existingLiveDoc = state.patients.find(x => x.id === id) || null;
    const batch = writeBatch(db);
    if (existingLiveDoc) {
      // Partial merge so existing biodata/alergi/firstSeen are NEVER clobbered by another phone!
      const { firstSeen: _fs, biodata: _bio, alergi: _al, riwayatKronis: _rk, pantangan: _pt, golDarah: _gd, ...mergeSafeDoc } = patientDoc;
      batch.set(doc(db, "patients", id), mergeSafeDoc, { merge: true });
    } else {
      batch.set(doc(db, "patients", id), patientDoc);
    }
    batch.set(doc(db, "patients", id, "checkins", cid), check);
    batch.set(doc(db, "dailyReports", targetIso), {
      date: targetIso,
      day: parseInt(targetIso.slice(8, 10), 10),
      totalSakit: newTotalCount,
      shifts: mergedShifts,
      entries: { [id]: nextNewEntry },
      updatedAt: new Date().toISOString()
    }, { merge: true });

    // If onsetIso is 1..3 days before targetIso (e.g. entered on 15 Des with Mulai Sakit = 14 Des),
    // automatically backfill dailyReports[onsetIso..targetIso-1] so Tab Raker daily chart reflects 14 Des accurately!
    const backfillDays = daysBetween(onsetIso, targetIso);
    if (backfillDays >= 1 && backfillDays <= 3) {
      for (let dOff = 0; dOff < backfillDays; dOff++) {
        const bfIso = addDaysIso(onsetIso, dOff);
        const bfDay = state.dailyReports.find(d => d.date === bfIso);
        if (bfDay?.entries?.[id]) continue;
        const bfEntry = {
          patientId: id,
          name,
          divisi,
          keluhan: keluhan.slice(0, 140),
          penanganan: penanganan.slice(0, 140),
          hariKe: dOff + 1,
          suhu: null,
          shifts: [shiftVal]
        };
        const bfTotal = Object.keys({ ...(bfDay?.entries || {}), [id]: bfEntry }).length;
        const bfShifts = Array.from(new Set([...(bfDay?.shifts || []), shiftVal]));
        batch.set(doc(db, "dailyReports", bfIso), {
          date: bfIso,
          day: parseInt(bfIso.slice(8, 10), 10),
          totalSakit: bfTotal,
          shifts: bfShifts,
          entries: { [id]: bfEntry },
          updatedAt: new Date().toISOString()
        }, { merge: true });
      }
    }

    await batch.commit();
    state.viewDateIso = targetIso;

    closeModal("modalNewPatient");
    showToast(`✅ ${name} (${id}) terdaftar & tercentang di Shift ${shiftVal} (${formatDateId(targetIso)})!`);
  } catch (err) {
    console.error("New patient error:", err);
    showToast("❌ Gagal mendaftarkan pasien: " + err.message);
  } finally {
    btn.disabled = false;
  }
}

async function deletePatientRecord(patientId) {
  if (!isAdmin()) return;
  const p = state.patients.find(x => x.id === patientId);
  if (!p) {
    showToast("ℹ️ Data arsip bawaan tidak perlu dihapus — hanya data duplikat Cloud yang bisa dihapus.");
    return;
  }
  const ok = confirm(`Hapus permanen data Rekam Medis Cloud untuk "${p.name}" (${p.id}) beserta riwayat cek Cloud-nya?\n\nTindakan ini tidak dapat dibatalkan.`);
  if (!ok) return;
  try {
    // 1. Delete checkins subcollection docs
    const checkSnap = await getDocs(collection(db, "patients", patientId, "checkins"));
    const ops = [];
    checkSnap.forEach(d => ops.push({ type: "delete", ref: d.ref }));
    // 2. Delete main patient document
    ops.push({ type: "delete", ref: doc(db, "patients", patientId) });
    // 3. Remove from Cloud dailyReports entries where present
    const nowIso = new Date().toISOString();
    for (const day of state.dailyReports) {
      if (day?.entries && day.entries[patientId]) {
        const nextEntries = { ...day.entries };
        delete nextEntries[patientId];
        ops.push({
          ref: doc(db, "dailyReports", day.date),
          data: {
            date: day.date,
            day: day.day || parseInt(day.date.slice(8, 10), 10),
            totalSakit: Object.keys(nextEntries).length,
            shifts: day.shifts || [],
            entries: nextEntries,
            updatedAt: nowIso
          }
        });
      }
    }
    // 4. Unlink any IMT records pointing to this deleted patientId (preserve IMT history without broken link)
    try {
      const imtSnap = await getDocs(collection(db, "imtRecords"));
      imtSnap.forEach(d => {
        const imtData = d.data();
        if (imtData?.patientId === patientId) {
          ops.push({
            ref: d.ref,
            data: { ...imtData, patientId: "", updatedAt: nowIso, updatedBy: state.profile.email }
          });
        }
      });
    } catch (imtErr) {
      console.warn("IMT unlink skipped:", imtErr?.message);
    }
    await commitOpsInBatches(ops, 400);
    writeAuditLog({
      entity: "patient",
      docId: patientId,
      action: "delete",
      summary: `Hapus permanen RM Cloud "${p.name}" (${patientId})`,
      before: { id: p.id, name: p.name, divisi: p.divisi, firstSeen: p.firstSeen, lastSeen: p.lastSeen },
      after: null
    });
    if (state.selectedCpptId === patientId) {
      state.selectedCpptId = null;
    }
    showToast(`🗑️ Data RM "${p.name}" (${patientId}) berhasil dihapus dari Cloud!`);
    refreshAll();
  } catch (err) {
    console.error("Delete patient error:", err);
    showToast("❌ Gagal menghapus data RM: " + err.message);
  }
}

async function reactivatePatient(patientId) {
  if (!canWriteClinical() || _inFlightOps.has(`reactivate:${patientId}`)) return;
  const p = state.patients.find(x => x.id === patientId);
  if (!p) return;
  _inFlightOps.add(`reactivate:${patientId}`);
  try {
    await setDoc(doc(db, "patients", p.id), {
      status: "aktif",
      triage: "kuning",
      dischargedDate: null,
      updatedAt: new Date().toISOString(),
      updatedBy: state.profile.email
    }, { merge: true });
    writeAuditLog({
      entity: "patient",
      docId: p.id,
      action: "update",
      summary: `Aktifkan kembali pasien ${p.name} ke daftar pantauan`,
      before: { status: p.status },
      after: { status: "aktif" }
    });
    showToast(`🔄 ${p.name} diaktifkan kembali ke daftar pantauan Tab Hari Ini!`);
  } catch (err) {
    console.error("Reactivate error:", err);
    showToast("❌ Gagal mengaktifkan kembali: " + err.message);
  } finally {
    _inFlightOps.delete(`reactivate:${patientId}`);
  }
}

function openDischargeModal(patientId) {
  if (!canWriteClinical()) return;
  const p = state.patients.find(x => x.id === patientId);
  if (!p) return;
  const targetIso = state.viewDateIso || state.todayIso;
  document.getElementById("dcPatientId").value = p.id;
  document.getElementById("dcPatientName").textContent = `${p.name} • ${p.divisi} (Hari ke-${getEffectiveHariKeForDate(p, targetIso)})`;
  const dcDateEl = document.getElementById("dcDate");
  if (dcDateEl) dcDateEl.value = targetIso;
  document.getElementById("dcNote").value = "";
  document.querySelectorAll('#modalDischarge input[type="checkbox"]').forEach(cb => (cb.checked = false));
  document.getElementById("modalDischarge").classList.remove("hidden");
}

async function submitDischarge(e) {
  e.preventDefault();
  if (!canWriteClinical()) return;
  const btn = document.getElementById("btnSubmitDischarge");
  btn.disabled = true;

  try {
    const pid = document.getElementById("dcPatientId").value;
    const p = state.patients.find(x => x.id === pid);
    if (!p) return;

    const dcDateRaw = document.getElementById("dcDate")?.value || "";
    const targetIso = /^\d{4}-\d{2}-\d{2}$/.test(dcDateRaw) ? dcDateRaw : (state.viewDateIso || state.todayIso);
    const note = (document.getElementById("dcNote").value.trim() || "Memenuhi 3 kriteria sembuh RS, boleh beraktivitas kembali.").slice(0, 350);
    const hariKe = getEffectiveHariKeForDate(p, targetIso);
    const cid = `${targetIso}_${state.currentShift}_DISCHARGE`;
    const timeStr = nowTimeStr();

    const dcCheck = {
      id: cid,
      date: targetIso,
      shift: state.currentShift,
      time: timeStr,
      petugas: state.profile.name.slice(0, 100),
      hariKe,
      keluhan: "Tidak ada keluhan (Sembuh)",
      penanganan: "Discharge / Selesai Pantauan",
      keterangan: "Sembuh",
      hasilBerobat: p.latestCheckin?.hasilBerobat || "",
      perkembangan: `✅ SEMBUH (DISCHARGE): ${note}`,
      catatan: "",
      locationNote: "",
      suhu: null, sistolik: null, diastolik: null, nadi: null, rr: null, spo2: null, asamUrat: null,
      ttvVerified: true,
      createdBy: state.profile.email,
      updatedAt: new Date().toISOString()
    };

    const nowIso = new Date().toISOString();
    const batch = writeBatch(db);
    batch.set(doc(db, "patients", p.id, "checkins", cid), dcCheck);
    batch.set(doc(db, "patients", p.id), {
      lastSeen: targetIso,
      triage: "sembuh",
      status: "sembuh",
      trend: "membaik",
      flags: [],
      currentHariKe: hariKe,
      dischargedDate: targetIso,
      isCluster: false,
      checkinCount: (p.checkinCount || 0) + 1,
      latestCheckin: dcCheck,
      lastShiftChecked: {
        date: targetIso,
        shift: state.currentShift,
        time: timeStr,
        petugas: state.profile.name,
        ttvVerified: true
      },
      updatedAt: nowIso,
      updatedBy: state.profile.email
    }, { merge: true });

    // Also discharge any deduplicated twin Cloud docs (_dupIds) so discharged patients NEVER reappear as zombie active cards!
    const unified = getUnifiedLivePatients().patients.find(u => u.id === p.id || (u._dupIds || []).includes(p.id));
    const extraDupIds = (unified?._dupIds || []).filter(did => did !== p.id);
    for (const dupId of extraDupIds) {
      const dupP = state.patients.find(x => x.id === dupId);
      if (dupP && dupP.status !== "sembuh") {
        batch.set(doc(db, "patients", dupId), {
          lastSeen: targetIso,
          triage: "sembuh",
          status: "sembuh",
          trend: "membaik",
          flags: [],
          dischargedDate: targetIso,
          isCluster: false,
          updatedAt: nowIso,
          updatedBy: state.profile.email
        }, { merge: true });
      }
    }
    await batch.commit();
    writeAuditLog({
      entity: "patient",
      docId: p.id,
      action: "discharge",
      summary: `Nyatakan SEMBUH: ${p.name} (${targetIso}, Hr-${hariKe}${extraDupIds.length ? `, +${extraDupIds.length} duplikat ditutup` : ""})`,
      before: { status: p.status, triage: p.triage },
      after: { status: "sembuh", dischargedDate: targetIso, note }
    });

    closeModal("modalDischarge");
    showToast(`🎉 Alhamdulillah! ${p.name} dinyatakan SEMBUH.`);
  } catch (err) {
    console.error("Discharge error:", err);
    showToast("❌ Gagal memproses sembuh: " + err.message);
  } finally {
    btn.disabled = false;
  }
}

// ==================== ADMIN: MANAGE ALLOWED GOOGLE USERS & MASTER POLI ====================
function openStaffModal() {
  document.getElementById("profileNameText").textContent = state.profile?.name || "-";
  document.getElementById("profileEmailMeta").textContent = state.profile?.email || "-";
  const roleDesc = {
    admin: "🛡️ Admin GSM (Akses Penuh + Semua Stasiun Poli)",
    petugas: "🩺 Petugas GSM (Input Cek Harian & Pasien)",
    pimpinan: "👔 Pengawas / Wakil Pengasuh (Mode Pantau Saja)"
  }[state.profile?.role] || "";
  const clinLabels = normalizeClinicalRoles(state.profile?.clinicalRoles)
    .map(id => {
      const m = getClinicalRoleMeta(id);
      return m ? `${m.icon} ${m.short}` : id;
    });
  document.getElementById("profileRoleText").textContent = clinLabels.length
    ? `${roleDesc} • Klinis: ${clinLabels.join(", ")}`
    : roleDesc;
  document.getElementById("auditLogStaffSection")?.classList.toggle("hidden", !isFinanceOrAuditViewer());
  document.getElementById("adminStaffSection").classList.toggle("hidden", !isAdmin());
  if (isAdmin()) {
    cancelEditAllowedUser();
    resetMasterPoliForm();
    renderAllowedUsersList();
    renderMasterPoliList();
    const metaEl = document.getElementById("privateArchiveStatusMeta");
    if (metaEl) {
      const s = state.privateArchivesLoaded || {};
      const ok = Boolean(s.masyarakatRm && s.archive2026Patients && s.archive2026Daily && s.imtArchive2026);
      metaEl.innerHTML = ok
        ? `<span style="color:#059669;font-weight:700;">✅ Cloud Privat Aktif: ${s.masyarakatRm} RM/NIK • ${s.archive2026Patients} pasien 2026 • ${s.imtArchive2026} IMT</span>`
        : `<span style="color:#B45309;font-weight:600;">⚠️ Belum dimigrasi ke Cloud Privat — klik tombol di bawah untuk mengunci 4 arsip dari akses publik.</span>`;
    }
  }
  document.getElementById("modalStaff").classList.remove("hidden");
}

function getSelectedClinicalRolesFromForm() {
  return normalizeClinicalRoles(
    Array.from(document.querySelectorAll('input[name="auClinRole"]:checked')).map(el => el.value)
  );
}

function setClinicalRolesInForm(roles = []) {
  const set = new Set(normalizeClinicalRoles(roles));
  document.querySelectorAll('input[name="auClinRole"]').forEach(el => {
    el.checked = set.has(el.value);
  });
}

function editAllowedUser(email) {
  if (!isAdmin()) return;
  const u = state.allowedUsers.find(x => x.email === email);
  if (!u) return;
  const emailEl = document.getElementById("auEmail");
  document.getElementById("auEditingEmail").value = u.email;
  if (emailEl) {
    emailEl.value = u.email;
    emailEl.readOnly = true;
  }
  document.getElementById("auName").value = u.name || "";
  document.getElementById("auRole").value = u.role || "petugas";
  document.getElementById("auNikNakes").value = u.nikNakes || "";
  document.getElementById("auIhsPractitionerId").value = u.ihsPractitionerId || "";
  setClinicalRolesInForm(u.clinicalRoles || []);
  const btnSub = document.getElementById("btnAuSubmit");
  if (btnSub) btnSub.textContent = "💾 Simpan Perubahan User";
  document.getElementById("btnAuCancelEdit")?.classList.remove("hidden");
  document.getElementById("auName")?.focus();
}

function cancelEditAllowedUser() {
  const editEl = document.getElementById("auEditingEmail");
  if (editEl) editEl.value = "";
  const emailEl = document.getElementById("auEmail");
  if (emailEl) {
    emailEl.value = "";
    emailEl.readOnly = false;
  }
  const nameEl = document.getElementById("auName");
  if (nameEl) nameEl.value = "";
  const roleEl = document.getElementById("auRole");
  if (roleEl) roleEl.value = "petugas";
  const nikEl = document.getElementById("auNikNakes");
  if (nikEl) nikEl.value = "";
  const ihsEl = document.getElementById("auIhsPractitionerId");
  if (ihsEl) ihsEl.value = "";
  setClinicalRolesInForm([]);
  const btnSub = document.getElementById("btnAuSubmit");
  if (btnSub) btnSub.textContent = "+ Tambah / Simpan Akses";
  document.getElementById("btnAuCancelEdit")?.classList.add("hidden");
}

function renderAllowedUsersList() {
  const el = document.getElementById("allowedUsersList");
  if (!el) return;
  if (!state.allowedUsers.length) {
    el.innerHTML = `<div class="muted-sm">Belum ada akun terdaftar selain Admin utama.</div>`;
    return;
  }
  el.innerHTML = state.allowedUsers.map(u => {
    const badge = { admin: "🛡️ Admin", petugas: "🩺 Petugas", pimpinan: "👔 Pengawas" }[u.role] || u.role;
    const isSelf = u.email === BOOTSTRAP_ADMIN_EMAIL.toLowerCase();
    const clinRoles = normalizeClinicalRoles(u.clinicalRoles);
    const clinHtml = clinRoles.length
      ? `<div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:4px;">${clinRoles.map(id => {
          const m = getClinicalRoleMeta(id);
          return `<span class="badge-soft" style="font-size:10.5px;padding:2px 6px;">${m ? `${m.icon} ${esc(m.short)}` : esc(id)}</span>`;
        }).join("")}</div>`
      : `<div class="muted-sm" style="font-size:10.5px;margin-top:2px;">Peran klinis: ${u.role === "admin" ? "Semua Stasiun (Admin)" : "Default (belum dikhususkan)"}</div>`;
    const nakesMeta = [u.nikNakes ? `NIK: ${esc(u.nikNakes)}` : "", u.ihsPractitionerId ? `ID Nakes GSM: ${esc(u.ihsPractitionerId)}` : ""].filter(Boolean).join(" • ");
    return `
      <div class="au-row" style="align-items:flex-start;">
        <div style="min-width:0;flex:1;">
          <strong>${esc(u.name)}</strong> <span class="pill pill-hari">${badge}</span>
          <div class="muted-sm mono" style="font-size:11px;">${esc(u.email)}</div>
          ${clinHtml}
          ${nakesMeta ? `<div class="muted-sm mono" style="font-size:10.5px;margin-top:2px;color:#0F766E;">${nakesMeta}</div>` : ""}
        </div>
        <div style="display:flex;gap:6px;align-items:center;flex-shrink:0;">
          <button type="button" class="btn-secondary" style="padding:4px 8px;font-size:11px;" onclick="app.editAllowedUser('${esc(u.email)}')">✏️ Edit</button>
          ${isSelf ? `<span class="muted-sm" style="font-size:11px;">Utama</span>` : `<button type="button" class="au-del" onclick="app.removeAllowedUser('${esc(u.email)}')">Hapus</button>`}
        </div>
      </div>
    `;
  }).join("");
}

async function addAllowedUser(e) {
  e.preventDefault();
  if (!isAdmin()) return;
  const editingEmail = (document.getElementById("auEditingEmail")?.value || "").trim().toLowerCase();
  const email = (editingEmail || document.getElementById("auEmail").value).trim().toLowerCase();
  const name = document.getElementById("auName").value.trim().slice(0, 100);
  const role = document.getElementById("auRole").value;
  const nikNakes = cleanNik16(document.getElementById("auNikNakes")?.value || "");
  const ihsPractitionerId = (document.getElementById("auIhsPractitionerId")?.value || "").trim().slice(0, 64);
  const clinicalRoles = getSelectedClinicalRolesFromForm();
  if (!email || !name) return;
  if (nikNakes && nikNakes.length !== 16) {
    showToast("⚠️ NIK Nakes harus tepat 16 digit (atau kosongkan).");
    return;
  }

  const existing = state.allowedUsers.find(x => x.email === email);
  const nowIso = new Date().toISOString();
  const finalRole = email === BOOTSTRAP_ADMIN_EMAIL.toLowerCase() ? "admin" : role;

  try {
    await setDoc(doc(db, "allowedUsers", email), {
      email,
      name,
      role: finalRole,
      active: true,
      addedAt: existing?.addedAt || nowIso,
      addedBy: existing?.addedBy || state.profile.email,
      clinicalRoles,
      nikNakes,
      ihsPractitionerId,
      updatedAt: nowIso,
      updatedBy: state.profile.email
    });
    if (email === state.profile?.email) {
      state.profile.clinicalRoles = clinicalRoles;
      state.profile.nikNakes = nikNakes;
      state.profile.ihsPractitionerId = ihsPractitionerId;
    }
    writeAuditLog({
      entity: "allowedUser",
      docId: email,
      action: existing ? "update" : "create",
      summary: `${existing ? "Update" : "Tambah"} akses ${name} (${finalRole}) • klinis: ${clinicalRoles.join(",") || "-"}`,
      after: { role: finalRole, clinicalRoles, hasNikNakes: Boolean(nikNakes), hasIhs: Boolean(ihsPractitionerId) }
    });
    cancelEditAllowedUser();
    showToast(`✅ Akses & peran klinis ${name} tersimpan!`);
  } catch (err) {
    showToast("❌ Gagal menyimpan akses: " + err.message);
  }
}

async function removeAllowedUser(email) {
  if (!isAdmin() || email === BOOTSTRAP_ADMIN_EMAIL.toLowerCase()) return;
  if (!confirm(`Hapus akses untuk ${email}?`)) return;
  try {
    await deleteDoc(doc(db, "allowedUsers", email));
    writeAuditLog({
      entity: "allowedUser",
      docId: email,
      action: "delete",
      summary: `Cabut akses pengguna ${email}`
    });
    showToast(`🗑️ Akses ${email} dicabut`);
  } catch (err) {
    showToast("❌ Gagal menghapus akses: " + err.message);
  }
}

// ==================== ADMIN: MASTER POLI / UNIT LAYANAN (e-PUSKESMAS) ====================
function renderMasterPoliList() {
  const el = document.getElementById("masterPoliList");
  const metaEl = document.getElementById("masterPoliCountMeta");
  const list = state.masterPoli || [];
  const activeCount = list.filter(p => p.active).length;
  if (metaEl) {
    metaEl.textContent = list.length
      ? `${list.length} poli terdaftar (${activeCount} aktif di Loket)`
      : "Belum ada Master Poli di Cloud — klik 'Muat 8 Poli Default' untuk inisialisasi cepat.";
  }
  if (!el) return;
  if (!list.length) {
    el.innerHTML = `<div class="muted-sm" style="padding:8px 0;">Belum ada poli di Cloud. Klik <strong>✨ Muat 8 Poli Default</strong> di atas.</div>`;
    return;
  }
  el.innerHTML = list.map(p => `
    <div class="au-row poli-row ${p.active ? "" : "is-inactive"}">
      <div style="min-width:0;flex:1;">
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
          <span class="badge-soft mono" style="font-size:11px;font-weight:800;">${esc(p.prefix)}-001</span>
          <strong>${esc(p.name)}</strong>
          <span class="pill pill-hari" style="font-size:10.5px;">${esc(p.code)}</span>
          <span class="badge-soft" style="font-size:10.5px;${p.active ? "background:#ECFDF5;color:#065F46;" : "background:#FEF2F2;color:#991B1B;"}">${p.active ? "Aktif" : "Nonaktif"}</span>
        </div>
        <div class="muted-sm" style="font-size:11px;margin-top:2px;">
          #${Number(p.order) || 0} • ${esc(p.category || "Medis")}${p.locationIhsId ? ` • Ruangan: <span class="mono">${esc(p.locationIhsId)}</span>` : ""}
        </div>
        ${p.description ? `<div class="muted-sm" style="font-size:11px;">${esc(p.description)}</div>` : ""}
      </div>
      <div style="display:flex;gap:5px;flex-shrink:0;align-items:center;">
        <button type="button" class="btn-secondary" style="padding:4px 8px;font-size:11px;" onclick="app.editMasterPoli('${esc(p.id)}')">✏️</button>
        <button type="button" class="btn-secondary" style="padding:4px 8px;font-size:11px;" onclick="app.toggleMasterPoliActive('${esc(p.id)}')" title="${p.active ? "Nonaktifkan" : "Aktifkan"}">${p.active ? "⏸️" : "▶️"}</button>
        <button type="button" class="au-del" style="padding:4px 8px;font-size:11px;" onclick="app.deleteMasterPoli('${esc(p.id)}')">🗑️</button>
      </div>
    </div>
  `).join("");
}

async function seedDefaultMasterPoli() {
  if (!isAdmin()) return;
  const existingIds = new Set((state.masterPoli || []).map(p => p.id));
  const missing = DEFAULT_MASTER_POLI.filter(p => !existingIds.has(p.id));
  if (!missing.length) {
    showToast("✅ Seluruh 8 Poli default sudah tersedia di Cloud.");
    return;
  }
  const nowIso = new Date().toISOString();
  try {
    const batch = writeBatch(db);
    for (const p of missing) {
      batch.set(doc(db, "masterPoli", p.id), {
        ...p,
        createdBy: state.profile.email,
        updatedAt: nowIso,
        updatedBy: state.profile.email
      });
    }
    await batch.commit();
    writeAuditLog({
      entity: "masterPoli",
      docId: "seed-default-8",
      action: "create",
      summary: `Seed ${missing.length} Poli default e-Puskesmas (${missing.map(x => x.code).join(", ")})`
    });
    showToast(`✅ ${missing.length} Poli default berhasil dimuat ke Cloud!`);
  } catch (err) {
    showToast("❌ Gagal memuat Poli default: " + err.message);
  }
}

function editMasterPoli(id) {
  if (!isAdmin()) return;
  const p = (state.masterPoli || []).find(x => x.id === id);
  if (!p) return;
  document.getElementById("mpPoliId").value = p.id;
  document.getElementById("mpPoliName").value = p.name || "";
  document.getElementById("mpPoliCode").value = p.code || "";
  document.getElementById("mpPoliPrefix").value = p.prefix || "";
  document.getElementById("mpPoliCategory").value = p.category || "Medis";
  document.getElementById("mpPoliOrder").value = Number(p.order) || 1;
  document.getElementById("mpPoliIhsLoc").value = p.locationIhsId || "";
  document.getElementById("mpPoliDesc").value = p.description || "";
  document.getElementById("mpPoliActive").checked = Boolean(p.active);
  const btn = document.getElementById("btnMpSave");
  if (btn) btn.textContent = "💾 Update Poli";
  document.getElementById("btnMpCancelEdit")?.classList.remove("hidden");
  document.getElementById("mpPoliName")?.focus();
}

function resetMasterPoliForm() {
  const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
  setVal("mpPoliId", "");
  setVal("mpPoliName", "");
  setVal("mpPoliCode", "");
  setVal("mpPoliPrefix", "");
  setVal("mpPoliCategory", "Medis");
  setVal("mpPoliOrder", String((state.masterPoli?.length || 0) + 1));
  setVal("mpPoliIhsLoc", "");
  setVal("mpPoliDesc", "");
  const act = document.getElementById("mpPoliActive");
  if (act) act.checked = true;
  const btn = document.getElementById("btnMpSave");
  if (btn) btn.textContent = "+ Simpan Poli";
  document.getElementById("btnMpCancelEdit")?.classList.add("hidden");
}

async function saveMasterPoli(e) {
  e.preventDefault();
  if (!isAdmin()) return;
  const editingId = (document.getElementById("mpPoliId")?.value || "").trim();
  const name = (document.getElementById("mpPoliName")?.value || "").trim().slice(0, 100);
  const code = (document.getElementById("mpPoliCode")?.value || "").trim().toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 20);
  const prefix = (document.getElementById("mpPoliPrefix")?.value || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
  const category = (document.getElementById("mpPoliCategory")?.value || "Medis").trim().slice(0, 40);
  const order = Math.max(0, Math.min(999, parseInt(document.getElementById("mpPoliOrder")?.value, 10) || 1));
  const locationIhsId = (document.getElementById("mpPoliIhsLoc")?.value || "").trim().slice(0, 64);
  const description = (document.getElementById("mpPoliDesc")?.value || "").trim().slice(0, 240);
  const active = Boolean(document.getElementById("mpPoliActive")?.checked);
  if (!name || !code || !prefix) {
    showToast("⚠️ Nama Poli, Kode, dan Prefix wajib diisi.");
    return;
  }
  const poliId = editingId || slugifyPoliId(name);
  const existing = (state.masterPoli || []).find(x => x.id === poliId);
  const nowIso = new Date().toISOString();
  try {
    await setDoc(doc(db, "masterPoli", poliId), {
      id: poliId,
      code,
      name,
      prefix,
      category,
      description,
      active,
      order,
      locationIhsId,
      createdBy: existing?.createdBy || state.profile.email,
      updatedAt: nowIso,
      updatedBy: state.profile.email
    });
    writeAuditLog({
      entity: "masterPoli",
      docId: poliId,
      action: existing ? "update" : "create",
      summary: `${existing ? "Update" : "Tambah"} Master Poli ${name} (${code} / ${prefix})`,
      after: { code, name, prefix, active, order, locationIhsId }
    });
    resetMasterPoliForm();
    showToast(`✅ Master Poli "${name}" tersimpan!`);
  } catch (err) {
    showToast("❌ Gagal menyimpan Poli: " + err.message);
  }
}

async function toggleMasterPoliActive(id) {
  if (!isAdmin()) return;
  const p = (state.masterPoli || []).find(x => x.id === id);
  if (!p) return;
  const nextActive = !p.active;
  try {
    await setDoc(doc(db, "masterPoli", id), {
      ...p,
      id,
      active: nextActive,
      updatedAt: new Date().toISOString(),
      updatedBy: state.profile.email
    });
    showToast(`${nextActive ? "▶️" : "⏸️"} ${p.name} sekarang ${nextActive ? "Aktif" : "Nonaktif"}`);
  } catch (err) {
    showToast("❌ Gagal ubah status Poli: " + err.message);
  }
}

async function deleteMasterPoli(id) {
  if (!isAdmin()) return;
  const p = (state.masterPoli || []).find(x => x.id === id);
  if (!p) return;
  if (!confirm(`Hapus Master Poli "${p.name}" (${p.code})?\nTip: Jika hanya ingin menyembunyikan dari Loket, cukup klik tombol Nonaktifkan (⏸️).`)) return;
  try {
    await deleteDoc(doc(db, "masterPoli", id));
    writeAuditLog({
      entity: "masterPoli",
      docId: id,
      action: "delete",
      summary: `Hapus Master Poli ${p.name} (${p.code})`
    });
    showToast(`🗑️ Master Poli "${p.name}" dihapus`);
  } catch (err) {
    showToast("❌ Gagal menghapus Poli: " + err.message);
  }
}

// ==================== ENTERPRISE SHELL UI HELPERS (SIDEBAR, TOPBAR, FONT SCALE) ====================
const TAB_HEADER_META = {
  dashboard: { title: "Pantauan Hari Ini", sub: "Daily Input Hub — Data Sakit, Fisioterapi & Antropometri" },
  cppt: { title: "Rekam Medis Pasien", sub: "Profil Klinis 360° • Biodata, Riwayat Sakit, Antropometri & Fisioterapi" },
  rekap: { title: "Laporan Raker", sub: "Analitik Bulanan & Tahunan — Siap Presentasi Pimpinan Pondok" },
  finance: { title: "Finance GSM", sub: "Penjualan Harian, Modal BHP, Operasional & Bagi Hasil 3 Pihak" },
  p3ai: { title: "P3AI Kalimantan Barat", sub: "Cashflow Monitor & Administrasi Organisasi P3AI Kalbar" },
  wa: { title: "Lapor WhatsApp", sub: "Penerjemah Data Pengecekan → Format Dokter SBAR & Grup Pengasuh" },
  jobdesk: { title: "Absensi & Jobdesk Tim GSM", sub: "Kehadiran, Perizinan, Bukti Jobdesk & Rekap KPI Bulanan Tim GSM" }
};

function updateTopbarHeaderMeta() {
  const tab = state.currentTab || "dashboard";
  const meta = TAB_HEADER_META[tab] || TAB_HEADER_META.dashboard;
  const roleLabel = { admin: "Mode Admin", petugas: "Mode Petugas", pimpinan: "Mode Pengawas" }[state.profile?.role] || "GSM Workspace";
  const titleEl = document.getElementById("topbarPageTitle");
  const subEl = document.getElementById("topbarPageSub");
  if (titleEl) {
    if (tab === "dashboard") {
      titleEl.textContent = state.dashSubTab === "poli"
        ? "E-Ashqaf — Pelayanan Poli"
        : (state.dashSubTab === "rehab"
          ? "Fisioterapi & Kontrol Kronis"
          : (state.dashSubTab === "imt" ? "Pemeriksaan Antropometri" : "Pantauan Hari Ini"));
    } else {
      titleEl.textContent = meta.title;
    }
  }
  if (subEl) subEl.textContent = `${meta.sub} • ${roleLabel}`;
}

function toggleMobileSidebar() {
  const sb = document.getElementById("appSidebar");
  const bd = document.getElementById("sidebarBackdrop");
  if (!sb || !bd) return;
  const open = !sb.classList.contains("is-open");
  sb.classList.toggle("is-open", open);
  bd.classList.toggle("hidden", !open);
}

function closeMobileSidebar() {
  document.getElementById("appSidebar")?.classList.remove("is-open");
  document.getElementById("sidebarBackdrop")?.classList.add("hidden");
}

function applyUiFontSize(px) {
  const clamped = Math.max(12, Math.min(18, Math.round(Number(px) || 14)));
  document.documentElement.style.setProperty("--ui-font-size", `${clamped}px`);
  const s1 = document.getElementById("sideFontSizeVal");
  const s2 = document.getElementById("topFontSizeVal");
  if (s1) s1.textContent = String(clamped);
  if (s2) s2.textContent = String(clamped);
  try { localStorage.setItem("gsm_ui_font_size", String(clamped)); } catch { /* ignore */ }
}

function adjustUiFontSize(delta) {
  let cur = 14;
  try { cur = parseInt(localStorage.getItem("gsm_ui_font_size") || "14", 10) || 14; } catch { /* ignore */ }
  applyUiFontSize(cur + delta);
}

function openTopNotifications() {
  const info = typeof rehabCtrl.getBadgeInfo === "function" ? rehabCtrl.getBadgeInfo() : { urgentCount: 0 };
  if (info.urgentCount > 0) {
    openRehabQuick();
    showToast(`🔔 Menampilkan ${info.urgentCount} pengingat jatuh tempo Fisioterapi / GCU / Lab`);
    return;
  }
  const merahCount = getUnifiedLivePatients().patients.filter(p => p.status === "aktif" && p.triage === "merah").length;
  if (merahCount > 0) {
    state.dashSubTab = "sakit";
    switchTab("dashboard");
    setFilter("merah");
    showToast(`🔴 Menampilkan ${merahCount} pasien Prioritas Merah`);
    return;
  }
  showToast("✅ Tidak ada pengingat jatuh tempo atau kasus Prioritas Merah saat ini.");
}

function refreshWorkspaceManual() {
  syncClockDateIfRolledOver();
  refreshAll();
  if (state.currentTab === "finance") financeCtrl.render();
  if (state.currentTab === "p3ai") p3aiCtrl.render();
  if (state.currentTab === "jobdesk") jobdeskCtrl.render();
  showToast("🔄 Tampilan GSM Workspace berhasil diperbarui!");
}

// ==================== NAVIGATION & UTILITIES ====================
function switchTab(tab) {
  state.currentTab = tab;
  closeMobileSidebar();
  document.querySelectorAll(".view").forEach(v => v.classList.remove("active"));
  document.getElementById(`view-${tab}`).classList.add("active");
  document.querySelectorAll(".bottom-nav .nav-item, .app-sidebar .side-nav-item[data-tab]").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.tab === tab);
  });
  updateTopbarHeaderMeta();
  if (tab === "dashboard") renderDashboard();
  if (tab === "cppt") renderCppt();
  if (tab === "rekap") renderRekap();
  if (tab === "finance") financeCtrl.render();
  if (tab === "p3ai") p3aiCtrl.render();
  if (tab === "wa") renderWaReport();
  if (tab === "jobdesk") jobdeskCtrl.render();
  if (state.profile?.email) writePresenceHeartbeat(true);
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function syncDashSubTabDom() {
  const sub = state.dashSubTab || "sakit";
  document.getElementById("btnDashSubSakit")?.classList.toggle("active", sub === "sakit");
  document.getElementById("btnDashSubPoli")?.classList.toggle("active", sub === "poli");
  document.getElementById("btnDashSubRehab")?.classList.toggle("active", sub === "rehab");
  document.getElementById("btnDashSubImt")?.classList.toggle("active", sub === "imt");
  document.getElementById("dashPanelSakit")?.classList.toggle("hidden", sub !== "sakit");
  document.getElementById("dashPanelPoli")?.classList.toggle("hidden", sub !== "poli");
  document.getElementById("dashPanelRehab")?.classList.toggle("hidden", sub !== "rehab");
  document.getElementById("dashPanelImt")?.classList.toggle("hidden", sub !== "imt");
}

function setDashSubTab(sub) {
  state.dashSubTab = (sub === "poli" || sub === "rehab" || sub === "imt") ? sub : "sakit";
  syncDashSubTabDom();
  updateTopbarHeaderMeta();
  renderDashboard();
}

function setRmSubTab(sub) {
  // Backward-compatible redirect: IMT & Fisioterapi input now live cleanly under Tab Hari Ini!
  if (sub === "imt") { openImtQuick(); return; }
  if (sub === "rehab") { openRehabQuick(); return; }
  state.rmSubTab = "rm";
  renderCppt();
}

function openImtQuick() {
  state.dashSubTab = "imt";
  switchTab("dashboard");
}

function openRehabQuick() {
  state.dashSubTab = "rehab";
  switchTab("dashboard");
}

function openCppt(patientId) {
  state.rmSubTab = "rm";
  // Resolve to unified Rekam Medis primary ID (so clicking "Kak Ajeng" from Tab Hari Ini opens merged "Ajeng Salsabila"!)
  const resolved = findPatientAnywhere(patientId);
  const targetId = resolved ? resolved.id : patientId;
  state.selectedCpptId = targetId;
  const isLive = state.patients.some(p => p.id === targetId);
  if (isLive) {
    subscribeCpptCheckins(targetId);
  } else {
    if (state.unsubCppt) { state.unsubCppt(); state.unsubCppt = null; }
    state.cpptCheckins = [];
    state.cpptLoading = false;
  }
  switchTab("cppt");
}

function selectCpptPatient(patientId) {
  openCppt(patientId);
}

function setShift(shift) {
  state.currentShift = shift;
  document.getElementById("btnShiftPagi").classList.toggle("active", shift === "Pagi");
  document.getElementById("btnShiftMalam").classList.toggle("active", shift === "Malam");
  refreshAll();
  showToast(`Beralih ke Shift ${shift}`);
}

function setFilter(f) {
  state.currentFilter = f;
  renderDashboard();
}

function clearSearch() {
  document.getElementById("searchInput").value = "";
  renderDashboard();
}

function selectRekapDate(iso) {
  state.selectedRekapDate = iso;
  renderRekap();
}

function closeModal(id) {
  document.getElementById(id).classList.add("hidden");
}

function closeModalOnBackdrop(e, id) {
  if (e.target.id === id) closeModal(id);
}

function copyWaReport() {
  const txt = getActiveWaOutputText();
  navigator.clipboard.writeText(txt)
    .then(() => showToast("📋 Laporan WA berhasil disalin!"))
    .catch(() => {
      const ta = document.createElement("textarea");
      ta.value = txt;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
      showToast("📋 Laporan WA berhasil disalin!");
    });
}

function openWhatsApp() {
  window.open(`https://wa.me/?text=${encodeURIComponent(getActiveWaOutputText())}`, "_blank", "noopener,noreferrer");
}

function exportBackupJson() {
  const payload = {
    exportedAt: new Date().toISOString(),
    exportedBy: state.profile?.email,
    patients: state.patients,
    dailyReports: state.dailyReports
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `gsm-cloud-backup-${state.todayIso}.json`;
  a.click();
  showToast("⬇️ Backup JSON Cloud diunduh");
}

function refreshAll() {
  renderDashboard();
  if (state.currentTab === "cppt") renderCppt();
  if (state.currentTab === "rekap") renderRekap();
  if (state.currentTab === "finance") financeCtrl.render();
  if (state.currentTab === "p3ai") p3aiCtrl.render();
  if (state.currentTab === "wa") renderWaReport();
}

// Expose global API for HTML event handlers
window.app = {
  loginWithGoogle, logout, copyPendingEmail, togglePresencePopover,
  toggleMobileSidebar, closeMobileSidebar, adjustUiFontSize, openTopNotifications, refreshWorkspaceManual,
  switchTab, setShift, setFilter, clearSearch,
  openCppt, selectCpptPatient, searchRekamMedis, clearRmSearch, pickRekamMedis, selectRekapDate,
  selectRakerMonth, setRakerSubTab, openRakerDivisionReport, selectRakerUnit, setRakerUnitFilter, setRakerUnitGenderFilter, setRakerUnitCarryoverFilter, setRakerFreqFilter, updatePatientMeta,
  openManageRmRolesModal, addRmRoleOption, renameRmRoleOption, removeRmRoleOption, resetRmRoleOptionsDefault, saveRmRoleOptionsToCloud,
  setKpiView, selectKpiMember,
  openKpiEditorModal, loadKpiMemberIntoForm, saveKpiMemberToCloud,
  openJikaEditorModal, saveJikaToCloud, applyVerifiedFisioToCloud,
  openWaImportModal, handleWaFileSelect, previewWaImport, commitWaImportToCloud,
  printRakerPdf, exportRakerCsv,
  openCheckinModal, setCheckinModalShift, onCiKeluhanSelect, onCiTindakanSelect, onCiPerkembanganSelect, toggleCiKeluhanTag, toggleCiTindakanTag, pickCiPerkembanganTag, evaluateLiveFormFlags, submitCheckin,
  clearCiField, restoreCiFromPrev, applyCiSuggestedPerkembangan,
  openSkipShiftModal, pickSkipReason, submitSkipShift, cyclePatientCareMode,
  openEditPatientIdentityModal, searchEditIdentityRm, pickEditIdentityRm, unlockEditIdentityName, onEditIdentityRoleChange, submitEditPatientIdentity,
  openNewPatientModal, searchNewPatientRm, pickNewPatientRm, openNewPatientFromRm, onNewPatientGroupChange, submitNewPatient,
  openDischargeModal, submitDischarge, reactivatePatient, deletePatientRecord,
  openStaffModal, addAllowedUser, editAllowedUser, cancelEditAllowedUser, removeAllowedUser,
  seedDefaultMasterPoli, editMasterPoli, resetMasterPoliForm, saveMasterPoli, toggleMasterPoliActive, deleteMasterPoli,
  // E-Ashqaf Pelayanan Poli API (Fase 2)
  setPoliDate: (d) => poliCtrl.setDate(d),
  shiftPoliDate: (delta) => poliCtrl.shiftDate(delta),
  resetPoliDateToday: () => poliCtrl.resetDateToday(),
  setPoliBranchFilter: (v) => poliCtrl.setBranchFilter(v),
  setPoliFilter: (v) => poliCtrl.setPoliFilter(v),
  setPoliStationFilter: (v) => poliCtrl.setStationFilter(v),
  setPoliSearch: (q) => poliCtrl.setSearchQuery(q),
  openPoliRegisterModal: () => poliCtrl.openRegisterModal(),
  setPoliRegisterMode: (m) => poliCtrl.setRegisterMode(m),
  searchPoliLoketPatients: () => poliCtrl.searchLoketPatients(),
  pickPoliExistingPatient: (id) => poliCtrl.pickExistingPatient(id),
  clearPoliSelectedPatient: () => poliCtrl.clearSelectedPatient(),
  setPoliRegBranch: (v) => poliCtrl.setRegBranch(v),
  pickPoliForRegister: (id) => poliCtrl.pickPoliForRegister(id),
  checkPoliNewDupLive: () => poliCtrl.checkNewPatientDupLive(),
  submitPoliRegistration: (e) => poliCtrl.submitRegistration(e),
  cancelPoliEncounter: (id) => poliCtrl.cancelEncounter(id),
  openPoliTriageModal: (id) => poliCtrl.openTriageModal(id),
  appendPoliTriageKeluhan: (t) => poliCtrl.appendTriageKeluhan(t),
  updatePoliTriageLive: () => poliCtrl.updateTriageLivePreview(),
  submitPoliTriage: (e) => poliCtrl.submitTriage(e),
  openPoliDoctorModal: (id) => poliCtrl.openDoctorModal(id),
  searchPoliIcd10: () => poliCtrl.searchPoliIcd10(),
  pickPoliIcd10: (c) => poliCtrl.pickPoliIcd10(c),
  addPoliCustomIcd10: () => poliCtrl.addPoliCustomIcd10(),
  togglePoliIcdPrimary: (i) => poliCtrl.togglePrimaryIcd10(i),
  removePoliIcd10: (i) => poliCtrl.removePoliIcd10(i),
  addPoliSpecialOrder: (t) => poliCtrl.addSpecialOrder(t),
  updatePoliOrderInstruction: (i, v) => poliCtrl.updateDoctorOrderInstruction(i, v),
  removePoliOrder: (i) => poliCtrl.removeDoctorOrder(i),
  searchPoliKfaRx: () => poliCtrl.searchKfaRx(),
  pickPoliKfaRx: (c) => poliCtrl.pickKfaRx(c),
  addPoliManualRxItem: () => poliCtrl.addManualRxItem(),
  updatePoliRxField: (i, f, v) => poliCtrl.updateDoctorRxField(i, f, v),
  removePoliRxItem: (i) => poliCtrl.removeDoctorRxItem(i),
  submitPoliDoctor: (a) => poliCtrl.submitDoctorExam(a),
  openPoliSpecialCareModal: (id) => poliCtrl.openSpecialCareModal(id),
  togglePoliRehabSyncFields: () => poliCtrl.toggleRehabSyncFields(),
  updatePoliSpecialField: (i, f, v) => poliCtrl.updateSpecialOrderField(i, f, v),
  submitPoliSpecialCare: (m) => poliCtrl.submitSpecialCare(m),
  openPoliPharmacyModal: (id) => poliCtrl.openPharmacyModal(id),
  updatePoliPharmacyField: (i, f, v) => poliCtrl.updatePharmacyField(i, f, v),
  appendPoliPharmacyEdu: (idx) => poliCtrl.appendPharmacyEdu(idx),
  setPoliFollowUpDays: (d) => poliCtrl.setFollowUpDays(d),
  submitPoliPharmacy: (e) => poliCtrl.submitPharmacyDispense(e),
  openPoliAdendumModal: (id) => poliCtrl.openAdendumModal(id),
  submitPoliAdendum: (e) => poliCtrl.submitAdendum(e),
  printPoliResume: (id) => poliCtrl.printEncounterResume(id),
  openPoliFhirModal: (id) => poliCtrl.openFhirPreviewModal(id),
  copyPoliFhirJson: () => poliCtrl.copyFhirJson(),
  downloadPoliFhirJson: () => poliCtrl.downloadFhirJson(),
  markPoliHubSynced: (id) => poliCtrl.markHubSynced(id),
  closeModal, closeModalOnBackdrop,
  copyWaReport, openWhatsApp, exportBackupJson,
  setWaMode, setWaAppVersion, renderWaAppReport,
  openDailyWaModal, switchDailyWaModalVersion, refreshDailyWaModalText, copyDailyWaModalText, sendDailyWaModalToWa,
  setWaOutputType, handleWaQuickFile, clearWaQuickCheck, toggleWaExtraPatient, processWaQuickCheck, saveWaQuickToCloud,
  openBiodataModal, checkBiodataDuplicateLive, submitBiodata, openMedicalProfileModal, submitMedicalProfile, openDoctorOrderModal, submitDoctorOrder,
  openResumeMedisModal, copyResumeMedisWa, printResumeMedisPdf,
  seedNovemberToCloud, migratePrivateArchivesToCloud, openAuditLogModal, filterAuditLogs, renderDashboard, renderWaReport,
  setDashboardDate, shiftDashboardDate, resetDashboardDateToday,
  // Finance GSM API
  selectFinanceMonth: (m) => financeCtrl.selectMonth(m),
  setFinanceSubTab: (t) => financeCtrl.setSubTab(t),
  setFinanceFilterDate: (d) => financeCtrl.setFilterDate(d),
  setFinanceSearch: (q) => financeCtrl.setSearchQuery(q),
  openFinanceSaleModal: (id) => financeCtrl.openSaleModal(id),
  onFinanceSaleItemPicked: () => financeCtrl.onSaleItemPicked(),
  onFinanceSaleQtyChanged: () => financeCtrl.onSaleQtyChanged(),
  onFinanceSaleOmzetTyped: () => financeCtrl.onSaleOmzetTyped(),
  onFinanceSaleMetaChanged: () => financeCtrl.onSaleMetaChanged(),
  onFinanceSaleModalUnitTyped: () => financeCtrl.onSaleModalUnitTyped(),
  updateFinanceSalePreview: () => financeCtrl.updateSaleLivePreview(),
  submitFinanceSale: (e) => financeCtrl.submitSale(e),
  deleteFinanceSale: (id) => financeCtrl.deleteSale(id),
  syncFinanceLegacyJasaTiered: () => financeCtrl.syncLegacyJasaToTiered(),
  openFinanceExpenseModal: (t, id, tlg) => financeCtrl.openExpenseModal(t, id, tlg),
  pickFinanceExpensePreset: (t, idx) => financeCtrl.pickExpensePreset(t, idx),
  onFinanceExpenseDescInput: () => financeCtrl.onExpenseDescInput(),
  onFinanceExpenseSubCatChange: () => financeCtrl.onExpenseSubCatChange(),
  onFinanceExpenseTalanganToggle: () => financeCtrl.onExpenseTalanganToggle(),
  setFinanceOprCatFilter: (c) => financeCtrl.setOprCatFilter(c),
  copyFinanceCashflowText: () => financeCtrl.copyCashflowText(),
  cycleFinanceExpenseSubCat: (id) => financeCtrl.cycleExpenseSubCat(id),
  submitFinanceExpense: (e) => financeCtrl.submitExpense(e),
  toggleFinanceExpenseNota: (id) => financeCtrl.toggleExpenseNota(id),
  toggleFinanceTalanganStatus: (id) => financeCtrl.toggleTalanganReimbursed(id),
  deleteFinanceExpense: (id) => financeCtrl.deleteExpense(id),
  setFinanceTalanganScope: (s) => financeCtrl.setTalanganScope(s),
  setFinanceTalanganCatFilter: (c) => financeCtrl.setTalanganCatFilter(c),
  setFinanceTalanganStatusFilter: (s) => financeCtrl.setTalanganStatusFilter(s),
  copyFinanceTalanganWa: () => financeCtrl.copyTalanganWa(),
  openTelegramImportModal: () => financeCtrl.openTelegramImportModal(),
  handleTelegramFileSelect: (e) => financeCtrl.handleTelegramFileSelect(e),
  previewTelegramImport: () => financeCtrl.previewTelegramImport(),
  editTgPreviewRow: (i, f, v) => financeCtrl.editTgPreviewRow(i, f, v),
  commitTelegramImport: () => financeCtrl.commitTelegramImport(),
  openTelegramCopyModal: () => financeCtrl.openTelegramCopyModal(),
  renderTelegramCopyPreview: () => financeCtrl.renderTelegramCopyPreview(),
  copyTelegramReport: () => financeCtrl.copyTelegramReport(),
  openFinanceExcelImportModal: () => financeCtrl.openExcelImportModal(),
  handleFinanceExcelFile: (e) => financeCtrl.handleExcelFile(e),
  setFinanceExcelMode: (m) => financeCtrl.setExcelImportMode(m),
  toggleFinanceExcelMonth: (m, v) => financeCtrl.toggleExcelMonth(m, v),
  commitFinanceExcelImport: () => financeCtrl.commitExcelImport(),
  openFinanceProductModal: (id) => financeCtrl.openProductModal(id),
  submitFinanceProduct: (e) => financeCtrl.submitProduct(e),
  deleteFinanceProduct: (id) => financeCtrl.deleteProduct(id),
  openFinanceCapitalTxModal: (pid, t, txId) => financeCtrl.openCapitalTxModal(pid, t, txId),
  onFinanceCapitalTxTypeChange: () => financeCtrl.onCapitalTxTypeChange(),
  updateFinanceCapitalHppHint: () => financeCtrl.updateCapitalHppHint(),
  submitFinanceCapitalTx: (e) => financeCtrl.submitCapitalTx(e),
  toggleFinanceCapitalTxNota: (id) => financeCtrl.toggleCapitalTxNota(id),
  deleteFinanceCapitalTx: (id) => financeCtrl.deleteCapitalTx(id),
  setFinanceCapitalFilterProduct: (pid) => financeCtrl.setCapitalFilterProduct(pid),
  setFinanceCapitalLedgerScope: (s) => financeCtrl.setCapitalLedgerScope(s),
  openFinanceWalletEditModal: (pid) => financeCtrl.openWalletEditModal(pid),
  submitFinanceWalletQuickAdjust: (e) => financeCtrl.submitWalletQuickAdjust(e),
  switchFinanceProductToWalletModal: () => financeCtrl.switchProductToWalletModal(),
  resetFinanceCapitalBook: (pid) => financeCtrl.resetCapitalBook2027(pid),
  copyFinanceCapitalWa: () => financeCtrl.copyCapitalWa(),
  openFinanceCatalogModal: () => financeCtrl.openCatalogModal(),
  setFinanceCatalogSearch: (v) => financeCtrl.setCatalogSearch(v),
  setFinanceCatalogFilter: (f) => financeCtrl.setCatalogFilter(f),
  openCatalogEditForm: (id) => financeCtrl.openCatalogEditForm(id),
  saveFinanceCatalogItem: (e) => financeCtrl.saveCatalogItem(e),
  exportFinanceCsv: (s) => financeCtrl.exportCsv(s),
  printFinancePdf: (s) => financeCtrl.printPdf(s),
  // Daily KPI Trello Board API (Opsi A Mandiri + WA Koordinasi + Foto Bukti)
  openMyKpiChecklist,
  selectKpiChecklistMember: (id) => kpiCtrl.selectMember(id),
  setKpiChecklistDate: (d) => kpiCtrl.setDate(d),
  shiftKpiChecklistDate: (delta) => kpiCtrl.shiftDate(delta),
  toggleTrelloCardExpand: (cid) => kpiCtrl.toggleCardExpand(cid),
  toggleKpiTask: (tid) => kpiCtrl.toggleTask(tid),
  stepKpiTask: (tid, delta) => kpiCtrl.stepTask(tid, delta),
  setKpiTaskValue: (tid, v) => kpiCtrl.setTaskValue(tid, v),
  fillTrelloCardToday: (mid, cid, full) => kpiCtrl.fillCardToday(mid, cid, full),
  saveKpiChecklistToCloud: () => kpiCtrl.saveChecklistToCloud(),
  openKpiWaImportModal: () => kpiCtrl.openWaImportModal(),
  handleKpiWaFileSelect: (e) => kpiCtrl.handleWaFileSelect(e),
  previewKpiWaImport: () => kpiCtrl.previewWaImport(),
  commitKpiWaImport: () => kpiCtrl.commitWaImportToCloud(),
  openKpiPhotoModal: (mid, tid, title) => kpiCtrl.openPhotoModal(mid, tid, title),
  handleKpiPhotoFileSelect: (e) => kpiCtrl.handlePhotoFileSelect(e),
  submitKpiPhotoEvidence: (e) => kpiCtrl.submitPhotoEvidence(e),
  previewKpiEvidencePhoto: (evId) => kpiCtrl.previewEvidencePhoto(evId),
  openKpiMemberLinkModal: () => kpiCtrl.openMemberLinkModal(),
  saveKpiMemberLinks: (e) => kpiCtrl.saveMemberLinksToCloud(e),
  // P3AI Kalimantan Barat API
  setP3aiSubTab: (t) => p3aiCtrl.setSubTab(t),
  selectP3aiMonth: (m) => p3aiCtrl.selectMonth(m),
  setP3aiFlowFilter: (f) => p3aiCtrl.setFlowFilter(f),
  setP3aiDaerahFilter: (d) => p3aiCtrl.setDaerahFilter(d),
  setP3aiSearch: (q) => p3aiCtrl.setSearch(q),
  openP3aiTxModal: (id) => p3aiCtrl.openTxModal(id),
  onP3aiFlowTypeChange: () => p3aiCtrl.onFlowTypeChange(),
  submitP3aiTx: (e) => p3aiCtrl.submitTx(e),
  toggleP3aiNota: (id) => p3aiCtrl.toggleNota(id),
  deleteP3aiTx: (id) => p3aiCtrl.deleteTx(id),
  seedP3aiInitialData: () => p3aiCtrl.seedInitialData(),
  copyP3aiWaReport: () => p3aiCtrl.copyWaReport(),
  exportP3aiCsv: () => p3aiCtrl.exportCsv(),
  printP3aiPdf: () => p3aiCtrl.printPdf(),
  // Pemeriksaan IMT & Rapor Wali API
  setDashSubTab,
  setRmSubTab,
  openImtQuick,
  openImtModalForPatient: (pid) => imtCtrl.openModalForPatient(pid),
  seedImtNovember: () => imtCtrl.seedNovemberExcel(),
  repairImtStaleRmCloud: () => imtCtrl.repairStaleRmInCloud(),
  selectImtMonth: (m) => imtCtrl.selectMonth(m),
  setImtMonthRange: (s, e) => imtCtrl.setMonthRange(s, e),
  applyImtRangePreset: (p) => imtCtrl.applyRangePreset(p),
  setImtListGrouping: (m) => imtCtrl.setListGrouping(m),
  setImtKelompokFilter: (k) => imtCtrl.setKelompokFilter(k),
  setImtCategoryFilter: (c) => imtCtrl.setCategoryFilter(c),
  setImtSearch: (q) => imtCtrl.setSearch(q),
  setImtReportFormat: (f) => imtCtrl.setReportFormat(f),
  setImtViewMode: (v) => imtCtrl.setViewMode(v),
  openImtModal: (id) => imtCtrl.openModal(id),
  toggleImtManualIdentity: () => imtCtrl.toggleImtManualIdentity(),
  searchRmForImt: (q) => imtCtrl.searchRmForImt(q),
  pickImtRmPatient: (id) => imtCtrl.pickRmPatient(id),
  updateImtLivePreview: () => imtCtrl.updateLivePreview(),
  submitImtRecord: (e, next) => imtCtrl.submitRecord(e, next),
  deleteImtRecord: (id) => imtCtrl.deleteRecord(id),
  // Mode Input Satu per Satu Antropometri (Per Cabang / Unit)
  openImtSeqModal: () => imtCtrl.openSeqModal(),
  setImtSeqCabang: (v) => imtCtrl.setSeqCabang(v),
  setImtSeqDate: (v) => imtCtrl.setSeqDate(v),
  setImtSeqPeriodType: (v) => imtCtrl.setSeqPeriodType(v),
  toggleImtSeqUnchecked: (v) => imtCtrl.toggleSeqOnlyUnchecked(v),
  jumpImtSeqIndex: (i) => imtCtrl.jumpSeqIndex(i),
  stepImtSeq: (d) => imtCtrl.stepSeq(d),
  skipImtSeqCurrent: () => imtCtrl.skipSeqCurrent(),
  useImtSeqPrevTb: (tb) => imtCtrl.useSeqPrevTb(tb),
  updateImtSeqLive: () => imtCtrl.updateSeqLivePreview(),
  submitImtSeqAndNext: (e) => imtCtrl.submitSeqAndNext(e),
  // Output Laporan Kesehatan per Divisi (Raker)
  setImtDivReportCabang: (v) => imtCtrl.setDivReportCabang(v),
  setImtDivReportSearch: (q) => imtCtrl.setDivReportSearch(q),
  toggleImtDivReportPicker: () => imtCtrl.toggleDivReportPicker(),
  setImtDivReportDivSearch: (q) => imtCtrl.setDivReportDivSearch(q),
  toggleImtDivReportDivision: (d) => imtCtrl.toggleDivReportDivision(d),
  applyImtDivReportPreset: (m) => imtCtrl.applyImtDivReportPreset(m),
  toggleImtDivReportUnchecked: (v) => imtCtrl.toggleDivReportUnchecked(v),
  printImtDivisionReport: () => imtCtrl.printDivisionReportPdf(),
  exportImtDivisionExcel: () => imtCtrl.exportDivisionReportExcel(),
  copyImtDivisionWa: () => imtCtrl.copyDivisionReportWa(),
  openImtWaPreview: (id) => imtCtrl.openWaPreview(id),
  switchImtWaPreviewFormat: (f) => imtCtrl.switchWaPreviewFormat(f),
  copyImtWaPreviewText: () => imtCtrl.copyWaPreviewText(),
  sendImtWaPreviewToWa: () => imtCtrl.sendWaPreviewToWa(),
  copyImtSingleWa: (id) => imtCtrl.copySingleWa(id),
  sendImtSingleWa: (id, m) => imtCtrl.sendSingleWa(id, m),
  toggleImtSent: (id, v) => imtCtrl.toggleSent(id, v),
  resetImtSentQueue: () => imtCtrl.resetSentQueue(),
  downloadImtAllWaTxt: () => imtCtrl.downloadAllWaTxt(),
  copyImtAllWaText: () => imtCtrl.copyAllWaText(),
  printImtBulkPdf: () => imtCtrl.printBulkPdf(),
  exportImtCsv: () => imtCtrl.exportCsv(),
  openImtImportModal: () => imtCtrl.openImportModal(),
  handleImtImportFile: (e) => imtCtrl.handleImportFile(e),
  selectImtImportSheet: (s) => imtCtrl.selectImportSheet(s),
  setImtImportMode: (m) => imtCtrl.setImportMode(m),
  setImtImportRange: (s, e) => imtCtrl.setImportRange(s, e),
  refreshImtImportDate: () => imtCtrl.refreshImportDate(),
  assignImtImportRm: (idx, pid) => imtCtrl.assignImportRm(idx, pid),
  toggleSkipImtImportRow: (idx) => imtCtrl.toggleSkipImportRow(idx),
  previewImtImport: () => imtCtrl.previewImport(),
  commitImtImport: () => imtCtrl.commitImport(),
  // Program Fisioterapi & Monitoring Kronis (GCU Pekanan + Uji Lab Bulanan) API
  openRehabQuick,
  openRehabProgramForPatient: (pid) => rehabCtrl.openProgramForPatient(pid),
  selectRehabMonth: (m) => rehabCtrl.selectMonth(m),
  setRehabStatusFilter: (f) => rehabCtrl.setStatusFilter(f),
  toggleRehabReminders: () => rehabCtrl.toggleReminders(),
  setRehabReminderFilter: (f) => rehabCtrl.setReminderFilter(f),
  toggleRehabHistory: (pid) => rehabCtrl.toggleHistory(pid),
  setRehabHistoryFilter: (f) => rehabCtrl.setHistoryFilter(f),
  openRehabProgramModal: (id, preset) => rehabCtrl.openProgramModal(id, preset),
  searchRmForRehab: (q) => rehabCtrl.searchRmForRehab(q),
  pickRehabRmPatient: (id) => rehabCtrl.pickRmPatient(id),
  submitRehabProgram: (e) => rehabCtrl.submitProgram(e),
  deleteRehabProgram: (id) => rehabCtrl.deleteProgram(id),
  openRehabFisioModal: (pid, lid) => rehabCtrl.openFisioModal(pid, lid),
  toggleRehabModality: (m) => rehabCtrl.toggleModality(m),
  pickRehabRomPreset: (t) => rehabCtrl.pickRomPreset(t),
  submitRehabFisio: (e) => rehabCtrl.submitFisio(e),
  openRehabGcuLabModal: (pid, mode, lid) => rehabCtrl.openGcuLabModal(pid, mode, lid),
  switchRehabGcuLabMode: (m) => rehabCtrl.switchGcuLabMode(m),
  updateRehabGcuLivePreview: () => rehabCtrl.updateGcuLivePreview(),
  submitRehabGcuLab: (e) => rehabCtrl.submitGcuLab(e),
  deleteRehabLog: (id) => rehabCtrl.deleteLog(id),
  openRehabWaPreview: (pid) => rehabCtrl.openWaPreview(pid),
  copyRehabWaPreview: () => rehabCtrl.copyWaPreview(),
  sendRehabWaPreview: () => rehabCtrl.sendWaPreview(),
  downloadRehabIcs: (pid) => rehabCtrl.downloadIcs(pid),
  exportRehabCsv: (pid) => rehabCtrl.exportCsv(pid),
  openRehabNotifyModal: () => rehabCtrl.openNotifySettingsModal(),
  requestRehabPwaNotif: () => rehabCtrl.requestPwaNotif(),
  detectRehabTelegramChatId: () => rehabCtrl.detectTelegramChatId(),
  testRehabNotify: () => rehabCtrl.testNotifyAdmin(),
  saveRehabNotifySettings: (e) => rehabCtrl.saveNotifySettings(e),
  sendRehabMilestoneWa: () => rehabCtrl.sendMilestoneWaToAdmin(),
  openRehabGcuFromAlert: () => rehabCtrl.openGcuFromAlert(),
  sendRehabLabRecapTelegram: () => rehabCtrl.sendLabRecapToTelegram(),
  // Absensi, Izin, Riwayat & Jobdesk Tim GSM API
  setJobdeskSubTab: (t) => jobdeskCtrl.setSubTab(t),
  setJobdeskMemberFilter: (m) => jobdeskCtrl.setMemberFilter(m),
  selectJobdeskMonth: (m) => jobdeskCtrl.selectMonth(m),
  seedDefaultGsmJobdesks: () => jobdeskCtrl.seedDefaultJobdesks(),
  openGsmJobdeskModal: (id) => jobdeskCtrl.openJobdeskModal(id),
  setGsmJobdeskScheduleType: (t) => jobdeskCtrl.setFormScheduleType(t),
  setGsmJobdeskProofType: (t) => jobdeskCtrl.setFormProofType(t),
  toggleGsmJobdeskWeekday: (k) => jobdeskCtrl.toggleFormWeekday(k),
  toggleGsmJobdeskMember: (id) => jobdeskCtrl.toggleFormMember(id),
  saveGsmJobdesk: (e) => jobdeskCtrl.saveJobdesk(e),
  deleteGsmJobdesk: (id) => jobdeskCtrl.deleteJobdesk(id),
  openGsmAttModal: (mode, mid) => jobdeskCtrl.openAttModal(mode, mid),
  handleGsmAttPhoto: (e) => jobdeskCtrl.handleAttPhotoSelect(e),
  submitGsmAttendance: (e) => jobdeskCtrl.submitAttendance(e),
  toggleQuickJobdeskTask: (mid, jid) => jobdeskCtrl.toggleQuickTask(mid, jid),
  openJobdeskProofModal: (mid, jid) => jobdeskCtrl.openProofModal(mid, jid),
  handleGsmProofPhoto: (e) => jobdeskCtrl.handleProofPhotoSelect(e),
  submitGsmTaskProof: (e) => jobdeskCtrl.submitTaskProof(e),
  previewJobdeskPhoto: (aid, kind, jid) => jobdeskCtrl.previewPhoto(aid, kind, jid),
  submitGsmLeaveRequest: (e) => jobdeskCtrl.submitLeaveRequest(e),
  reviewGsmLeaveRequest: (id, dec) => jobdeskCtrl.reviewLeaveRequest(id, dec),
  deleteGsmLeaveRequest: (id) => jobdeskCtrl.deleteLeaveRequest(id),
  saveGsmWorkSchedule: (e) => jobdeskCtrl.saveWorkSchedule(e),
  exportJobdeskKpiCsv: () => jobdeskCtrl.exportKpiCsv(),
  syncJobdeskTelegram: () => jobdeskCtrl.syncTelegramProofs({ silent: false }),
  setupJobdeskTelegramWebhook: () => jobdeskCtrl.setupTelegramWebhook(),
  assignUnmatchedTelegramProof: (id) => jobdeskCtrl.assignUnmatchedProof(id),
  ignoreUnmatchedTelegramProof: (id) => jobdeskCtrl.ignoreUnmatchedProof(id),
  previewRawTelegramProof: (id) => jobdeskCtrl.previewRawTelegramProof(id)
};

// Bootstrap Auth Listener, Live Presence Lifecycle & Auto-Date Rollover Guard
document.addEventListener("click", (ev) => {
  const pop = document.getElementById("presencePopover");
  const wrap = document.getElementById("livePresenceWrap");
  if (pop && !pop.classList.contains("hidden") && wrap && !wrap.contains(ev.target)) {
    pop.classList.add("hidden");
  }
});
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) {
    syncClockDateIfRolledOver();
    if (state.profile?.email) writePresenceHeartbeat(true);
  }
});
window.addEventListener("pagehide", () => {
  if (state.profile?.email) writePresenceHeartbeat(false);
});
setInterval(syncClockDateIfRolledOver, 60000);

// Restore persisted UI font size preference
try {
  const savedFs = parseInt(localStorage.getItem("gsm_ui_font_size") || "14", 10);
  if (savedFs >= 12 && savedFs <= 18) applyUiFontSize(savedFs);
} catch { /* ignore */ }

getRedirectResult(auth).catch(err => console.warn("Redirect result:", err));
if ("serviceWorker" in navigator && location.protocol === "https:") {
  navigator.serviceWorker.register("./sw.js").catch(err => console.warn("SW register skipped:", err?.message));
}
onAuthStateChanged(auth, (user) => {
  if (user) {
    handleSignedInUser(user);
  } else {
    cleanupListeners();
    state.user = null;
    state.profile = null;
    showAuthScreen("login");
  }
});
