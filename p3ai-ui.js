// ===============================================================
// GSM Workspace — Modul Organisasi P3AI Kalimantan Barat
// Cashflow Monitor + Pondasi Keanggotaan (~300) & Jobdesc 14 Kab/Kota
// ===============================================================

import { formatRpFinance, formatDateShortTable, safeCsvCell } from "./finance.js?v=66";

export const P3AI_KALBAR_REGIONS = [
  "DPD Prov. Kalbar / Dinkes",
  "Kota Pontianak",
  "Kab. Kubu Raya",
  "Kab. Mempawah",
  "Kota Singkawang",
  "Kab. Sambas",
  "Kab. Bengkayang",
  "Kab. Landak",
  "Kab. Sanggau",
  "Kab. Sekadau",
  "Kab. Sintang",
  "Kab. Melawi",
  "Kab. Kapuas Hulu",
  "Kab. Ketapang",
  "Kab. Kayong Utara"
];

export const P3AI_INCOME_CATS = [
  "Uang Kehadiran / Dinkes",
  "Perpanjangan / Daftar KTA",
  "Iuran Anggota",
  "Pelatihan / Sertifikasi",
  "Infaq / Donasi / Sponsor",
  "Pemasukan Lainnya"
];

export const P3AI_EXPENSE_CATS = [
  "Operasional DPD / DPC",
  "Administrasi & KTA",
  "Kegiatan / Baksos / Pelatihan",
  "Transport & Akomodasi",
  "Konsumsi Rapat / Kegiatan",
  "Pengeluaran Lainnya"
];

export const P3AI_INITIAL_SEED = [
  {
    id: "p3ai-seed-01",
    date: "2026-12-08",
    monthId: "2026-12",
    flowType: "masuk",
    category: "Uang Kehadiran / Dinkes",
    daerah: "DPD Prov. Kalbar / Dinkes",
    description: "Uang Kehadiran Yankestrad di Dinkes Provinsi Kalbar",
    amount: 340000,
    hasNota: true,
    note: "Agenda Yankestrad — Dinkes Provinsi Kalimantan Barat"
  },
  {
    id: "p3ai-seed-02",
    date: "2026-12-08",
    monthId: "2026-12",
    flowType: "masuk",
    category: "Perpanjangan / Daftar KTA",
    daerah: "Kab. Sintang",
    description: "Perpanjangan KTA P3AI Daerah Sintang (Helwen Liony)",
    amount: 215500,
    hasNota: true,
    note: "Anggota DPC Sintang — Helwen Liony"
  }
];

function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function slugId(prefix) {
  const rand = Math.random().toString(36).slice(2, 7);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

function formatMonthLabel(monthId) {
  if (!monthId || monthId === "ALL") return "Semua Periode";
  if (monthId.length !== 7) return monthId;
  const months = [
    "Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember"
  ];
  const [y, m] = monthId.split("-").map(Number);
  return `${months[m - 1] || m} ${y}`;
}

export function createP3aiController(deps) {
  const {
    db, collection, doc, setDoc, deleteDoc, onSnapshot,
    getState, isAdmin, showToast, closeModal, writeAuditLog
  } = deps;

  function isP3aiViewer() {
    const role = getState().profile?.role;
    return role === "admin" || role === "pimpinan";
  }

  const p3 = {
    subTab: "cashflow",      // 'cashflow' | 'anggota' | 'jobdesc'
    cashflow: [],            // Live from /p3aiCashflow
    selectedMonth: "ALL",    // 'ALL' | 'YYYY-MM'
    filterFlow: "semua",     // 'semua' | 'masuk' | 'keluar'
    filterDaerah: "semua",
    searchQuery: "",
    editingTxId: null,
    unsubCashflow: null
  };

  function cleanup() {
    if (typeof p3.unsubCashflow === "function") {
      p3.unsubCashflow();
      p3.unsubCashflow = null;
    }
  }

  function startListeners() {
    cleanup();
    if (!isP3aiViewer()) {
      p3.cashflow = [];
      return;
    }
    p3.unsubCashflow = onSnapshot(
      collection(db, "p3aiCashflow"),
      (snap) => {
        p3.cashflow = snap.docs
          .map(d => ({ ...d.data(), id: d.id }))
          .sort((a, b) => (b.date || "").localeCompare(a.date || "") || (a.id || "").localeCompare(b.id || ""));
        if (getState().currentTab === "p3ai") render();
      },
      (err) => console.error("P3AI cashflow listener error:", err)
    );
  }

  function getAvailableMonths() {
    const set = new Set([getState().todayIso.slice(0, 7)]);
    p3.cashflow.forEach(t => {
      const m = t.monthId || (t.date || "").slice(0, 7);
      if (m && m.length === 7) set.add(m);
    });
    return ["ALL", ...Array.from(set).sort().reverse()];
  }

  function getFilteredRows() {
    let rows = [...p3.cashflow];
    if (p3.selectedMonth !== "ALL") {
      rows = rows.filter(r => (r.monthId || (r.date || "").slice(0, 7)) === p3.selectedMonth);
    }
    if (p3.filterFlow !== "semua") {
      rows = rows.filter(r => r.flowType === p3.filterFlow);
    }
    if (p3.filterDaerah !== "semua") {
      rows = rows.filter(r => r.daerah === p3.filterDaerah);
    }
    if (p3.searchQuery) {
      const q = p3.searchQuery.toLowerCase();
      rows = rows.filter(r =>
        (r.description || "").toLowerCase().includes(q) ||
        (r.category || "").toLowerCase().includes(q) ||
        (r.daerah || "").toLowerCase().includes(q) ||
        (r.note || "").toLowerCase().includes(q)
      );
    }
    // Chronological order for accounting clarity (oldest -> newest)
    rows.sort((a, b) => (a.date || "").localeCompare(b.date || "") || (a.id || "").localeCompare(b.id || ""));
    return rows;
  }

  function computeSummary(rows) {
    let totalMasuk = 0;
    let totalKeluar = 0;
    let countMasuk = 0;
    let countKeluar = 0;
    let notaCount = 0;
    const byCat = new Map();
    const byDaerah = new Map();

    rows.forEach(r => {
      const amt = Number(r.amount) || 0;
      if (r.flowType === "masuk") {
        totalMasuk += amt;
        countMasuk += 1;
      } else {
        totalKeluar += amt;
        countKeluar += 1;
      }
      if (r.hasNota) notaCount += 1;

      const cKey = `${r.flowType}|${r.category || "Lainnya"}`;
      if (!byCat.has(cKey)) {
        byCat.set(cKey, { flowType: r.flowType, category: r.category || "Lainnya", total: 0, count: 0 });
      }
      const cRec = byCat.get(cKey);
      cRec.total += amt;
      cRec.count += 1;

      const dKey = r.daerah || "DPD Prov. Kalbar / Dinkes";
      if (!byDaerah.has(dKey)) byDaerah.set(dKey, { daerah: dKey, masuk: 0, keluar: 0, count: 0 });
      const dRec = byDaerah.get(dKey);
      if (r.flowType === "masuk") dRec.masuk += amt;
      else dRec.keluar += amt;
      dRec.count += 1;
    });

    return {
      totalMasuk,
      totalKeluar,
      saldo: totalMasuk - totalKeluar,
      countMasuk,
      countKeluar,
      totalCount: rows.length,
      notaCount,
      byCat: Array.from(byCat.values()).sort((a, b) => b.total - a.total),
      byDaerah: Array.from(byDaerah.values()).sort((a, b) => (b.masuk + b.keluar) - (a.masuk + a.keluar))
    };
  }

  function render() {
    const admin = isAdmin();
    const canView = isP3aiViewer();
    const cfPanel = document.getElementById("p3aiPanelCashflow");
    if (!canView && cfPanel) {
      cfPanel.innerHTML = `<div class="card-block"><div class="empty-state" style="padding:28px 16px;">🔒 <strong>Cashflow Organisasi P3AI Kalbar</strong> hanya dapat diakses oleh akun <strong>Admin</strong> dan <strong>Pengawas / Pimpinan</strong>.</div></div>`;
      document.getElementById("btnP3aiAddTx")?.classList.add("hidden");
      return;
    }

    // Update sub-tab active buttons & panels
    document.querySelectorAll(".p3ai-subtab-btn").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.p3tab === p3.subTab);
    });
    document.getElementById("p3aiPanelCashflow")?.classList.toggle("hidden", p3.subTab !== "cashflow");
    document.getElementById("p3aiPanelAnggota")?.classList.toggle("hidden", p3.subTab !== "anggota");
    document.getElementById("p3aiPanelJobdesc")?.classList.toggle("hidden", p3.subTab !== "jobdesc");

    // Admin add button visibility
    document.getElementById("btnP3aiAddTx")?.classList.toggle("hidden", !admin);

    // Month selector
    const mSel = document.getElementById("p3aiMonthSelect");
    if (mSel) {
      const months = getAvailableMonths();
      if (!months.includes(p3.selectedMonth)) p3.selectedMonth = "ALL";
      mSel.innerHTML = months.map(m =>
        `<option value="${m}" ${m === p3.selectedMonth ? "selected" : ""}>${m === "ALL" ? "📅 Semua Periode" : formatMonthLabel(m)}</option>`
      ).join("");
    }

    // Region filter selector
    const dSel = document.getElementById("p3aiDaerahFilter");
    if (dSel) {
      const present = Array.from(new Set([...P3AI_KALBAR_REGIONS, ...p3.cashflow.map(x => x.daerah).filter(Boolean)]));
      dSel.innerHTML = `<option value="semua">🗺️ Semua Daerah Kalbar</option>` +
        present.map(d => `<option value="${esc(d)}" ${d === p3.filterDaerah ? "selected" : ""}>${esc(d)}</option>`).join("");
    }

    renderCashflowPanel(admin);
    renderRoadmapPanels();
  }

  function renderCashflowPanel(admin) {
    // Summary for selected period (ignoring flow/search filter so top KPI cards reflect full period Kas)
    const periodRows = p3.selectedMonth === "ALL"
      ? p3.cashflow
      : p3.cashflow.filter(r => (r.monthId || (r.date || "").slice(0, 7)) === p3.selectedMonth);
    const periodSum = computeSummary(periodRows);
    const rows = getFilteredRows();
    const filtSum = computeSummary(rows);

    const kpiEl = document.getElementById("p3aiSummaryCards");
    if (kpiEl) {
      const saldoColor = periodSum.saldo >= 0 ? "#059669" : "#DC2626";
      kpiEl.innerHTML = `
        <div class="fin-stat-card accent-emerald">
          <div class="fin-stat-lbl">💰 Saldo Kas P3AI Kalbar</div>
          <div class="fin-stat-val mono" style="color:${saldoColor};">${formatRpFinance(periodSum.saldo)}</div>
          <div class="fin-stat-sub">${esc(formatMonthLabel(p3.selectedMonth))} • ${periodSum.totalCount} transaksi</div>
        </div>
        <div class="fin-stat-card accent-teal">
          <div class="fin-stat-lbl">📈 Total Pemasukan</div>
          <div class="fin-stat-val mono" style="color:#059669;">${formatRpFinance(periodSum.totalMasuk)}</div>
          <div class="fin-stat-sub">${periodSum.countMasuk} transaksi masuk</div>
        </div>
        <div class="fin-stat-card accent-rose">
          <div class="fin-stat-lbl">📉 Total Pengeluaran</div>
          <div class="fin-stat-val mono" style="color:#DC2626;">${formatRpFinance(periodSum.totalKeluar)}</div>
          <div class="fin-stat-sub">${periodSum.countKeluar} transaksi keluar</div>
        </div>
        <div class="fin-stat-card accent-sky">
          <div class="fin-stat-lbl">🧾 Kelengkapan Bukti / Nota</div>
          <div class="fin-stat-val mono" style="color:#0284C7;">${periodSum.notaCount}/${periodSum.totalCount}</div>
          <div class="fin-stat-sub">${periodSum.byDaerah.length} daerah/unit tercatat</div>
        </div>
      `;
    }

    // Category breakdown chips
    const catEl = document.getElementById("p3aiCatBreakdown");
    if (catEl) {
      if (periodSum.byCat.length === 0) {
        catEl.innerHTML = `<div class="muted-sm">Belum ada catatan cashflow P3AI pada periode ini.</div>`;
      } else {
        catEl.innerHTML = periodSum.byCat.map(c => `
          <div class="fin-pos-chip ${c.flowType === "keluar" ? "p3ai-chip-out" : "p3ai-chip-in"}">
            <span class="fin-pos-name">${c.flowType === "masuk" ? "📈" : "📉"} ${esc(c.category)} (${c.count})</span>
            <span class="fin-pos-val mono">${formatRpFinance(c.total)}</span>
          </div>
        `).join("");
      }
    }

    // Flow filter chips
    const fltBar = document.getElementById("p3aiFlowFilterBar");
    if (fltBar) {
      fltBar.innerHTML = `
        <button type="button" class="chip ${p3.filterFlow === "semua" ? "active" : ""}" onclick="app.setP3aiFlowFilter('semua')">Semua (${periodSum.totalCount})</button>
        <button type="button" class="chip ${p3.filterFlow === "masuk" ? "active" : ""}" onclick="app.setP3aiFlowFilter('masuk')">📈 Pemasukan (${periodSum.countMasuk})</button>
        <button type="button" class="chip ${p3.filterFlow === "keluar" ? "active" : ""}" onclick="app.setP3aiFlowFilter('keluar')">📉 Pengeluaran (${periodSum.countKeluar})</button>
      `;
    }

    const badgeEl = document.getElementById("p3aiTxCountBadge");
    if (badgeEl) badgeEl.textContent = `${rows.length} transaksi • Saldo ${formatRpFinance(filtSum.saldo)}`;

    // Transaction Table
    const wrap = document.getElementById("p3aiCashflowTableWrap");
    if (!wrap) return;

    if (rows.length === 0) {
      const seedHint = admin && p3.cashflow.length === 0
        ? `<div style="margin-top:10px;"><button type="button" class="btn-primary" onclick="app.seedP3aiInitialData()">☁️ Muat Data Awal Cashflow P3AI</button></div>`
        : "";
      wrap.innerHTML = `<div class="empty-state" style="padding:24px;">Belum ada transaksi cashflow P3AI yang sesuai filter.${seedHint}</div>`;
      return;
    }

    let runningSaldo = 0;
    wrap.innerHTML = `
      <div class="table-scroll">
        <table class="raker-table fin-table">
          <thead>
            <tr>
              <th>No</th>
              <th>Tanggal</th>
              <th>Tipe</th>
              <th>Daerah &amp; Kategori</th>
              <th>Keterangan</th>
              <th style="text-align:center;">Nota</th>
              <th class="num-col">Nominal</th>
              <th class="num-col">Saldo</th>
              ${admin ? `<th class="no-print" style="text-align:center;">Aksi</th>` : ""}
            </tr>
          </thead>
          <tbody>
            ${rows.map((r, i) => {
              const amt = Number(r.amount) || 0;
              runningSaldo += r.flowType === "masuk" ? amt : -amt;
              const isIn = r.flowType === "masuk";
              return `
                <tr>
                  <td class="mono">${i + 1}</td>
                  <td style="white-space:nowrap;">${formatDateShortTable(r.date)}</td>
                  <td style="white-space:nowrap;">
                    <span class="p3ai-flow-pill ${isIn ? "is-in" : "is-out"}">${isIn ? "📈 Masuk" : "📉 Keluar"}</span>
                  </td>
                  <td>
                    <div style="font-weight:700;font-size:12px;">${esc(r.daerah)}</div>
                    <div class="muted-sm">${esc(r.category)}</div>
                  </td>
                  <td>
                    <strong>${esc(r.description)}</strong>
                    ${r.note ? `<div class="muted-sm">${esc(r.note)}</div>` : ""}
                  </td>
                  <td style="text-align:center;">
                    ${admin
                      ? `<button class="nota-toggle-btn ${r.hasNota ? "checked" : ""}" onclick="app.toggleP3aiNota('${esc(r.id)}')" title="Ubah status nota">${r.hasNota ? "☑️ Ada" : "⬜ Belum"}</button>`
                      : `<span>${r.hasNota ? "☑️" : "⬜"}</span>`}
                  </td>
                  <td class="num-col mono" style="font-weight:700;color:${isIn ? "#059669" : "#DC2626"};">
                    ${isIn ? "+" : "−"} ${formatRpFinance(amt)}
                  </td>
                  <td class="num-col mono" style="font-weight:700;">${formatRpFinance(runningSaldo)}</td>
                  ${admin ? `
                    <td class="no-print" style="white-space:nowrap;text-align:center;">
                      <button class="btn-icon-sm" title="Edit" onclick="app.openP3aiTxModal('${esc(r.id)}')">✏️</button>
                      <button class="btn-icon-sm" title="Hapus" onclick="app.deleteP3aiTx('${esc(r.id)}')">🗑️</button>
                    </td>
                  ` : ""}
                </tr>
              `;
            }).join("")}
            <tr class="fin-total-row">
              <td colspan="6"><strong>TOTAL (${rows.length} transaksi • Masuk ${formatRpFinance(filtSum.totalMasuk)} · Keluar ${formatRpFinance(filtSum.totalKeluar)})</strong></td>
              <td class="num-col mono"><strong>${formatRpFinance(filtSum.saldo)}</strong></td>
              <td class="num-col mono"><strong>${formatRpFinance(runningSaldo)}</strong></td>
              ${admin ? `<td class="no-print"></td>` : ""}
            </tr>
          </tbody>
        </table>
      </div>
    `;
  }

  function renderRoadmapPanels() {
    const regEl = document.getElementById("p3aiRegionsGrid");
    if (regEl && !regEl.dataset.rendered) {
      const kabKota = P3AI_KALBAR_REGIONS.filter(r => !r.startsWith("DPD"));
      regEl.innerHTML = kabKota.map((r, idx) => `
        <div class="p3ai-region-chip">
          <span class="p3ai-region-idx">${idx + 1}</span>
          <span>${esc(r)}</span>
        </div>
      `).join("");
      regEl.dataset.rendered = "1";
    }
  }

  // ==================== MODAL: TAMBAH / EDIT TRANSAKSI CASHFLOW P3AI ====================
  function populateCategoryOptions(flowType, selectedVal = "") {
    const sel = document.getElementById("p3Category");
    if (!sel) return;
    const list = flowType === "keluar" ? P3AI_EXPENSE_CATS : P3AI_INCOME_CATS;
    sel.innerHTML = list.map(c => `<option value="${esc(c)}" ${c === selectedVal ? "selected" : ""}>${esc(c)}</option>`).join("");
  }

  function openTxModal(editId = null) {
    if (!isAdmin()) return;
    p3.editingTxId = editId || null;
    const existing = editId ? p3.cashflow.find(t => t.id === editId) : null;
    const flow = existing ? existing.flowType : "masuk";

    document.getElementById("p3ModalTitle").textContent = existing ? "✏️ Edit Cashflow P3AI" : "➕ Input Cashflow P3AI Kalbar";
    document.getElementById("p3FlowType").value = flow;
    document.getElementById("p3Date").value = existing ? existing.date : getState().todayIso;
    document.getElementById("p3Amount").value = existing ? String(existing.amount) : "";
    document.getElementById("p3Desc").value = existing ? existing.description : "";
    document.getElementById("p3HasNota").checked = existing ? Boolean(existing.hasNota) : true;
    document.getElementById("p3Note").value = existing ? (existing.note || "") : "";

    populateCategoryOptions(flow, existing?.category || "");

    const dSel = document.getElementById("p3Daerah");
    if (dSel) {
      dSel.innerHTML = P3AI_KALBAR_REGIONS.map(r =>
        `<option value="${esc(r)}" ${(existing?.daerah || P3AI_KALBAR_REGIONS[0]) === r ? "selected" : ""}>${esc(r)}</option>`
      ).join("");
    }

    document.getElementById("modalP3aiTx").classList.remove("hidden");
  }

  function onFlowTypeChange() {
    const flow = document.getElementById("p3FlowType")?.value || "masuk";
    populateCategoryOptions(flow);
  }

  async function submitTx(e) {
    e.preventDefault();
    if (!isAdmin()) return;
    const btn = document.getElementById("btnSaveP3aiTx");
    btn.disabled = true;

    try {
      const flowType = document.getElementById("p3FlowType").value;
      const date = document.getElementById("p3Date").value;
      const category = document.getElementById("p3Category").value.trim().slice(0, 80);
      const daerah = document.getElementById("p3Daerah").value.trim().slice(0, 80);
      const description = document.getElementById("p3Desc").value.trim().slice(0, 240);
      const amount = Number(document.getElementById("p3Amount").value);
      const hasNota = Boolean(document.getElementById("p3HasNota").checked);
      const note = document.getElementById("p3Note").value.trim().slice(0, 300);

      if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !description || !Number.isFinite(amount) || amount < 0) {
        showToast("⚠️ Lengkapi tanggal, keterangan, dan nominal (>= 0)!");
        return;
      }

      const existing = p3.editingTxId ? p3.cashflow.find(t => t.id === p3.editingTxId) : null;
      const txId = existing ? existing.id : slugId("p3ai");
      const userEmail = getState().profile.email;

      const payload = {
        id: txId,
        date,
        monthId: date.slice(0, 7),
        flowType,
        category,
        daerah,
        description,
        amount,
        hasNota,
        note,
        createdBy: existing?.createdBy || userEmail,
        updatedAt: new Date().toISOString(),
        updatedBy: userEmail
      };

      await setDoc(doc(db, "p3aiCashflow", txId), payload);
      if (typeof writeAuditLog === "function" && existing) {
        writeAuditLog({
          entity: "p3ai",
          docId: txId,
          action: "update",
          summary: `Ubah kas P3AI ${description} (${date}): ${formatRpFinance(amount)}`,
          before: { description: existing.description, amount: existing.amount, flowType: existing.flowType, daerah: existing.daerah },
          after: { description, amount, flowType, daerah }
        });
      }
      closeModal("modalP3aiTx");
      showToast(existing ? "✅ Cashflow P3AI diperbarui!" : "✅ Transaksi Cashflow P3AI tersimpan ke Cloud!");
    } catch (err) {
      console.error("Save P3AI tx error:", err);
      showToast("❌ Gagal menyimpan: " + err.message);
    } finally {
      btn.disabled = false;
    }
  }

  async function toggleNota(txId) {
    if (!isAdmin()) return;
    const existing = p3.cashflow.find(t => t.id === txId);
    if (!existing) return;
    try {
      const userEmail = getState().profile.email;
      await setDoc(doc(db, "p3aiCashflow", txId), {
        id: existing.id,
        date: existing.date,
        monthId: existing.monthId || existing.date.slice(0, 7),
        flowType: existing.flowType,
        category: existing.category,
        daerah: existing.daerah,
        description: existing.description,
        amount: Number(existing.amount) || 0,
        hasNota: !existing.hasNota,
        note: existing.note || "",
        createdBy: existing.createdBy || userEmail,
        updatedAt: new Date().toISOString(),
        updatedBy: userEmail
      });
      showToast(!existing.hasNota ? "☑️ Nota ditandai ADA" : "⬜ Nota ditandai BELUM ADA");
    } catch (err) {
      showToast("❌ Gagal ubah status nota: " + err.message);
    }
  }

  async function deleteTx(txId) {
    if (!isAdmin()) return;
    if (!confirm("Hapus transaksi Cashflow P3AI ini dari Cloud?")) return;
    const existing = p3.cashflow.find(t => t.id === txId);
    try {
      await deleteDoc(doc(db, "p3aiCashflow", txId));
      if (typeof writeAuditLog === "function") {
        writeAuditLog({
          entity: "p3ai",
          docId: txId,
          action: "delete",
          summary: `Hapus kas P3AI ${existing?.description || txId} (${existing?.date || "-"})`,
          before: existing ? { description: existing.description, date: existing.date, amount: existing.amount, flowType: existing.flowType } : null,
          after: null
        });
      }
      showToast("🗑️ Transaksi P3AI dihapus");
    } catch (err) {
      showToast("❌ Gagal menghapus: " + err.message);
    }
  }

  async function seedInitialData() {
    if (!isAdmin()) return;
    try {
      const userEmail = getState().profile.email;
      const nowIso = new Date().toISOString();
      for (const item of P3AI_INITIAL_SEED) {
        await setDoc(doc(db, "p3aiCashflow", item.id), {
          ...item,
          createdBy: userEmail,
          updatedAt: nowIso,
          updatedBy: userEmail
        });
      }
      showToast("✅ 2 data awal Cashflow P3AI tersimpan ke Cloud!");
    } catch (err) {
      showToast("❌ Gagal memuat data awal: " + err.message);
    }
  }

  // ==================== EXPORT WA, CSV & PRINT PDF ====================
  function copyWaReport() {
    const rows = getFilteredRows();
    const sum = computeSummary(rows);
    const periodLbl = formatMonthLabel(p3.selectedMonth);
    const lines = [
      `*LAPORAN CASHFLOW P3AI KALIMANTAN BARAT*`,
      `Periode: ${periodLbl}`,
      ""
    ];
    const masukRows = rows.filter(r => r.flowType === "masuk");
    const keluarRows = rows.filter(r => r.flowType === "keluar");

    if (masukRows.length) {
      lines.push(`*📈 PEMASUKAN (${formatRpFinance(sum.totalMasuk)})*`);
      masukRows.forEach((r, i) => {
        lines.push(`${i + 1}. ${r.description} — ${formatRpFinance(r.amount)} (${r.daerah})`);
      });
      lines.push("");
    }
    if (keluarRows.length) {
      lines.push(`*📉 PENGELUARAN (${formatRpFinance(sum.totalKeluar)})*`);
      keluarRows.forEach((r, i) => {
        lines.push(`${i + 1}. ${r.description} — ${formatRpFinance(r.amount)} (${r.daerah})`);
      });
      lines.push("");
    }
    lines.push(`*💰 SALDO KAS P3AI: ${formatRpFinance(sum.saldo)}*`);
    const txt = lines.join("\n");

    navigator.clipboard.writeText(txt)
      .then(() => showToast("📋 Laporan Cashflow P3AI siap dikirim ke WA!"))
      .catch(() => {
        const ta = document.createElement("textarea");
        ta.value = txt;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        ta.remove();
        showToast("📋 Laporan Cashflow P3AI siap dikirim ke WA!");
      });
  }

  function exportCsv() {
    const rows = getFilteredRows();
    const sum = computeSummary(rows);
    const csvEsc = safeCsvCell;
    const lines = [
      [`LAPORAN CASHFLOW P3AI KALIMANTAN BARAT — ${formatMonthLabel(p3.selectedMonth).toUpperCase()}`].map(csvEsc).join(","),
      "",
      ["RINGKASAN KAS P3AI", "NOMINAL (Rp)"].map(csvEsc).join(","),
      ["Total Pemasukan", sum.totalMasuk].map(csvEsc).join(","),
      ["Total Pengeluaran", sum.totalKeluar].map(csvEsc).join(","),
      ["Saldo Kas P3AI", sum.saldo].map(csvEsc).join(","),
      "",
      ["No", "Tanggal", "Tipe", "Daerah", "Kategori", "Keterangan", "Nota", "Nominal", "Catatan"].map(csvEsc).join(",")
    ];
    rows.forEach((r, i) => {
      lines.push([
        i + 1, r.date, r.flowType === "masuk" ? "Pemasukan" : "Pengeluaran",
        r.daerah, r.category, r.description, r.hasNota ? "YA" : "BELUM", r.amount, r.note || ""
      ].map(csvEsc).join(","));
    });
    const csv = "\uFEFF" + lines.join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `Cashflow-P3AI-Kalbar-${p3.selectedMonth}.csv`;
    a.click();
    showToast("📊 Excel Cashflow P3AI diunduh!");
  }

  function printPdf() {
    const titleEl = document.getElementById("printP3aiTitle");
    if (titleEl) {
      titleEl.textContent = `LAPORAN CASHFLOW P3AI KALIMANTAN BARAT — ${formatMonthLabel(p3.selectedMonth).toUpperCase()}`;
    }
    document.body.classList.remove("printing-finance");
    document.body.classList.add("printing-p3ai");
    const cleanupPrint = () => {
      document.body.classList.remove("printing-p3ai");
    };
    window.addEventListener("afterprint", cleanupPrint, { once: true });
    window.print();
    setTimeout(cleanupPrint, 2500);
  }

  return {
    startListeners,
    cleanup,
    render,
    setSubTab: (t) => { p3.subTab = t; render(); },
    selectMonth: (m) => { p3.selectedMonth = m || "ALL"; render(); },
    setFlowFilter: (f) => { p3.filterFlow = f || "semua"; render(); },
    setDaerahFilter: (d) => { p3.filterDaerah = d || "semua"; render(); },
    setSearch: (q) => { p3.searchQuery = (q || "").trim(); render(); },
    openTxModal,
    onFlowTypeChange,
    submitTx,
    toggleNota,
    deleteTx,
    seedInitialData,
    copyWaReport,
    exportCsv,
    printPdf
  };
}
