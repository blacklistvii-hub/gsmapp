// =====================================================================
// GSM Workspace — E-Ashqaf Pelayanan Poli Berantai Controller (poli-ui.js)
// Fase 2: Papan Antrean Berantai 6 Stasiun + Stasiun 1 (Loket Pendaftaran)
//         Terintegrasi ke GSM App Pusat (100% Privat Pondok)
// =====================================================================

import {
  E_ASHQAF_BRANCHES,
  DEFAULT_MASTER_POLI,
  ENCOUNTER_STATUSES,
  ICD10_CATALOG,
  ICD9CM_PROCEDURES,
  LOINC_LAB_ITEMS,
  KFA_MEDICATION_CATALOG,
  SPECIAL_CARE_TEMPLATES,
  searchIcd10,
  searchKfaMedications,
  getBranchMeta,
  hasClinicalRole,
  cleanNik16,
  normalizeNameKey,
  generateNoRmForPatient,
  findDuplicatePatientsByNikOrDob
} from "./poli-catalog.js?v=93";
import {
  KELUHAN_QUICK_TAGS,
  computeEwsNews2
} from "./clinical-rs.js?v=78";
import {
  classifyImt,
  evaluateImtFlags,
  resolvePatientAgeYears,
  buildDeterministicImtId
} from "./imt-ui.js?v=95";
import {
  validateEncounterForGsmHub,
  mapEncounterToGsmHubFhirBundle,
  buildEncounterResumePrintHtml
} from "./gsmHubMapper.js?v=94";

function parseDec(val) {
  const s = String(val ?? "").trim().replace(",", ".");
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : NaN;
}

function parseIntOpt(val) {
  const s = String(val ?? "").trim();
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? Math.round(n) : NaN;
}

function esc(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getLocalTodayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function addDaysIso(iso, delta) {
  const [y, m, d] = String(iso || getLocalTodayIso()).split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}

function formatDateIdShort(iso) {
  if (!iso || iso.length !== 10) return iso || "-";
  const months = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${months[(m || 1) - 1] || ""} ${y}`;
}

function formatTimeWib(isoStr) {
  if (!isoStr) return "";
  try {
    const dt = new Date(isoStr);
    if (Number.isNaN(dt.getTime())) return "";
    return `${String(dt.getHours()).padStart(2, "0")}:${String(dt.getMinutes()).padStart(2, "0")}`;
  } catch {
    return "";
  }
}

function normalizeDobQuery(raw) {
  const s = String(raw || "").trim();
  // Support DD/MM/YYYY or DD-MM-YYYY -> YYYY-MM-DD
  const m = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (m) {
    return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  }
  return s;
}

const ACTIVE_STATUS_SET = new Set(["arrived", "triaged", "in_progress", "special_care", "pharmacy"]);
const STATUS_SORT_ORDER = {
  arrived: 1,
  triaged: 2,
  in_progress: 3,
  special_care: 4,
  pharmacy: 5,
  finished: 6,
  cancelled: 7
};

export function createPoliController(deps) {
  const {
    db, collection, doc, getDoc, getDocs, setDoc, onSnapshot, runTransaction,
    getState,
    getAllRekamMedisPatients,
    getEffectiveStatusPeranList,
    getEffectivePeranPondokList,
    isPengurusStatusPeran,
    getRehabPrograms,
    getFinanceProducts,
    canWriteClinical,
    isAdmin,
    showToast,
    closeModal,
    openCppt,
    writeAuditLog,
    onPoliChanged
  } = deps;

  const pState = {
    encounters: [],
    prescriptions: [],
    unsubEncounters: null,
    unsubPrescriptions: null,
    selectedDate: getLocalTodayIso(),
    selectedBranch: "all",
    selectedPoli: "all",
    selectedStation: "active", // 'active' | 'arrived' | 'triaged' | 'in_progress' | 'special_care' | 'pharmacy' | 'finished' | 'cancelled'
    searchQuery: "",
    // Loket registration modal state
    regMode: "existing", // 'existing' | 'new'
    selectedPatientId: "",
    selectedBranchId: "pusat-gsm",
    selectedPoliId: "",
    // Stasiun 2 Triase modal state
    triageEncounterId: "",
    // Stasiun 3 Dokter/Terapis modal state
    doctorEncounterId: "",
    docDraftIcd10: [],
    docDraftOrders: [],
    docDraftRxItems: [],
    docPatientCheckins: [],
    docHistoryLoading: false,
    // Stasiun 4 Penanganan Khusus modal state
    specialEncounterId: "",
    specialDraftOrders: [],
    // Stasiun 5 Farmasi, Adendum & Stasiun 6 GSM Hub Preview state
    pharmacyEncounterId: "",
    pharmacyDraftItems: [],
    adendumEncounterId: "",
    fhirPreviewEncounterId: "",
    submitting: false
  };

  function startListeners() {
    cleanup();
    pState.unsubEncounters = onSnapshot(
      collection(db, "encounters"),
      (snapshot) => {
        pState.encounters = snapshot.docs
          .map(d => ({ ...d.data(), id: d.id }))
          .sort((a, b) => {
            if (a.date !== b.date) return String(b.date || "").localeCompare(String(a.date || ""));
            return (Number(a.queueSeq) || 9999) - (Number(b.queueSeq) || 9999);
          });
        if (typeof onPoliChanged === "function") onPoliChanged();
        const st = getState();
        if (st.currentTab === "dashboard" && st.dashSubTab === "poli") render();
      },
      (err) => {
        console.warn("Encounters listener error:", err?.message || err);
      }
    );

    pState.unsubPrescriptions = onSnapshot(
      collection(db, "prescriptions"),
      (snapshot) => {
        pState.prescriptions = snapshot.docs.map(d => ({ ...d.data(), id: d.id }));
        const st = getState();
        if (st.currentTab === "dashboard" && st.dashSubTab === "poli") render();
      },
      (err) => {
        console.warn("Prescriptions listener error:", err?.message || err);
      }
    );
  }

  function cleanup() {
    if (typeof pState.unsubEncounters === "function") {
      pState.unsubEncounters();
      pState.unsubEncounters = null;
    }
    if (typeof pState.unsubPrescriptions === "function") {
      pState.unsubPrescriptions();
      pState.unsubPrescriptions = null;
    }
    pState.encounters = [];
    pState.prescriptions = [];
  }

  function getActivePoliList() {
    const st = getState();
    const list = (st.masterPoli || []).filter(p => p.active);
    return list.length ? list : DEFAULT_MASTER_POLI;
  }

  function hasSeededMasterPoli() {
    const st = getState();
    return Array.isArray(st.masterPoli) && st.masterPoli.length > 0;
  }

  function getBadgeCount() {
    const today = getLocalTodayIso();
    return pState.encounters.filter(e => e.date === today && ACTIVE_STATUS_SET.has(e.status)).length;
  }

  function getEncountersForPatient(patient) {
    if (!patient) return [];
    const targetId = String(patient.id || "");
    const targetNoRm = String(patient.noRm || "").trim().toUpperCase();
    const targetNik = cleanNik16(patient.biodata?.nik || patient.nik || "");
    return pState.encounters.filter(e => {
      if (targetId && e.patientId === targetId) return true;
      if (targetNoRm && String(e.noRm || "").trim().toUpperCase() === targetNoRm) return true;
      if (targetNik.length === 16 && cleanNik16(e.nik || "") === targetNik) return true;
      return false;
    });
  }

  function canUseLoket() {
    const st = getState();
    return canWriteClinical() && hasClinicalRole(st.profile, ["loket"]);
  }

  function canUseTriage() {
    const st = getState();
    return canWriteClinical() && hasClinicalRole(st.profile, ["perawat", "dokter", "terapis"]);
  }

  function canUseDoctor() {
    const st = getState();
    return canWriteClinical() && hasClinicalRole(st.profile, ["dokter", "terapis"]);
  }

  function canUseSpecialCare() {
    const st = getState();
    return canWriteClinical() && hasClinicalRole(st.profile, ["terapis", "perawat", "dokter"]);
  }

  function canUsePharmacy() {
    const st = getState();
    return canWriteClinical() && hasClinicalRole(st.profile, ["farmasi", "dokter", "perawat"]);
  }

  function getPrescriptionById(prescId) {
    if (!prescId) return null;
    return pState.prescriptions.find(x => x.id === prescId) || null;
  }

  // ==================== BOARD NAVIGATION & FILTERS ====================
  function setDate(iso) {
    if (!iso || iso.length !== 10) return;
    pState.selectedDate = iso;
    render();
  }

  function shiftDate(delta) {
    pState.selectedDate = addDaysIso(pState.selectedDate, delta);
    render();
  }

  function resetDateToday() {
    pState.selectedDate = getLocalTodayIso();
    render();
  }

  function setBranchFilter(val) {
    pState.selectedBranch = val || "all";
    render();
  }

  function setPoliFilter(val) {
    pState.selectedPoli = val || "all";
    render();
  }

  function setStationFilter(val) {
    pState.selectedStation = val || "active";
    render();
  }

  function setSearchQuery(q) {
    pState.searchQuery = String(q || "");
    render();
  }

  // ==================== RENDER: PAPAN ANTREAN BERANTAI 6 STASIUN ====================
  function render() {
    const panel = document.getElementById("dashPanelPoli");
    if (!panel) return;
    const st = getState();
    const todayIso = getLocalTodayIso();
    const isToday = pState.selectedDate === todayIso;
    const poliList = getActivePoliList();
    const hasSeeded = hasSeededMasterPoli();

    // Base set for selectedDate + branch + poli filters (used for station pipeline counts)
    const dayFiltered = pState.encounters.filter(e => {
      if (e.date !== pState.selectedDate) return false;
      if (pState.selectedBranch !== "all" && (e.branchId || "pusat-gsm") !== pState.selectedBranch) return false;
      if (pState.selectedPoli !== "all" && e.poliId !== pState.selectedPoli) return false;
      return true;
    });

    const counts = {
      active: 0,
      arrived: 0,
      triaged: 0,
      in_progress: 0,
      special_care: 0,
      pharmacy: 0,
      finished: 0,
      cancelled: 0
    };
    for (const e of dayFiltered) {
      if (counts[e.status] !== undefined) counts[e.status] += 1;
      if (ACTIVE_STATUS_SET.has(e.status)) counts.active += 1;
    }

    const q = pState.searchQuery.trim().toLowerCase();
    const visibleList = dayFiltered
      .filter(e => {
        if (pState.selectedStation === "active") {
          if (!ACTIVE_STATUS_SET.has(e.status)) return false;
        } else if (e.status !== pState.selectedStation) {
          return false;
        }
        if (!q) return true;
        const hay = `${e.queueNumber || ""} ${e.patientName || ""} ${e.noRm || ""} ${e.nik || ""} ${e.poliName || ""} ${e.branchName || ""}`.toLowerCase();
        return hay.includes(q);
      })
      .sort((a, b) => {
        const oa = STATUS_SORT_ORDER[a.status] || 99;
        const ob = STATUS_SORT_ORDER[b.status] || 99;
        if (oa !== ob) return oa - ob;
        return (Number(a.queueSeq) || 9999) - (Number(b.queueSeq) || 9999);
      });

    const stationTabs = [
      { id: "active", icon: "📋", label: "Semua Aktif", count: counts.active },
      { id: "arrived", icon: "🪟", label: "1. Loket", count: counts.arrived },
      { id: "triaged", icon: "🩺", label: "2. Triase", count: counts.triaged },
      { id: "in_progress", icon: "👨‍⚕️", label: "3. Diperiksa", count: counts.in_progress },
      { id: "special_care", icon: "🧪", label: "4. Khusus", count: counts.special_care },
      { id: "pharmacy", icon: "💊", label: "5. Farmasi", count: counts.pharmacy },
      { id: "finished", icon: "✅", label: "6. Selesai", count: counts.finished },
      { id: "cancelled", icon: "⛔", label: "Batal", count: counts.cancelled }
    ];

    const seedWarningHtml = (!hasSeeded && isAdmin()) ? `
      <div class="poli-seed-banner">
        <div>
          <strong>🏥 Master Poli Cloud Belum Diinisialisasi</strong>
          <div class="muted-sm">Klik tombol di samping untuk memuat 8 Poli standar E-Ashqaf ke Cloud Firestore agar bisa dikelola penuh di Pengaturan.</div>
        </div>
        <button type="button" class="btn-primary" style="padding:8px 14px;font-size:12.5px;white-space:nowrap;" onclick="app.seedDefaultMasterPoli()">✨ Muat 8 Poli Default</button>
      </div>
    ` : "";

    const cardsHtml = visibleList.length
      ? visibleList.map(e => renderQueueCard(e)).join("")
      : `
        <div class="poli-empty-card">
          <div style="font-size:30px;margin-bottom:6px;">🏥</div>
          <strong>Belum ada antrean pada tampilan ini</strong>
          <p class="muted-sm" style="margin:4px 0 12px;">
            Tanggal ${esc(formatDateIdShort(pState.selectedDate))} • Filter stasiun: <strong>${esc(stationTabs.find(t => t.id === pState.selectedStation)?.label || "")}</strong>
          </p>
          ${canUseLoket() ? `<button type="button" class="btn-primary" onclick="app.openPoliRegisterModal()">+ Daftarkan Pasien di Loket</button>` : ""}
        </div>
      `;

    panel.innerHTML = `
      <div class="poli-hero-card">
        <div class="poli-hero-top">
          <div>
            <div class="poli-hero-title">🏥 E-Ashqaf — Pelayanan Poli Berantai</div>
            <div class="muted-sm">Alur Klinik Cabang Terintegrasi ke <strong>GSM App Pusat</strong> • 100% Privat Pondok Ashqaf</div>
            <div class="dash-date-nav" style="margin-top:8px;">
              <button type="button" class="dash-date-btn" onclick="app.shiftPoliDate(-1)" title="Hari sebelumnya">◀</button>
              <input type="date" class="dash-date-input" value="${esc(pState.selectedDate)}" onchange="app.setPoliDate(this.value)" />
              <button type="button" class="dash-date-btn" onclick="app.shiftPoliDate(1)" title="Hari berikutnya">▶</button>
              ${!isToday ? `<button type="button" class="dash-date-today" onclick="app.resetPoliDateToday()">Hari Ini</button>` : ""}
            </div>
          </div>
          <div class="poli-hero-actions">
            ${canUseLoket() ? `<button type="button" class="btn-primary" style="padding:10px 16px;font-size:13px;" onclick="app.openPoliRegisterModal()">🪟 + Daftar Kunjungan (Loket)</button>` : ""}
          </div>
        </div>
      </div>

      ${seedWarningHtml}

      <!-- 6-Station Pipeline Bar -->
      <div class="poli-station-strip" role="tablist">
        ${stationTabs.map(t => `
          <button type="button" class="poli-station-pill ${pState.selectedStation === t.id ? "active" : ""}" onclick="app.setPoliStationFilter('${t.id}')">
            <span class="poli-st-ico">${t.icon}</span>
            <span class="poli-st-lbl">${esc(t.label)}</span>
            <span class="poli-st-cnt ${t.count > 0 ? "has-val" : ""}">${t.count}</span>
          </button>
        `).join("")}
      </div>

      <!-- Filter Bar -->
      <div class="poli-filter-bar">
        <select class="poli-filter-sel" onchange="app.setPoliBranchFilter(this.value)" aria-label="Filter Cabang E-Ashqaf">
          <option value="all" ${pState.selectedBranch === "all" ? "selected" : ""}>🏛️ Semua Cabang E-Ashqaf</option>
          ${E_ASHQAF_BRANCHES.map(b => `<option value="${esc(b.id)}" ${pState.selectedBranch === b.id ? "selected" : ""}>${esc(b.name)}</option>`).join("")}
        </select>
        <select class="poli-filter-sel" onchange="app.setPoliFilter(this.value)" aria-label="Filter Poli">
          <option value="all" ${pState.selectedPoli === "all" ? "selected" : ""}>🏥 Semua Poli (${poliList.length})</option>
          ${poliList.map(p => `<option value="${esc(p.id)}" ${pState.selectedPoli === p.id ? "selected" : ""}>${esc(p.prefix)} • ${esc(p.name)}</option>`).join("")}
        </select>
        <input type="search" class="poli-filter-search" value="${esc(pState.searchQuery)}" placeholder="🔍 Cari nama, No. RM, NIK, atau no. antrean..." oninput="app.setPoliSearch(this.value)" />
      </div>

      <!-- Queue List -->
      <div class="poli-queue-list">
        ${cardsHtml}
      </div>
    `;
  }

  function renderQueueCard(e) {
    const stMeta = ENCOUNTER_STATUSES.find(s => s.id === e.status) || ENCOUNTER_STATUSES[0];
    const branchLabel = e.branchName || getBranchMeta(e.branchId).name;
    const regTime = formatTimeWib(e.registeredAt);
    const td = e.triageData || null;
    const keluhanShow = td?.keluhanUtama || td?.keluhanAwal || "";
    const nikMasked = e.nik && e.nik.length === 16 ? `NIK ••••${e.nik.slice(-4)}` : (e.nik ? `NIK ${e.nik}` : "NIK belum diisi");
    const nextHint = {
      arrived: "🩺 Siap dipanggil ke Stasiun 2 (Antropometri, TTV & EWS NEWS2)",
      triaged: "👨‍⚕️ Triase selesai — Siap dipanggil ke Stasiun 3 (Dokter / Terapis)",
      in_progress: "👨‍⚕️ Sedang diperiksa Dokter / Terapis (SOAP & ICD-10)",
      special_care: "🧪 Menunggu pelaksanaan tindakan / lab di Stasiun 4 (Penanganan Khusus)",
      pharmacy: "💊 Resep siap diverifikasi & diserahkan di Stasiun 5 (Farmasi & Edukasi)",
      finished: `🔒 Selesai & Terkunci${e.followUpDate ? ` • 📅 Kontrol: ${formatDateIdShort(e.followUpDate)}` : ""}${e.fhirSync?.status === "synced" ? " • ☁️ Terverifikasi GSM Pusat" : ""}`,
      cancelled: `⛔ Dibatalkan${e.cancelReason ? `: ${e.cancelReason}` : ""}`
    }[e.status] || "";

    // Compact Triage / Vitals strip once triaged (or if vitals exist)
    let triageStripHtml = "";
    if (td && (td.suhu != null || td.sistolik != null || td.bb != null || td.ewsScore != null)) {
      const vitals = [];
      if (td.sistolik != null && td.diastolik != null) vitals.push(`TD ${td.sistolik}/${td.diastolik}`);
      if (td.nadi != null) vitals.push(`N ${td.nadi}`);
      if (td.suhu != null) vitals.push(`S ${String(td.suhu).replace(".", ",")}°C`);
      if (td.rr != null) vitals.push(`RR ${td.rr}`);
      if (td.spo2 != null) vitals.push(`SpO2 ${td.spo2}%`);
      if (td.nyeri != null && td.nyeri > 0) vitals.push(`Nyeri ${td.nyeri}/10`);
      const anthro = [];
      if (td.bb != null) anthro.push(`BB ${String(td.bb).replace(".", ",")} kg`);
      if (td.tb != null) anthro.push(`TB ${String(td.tb).replace(".", ",")} cm`);
      if (td.imt != null) anthro.push(`IMT ${String(td.imt).replace(".", ",")} (${td.imtCategory || "-"})`);
      const ewsLvl = td.ewsLevel || "hijau";
      const ewsCls = ewsLvl === "merah" ? "ews-red" : (ewsLvl === "kuning" ? "ews-amber" : "ews-green");
      triageStripHtml = `
        <div class="poli-triage-strip">
          ${td.ewsScore != null ? `<span class="poli-ews-chip ${ewsCls}">EWS ${td.ewsScore} • ${esc(td.ewsLabel || ewsLvl)}</span>` : ""}
          ${vitals.length ? `<span class="poli-vital-chip">💓 ${esc(vitals.join(" • "))}</span>` : ""}
          ${anthro.length ? `<span class="poli-anthro-chip">📏 ${esc(anthro.join(" • "))}</span>` : ""}
          ${td.syncedImtId ? `<span class="poli-sync-chip">☁️ IMT Tersinkron</span>` : ""}
          ${td.alergiText ? `<span class="poli-allergy-chip">🚨 Alergi: ${esc(td.alergiText)}</span>` : ""}
        </div>
      `;
    }

    // Compact Clinical (ICD-10 / Orders / Rx) strip once examined
    let clinicalStripHtml = "";
    const icds = Array.isArray(e.soapData?.icd10Codes) ? e.soapData.icd10Codes : [];
    const orders = Array.isArray(e.specialOrders) ? e.specialOrders : [];
    const rx = getPrescriptionById(e.prescriptionId);
    if (icds.length || orders.length || rx) {
      const doneOrders = orders.filter(o => o.done).length;
      clinicalStripHtml = `
        <div class="poli-triage-strip">
          ${icds.map(d => `<span class="poli-icd-chip">${d.primary ? "⭐" : "•"} <strong class="mono">${esc(d.code)}</strong> ${esc(d.name)}</span>`).join("")}
          ${orders.length ? `<span class="poli-order-chip">🧪 Penunjang: ${doneOrders}/${orders.length} selesai</span>` : ""}
          ${rx && Array.isArray(rx.items) && rx.items.length ? `<span class="poli-rx-chip">💊 Resep: ${rx.items.length} item (${rx.status === "dispensed" ? "Sudah Diserahkan" : "Menunggu Farmasi"})</span>` : ""}
          ${e.soapData?.sentToDailySick ? `<span class="poli-sync-chip">🛏️ Masuk Pantauan Data Sakit</span>` : ""}
        </div>
      `;
    }

    return `
      <div class="poli-q-card status-${esc(e.status)}">
        <div class="poli-q-left">
          <div class="poli-q-num ${esc(stMeta.badgeClass)}">
            <span class="mono">${esc(e.queueNumber)}</span>
          </div>
          <div class="poli-q-info">
            <div class="poli-q-name-row">
              <strong>${esc(e.patientName)}</strong>
              <span class="badge-soft mono" style="font-size:11px;">${esc(e.noRm || e.patientId)}</span>
              <span class="poli-st-badge ${esc(stMeta.badgeClass)}">${stMeta.icon} ${esc(stMeta.label)}</span>
            </div>
            <div class="poli-q-meta">
              <span>🏥 <strong>${esc(e.poliName)}</strong></span>
              <span>• 🏛️ ${esc(branchLabel)}</span>
              <span>• 🪪 ${esc(nikMasked)}</span>
              ${regTime ? `<span>• 🕒 ${esc(regTime)} WIB</span>` : ""}
            </div>
            ${keluhanShow ? `<div class="poli-q-note">💬 ${td?.keluhanUtama ? "Keluhan Utama" : "Catatan Loket"}: ${esc(keluhanShow)}</div>` : ""}
            ${triageStripHtml}
            ${clinicalStripHtml}
            <div class="poli-q-hint">${esc(nextHint)}</div>
          </div>
        </div>
        <div class="poli-q-actions">
          ${(e.status === "arrived" && canUseTriage()) ? `<button type="button" class="btn-primary" style="padding:7px 12px;font-size:12px;" onclick="app.openPoliTriageModal('${esc(e.id)}')">🩺 Panggil &amp; Triase</button>` : ""}
          ${(e.status === "triaged" && canUseDoctor()) ? `<button type="button" class="btn-primary" style="padding:7px 12px;font-size:12px;background:#7C3AED;" onclick="app.openPoliDoctorModal('${esc(e.id)}')">👨‍⚕️ Periksa (Stasiun 3)</button>` : ""}
          ${(e.status === "in_progress" && canUseDoctor() && !e.locked) ? `<button type="button" class="btn-primary" style="padding:7px 12px;font-size:12px;background:#7C3AED;" onclick="app.openPoliDoctorModal('${esc(e.id)}')">👨‍⚕️ Lanjutkan Periksa</button>` : ""}
          ${(e.status === "special_care" && canUseSpecialCare() && !e.locked) ? `<button type="button" class="btn-primary" style="padding:7px 12px;font-size:12px;background:#0891B2;" onclick="app.openPoliSpecialCareModal('${esc(e.id)}')">🧪 Tindakan / Lab (Stasiun 4)</button>` : ""}
          ${(e.status === "pharmacy" && canUsePharmacy() && !e.locked) ? `<button type="button" class="btn-primary" style="padding:7px 12px;font-size:12px;background:#059669;" onclick="app.openPoliPharmacyModal('${esc(e.id)}')">💊 Serah Obat &amp; Edukasi</button>` : ""}
          ${(e.status === "finished") ? `<button type="button" class="btn-primary" style="padding:6px 10px;font-size:12px;background:#0F766E;" onclick="app.printPoliResume('${esc(e.id)}')">🖨️ Resume / Kontrol</button>` : ""}
          ${(e.status === "finished" && canWriteClinical()) ? `<button type="button" class="btn-secondary" style="padding:6px 10px;font-size:12px;" onclick="app.openPoliAdendumModal('${esc(e.id)}')">📝 Adendum${Array.isArray(e.adendums) && e.adendums.length ? ` (${e.adendums.length})` : ""}</button>` : ""}
          ${(e.status === "finished" && isAdmin()) ? `<button type="button" class="btn-secondary" style="padding:6px 10px;font-size:12px;" onclick="app.openPoliFhirModal('${esc(e.id)}')">🧬 GSM Hub JSON</button>` : ""}
          ${(e.status === "triaged" && canUseTriage() && !e.locked) ? `<button type="button" class="btn-secondary" style="padding:6px 10px;font-size:12px;" onclick="app.openPoliTriageModal('${esc(e.id)}')">✏️ Triase</button>` : ""}
          ${((e.status === "special_care" || e.status === "pharmacy") && canUseDoctor() && !e.locked) ? `<button type="button" class="btn-secondary" style="padding:6px 10px;font-size:12px;" onclick="app.openPoliDoctorModal('${esc(e.id)}')">✏️ SOAP</button>` : ""}
          <button type="button" class="btn-secondary" style="padding:6px 10px;font-size:12px;" onclick="app.openCppt('${esc(e.patientId)}')">🪪 Rekam Medis</button>
          ${(e.status === "arrived" && canUseLoket()) ? `<button type="button" class="btn-danger-outline" style="padding:6px 10px;font-size:12px;" onclick="app.cancelPoliEncounter('${esc(e.id)}')">⛔ Batal</button>` : ""}
        </div>
      </div>
    `;
  }

  // ==================== STASIUN 1: MODAL LOKET PENDAFTARAN ====================
  function openRegisterModal() {
    if (!canUseLoket()) {
      showToast("⚠️ Akun Anda belum memiliki peran klinis Loket.");
      return;
    }
    const modal = document.getElementById("modalPoliRegister");
    if (!modal) return;
    pState.regMode = "existing";
    pState.selectedPatientId = "";
    pState.selectedBranchId = pState.selectedBranch !== "all" ? pState.selectedBranch : "pusat-gsm";
    const activePolis = getActivePoliList();
    pState.selectedPoliId = activePolis[0]?.id || "";
    pState.submitting = false;

    renderRegisterModalBody();
    modal.classList.remove("hidden");
    setTimeout(() => document.getElementById("poliRegSearchInput")?.focus(), 80);
  }

  function setRegisterMode(mode) {
    pState.regMode = mode === "new" ? "new" : "existing";
    if (pState.regMode === "new") pState.selectedPatientId = "";
    renderRegisterModalBody();
  }

  function renderRegisterModalBody() {
    const body = document.getElementById("modalPoliRegisterBody");
    if (!body) return;
    const poliList = getActivePoliList();
    const statusPeranOpts = getEffectiveStatusPeranList();
    const peranPondokOpts = getEffectivePeranPondokList();
    const selectedPatient = pState.selectedPatientId
      ? getAllRekamMedisPatients().find(p => p.id === pState.selectedPatientId)
      : null;

    const existingSectionHtml = selectedPatient
      ? renderSelectedPatientBox(selectedPatient)
      : `
        <div class="form-group">
          <label>Cari Pasien di Rekam Medis Pusat (NIK / Tanggal Lahir / No. RM / Nama) *</label>
          <input type="search" id="poliRegSearchInput" placeholder="Ketik Nama, 16 digit NIK, No. RM (GSM-RM-...), atau TTL (2007-01-01 / 01/01/2007)" oninput="app.searchPoliLoketPatients()" />
          <small class="ref-hint">Otomatis mencari ke seluruh Rekam Medis Cloud + Arsip Resmi Pondok Ashqaf.</small>
        </div>
        <div id="poliRegSearchResults" class="poli-search-results">
          <div class="muted-sm" style="padding:10px;text-align:center;">Ketik minimal 2 karakter (Nama, NIK, No. RM, atau TTL) untuk mencari pasien.</div>
        </div>
      `;

    const newPatientSectionHtml = `
      <div id="poliNewDupAlert" class="dup-alert-box hidden"></div>
      <div class="two-col">
        <div class="form-group">
          <label>Nama Lengkap (KTP / KK) *</label>
          <input type="text" id="prNewNamaLengkap" required maxlength="100" placeholder="Contoh: Muhammad Fulan" oninput="app.checkPoliNewDupLive()" />
        </div>
        <div class="form-group">
          <label>Nama Panggilan (Opsional)</label>
          <input type="text" id="prNewPanggilan" maxlength="60" placeholder="Contoh: Fulan" />
        </div>
      </div>
      <div class="two-col">
        <div class="form-group">
          <label>NIK (16 Digit KTP / KK)</label>
          <input type="text" id="prNewNik" maxlength="20" inputmode="numeric" placeholder="16 digit angka (wajib untuk GSM Pusat)" oninput="app.checkPoliNewDupLive()" />
        </div>
        <div class="form-group">
          <label>Tanggal Lahir (TTL) *</label>
          <input type="date" id="prNewDob" required onchange="app.checkPoliNewDupLive()" />
        </div>
      </div>
      <div class="two-col">
        <div class="form-group">
          <label>Jenis Kelamin *</label>
          <select id="prNewGender" required>
            <option value="L">♂️ Laki-laki</option>
            <option value="P">♀️ Perempuan</option>
          </select>
        </div>
        <div class="form-group">
          <label>No. HP Pasien / Wali</label>
          <input type="tel" id="prNewHp" maxlength="30" placeholder="08xxxxxxxxxx" />
        </div>
      </div>
      <div class="two-col">
        <div class="form-group">
          <label>Status Peran di Pondok</label>
          <select id="prNewStatusPeran">
            ${statusPeranOpts.map(o => `<option value="${esc(o)}">${esc(o)}</option>`).join("")}
          </select>
        </div>
        <div class="form-group">
          <label>Peran / Divisi / Unit</label>
          <select id="prNewPeranDivisi">
            <option value="">-- Pilih Divisi / Unit --</option>
            ${peranPondokOpts.map(o => `<option value="${esc(o)}">${esc(o)}</option>`).join("")}
          </select>
        </div>
      </div>
      <div class="form-group">
        <label>Riwayat Alergi Obat / Makanan (Opsional)</label>
        <input type="text" id="prNewAlergi" maxlength="300" placeholder="Kosongkan jika tidak ada alergi" />
      </div>
      <div class="consent-box">
        <label class="check-row" style="margin:0;align-items:flex-start;">
          <input type="checkbox" id="prNewConsent" required style="margin-top:3px;" />
          <span>
            <strong>General Consent (Wajib untuk Pasien Baru) *</strong><br />
            <span class="muted-sm">Pasien/Wali menyetujui pemeriksaan layanan E-Ashqaf dan pencatatan Rekam Medis di GSM App Pusat.</span>
          </span>
        </label>
      </div>
    `;

    body.innerHTML = `
      <form onsubmit="app.submitPoliRegistration(event)">
        <div class="poli-mode-tabs">
          <button type="button" class="poli-mode-btn ${pState.regMode === "existing" ? "active" : ""}" onclick="app.setPoliRegisterMode('existing')">🔍 Cari Pasien RM</button>
          <button type="button" class="poli-mode-btn ${pState.regMode === "new" ? "active" : ""}" onclick="app.setPoliRegisterMode('new')">➕ Pasien Baru + Consent</button>
        </div>

        <div class="poli-reg-section">
          ${pState.regMode === "existing" ? existingSectionHtml : newPatientSectionHtml}
        </div>

        <div class="form-section-title" style="margin-top:14px;">🏥 Tujuan Kunjungan E-Ashqaf</div>
        <div class="two-col">
          <div class="form-group">
            <label>Tanggal Kunjungan *</label>
            <input type="date" id="prVisitDate" value="${esc(pState.selectedDate)}" required />
          </div>
          <div class="form-group">
            <label>Cabang / Unit E-Ashqaf *</label>
            <select id="prBranchId" onchange="app.setPoliRegBranch(this.value)">
              ${E_ASHQAF_BRANCHES.map(b => `<option value="${esc(b.id)}" ${pState.selectedBranchId === b.id ? "selected" : ""}>${esc(b.name)}</option>`).join("")}
            </select>
          </div>
        </div>

        <div class="form-group">
          <label>Pilih Poli Tujuan * (${poliList.length} Poli Aktif)</label>
          <div class="poli-pick-grid" id="prPoliPickGrid">
            ${poliList.map(p => `
              <button type="button" class="poli-pick-chip ${pState.selectedPoliId === p.id ? "active" : ""}" onclick="app.pickPoliForRegister('${esc(p.id)}')">
                <span class="poli-pick-prefix mono">${esc(p.prefix)}</span>
                <span class="poli-pick-name">${esc(p.name)}</span>
              </button>
            `).join("")}
          </div>
        </div>

        <div class="form-group">
          <label>Keluhan Singkat / Catatan Loket (Opsional)</label>
          <input type="text" id="prLoketNote" maxlength="300" placeholder="Contoh: Demam sejak semalam / kontrol gula darah / rujukan terapi" />
        </div>

        <div class="modal-footer">
          <button type="button" class="btn-secondary" onclick="app.closeModal('modalPoliRegister')">Batal</button>
          <button type="submit" id="btnSubmitPoliReg" class="btn-primary">🪟 Daftarkan Kunjungan &amp; Ambil Antrean</button>
        </div>
      </form>
    `;
  }

  function renderSelectedPatientBox(p) {
    const bio = p.biodata || {};
    const noRm = p.noRm || p.id;
    const nik = bio.nik || p.nik || "";
    const dob = bio.tanggalLahir || "";
    const hasConsent = Boolean(p.generalConsent?.agreed);
    const isLive = getState().patients.some(x => x.id === p.id);
    return `
      <div class="poli-selected-patient">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
          <div>
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
              <strong style="font-size:15px;">${esc(bio.namaLengkap || p.name)}</strong>
              <span class="badge-soft mono" style="font-size:11px;">${esc(noRm)}</span>
              <span class="badge-soft" style="font-size:10.5px;">${isLive ? "☁️ Cloud RM" : "📁 Arsip RM (Auto-Aktif)"}</span>
            </div>
            <div class="muted-sm" style="margin-top:4px;">
              NIK: <strong class="mono">${esc(nik || "Belum diisi")}</strong> • TTL: <strong>${esc(dob ? formatDateIdShort(dob) : "Belum diisi")}</strong> • ${esc(p.pondokRole || p.group || "Umum")}
            </div>
            ${p.alergi ? `<div style="margin-top:4px;font-size:12px;color:#B91C1C;font-weight:700;">🚨 Alergi: ${esc(p.alergi)}</div>` : ""}
          </div>
          <button type="button" class="btn-secondary" style="padding:5px 10px;font-size:11.5px;white-space:nowrap;" onclick="app.clearPoliSelectedPatient()">Ganti Pasien</button>
        </div>
        ${hasConsent
          ? `<div style="margin-top:8px;"><span class="consent-pill-ok">✅ General Consent sudah tercatat (${formatDateIdShort(String(p.generalConsent.agreedAt || "").slice(0, 10))})</span></div>`
          : `
            <div class="consent-box" style="margin-top:8px;">
              <label class="check-row" style="margin:0;align-items:flex-start;">
                <input type="checkbox" id="prExistingConsent" required style="margin-top:3px;" />
                <span>
                  <strong>Konfirmasi General Consent (Wajib Pertama Kali) *</strong><br />
                  <span class="muted-sm">Pasien/Wali menyetujui pelayanan E-Ashqaf &amp; pencatatan Rekam Medis di GSM App Pusat.</span>
                </span>
              </label>
            </div>
          `
        }
      </div>
    `;
  }

  function searchLoketPatients() {
    const input = document.getElementById("poliRegSearchInput");
    const box = document.getElementById("poliRegSearchResults");
    if (!input || !box) return;
    const raw = input.value.trim();
    if (raw.length < 2) {
      box.innerHTML = `<div class="muted-sm" style="padding:10px;text-align:center;">Ketik minimal 2 karakter (Nama, NIK, No. RM, atau TTL) untuk mencari pasien.</div>`;
      return;
    }
    const qLower = raw.toLowerCase();
    const qDob = normalizeDobQuery(raw);
    const qDigits = raw.replace(/[^\d]/g, "");
    const allRm = getAllRekamMedisPatients();
    const liveIds = new Set(getState().patients.map(x => x.id));

    const scored = [];
    for (const p of allRm) {
      const bio = p.biodata || {};
      const fullName = String(bio.namaLengkap || p.name || "");
      const shortName = String(p.name || "");
      const aliases = Array.isArray(p._aliasNames) ? p._aliasNames.join(" ") : "";
      const noRm = String(p.noRm || p.id || "");
      const nik = cleanNik16(bio.nik || p.nik || "");
      const dob = String(bio.tanggalLahir || "");

      let score = 0;
      if (qDigits.length >= 6 && nik && nik.includes(qDigits)) score += 100;
      if (noRm.toLowerCase() === qLower) score += 95;
      else if (noRm.toLowerCase().includes(qLower)) score += 60;
      if (qDob.length >= 6 && dob && dob.includes(qDob)) score += 85;
      if (fullName.toLowerCase().startsWith(qLower) || shortName.toLowerCase().startsWith(qLower)) score += 50;
      else if (`${fullName} ${shortName} ${aliases}`.toLowerCase().includes(qLower)) score += 30;

      if (score > 0) scored.push({ p, score });
    }

    scored.sort((a, b) => b.score - a.score || String(a.p.name || "").localeCompare(String(b.p.name || "")));
    const top = scored.slice(0, 12);

    if (!top.length) {
      box.innerHTML = `
        <div class="poli-search-empty">
          <div>Tidak ditemukan pasien dengan kata kunci "<strong>${esc(raw)}</strong>".</div>
          <button type="button" class="btn-primary" style="margin-top:8px;padding:7px 12px;font-size:12px;" onclick="app.setPoliRegisterMode('new')">➕ Daftarkan sebagai Pasien Baru</button>
        </div>
      `;
      return;
    }

    box.innerHTML = top.map(({ p }) => {
      const bio = p.biodata || {};
      const noRm = p.noRm || p.id;
      const nik = bio.nik || p.nik || "";
      const dob = bio.tanggalLahir || "";
      const isLive = liveIds.has(p.id);
      return `
        <button type="button" class="poli-search-row" onclick="app.pickPoliExistingPatient('${esc(p.id)}')">
          <div style="text-align:left;min-width:0;flex:1;">
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
              <strong>${esc(bio.namaLengkap || p.name)}</strong>
              <span class="badge-soft mono" style="font-size:10.5px;">${esc(noRm)}</span>
              <span class="badge-soft" style="font-size:10px;">${isLive ? "☁️ Cloud" : "📁 Arsip RM"}</span>
            </div>
            <div class="muted-sm" style="font-size:11.5px;margin-top:2px;">
              NIK: <span class="mono">${esc(nik || "-")}</span> • TTL: ${esc(dob ? formatDateIdShort(dob) : "-")} • ${esc(p.pondokRole || p.group || "Umum")}
            </div>
          </div>
          <span class="poli-pick-cta">Pilih →</span>
        </button>
      `;
    }).join("");
  }

  function pickExistingPatient(patientId) {
    pState.regMode = "existing";
    pState.selectedPatientId = patientId;
    renderRegisterModalBody();
  }

  function clearSelectedPatient() {
    pState.selectedPatientId = "";
    renderRegisterModalBody();
    setTimeout(() => document.getElementById("poliRegSearchInput")?.focus(), 50);
  }

  function setRegBranch(branchId) {
    pState.selectedBranchId = branchId || "pusat-gsm";
  }

  function pickPoliForRegister(poliId) {
    pState.selectedPoliId = poliId;
    document.querySelectorAll("#prPoliPickGrid .poli-pick-chip").forEach(btn => {
      const oc = btn.getAttribute("onclick") || "";
      btn.classList.toggle("active", oc.includes(`'${poliId}'`));
    });
  }

  function checkNewPatientDupLive() {
    const alertEl = document.getElementById("poliNewDupAlert");
    if (!alertEl) return [];
    const nik = document.getElementById("prNewNik")?.value || "";
    const name = document.getElementById("prNewNamaLengkap")?.value || "";
    const tanggalLahir = document.getElementById("prNewDob")?.value || "";
    const dups = findDuplicatePatientsByNikOrDob({ nik, name, tanggalLahir }, getAllRekamMedisPatients(), "");
    if (!dups.length) {
      alertEl.classList.add("hidden");
      alertEl.innerHTML = "";
      return [];
    }
    alertEl.classList.remove("hidden");
    alertEl.innerHTML = `
      <strong>🛑 Pasien Sudah Terdaftar di Rekam Medis Pusat!</strong>
      <div style="margin-top:6px;display:flex;flex-direction:column;gap:6px;">
        ${dups.slice(0, 3).map(d => `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;background:#fff;padding:6px 8px;border-radius:8px;border:1px solid #FECACA;">
            <span style="font-size:12px;"><strong>${esc(d.patient.biodata?.namaLengkap || d.patient.name)}</strong> (${esc(d.patient.noRm || d.patient.id)}) — ${esc(d.reasons.join(" & "))}</span>
            <button type="button" class="btn-primary" style="padding:4px 10px;font-size:11.5px;" onclick="app.pickPoliExistingPatient('${esc(d.patient.id)}')">Gunakan Pasien Ini</button>
          </div>
        `).join("")}
      </div>
    `;
    return dups;
  }

  async function ensureMasterPoliExistsInCloud(poliObj) {
    const st = getState();
    if ((st.masterPoli || []).some(p => p.id === poliObj.id)) return;
    if (!isAdmin()) return;
    const nowIso = new Date().toISOString();
    await setDoc(doc(db, "masterPoli", poliObj.id), {
      ...poliObj,
      createdBy: st.profile.email,
      updatedAt: nowIso,
      updatedBy: st.profile.email
    });
  }

  async function submitRegistration(e) {
    e.preventDefault();
    if (pState.submitting || !canUseLoket()) return;
    const st = getState();
    const visitDate = (document.getElementById("prVisitDate")?.value || getLocalTodayIso()).trim().slice(0, 10);
    const branchId = document.getElementById("prBranchId")?.value || pState.selectedBranchId || "pusat-gsm";
    const branchMeta = getBranchMeta(branchId);
    const poliList = getActivePoliList();
    const poli = poliList.find(x => x.id === pState.selectedPoliId) || poliList[0];
    const loketNote = (document.getElementById("prLoketNote")?.value || "").trim().slice(0, 300);

    if (!poli) {
      showToast("⚠️ Pilih Poli Tujuan terlebih dahulu.");
      return;
    }

    let targetPatientId = "";
    let targetPatientName = "";
    let targetNoRm = "";
    let targetNik = "";

    const nowIso = new Date().toISOString();
    const allRm = getAllRekamMedisPatients();

    if (pState.regMode === "existing") {
      if (!pState.selectedPatientId) {
        showToast("⚠️ Cari dan pilih pasien dari Rekam Medis terlebih dahulu.");
        return;
      }
      const p = allRm.find(x => x.id === pState.selectedPatientId);
      if (!p) {
        showToast("⚠️ Data pasien tidak ditemukan.");
        return;
      }
      const hasConsent = Boolean(p.generalConsent?.agreed);
      const consentChecked = hasConsent || Boolean(document.getElementById("prExistingConsent")?.checked);
      if (!consentChecked) {
        showToast("⚠️ Centang General Consent terlebih dahulu sebelum mendaftarkan kunjungan.");
        return;
      }

      // Check active duplicate encounter today in same Poli
      const dupVisit = pState.encounters.find(enc =>
        enc.date === visitDate &&
        enc.patientId === p.id &&
        enc.poliId === poli.id &&
        ACTIVE_STATUS_SET.has(enc.status)
      );
      if (dupVisit) {
        if (!confirm(`Pasien ${p.name} sudah terdaftar aktif hari ini di ${poli.name} dengan nomor antrean ${dupVisit.queueNumber}.\nTetap buat nomor antrean baru?`)) {
          return;
        }
      }

      targetPatientId = p.id;
      targetPatientName = String(p.biodata?.namaLengkap || p.name || "Pasien").slice(0, 120);
      targetNoRm = generateNoRmForPatient(p, allRm);
      targetNik = cleanNik16(p.biodata?.nik || p.nik || "");

      pState.submitting = true;
      const btn = document.getElementById("btnSubmitPoliReg");
      if (btn) btn.disabled = true;

      try {
        const isLive = st.patients.some(x => x.id === p.id);
        const gcObj = hasConsent
          ? p.generalConsent
          : { agreed: true, agreedAt: nowIso, recordedBy: st.profile.email };

        if (!isLive) {
          // Promote archive-only RM patient to live Cloud /patients/{id}
          const bio = p.biodata || {};
          const firstSeen = (typeof p.firstSeen === "string" && p.firstSeen.length === 10) ? p.firstSeen : visitDate;
          const lastSeen = (typeof p.lastSeen === "string" && p.lastSeen.length === 10) ? p.lastSeen : firstSeen;
          await setDoc(doc(db, "patients", p.id), {
            id: p.id,
            noRm: targetNoRm,
            key: String(p.key || normalizeNameKey(targetPatientName)).slice(0, 100),
            name: String(p.name || targetPatientName).slice(0, 100),
            group: String(p.group || "Umum").slice(0, 60),
            divisi: String(p.divisi || "").slice(0, 80),
            firstSeen,
            lastSeen,
            triage: "sembuh",
            status: "sembuh",
            trend: "stabil",
            flags: [],
            currentHariKe: 1,
            dischargedDate: null,
            isCluster: false,
            checkinCount: Math.max(0, parseInt(p.checkinCount, 10) || 0),
            ...(p.gender === "L" || p.gender === "P" ? { gender: p.gender } : {}),
            ...(p.roleType === "pengurus" || p.roleType === "santri" ? { roleType: p.roleType } : {}),
            ...(p.pondokRole ? { pondokRole: String(p.pondokRole).slice(0, 60) } : {}),
            ...(p.alergi ? { alergi: String(p.alergi).slice(0, 300) } : {}),
            biodata: bio,
            generalConsent: gcObj,
            updatedAt: nowIso,
            updatedBy: st.profile.email
          });
        } else if (!hasConsent || !p.noRm) {
          await setDoc(doc(db, "patients", p.id), {
            noRm: targetNoRm,
            generalConsent: gcObj,
            updatedAt: nowIso,
            updatedBy: st.profile.email
          }, { merge: true });
        }

        await createAtomicEncounter({
          visitDate, branchMeta, poli,
          patientId: targetPatientId,
          patientName: targetPatientName,
          noRm: targetNoRm,
          nik: targetNik,
          loketNote,
          nowIso
        });
      } catch (err) {
        console.error("Poli register existing error:", err);
        showToast("❌ Gagal mendaftarkan kunjungan: " + err.message);
      } finally {
        pState.submitting = false;
        if (btn) btn.disabled = false;
      }
      return;
    }

    // ==================== MODE B: PASIEN BARU DI LOKET ====================
    const fullName = (document.getElementById("prNewNamaLengkap")?.value || "").trim().slice(0, 100);
    const panggilan = (document.getElementById("prNewPanggilan")?.value || "").trim().slice(0, 60);
    const nik = cleanNik16(document.getElementById("prNewNik")?.value || "");
    const dob = (document.getElementById("prNewDob")?.value || "").trim().slice(0, 10);
    const gender = document.getElementById("prNewGender")?.value === "P" ? "P" : "L";
    const hp = (document.getElementById("prNewHp")?.value || "").trim().slice(0, 30);
    const statusPeran = (document.getElementById("prNewStatusPeran")?.value || "Santri Belajar").trim().slice(0, 60);
    const peranDivisi = (document.getElementById("prNewPeranDivisi")?.value || "").trim().slice(0, 80);
    const alergi = (document.getElementById("prNewAlergi")?.value || "").trim().slice(0, 300);
    const consentOk = Boolean(document.getElementById("prNewConsent")?.checked);

    if (!fullName || dob.length !== 10) {
      showToast("⚠️ Nama Lengkap dan Tanggal Lahir wajib diisi.");
      return;
    }
    if (nik && nik.length !== 16) {
      showToast("⚠️ NIK harus tepat 16 digit angka (atau kosongkan sementara).");
      return;
    }
    if (!consentOk) {
      showToast("⚠️ General Consent wajib dicentang untuk pasien baru.");
      return;
    }

    const dups = checkNewPatientDupLive();
    if (dups.length) {
      showToast("🛑 Pasien sudah terdaftar di RM! Klik 'Gunakan Pasien Ini' pada kotak peringatan merah.");
      return;
    }

    pState.submitting = true;
    const btn = document.getElementById("btnSubmitPoliReg");
    if (btn) btn.disabled = true;

    try {
      const newNoRm = generateNoRmForPatient({ id: "" }, allRm);
      const roleType = isPengurusStatusPeran(statusPeran) ? "pengurus" : "santri";
      const groupLabel = roleType === "pengurus" ? "Pengurus" : "Santri";

      await setDoc(doc(db, "patients", newNoRm), {
        id: newNoRm,
        noRm: newNoRm,
        key: normalizeNameKey(panggilan || fullName).slice(0, 100),
        name: (panggilan || fullName).slice(0, 100),
        group: groupLabel,
        divisi: peranDivisi,
        firstSeen: visitDate,
        lastSeen: visitDate,
        triage: "sembuh",
        status: "sembuh",
        trend: "stabil",
        flags: [],
        currentHariKe: 1,
        dischargedDate: null,
        isCluster: false,
        checkinCount: 0,
        gender,
        roleType,
        pondokRole: statusPeran,
        ...(alergi ? { alergi } : {}),
        biodata: {
          namaLengkap: fullName,
          nik,
          tempatLahir: "",
          tanggalLahir: dob,
          agama: "Islam",
          statusNikah: "",
          noHp: hp,
          bpjsNo: "",
          alamat: "",
          pendidikan: "",
          pekerjaan: statusPeran,
          waliNama: "",
          waliHp: ""
        },
        generalConsent: {
          agreed: true,
          agreedAt: nowIso,
          recordedBy: st.profile.email
        },
        updatedAt: nowIso,
        updatedBy: st.profile.email
      });

      writeAuditLog({
        entity: "patient",
        docId: newNoRm,
        action: "create",
        summary: `Loket E-Ashqaf: Pasien baru ${fullName} (${newNoRm}) + General Consent`,
        after: { noRm: newNoRm, fullName, dob, hasNik: nik.length === 16, generalConsent: true }
      });

      await createAtomicEncounter({
        visitDate, branchMeta, poli,
        patientId: newNoRm,
        patientName: fullName,
        noRm: newNoRm,
        nik,
        loketNote,
        nowIso
      });
    } catch (err) {
      console.error("Poli register new patient error:", err);
      showToast("❌ Gagal membuat pasien & antrean: " + err.message);
    } finally {
      pState.submitting = false;
      if (btn) btn.disabled = false;
    }
  }

  async function createAtomicEncounter({ visitDate, branchMeta, poli, patientId, patientName, noRm, nik, loketNote, nowIso }) {
    const st = getState();
    await ensureMasterPoliExistsInCloud(poli);

    const counterId = `${visitDate}_${poli.id}`.slice(0, 80);
    const counterRef = doc(db, "poliQueueCounters", counterId);
    const rand = Math.random().toString(36).slice(2, 6);
    const encId = `enc-${visitDate.replace(/-/g, "")}-${poli.prefix.toLowerCase()}-${Date.now().toString(36)}-${rand}`.slice(0, 80);
    const encRef = doc(db, "encounters", encId);

    const assignedQueue = await runTransaction(db, async (tx) => {
      const cSnap = await tx.get(counterRef);
      const nextSeq = cSnap.exists() ? (Number(cSnap.data().lastSeq) || 0) + 1 : 1;
      const queueNumber = `${poli.prefix}-${String(nextSeq).padStart(3, "0")}`;

      tx.set(counterRef, {
        id: counterId,
        date: visitDate,
        poliId: poli.id,
        lastSeq: nextSeq,
        updatedAt: nowIso,
        updatedBy: st.profile.email
      });

      tx.set(encRef, {
        id: encId,
        queueNumber,
        queueSeq: nextSeq,
        date: visitDate,
        patientId,
        patientName: String(patientName || "Pasien").slice(0, 120),
        noRm: String(noRm || patientId).slice(0, 40),
        nik: cleanNik16(nik),
        branchId: branchMeta.id,
        branchName: branchMeta.name,
        poliId: poli.id,
        poliName: poli.name,
        status: "arrived",
        triageData: loketNote ? { keluhanAwal: loketNote } : null,
        soapData: null,
        specialOrders: [],
        prescriptionId: null,
        followUpDate: "",
        educationNote: "",
        fhirSync: {
          status: "pending",
          encounterIhsId: "",
          lastSyncedAt: null
        },
        locked: false,
        lockedAt: null,
        lockedBy: null,
        adendums: [],
        registeredBy: st.profile.name || st.profile.email,
        registeredAt: nowIso,
        createdBy: st.profile.email,
        updatedAt: nowIso,
        updatedBy: st.profile.email
      });

      return { queueNumber, nextSeq };
    });

    writeAuditLog({
      entity: "encounter",
      docId: encId,
      action: "create",
      summary: `Loket ${branchMeta.short}: ${assignedQueue.queueNumber} — ${patientName} (${poli.name})`,
      after: { queueNumber: assignedQueue.queueNumber, poliId: poli.id, branchId: branchMeta.id, patientId, noRm }
    });

    pState.selectedDate = visitDate;
    pState.selectedStation = "active";
    closeModal("modalPoliRegister");
    render();
    showToast(`✅ Terdaftar! Antrean ${assignedQueue.queueNumber} (${poli.name}) — ${patientName}`);
  }

  async function cancelEncounter(encounterId) {
    if (!canUseLoket()) return;
    const enc = pState.encounters.find(x => x.id === encounterId);
    if (!enc || enc.locked) return;
    const reason = prompt(`Alasan membatalkan antrean ${enc.queueNumber} (${enc.patientName})?`, "Pasien berhalangan / salah poli");
    if (reason === null) return;
    const st = getState();
    const nowIso = new Date().toISOString();
    try {
      await setDoc(doc(db, "encounters", encounterId), {
        status: "cancelled",
        cancelReason: String(reason || "Dibatalkan di Loket").trim().slice(0, 300),
        updatedAt: nowIso,
        updatedBy: st.profile.email
      }, { merge: true });
      writeAuditLog({
        entity: "encounter",
        docId: encounterId,
        action: "cancel",
        summary: `Batalkan antrean ${enc.queueNumber} (${enc.patientName}): ${reason || "-"}`
      });
      showToast(`⛔ Antrean ${enc.queueNumber} dibatalkan`);
    } catch (err) {
      showToast("❌ Gagal membatalkan antrean: " + err.message);
    }
  }

  // ==================== STASIUN 2: ANTROPOMETRI & ASESMEN AWAL (TRIASE) ====================
  function resolveEncounterPatient(enc) {
    if (!enc) return null;
    const allRm = getAllRekamMedisPatients();
    return allRm.find(p => p.id === enc.patientId)
      || allRm.find(p => enc.noRm && String(p.noRm || p.id).toUpperCase() === String(enc.noRm).toUpperCase())
      || null;
  }

  function openTriageModal(encounterId) {
    if (!canUseTriage()) {
      showToast("⚠️ Akun Anda belum memiliki peran klinis Perawat / Triase.");
      return;
    }
    const enc = pState.encounters.find(x => x.id === encounterId);
    if (!enc) {
      showToast("⚠️ Data kunjungan tidak ditemukan.");
      return;
    }
    if (enc.locked) {
      showToast("🔒 Kunjungan ini sudah selesai & terkunci.");
      return;
    }
    const modal = document.getElementById("modalPoliTriage");
    const body = document.getElementById("modalPoliTriageBody");
    if (!modal || !body) return;

    pState.triageEncounterId = enc.id;
    pState.submitting = false;

    const p = resolveEncounterPatient(enc);
    const td = enc.triageData || {};
    const gender = p?.gender === "P" ? "P" : "L";
    const ageYears = p ? resolvePatientAgeYears(p, enc.date) : null;
    const kelompok = p?.pondokRole || p?.divisi || p?.group || "Umum";
    const alergiInit = td.alergiText !== undefined ? td.alergiText : (p?.alergi || "");
    const keluhanInit = td.keluhanUtama || td.keluhanAwal || "";

    const fmtNum = (v) => (v != null && v !== "" ? String(v) : "");

    body.innerHTML = `
      <form onsubmit="app.submitPoliTriage(event)">
        <div class="poli-triage-banner">
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
            <span class="poli-q-num st-triaged mono" style="min-width:60px;padding:6px 10px;">${esc(enc.queueNumber)}</span>
            <div>
              <div style="font-weight:800;font-size:15px;">${esc(enc.patientName)} <span class="badge-soft mono" style="font-size:11px;">${esc(enc.noRm || enc.patientId)}</span></div>
              <div class="muted-sm">
                ${gender === "P" ? "♀️ Perempuan" : "♂️ Laki-laki"}${ageYears != null ? ` • <strong>${ageYears} thn</strong>` : " • Usia belum diisi"} • ${esc(kelompok)} • <strong>${esc(enc.poliName)}</strong>
              </div>
            </div>
          </div>
          ${td.keluhanAwal ? `<div class="muted-sm" style="margin-top:6px;">🪟 Catatan Loket: <em>${esc(td.keluhanAwal)}</em></div>` : ""}
        </div>

        <!-- 1. KELUHAN UTAMA & ALERGI -->
        <div class="form-section-title" style="margin-top:12px;">1️⃣ Keluhan Utama &amp; Cek Ulang Alergi</div>
        <div class="form-group">
          <label>Keluhan Utama Pasien *</label>
          <div class="poli-quick-tags">
            ${KELUHAN_QUICK_TAGS.map(tag => `<button type="button" class="poli-qtag-btn" onclick="app.appendPoliTriageKeluhan('${esc(tag)}')">+ ${esc(tag)}</button>`).join("")}
          </div>
          <textarea id="ptKeluhanUtama" rows="2" required maxlength="500" placeholder="Contoh: Demam 2 hari, batuk berdahak, pusing...">${esc(keluhanInit)}</textarea>
        </div>
        <div class="two-col">
          <div class="form-group">
            <label>🚨 Cek Ulang Alergi Obat / Makanan (Sinkron ke RM)</label>
            <input type="text" id="ptAlergi" maxlength="300" value="${esc(alergiInit)}" placeholder="Kosongkan jika tidak ada alergi" style="${alergiInit ? "border-color:#EF4444;background:#FEF2F2;" : ""}" />
          </div>
          <div class="form-group">
            <label>Riwayat Singkat / Obat Sebelumnya (Opsional)</label>
            <input type="text" id="ptRiwayatSingkat" maxlength="300" value="${esc(td.riwayatSingkat || "")}" placeholder="Contoh: Sudah minum Paracetamol pagi tadi" />
          </div>
        </div>

        <!-- 2. ANTROPOMETRI & AUTO-IMT -->
        <div class="form-section-title" style="margin-top:12px;">2️⃣ Antropometri (Auto-Hitung IMT/U Kemenkes RI)</div>
        <div class="three-col-triage">
          <div class="form-group">
            <label>Berat Badan (kg)</label>
            <input type="text" id="ptBb" inputmode="decimal" value="${esc(fmtNum(td.bb))}" placeholder="Contoh: 54,5" oninput="app.updatePoliTriageLive()" />
          </div>
          <div class="form-group">
            <label>Tinggi Badan (cm)</label>
            <input type="text" id="ptTb" inputmode="decimal" value="${esc(fmtNum(td.tb))}" placeholder="Contoh: 162" oninput="app.updatePoliTriageLive()" />
          </div>
          <div class="form-group">
            <label>Lingkar Perut (cm)</label>
            <input type="text" id="ptLp" inputmode="decimal" value="${esc(fmtNum(td.lp))}" placeholder="Opsional: 78" oninput="app.updatePoliTriageLive()" />
          </div>
        </div>
        <div id="ptImtLiveBox" class="poli-live-box"></div>
        <label class="check-row" style="margin-top:6px;">
          <input type="checkbox" id="ptSyncImt" checked />
          <span>☁️ Sinkronkan otomatis ke riwayat <strong>Antropometri (IMT)</strong> jika BB terisi</span>
        </label>

        <!-- 3. TTV & EWS NEWS2 -->
        <div class="form-section-title" style="margin-top:12px;">3️⃣ Tanda-Tanda Vital (TTV) &amp; Skoring EWS NEWS2</div>
        <div class="three-col-triage">
          <div class="form-group">
            <label>Sistolik (mmHg)</label>
            <input type="number" id="ptSistolik" min="40" max="300" value="${esc(fmtNum(td.sistolik))}" placeholder="110" oninput="app.updatePoliTriageLive()" />
          </div>
          <div class="form-group">
            <label>Diastolik (mmHg)</label>
            <input type="number" id="ptDiastolik" min="20" max="200" value="${esc(fmtNum(td.diastolik))}" placeholder="75" oninput="app.updatePoliTriageLive()" />
          </div>
          <div class="form-group">
            <label>Nadi (x/menit)</label>
            <input type="number" id="ptNadi" min="20" max="250" value="${esc(fmtNum(td.nadi))}" placeholder="80" oninput="app.updatePoliTriageLive()" />
          </div>
          <div class="form-group">
            <label>Suhu (°C)</label>
            <input type="text" id="ptSuhu" inputmode="decimal" value="${esc(fmtNum(td.suhu))}" placeholder="36,6" oninput="app.updatePoliTriageLive()" />
          </div>
          <div class="form-group">
            <label>Napas / RR (x/mnt)</label>
            <input type="number" id="ptRr" min="5" max="80" value="${esc(fmtNum(td.rr))}" placeholder="18" oninput="app.updatePoliTriageLive()" />
          </div>
          <div class="form-group">
            <label>SpO2 (%)</label>
            <input type="number" id="ptSpo2" min="50" max="100" value="${esc(fmtNum(td.spo2))}" placeholder="98" oninput="app.updatePoliTriageLive()" />
          </div>
        </div>
        <div class="two-col">
          <div class="form-group">
            <label>Kesadaran (AVPU)</label>
            <select id="ptKesadaran" onchange="app.updatePoliTriageLive()">
              ${["Sadar", "Lemah", "Mengantuk", "Bingung"].map(k => `<option value="${k}" ${(td.kesadaran || "Sadar") === k ? "selected" : ""}>${k}</option>`).join("")}
            </select>
          </div>
          <div class="form-group">
            <label>Skala Nyeri (0 = Tidak Nyeri, 10 = Berat)</label>
            <div style="display:flex;align-items:center;gap:10px;">
              <input type="range" id="ptNyeri" min="0" max="10" value="${esc(td.nyeri ?? 0)}" style="flex:1;" oninput="app.updatePoliTriageLive()" />
              <strong id="ptNyeriVal" class="mono" style="min-width:36px;text-align:center;">${esc(td.nyeri ?? 0)}/10</strong>
            </div>
          </div>
        </div>
        <div id="ptEwsLiveBox" class="poli-live-box"></div>

        <div class="modal-footer">
          <button type="button" class="btn-secondary" onclick="app.closeModal('modalPoliTriage')">Batal</button>
          <button type="submit" id="btnSubmitPoliTriage" class="btn-primary">✅ Simpan Triase &amp; Kirim ke Dokter/Terapis</button>
        </div>
      </form>
    `;

    updateTriageLivePreview();
    modal.classList.remove("hidden");
  }

  function appendTriageKeluhan(tag) {
    const el = document.getElementById("ptKeluhanUtama");
    if (!el) return;
    const cur = el.value.trim();
    const parts = cur ? cur.split(/\s*,\s*/).filter(Boolean) : [];
    if (!parts.some(x => x.toLowerCase() === tag.toLowerCase())) {
      parts.push(tag);
      el.value = parts.join(", ");
    }
    el.focus();
  }

  function updateTriageLivePreview() {
    const enc = pState.encounters.find(x => x.id === pState.triageEncounterId);
    const p = resolveEncounterPatient(enc);
    const gender = p?.gender === "P" ? "P" : "L";
    const ageYears = p ? resolvePatientAgeYears(p, enc?.date) : null;
    const kelompok = p?.pondokRole || p?.divisi || p?.group || "Umum";

    const bb = parseDec(document.getElementById("ptBb")?.value);
    const tb = parseDec(document.getElementById("ptTb")?.value);
    const sistolik = parseIntOpt(document.getElementById("ptSistolik")?.value);
    const diastolik = parseIntOpt(document.getElementById("ptDiastolik")?.value);
    const nadi = parseIntOpt(document.getElementById("ptNadi")?.value);
    const suhu = parseDec(document.getElementById("ptSuhu")?.value);
    const rr = parseIntOpt(document.getElementById("ptRr")?.value);
    const spo2 = parseIntOpt(document.getElementById("ptSpo2")?.value);
    const kesadaran = document.getElementById("ptKesadaran")?.value || "Sadar";
    const nyeri = parseIntOpt(document.getElementById("ptNyeri")?.value) ?? 0;

    const nyeriValEl = document.getElementById("ptNyeriVal");
    if (nyeriValEl) nyeriValEl.textContent = `${nyeri}/10`;

    // 1. Live IMT preview
    const imtBox = document.getElementById("ptImtLiveBox");
    if (imtBox) {
      if (bb != null && !Number.isNaN(bb) && tb != null && !Number.isNaN(tb) && bb >= 2 && tb >= 40) {
        const cls = classifyImt({ bb, tb, gender, ageYears, kelompok });
        const toneCls = cls.tone === "normal" ? "is-ok" : (cls.tone === "danger" || cls.tone === "obese" ? "is-danger" : "is-warn");
        imtBox.className = `poli-live-box ${toneCls}`;
        imtBox.innerHTML = `
          <div><strong>📏 IMT: ${String(cls.imt).replace(".", ",")}</strong> • <strong>${esc(cls.category)}</strong> <span class="badge-soft" style="font-size:10.5px;">${esc(cls.standardUsed)}</span></div>
          ${cls.detail ? `<div class="muted-sm" style="margin-top:2px;">${esc(cls.detail)}</div>` : ""}
        `;
      } else {
        imtBox.className = "poli-live-box";
        imtBox.innerHTML = `<span class="muted-sm">Isi Berat Badan (kg) &amp; Tinggi Badan (cm) untuk hitung otomatis IMT/U Kemenkes RI.</span>`;
      }
    }

    // 2. Live EWS NEWS2 preview
    const ewsBox = document.getElementById("ptEwsLiveBox");
    if (ewsBox) {
      const ews = computeEwsNews2({
        suhu: Number.isNaN(suhu) ? null : suhu,
        sistolik: Number.isNaN(sistolik) ? null : sistolik,
        diastolik: Number.isNaN(diastolik) ? null : diastolik,
        nadi: Number.isNaN(nadi) ? null : nadi,
        rr: Number.isNaN(rr) ? null : rr,
        spo2: Number.isNaN(spo2) ? null : spo2,
        kesadaran,
        nyeri
      });
      const ewsCls = ews.level === "merah" ? "is-danger" : (ews.level === "kuning" ? "is-warn" : "is-ok");
      const bpWarn = (sistolik != null && diastolik != null && !Number.isNaN(sistolik) && !Number.isNaN(diastolik) && sistolik <= diastolik)
        ? `<div style="color:#B91C1C;font-weight:700;margin-top:3px;">⚠️ Sistolik harus lebih besar daripada Diastolik!</div>`
        : "";
      ewsBox.className = `poli-live-box ${ewsCls}`;
      ewsBox.innerHTML = `
        <div><strong>⚡ Skor EWS NEWS2: ${ews.score}</strong> — <strong>${esc(ews.label)}</strong></div>
        ${ews.reasons?.length ? `<div class="muted-sm" style="margin-top:2px;">Catatan klinis: ${esc(ews.reasons.join(" • "))}</div>` : `<div class="muted-sm" style="margin-top:2px;">Semua parameter TTV yang diisi dalam batas stabil.</div>`}
        ${bpWarn}
      `;
    }
  }

  async function submitTriage(e) {
    e.preventDefault();
    if (pState.submitting || !canUseTriage()) return;
    const enc = pState.encounters.find(x => x.id === pState.triageEncounterId);
    if (!enc || enc.locked) {
      showToast("⚠️ Kunjungan tidak ditemukan atau sudah terkunci.");
      return;
    }

    const keluhanUtama = (document.getElementById("ptKeluhanUtama")?.value || "").trim().slice(0, 500);
    const alergiText = (document.getElementById("ptAlergi")?.value || "").trim().slice(0, 300);
    const riwayatSingkat = (document.getElementById("ptRiwayatSingkat")?.value || "").trim().slice(0, 300);
    const bb = parseDec(document.getElementById("ptBb")?.value);
    const tb = parseDec(document.getElementById("ptTb")?.value);
    const lp = parseDec(document.getElementById("ptLp")?.value);
    const sistolik = parseIntOpt(document.getElementById("ptSistolik")?.value);
    const diastolik = parseIntOpt(document.getElementById("ptDiastolik")?.value);
    const nadi = parseIntOpt(document.getElementById("ptNadi")?.value);
    const suhu = parseDec(document.getElementById("ptSuhu")?.value);
    const rr = parseIntOpt(document.getElementById("ptRr")?.value);
    const spo2 = parseIntOpt(document.getElementById("ptSpo2")?.value);
    const kesadaran = document.getElementById("ptKesadaran")?.value || "Sadar";
    const nyeri = parseIntOpt(document.getElementById("ptNyeri")?.value) ?? 0;
    const syncImtChecked = Boolean(document.getElementById("ptSyncImt")?.checked);

    // Strict clinical range validations
    if (!keluhanUtama) { showToast("⚠️ Keluhan Utama wajib diisi."); return; }
    if (bb != null && (Number.isNaN(bb) || bb < 2 || bb > 300)) { showToast("⚠️ Berat Badan harus antara 2–300 kg."); return; }
    if (tb != null && (Number.isNaN(tb) || tb < 40 || tb > 250)) { showToast("⚠️ Tinggi Badan harus antara 40–250 cm."); return; }
    if (lp != null && (Number.isNaN(lp) || lp < 20 || lp > 200)) { showToast("⚠️ Lingkar Perut harus antara 20–200 cm."); return; }
    if (sistolik != null && (Number.isNaN(sistolik) || sistolik < 40 || sistolik > 300)) { showToast("⚠️ Sistolik harus antara 40–300 mmHg."); return; }
    if (diastolik != null && (Number.isNaN(diastolik) || diastolik < 20 || diastolik > 200)) { showToast("⚠️ Diastolik harus antara 20–200 mmHg."); return; }
    if (sistolik != null && diastolik != null && sistolik <= diastolik) { showToast("⚠️ Sistolik harus lebih besar daripada Diastolik."); return; }
    if (nadi != null && (Number.isNaN(nadi) || nadi < 20 || nadi > 250)) { showToast("⚠️ Nadi harus antara 20–250 x/menit."); return; }
    if (suhu != null && (Number.isNaN(suhu) || suhu < 30 || suhu > 45)) { showToast("⚠️ Suhu badan harus antara 30–45°C."); return; }
    if (rr != null && (Number.isNaN(rr) || rr < 5 || rr > 80)) { showToast("⚠️ Napas (RR) harus antara 5–80 x/menit."); return; }
    if (spo2 != null && (Number.isNaN(spo2) || spo2 < 50 || spo2 > 100)) { showToast("⚠️ SpO2 harus antara 50–100%."); return; }
    if (nyeri < 0 || nyeri > 10) { showToast("⚠️ Skala Nyeri harus 0–10."); return; }

    const st = getState();
    const p = resolveEncounterPatient(enc);
    const gender = p?.gender === "P" ? "P" : "L";
    const ageYears = p ? resolvePatientAgeYears(p, enc.date) : null;
    const kelompok = String(p?.pondokRole || p?.divisi || p?.group || "Umum").slice(0, 80);

    const imtCls = (bb != null && tb != null)
      ? classifyImt({ bb, tb, gender, ageYears, kelompok })
      : { imt: null, category: "Menunggu TB", standardUsed: ageYears != null && ageYears <= 18 ? (ageYears <= 4 ? "IMT/U (0-4 thn)" : "IMT/U (5-18 thn)") : "IMT Dewasa" };
    const safeImtVal = (imtCls.imt != null && imtCls.imt >= 5 && imtCls.imt <= 80) ? imtCls.imt : null;

    const ews = computeEwsNews2({ suhu, sistolik, diastolik, nadi, rr, spo2, kesadaran, nyeri });
    const nowIso = new Date().toISOString();

    pState.submitting = true;
    const btn = document.getElementById("btnSubmitPoliTriage");
    if (btn) btn.disabled = true;

    try {
      // Step A: Auto-sync to /imtRecords/{detId} if checked & BB is filled (conforms strictly to isValidImtRecord!)
      let syncedImtId = enc.triageData?.syncedImtId || "";
      if (syncImtChecked && bb != null) {
        const detId = buildDeterministicImtId(enc.date, enc.patientId, enc.patientName);
        const imtRef = doc(db, "imtRecords", detId);
        let prevCreatedBy = st.profile.email;
        try {
          const prevSnap = await getDoc(imtRef);
          if (prevSnap.exists() && prevSnap.data()?.createdBy) {
            prevCreatedBy = prevSnap.data().createdBy;
          }
        } catch { /* ignore */ }

        const validStandard = ["IMT/U (5-18 thn)", "IMT/U (0-4 thn)", "IMT Dewasa", "Menunggu Usia"].includes(imtCls.standardUsed)
          ? imtCls.standardUsed
          : "IMT Dewasa";
        const imtFlags = evaluateImtFlags({
          gender,
          ageYears,
          lp,
          sistolik,
          diastolik,
          nadi,
          suhu
        }).slice(0, 15);

        await setDoc(imtRef, {
          id: detId,
          date: enc.date,
          monthId: enc.date.slice(0, 7),
          periodType: "pekanan",
          kelompok,
          patientId: String(enc.patientId || "").slice(0, 64),
          patientName: String(enc.patientName || "Pasien").slice(0, 120),
          gender,
          ageYears: (ageYears != null && Number.isFinite(ageYears)) ? Math.max(0, Math.min(120, Math.round(ageYears))) : null,
          bb,
          tb: tb != null ? tb : null,
          lp: lp != null ? lp : null,
          sistolik: sistolik != null ? sistolik : null,
          diastolik: diastolik != null ? diastolik : null,
          nadi: nadi != null ? nadi : null,
          suhu: suhu != null ? suhu : null,
          imt: safeImtVal,
          imtCategory: String(imtCls.category || "Menunggu TB").slice(0, 60),
          standardUsed: validStandard,
          flags: imtFlags,
          note: `Auto-sinkron Triase E-Ashqaf (${enc.queueNumber} • ${enc.poliName})`.slice(0, 400),
          waliHp: String(p?.biodata?.waliHp || p?.biodata?.noHp || "").slice(0, 30),
          createdBy: prevCreatedBy,
          updatedAt: nowIso,
          updatedBy: st.profile.email
        });
        syncedImtId = detId;
      }

      // Step B: Sync verified allergy back to Master /patients/{id} if changed
      const livePatient = st.patients.find(x => x.id === enc.patientId);
      if (livePatient && alergiText !== String(livePatient.alergi || "")) {
        await setDoc(doc(db, "patients", enc.patientId), {
          alergi: alergiText,
          updatedAt: nowIso,
          updatedBy: st.profile.email
        }, { merge: true });
      }

      // Step C: Update Encounter with triageData & advance status arrived -> triaged
      const nextStatus = enc.status === "arrived" ? "triaged" : enc.status;
      const triageData = {
        keluhanAwal: enc.triageData?.keluhanAwal || "",
        keluhanUtama,
        riwayatSingkat,
        alergiChecked: true,
        alergiText,
        bb: bb != null ? bb : null,
        tb: tb != null ? tb : null,
        lp: lp != null ? lp : null,
        imt: safeImtVal,
        imtCategory: safeImtVal != null ? String(imtCls.category || "") : "",
        imtStandard: safeImtVal != null ? String(imtCls.standardUsed || "") : "",
        sistolik: sistolik != null ? sistolik : null,
        diastolik: diastolik != null ? diastolik : null,
        nadi: nadi != null ? nadi : null,
        suhu: suhu != null ? suhu : null,
        rr: rr != null ? rr : null,
        spo2: spo2 != null ? spo2 : null,
        kesadaran,
        nyeri,
        ewsScore: ews.score,
        ewsLevel: ews.level,
        ewsLabel: ews.label,
        ewsReasons: (ews.reasons || []).slice(0, 8),
        syncedImtId
      };

      await setDoc(doc(db, "encounters", enc.id), {
        status: nextStatus,
        triageData,
        triagedBy: st.profile.name || st.profile.email,
        triagedAt: nowIso,
        updatedAt: nowIso,
        updatedBy: st.profile.email
      }, { merge: true });

      writeAuditLog({
        entity: "encounter",
        docId: enc.id,
        action: "update",
        summary: `Triase Stasiun 2 ${enc.queueNumber} (${enc.patientName}) • EWS ${ews.score}${safeImtVal != null ? ` • IMT ${safeImtVal}` : ""}${syncedImtId ? " • Sync IMT" : ""}`,
        after: { status: nextStatus, ewsScore: ews.score, ewsLevel: ews.level, imt: safeImtVal, syncedImtId }
      });

      closeModal("modalPoliTriage");
      showToast(`✅ Triase ${enc.queueNumber} tersimpan! EWS ${ews.score}${syncedImtId ? " • Antropometri tersinkron ke IMT" : ""}`);
    } catch (err) {
      console.error("Poli triage save error:", err);
      showToast("❌ Gagal menyimpan Triase: " + err.message);
    } finally {
      pState.submitting = false;
      if (btn) btn.disabled = false;
    }
  }

  // ==================== STASIUN 3: PEMERIKSAAN DOKTER / TERAPIS (SOAP + ICD-10 + ORDER + RESEP) ====================
  async function openDoctorModal(encounterId) {
    if (!canUseDoctor()) {
      showToast("⚠️ Akun Anda belum memiliki peran klinis Dokter / Terapis.");
      return;
    }
    const enc = pState.encounters.find(x => x.id === encounterId);
    if (!enc) {
      showToast("⚠️ Data kunjungan tidak ditemukan.");
      return;
    }
    if (enc.locked) {
      showToast("🔒 Kunjungan ini sudah selesai & terkunci.");
      return;
    }
    const modal = document.getElementById("modalPoliDoctor");
    const body = document.getElementById("modalPoliDoctorBody");
    if (!modal || !body) return;

    // Immediately advance triaged -> in_progress so queue board updates in real time across phones
    if (enc.status === "triaged") {
      const st = getState();
      const nowIso = new Date().toISOString();
      setDoc(doc(db, "encounters", enc.id), {
        status: "in_progress",
        examinedBy: st.profile.name || st.profile.email,
        examinedAt: nowIso,
        updatedAt: nowIso,
        updatedBy: st.profile.email
      }, { merge: true }).catch(err => console.warn("Auto in_progress update:", err?.message));
    }

    pState.doctorEncounterId = enc.id;
    pState.submitting = false;
    const soap = enc.soapData || {};
    pState.docDraftIcd10 = Array.isArray(soap.icd10Codes) ? soap.icd10Codes.map(x => ({ ...x })) : [];
    pState.docDraftOrders = Array.isArray(enc.specialOrders) ? enc.specialOrders.map(x => ({ ...x })) : [];
    const existingRx = getPrescriptionById(enc.prescriptionId);
    pState.docDraftRxItems = Array.isArray(existingRx?.items) ? existingRx.items.map(x => ({ ...x })) : [];
    pState.docPatientCheckins = [];
    pState.docHistoryLoading = true;

    renderDoctorModalBody(enc);
    modal.classList.remove("hidden");

    // Load patient's longitudinal checkins from patients/{id}/checkins in background
    try {
      const snap = await getDocs(collection(db, "patients", enc.patientId, "checkins"));
      pState.docPatientCheckins = snap.docs
        .map(d => ({ ...d.data(), id: d.id }))
        .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")) || (b.shift === "Malam" ? 1 : -1))
        .slice(0, 6);
    } catch (err) {
      console.warn("Load checkins sidebar:", err?.message);
      pState.docPatientCheckins = [];
    } finally {
      pState.docHistoryLoading = false;
      renderDoctorHistorySidebar(enc);
    }
  }

  function renderDoctorHistorySidebar(enc) {
    const el = document.getElementById("pdHistorySidebarList");
    if (!el) return;
    if (pState.docHistoryLoading) {
      el.innerHTML = `<div class="muted-sm">Memuat riwayat kunjungan &amp; CPPT...</div>`;
      return;
    }
    const pastEncs = pState.encounters
      .filter(x => x.id !== enc.id && x.patientId === enc.patientId && x.status !== "cancelled")
      .slice(0, 4);
    const checks = pState.docPatientCheckins || [];

    if (!pastEncs.length && !checks.length) {
      el.innerHTML = `<div class="muted-sm">Belum ada riwayat pemeriksaan sebelumnya di Cloud.</div>`;
      return;
    }

    const encHtml = pastEncs.map(x => {
      const dx = (x.soapData?.icd10Codes || []).map(d => `${d.code} ${d.name}`).join(", ");
      return `
        <div class="pd-hist-item">
          <div class="pd-hist-top"><strong>${esc(formatDateIdShort(x.date))}</strong> • <span>${esc(x.poliName)}</span></div>
          <div class="muted-sm">${esc(dx || x.triageData?.keluhanUtama || "Kunjungan Poli")}</div>
        </div>
      `;
    }).join("");

    const ciHtml = checks.map(c => `
      <div class="pd-hist-item">
        <div class="pd-hist-top"><strong>${esc(formatDateIdShort(c.date))} (${esc(c.shift || "")})</strong>${c.suhu ? ` • ${String(c.suhu).replace(".", ",")}°C` : ""}${c.sistolik ? ` • ${c.sistolik}/${c.diastolik}` : ""}</div>
        <div class="muted-sm">S: ${esc(c.keluhan || "-")}${c.penanganan ? ` • P: ${esc(c.penanganan)}` : ""}</div>
      </div>
    `).join("");

    el.innerHTML = `
      ${pastEncs.length ? `<div class="pd-hist-sub">🏥 Riwayat Poli E-Ashqaf</div>${encHtml}` : ""}
      ${checks.length ? `<div class="pd-hist-sub" style="margin-top:6px;">🩺 Riwayat Pantauan Harian (CPPT)</div>${ciHtml}` : ""}
    `;
  }

  function buildDefaultObjectiveText(td) {
    if (!td) return "";
    const parts = [];
    if (td.kesadaran) parts.push(`KU: ${td.kesadaran}`);
    if (td.sistolik != null && td.diastolik != null) parts.push(`TD ${td.sistolik}/${td.diastolik} mmHg`);
    if (td.nadi != null) parts.push(`N ${td.nadi}x/m`);
    if (td.suhu != null) parts.push(`S ${String(td.suhu).replace(".", ",")}°C`);
    if (td.rr != null) parts.push(`RR ${td.rr}x/m`);
    if (td.spo2 != null) parts.push(`SpO2 ${td.spo2}%`);
    if (td.bb != null) parts.push(`BB ${String(td.bb).replace(".", ",")} kg`);
    if (td.tb != null) parts.push(`TB ${String(td.tb).replace(".", ",")} cm`);
    if (td.imt != null) parts.push(`IMT ${String(td.imt).replace(".", ",")} (${td.imtCategory || ""})`);
    return parts.join(", ");
  }

  function renderDoctorModalBody(enc) {
    const body = document.getElementById("modalPoliDoctorBody");
    if (!body) return;
    const p = resolveEncounterPatient(enc);
    const td = enc.triageData || {};
    const soap = enc.soapData || {};
    const gender = p?.gender === "P" ? "P" : "L";
    const ageYears = p ? resolvePatientAgeYears(p, enc.date) : null;
    const alergi = td.alergiText || p?.alergi || "";
    const kronis = p?.riwayatKronis || "";

    const defaultS = soap.s || [td.keluhanUtama || td.keluhanAwal || "", td.riwayatSingkat ? `Riwayat: ${td.riwayatSingkat}` : ""].filter(Boolean).join("\n");
    const defaultO = soap.o || buildDefaultObjectiveText(td);
    const defaultA = soap.a || "";
    const defaultP = soap.p || "";

    const ewsLvl = td.ewsLevel || "hijau";
    const ewsCls = ewsLvl === "merah" ? "ews-red" : (ewsLvl === "kuning" ? "ews-amber" : "ews-green");

    body.innerHTML = `
      <div class="pd-layout">
        <!-- LEFT PANEL: RINGKASAN TRIASE, ALERGI & RIWAYAT PASIEN -->
        <aside class="pd-sidebar">
          <div class="pd-side-card">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <span class="poli-q-num st-in-progress mono" style="min-width:56px;padding:5px 8px;font-size:13px;">${esc(enc.queueNumber)}</span>
              <div>
                <div style="font-weight:800;font-size:14px;">${esc(enc.patientName)}</div>
                <div class="muted-sm mono" style="font-size:11px;">${esc(enc.noRm || enc.patientId)} • ${gender === "P" ? "P" : "L"}${ageYears != null ? `, ${ageYears} thn` : ""}</div>
              </div>
            </div>
            <div class="muted-sm" style="margin-top:6px;">🏥 <strong>${esc(enc.poliName)}</strong> • 🏛️ ${esc(enc.branchName || getBranchMeta(enc.branchId).short)}</div>
            ${alergi ? `<div class="pd-allergy-box">🚨 <strong>ALERGI:</strong> ${esc(alergi)}</div>` : `<div class="muted-sm" style="margin-top:6px;">✅ Tidak ada riwayat alergi tercatat</div>`}
            ${kronis ? `<div class="pd-kronis-box">🧬 <strong>Kronis:</strong> ${esc(kronis)}</div>` : ""}
          </div>

          <div class="pd-side-card">
            <div class="pd-side-title">🩺 Hasil Triase (Stasiun 2)</div>
            ${td.ewsScore != null ? `<div style="margin-bottom:6px;"><span class="poli-ews-chip ${ewsCls}">EWS ${td.ewsScore} • ${esc(td.ewsLabel || ewsLvl)}</span></div>` : ""}
            <div class="pd-vital-grid">
              <div><span>TD</span><strong>${td.sistolik != null ? `${td.sistolik}/${td.diastolik}` : "-"}</strong></div>
              <div><span>Nadi</span><strong>${td.nadi != null ? `${td.nadi}x` : "-"}</strong></div>
              <div><span>Suhu</span><strong>${td.suhu != null ? `${String(td.suhu).replace(".", ",")}°C` : "-"}</strong></div>
              <div><span>RR</span><strong>${td.rr != null ? `${td.rr}x` : "-"}</strong></div>
              <div><span>SpO2</span><strong>${td.spo2 != null ? `${td.spo2}%` : "-"}</strong></div>
              <div><span>Nyeri</span><strong>${td.nyeri != null ? `${td.nyeri}/10` : "-"}</strong></div>
              <div><span>BB/TB</span><strong>${td.bb != null ? `${String(td.bb).replace(".", ",")}kg` : "-"}/${td.tb != null ? `${String(td.tb).replace(".", ",")}cm` : "-"}</strong></div>
              <div><span>IMT</span><strong>${td.imt != null ? String(td.imt).replace(".", ",") : "-"}</strong></div>
            </div>
            ${td.keluhanUtama ? `<div class="muted-sm" style="margin-top:6px;"><strong>Keluhan:</strong> ${esc(td.keluhanUtama)}</div>` : ""}
          </div>

          <div class="pd-side-card">
            <div class="pd-side-title">📜 Riwayat Pasien (RM &amp; CPPT)</div>
            <div id="pdHistorySidebarList" class="pd-hist-list">
              <div class="muted-sm">Memuat riwayat...</div>
            </div>
          </div>
        </aside>

        <!-- RIGHT PANEL: FORM SOAP, ICD-10, ORDER PENUNJANG & RESEP -->
        <div class="pd-main">
          <div class="form-section-title" style="margin-top:0;">1️⃣ Catatan Klinis SOAP</div>
          <div class="two-col">
            <div class="form-group">
              <label>S — Subjective (Anamnesis / Keluhan) *</label>
              <textarea id="pdSoapS" rows="3" maxlength="1000" placeholder="Keluhan utama, onset, faktor memperberat/memperingan...">${esc(defaultS)}</textarea>
            </div>
            <div class="form-group">
              <label>O — Objective (Pemeriksaan Fisik &amp; TTV)</label>
              <textarea id="pdSoapO" rows="3" maxlength="1000" placeholder="Hasil pemeriksaan fisik, auskultasi, palpasi, status lokalis...">${esc(defaultO)}</textarea>
            </div>
          </div>

          <!-- A — ASSESSMENT + ICD-10 SEARCH -->
          <div class="form-group">
            <label>A — Assessment / Diagnosis Berstandar ICD-10 *</label>
            <div style="display:flex;gap:6px;">
              <input type="search" id="pdIcdSearch" placeholder="🔍 Cari kode atau nama penyakit ICD-10 (mis: ISPA, maag, J06, demam, frozen shoulder, gigi...)" oninput="app.searchPoliIcd10()" style="flex:1;" />
            </div>
            <div id="pdIcdResults" class="pd-lookup-list hidden"></div>
            <div id="pdIcdSelectedList" class="pd-selected-chips"></div>
            <input type="text" id="pdSoapA" maxlength="500" value="${esc(defaultA)}" placeholder="Catatan tambahan diagnosis / diagnosis banding (opsional)" style="margin-top:6px;" />
          </div>

          <div class="form-group">
            <label>P — Plan (Rencana Terapi, Tindakan &amp; Edukasi)</label>
            <textarea id="pdSoapP" rows="2" maxlength="1000" placeholder="Rencana pengobatan, istirahat, pantangan, edukasi kontrol...">${esc(defaultP)}</textarea>
          </div>

          <!-- 2. ORDER PENANGANAN KHUSUS (STASIUN 4) -->
          <div class="form-section-title" style="margin-top:12px;">2️⃣ Order Penanganan Khusus / Penunjang (Stasiun 4 — Opsional)</div>
          <div class="poli-quick-tags">
            ${SPECIAL_CARE_TEMPLATES.map(t => `<button type="button" class="poli-qtag-btn" onclick="app.addPoliSpecialOrder('${esc(t.type)}')">+ ${esc(t.label)}</button>`).join("")}
          </div>
          <div id="pdOrdersList" class="pd-dynamic-list"></div>

          <!-- 3. RESEP OBAT & HERBAL (STASIUN 5 FARMASI) -->
          <div class="form-section-title" style="margin-top:12px;">3️⃣ Resep Obat &amp; Herbal (Stasiun 5 Farmasi — Opsional)</div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <input type="search" id="pdRxSearch" placeholder="🔍 Cari Obat KFA / Herbal GSM (mis: Paracetamol, Antasida, Qaf Madu, Jahe Santri...)" oninput="app.searchPoliKfaRx()" style="flex:1;min-width:220px;" />
            <button type="button" class="btn-secondary" style="padding:7px 11px;font-size:12px;" onclick="app.addPoliManualRxItem()">+ Tulis Obat Manual</button>
          </div>
          <div id="pdRxSearchResults" class="pd-lookup-list hidden"></div>
          <div id="pdRxItemsList" class="pd-dynamic-list"></div>

          <!-- JEMBATAN OPSIONAL KE TAB DATA SAKIT -->
          <div class="consent-box" style="margin-top:12px;background:#EFF6FF;border-color:#BFDBFE;">
            <label class="check-row" style="margin:0;align-items:flex-start;">
              <input type="checkbox" id="pdSendToDailySick" ${soap.sentToDailySick ? "checked" : ""} style="margin-top:3px;" />
              <span>
                <strong>🛏️ Masukkan ke Pantauan Harian (Tab Data Sakit) — Opsional</strong><br />
                <span class="muted-sm">Centang HANYA jika pasien butuh istirahat &amp; observasi rutin Shift Pagi/Malam (akan ikut masuk Laporan WA Pengasuh). Biarkan kosong untuk rawat jalan biasa.</span>
              </span>
            </label>
          </div>

          <!-- 4 TOMBOL TINDAK LANJUT -->
          <div class="pd-action-bar">
            <button type="button" class="btn-secondary" onclick="app.submitPoliDoctor('draft')">💾 Simpan Draft</button>
            <button type="button" class="btn-primary" style="background:#0891B2;" onclick="app.submitPoliDoctor('special_care')">🧪 Kirim ke Penanganan Khusus</button>
            <button type="button" class="btn-primary" style="background:#059669;" onclick="app.submitPoliDoctor('pharmacy')">💊 Kirim ke Farmasi</button>
            <button type="button" class="btn-primary" style="background:#166534;" onclick="app.submitPoliDoctor('finished')">✅ Selesai Tanpa Obat/Tindakan</button>
          </div>
        </div>
      </div>
    `;

    renderDoctorSelectedIcd10();
    renderDoctorOrdersList();
    renderDoctorRxList();
  }

  function searchPoliIcd10() {
    const inp = document.getElementById("pdIcdSearch");
    const box = document.getElementById("pdIcdResults");
    if (!inp || !box) return;
    const q = inp.value.trim();
    if (!q) {
      box.classList.add("hidden");
      box.innerHTML = "";
      return;
    }
    const items = searchIcd10(q, 10);
    box.classList.remove("hidden");
    if (!items.length) {
      box.innerHTML = `
        <div class="pd-lookup-empty">
          Tidak ada di katalog lokal.
          <button type="button" class="btn-secondary" style="padding:4px 8px;font-size:11px;margin-left:6px;" onclick="app.addPoliCustomIcd10()">+ Pakai "${esc(q)}"</button>
        </div>
      `;
      return;
    }
    box.innerHTML = items.map(it => `
      <button type="button" class="pd-lookup-row" onclick="app.pickPoliIcd10('${esc(it.code)}')">
        <span><strong class="mono">${esc(it.code)}</strong> — ${esc(it.name)}</span>
        <span class="badge-soft" style="font-size:10px;">${esc(it.group)}</span>
      </button>
    `).join("");
  }

  function pickPoliIcd10(code) {
    const found = ICD10_CATALOG.find(x => x.code === code);
    if (!found) return;
    if (!pState.docDraftIcd10.some(x => x.code === found.code)) {
      pState.docDraftIcd10.push({
        code: found.code,
        name: found.name,
        primary: pState.docDraftIcd10.length === 0
      });
    }
    const inp = document.getElementById("pdIcdSearch");
    const box = document.getElementById("pdIcdResults");
    if (inp) inp.value = "";
    if (box) { box.classList.add("hidden"); box.innerHTML = ""; }
    renderDoctorSelectedIcd10();
  }

  function addPoliCustomIcd10() {
    const inp = document.getElementById("pdIcdSearch");
    const txt = (inp?.value || "").trim().slice(0, 100);
    if (!txt) return;
    pState.docDraftIcd10.push({
      code: "LAIN",
      name: txt,
      primary: pState.docDraftIcd10.length === 0
    });
    if (inp) inp.value = "";
    document.getElementById("pdIcdResults")?.classList.add("hidden");
    renderDoctorSelectedIcd10();
  }

  function togglePrimaryIcd10(idx) {
    pState.docDraftIcd10 = pState.docDraftIcd10.map((x, i) => ({ ...x, primary: i === idx }));
    renderDoctorSelectedIcd10();
  }

  function removePoliIcd10(idx) {
    pState.docDraftIcd10.splice(idx, 1);
    if (pState.docDraftIcd10.length && !pState.docDraftIcd10.some(x => x.primary)) {
      pState.docDraftIcd10[0].primary = true;
    }
    renderDoctorSelectedIcd10();
  }

  function renderDoctorSelectedIcd10() {
    const el = document.getElementById("pdIcdSelectedList");
    if (!el) return;
    if (!pState.docDraftIcd10.length) {
      el.innerHTML = `<div class="muted-sm" style="margin-top:4px;">Belum ada diagnosis ICD-10 dipilih. Ketik di kolom pencarian di atas untuk memilih.</div>`;
      return;
    }
    el.innerHTML = pState.docDraftIcd10.map((d, idx) => `
      <span class="pd-icd-tag ${d.primary ? "is-primary" : ""}">
        <button type="button" class="pd-icd-star" onclick="app.togglePoliIcdPrimary(${idx})" title="Jadikan Diagnosis Utama">${d.primary ? "⭐ Utama" : "Sekunder"}</button>
        <strong class="mono">${esc(d.code)}</strong> ${esc(d.name)}
        <button type="button" class="pd-chip-x" onclick="app.removePoliIcd10(${idx})">×</button>
      </span>
    `).join("");
  }

  function addSpecialOrder(type) {
    const tpl = SPECIAL_CARE_TEMPLATES.find(t => t.type === type) || SPECIAL_CARE_TEMPLATES[0];
    const icd9Obj = ICD9CM_PROCEDURES.find(x => x.code === tpl.defaultIcd9);
    const loincObj = LOINC_LAB_ITEMS.find(x => x.code === tpl.defaultLoinc);
    pState.docDraftOrders.push({
      id: `ord-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      type: tpl.type,
      label: tpl.label,
      instruction: "",
      icd9Code: icd9Obj?.code || "",
      icd9Name: icd9Obj?.name || "",
      loincCode: loincObj?.code || "",
      loincName: loincObj?.name || "",
      labValue: "",
      labUnit: loincObj?.unit || tpl.defaultUnit || "",
      resultNote: "",
      done: false
    });
    renderDoctorOrdersList();
  }

  function updateDoctorOrderInstruction(idx, val) {
    if (pState.docDraftOrders[idx]) {
      pState.docDraftOrders[idx].instruction = String(val || "").slice(0, 240);
    }
  }

  function removeDoctorOrder(idx) {
    pState.docDraftOrders.splice(idx, 1);
    renderDoctorOrdersList();
  }

  function renderDoctorOrdersList() {
    const el = document.getElementById("pdOrdersList");
    if (!el) return;
    if (!pState.docDraftOrders.length) {
      el.innerHTML = `<div class="muted-sm">Tidak ada order penunjang/tindakan khusus. Klik tombol di atas jika butuh Cek GCU, Lab, Nebu, Luka, atau Terapi GSM.</div>`;
      return;
    }
    el.innerHTML = pState.docDraftOrders.map((o, idx) => `
      <div class="pd-dyn-row">
        <div style="flex:1;min-width:200px;">
          <div style="font-weight:700;font-size:12.5px;">${esc(o.label)} ${o.icd9Code ? `<span class="badge-soft mono" style="font-size:10px;">ICD-9: ${esc(o.icd9Code)}</span>` : ""}</div>
          <input type="text" value="${esc(o.instruction || "")}" placeholder="Instruksi khusus untuk perawat/terapis (mis: cek GDS + asam urat / nebu 1 ampul)..." oninput="app.updatePoliOrderInstruction(${idx}, this.value)" style="margin-top:4px;width:100%;" />
        </div>
        <button type="button" class="au-del" style="padding:5px 8px;" onclick="app.removePoliOrder(${idx})">Hapus</button>
      </div>
    `).join("");
  }

  function searchKfaRx() {
    const inp = document.getElementById("pdRxSearch");
    const box = document.getElementById("pdRxSearchResults");
    if (!inp || !box) return;
    const q = inp.value.trim();
    if (!q) {
      box.classList.add("hidden");
      box.innerHTML = "";
      return;
    }
    const items = searchKfaMedications(q, 10);
    box.classList.remove("hidden");
    if (!items.length) {
      box.innerHTML = `<div class="pd-lookup-empty">Obat tidak ditemukan di katalog KFA — klik "+ Tulis Obat Manual".</div>`;
      return;
    }
    box.innerHTML = items.map(m => `
      <button type="button" class="pd-lookup-row" onclick="app.pickPoliKfaRx('${esc(m.kfaCode)}')">
        <span><strong>${esc(m.namaObat)}</strong> <span class="muted-sm">(${esc(m.aturanPakai)})</span></span>
        <span class="badge-soft mono" style="font-size:10px;">${esc(m.kfaCode)}</span>
      </button>
    `).join("");
  }

  function pickKfaRx(kfaCode) {
    const m = KFA_MEDICATION_CATALOG.find(x => x.kfaCode === kfaCode);
    if (!m) return;
    pState.docDraftRxItems.push({
      namaObat: m.namaObat,
      kfaCode: m.kfaCode,
      dosis: m.dosis,
      aturanPakai: m.aturanPakai,
      qty: m.defaultQty || 1,
      productId: ""
    });
    const inp = document.getElementById("pdRxSearch");
    const box = document.getElementById("pdRxSearchResults");
    if (inp) inp.value = "";
    if (box) { box.classList.add("hidden"); box.innerHTML = ""; }
    renderDoctorRxList();
  }

  function addManualRxItem() {
    pState.docDraftRxItems.push({
      namaObat: "",
      kfaCode: "",
      dosis: "",
      aturanPakai: "3x1 sesudah makan",
      qty: 1,
      productId: ""
    });
    renderDoctorRxList();
  }

  function updateDoctorRxField(idx, field, val) {
    const item = pState.docDraftRxItems[idx];
    if (!item) return;
    if (field === "qty") {
      item.qty = Math.max(1, Math.min(999, parseInt(val, 10) || 1));
    } else {
      item[field] = String(val || "").slice(0, 140);
    }
  }

  function removeDoctorRxItem(idx) {
    pState.docDraftRxItems.splice(idx, 1);
    renderDoctorRxList();
  }

  function renderDoctorRxList() {
    const el = document.getElementById("pdRxItemsList");
    if (!el) return;
    if (!pState.docDraftRxItems.length) {
      el.innerHTML = `<div class="muted-sm">Belum ada item resep. Cari obat KFA / herbal GSM di atas jika pasien membutuhkan obat.</div>`;
      return;
    }
    const finProducts = typeof getFinanceProducts === "function" ? (getFinanceProducts() || []) : [];
    el.innerHTML = pState.docDraftRxItems.map((it, idx) => `
      <div class="pd-rx-card">
        <div class="pd-rx-grid">
          <input type="text" value="${esc(it.namaObat)}" placeholder="Nama Obat / Herbal *" oninput="app.updatePoliRxField(${idx}, 'namaObat', this.value)" />
          <input type="text" class="mono" value="${esc(it.kfaCode)}" placeholder="Kode KFA (opsional)" oninput="app.updatePoliRxField(${idx}, 'kfaCode', this.value)" />
          <input type="text" value="${esc(it.dosis)}" placeholder="Dosis (500 mg)" oninput="app.updatePoliRxField(${idx}, 'dosis', this.value)" />
          <input type="number" min="1" max="999" value="${esc(it.qty || 1)}" placeholder="Qty" oninput="app.updatePoliRxField(${idx}, 'qty', this.value)" />
        </div>
        <div style="display:flex;gap:6px;margin-top:6px;flex-wrap:wrap;align-items:center;">
          <input type="text" value="${esc(it.aturanPakai)}" placeholder="Aturan pakai (mis: 3x1 sesudah makan)" oninput="app.updatePoliRxField(${idx}, 'aturanPakai', this.value)" style="flex:1;min-width:180px;" />
          ${finProducts.length ? `
            <select onchange="app.updatePoliRxField(${idx}, 'productId', this.value)" style="max-width:180px;font-size:11.5px;" title="Tautan produk Finance GSM (opsional)">
              <option value="">-- Tanpa Tautan Produk --</option>
              ${finProducts.map(fp => `<option value="${esc(fp.id)}" ${it.productId === fp.id ? "selected" : ""}>📦 ${esc(fp.name)}</option>`).join("")}
            </select>
          ` : ""}
          <button type="button" class="au-del" style="padding:5px 8px;" onclick="app.removePoliRxItem(${idx})">Hapus</button>
        </div>
      </div>
    `).join("");
  }

  async function submitDoctorExam(nextAction) {
    if (pState.submitting || !canUseDoctor()) return;
    const enc = pState.encounters.find(x => x.id === pState.doctorEncounterId);
    if (!enc || enc.locked) {
      showToast("⚠️ Kunjungan tidak ditemukan atau sudah terkunci.");
      return;
    }

    const sVal = (document.getElementById("pdSoapS")?.value || "").trim().slice(0, 1000);
    const oVal = (document.getElementById("pdSoapO")?.value || "").trim().slice(0, 1000);
    const aVal = (document.getElementById("pdSoapA")?.value || "").trim().slice(0, 500);
    const pVal = (document.getElementById("pdSoapP")?.value || "").trim().slice(0, 1000);
    const sendToDailySick = Boolean(document.getElementById("pdSendToDailySick")?.checked);

    const cleanRxItems = pState.docDraftRxItems
      .map(it => ({
        namaObat: String(it.namaObat || "").trim().slice(0, 120),
        kfaCode: String(it.kfaCode || "").trim().slice(0, 40),
        dosis: String(it.dosis || "").trim().slice(0, 40),
        aturanPakai: String(it.aturanPakai || "").trim().slice(0, 140),
        qty: Math.max(1, Math.min(999, parseInt(it.qty, 10) || 1)),
        productId: String(it.productId || "").trim().slice(0, 64)
      }))
      .filter(it => it.namaObat);

    if (nextAction !== "draft") {
      if (!sVal) { showToast("⚠️ Kolom S (Subjective / Anamnesis) wajib diisi."); return; }
      if (!pState.docDraftIcd10.length && !aVal) {
        showToast("⚠️ Pilih minimal 1 Diagnosis ICD-10 atau isi kolom Assessment (A).");
        return;
      }
      if (nextAction === "special_care" && !pState.docDraftOrders.length) {
        showToast("⚠️ Tambahkan minimal 1 Order Penanganan Khusus / Penunjang dulu sebelum mengirim ke Stasiun 4.");
        return;
      }
      if (nextAction === "pharmacy" && !cleanRxItems.length) {
        showToast("⚠️ Tambahkan minimal 1 item Resep Obat/Herbal dulu sebelum mengirim ke Stasiun 5 Farmasi.");
        return;
      }
      if (nextAction === "finished") {
        if (!confirm(`Selesaikan kunjungan ${enc.queueNumber} (${enc.patientName}) tanpa obat/tindakan tambahan?\nSetelah selesai, rekam kunjungan akan dikunci permanen (perubahan hanya lewat Adendum).`)) {
          return;
        }
      }
    }

    const st = getState();
    const nowIso = new Date().toISOString();
    pState.submitting = true;

    try {
      // 1. Create or update Prescription doc if any Rx items exist
      let prescriptionId = enc.prescriptionId || null;
      if (cleanRxItems.length) {
        if (!prescriptionId) {
          prescriptionId = `rx-${enc.date.replace(/-/g, "")}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`.slice(0, 80);
        }
        const existingRx = getPrescriptionById(prescriptionId);
        await setDoc(doc(db, "prescriptions", prescriptionId), {
          id: prescriptionId,
          encounterId: enc.id,
          patientId: enc.patientId,
          patientName: enc.patientName,
          noRm: enc.noRm || enc.patientId,
          date: enc.date,
          poliId: enc.poliId,
          poliName: enc.poliName,
          items: cleanRxItems,
          status: existingRx?.status === "dispensed" ? "dispensed" : "pending",
          prescribedBy: st.profile.name || st.profile.email,
          prescribedAt: existingRx?.prescribedAt || nowIso,
          dispensedBy: existingRx?.dispensedBy || null,
          dispensedAt: existingRx?.dispensedAt || null,
          educationNotes: existingRx?.educationNotes || "",
          followUpDate: existingRx?.followUpDate || "",
          adendums: Array.isArray(existingRx?.adendums) ? existingRx.adendums : [],
          createdBy: existingRx?.createdBy || st.profile.email,
          updatedAt: nowIso,
          updatedBy: st.profile.email
        });
      }

      // 2. Optional 1-click bridge to Tab Data Sakit (only when doctor explicitly checked it!)
      if (sendToDailySick && nextAction !== "draft") {
        await bridgeEncounterToDailySick(enc, { sVal, aVal, pVal, icd10Codes: pState.docDraftIcd10, rxItems: cleanRxItems, nowIso });
      }

      // 3. Save Encounter SOAP, orders, prescriptionId & transition status
      const nextStatus = nextAction === "draft" ? "in_progress" : nextAction;
      const isFinishing = nextStatus === "finished";
      const soapData = {
        s: sVal,
        o: oVal,
        a: aVal,
        p: pVal,
        icd10Codes: pState.docDraftIcd10.slice(0, 10),
        sentToDailySick: sendToDailySick
      };

      const encPatch = {
        status: nextStatus,
        soapData,
        specialOrders: pState.docDraftOrders.slice(0, 25),
        prescriptionId,
        examinedBy: st.profile.name || st.profile.email,
        examinedAt: nowIso,
        updatedAt: nowIso,
        updatedBy: st.profile.email
      };
      if (isFinishing) {
        encPatch.locked = true;
        encPatch.lockedAt = nowIso;
        encPatch.lockedBy = st.profile.email;
      }

      await setDoc(doc(db, "encounters", enc.id), encPatch, { merge: true });

      const dxSummary = pState.docDraftIcd10.map(d => d.code).join(", ") || aVal.slice(0, 40) || "-";
      writeAuditLog({
        entity: "encounter",
        docId: enc.id,
        action: isFinishing ? "lock" : "update",
        summary: `Dokter/Terapis ${enc.queueNumber} (${enc.patientName}) -> ${nextStatus} • Dx: ${dxSummary}${cleanRxItems.length ? ` • ${cleanRxItems.length} obat` : ""}`,
        after: { status: nextStatus, icd10: dxSummary, orders: pState.docDraftOrders.length, rxItems: cleanRxItems.length, locked: isFinishing }
      });

      closeModal("modalPoliDoctor");
      const msgMap = {
        draft: `💾 Draft pemeriksaan ${enc.queueNumber} tersimpan`,
        special_care: `🧪 ${enc.queueNumber} dikirim ke Stasiun 4 (Penanganan Khusus)`,
        pharmacy: `💊 ${enc.queueNumber} & ${cleanRxItems.length} resep dikirim ke Stasiun 5 (Farmasi)`,
        finished: `✅ Kunjungan ${enc.queueNumber} selesai & terkunci permanen`
      };
      showToast(msgMap[nextAction] || "✅ Pemeriksaan tersimpan!");
    } catch (err) {
      console.error("Poli doctor exam error:", err);
      showToast("❌ Gagal menyimpan pemeriksaan: " + err.message);
    } finally {
      pState.submitting = false;
    }
  }

  async function bridgeEncounterToDailySick(enc, { sVal, aVal, pVal, icd10Codes, rxItems, nowIso }) {
    const st = getState();
    const liveP = st.patients.find(x => x.id === enc.patientId);
    if (!liveP) return;
    const td = enc.triageData || {};
    const shift = st.currentShift === "Malam" ? "Malam" : "Pagi";
    const checkinId = `${enc.date}_${shift}`;
    const timeStr = formatTimeWib(nowIso) || "08:00";
    const triageVal = td.ewsLevel === "merah" ? "merah" : (td.ewsLevel === "kuning" ? "kuning" : "hijau");
    const dxStr = (icd10Codes || []).map(d => `${d.code} ${d.name}`).join("; ") || aVal;
    const rxStr = (rxItems || []).map(r => r.namaObat).join(", ");
    const penangananStr = [rxStr, pVal].filter(Boolean).join(" • ").slice(0, 500) || `Periksa ${enc.poliName}`;
    const keluhanStr = (sVal || td.keluhanUtama || "Kunjungan Poli E-Ashqaf").slice(0, 500);
    const hariKe = liveP.status === "aktif" ? Math.max(1, parseInt(liveP.currentHariKe, 10) || 1) : 1;

    const ciPayload = {
      id: checkinId,
      date: enc.date,
      shift,
      time: timeStr,
      petugas: String(st.profile.name || st.profile.email).slice(0, 100),
      hariKe,
      keluhan: keluhanStr,
      penanganan: penangananStr,
      hasilBerobat: dxStr ? `${enc.poliName}: ${dxStr}`.slice(0, 500) : "",
      perkembangan: "Masuk observasi harian dari Poli E-Ashqaf",
      catatan: `No. Antrean ${enc.queueNumber} (${enc.poliName})`,
      ttvVerified: Boolean(td.suhu != null || td.sistolik != null),
      suhu: td.suhu != null ? td.suhu : null,
      sistolik: td.sistolik != null ? td.sistolik : null,
      diastolik: td.diastolik != null ? td.diastolik : null,
      nadi: td.nadi != null ? td.nadi : null,
      rr: td.rr != null ? td.rr : null,
      spo2: td.spo2 != null ? td.spo2 : null,
      kesadaran: ["Sadar", "Lemah", "Mengantuk", "Bingung"].includes(td.kesadaran) ? td.kesadaran : "Sadar",
      nyeri: td.nyeri != null ? td.nyeri : null,
      ewsScore: td.ewsScore != null ? td.ewsScore : null,
      createdBy: st.profile.email,
      updatedAt: nowIso
    };

    await setDoc(doc(db, "patients", enc.patientId, "checkins", checkinId), ciPayload);
    await setDoc(doc(db, "patients", enc.patientId), {
      status: "aktif",
      triage: triageVal,
      lastSeen: enc.date,
      currentHariKe: hariKe,
      dischargedDate: null,
      checkinCount: Math.max(1, (parseInt(liveP.checkinCount, 10) || 0) + 1),
      latestCheckin: {
        date: enc.date,
        shift,
        time: timeStr,
        keluhan: keluhanStr,
        penanganan: penangananStr,
        suhu: ciPayload.suhu,
        sistolik: ciPayload.sistolik,
        diastolik: ciPayload.diastolik,
        nadi: ciPayload.nadi
      },
      updatedAt: nowIso,
      updatedBy: st.profile.email
    }, { merge: true });
  }

  // ==================== STASIUN 4: PENANGANAN KHUSUS / PENUNJANG (ICD-9-CM, LOINC & REHAB SYNC) ====================
  function openSpecialCareModal(encounterId) {
    if (!canUseSpecialCare()) {
      showToast("⚠️ Akun Anda belum memiliki peran klinis Terapis / Perawat / Penunjang.");
      return;
    }
    const enc = pState.encounters.find(x => x.id === encounterId);
    if (!enc || enc.locked) {
      showToast("⚠️ Kunjungan tidak ditemukan atau sudah terkunci.");
      return;
    }
    const modal = document.getElementById("modalPoliSpecialCare");
    const body = document.getElementById("modalPoliSpecialCareBody");
    if (!modal || !body) return;

    pState.specialEncounterId = enc.id;
    pState.specialDraftOrders = Array.isArray(enc.specialOrders) ? enc.specialOrders.map(x => ({ ...x })) : [];
    pState.submitting = false;

    const allRehab = typeof getRehabPrograms === "function" ? (getRehabPrograms() || []) : [];
    const matchingRehab = allRehab.filter(prog =>
      prog.status === "aktif" && (
        (prog.patientId && prog.patientId === enc.patientId) ||
        normalizeNameKey(prog.patientName) === normalizeNameKey(enc.patientName)
      )
    );
    const hasRx = Boolean(enc.prescriptionId && getPrescriptionById(enc.prescriptionId)?.items?.length);
    const dxList = (enc.soapData?.icd10Codes || []).map(d => `${d.code} ${d.name}`).join(", ");

    const rehabSyncHtml = matchingRehab.length ? `
      <div class="consent-box" style="margin-top:12px;">
        <label class="check-row" style="margin:0;align-items:flex-start;">
          <input type="checkbox" id="psSyncRehab" checked style="margin-top:3px;" onchange="app.togglePoliRehabSyncFields()" />
          <span>
            <strong>🦴 Sinkronkan ke Log Program Fisioterapi / Kronis (rehabLogs)</strong><br />
            <span class="muted-sm">Pasien ini terdeteksi memiliki program aktif di Tab Fisioterapi &amp; Kronis!</span>
          </span>
        </label>
        <div id="psRehabSyncFields" class="two-col" style="margin-top:8px;">
          <div class="form-group" style="margin-bottom:0;">
            <label>Program Fisioterapi / Kronis</label>
            <select id="psRehabProgramId">
              ${matchingRehab.map(pr => `<option value="${esc(pr.id)}">${esc(pr.patientName)} — ${esc(pr.diagnosis)}</option>`).join("")}
            </select>
          </div>
          <div class="form-group" style="margin-bottom:0;">
            <label>Jenis Log Rehab</label>
            <select id="psRehabLogType">
              <option value="fisio">🦴 Sesi Fisioterapi</option>
              <option value="gcu">🩸 Cek GCU</option>
              <option value="lab">🧪 Uji Lab</option>
            </select>
          </div>
        </div>
      </div>
    ` : "";

    body.innerHTML = `
      <div class="poli-triage-banner">
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
          <span class="poli-q-num st-special mono" style="min-width:58px;padding:6px 10px;">${esc(enc.queueNumber)}</span>
          <div>
            <div style="font-weight:800;font-size:15px;">${esc(enc.patientName)} <span class="badge-soft mono" style="font-size:11px;">${esc(enc.noRm || enc.patientId)}</span></div>
            <div class="muted-sm">🏥 ${esc(enc.poliName)} • Dx: <strong>${esc(dxList || enc.soapData?.a || "-")}</strong></div>
          </div>
        </div>
      </div>

      <div class="form-section-title" style="margin-top:12px;">🧪 Daftar Order Penanganan Khusus &amp; Input Hasil (ICD-9-CM / LOINC)</div>
      <div id="psOrdersContainer" class="pd-dynamic-list"></div>

      ${rehabSyncHtml}

      <div class="pd-action-bar" style="margin-top:14px;">
        <button type="button" class="btn-secondary" onclick="app.submitPoliSpecialCare('save')">💾 Simpan Progres</button>
        ${hasRx
          ? `<button type="button" class="btn-primary" style="background:#059669;" onclick="app.submitPoliSpecialCare('pharmacy')">💊 Selesai Tindakan → Lanjut ke Farmasi</button>`
          : `<button type="button" class="btn-primary" style="background:#166534;" onclick="app.submitPoliSpecialCare('finished')">✅ Selesai Tindakan &amp; Kunci Kunjungan</button>`
        }
      </div>
    `;

    renderSpecialCareOrders();
    modal.classList.remove("hidden");
  }

  function toggleRehabSyncFields() {
    const chk = document.getElementById("psSyncRehab");
    const box = document.getElementById("psRehabSyncFields");
    if (box) box.classList.toggle("hidden", !chk?.checked);
  }

  function updateSpecialOrderField(idx, field, val) {
    const o = pState.specialDraftOrders[idx];
    if (!o) return;
    if (field === "done") {
      o.done = Boolean(val);
    } else if (field === "icd9Code") {
      const found = ICD9CM_PROCEDURES.find(x => x.code === val);
      o.icd9Code = val;
      o.icd9Name = found?.name || "";
    } else if (field === "loincCode") {
      const found = LOINC_LAB_ITEMS.find(x => x.code === val);
      o.loincCode = val;
      o.loincName = found?.name || "";
      if (found?.unit && !o.labUnit) o.labUnit = found.unit;
      renderSpecialCareOrders();
    } else {
      o[field] = String(val || "").slice(0, 300);
    }
  }

  function renderSpecialCareOrders() {
    const el = document.getElementById("psOrdersContainer");
    if (!el) return;
    if (!pState.specialDraftOrders.length) {
      el.innerHTML = `<div class="muted-sm">Tidak ada order tindakan khusus tercatat pada kunjungan ini.</div>`;
      return;
    }
    el.innerHTML = pState.specialDraftOrders.map((o, idx) => `
      <div class="ps-order-card ${o.done ? "is-done" : ""}">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
          <label class="check-row" style="margin:0;font-weight:800;">
            <input type="checkbox" ${o.done ? "checked" : ""} onchange="app.updatePoliSpecialField(${idx}, 'done', this.checked)" />
            <span>${esc(o.label)}</span>
          </label>
          <span class="badge-soft" style="font-size:10.5px;">${o.done ? "✅ Selesai" : "⏳ Menunggu"}</span>
        </div>
        ${o.instruction ? `<div class="muted-sm" style="margin:4px 0 6px;">📋 Instruksi Dokter: <em>${esc(o.instruction)}</em></div>` : ""}
        <div class="two-col" style="margin-top:6px;">
          <div class="form-group" style="margin-bottom:6px;">
            <label style="font-size:11.5px;">Kode Tindakan (ICD-9-CM)</label>
            <select onchange="app.updatePoliSpecialField(${idx}, 'icd9Code', this.value)">
              <option value="">-- Tanpa Kode Tindakan --</option>
              ${ICD9CM_PROCEDURES.map(p => `<option value="${esc(p.code)}" ${o.icd9Code === p.code ? "selected" : ""}>${esc(p.code)} — ${esc(p.name)}</option>`).join("")}
            </select>
          </div>
          <div class="form-group" style="margin-bottom:6px;">
            <label style="font-size:11.5px;">Kode Parameter Lab (LOINC)</label>
            <select onchange="app.updatePoliSpecialField(${idx}, 'loincCode', this.value)">
              <option value="">-- Bukan Hasil Lab --</option>
              ${LOINC_LAB_ITEMS.map(l => `<option value="${esc(l.code)}" ${o.loincCode === l.code ? "selected" : ""}>${esc(l.code)} — ${esc(l.name)}</option>`).join("")}
            </select>
          </div>
        </div>
        ${o.loincCode ? `
          <div class="two-col">
            <div class="form-group" style="margin-bottom:6px;">
              <label style="font-size:11.5px;">Nilai Hasil Lab / GCU</label>
              <input type="text" value="${esc(o.labValue || "")}" placeholder="Contoh: 185 atau 6.2 atau Negatif" oninput="app.updatePoliSpecialField(${idx}, 'labValue', this.value)" />
            </div>
            <div class="form-group" style="margin-bottom:6px;">
              <label style="font-size:11.5px;">Satuan</label>
              <input type="text" value="${esc(o.labUnit || "")}" placeholder="mg/dL, %, g/dL" oninput="app.updatePoliSpecialField(${idx}, 'labUnit', this.value)" />
            </div>
          </div>
        ` : ""}
        <div class="form-group" style="margin-bottom:0;">
          <label style="font-size:11.5px;">Catatan / Hasil Pelaksanaan Tindakan</label>
          <input type="text" value="${esc(o.resultNote || "")}" placeholder="Contoh: Nebu lancar SpO2 99% / ROM bahu meningkat / luka bersih terbalut" oninput="app.updatePoliSpecialField(${idx}, 'resultNote', this.value)" />
        </div>
      </div>
    `).join("");
  }

  async function submitSpecialCare(mode) {
    if (pState.submitting || !canUseSpecialCare()) return;
    const enc = pState.encounters.find(x => x.id === pState.specialEncounterId);
    if (!enc || enc.locked) {
      showToast("⚠️ Kunjungan tidak ditemukan atau sudah terkunci.");
      return;
    }

    const st = getState();
    const nowIso = new Date().toISOString();
    const updatedOrders = pState.specialDraftOrders.map(o => ({
      ...o,
      done: mode === "save" ? Boolean(o.done) : true,
      completedBy: (o.done || mode !== "save") ? (o.completedBy || st.profile.name || st.profile.email) : "",
      completedAt: (o.done || mode !== "save") ? (o.completedAt || nowIso) : ""
    }));

    if (mode === "finished") {
      if (!confirm(`Selesaikan tindakan & kunci permanen kunjungan ${enc.queueNumber} (${enc.patientName})?`)) return;
    }

    pState.submitting = true;
    try {
      // Optional sync to /rehabLogs if checkbox present & checked
      let syncedRehabId = "";
      const syncRehabChk = document.getElementById("psSyncRehab");
      if (mode !== "save" && syncRehabChk?.checked) {
        const progId = document.getElementById("psRehabProgramId")?.value || "";
        const logType = document.getElementById("psRehabLogType")?.value || "fisio";
        if (progId) {
          const logId = `rlog-poli-${enc.date.replace(/-/g, "")}-${Date.now().toString(36)}`.slice(0, 80);
          const timeStr = formatTimeWib(nowIso) || "09:00";
          const summaryNotes = updatedOrders.map(o => `${o.label}${o.labValue ? `: ${o.labValue} ${o.labUnit || ""}` : ""}${o.resultNote ? ` (${o.resultNote})` : ""}`).join(" | ").slice(0, 400);
          const baseRehab = {
            id: logId,
            programId: progId,
            patientId: String(enc.patientId || "").slice(0, 64),
            patientName: String(enc.patientName || "Pasien").slice(0, 120),
            logType: ["fisio", "gcu", "lab"].includes(logType) ? logType : "fisio",
            date: enc.date,
            monthId: enc.date.slice(0, 7),
            time: timeStr,
            petugas: String(st.profile.name || st.profile.email).slice(0, 100),
            notes: `Sinkron Stasiun 4 E-Ashqaf (${enc.queueNumber}): ${summaryNotes}`.slice(0, 500),
            createdBy: st.profile.email,
            updatedAt: nowIso,
            updatedBy: st.profile.email
          };
          // Extract numeric GCU values if LOINC matches
          if (baseRehab.logType === "gcu") {
            for (const o of updatedOrders) {
              const numVal = parseDec(o.labValue);
              if (numVal == null || Number.isNaN(numVal)) continue;
              if (["2339-0", "1558-6", "1521-4"].includes(o.loincCode) && numVal >= 20 && numVal <= 1000) {
                baseRehab.gulaDarah = numVal;
                baseRehab.glucoseCondition = o.loincCode === "1558-6" ? "GDP" : (o.loincCode === "1521-4" ? "G2PP" : "GDS");
              } else if (o.loincCode === "3084-1" && numVal >= 0 && numVal <= 30) {
                baseRehab.asamUrat = numVal;
              } else if (o.loincCode === "2093-3" && numVal >= 50 && numVal <= 600) {
                baseRehab.kolesterol = numVal;
              }
            }
          } else if (baseRehab.logType === "fisio") {
            baseRehab.modalities = updatedOrders.map(o => o.icd9Name || o.label).slice(0, 10);
            baseRehab.romProgress = (updatedOrders.map(o => o.resultNote).filter(Boolean).join("; ") || "Sesi terapi E-Ashqaf selesai").slice(0, 300);
          } else if (baseRehab.logType === "lab") {
            baseRehab.labSummary = summaryNotes.slice(0, 400);
          }
          await setDoc(doc(db, "rehabLogs", logId), baseRehab);
          syncedRehabId = logId;
        }
      }

      const nextStatus = mode === "save" ? "special_care" : mode;
      const isFinishing = nextStatus === "finished";
      const patch = {
        status: nextStatus,
        specialOrders: updatedOrders,
        specialCareBy: st.profile.name || st.profile.email,
        specialCareAt: nowIso,
        updatedAt: nowIso,
        updatedBy: st.profile.email
      };
      if (isFinishing) {
        patch.locked = true;
        patch.lockedAt = nowIso;
        patch.lockedBy = st.profile.email;
      }

      await setDoc(doc(db, "encounters", enc.id), patch, { merge: true });

      writeAuditLog({
        entity: "encounter",
        docId: enc.id,
        action: isFinishing ? "lock" : "update",
        summary: `Stasiun 4 ${enc.queueNumber} (${enc.patientName}) -> ${nextStatus}${syncedRehabId ? " • Sync RehabLog" : ""}`,
        after: { status: nextStatus, ordersDone: updatedOrders.filter(o => o.done).length, syncedRehabId, locked: isFinishing }
      });

      closeModal("modalPoliSpecialCare");
      const toastMsg = mode === "save"
        ? `💾 Progres tindakan ${enc.queueNumber} tersimpan`
        : (mode === "pharmacy"
          ? `💊 Tindakan selesai! ${enc.queueNumber} masuk Stasiun 5 (Farmasi)${syncedRehabId ? " + tersinkron ke Rehab" : ""}`
          : `✅ Tindakan selesai & kunjungan ${enc.queueNumber} terkunci${syncedRehabId ? " + tersinkron ke Rehab" : ""}`);
      showToast(toastMsg);
    } catch (err) {
      console.error("Poli special care save error:", err);
      showToast("❌ Gagal menyimpan hasil tindakan: " + err.message);
    } finally {
      pState.submitting = false;
    }
  }

  // ==================== STASIUN 5: PENGAMBILAN OBAT, EDUKASI & KARTU KONTROL ====================
  const PHARMACY_EDU_PRESETS = [
    "Minum obat/herbal rutin sesuai aturan pakai & dosis.",
    "Antibiotik wajib dihabiskan meski keluhan sudah membaik.",
    "Perbanyak minum air putih hangat dan istirahat cukup.",
    "Hindari makanan pedas, asam, berminyak & minuman dingin sementara.",
    "Segera kembali ke GSM bila demam tidak turun >3 hari atau keluhan memberat."
  ];

  function openPharmacyModal(encounterId) {
    if (!canUsePharmacy()) {
      showToast("⚠️ Akun Anda belum memiliki peran klinis Farmasi / Penyerahan Obat.");
      return;
    }
    const enc = pState.encounters.find(x => x.id === encounterId);
    if (!enc || enc.locked) {
      showToast("⚠️ Kunjungan tidak ditemukan atau sudah selesai & terkunci.");
      return;
    }
    const modal = document.getElementById("modalPoliPharmacy");
    const body = document.getElementById("modalPoliPharmacyBody");
    if (!modal || !body) return;

    const p = resolveEncounterPatient(enc);
    const rx = getPrescriptionById(enc.prescriptionId);
    pState.pharmacyEncounterId = enc.id;
    pState.pharmacyDraftItems = Array.isArray(rx?.items)
      ? rx.items.map(it => ({ ...it, verified: true }))
      : [];
    pState.submitting = false;

    const alergi = enc.triageData?.alergiText || p?.alergi || "";
    const dxList = (enc.soapData?.icd10Codes || []).map(d => `${d.code} ${d.name}`).join(", ");
    const eduInit = rx?.educationNotes || enc.educationNote || "";
    const followInit = rx?.followUpDate || enc.followUpDate || "";

    body.innerHTML = `
      <form onsubmit="app.submitPoliPharmacy(event)">
        <div class="poli-triage-banner">
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
            <span class="poli-q-num st-pharmacy mono" style="min-width:58px;padding:6px 10px;">${esc(enc.queueNumber)}</span>
            <div>
              <div style="font-weight:800;font-size:15px;">${esc(enc.patientName)} <span class="badge-soft mono" style="font-size:11px;">${esc(enc.noRm || enc.patientId)}</span></div>
              <div class="muted-sm">🏥 ${esc(enc.poliName)} • Pemeriksa: <strong>${esc(enc.examinedBy || "-")}</strong> • Dx: <strong>${esc(dxList || enc.soapData?.a || "-")}</strong></div>
            </div>
          </div>
          ${alergi ? `<div class="pd-allergy-box" style="margin-top:8px;">🚨 <strong>CEK ALERGI SEBELUM SERAH OBAT:</strong> ${esc(alergi)}</div>` : `<div class="muted-sm" style="margin-top:6px;">✅ Tidak ada catatan alergi obat pada RM</div>`}
        </div>

        <div class="form-section-title" style="margin-top:12px;">1️⃣ Verifikasi Daftar Resep Obat &amp; Herbal (KFA)</div>
        <div id="phRxItemsContainer" class="pd-dynamic-list"></div>

        <div class="form-section-title" style="margin-top:12px;">2️⃣ Edukasi Pasien &amp; Jadwal Kontrol Kembali</div>
        <div class="form-group">
          <label>Edukasi Aturan Minum, Pantangan &amp; Tanda Bahaya *</label>
          <div class="poli-quick-tags">
            ${PHARMACY_EDU_PRESETS.map((txt, i) => `<button type="button" class="poli-qtag-btn" onclick="app.appendPoliPharmacyEdu(${i})">+ ${esc(txt.slice(0, 38))}…</button>`).join("")}
          </div>
          <textarea id="phEducationNotes" rows="3" required maxlength="1000" placeholder="Catat edukasi yang disampaikan ke pasien / wali...">${esc(eduInit)}</textarea>
        </div>

        <div class="form-group">
          <label>📅 Kapan Harus Kembali / Tanggal Kontrol (Opsional)</label>
          <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
            <input type="date" id="phFollowUpDate" value="${esc(followInit)}" style="max-width:190px;" />
            <button type="button" class="poli-qtag-btn" onclick="app.setPoliFollowUpDays(3)">+3 Hari</button>
            <button type="button" class="poli-qtag-btn" onclick="app.setPoliFollowUpDays(7)">+7 Hari</button>
            <button type="button" class="poli-qtag-btn" onclick="app.setPoliFollowUpDays(14)">+14 Hari</button>
            <button type="button" class="poli-qtag-btn" onclick="app.setPoliFollowUpDays(30)">+30 Hari</button>
          </div>
        </div>

        <div class="consent-box" style="background:#FEF3C7;border-color:#FCD34D;">
          <span style="font-size:12px;color:#92400E;">🔒 <strong>Kunci Rekam Medis Otomatis:</strong> Setelah tombol di bawah diklik, resep ditandai <em>Diserahkan</em> dan kunjungan dikunci permanen (perubahan susulan hanya lewat Adendum tercatat di Audit Log).</span>
        </div>

        <div class="modal-footer">
          <button type="button" class="btn-secondary" onclick="app.closeModal('modalPoliPharmacy')">Batal</button>
          <button type="submit" id="btnSubmitPoliPharmacy" class="btn-primary" style="background:#059669;">✅ Serahkan Obat &amp; Selesaikan Kunjungan</button>
        </div>
      </form>
    `;

    renderPharmacyItems();
    modal.classList.remove("hidden");
  }

  function renderPharmacyItems() {
    const el = document.getElementById("phRxItemsContainer");
    if (!el) return;
    if (!pState.pharmacyDraftItems.length) {
      el.innerHTML = `<div class="muted-sm">Tidak ada item obat tercatat pada resep ini. Anda tetap dapat mencatat edukasi &amp; menyelesaikan kunjungan.</div>`;
      return;
    }
    el.innerHTML = pState.pharmacyDraftItems.map((it, idx) => `
      <div class="ps-order-card ${it.verified ? "is-done" : ""}">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
          <label class="check-row" style="margin:0;font-weight:800;">
            <input type="checkbox" ${it.verified ? "checked" : ""} onchange="app.updatePoliPharmacyField(${idx}, 'verified', this.checked)" />
            <span>💊 ${esc(it.namaObat)} ${it.dosis ? `(${esc(it.dosis)})` : ""}</span>
          </label>
          <span class="badge-soft mono" style="font-size:11px;">Qty: ${esc(it.qty || 1)}</span>
        </div>
        <div class="two-col" style="margin-top:6px;">
          <div class="form-group" style="margin-bottom:0;">
            <label style="font-size:11px;">Kode KFA / Herbal</label>
            <input type="text" class="mono" value="${esc(it.kfaCode || "")}" placeholder="Kode KFA" oninput="app.updatePoliPharmacyField(${idx}, 'kfaCode', this.value)" />
          </div>
          <div class="form-group" style="margin-bottom:0;">
            <label style="font-size:11px;">Aturan Pakai (Etiket Obat)</label>
            <input type="text" value="${esc(it.aturanPakai || "")}" oninput="app.updatePoliPharmacyField(${idx}, 'aturanPakai', this.value)" />
          </div>
        </div>
      </div>
    `).join("");
  }

  function updatePharmacyField(idx, field, val) {
    const it = pState.pharmacyDraftItems[idx];
    if (!it) return;
    if (field === "verified") {
      it.verified = Boolean(val);
      renderPharmacyItems();
    } else {
      it[field] = String(val || "").slice(0, 140);
    }
  }

  function appendPharmacyEdu(presetIdx) {
    const txt = PHARMACY_EDU_PRESETS[presetIdx];
    const el = document.getElementById("phEducationNotes");
    if (!txt || !el) return;
    const cur = el.value.trim();
    if (!cur.includes(txt)) {
      el.value = cur ? `${cur}\n• ${txt}` : `• ${txt}`;
    }
    el.focus();
  }

  function setFollowUpDays(days) {
    const enc = pState.encounters.find(x => x.id === pState.pharmacyEncounterId);
    const baseIso = enc?.date || getLocalTodayIso();
    const targetIso = addDaysIso(baseIso, Number(days) || 3);
    const el = document.getElementById("phFollowUpDate");
    if (el) el.value = targetIso;
  }

  async function submitPharmacyDispense(e) {
    e.preventDefault();
    if (pState.submitting || !canUsePharmacy()) return;
    const enc = pState.encounters.find(x => x.id === pState.pharmacyEncounterId);
    if (!enc || enc.locked) {
      showToast("⚠️ Kunjungan tidak ditemukan atau sudah terkunci.");
      return;
    }

    const eduNotes = (document.getElementById("phEducationNotes")?.value || "").trim().slice(0, 1000);
    const followUpDate = (document.getElementById("phFollowUpDate")?.value || "").trim().slice(0, 10);
    if (!eduNotes) {
      showToast("⚠️ Catatan Edukasi Pasien wajib diisi sebelum menyerahkan obat.");
      return;
    }
    if (pState.pharmacyDraftItems.some(it => !it.verified)) {
      if (!confirm("Ada item obat yang belum dicentang verifikasinya. Yakin tetap menyerahkan obat & menyelesaikan kunjungan?")) return;
    }

    const st = getState();
    const nowIso = new Date().toISOString();
    const actorName = st.profile.name || st.profile.email;

    pState.submitting = true;
    const btn = document.getElementById("btnSubmitPoliPharmacy");
    if (btn) btn.disabled = true;

    try {
      const cleanItems = pState.pharmacyDraftItems.map(it => ({
        namaObat: String(it.namaObat || "").trim().slice(0, 120),
        kfaCode: String(it.kfaCode || "").trim().slice(0, 40),
        dosis: String(it.dosis || "").trim().slice(0, 40),
        aturanPakai: String(it.aturanPakai || "").trim().slice(0, 140),
        qty: Math.max(1, Math.min(999, parseInt(it.qty, 10) || 1)),
        productId: String(it.productId || "").trim().slice(0, 64)
      }));

      if (enc.prescriptionId) {
        const existingRx = getPrescriptionById(enc.prescriptionId);
        await setDoc(doc(db, "prescriptions", enc.prescriptionId), {
          id: enc.prescriptionId,
          encounterId: enc.id,
          patientId: enc.patientId,
          patientName: enc.patientName,
          noRm: enc.noRm || enc.patientId,
          date: enc.date,
          poliId: enc.poliId,
          poliName: enc.poliName,
          items: cleanItems,
          status: "dispensed",
          prescribedBy: existingRx?.prescribedBy || enc.examinedBy || actorName,
          prescribedAt: existingRx?.prescribedAt || enc.examinedAt || nowIso,
          dispensedBy: actorName,
          dispensedAt: nowIso,
          educationNotes: eduNotes,
          followUpDate,
          adendums: Array.isArray(existingRx?.adendums) ? existingRx.adendums : [],
          createdBy: existingRx?.createdBy || st.profile.email,
          updatedAt: nowIso,
          updatedBy: st.profile.email
        });
        writeAuditLog({
          entity: "prescription",
          docId: enc.prescriptionId,
          action: "dispense",
          summary: `Serahkan ${cleanItems.length} item obat (${enc.queueNumber} — ${enc.patientName})${followUpDate ? ` • Kontrol ${followUpDate}` : ""}`,
          after: { itemsCount: cleanItems.length, followUpDate }
        });
      }

      await setDoc(doc(db, "encounters", enc.id), {
        status: "finished",
        locked: true,
        lockedAt: nowIso,
        lockedBy: st.profile.email,
        dispensedBy: actorName,
        dispensedAt: nowIso,
        educationNote: eduNotes,
        followUpDate,
        fhirSync: {
          status: "pending",
          encounterIhsId: "",
          lastSyncedAt: null
        },
        updatedAt: nowIso,
        updatedBy: st.profile.email
      }, { merge: true });

      writeAuditLog({
        entity: "encounter",
        docId: enc.id,
        action: "lock",
        summary: `Kunjungan ${enc.queueNumber} (${enc.patientName}) SELESAI & TERKUNCI setelah penyerahan obat`,
        after: { status: "finished", locked: true, followUpDate }
      });

      closeModal("modalPoliPharmacy");
      showToast(`✅ Obat diserahkan & kunjungan ${enc.queueNumber} selesai terkunci! Kartu Kontrol siap dicetak.`);
    } catch (err) {
      console.error("Pharmacy dispense error:", err);
      showToast("❌ Gagal menyelesaikan penyerahan obat: " + err.message);
    } finally {
      pState.submitting = false;
      if (btn) btn.disabled = false;
    }
  }

  // ==================== ADENDUM REKAM MEDIS (APPEND-ONLY UNTUK KUNJUNGAN TERKUNCI) ====================
  function openAdendumModal(encounterId) {
    if (!canWriteClinical()) return;
    const enc = pState.encounters.find(x => x.id === encounterId);
    if (!enc) return;
    const modal = document.getElementById("modalPoliAdendum");
    const body = document.getElementById("modalPoliAdendumBody");
    if (!modal || !body) return;

    pState.adendumEncounterId = enc.id;
    const list = Array.isArray(enc.adendums) ? enc.adendums : [];

    body.innerHTML = `
      <div class="poli-triage-banner">
        <strong>🔒 ${esc(enc.queueNumber)} — ${esc(enc.patientName)}</strong> (${esc(enc.poliName)} • ${esc(formatDateIdShort(enc.date))})
        <div class="muted-sm" style="margin-top:3px;">Rekam kunjungan ini sudah terkunci permanen. Penambahan informasi susulan dilakukan secara resmi melalui Adendum &amp; tercatat di Audit Log.</div>
      </div>

      ${list.length ? `
        <div class="form-section-title" style="margin-top:10px;">📜 Riwayat Adendum (${list.length})</div>
        <div class="pd-dynamic-list">
          ${list.map(a => `
            <div class="pd-hist-item">
              <div class="pd-hist-top"><strong>[${esc(a.category || "Adendum")}]</strong> • ${esc(a.authorName || a.authorEmail)} • ${esc(formatDateIdShort(String(a.createdAt || "").slice(0, 10)))}</div>
              <div style="margin-top:3px;">${esc(a.note)}</div>
            </div>
          `).join("")}
        </div>
      ` : ""}

      <form onsubmit="app.submitPoliAdendum(event)" style="margin-top:12px;">
        <div class="form-group">
          <label>Kategori Adendum *</label>
          <select id="paCategory">
            <option value="Tambahan Catatan Klinis">Tambahan Catatan Klinis</option>
            <option value="Koreksi Diagnosis">Koreksi / Klarifikasi Diagnosis</option>
            <option value="Hasil Lab Susulan">Hasil Lab / Penunjang Susulan</option>
            <option value="Klarifikasi Obat & Edukasi">Klarifikasi Obat &amp; Edukasi</option>
          </select>
        </div>
        <div class="form-group">
          <label>Isi Catatan Adendum *</label>
          <textarea id="paNote" rows="3" required maxlength="600" placeholder="Tuliskan catatan tambahan atau klarifikasi klinis secara jelas..."></textarea>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn-secondary" onclick="app.closeModal('modalPoliAdendum')">Tutup</button>
          <button type="submit" id="btnSubmitPoliAdendum" class="btn-primary">📝 Simpan Adendum Permanen</button>
        </div>
      </form>
    `;

    modal.classList.remove("hidden");
  }

  async function submitAdendum(e) {
    e.preventDefault();
    if (pState.submitting || !canWriteClinical()) return;
    const enc = pState.encounters.find(x => x.id === pState.adendumEncounterId);
    if (!enc) return;
    const category = (document.getElementById("paCategory")?.value || "Tambahan Catatan Klinis").trim().slice(0, 80);
    const note = (document.getElementById("paNote")?.value || "").trim().slice(0, 600);
    if (!note) { showToast("⚠️ Isi catatan adendum wajib diisi."); return; }

    const st = getState();
    const nowIso = new Date().toISOString();
    const prevList = Array.isArray(enc.adendums) ? enc.adendums : [];
    if (prevList.length >= 30) {
      showToast("⚠️ Batas maksimum 30 adendum per kunjungan tercapai.");
      return;
    }

    const newItem = {
      id: `adn-${Date.now().toString(36)}`,
      category,
      note,
      authorName: st.profile.name || st.profile.email,
      authorEmail: st.profile.email,
      createdAt: nowIso
    };

    pState.submitting = true;
    const btn = document.getElementById("btnSubmitPoliAdendum");
    if (btn) btn.disabled = true;

    try {
      // ONLY affects ['adendums', 'updatedAt', 'updatedBy'] — strictly satisfies locked: true rule!
      await setDoc(doc(db, "encounters", enc.id), {
        adendums: [...prevList, newItem],
        updatedAt: nowIso,
        updatedBy: st.profile.email
      }, { merge: true });

      writeAuditLog({
        entity: "encounter",
        docId: enc.id,
        action: "adendum",
        summary: `Adendum [${category}] pada ${enc.queueNumber} (${enc.patientName}): ${note.slice(0, 120)}`,
        after: newItem
      });

      closeModal("modalPoliAdendum");
      showToast("✅ Adendum Rekam Medis tersimpan & tercatat di Audit Log!");
    } catch (err) {
      console.error("Adendum error:", err);
      showToast("❌ Gagal menyimpan adendum: " + err.message);
    } finally {
      pState.submitting = false;
      if (btn) btn.disabled = false;
    }
  }

  // ==================== CETAK RESUME MEDIS & KARTU KONTROL ====================
  function printEncounterResume(encounterId) {
    const enc = pState.encounters.find(x => x.id === encounterId);
    if (!enc) {
      showToast("⚠️ Data kunjungan tidak ditemukan.");
      return;
    }
    const patient = resolveEncounterPatient(enc);
    const prescription = getPrescriptionById(enc.prescriptionId);
    const html = buildEncounterResumePrintHtml({ encounter: enc, patient, prescription });
    const win = window.open("", "_blank", "width=820,height=920");
    if (!win) {
      showToast("⚠️ Pop-up diblokir browser — izinkan pop-up untuk mencetak Resume Medis.");
      return;
    }
    win.document.open();
    win.document.write(html);
    win.document.close();
  }

  // ==================== STASIUN 6: PRATINJAU & VALIDASI GSM HUB JSON (HL7 FHIR PRIVAT) ====================
  function getPractitionerProfile(enc) {
    const st = getState();
    const list = st.allowedUsers || [];
    const byEmail = list.find(u => u.email === enc.updatedBy || u.email === enc.createdBy);
    const byName = list.find(u => u.name && u.name === enc.examinedBy);
    return byName || byEmail || st.profile || null;
  }

  function openFhirPreviewModal(encounterId) {
    if (!isAdmin()) {
      showToast("⚠️ Pratinjau & validasi JSON GSM Hub khusus Admin.");
      return;
    }
    const enc = pState.encounters.find(x => x.id === encounterId);
    if (!enc) return;
    const modal = document.getElementById("modalPoliFhir");
    const body = document.getElementById("modalPoliFhirBody");
    if (!modal || !body) return;

    pState.fhirPreviewEncounterId = enc.id;
    const st = getState();
    const patient = resolveEncounterPatient(enc);
    const prescription = getPrescriptionById(enc.prescriptionId);
    const practitioner = getPractitionerProfile(enc);
    const poli = (st.masterPoli || []).find(x => x.id === enc.poliId) || null;

    const validation = validateEncounterForGsmHub({ encounter: enc, patient, prescription, practitioner });
    const bundle = mapEncounterToGsmHubFhirBundle({ encounter: enc, patient, prescription, practitioner, poli });
    const jsonStr = JSON.stringify(bundle, null, 2);
    const syncedBadge = enc.fhirSync?.status === "synced"
      ? `<span class="consent-pill-ok">☁️ Terverifikasi GSM Pusat (${esc(enc.fhirSync.encounterIhsId || "OK")})</span>`
      : `<span class="consent-pill-warn">⏳ Pending Verifikasi GSM Pusat</span>`;

    body.innerHTML = `
      <div class="poli-triage-banner">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
          <div>
            <strong>🧬 ${esc(enc.queueNumber)} — ${esc(enc.patientName)}</strong> (${esc(enc.poliName)})
            <div class="muted-sm">Standar Pertukaran Data HL7 FHIR R4 Privat • <strong>E-Ashqaf Cabang → GSM App Pusat</strong> (Non-Pemerintah)</div>
          </div>
          ${syncedBadge}
        </div>
      </div>

      <div class="poli-live-box ${validation.ready ? "is-ok" : "is-danger"}" style="margin-top:10px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <strong>${validation.ready ? "✅ DATA SIAP SINKRON KE GSM APP PUSAT" : "⚠️ ADA FIELD WAJIB YANG BELUM LENGKAP"}</strong>
          <span class="badge-soft mono">Kelengkapan: ${validation.scorePct}% • ${bundle?.total || 0} Resource FHIR</span>
        </div>
        ${validation.missingRequired.length ? `
          <div style="margin-top:6px;">
            <strong style="color:#991B1B;">Wajib Dilengkapi:</strong>
            <ul style="margin:3px 0 0 18px;padding:0;">${validation.missingRequired.map(m => `<li>${esc(m)}</li>`).join("")}</ul>
          </div>
        ` : ""}
        ${validation.warnings.length ? `
          <div style="margin-top:6px;color:#92400E;">
            <strong>Disarankan (Opsional):</strong>
            <ul style="margin:3px 0 0 18px;padding:0;">${validation.warnings.map(w => `<li>${esc(w)}</li>`).join("")}</ul>
          </div>
        ` : ""}
        ${validation.passed.length ? `
          <div style="margin-top:6px;color:#166534;font-size:11.5px;">
            <strong>Lolos (${validation.passed.length}):</strong> ${esc(validation.passed.join(" • "))}
          </div>
        ` : ""}
      </div>

      <div class="form-group" style="margin-top:10px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px;">
          <label style="margin:0;">Payload JSON HL7 FHIR R4 (Patient, Encounter, Observation, Condition, Procedure, Medication)</label>
          <div style="display:flex;gap:6px;">
            <button type="button" class="btn-secondary" style="padding:5px 10px;font-size:11.5px;" onclick="app.copyPoliFhirJson()">📋 Salin JSON</button>
            <button type="button" class="btn-secondary" style="padding:5px 10px;font-size:11.5px;" onclick="app.downloadPoliFhirJson()">⬇️ Unduh .json</button>
          </div>
        </div>
        <textarea id="pfJsonOutput" rows="13" readonly class="mono" style="font-size:11px;line-height:1.4;background:#0F172A;color:#E2E8F0;border-radius:10px;padding:10px;">${esc(jsonStr)}</textarea>
      </div>

      <div class="muted-sm" style="font-size:11.5px;margin-top:6px;">
        🔒 <strong>Arsitektur Keamanan Privat:</strong> Tidak ada kredensial/API pemerintah di aplikasi ini. Saat cabang E-Ashqaf mulai berjalan multi-server, pengiriman payload JSON ini ke GSM App Pusat akan diproses melalui <em>Firebase Cloud Functions + Secret Manager</em>.
      </div>

      <div class="modal-footer">
        <button type="button" class="btn-secondary" onclick="app.closeModal('modalPoliFhir')">Tutup</button>
        ${validation.ready ? `<button type="button" class="btn-primary" onclick="app.markPoliHubSynced('${esc(enc.id)}')">☁️ Tandai Terverifikasi GSM Pusat</button>` : ""}
      </div>
    `;

    modal.classList.remove("hidden");
  }

  function copyFhirJson() {
    const el = document.getElementById("pfJsonOutput");
    if (!el) return;
    const txt = el.value;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(txt).then(() => showToast("📋 Payload JSON GSM Hub (FHIR R4) disalin!"));
    } else {
      el.select();
      document.execCommand("copy");
      showToast("📋 Payload JSON GSM Hub disalin!");
    }
  }

  function downloadFhirJson() {
    const el = document.getElementById("pfJsonOutput");
    if (!el) return;
    const enc = pState.encounters.find(x => x.id === pState.fhirPreviewEncounterId);
    const fname = `gsm-hub-fhir-${enc?.date || "visit"}-${enc?.queueNumber || "enc"}.json`;
    const blob = new Blob([el.value], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fname;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast(`⬇️ Mengunduh ${fname}`);
  }

  async function markHubSynced(encounterId) {
    if (!isAdmin()) return;
    const enc = pState.encounters.find(x => x.id === encounterId);
    if (!enc) return;
    const st = getState();
    const nowIso = new Date().toISOString();
    const hubId = enc.fhirSync?.encounterIhsId || `GSM-HUB-${enc.date.replace(/-/g, "")}-${enc.queueNumber}`;
    try {
      // ONLY updates ['fhirSync', 'updatedAt', 'updatedBy'] — allowed even when locked == true!
      await setDoc(doc(db, "encounters", enc.id), {
        fhirSync: {
          status: "synced",
          encounterIhsId: hubId,
          lastSyncedAt: nowIso
        },
        updatedAt: nowIso,
        updatedBy: st.profile.email
      }, { merge: true });
      writeAuditLog({
        entity: "encounter",
        docId: enc.id,
        action: "update",
        summary: `Verifikasi GSM Hub Pusat untuk ${enc.queueNumber} (${hubId})`
      });
      closeModal("modalPoliFhir");
      showToast(`☁️ Kunjungan ${enc.queueNumber} terverifikasi GSM App Pusat (${hubId})!`);
    } catch (err) {
      showToast("❌ Gagal memperbarui status GSM Hub: " + err.message);
    }
  }

  // ==================== INTEGRASI #view-cppt (REKAM MEDIS PASIEN) ====================
  function renderCpptHistoryCard(patient) {
    const list = getEncountersForPatient(patient)
      .filter(e => e.status !== "cancelled")
      .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")) || (Number(b.queueSeq) || 0) - (Number(a.queueSeq) || 0));

    if (!list.length) return "";

    return `
      <div class="card-block" style="margin-top:12px;">
        <div class="card-block-head">
          <div>
            <h3>🏥 Riwayat Kunjungan Poli E-Ashqaf (Terintegrasi GSM App Pusat)</h3>
            <p class="muted-sm">Kunjungan Rawat Jalan berstandar SOAP, ICD-10, Tindakan, Resep &amp; Kartu Kontrol</p>
          </div>
          <span class="badge-soft">${list.length} Kunjungan</span>
        </div>
        <div class="pd-dynamic-list" style="margin-top:8px;">
          ${list.map(e => {
            const stMeta = ENCOUNTER_STATUSES.find(s => s.id === e.status) || ENCOUNTER_STATUSES[0];
            const icds = Array.isArray(e.soapData?.icd10Codes) ? e.soapData.icd10Codes : [];
            const orders = Array.isArray(e.specialOrders) ? e.specialOrders : [];
            const rx = getPrescriptionById(e.prescriptionId);
            const adendums = Array.isArray(e.adendums) ? e.adendums : [];
            const td = e.triageData || {};
            const ttv = [
              td.sistolik != null ? `TD ${td.sistolik}/${td.diastolik}` : "",
              td.suhu != null ? `S ${String(td.suhu).replace(".", ",")}°C` : "",
              td.nadi != null ? `N ${td.nadi}` : "",
              td.imt != null ? `IMT ${String(td.imt).replace(".", ",")}` : ""
            ].filter(Boolean).join(" • ");

            return `
              <div class="cppt-poli-row">
                <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;flex-wrap:wrap;">
                  <div>
                    <span class="badge-soft mono" style="font-size:11px;font-weight:800;">${esc(e.queueNumber)}</span>
                    <strong>${esc(formatDateIdShort(e.date))}</strong> • <span>${esc(e.poliName)}</span>
                    <span class="muted-sm">(${esc(e.branchName || getBranchMeta(e.branchId).short)})</span>
                  </div>
                  <span class="poli-st-badge ${esc(stMeta.badgeClass)}">${stMeta.icon} ${esc(stMeta.label)}</span>
                </div>
                ${ttv ? `<div class="muted-sm" style="margin-top:4px;">🩺 ${esc(ttv)}</div>` : ""}
                ${icds.length ? `<div style="margin-top:4px;font-size:12.5px;"><strong>Dx ICD-10:</strong> ${esc(icds.map(d => `${d.code} ${d.name}`).join("; "))}</div>` : ""}
                ${orders.length ? `<div class="muted-sm" style="margin-top:3px;">🧪 Tindakan/Lab: ${esc(orders.map(o => `${o.label}${o.labValue ? ` (${o.labValue} ${o.labUnit || ""})` : ""}`).join(", "))}</div>` : ""}
                ${rx?.items?.length ? `<div class="muted-sm" style="margin-top:3px;">💊 Obat (${rx.items.length}): ${esc(rx.items.map(it => `${it.namaObat} [${it.aturanPakai}]`).join("; "))}</div>` : ""}
                ${(rx?.followUpDate || e.followUpDate) ? `<div style="margin-top:3px;font-size:12px;color:#065F46;font-weight:700;">📅 Jadwal Kontrol: ${esc(formatDateIdShort(rx?.followUpDate || e.followUpDate))}</div>` : ""}
                ${adendums.length ? `<div style="margin-top:4px;font-size:11.5px;color:#92400E;">📝 ${adendums.length} Adendum: ${esc(adendums[adendums.length - 1].note)}</div>` : ""}
                <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;" class="no-print">
                  <button type="button" class="btn-secondary" style="padding:5px 9px;font-size:11.5px;" onclick="app.printPoliResume('${esc(e.id)}')">🖨️ Cetak Resume / Kartu Kontrol</button>
                  ${(e.locked && canWriteClinical()) ? `<button type="button" class="btn-secondary" style="padding:5px 9px;font-size:11.5px;" onclick="app.openPoliAdendumModal('${esc(e.id)}')">📝 + Adendum</button>` : ""}
                  ${isAdmin() ? `<button type="button" class="btn-secondary" style="padding:5px 9px;font-size:11.5px;" onclick="app.openPoliFhirModal('${esc(e.id)}')">🧬 Pratinjau GSM Hub JSON</button>` : ""}
                </div>
              </div>
            `;
          }).join("")}
        </div>
      </div>
    `;
  }

  return {
    startListeners,
    cleanup,
    render,
    getBadgeCount,
    getEncountersForPatient,
    getPrescriptionById,
    renderCpptHistoryCard,
    setDate,
    shiftDate,
    resetDateToday,
    setBranchFilter,
    setPoliFilter,
    setStationFilter,
    setSearchQuery,
    openRegisterModal,
    setRegisterMode,
    searchLoketPatients,
    pickExistingPatient,
    clearSelectedPatient,
    setRegBranch,
    pickPoliForRegister,
    checkNewPatientDupLive,
    submitRegistration,
    cancelEncounter,
    openTriageModal,
    appendTriageKeluhan,
    updateTriageLivePreview,
    submitTriage,
    openDoctorModal,
    searchPoliIcd10,
    pickPoliIcd10,
    addPoliCustomIcd10,
    togglePrimaryIcd10,
    removePoliIcd10,
    addSpecialOrder,
    updateDoctorOrderInstruction,
    removeDoctorOrder,
    searchKfaRx,
    pickKfaRx,
    addManualRxItem,
    updateDoctorRxField,
    removeDoctorRxItem,
    submitDoctorExam,
    openSpecialCareModal,
    toggleRehabSyncFields,
    updateSpecialOrderField,
    submitSpecialCare,
    openPharmacyModal,
    updatePharmacyField,
    appendPharmacyEdu,
    setFollowUpDays,
    submitPharmacyDispense,
    openAdendumModal,
    submitAdendum,
    printEncounterResume,
    openFhirPreviewModal,
    copyFhirJson,
    downloadFhirJson,
    markHubSynced
  };
}
