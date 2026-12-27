// =====================================================================
// GSM Workspace — E-Ashqaf Pelayanan Poli Berantai Controller (poli-ui.js)
// Fase 2: Papan Antrean Berantai 6 Stasiun + Stasiun 1 (Loket Pendaftaran)
//         Terintegrasi ke GSM App Pusat (100% Privat Pondok)
// =====================================================================

import {
  E_ASHQAF_BRANCHES,
  DEFAULT_MASTER_POLI,
  ENCOUNTER_STATUSES,
  getBranchMeta,
  hasClinicalRole,
  cleanNik16,
  normalizeNameKey,
  generateNoRmForPatient,
  findDuplicatePatientsByNikOrDob
} from "./poli-catalog.js?v=91";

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
    db, collection, doc, setDoc, onSnapshot, runTransaction,
    getState,
    getAllRekamMedisPatients,
    getEffectiveStatusPeranList,
    getEffectivePeranPondokList,
    isPengurusStatusPeran,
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
    unsubEncounters: null,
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
  }

  function cleanup() {
    if (typeof pState.unsubEncounters === "function") {
      pState.unsubEncounters();
      pState.unsubEncounters = null;
    }
    pState.encounters = [];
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
    const keluhanAwal = e.triageData?.keluhanAwal || "";
    const nikMasked = e.nik && e.nik.length === 16 ? `NIK ••••${e.nik.slice(-4)}` : (e.nik ? `NIK ${e.nik}` : "NIK belum diisi");
    const nextHint = {
      arrived: "🩺 Menunggu dipanggil ke Stasiun 2 (Antropometri & Triase — Fase 3)",
      triaged: "👨‍⚕️ Sudah Triase — Menunggu Stasiun 3 (Dokter/Terapis — Fase 4)",
      in_progress: "👨‍⚕️ Sedang diperiksa Dokter / Terapis",
      special_care: "🧪 Menunggu tindakan di Stasiun 4 (Penanganan Khusus)",
      pharmacy: "💊 Menunggu penyerahan obat di Stasiun 5 (Farmasi)",
      finished: "🔒 Rekam kunjungan selesai & terkunci permanen",
      cancelled: `⛔ Dibatalkan${e.cancelReason ? `: ${e.cancelReason}` : ""}`
    }[e.status] || "";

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
            ${keluhanAwal ? `<div class="poli-q-note">💬 Catatan Loket: ${esc(keluhanAwal)}</div>` : ""}
            <div class="poli-q-hint">${esc(nextHint)}</div>
          </div>
        </div>
        <div class="poli-q-actions">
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

  return {
    startListeners,
    cleanup,
    render,
    getBadgeCount,
    getEncountersForPatient,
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
    cancelEncounter
  };
}
