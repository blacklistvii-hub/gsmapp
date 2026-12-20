// =========================================================================
// GSM Care — Trello-Style Jobdesc & KPI Board Controller
// (Jobdesc Harian | Mingguan | Bulanan + WA Koordinasi Importer + Foto Bukti)
// =========================================================================

import {
  KPI_TASKS_BY_MEMBER,
  DEFAULT_KPI_MEMBER_EMAILS,
  TRELLO_COLUMNS,
  SOURCE_BADGE_STYLES,
  buildTrelloCardsForMember,
  computeKpiFromDailyLogs
} from "./kpi-catalog.js?v=64";
import { parseWaKoordinasiForKpi } from "./kpi-wa-parser.js?v=64";
import { createDefaultKpiTeam, calcKpiScore, formatMonthId } from "./raker.js?v=64";

function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function getDaysInMonth(monthId) {
  const [y, m] = monthId.split("-").map(Number);
  return new Date(y, m, 0).getDate();
}

function shiftIsoDate(iso, delta, monthId) {
  const [y, m, d] = iso.split("-").map(Number);
  const maxD = getDaysInMonth(monthId);
  const nextD = Math.max(1, Math.min(maxD, d + delta));
  return `${y}-${String(m).padStart(2, "0")}-${String(nextD).padStart(2, "0")}`;
}

function compressImageFileToDataUrl(file, maxDim = 720, quality = 0.72) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Gagal membaca file foto"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("File bukan gambar yang valid"));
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
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL("image/jpeg", quality);
        resolve(dataUrl);
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  });
}

const KPI_LABEL_COLORS = ["#0F766E", "#2563EB", "#059669", "#D97706", "#7C3AED", "#E11D48"];

function getKpiLabelColor(kpiNo) {
  const idx = Math.abs(String(kpiNo || "1").split("").reduce((a, c) => a + c.charCodeAt(0), 0)) % KPI_LABEL_COLORS.length;
  return KPI_LABEL_COLORS[idx];
}

export function createKpiController(deps) {
  const {
    db, collection, doc, setDoc, deleteDoc, onSnapshot,
    getState, isAdmin, canWriteClinical, showToast, closeModal, onKpiChanged
  } = deps;

  const kpi = {
    membersMap: {},      // memberId -> /kpiMembers/{memberId}
    logsMap: {},         // "{monthId}_{memberId}" -> /kpiLogs/{logId}
    evidenceList: [],    // live array from /kpiEvidence
    selectedDate: getState().todayIso,
    expandedCards: new Set(),
    draftDayMap: null,
    draftKey: "",
    dirty: false,
    saving: false,
    waPreviewResult: null,
    photoTarget: null,   // { memberId, taskId, title }
    photoDataUrl: "",
    unsubMembers: null,
    unsubLogs: null,
    unsubEvidence: null
  };

  function cleanup() {
    [kpi.unsubMembers, kpi.unsubLogs, kpi.unsubEvidence].forEach(fn => { if (typeof fn === "function") fn(); });
    kpi.unsubMembers = kpi.unsubLogs = kpi.unsubEvidence = null;
    kpi.draftDayMap = null;
    kpi.draftKey = "";
    kpi.dirty = false;
  }

  function startListeners() {
    cleanup();
    kpi.unsubMembers = onSnapshot(
      collection(db, "kpiMembers"),
      (snap) => {
        const map = {};
        snap.docs.forEach(d => { map[d.id] = { ...d.data(), id: d.id }; });
        kpi.membersMap = map;
        onKpiChanged();
      },
      (err) => console.error("kpiMembers listener error:", err)
    );

    kpi.unsubLogs = onSnapshot(
      collection(db, "kpiLogs"),
      (snap) => {
        const map = {};
        snap.docs.forEach(d => { map[d.id] = { ...d.data(), id: d.id }; });
        kpi.logsMap = map;
        onKpiChanged();
      },
      (err) => console.error("kpiLogs listener error:", err)
    );

    kpi.unsubEvidence = onSnapshot(
      collection(db, "kpiEvidence"),
      (snap) => {
        kpi.evidenceList = snap.docs
          .map(d => ({ ...d.data(), id: d.id }))
          .sort((a, b) => (b.date || "").localeCompare(a.date || ""));
        onKpiChanged();
      },
      (err) => console.error("kpiEvidence listener error:", err)
    );
  }

  function getMemberLinkedEmail(memberId) {
    const cloud = kpi.membersMap[memberId];
    if (cloud && typeof cloud.email === "string") return cloud.email.toLowerCase();
    return (DEFAULT_KPI_MEMBER_EMAILS[memberId] || "").toLowerCase();
  }

  function getOwnLinkedMemberId() {
    const myEmail = (getState().profile?.email || "").toLowerCase();
    if (!myEmail) return null;
    const baseTeam = createDefaultKpiTeam();
    for (const m of baseTeam) {
      if (getMemberLinkedEmail(m.id) === myEmail) return m.id;
    }
    return null;
  }

  function canEditMemberChecklist(memberId) {
    if (isAdmin()) return true;
    if (!canWriteClinical()) return false;
    return getOwnLinkedMemberId() === memberId;
  }

  function enrichKpiTeamWithLiveLogs(kpiTeam, monthId) {
    return (kpiTeam || []).map(member => {
      const logId = `${monthId}_${member.id}`;
      const logDoc = kpi.logsMap[logId] || null;
      const customTargets = kpi.membersMap[member.id]?.customTargets || {};
      const computed = computeKpiFromDailyLogs(member.id, logDoc, customTargets);

      const items = (member.items || []).map(it => {
        const liveGrp = computed.byKpiNo[it.no];
        const effectiveTarget = (liveGrp && liveGrp.target > 0) ? liveGrp.target : it.target;
        const effectiveReal = computed.hasLogs && liveGrp ? liveGrp.realisasi : (Number(it.realisasi) || 0);
        return {
          ...it,
          target: effectiveTarget,
          realisasi: effectiveReal,
          fromChecklist: computed.hasLogs
        };
      });

      return {
        ...member,
        items,
        linkedEmail: getMemberLinkedEmail(member.id),
        checklistDaysCount: computed.activeDaysCount,
        hasChecklistLogs: computed.hasLogs
      };
    });
  }

  function ensureDateInMonth(monthId) {
    if (!kpi.selectedDate || !kpi.selectedDate.startsWith(monthId)) {
      const today = getState().todayIso;
      kpi.selectedDate = today.startsWith(monthId) ? today : `${monthId}-01`;
    }
    return kpi.selectedDate;
  }

  function getActiveMemberIdForChecklist(team) {
    if (!isAdmin() && canWriteClinical()) {
      const own = getOwnLinkedMemberId();
      if (own) return own;
    }
    const sel = getState().selectedKpiMemberId;
    if (team.some(m => m.id === sel)) return sel;
    return team[0]?.id || "syam";
  }

  function loadDayDraftIfNeeded(monthId, memberId, isoDate) {
    const key = `${monthId}_${memberId}_${isoDate}`;
    if (kpi.draftKey === key && kpi.draftDayMap) return kpi.draftDayMap;
    const logDoc = kpi.logsMap[`${monthId}_${memberId}`];
    const savedDay = (logDoc?.entries && logDoc.entries[isoDate]) ? logDoc.entries[isoDate] : {};
    kpi.draftDayMap = { ...savedDay };
    kpi.draftKey = key;
    kpi.dirty = false;
    return kpi.draftDayMap;
  }

  function getPreviewLogDoc(monthId, memberId, isoDate) {
    const logDoc = kpi.logsMap[`${monthId}_${memberId}`] || { entries: {} };
    const entries = { ...(logDoc.entries || {}) };
    if (kpi.draftKey === `${monthId}_${memberId}_${isoDate}` && kpi.draftDayMap) {
      entries[isoDate] = { ...kpi.draftDayMap };
    }
    return { ...logDoc, entries };
  }

  // ==================== RENDER TRELLO BOARD VIEW ====================
  function renderTrelloBoard(containerEl, rakerDoc, monthId) {
    const baseTeam = rakerDoc.kpiTeam || createDefaultKpiTeam();
    const admin = isAdmin();
    const staffCanWrite = canWriteClinical();
    const ownId = getOwnLinkedMemberId();

    if (!admin && staffCanWrite && !ownId) {
      const myEmail = getState().profile?.email || "-";
      containerEl.innerHTML = `
        <div class="info-strip-soap" style="background:#FFFBEB;border-color:#FDE68A;color:#92400E;">
          🔗 <strong>Akun Belum Terhubung ke Profil Trello KPI:</strong><br/>
          Email Anda (<code>${esc(myEmail)}</code>) belum dihubungkan ke profil Tim GSM.<br/>
          Minta <strong>Admin (Syam)</strong> klik <strong>🔗 Hubungkan Gmail Tim</strong> agar Anda bisa mengisi board KPI Anda sendiri dari HP ini.
        </div>
      `;
      return;
    }

    const memberId = getActiveMemberIdForChecklist(baseTeam);
    const memberBase = baseTeam.find(m => m.id === memberId) || baseTeam[0];
    const isoDate = ensureDateInMonth(monthId);
    const dayMap = loadDayDraftIfNeeded(monthId, memberId, isoDate);
    const editable = canEditMemberChecklist(memberId);

    const customTargets = kpi.membersMap[memberId]?.customTargets || {};
    const previewLogDoc = getPreviewLogDoc(monthId, memberId, isoDate);
    const liveStats = computeKpiFromDailyLogs(memberId, previewLogDoc, customTargets);

    const previewMember = {
      ...memberBase,
      items: (memberBase.items || []).map(it => {
        const g = liveStats.byKpiNo[it.no];
        return {
          ...it,
          target: (g && g.target > 0) ? g.target : it.target,
          realisasi: g ? g.realisasi : 0
        };
      })
    };
    const { totalScore } = calcKpiScore(previewMember);
    const scoreCls = totalScore >= 75 ? "score-hi" : totalScore >= 60 ? "score-mid" : "score-lo";

    const daysInMonth = getDaysInMonth(monthId);
    const savedEntries = previewLogDoc.entries || {};
    const activeDayNums = new Set();
    for (let d = 1; d <= daysInMonth; d++) {
      const dIso = `${monthId}-${String(d).padStart(2, "0")}`;
      const dm = savedEntries[dIso];
      if (dm && Object.values(dm).some(v => Number(v) > 0)) activeDayNums.add(d);
    }

    const todayInMonth = getState().todayIso.startsWith(monthId);
    const selDayNum = Number(isoDate.slice(8, 10));
    const dayPillsHtml = Array.from({ length: daysInMonth }, (_, i) => {
      const d = i + 1;
      const dIso = `${monthId}-${String(d).padStart(2, "0")}`;
      return `<button type="button" class="kpi-day-pill ${d === selDayNum ? "active" : ""} ${activeDayNums.has(d) ? "filled" : ""}" onclick="app.setKpiChecklistDate('${dIso}')">${d}</button>`;
    }).join("");

    // Member selector bar
    const memberPickerHtml = (admin || !staffCanWrite)
      ? `
        <div class="kpi-member-tabs no-print">
          ${baseTeam.map(m => {
            const linked = getMemberLinkedEmail(m.id);
            return `<button class="chip ${m.id === memberId ? "active" : ""}" onclick="app.selectKpiChecklistMember('${m.id}')">
              ${esc(m.name.split(" ")[0])}${linked ? " ✓" : ""}
            </button>`;
          }).join("")}
        </div>
      `
      : `
        <div class="info-strip-soap no-print" style="margin-bottom:8px;">
          🗂️ <strong>Trello Board Mandiri (${esc(memberBase.name)}):</strong> Centang kartu Harian, Mingguan, &amp; Bulanan Anda di bawah ini. Score KPI langsung terhitung otomatis.
        </div>
      `;

    // Build 3 Trello Columns (Harian | Mingguan | Bulanan)
    const columnsData = buildTrelloCardsForMember(memberId, memberBase.items || []);
    const monthEvidence = kpi.evidenceList.filter(ev => ev.monthId === monthId && ev.memberId === memberId);

    const columnsHtml = TRELLO_COLUMNS.map(col => {
      const cards = columnsData[col.id] || [];
      const colMonthlyReal = cards.reduce((sum, c) => sum + c.tasks.reduce((a, tk) => a + (liveStats.byTaskId[tk.id] || 0), 0), 0);
      const colMonthlyTgt = cards.reduce((sum, c) => sum + c.tasks.reduce((a, tk) => a + (customTargets[tk.id] != null ? Number(customTargets[tk.id]) : tk.monthlyTarget), 0), 0);

      const cardsHtml = cards.length === 0
        ? `<div class="trello-empty">Tidak ada kartu ${col.title.toLowerCase()} untuk anggota ini.</div>`
        : cards.map(card => {
            const labelColor = getKpiLabelColor(card.kpiNo);
            const srcStyle = SOURCE_BADGE_STYLES[card.sourceTag] || SOURCE_BADGE_STYLES["Mandiri"];
            const mReal = card.tasks.reduce((a, tk) => a + (liveStats.byTaskId[tk.id] || 0), 0);
            const mTgt = Math.max(1, card.tasks.reduce((a, tk) => a + (customTargets[tk.id] != null ? Number(customTargets[tk.id]) : tk.monthlyTarget), 0));
            const mPct = Math.min(100, Math.round((mReal / mTgt) * 100));

            const todayVal = card.tasks.reduce((a, tk) => a + (Number(dayMap[tk.id]) || 0), 0);
            const todayTasksDone = card.tasks.filter(tk => (Number(dayMap[tk.id]) || 0) > 0).length;
            const isExpanded = kpi.expandedCards.has(card.cardId);

            // Check photo evidence attached to any task in this card
            const cardEvs = monthEvidence.filter(ev => card.tasks.some(tk => tk.id === ev.taskId));
            const photoHtml = cardEvs.length > 0 ? `
              <div class="trello-photo-strip">
                ${cardEvs.map(ev => `
                  <div class="trello-ev-item">
                    ${ev.photoDataUrl ? `<img src="${ev.photoDataUrl}" alt="Bukti foto" class="trello-ev-thumb" onclick="app.previewKpiEvidencePhoto('${esc(ev.id)}')" />` : ""}
                    <div class="trello-ev-meta">
                      <strong>${esc(ev.title)}</strong>
                      <div class="muted-sm">📅 ${ev.date} • 👥 ${(ev.participants || []).length} org (${esc((ev.participants || []).join(", "))})</div>
                    </div>
                  </div>
                `).join("")}
              </div>
            ` : "";

            // Single-task direct action vs Grouped Trello checklist
            let actionHtml = "";
            if (!card.isGroup) {
              const tk = card.tasks[0];
              const val = Math.max(0, Number(dayMap[tk.id]) || 0);
              actionHtml = `
                <div class="trello-card-foot">
                  <span class="muted-sm">${esc(tk.hint || "")}</span>
                  <div class="trello-card-ctrl">
                    ${tk.mode === "check" ? `
                      <button type="button" class="kpi-check-btn ${val > 0 ? "checked" : ""}" ${editable ? "" : "disabled"} onclick="app.toggleKpiTask('${esc(tk.id)}')">
                        ${val > 0 ? "✅ Selesai" : "⬜ Tandai"}
                      </button>
                    ` : `
                      <div class="kpi-stepper">
                        <button type="button" class="kpi-step-btn" ${editable ? "" : "disabled"} onclick="app.stepKpiTask('${esc(tk.id)}', -1)">−</button>
                        <input type="number" class="kpi-step-input mono" min="0" max="999" value="${val}" ${editable ? "" : "disabled"} onchange="app.setKpiTaskValue('${esc(tk.id)}', this.value)" />
                        <button type="button" class="kpi-step-btn" ${editable ? "" : "disabled"} onclick="app.stepKpiTask('${esc(tk.id)}', 1)">+</button>
                        ${editable && tk.dailyMax > 1 ? `<button type="button" class="kpi-quick-btn" onclick="app.setKpiTaskValue('${esc(tk.id)}', ${tk.dailyMax})">${tk.dailyMax}x</button>` : ""}
                      </div>
                    `}
                  </div>
                </div>
                ${card.requiresPhoto && editable ? `
                  <div style="margin-top:8px;">
                    <button type="button" class="btn-sm btn-full" style="background:#FDF2F8;color:#9D174D;border-color:#FBCFE8;" onclick="app.openKpiPhotoModal('${memberId}', '${esc(tk.id)}', '${esc(tk.title)}')">
                      📷 Upload Foto Bukti Kegiatan (Min. 2 Org)
                    </button>
                  </div>
                ` : ""}
              `;
            } else {
              actionHtml = `
                <div class="trello-card-foot">
                  <button type="button" class="trello-cl-toggle" onclick="app.toggleTrelloCardExpand('${esc(card.cardId)}')">
                    ☑️ Checklist: <strong>${todayTasksDone}/${card.tasks.length}</strong> hari ini ${isExpanded ? "▲" : "▼"}
                  </button>
                  ${editable ? `
                    <div style="display:flex;gap:4px;">
                      <button type="button" class="kpi-quick-btn" onclick="app.fillTrelloCardToday('${memberId}', '${esc(card.cardId)}', true)">☑️ Isi Penuh</button>
                      <button type="button" class="btn-icon-sm" title="Kosongkan hari ini" onclick="app.fillTrelloCardToday('${memberId}', '${esc(card.cardId)}', false)">↺</button>
                    </div>
                  ` : ""}
                </div>
                ${isExpanded ? `
                  <div class="trello-sublist">
                    ${card.tasks.map(tk => {
                      const val = Math.max(0, Number(dayMap[tk.id]) || 0);
                      const tkM = liveStats.byTaskId[tk.id] || 0;
                      const tkT = customTargets[tk.id] != null ? Number(customTargets[tk.id]) : tk.monthlyTarget;
                      return `
                        <div class="trello-subrow ${val > 0 ? "done" : ""}">
                          <div style="min-width:0;flex:1;">
                            <div style="font-size:12px;font-weight:600;">${esc(tk.title)}</div>
                            <div style="font-size:10.5px;color:#64748B;">Bln ini: ${tkM}/${tkT}</div>
                          </div>
                          ${tk.mode === "check" ? `
                            <button type="button" class="kpi-check-btn ${val > 0 ? "checked" : ""}" style="padding:4px 8px;font-size:11px;" ${editable ? "" : "disabled"} onclick="app.toggleKpiTask('${esc(tk.id)}')">
                              ${val > 0 ? "✅" : "⬜"}
                            </button>
                          ` : `
                            <div class="kpi-stepper">
                              <button type="button" class="kpi-step-btn" style="width:24px;height:24px;" ${editable ? "" : "disabled"} onclick="app.stepKpiTask('${esc(tk.id)}', -1)">−</button>
                              <input type="number" class="kpi-step-input mono" style="width:38px;height:24px;font-size:11.5px;" min="0" max="999" value="${val}" ${editable ? "" : "disabled"} onchange="app.setKpiTaskValue('${esc(tk.id)}', this.value)" />
                              <button type="button" class="kpi-step-btn" style="width:24px;height:24px;" ${editable ? "" : "disabled"} onclick="app.stepKpiTask('${esc(tk.id)}', 1)">+</button>
                            </div>
                          `}
                        </div>
                      `;
                    }).join("")}
                  </div>
                ` : ""}
              `;
            }

            return `
              <div class="trello-card ${todayVal > 0 ? "card-done-today" : ""}">
                <div class="trello-card-labels">
                  <span class="trello-label" style="background:${labelColor};">KPI ${esc(card.kpiNo)} • ${card.bobot}%</span>
                  <span class="trello-src-badge" style="background:${srcStyle.bg};color:${srcStyle.fg};">${srcStyle.icon} ${esc(card.sourceTag)}</span>
                </div>
                <div class="trello-card-title">${esc(card.title)}</div>
                <div class="trello-card-kpi-sub">${esc(card.kpiLabel)}</div>
                <div class="trello-prog-row">
                  <div class="progress-track" style="height:5px;flex:1;">
                    <div class="progress-fill" style="width:${mPct}%;background:${mPct >= 80 ? "#059669" : mPct >= 50 ? "#0F766E" : "#D97706"};"></div>
                  </div>
                  <span class="mono" style="font-size:11px;font-weight:700;color:#334155;">${mReal}/${mTgt} (${mPct}%)</span>
                </div>
                ${photoHtml}
                ${actionHtml}
              </div>
            `;
          }).join("");

      return `
        <div class="trello-col">
          <div class="trello-col-head" style="border-top-color:${col.accent};">
            <div>
              <div class="trello-col-title">${col.icon} ${col.title} <span class="trello-col-cnt">${cards.length}</span></div>
              <div class="muted-sm">${col.subtitle}</div>
            </div>
            <div class="mono" style="font-size:11px;font-weight:800;color:${col.accent};">${colMonthlyReal}/${colMonthlyTgt}</div>
          </div>
          <div class="trello-col-body">${cardsHtml}</div>
        </div>
      `;
    }).join("");

    containerEl.innerHTML = `
      ${memberPickerHtml}

      <!-- Trello Board Header -->
      <div class="trello-board-header">
        <div>
          <div style="font-weight:800;font-size:15.5px;color:#fff;">🗂️ ${esc(memberBase.name)} — Trello Jobdesc Board</div>
          <div style="font-size:12px;color:rgba(255,255,255,0.85);">
            ${esc(memberBase.bidang)} • ${formatMonthId(monthId)} • ${activeDayNums.size}/${daysInMonth} hari terisi
          </div>
        </div>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          ${admin && memberId === "syam" ? `
            <button type="button" class="trello-hdr-btn no-print" onclick="app.openKpiWaImportModal()">💬 Impor WA Koordinasi</button>
          ` : ""}
          ${admin ? `
            <button type="button" class="trello-hdr-btn no-print" onclick="app.openKpiMemberLinkModal()">🔗 Gmail Tim</button>
          ` : ""}
          <div class="trello-score-badge">
            <span style="font-size:10px;opacity:0.85;">SCORE KPI</span>
            <strong class="mono" style="font-size:17px;">${totalScore.toFixed(1).replace(".", ",")}</strong>
          </div>
        </div>
      </div>

      <!-- Date Controls & Calendar Strip -->
      <div class="kpi-date-bar no-print">
        <button type="button" class="btn-sm" onclick="app.shiftKpiChecklistDate(-1)">◀</button>
        <input type="date" class="select-input" style="width:auto;font-weight:700;" value="${isoDate}" onchange="app.setKpiChecklistDate(this.value)" />
        <button type="button" class="btn-sm" onclick="app.shiftKpiChecklistDate(1)">▶</button>
        ${todayInMonth ? `<button type="button" class="btn-sm" onclick="app.setKpiChecklistDate('${getState().todayIso}')">Hari Ini</button>` : ""}
        <span class="muted-sm" style="margin-left:auto;">Klik angka tanggal untuk mengisi / melihat hari tsb</span>
      </div>
      <div class="kpi-day-strip no-print">${dayPillsHtml}</div>

      ${editable ? `
        <div class="kpi-save-strip no-print ${kpi.dirty ? "dirty" : ""}">
          <div>
            ${kpi.dirty
              ? `<strong>⚠️ Ada perubahan belum disimpan</strong> untuk tanggal <strong>${isoDate}</strong>`
              : `✅ Tersinkron ke Cloud Firestore • Tanggal aktif: <strong>${isoDate}</strong>`}
          </div>
          <button type="button" id="btnSaveKpiChecklist" class="btn-primary" style="padding:8px 14px;font-size:12.5px;" onclick="app.saveKpiChecklistToCloud()" ${kpi.saving ? "disabled" : ""}>
            ${kpi.saving ? "Menyimpan..." : "☁️ Simpan Board Hari Ini"}
          </button>
        </div>
      ` : ""}

      <!-- 3-Column Trello Canvas -->
      <div class="trello-canvas">${columnsHtml}</div>
    `;
  }

  // ==================== INTERACTIONS ====================
  function selectMember(memberId) {
    if (kpi.dirty && !confirm("Ada perubahan yang belum disimpan. Pindah anggota tanpa menyimpan?")) return;
    getState().selectedKpiMemberId = memberId;
    kpi.draftKey = "";
    kpi.draftDayMap = null;
    kpi.dirty = false;
    onKpiChanged();
  }

  function setDate(isoDate) {
    if (!isoDate || isoDate.length !== 10) return;
    if (kpi.dirty && !confirm("Ada perubahan yang belum disimpan. Pindah tanggal tanpa menyimpan?")) return;
    const targetMonth = isoDate.slice(0, 7);
    if (targetMonth !== getState().selectedRakerMonth) {
      getState().selectedRakerMonth = targetMonth;
    }
    kpi.selectedDate = isoDate;
    kpi.draftKey = "";
    kpi.draftDayMap = null;
    kpi.dirty = false;
    onKpiChanged();
  }

  function shiftDate(delta) {
    const mId = getState().selectedRakerMonth;
    setDate(shiftIsoDate(ensureDateInMonth(mId), delta, mId));
  }

  function toggleCardExpand(cardId) {
    if (kpi.expandedCards.has(cardId)) kpi.expandedCards.delete(cardId);
    else kpi.expandedCards.add(cardId);
    onKpiChanged();
  }

  function toggleTask(taskId) {
    if (!kpi.draftDayMap) return;
    const cur = Number(kpi.draftDayMap[taskId]) || 0;
    kpi.draftDayMap[taskId] = cur > 0 ? 0 : 1;
    kpi.dirty = true;
    onKpiChanged();
  }

  function stepTask(taskId, delta) {
    if (!kpi.draftDayMap) return;
    const cur = Number(kpi.draftDayMap[taskId]) || 0;
    kpi.draftDayMap[taskId] = Math.max(0, Math.min(999, cur + delta));
    kpi.dirty = true;
    onKpiChanged();
  }

  function setTaskValue(taskId, val) {
    if (!kpi.draftDayMap) return;
    kpi.draftDayMap[taskId] = Math.max(0, Math.min(999, Math.round(Number(val) || 0)));
    kpi.dirty = true;
    onKpiChanged();
  }

  function fillCardToday(memberId, cardId, fillFull) {
    if (!kpi.draftDayMap) return;
    const tasks = (KPI_TASKS_BY_MEMBER[memberId] || []).filter(tk => tk.cardGroup === cardId || tk.id === cardId);
    for (const tk of tasks) {
      kpi.draftDayMap[tk.id] = fillFull ? (tk.dailyMax || 1) : 0;
    }
    kpi.dirty = true;
    onKpiChanged();
  }

  async function saveChecklistToCloud() {
    const mId = getState().selectedRakerMonth;
    const baseTeam = createDefaultKpiTeam();
    const memberId = getActiveMemberIdForChecklist(baseTeam);
    if (!canEditMemberChecklist(memberId)) {
      showToast("⚠️ Anda hanya dapat menyimpan board KPI milik sendiri");
      return;
    }
    const isoDate = ensureDateInMonth(mId);
    const dayMap = loadDayDraftIfNeeded(mId, memberId, isoDate);
    const logId = `${mId}_${memberId}`;

    kpi.saving = true;
    onKpiChanged();

    try {
      const existing = kpi.logsMap[logId] || { entries: {} };
      const nextEntries = { ...(existing.entries || {}) };
      const cleanDay = {};
      for (const [tid, v] of Object.entries(dayMap)) {
        const n = Math.max(0, Math.round(Number(v) || 0));
        if (n > 0) cleanDay[tid] = n;
      }
      if (Object.keys(cleanDay).length > 0) nextEntries[isoDate] = cleanDay;
      else delete nextEntries[isoDate];

      await setDoc(doc(db, "kpiLogs", logId), {
        id: logId,
        monthId: mId,
        memberId,
        entries: nextEntries,
        notes: existing.notes || "",
        updatedAt: new Date().toISOString(),
        updatedBy: getState().profile.email
      });
      kpi.dirty = false;
      showToast(`✅ Trello Board KPI tanggal ${isoDate} tersimpan ke Cloud!`);
    } catch (err) {
      console.error("Save KPI checklist error:", err);
      showToast("❌ Gagal menyimpan: " + err.message);
    } finally {
      kpi.saving = false;
      onKpiChanged();
    }
  }

  // ==================== MODAL: IMPOR WA KOORDINASI (KPI 1.1) ====================
  function openWaImportModal() {
    if (!isAdmin()) return;
    document.getElementById("kwaRawText").value = "";
    document.getElementById("kwaFileInput").value = "";
    document.getElementById("kwaMonthFilter").value = getState().selectedRakerMonth;
    kpi.waPreviewResult = null;
    renderWaImportPreview();
    document.getElementById("modalKpiWaImport").classList.remove("hidden");
  }

  function handleWaFileSelect(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      document.getElementById("kwaRawText").value = String(reader.result || "");
      previewWaImport();
    };
    reader.readAsText(file);
  }

  function previewWaImport() {
    const raw = document.getElementById("kwaRawText").value || "";
    const monthFilter = (document.getElementById("kwaMonthFilter").value || "").trim();
    kpi.waPreviewResult = parseWaKoordinasiForKpi(raw, monthFilter);
    renderWaImportPreview();
  }

  function renderWaImportPreview() {
    const box = document.getElementById("kwaPreviewBox");
    const btn = document.getElementById("btnCommitKwaImport");
    if (!box || !btn) return;

    const res = kpi.waPreviewResult;
    if (!res || res.days.length === 0) {
      box.className = "wi-preview-box empty";
      box.innerHTML = "Upload file <code>.txt</code> Export Chat WA grup <strong>Koordinasi Jobdesc Griya Sehat</strong> atau paste pesan <em>Jobdesc Griya Sehat</em> / <em>Konfirmasi Pengembalian HP Amal Sholeh</em>.";
      btn.disabled = true;
      return;
    }

    box.className = "wi-preview-box";
    box.innerHTML = `
      <div style="font-weight:700;margin-bottom:6px;">
        ✅ Terbaca ${res.days.length} tanggal: <strong>${res.totalJobdescDays} hari Jobdesc &amp; Pembinaan</strong> + <strong>${res.totalHpAttendanceCount} catatan kehadiran HP</strong>
      </div>
      <div class="table-scroll" style="max-height:220px;overflow-y:auto;">
        <table class="raker-table" style="min-width:420px;font-size:11.5px;">
          <thead>
            <tr><th>Tanggal</th><th>Jobdesc &amp; Pembinaan</th><th>Kehadiran HP</th></tr>
          </thead>
          <tbody>
            ${res.days.map(d => `
              <tr>
                <td class="mono" style="white-space:nowrap;">${d.date}</td>
                <td>${d.hasJobdesc ? "✅ Briefing (+1) &amp; Bina (+1)" : "—"}</td>
                <td>${d.hpCount > 0 ? `<strong>+${d.hpCount} org</strong> (${esc(d.hpPresentNames.join(", "))})` : "—"}</td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    `;
    btn.disabled = false;
  }

  async function commitWaImportToCloud() {
    if (!isAdmin() || !kpi.waPreviewResult || kpi.waPreviewResult.days.length === 0) return;
    const btn = document.getElementById("btnCommitKwaImport");
    btn.disabled = true;

    try {
      // Group parsed days by monthId
      const byMonth = new Map();
      for (const d of kpi.waPreviewResult.days) {
        const mId = d.date.slice(0, 7);
        if (!byMonth.has(mId)) byMonth.set(mId, []);
        byMonth.get(mId).push(d);
      }

      const nowIso = new Date().toISOString();
      const email = getState().profile.email;

      for (const [mId, dayList] of byMonth.entries()) {
        const logId = `${mId}_syam`;
        const existing = kpi.logsMap[logId] || { entries: {} };
        const nextEntries = { ...(existing.entries || {}) };
        for (const d of dayList) {
          nextEntries[d.date] = { ...(nextEntries[d.date] || {}), ...d.updates };
        }
        await setDoc(doc(db, "kpiLogs", logId), {
          id: logId,
          monthId: mId,
          memberId: "syam",
          entries: nextEntries,
          notes: existing.notes || "",
          updatedAt: nowIso,
          updatedBy: email
        });
      }

      kpi.draftKey = "";
      kpi.draftDayMap = null;
      kpi.dirty = false;
      closeModal("modalKpiWaImport");
      showToast(`✅ ${kpi.waPreviewResult.days.length} hari WA Koordinasi berhasil masuk ke KPI Syam!`);
    } catch (err) {
      console.error("Commit KPI WA import error:", err);
      showToast("❌ Gagal mengimpor WA Koordinasi: " + err.message);
    } finally {
      btn.disabled = false;
    }
  }

  // ==================== MODAL: UPLOAD FOTO BUKTI KEILMUAN / KEGIATAN ====================
  function openPhotoModal(memberId, taskId, title) {
    if (!canEditMemberChecklist(memberId)) return;
    kpi.photoTarget = { memberId, taskId, title };
    kpi.photoDataUrl = "";

    document.getElementById("kpModalSub").textContent = title;
    document.getElementById("kpDate").value = ensureDateInMonth(getState().selectedRakerMonth);
    document.getElementById("kpTitle").value = "";
    document.getElementById("kpFileInput").value = "";
    document.getElementById("kpPhotoPreviewWrap").classList.add("hidden");

    const baseTeam = createDefaultKpiTeam();
    document.getElementById("kpParticipantsWrap").innerHTML = baseTeam.map(m => `
      <label class="kp-part-chip">
        <input type="checkbox" value="${esc(m.name.split(" ")[0])}" ${m.id === memberId ? "checked" : ""} />
        <span>${esc(m.name.split(" ")[0])}</span>
      </label>
    `).join("");

    document.getElementById("modalKpiPhoto").classList.remove("hidden");
  }

  async function handlePhotoFileSelect(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFileToDataUrl(file, 720, 0.72);
      kpi.photoDataUrl = dataUrl;
      document.getElementById("kpPhotoPreviewImg").src = dataUrl;
      document.getElementById("kpPhotoPreviewWrap").classList.remove("hidden");
    } catch (err) {
      showToast("❌ " + err.message);
    }
  }

  async function submitPhotoEvidence(e) {
    e.preventDefault();
    if (!kpi.photoTarget) return;
    const { memberId, taskId } = kpi.photoTarget;
    if (!canEditMemberChecklist(memberId)) return;

    const date = document.getElementById("kpDate").value;
    const title = document.getElementById("kpTitle").value.trim().slice(0, 200);
    const participants = Array.from(document.querySelectorAll("#kpParticipantsWrap input:checked")).map(i => i.value);

    if (taskId === "syam-1.1-4" && participants.length < 2) {
      showToast("⚠️ Minimal 2 orang peserta wajib dipilih agar Pengembangan Keilmuan terkualifikasi!");
      return;
    }
    if (participants.length < 1) {
      showToast("⚠️ Pilih minimal 1 peserta kegiatan");
      return;
    }
    if (!kpi.photoDataUrl) {
      showToast("⚠️ Pilih foto bukti kegiatan terlebih dahulu");
      return;
    }

    const btn = document.getElementById("btnSaveKpiPhoto");
    btn.disabled = true;
    const monthId = date.slice(0, 7);
    const evId = `ev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const nowIso = new Date().toISOString();
    const userEmail = getState().profile.email;

    try {
      // 1. Save compressed photo evidence doc
      await setDoc(doc(db, "kpiEvidence", evId), {
        id: evId,
        monthId,
        memberId,
        taskId,
        date,
        title,
        participants,
        photoDataUrl: kpi.photoDataUrl,
        createdBy: userEmail,
        updatedAt: nowIso,
        updatedBy: userEmail
      });

      // 2. Automatically mark task as done (+1) on that date in /kpiLogs/{monthId}_{memberId}
      const logId = `${monthId}_${memberId}`;
      const existing = kpi.logsMap[logId] || { entries: {} };
      const nextEntries = { ...(existing.entries || {}) };
      const curDay = { ...(nextEntries[date] || {}) };
      curDay[taskId] = Math.max(1, (Number(curDay[taskId]) || 0) + (taskId === "syam-1.1-4" ? 0 : 1));
      if (taskId === "syam-1.1-4") curDay[taskId] = 1;
      nextEntries[date] = curDay;

      await setDoc(doc(db, "kpiLogs", logId), {
        id: logId,
        monthId,
        memberId,
        entries: nextEntries,
        notes: existing.notes || "",
        updatedAt: nowIso,
        updatedBy: userEmail
      });

      kpi.draftKey = "";
      kpi.draftDayMap = null;
      kpi.dirty = false;
      closeModal("modalKpiPhoto");
      showToast(`✅ Foto bukti "${title}" (${participants.length} org) tersimpan & KPI otomatis tercentang!`);
    } catch (err) {
      console.error("Save photo evidence error:", err);
      showToast("❌ Gagal mengunggah bukti foto: " + err.message);
    } finally {
      btn.disabled = false;
    }
  }

  function previewEvidencePhoto(evId) {
    const ev = kpi.evidenceList.find(x => x.id === evId);
    if (!ev || !ev.photoDataUrl) return;
    if (!/^data:image\/(jpeg|jpg|png|webp);base64,/i.test(String(ev.photoDataUrl))) {
      showToast("⚠️ Format foto bukti tidak valid.");
      return;
    }
    const w = window.open("", "_blank", "noopener,noreferrer");
    if (!w) return;
    w.document.title = ev.title || "Foto Bukti KPI";
    w.document.body.style.cssText = "margin:0;background:#0F172A;color:#fff;font-family:sans-serif;text-align:center;padding:16px;";
    const h3 = w.document.createElement("h3");
    h3.textContent = ev.title || "Foto Bukti";
    const p = w.document.createElement("p");
    p.textContent = `${ev.date || ""} • Peserta: ${(ev.participants || []).join(", ")}`;
    const img = w.document.createElement("img");
    img.src = ev.photoDataUrl;
    img.alt = ev.title || "Foto Bukti";
    img.style.cssText = "max-width:100%;border-radius:12px;";
    w.document.body.append(h3, p, img);
  }

  // ==================== ADMIN MODAL: HUBUNGKAN GMAIL TIM ====================
  function openMemberLinkModal() {
    if (!isAdmin()) return;
    const baseTeam = createDefaultKpiTeam();
    const users = getState().allowedUsers || [];
    const dl = document.getElementById("kpiAllowedEmailsList");
    if (dl) {
      dl.innerHTML = users.map(u => `<option value="${esc(u.email)}">${esc(u.name)} (${esc(u.role)})</option>`).join("");
    }
    const wrap = document.getElementById("kpiMemberLinkRows");
    if (wrap) {
      wrap.innerHTML = baseTeam.map(m => {
        const curEmail = getMemberLinkedEmail(m.id);
        return `
          <div class="kpi-edit-item">
            <div style="font-weight:700;font-size:13px;margin-bottom:4px;">${esc(m.name)} <span class="muted-sm">(${esc(m.bidang)})</span></div>
            <input type="email" list="kpiAllowedEmailsList" id="kml_${m.id}" value="${esc(curEmail)}" placeholder="contoh: petugas@gmail.com" style="width:100%;" />
          </div>
        `;
      }).join("");
    }
    document.getElementById("modalKpiMemberLink").classList.remove("hidden");
  }

  async function saveMemberLinksToCloud(e) {
    e.preventDefault();
    if (!isAdmin()) return;
    const btn = document.getElementById("btnSaveKpiMemberLinks");
    btn.disabled = true;
    const baseTeam = createDefaultKpiTeam();
    const nowIso = new Date().toISOString();
    const adminEmail = getState().profile.email;

    try {
      for (const m of baseTeam) {
        const inp = document.getElementById(`kml_${m.id}`);
        const emailVal = (inp?.value || "").trim().toLowerCase().slice(0, 120);
        const existing = kpi.membersMap[m.id] || {};
        await setDoc(doc(db, "kpiMembers", m.id), {
          id: m.id,
          name: m.name,
          bidang: m.bidang,
          email: emailVal,
          customTargets: existing.customTargets || {},
          updatedAt: nowIso,
          updatedBy: adminEmail
        });
      }
      closeModal("modalKpiMemberLink");
      showToast("✅ Pemetaan Gmail Tim KPI berhasil disimpan ke Cloud!");
    } catch (err) {
      console.error("Save kpiMembers error:", err);
      showToast("❌ Gagal menyimpan Gmail tim: " + err.message);
    } finally {
      btn.disabled = false;
    }
  }

  return {
    startListeners,
    cleanup,
    enrichKpiTeamWithLiveLogs,
    renderChecklistPanel: renderTrelloBoard,
    selectMember,
    setDate,
    shiftDate,
    toggleCardExpand,
    toggleTask,
    stepTask,
    setTaskValue,
    fillCardToday,
    saveChecklistToCloud,
    openWaImportModal,
    handleWaFileSelect,
    previewWaImport,
    commitWaImportToCloud,
    openPhotoModal,
    handlePhotoFileSelect,
    submitPhotoEvidence,
    previewEvidencePhoto,
    openMemberLinkModal,
    saveMemberLinksToCloud,
    getOwnLinkedMemberId
  };
}
