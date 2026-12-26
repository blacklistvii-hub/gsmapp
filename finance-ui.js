// ===============================================================
// GSM Care — Finance GSM UI Controller & Cloud Firestore Sync
// ===============================================================

import {
  TELEGRAM_POSITIONS,
  DEFAULT_DAILY_TARGET,
  BHP_EXPENSE_PRESETS,
  OPR_EXPENSE_PRESETS,
  OPR_SUBCATEGORIES
} from "./finance-catalog.js?v=67";
import {
  formatRpFinance,
  formatDateLongId,
  formatDateShortTable,
  mergeCatalogWithOverrides,
  computeMonthlyFinanceSummary,
  classifyOprSubCategory,
  buildCashflowSlideText,
  buildTelegramDailyReport,
  parseTelegramFinanceText,
  buildFinanceCsv,
  parseRakerFinanceWorkbook
} from "./finance.js?v=84";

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
  if (/^\d{4}-ALL$/.test(String(monthId || ""))) {
    return `Setahun ${String(monthId).slice(0, 4)} (Jan–Des)`;
  }
  if (!monthId || monthId.length !== 7) return monthId || "-";
  const months = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
  const [y, m] = monthId.split("-").map(Number);
  return `${months[m - 1] || m} ${y}`;
}

export function createFinanceController(deps) {
  const {
    db, collection, doc, setDoc, deleteDoc, onSnapshot, writeBatch,
    getState, isAdmin, canWriteClinical, showToast, closeModal, writeAuditLog
  } = deps;

  const fin = {
    catalogDocs: [],   // Raw overrides from /financeCatalog
    catalog: mergeCatalogWithOverrides([]),
    sales: [],         // Live from /financeSales
    expenses: [],      // Live from /financeExpenses
    selectedMonth: getState().todayIso.slice(0, 7),
    subTab: "sales",   // 'sales' | 'jasa_bhp' | 'operasional'
    oprCatFilter: "semua", // 'semua' | 'operasional' | 'pengobatan' | 'konsumsi'
    filterDate: "",
    searchQuery: "",
    telegramPreviewRows: [],
    telegramReportsMeta: [],
    excelImportPlan: null,
    excelImportFileName: "",
    catalogFilter: "all",
    catalogSearch: "",
    editingSaleId: null,
    editingExpenseId: null,
    editingCatalogId: null,
    savingCatalog: false,
    omzetManuallyEdited: false,
    subCatManuallyEdited: false,
    unsubCatalog: null,
    unsubSales: null,
    unsubExpenses: null
  };

  function isFinanceViewer() {
    const role = getState().profile?.role;
    return role === "admin" || role === "pimpinan";
  }

  function getDefaultDateForSelectedMonth() {
    const today = getState().todayIso;
    if (!fin.selectedMonth || /^\d{4}-ALL$/.test(fin.selectedMonth) || fin.selectedMonth === today.slice(0, 7)) return today;
    const [y, m] = fin.selectedMonth.split("-").map(Number);
    if (!y || !m) return today;
    const lastDay = new Date(y, m, 0).getDate();
    return `${fin.selectedMonth}-${String(lastDay).padStart(2, "0")}`;
  }

  function cleanup() {
    [fin.unsubCatalog, fin.unsubSales, fin.unsubExpenses].forEach(fn => {
      if (typeof fn === "function") fn();
    });
    fin.unsubCatalog = fin.unsubSales = fin.unsubExpenses = null;
  }

  function startListeners() {
    cleanup();

    // 1. Master Legenda Catalog Overrides (all authorized users can read)
    fin.unsubCatalog = onSnapshot(
      collection(db, "financeCatalog"),
      (snap) => {
        fin.catalogDocs = snap.docs.map(d => ({ ...d.data(), id: d.id }));
        fin.catalog = mergeCatalogWithOverrides(fin.catalogDocs);
        if (getState().currentTab === "finance") render();
        const catModal = document.getElementById("modalFinanceCatalog");
        if (catModal && !catModal.classList.contains("hidden")) renderCatalogModalList();
      },
      (err) => console.error("Finance catalog listener error:", err)
    );

    // 2. Sales / Pemasukan Harian (all authorized users can read; UI hides modal/profit for petugas)
    fin.unsubSales = onSnapshot(
      collection(db, "financeSales"),
      (snap) => {
        fin.sales = snap.docs
          .map(d => ({ ...d.data(), id: d.id }))
          .sort((a, b) => (b.date || "").localeCompare(a.date || "") || (b.id || "").localeCompare(a.id || ""));
        if (getState().currentTab === "finance") render();
      },
      (err) => console.error("Finance sales listener error:", err)
    );

    // 3. Expenses (Admin & Pimpinan ONLY — Firestore rules enforce this!)
    if (isFinanceViewer()) {
      fin.unsubExpenses = onSnapshot(
        collection(db, "financeExpenses"),
        (snap) => {
          fin.expenses = snap.docs
            .map(d => ({ ...d.data(), id: d.id }))
            .sort((a, b) => (b.date || "").localeCompare(a.date || "") || (b.id || "").localeCompare(a.id || ""));
          if (getState().currentTab === "finance") render();
        },
        (err) => console.error("Finance expenses listener error:", err)
      );
    } else {
      fin.expenses = [];
    }
  }

  function getAvailableMonths() {
    const set = new Set([getState().todayIso.slice(0, 7), "2026-12", "2026-11", "2026-10"]);
    const years = new Set([getState().todayIso.slice(0, 4), "2026"]);
    fin.sales.forEach(s => {
      const m = s.monthId || (s.date || "").slice(0, 7);
      if (m && m.length === 7) { set.add(m); years.add(m.slice(0, 4)); }
    });
    fin.expenses.forEach(e => {
      const m = e.monthId || (e.date || "").slice(0, 7);
      if (m && m.length === 7) { set.add(m); years.add(m.slice(0, 4)); }
    });
    const sortedMonths = Array.from(set).sort((a, b) => b.localeCompare(a));
    const yearAllOpts = Array.from(years).sort((a, b) => b.localeCompare(a)).map(y => `${y}-ALL`);
    return [...yearAllOpts, ...sortedMonths];
  }

  function selectMonth(monthId) {
    fin.selectedMonth = monthId;
    fin.filterDate = "";
    render();
  }

  function setSubTab(tab) {
    if (!isFinanceViewer() && tab !== "sales") return;
    fin.subTab = tab;
    render();
  }

  function setFilterDate(val) {
    fin.filterDate = val || "";
    render();
  }

  function setSearchQuery(val) {
    fin.searchQuery = (val || "").trim();
    render();
  }

  // ==================== MAIN FINANCE VIEW RENDER ====================
  function render() {
    const view = document.getElementById("view-finance");
    if (!view) return;

    const viewer = isFinanceViewer();
    const admin = isAdmin();
    const writer = canWriteClinical();

    // Update Month Picker
    const monthSel = document.getElementById("finMonthSelect");
    const months = getAvailableMonths();
    if (!months.includes(fin.selectedMonth)) fin.selectedMonth = months[0];
    if (monthSel) {
      monthSel.innerHTML = months.map(m =>
        `<option value="${m}" ${m === fin.selectedMonth ? "selected" : ""}>${formatMonthLabel(m)}</option>`
      ).join("");
    }

    // Update Print Header
    const printTitle = document.getElementById("printFinanceTitle");
    const printMeta = document.getElementById("printFinanceMeta");
    if (printTitle) printTitle.textContent = `LAPORAN KEUANGAN GRIYA SEHAT MARYAM — ${formatMonthLabel(fin.selectedMonth).toUpperCase()}`;
    if (printMeta) printMeta.textContent = `Dicetak dari GSM Workspace Cloud • ${formatDateLongId(getState().todayIso)} • Oleh ${getState().profile?.name || "-"}`;

    // Role visibility for action buttons
    const show = (id, cond) => { const el = document.getElementById(id); if (el) el.classList.toggle("hidden", !cond); };
    show("btnFinAddSale", writer);
    show("btnFinPasteTg", writer);
    show("btnFinCopyTg", writer);
    show("btnFinImportExcel", admin);
    show("btnFinCatalog", admin);
    show("btnFinPrintDash", viewer);
    show("btnFinCsvDash", viewer);
    show("btnFinPrint", viewer);
    show("btnFinCsv", viewer);
    show("finSalesExportBtns", viewer);
    show("finJasaExportBtns", viewer);
    show("finOprExportBtns", viewer);
    show("finExecutiveSection", viewer);
    show("finPetugasNotice", !viewer);
    show("finTabJasaBtn", viewer);
    show("finTabOprBtn", viewer);

    const isYearAll = /^\d{4}-ALL$/.test(fin.selectedMonth);
    const yrPrefix = isYearAll ? `${fin.selectedMonth.slice(0, 4)}-` : "";
    const monthSales = fin.sales.filter(s => {
      const m = s.monthId || (s.date || "").slice(0, 7);
      return isYearAll ? m.startsWith(yrPrefix) : m === fin.selectedMonth;
    });
    const monthExpenses = fin.expenses.filter(e => {
      const m = e.monthId || (e.date || "").slice(0, 7);
      return isYearAll ? m.startsWith(yrPrefix) : m === fin.selectedMonth;
    });
    const summary = computeMonthlyFinanceSummary(monthSales, monthExpenses, fin.selectedMonth);

    // Render Executive Summary & Bagi Hasil 1/3 (Admin & Pimpinan only)
    if (viewer) {
      renderExecutiveSummary(summary);
    }

    // Sub-tab active state
    document.querySelectorAll(".fin-subtab-btn").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.fintab === fin.subTab);
    });
    document.getElementById("finPanelSales")?.classList.toggle("hidden", fin.subTab !== "sales");
    document.getElementById("finPanelJasa")?.classList.toggle("hidden", !viewer || fin.subTab !== "jasa_bhp");
    document.getElementById("finPanelOpr")?.classList.toggle("hidden", !viewer || fin.subTab !== "operasional");

    renderSalesPanel(monthSales, summary, viewer, admin);
    if (viewer) {
      renderJasaPanel(summary, admin);
      renderOprPanel(summary, admin);
    }
  }

  function renderExecutiveSummary(s) {
    const kpiEl = document.getElementById("finSummaryCards");
    if (kpiEl) {
      kpiEl.innerHTML = `
        <div class="fin-stat-card fin-stat-omzet">
          <div class="fin-stat-label">Total Omzet</div>
          <div class="fin-stat-val mono">${formatRpFinance(s.totalOmzet)}</div>
          <div class="fin-stat-sub">${s.salesCount} transaksi • ${s.totalQtyJasa} jasa, ${s.totalQtyProduk} produk</div>
        </div>
        <div class="fin-stat-card fin-stat-jasa">
          <div class="fin-stat-label">Total Modal Jasa</div>
          <div class="fin-stat-val mono">${formatRpFinance(s.totalModalJasa)}</div>
          <div class="fin-stat-sub">Terpakai BHP: ${formatRpFinance(s.pengeluaranJasa)} • Sisa: <strong>${formatRpFinance(s.sisaModalJasa)}</strong></div>
        </div>
        <div class="fin-stat-card fin-stat-produk">
          <div class="fin-stat-label">Total Modal Produk</div>
          <div class="fin-stat-val mono">${formatRpFinance(s.totalModalProduk)}</div>
          <div class="fin-stat-sub">Termasuk strip/paket GCU</div>
        </div>
      `;
    }

    const splitEl = document.getElementById("finProfitSplitCard");
    if (splitEl) {
      const netColor = s.profitBersih >= 0 ? "#ECFDF5" : "#FEF2F2";
      splitEl.innerHTML = `
        <div class="fin-split-head">
          <div>
            <div class="fin-split-eyebrow">PROFIT BERSIH &amp; PEMBAGIAN 3 PIHAK (${formatMonthLabel(fin.selectedMonth).toUpperCase()})</div>
            <div class="fin-split-net mono">${formatRpFinance(s.profitBersih)}</div>
            <div class="fin-split-formula">
              Profit Kotor (${formatRpFinance(s.profitKotor)}) − Pengeluaran Operasional (${formatRpFinance(s.pengeluaranOperasional)})
            </div>
          </div>
          <div class="fin-split-pill" style="background:${netColor};color:${s.profitBersih >= 0 ? "#065F46" : "#991B1B"};">
            ${s.profitBersih >= 0 ? "✅ Siap Bagi 3" : "⚠️ Defisit Operasional"}
          </div>
        </div>
        <div class="fin-split-grid">
          <div class="fin-split-box">
            <div class="fin-split-role">🏥 1/3 Pengelola</div>
            <div class="fin-split-amt mono">${formatRpFinance(s.bagiPengelola)}</div>
          </div>
          <div class="fin-split-box">
            <div class="fin-split-role">🏪 1/3 Koperasi</div>
            <div class="fin-split-amt mono">${formatRpFinance(s.bagiKoperasi)}</div>
          </div>
          <div class="fin-split-box">
            <div class="fin-split-role">🕌 1/3 Pondok</div>
            <div class="fin-split-amt mono">${formatRpFinance(s.bagiPondok)}</div>
          </div>
        </div>
      `;
    }
  }

  function renderSalesPanel(monthSales, summary, viewer, admin) {
    // 8-Pos Telegram Summary Strip
    const posStrip = document.getElementById("finPosBreakdown");
    if (posStrip) {
      const nonZero = summary.byPos.filter(p => p.omzet > 0);
      if (nonZero.length === 0) {
        posStrip.innerHTML = `<div class="muted-sm">Belum ada transaksi di bulan ${formatMonthLabel(fin.selectedMonth)}. Klik <strong>+ Input Harian</strong> atau <strong>📥 Paste Telegram</strong> untuk mulai mencatat.</div>`;
      } else {
        posStrip.innerHTML = nonZero.map(p => `
          <div class="fin-pos-chip">
            <span class="fin-pos-name">${p.pos}. ${esc(p.label)}</span>
            <span class="fin-pos-val mono">${formatRpFinance(p.omzet)}</span>
          </div>
        `).join("");
      }
    }

    // Filter rows
    let rows = [...monthSales];
    if (fin.filterDate) {
      rows = rows.filter(r => r.date === fin.filterDate);
    }
    if (fin.searchQuery) {
      const q = fin.searchQuery.toLowerCase();
      rows = rows.filter(r =>
        (r.itemName || "").toLowerCase().includes(q) ||
        (r.category || "").toLowerCase().includes(q) ||
        (r.note || "").toLowerCase().includes(q) ||
        (r.date || "").includes(q)
      );
    }

    // Sort ascending by date for formal spreadsheet clarity (latest first on mobile? User's sheet is chronological!)
    rows.sort((a, b) => (a.date || "").localeCompare(b.date || "") || (a.id || "").localeCompare(b.id || ""));

    const countBadge = document.getElementById("finSalesCountBadge");
    if (countBadge) {
      const fOmzet = rows.reduce((acc, r) => acc + (Number(r.omzet) || 0), 0);
      countBadge.textContent = `${rows.length} baris • ${formatRpFinance(fOmzet)}`;
    }

    const wrap = document.getElementById("finSalesTableWrap");
    if (!wrap) return;

    if (rows.length === 0) {
      wrap.innerHTML = `<div class="empty-state" style="padding:24px;">Belum ada data penjualan yang cocok pada periode ini.</div>`;
      return;
    }

    const totOmzet = rows.reduce((a, r) => a + (Number(r.omzet) || 0), 0);
    const totQty = rows.reduce((a, r) => a + (Number(r.qty) || 0), 0);
    const totModal = rows.reduce((a, r) => a + (Number(r.totalModal) || 0), 0);
    const totGross = rows.reduce((a, r) => a + (Number(r.profitKotor) || 0), 0);

    wrap.innerHTML = `
      <div class="table-scroll">
        <table class="raker-table fin-table">
          <thead>
            <tr>
              <th>No</th>
              <th>Tanggal</th>
              <th>Kategori</th>
              <th>Produk / Jasa</th>
              <th class="num-col">Omzet</th>
              <th class="num-col">Jml</th>
              ${viewer ? `<th class="num-col">Modal</th><th class="num-col">Total Modal</th><th class="num-col">Profit Kotor</th>` : ""}
              ${admin ? `<th class="no-print" style="text-align:center;">Aksi</th>` : ""}
            </tr>
          </thead>
          <tbody>
            ${rows.map((r, i) => `
              <tr>
                <td class="mono">${i + 1}</td>
                <td style="white-space:nowrap;">${formatDateShortTable(r.date)}</td>
                <td><span class="fin-cat-pill ${r.category === "Jasa" ? "cat-jasa" : "cat-produk"}">${esc(r.category)}</span></td>
                <td>
                  <strong>${esc(r.itemName)}</strong>
                  ${r.note ? `<div class="muted-sm">${esc(r.note)}</div>` : ""}
                </td>
                <td class="num-col mono">${formatRpFinance(r.omzet)}</td>
                <td class="num-col mono">${r.qty}</td>
                ${viewer ? `
                  <td class="num-col mono fin-modal-col">${formatRpFinance(r.modalUnit)}</td>
                  <td class="num-col mono fin-modal-col">${formatRpFinance(r.totalModal)}</td>
                  <td class="num-col mono fin-profit-col" style="color:${(r.profitKotor || 0) < 0 ? "#DC2626" : "#065F46"};font-weight:700;">${formatRpFinance(r.profitKotor)}</td>
                ` : ""}
                ${admin ? `
                  <td class="no-print" style="white-space:nowrap;text-align:center;">
                    <button class="btn-icon-sm" title="Edit" onclick="app.openFinanceSaleModal('${esc(r.id)}')">✏️</button>
                    <button class="btn-icon-sm" title="Hapus" onclick="app.deleteFinanceSale('${esc(r.id)}')">🗑️</button>
                  </td>
                ` : ""}
              </tr>
            `).join("")}
            <tr class="fin-total-row">
              <td colspan="4"><strong>TOTAL (${rows.length} transaksi)</strong></td>
              <td class="num-col mono"><strong>${formatRpFinance(totOmzet)}</strong></td>
              <td class="num-col mono"><strong>${totQty}</strong></td>
              ${viewer ? `
                <td></td>
                <td class="num-col mono"><strong>${formatRpFinance(totModal)}</strong></td>
                <td class="num-col mono"><strong>${formatRpFinance(totGross)}</strong></td>
              ` : ""}
              ${admin ? `<td class="no-print"></td>` : ""}
            </tr>
          </tbody>
        </table>
      </div>
    `;
  }

  function renderJasaPanel(summary, admin) {
    const sumEl = document.getElementById("finJasaSummaryBox");
    if (sumEl) {
      sumEl.innerHTML = `
        <div class="fin-ledger-row"><span>Modal Jasa (dari Penjualan Terapi)</span><strong class="mono">${formatRpFinance(summary.totalModalJasa)}</strong></div>
        <div class="fin-ledger-row"><span>Pengeluaran Modal Jasa &amp; BHP (${summary.jasaExpenses.length} item)</span><strong class="mono" style="color:#DC2626;">− ${formatRpFinance(summary.pengeluaranJasa)}</strong></div>
        <div class="fin-ledger-row fin-ledger-total jasa-tint">
          <span>Sisa Saldo Modal Jasa</span>
          <strong class="mono">${formatRpFinance(summary.sisaModalJasa)}</strong>
        </div>
      `;
    }

    const addBtn = document.getElementById("btnAddExpJasa");
    if (addBtn) addBtn.classList.toggle("hidden", !admin);

    renderExpenseTable("finJasaTableWrap", summary.jasaExpenses, summary.pengeluaranJasa, admin, "jasa_bhp");
  }

  function renderOprPanel(summary, admin) {
    const cf = summary.cashflowGroups || {};
    const monthLbl = formatMonthLabel(fin.selectedMonth);

    // Render Slide-Ready 3-Column Cashflow GSM Board (Operasional | Pengobatan | Konsumsi)
    const cfBoard = document.getElementById("finCashflowBoard");
    if (cfBoard) {
      const cols = [cf.operasional, cf.pengobatan, cf.konsumsi].filter(Boolean);
      cfBoard.innerHTML = `
        <div class="fin-cf-head">
          <div>
            <div class="fin-cf-eyebrow">SLIDE RAKER BULANAN • CASHFLOW PENGELUARAN</div>
            <div class="fin-cf-title">Cashflow GSM <span>${esc(monthLbl)}</span></div>
          </div>
          <div class="no-print" style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
            <button type="button" class="btn-sm" onclick="app.copyFinanceCashflowText()" title="Salin teks 3 kolom untuk ditempel ke PPT/Canva">📋 Salin Teks PPT</button>
            <button type="button" class="btn-sm btn-print-sec" onclick="app.printFinancePdf('cashflow')" title="Cetak PDF khusus Slide 3 Kolom Cashflow">🖨️ PDF Slide Cashflow</button>
          </div>
        </div>
        <div class="fin-cf-grid">
          ${cols.map(col => `
            <div class="fin-cf-col is-${col.key}">
              <div class="fin-cf-pill">
                <div class="fin-cf-pill-title">${col.icon} ${esc(col.short)}</div>
                <div class="fin-cf-pill-amt mono">${formatRpFinance(col.total)}</div>
              </div>
              <div class="fin-cf-meta">${col.items.length} transaksi</div>
              <ul class="fin-cf-list">
                ${col.items.length
                  ? col.items.map(it => `
                      <li class="fin-cf-item" ${admin ? `onclick="app.openFinanceExpenseModal('operasional','${esc(it.id)}')" title="Klik untuk edit item"` : ""}>
                        <span class="fin-cf-bullet">•</span>
                        <span class="fin-cf-desc">${esc(it.description)}${it.note ? ` <span class="fin-cf-note">(${esc(it.note)})</span>` : ""}</span>
                        <span class="fin-cf-item-amt mono">${formatRpFinance(it.amount)}</span>
                      </li>
                    `).join("")
                  : `<li class="fin-cf-empty">Belum ada transaksi di kategori ${esc(col.label)}.</li>`
                }
              </ul>
            </div>
          `).join("")}
        </div>
      `;
    }

    const sumEl = document.getElementById("finOprSummaryBox");
    if (sumEl) {
      sumEl.innerHTML = `
        <div class="fin-ledger-row"><span>Profit Kotor Penjualan</span><strong class="mono">${formatRpFinance(summary.profitKotor)}</strong></div>
        <div class="fin-ledger-row">
          <span>Total Pengeluaran (${summary.oprExpenses.length} item: Operasional ${formatRpFinance(cf.operasional?.total || 0)} · Pengobatan ${formatRpFinance(cf.pengobatan?.total || 0)} · Konsumsi ${formatRpFinance(cf.konsumsi?.total || 0)})</span>
          <strong class="mono" style="color:#DC2626;">− ${formatRpFinance(summary.pengeluaranOperasional)}</strong>
        </div>
        <div class="fin-ledger-row fin-ledger-total opr-tint">
          <span>Profit Bersih (→ Bagi 3: Pengelola ${formatRpFinance(summary.bagiPengelola)} · Koperasi ${formatRpFinance(summary.bagiKoperasi)} · Pondok ${formatRpFinance(summary.bagiPondok)}${summary.bagiSelisihPembulatan ? ` · pas 100%` : ""})</span>
          <strong class="mono">${formatRpFinance(summary.profitBersih)}</strong>
        </div>
      `;
    }

    const addBtn = document.getElementById("btnAddExpOpr");
    if (addBtn) addBtn.classList.toggle("hidden", !admin);

    // Filter chips above detailed Operasional table
    const fltBar = document.getElementById("finOprCatFilterBar");
    const flt = fin.oprCatFilter || "semua";
    if (fltBar) {
      fltBar.innerHTML = `
        <button type="button" class="chip ${flt === "semua" ? "active" : ""}" onclick="app.setFinanceOprCatFilter('semua')">Semua (${summary.oprExpenses.length})</button>
        <button type="button" class="chip ${flt === "operasional" ? "active" : ""}" onclick="app.setFinanceOprCatFilter('operasional')">⚙️ Operasional (${cf.operasional?.items.length || 0})</button>
        <button type="button" class="chip ${flt === "pengobatan" ? "active" : ""}" onclick="app.setFinanceOprCatFilter('pengobatan')">💊 Pengobatan (${cf.pengobatan?.items.length || 0})</button>
        <button type="button" class="chip ${flt === "konsumsi" ? "active" : ""}" onclick="app.setFinanceOprCatFilter('konsumsi')">🍱 Konsumsi (${cf.konsumsi?.items.length || 0})</button>
      `;
    }

    const filteredOpr = flt === "semua"
      ? summary.oprExpenses
      : summary.oprExpenses.filter(e => classifyOprSubCategory(e) === flt);
    const filteredTotal = filteredOpr.reduce((acc, e) => acc + (Number(e.amount) || 0), 0);

    renderExpenseTable("finOprTableWrap", filteredOpr, filteredTotal, admin, "operasional");
  }

  function renderExpenseTable(containerId, items, totalAmount, admin, type) {
    const wrap = document.getElementById(containerId);
    if (!wrap) return;
    if (items.length === 0) {
      wrap.innerHTML = `<div class="empty-state" style="padding:20px;">Belum ada pengeluaran ${type === "jasa_bhp" ? "Modal Jasa & BHP" : "pada kategori ini"} di bulan ini.</div>`;
      return;
    }

    const isOpr = type === "operasional";
    const subMeta = {
      operasional: { label: "⚙️ Operasional", cls: "is-operasional" },
      pengobatan: { label: "💊 Pengobatan", cls: "is-pengobatan" },
      konsumsi: { label: "🍱 Konsumsi", cls: "is-konsumsi" }
    };

    wrap.innerHTML = `
      <div class="table-scroll">
        <table class="raker-table fin-table">
          <thead>
            <tr>
              <th>Tanggal</th>
              ${isOpr ? `<th>Cashflow</th>` : ""}
              <th>Keterangan</th>
              <th style="text-align:center;">Nota</th>
              <th class="num-col">Nominal</th>
              ${admin ? `<th class="no-print" style="text-align:center;">Aksi</th>` : ""}
            </tr>
          </thead>
          <tbody>
            ${items.map(e => {
              const sc = isOpr ? classifyOprSubCategory(e) : null;
              const sm = sc ? subMeta[sc] : null;
              return `
              <tr>
                <td style="white-space:nowrap;">${formatDateShortTable(e.date)}</td>
                ${isOpr ? `
                  <td style="white-space:nowrap;">
                    ${admin
                      ? `<button type="button" class="cf-subcat-btn ${sm.cls}" onclick="app.cycleFinanceExpenseSubCat('${esc(e.id)}')" title="Klik untuk ganti kategori (Operasional → Pengobatan → Konsumsi)">${sm.label}</button>`
                      : `<span class="cf-subcat-btn ${sm.cls}">${sm.label}</span>`}
                  </td>
                ` : ""}
                <td>
                  <strong>${esc(e.description)}</strong>
                  ${e.note ? `<div class="muted-sm">${esc(e.note)}</div>` : ""}
                </td>
                <td style="text-align:center;">
                  ${admin
                    ? `<button class="nota-toggle-btn ${e.hasNota ? "checked" : ""}" onclick="app.toggleFinanceExpenseNota('${esc(e.id)}')" title="Klik untuk ubah status Nota">${e.hasNota ? "☑️ Ada" : "⬜ Belum"}</button>`
                    : `<span>${e.hasNota ? "☑️" : "⬜"}</span>`}
                </td>
                <td class="num-col mono">${formatRpFinance(e.amount)}</td>
                ${admin ? `
                  <td class="no-print" style="white-space:nowrap;text-align:center;">
                    <button class="btn-icon-sm" title="Edit" onclick="app.openFinanceExpenseModal('${type}', '${esc(e.id)}')">✏️</button>
                    <button class="btn-icon-sm" title="Hapus" onclick="app.deleteFinanceExpense('${esc(e.id)}')">🗑️</button>
                  </td>
                ` : ""}
              </tr>
              `;
            }).join("")}
            <tr class="fin-total-row">
              <td colspan="${isOpr ? 4 : 3}"><strong>TOTAL (${items.filter(x => x.hasNota).length}/${items.length} nota lengkap)</strong></td>
              <td class="num-col mono"><strong>${formatRpFinance(totalAmount)}</strong></td>
              ${admin ? `<td class="no-print"></td>` : ""}
            </tr>
          </tbody>
        </table>
      </div>
    `;
  }

  // ==================== MODAL 1: INPUT / EDIT PENJUALAN HARIAN ====================
  function populateSaleItemDatalist() {
    const dl = document.getElementById("finItemDatalist");
    if (!dl) return;
    dl.innerHTML = fin.catalog
      .filter(c => c.active !== false)
      .map(c => `<option value="${esc(c.name)}">${esc(c.name)}${c.modal > 0 ? ` (Modal Rp${c.modal.toLocaleString("id-ID")})` : ""}</option>`)
      .join("");
  }

  function openSaleModal(editId = null) {
    if (!canWriteClinical()) return;
    if (editId && !isAdmin()) {
      showToast("⚠️ Hanya Admin yang dapat mengedit transaksi tersimpan");
      return;
    }
    populateSaleItemDatalist();
    fin.editingSaleId = editId || null;
    fin.omzetManuallyEdited = Boolean(editId);

    const existing = editId ? fin.sales.find(s => s.id === editId) : null;
    document.getElementById("fsModalTitle").textContent = existing ? "✏️ Edit Transaksi Penjualan" : "➕ Daily Input Finance GSM";
    document.getElementById("fsDate").value = existing ? existing.date : getDefaultDateForSelectedMonth();
    document.getElementById("fsItemName").value = existing ? existing.itemName : "";
    document.getElementById("fsCategory").value = existing ? existing.category : "Produk";
    document.getElementById("fsModalBucket").value = existing ? existing.modalBucket : "produk";
    document.getElementById("fsTelegramPos").value = existing ? String(existing.telegramPos || 3) : "3";
    document.getElementById("fsQty").value = existing ? String(existing.qty) : "1";
    document.getElementById("fsOmzet").value = existing ? String(existing.omzet) : "";
    document.getElementById("fsModalUnit").value = existing ? String(existing.modalUnit) : "0";
    document.getElementById("fsNote").value = existing ? (existing.note || "") : "";

    // Hide modal/profit fields for non-admin petugas (they still auto-fill from Legenda in background!)
    const adminFields = document.getElementById("fsAdminFields");
    if (adminFields) adminFields.classList.toggle("hidden", !isAdmin());

    updateSaleLivePreview();
    document.getElementById("modalFinanceSale").classList.remove("hidden");
  }

  function onSaleItemPicked() {
    const val = (document.getElementById("fsItemName").value || "").trim();
    const matched = fin.catalog.find(c => c.name.toLowerCase() === val.toLowerCase());
    if (matched) {
      document.getElementById("fsCategory").value = matched.category;
      document.getElementById("fsModalBucket").value = matched.modalBucket;
      document.getElementById("fsTelegramPos").value = String(matched.telegramPos || 3);
      document.getElementById("fsModalUnit").value = String(matched.modal || 0);
      const qty = Math.max(1, Number(document.getElementById("fsQty").value) || 1);
      if (!fin.omzetManuallyEdited && matched.sellPrice > 0) {
        document.getElementById("fsOmzet").value = String(matched.sellPrice * qty);
      }
    }
    updateSaleLivePreview();
  }

  function onSaleQtyChanged() {
    const val = (document.getElementById("fsItemName").value || "").trim();
    const matched = fin.catalog.find(c => c.name.toLowerCase() === val.toLowerCase());
    const qty = Math.max(1, Number(document.getElementById("fsQty").value) || 1);
    if (matched && matched.sellPrice > 0 && !fin.omzetManuallyEdited) {
      document.getElementById("fsOmzet").value = String(matched.sellPrice * qty);
    }
    updateSaleLivePreview();
  }

  function onSaleOmzetTyped() {
    fin.omzetManuallyEdited = true;
    updateSaleLivePreview();
  }

  function updateSaleLivePreview() {
    const box = document.getElementById("fsLiveCalc");
    if (!box) return;
    if (!isAdmin()) {
      box.classList.add("hidden");
      return;
    }
    box.classList.remove("hidden");
    const qty = Number(document.getElementById("fsQty").value) || 0;
    const omzet = Number(document.getElementById("fsOmzet").value) || 0;
    const modalUnit = Number(document.getElementById("fsModalUnit").value) || 0;
    const totalModal = qty * modalUnit;
    const profit = omzet - totalModal;
    const bucket = document.getElementById("fsModalBucket").value === "jasa" ? "Modal Jasa" : "Modal Produk";
    box.innerHTML = `
      <div><span>Total Modal (${bucket}):</span> <strong class="mono">${formatRpFinance(totalModal)}</strong></div>
      <div><span>Profit Kotor:</span> <strong class="mono" style="color:${profit < 0 ? "#DC2626" : "#059669"};">${formatRpFinance(profit)}</strong></div>
    `;
  }

  async function submitSale(e) {
    e.preventDefault();
    if (!canWriteClinical()) return;
    const btn = document.getElementById("btnSaveFinanceSale");
    btn.disabled = true;

    try {
      const date = document.getElementById("fsDate").value;
      const itemName = document.getElementById("fsItemName").value.trim().slice(0, 140);
      const category = document.getElementById("fsCategory").value;
      const modalBucket = document.getElementById("fsModalBucket").value;
      const telegramPos = parseInt(document.getElementById("fsTelegramPos").value, 10) || 3;
      const qty = Number(document.getElementById("fsQty").value);
      const omzet = Number(document.getElementById("fsOmzet").value);
      const modalUnit = Number(document.getElementById("fsModalUnit").value || 0);
      const note = document.getElementById("fsNote").value.trim().slice(0, 300);

      if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !itemName || !Number.isFinite(qty) || qty <= 0) {
        showToast("⚠️ Lengkapi tanggal, nama item, dan jumlah (> 0)!");
        return;
      }
      if (!Number.isFinite(omzet) || omzet < 0 || !Number.isFinite(modalUnit) || modalUnit < 0) {
        showToast("⚠️ Omzet dan Modal tidak boleh negatif atau kosong!");
        return;
      }

      const existing = fin.editingSaleId ? fin.sales.find(s => s.id === fin.editingSaleId) : null;
      const saleId = existing ? existing.id : slugId("sal");
      const totalModal = Math.round(qty * modalUnit);
      const profitKotor = Math.round(omzet - totalModal);
      const userEmail = getState().profile.email;

      const payload = {
        id: saleId,
        date,
        monthId: date.slice(0, 7),
        category,
        modalBucket,
        telegramPos,
        itemName,
        qty,
        omzet,
        modalUnit,
        totalModal,
        profitKotor,
        note,
        source: existing?.source || "manual",
        createdBy: existing?.createdBy || userEmail,
        updatedAt: new Date().toISOString(),
        updatedBy: userEmail
      };

      await setDoc(doc(db, "financeSales", saleId), payload);
      if (typeof writeAuditLog === "function" && existing) {
        writeAuditLog({
          entity: "financeSale",
          docId: saleId,
          action: "update",
          summary: `Ubah penjualan ${itemName} (${date}): Omzet ${formatRpFinance(omzet)}`,
          before: { itemName: existing.itemName, qty: existing.qty, omzet: existing.omzet, totalModal: existing.totalModal },
          after: { itemName, qty, omzet, totalModal }
        });
      }
      fin.selectedMonth = payload.monthId;
      closeModal("modalFinanceSale");
      showToast(existing ? "✅ Transaksi berhasil diperbarui!" : "✅ Pemasukan harian tersimpan ke Cloud!");
    } catch (err) {
      console.error("Save sale error:", err);
      showToast("❌ Gagal menyimpan: " + err.message);
    } finally {
      btn.disabled = false;
    }
  }

  async function deleteSale(saleId) {
    if (!isAdmin()) return;
    if (!confirm("Hapus baris transaksi penjualan ini dari Cloud?")) return;
    const existing = fin.sales.find(s => s.id === saleId);
    try {
      await deleteDoc(doc(db, "financeSales", saleId));
      if (typeof writeAuditLog === "function") {
        writeAuditLog({
          entity: "financeSale",
          docId: saleId,
          action: "delete",
          summary: `Hapus penjualan ${existing?.itemName || saleId} (${existing?.date || "-"})`,
          before: existing ? { itemName: existing.itemName, date: existing.date, omzet: existing.omzet, qty: existing.qty } : null,
          after: null
        });
      }
      showToast("🗑️ Transaksi dihapus");
    } catch (err) {
      showToast("❌ Gagal menghapus: " + err.message);
    }
  }

  // ==================== MODAL 2: INPUT / EDIT PENGELUARAN (JASA BHP / OPERASIONAL) ====================
  function setOprCatFilter(cat) {
    fin.oprCatFilter = cat || "semua";
    render();
  }

  function copyCashflowText() {
    if (!isFinanceViewer()) return;
    const isYearAll = /^\d{4}-ALL$/.test(fin.selectedMonth);
    const yrPrefix = isYearAll ? `${fin.selectedMonth.slice(0, 4)}-` : "";
    const monthSales = fin.sales.filter(s => {
      const m = s.monthId || (s.date || "").slice(0, 7);
      return isYearAll ? m.startsWith(yrPrefix) : m === fin.selectedMonth;
    });
    const monthExpenses = fin.expenses.filter(e => {
      const m = e.monthId || (e.date || "").slice(0, 7);
      return isYearAll ? m.startsWith(yrPrefix) : m === fin.selectedMonth;
    });
    const summary = computeMonthlyFinanceSummary(monthSales, monthExpenses, fin.selectedMonth);
    const txt = buildCashflowSlideText(formatMonthLabel(fin.selectedMonth), summary.cashflowGroups);
    navigator.clipboard.writeText(txt)
      .then(() => showToast("📋 Teks 3 Kolom Cashflow siap ditempel ke PPT/Canva!"))
      .catch(() => {
        const ta = document.createElement("textarea");
        ta.value = txt;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        ta.remove();
        showToast("📋 Teks 3 Kolom Cashflow siap ditempel ke PPT/Canva!");
      });
  }

  async function cycleExpenseSubCat(expId) {
    if (!isAdmin()) return;
    const existing = fin.expenses.find(x => x.id === expId);
    if (!existing || existing.type !== "operasional") return;
    const order = ["operasional", "pengobatan", "konsumsi"];
    const cur = classifyOprSubCategory(existing);
    const next = order[(order.indexOf(cur) + 1) % order.length];
    const lbl = { operasional: "⚙️ Operasional", pengobatan: "💊 Pengobatan", konsumsi: "🍱 Konsumsi" }[next];
    try {
      const userEmail = getState().profile.email;
      await setDoc(doc(db, "financeExpenses", expId), {
        id: existing.id,
        date: existing.date,
        monthId: existing.monthId || existing.date.slice(0, 7),
        type: existing.type,
        subCategory: next,
        description: existing.description,
        hasNota: Boolean(existing.hasNota),
        amount: Number(existing.amount) || 0,
        note: existing.note || "",
        createdBy: existing.createdBy || userEmail,
        updatedAt: new Date().toISOString(),
        updatedBy: userEmail
      });
      showToast(`✅ Dipindahkan ke kolom ${lbl}`);
    } catch (err) {
      showToast("❌ Gagal ubah kategori: " + err.message);
    }
  }

  function openExpenseModal(type, editId = null) {
    if (!isAdmin()) return;
    fin.editingExpenseId = editId || null;
    fin.subCatManuallyEdited = Boolean(editId);
    const existing = editId ? fin.expenses.find(e => e.id === editId) : null;
    const actualType = existing ? existing.type : type;

    document.getElementById("feType").value = actualType;
    document.getElementById("feModalTitle").textContent =
      (existing ? "✏️ Edit " : "➕ Catat ") +
      (actualType === "jasa_bhp" ? "Pengeluaran Modal Jasa & BHP" : "Pengeluaran Operasional / Cashflow");
    document.getElementById("feDate").value = existing ? existing.date : getDefaultDateForSelectedMonth();
    document.getElementById("feDesc").value = existing ? existing.description : "";
    document.getElementById("feAmount").value = existing ? String(existing.amount) : "";
    document.getElementById("feHasNota").checked = existing ? Boolean(existing.hasNota) : true;
    document.getElementById("feNote").value = existing ? (existing.note || "") : "";

    const scWrap = document.getElementById("feSubCategoryWrap");
    const scSel = document.getElementById("feSubCategory");
    if (scWrap) scWrap.classList.toggle("hidden", actualType !== "operasional");
    if (scSel) {
      scSel.value = existing ? classifyOprSubCategory(existing) : (fin.oprCatFilter !== "semua" ? fin.oprCatFilter : "operasional");
    }

    // Render quick preset chips
    const presets = actualType === "jasa_bhp" ? BHP_EXPENSE_PRESETS : OPR_EXPENSE_PRESETS;
    const chipWrap = document.getElementById("fePresetChips");
    if (chipWrap) {
      chipWrap.innerHTML = presets.slice(0, 14).map((p, idx) =>
        `<button type="button" class="chip" onclick="app.pickFinanceExpensePreset('${actualType}', ${idx})">${esc(p.label)}</button>`
      ).join("");
    }

    document.getElementById("modalFinanceExpense").classList.remove("hidden");
  }

  function pickExpensePreset(type, idx) {
    const presets = type === "jasa_bhp" ? BHP_EXPENSE_PRESETS : OPR_EXPENSE_PRESETS;
    const p = presets[idx];
    if (!p) return;
    document.getElementById("feDesc").value = p.label;
    if (p.subCategory && type === "operasional") {
      const scSel = document.getElementById("feSubCategory");
      if (scSel) scSel.value = p.subCategory;
      fin.subCatManuallyEdited = true;
    }
    if (p.defaultAmount > 0 && !document.getElementById("feAmount").value) {
      document.getElementById("feAmount").value = String(p.defaultAmount);
    }
  }

  function onExpenseDescInput() {
    if (document.getElementById("feType")?.value !== "operasional" || fin.subCatManuallyEdited) return;
    const desc = document.getElementById("feDesc")?.value || "";
    const scSel = document.getElementById("feSubCategory");
    if (scSel && desc.trim().length >= 3) {
      scSel.value = classifyOprSubCategory({ description: desc, note: "" });
    }
  }

  function onExpenseSubCatChange() {
    fin.subCatManuallyEdited = true;
  }

  async function submitExpense(e) {
    e.preventDefault();
    if (!isAdmin()) return;
    const btn = document.getElementById("btnSaveFinanceExpense");
    btn.disabled = true;

    try {
      const type = document.getElementById("feType").value;
      const date = document.getElementById("feDate").value;
      const description = document.getElementById("feDesc").value.trim().slice(0, 200);
      const amount = Number(document.getElementById("feAmount").value);
      const hasNota = Boolean(document.getElementById("feHasNota").checked);
      const note = document.getElementById("feNote").value.trim().slice(0, 300);
      const subCategory = type === "operasional"
        ? (document.getElementById("feSubCategory")?.value || classifyOprSubCategory({ description, note }))
        : null;

      if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !description || !Number.isFinite(amount) || amount < 0) {
        showToast("⚠️ Lengkapi tanggal, keterangan, dan nominal (>= 0)!");
        return;
      }

      const existing = fin.editingExpenseId ? fin.expenses.find(x => x.id === fin.editingExpenseId) : null;
      const expId = existing ? existing.id : slugId("exp");
      const userEmail = getState().profile.email;

      const payload = {
        id: expId,
        date,
        monthId: date.slice(0, 7),
        type,
        ...(subCategory ? { subCategory } : {}),
        description,
        hasNota,
        amount,
        note,
        createdBy: existing?.createdBy || userEmail,
        updatedAt: new Date().toISOString(),
        updatedBy: userEmail
      };

      await setDoc(doc(db, "financeExpenses", expId), payload);
      if (typeof writeAuditLog === "function" && existing) {
        writeAuditLog({
          entity: "financeExpense",
          docId: expId,
          action: "update",
          summary: `Ubah pengeluaran ${description} (${date}): ${formatRpFinance(amount)}`,
          before: { description: existing.description, amount: existing.amount, type: existing.type, hasNota: existing.hasNota },
          after: { description, amount, type, hasNota }
        });
      }
      fin.selectedMonth = payload.monthId;
      closeModal("modalFinanceExpense");
      showToast("✅ Pengeluaran tersimpan ke Cloud!");
    } catch (err) {
      console.error("Save expense error:", err);
      showToast("❌ Gagal menyimpan pengeluaran: " + err.message);
    } finally {
      btn.disabled = false;
    }
  }

  async function toggleExpenseNota(expId) {
    if (!isAdmin()) return;
    const existing = fin.expenses.find(x => x.id === expId);
    if (!existing) return;
    try {
      const userEmail = getState().profile.email;
      await setDoc(doc(db, "financeExpenses", expId), {
        id: existing.id,
        date: existing.date,
        monthId: existing.monthId || existing.date.slice(0, 7),
        type: existing.type,
        ...(existing.subCategory ? { subCategory: existing.subCategory } : {}),
        description: existing.description,
        hasNota: !existing.hasNota,
        amount: Number(existing.amount) || 0,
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

  async function deleteExpense(expId) {
    if (!isAdmin()) return;
    if (!confirm("Hapus catatan pengeluaran ini dari Cloud?")) return;
    const existing = fin.expenses.find(x => x.id === expId);
    try {
      await deleteDoc(doc(db, "financeExpenses", expId));
      if (typeof writeAuditLog === "function") {
        writeAuditLog({
          entity: "financeExpense",
          docId: expId,
          action: "delete",
          summary: `Hapus pengeluaran ${existing?.description || expId} (${existing?.date || "-"})`,
          before: existing ? { description: existing.description, date: existing.date, amount: existing.amount, type: existing.type } : null,
          after: null
        });
      }
      showToast("🗑️ Pengeluaran dihapus");
    } catch (err) {
      showToast("❌ Gagal menghapus: " + err.message);
    }
  }

  // ==================== MODAL 3: PASTE / UPLOAD TELEGRAM IMPORT ====================
  function openTelegramImportModal() {
    if (!canWriteClinical()) return;
    document.getElementById("tgRawText").value = "";
    document.getElementById("tgFileInput").value = "";
    document.getElementById("tgFallbackDate").value = getDefaultDateForSelectedMonth();
    fin.telegramPreviewRows = [];
    fin.telegramReportsMeta = [];
    renderTelegramImportPreview();
    document.getElementById("modalTelegramImport").classList.remove("hidden");
  }

  function handleTelegramFileSelect(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      document.getElementById("tgRawText").value = String(reader.result || "");
      previewTelegramImport();
    };
    reader.readAsText(file);
  }

  function previewTelegramImport() {
    const raw = document.getElementById("tgRawText").value || "";
    const fallbackDate = document.getElementById("tgFallbackDate").value || getState().todayIso;
    const parsed = parseTelegramFinanceText(raw, fin.catalog, fallbackDate);
    fin.telegramPreviewRows = parsed.rows;
    fin.telegramReportsMeta = parsed.reports;
    renderTelegramImportPreview();
  }

  function renderTelegramImportPreview() {
    const box = document.getElementById("tgPreviewBox");
    const btn = document.getElementById("btnCommitTgImport");
    if (!box || !btn) return;

    if (fin.telegramPreviewRows.length === 0) {
      box.className = "wi-preview-box empty";
      box.innerHTML = "Paste pesan <strong>*Laporan Pemasukan Harian Griya Sehat*</strong> dari Telegram (atau upload <code>result.json</code>) untuk melihat rincian otomatis.";
      btn.disabled = true;
      return;
    }

    const totalOmzet = fin.telegramPreviewRows.reduce((a, r) => a + r.omzet, 0);
    const totalModal = fin.telegramPreviewRows.reduce((a, r) => a + r.totalModal, 0);
    const admin = isAdmin();

    box.className = "wi-preview-box";
    box.innerHTML = `
      <div style="font-weight:700;margin-bottom:6px;">
        ✅ Terbaca ${fin.telegramReportsMeta.length} hari laporan (${fin.telegramPreviewRows.length} baris transaksi • Total Omzet ${formatRpFinance(totalOmzet)})
      </div>
      <div class="table-scroll" style="max-height:240px;overflow-y:auto;">
        <table class="raker-table" style="min-width:440px;font-size:11.5px;">
          <thead>
            <tr>
              <th>Tanggal</th>
              <th>Item (Legenda)</th>
              <th>Jml</th>
              <th>Omzet (Rp)</th>
              ${admin ? `<th>Modal/unit</th>` : ""}
            </tr>
          </thead>
          <tbody>
            ${fin.telegramPreviewRows.map((r, idx) => `
              <tr>
                <td style="white-space:nowrap;">${formatDateShortTable(r.date)}</td>
                <td>
                  <strong>${esc(r.itemName)}</strong>
                  ${r.matchedCatalog ? `<span class="badge-soft" style="font-size:10px;padding:1px 5px;margin-left:4px;">Legenda</span>` : `<span class="badge-soft" style="font-size:10px;padding:1px 5px;background:#FEF3C7;color:#92400E;">Manual</span>`}
                </td>
                <td><input type="number" min="1" value="${r.qty}" style="width:54px;padding:3px 5px;font-size:11.5px;" onchange="app.editTgPreviewRow(${idx}, 'qty', this.value)" /></td>
                <td><input type="number" min="0" step="1000" value="${r.omzet}" style="width:92px;padding:3px 5px;font-size:11.5px;" onchange="app.editTgPreviewRow(${idx}, 'omzet', this.value)" /></td>
                ${admin ? `<td><input type="number" min="0" step="500" value="${r.modalUnit}" style="width:82px;padding:3px 5px;font-size:11.5px;" onchange="app.editTgPreviewRow(${idx}, 'modalUnit', this.value)" /></td>` : ""}
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
      ${admin ? `<div class="muted-sm" style="margin-top:6px;">Estimasi Total Modal: <strong>${formatRpFinance(totalModal)}</strong> • Estimasi Profit Kotor: <strong>${formatRpFinance(totalOmzet - totalModal)}</strong></div>` : ""}
    `;
    btn.disabled = false;
  }

  function editTgPreviewRow(idx, field, val) {
    const r = fin.telegramPreviewRows[idx];
    if (!r) return;
    r[field] = Math.max(0, Number(val) || 0);
    if (field === "qty" && r.qty < 1) r.qty = 1;
    r.totalModal = Math.round(r.qty * r.modalUnit);
    r.profitKotor = Math.round(r.omzet - r.totalModal);
    renderTelegramImportPreview();
  }

  async function commitTelegramImport() {
    if (!canWriteClinical() || fin.telegramPreviewRows.length === 0) return;
    const btn = document.getElementById("btnCommitTgImport");
    btn.disabled = true;
    const userEmail = getState().profile.email;
    const nowIso = new Date().toISOString();

    try {
      // Deduplicate against already-saved sales (same date + item + qty + omzet) so re-importing Telegram never doubles Omzet!
      const existingCounts = new Map();
      for (const s of fin.sales) {
        const fp = `${s.date}|${String(s.itemName || "").trim().toLowerCase()}|${Number(s.qty) || 0}|${Number(s.omzet) || 0}`;
        existingCounts.set(fp, (existingCounts.get(fp) || 0) + 1);
      }
      const rows = [];
      let skippedDup = 0;
      for (const r of fin.telegramPreviewRows) {
        const fp = `${r.date}|${String(r.itemName || "").trim().toLowerCase()}|${Number(r.qty) || 0}|${Number(r.omzet) || 0}`;
        const remain = existingCounts.get(fp) || 0;
        if (remain > 0) {
          existingCounts.set(fp, remain - 1);
          skippedDup += 1;
        } else {
          rows.push(r);
        }
      }
      if (rows.length === 0) {
        closeModal("modalTelegramImport");
        showToast(`ℹ️ Seluruh ${skippedDup} baris dari Telegram sudah pernah diimpor sebelumnya (0 duplikat ditambahkan).`);
        return;
      }
      // Commit in batches of 400 (well under Firestore's 500 batch limit)
      for (let i = 0; i < rows.length; i += 400) {
        const chunk = rows.slice(i, i + 400);
        const batch = writeBatch(db);
        for (const r of chunk) {
          const saleId = slugId("tg");
          const totalModal = Math.round(r.qty * r.modalUnit);
          const profitKotor = Math.round(r.omzet - totalModal);
          batch.set(doc(db, "financeSales", saleId), {
            id: saleId,
            date: r.date,
            monthId: r.date.slice(0, 7),
            category: r.category,
            modalBucket: r.modalBucket,
            telegramPos: r.telegramPos,
            itemName: r.itemName.slice(0, 140),
            qty: r.qty,
            omzet: r.omzet,
            modalUnit: r.modalUnit,
            totalModal,
            profitKotor,
            note: (r.note || "").slice(0, 300),
            source: "telegram",
            createdBy: userEmail,
            updatedAt: nowIso,
            updatedBy: userEmail
          });
        }
        await batch.commit();
      }
      fin.selectedMonth = rows[0].date.slice(0, 7);
      closeModal("modalTelegramImport");
      showToast(`✅ ${rows.length} baris dari Telegram disimpan ke Cloud${skippedDup ? ` (${skippedDup} duplikat dilewati otomatis)` : ""}!`);
    } catch (err) {
      console.error("Commit Telegram import error:", err);
      showToast("❌ Gagal mengimpor Telegram: " + err.message);
    } finally {
      btn.disabled = false;
    }
  }

  // ==================== MODAL 4: GENERATOR SALIN LAPORAN TELEGRAM ====================
  function openTelegramCopyModal() {
    document.getElementById("tgCopyDate").value = fin.filterDate || getState().todayIso;
    document.getElementById("tgCopyTarget").value = String(DEFAULT_DAILY_TARGET);
    renderTelegramCopyPreview();
    document.getElementById("modalTelegramCopy").classList.remove("hidden");
  }

  function renderTelegramCopyPreview() {
    const iso = document.getElementById("tgCopyDate").value || getState().todayIso;
    const target = Number(document.getElementById("tgCopyTarget").value) || DEFAULT_DAILY_TARGET;
    const txt = buildTelegramDailyReport(fin.sales, iso, target);
    const pre = document.getElementById("tgCopyPreviewText");
    if (pre) pre.textContent = txt;
  }

  function copyTelegramReport() {
    const txt = document.getElementById("tgCopyPreviewText")?.textContent || "";
    if (!txt) return;
    navigator.clipboard?.writeText(txt)
      .then(() => showToast("📋 Laporan Telegram berhasil disalin! Tinggal paste ke grup Telegram."))
      .catch(() => {
        const ta = document.createElement("textarea");
        ta.value = txt;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        ta.remove();
        showToast("📋 Laporan Telegram berhasil disalin!");
      });
  }

  // ==================== MODAL 5: MASTER HARGA (LEGENDA) ====================
  function openCatalogModal() {
    if (!isAdmin()) return;
    fin.editingCatalogId = null;
    document.getElementById("fcFormWrap").classList.add("hidden");
    renderCatalogModalList();
    document.getElementById("modalFinanceCatalog").classList.remove("hidden");
  }

  function setCatalogSearch(val) {
    fin.catalogSearch = (val || "").trim().toLowerCase();
    renderCatalogModalList();
  }

  function setCatalogFilter(f) {
    fin.catalogFilter = f;
    renderCatalogModalList();
  }

  function renderCatalogModalList() {
    const wrap = document.getElementById("fcCatalogList");
    if (!wrap) return;

    document.querySelectorAll(".fc-filter-chip").forEach(ch => {
      ch.classList.toggle("active", ch.dataset.fcfilter === fin.catalogFilter);
    });

    let items = fin.catalog.filter(c => c.active !== false);
    if (fin.catalogFilter === "priced") items = items.filter(c => c.modal > 0 || c.sellPrice > 0);
    else if (fin.catalogFilter === "jasa") items = items.filter(c => c.category === "Jasa");
    else if (fin.catalogFilter === "pondok") items = items.filter(c => c.telegramPos === 3);
    else if (fin.catalogFilter === "hni") items = items.filter(c => c.telegramPos === 5);
    else if (fin.catalogFilter === "sr12") items = items.filter(c => c.telegramPos === 4);

    if (fin.catalogSearch) {
      items = items.filter(c => c.name.toLowerCase().includes(fin.catalogSearch));
    }

    const meta = document.getElementById("fcCountMeta");
    if (meta) meta.textContent = `Menampilkan ${items.length} dari ${fin.catalog.length} item Legenda`;

    wrap.innerHTML = items.slice(0, 120).map(c => `
      <div class="fc-item-row">
        <div>
          <div style="font-weight:700;font-size:13px;">${esc(c.name)}</div>
          <div class="muted-sm">
            ${esc(c.category)} • Bucket: <strong>${c.modalBucket === "jasa" ? "Modal Jasa" : "Modal Produk"}</strong>
            • Modal: <strong class="mono">${formatRpFinance(c.modal)}</strong>
            ${c.sellPrice > 0 ? `• Jual: <strong class="mono">${formatRpFinance(c.sellPrice)}</strong>` : ""}
          </div>
        </div>
        <button type="button" class="btn-sm" onclick="app.openCatalogEditForm('${esc(c.id)}')">✏️ Edit</button>
      </div>
    `).join("") || `<div class="empty-state" style="padding:18px;">Tidak ada item yang cocok.</div>`;
  }

  function openCatalogEditForm(itemId = null) {
    if (!isAdmin()) return;
    fin.editingCatalogId = itemId || null;
    const item = itemId ? fin.catalog.find(c => c.id === itemId) : null;
    document.getElementById("fcFormTitle").textContent = item ? `Edit Harga: ${item.name}` : "➕ Tambah Item Baru ke Legenda";
    document.getElementById("fcName").value = item ? item.name : "";
    document.getElementById("fcCategory").value = item ? item.category : "Produk";
    document.getElementById("fcModalBucket").value = item ? item.modalBucket : "produk";
    document.getElementById("fcTelegramPos").value = item ? String(item.telegramPos || 3) : "3";
    document.getElementById("fcModal").value = item ? String(item.modal || 0) : "0";
    document.getElementById("fcSellPrice").value = item ? String(item.sellPrice || 0) : "0";
    document.getElementById("fcFormWrap").classList.remove("hidden");
    document.getElementById("fcFormWrap").scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  async function saveCatalogItem(e) {
    e.preventDefault();
    if (!isAdmin() || fin.savingCatalog) return;
    const name = document.getElementById("fcName").value.trim().slice(0, 120);
    if (!name) return;

    fin.savingCatalog = true;
    const submitBtn = e?.target?.querySelector?.('button[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;

    const itemId = fin.editingCatalogId || slugId("item");
    const userEmail = getState().profile.email;

    try {
      await setDoc(doc(db, "financeCatalog", itemId), {
        id: itemId,
        name,
        category: document.getElementById("fcCategory").value,
        modalBucket: document.getElementById("fcModalBucket").value,
        telegramPos: parseInt(document.getElementById("fcTelegramPos").value, 10) || 3,
        modal: Math.max(0, Number(document.getElementById("fcModal").value) || 0),
        sellPrice: Math.max(0, Number(document.getElementById("fcSellPrice").value) || 0),
        unitLabel: "pcs",
        active: true,
        updatedAt: new Date().toISOString(),
        updatedBy: userEmail
      });
      document.getElementById("fcFormWrap").classList.add("hidden");
      showToast(`✅ Master Harga "${name}" disimpan ke Cloud!`);
    } catch (err) {
      showToast("❌ Gagal menyimpan Master Harga: " + err.message);
    } finally {
      fin.savingCatalog = false;
      if (submitBtn) submitBtn.disabled = false;
    }
  }

  // ==================== EXPORT CSV & PRINT PDF (PER BAGIAN / SEMUA) ====================
  function exportCsv(scope = "all") {
    if (!isFinanceViewer()) return;
    const isYearAll = /^\d{4}-ALL$/.test(fin.selectedMonth);
    const yrPrefix = isYearAll ? `${fin.selectedMonth.slice(0, 4)}-` : "";
    const monthSales = fin.sales.filter(s => {
      const m = s.monthId || (s.date || "").slice(0, 7);
      return isYearAll ? m.startsWith(yrPrefix) : m === fin.selectedMonth;
    });
    const monthExpenses = fin.expenses.filter(e => {
      const m = e.monthId || (e.date || "").slice(0, 7);
      return isYearAll ? m.startsWith(yrPrefix) : m === fin.selectedMonth;
    });
    const summary = computeMonthlyFinanceSummary(monthSales, monthExpenses, fin.selectedMonth);
    const csv = buildFinanceCsv(fin.selectedMonth, monthSales, monthExpenses, summary, scope);

    const fileMap = {
      dashboard: `Dashboard-Keuangan-GSM-${fin.selectedMonth}.csv`,
      sales: `Laporan-Penjualan-GSM-${fin.selectedMonth}.csv`,
      jasa_bhp: `Laporan-Jasa-BHP-GSM-${fin.selectedMonth}.csv`,
      operasional: `Laporan-Operasional-Bagi3-GSM-${fin.selectedMonth}.csv`,
      all: `Laporan-Keuangan-Lengkap-GSM-${fin.selectedMonth}.csv`
    };
    const labelMap = {
      dashboard: "Dashboard Keuangan",
      sales: "Penjualan Harian",
      jasa_bhp: "Modal Jasa & BHP",
      operasional: "Operasional & Bagi 3",
      all: "Keuangan Lengkap"
    };

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = fileMap[scope] || fileMap.all;
    a.click();
    showToast(`📊 Excel ${labelMap[scope] || "Keuangan"} (${formatMonthLabel(fin.selectedMonth)}) diunduh!`);
  }

  function printPdf(scope = "all") {
    if (!isFinanceViewer()) return;
    const monthUpper = formatMonthLabel(fin.selectedMonth).toUpperCase();
    const titleMap = {
      dashboard: `RINGKASAN DASHBOARD KEUANGAN GSM — ${monthUpper}`,
      sales: `LAPORAN PENJUALAN PRODUK & JASA — ${monthUpper}`,
      jasa_bhp: `LAPORAN PENGELUARAN JASA & BHP — ${monthUpper}`,
      operasional: `LAPORAN PENGELUARAN OPERASIONAL & BAGI HASIL 1/3 — ${monthUpper}`,
      cashflow: `CASHFLOW GSM — ${monthUpper}`,
      all: `LAPORAN KEUANGAN GRIYA SEHAT MARYAM — ${monthUpper}`
    };
    const printTitle = document.getElementById("printFinanceTitle");
    if (printTitle) printTitle.textContent = titleMap[scope] || titleMap.all;

    const allScopeClasses = ["print-scope-all", "print-scope-dashboard", "print-scope-sales", "print-scope-jasa_bhp", "print-scope-operasional", "print-scope-cashflow"];
    document.body.classList.remove(...allScopeClasses);
    document.body.classList.add("printing-finance", `print-scope-${scope}`);

    const cleanupPrint = () => {
      document.body.classList.remove("printing-finance", ...allScopeClasses);
    };
    window.addEventListener("afterprint", cleanupPrint, { once: true });
    window.print();
    // Fallback for browsers where afterprint doesn't fire
    setTimeout(cleanupPrint, 2500);
  }

  // ==================== SMART EXCEL RAKER WORKBOOK IMPORT (ADMIN) ====================
  function openExcelImportModal() {
    if (!isAdmin()) return;
    fin.excelImportPlan = null;
    fin.excelImportFileName = "";
    const fileEl = document.getElementById("finExcelImportFile");
    if (fileEl) fileEl.value = "";
    const prevEl = document.getElementById("finExcelPreviewBox");
    if (prevEl) {
      prevEl.innerHTML = `<div class="muted-sm" style="padding:14px;text-align:center;">Pilih file <strong>BERKAS RAKER-Laporan Penjualan GSM 2026.xlsx</strong> — sistem otomatis memilih sheet resmi Pimpinan (<code>Rev</code>), melewati duplikat, &amp; menampilkan tabel audit Omzet, Pengeluaran, dan Bagi 3 sebelum disimpan.</div>`;
    }
    const btn = document.getElementById("btnCommitFinExcel");
    if (btn) btn.classList.add("hidden");
    document.getElementById("modalFinanceExcelImport")?.classList.remove("hidden");
  }

  function handleExcelFile(e) {
    const file = e?.target?.files?.[0];
    if (!file) return;
    const XLSXLib = window.XLSX;
    if (!XLSXLib) {
      showToast("❌ Modul pembaca Excel belum siap. Muat ulang halaman (Ctrl+F5).");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const wb = XLSXLib.read(new Uint8Array(reader.result), { type: "array", cellDates: false });
        const plan = parseRakerFinanceWorkbook(wb, XLSXLib);
        // Cross-check against existing Cloud months so Bang Syam sees which months already have Cloud data
        plan.months.forEach(m => {
          const exSales = fin.sales.filter(s => (s.monthId || (s.date || "").slice(0, 7)) === m.monthId).length;
          const exExp = fin.expenses.filter(x => (x.monthId || (x.date || "").slice(0, 7)) === m.monthId).length;
          m.existingCloudSales = exSales;
          m.existingCloudExp = exExp;
        });
        fin.excelImportPlan = plan;
        fin.excelImportFileName = file.name;
        renderExcelImportPreview();
      } catch (err) {
        console.error("Finance Excel parse error:", err);
        showToast("❌ Gagal membaca file Excel: " + err.message);
      }
    };
    reader.readAsArrayBuffer(file);
  }

  function toggleExcelMonth(monthId, checked) {
    if (!fin.excelImportPlan) return;
    const m = fin.excelImportPlan.months.find(x => x.monthId === monthId);
    if (m) m.selected = Boolean(checked);
    renderExcelImportPreview();
  }

  function renderExcelImportPreview() {
    const prevEl = document.getElementById("finExcelPreviewBox");
    const btn = document.getElementById("btnCommitFinExcel");
    if (!prevEl || !fin.excelImportPlan) return;

    const { months, ignoredSheets } = fin.excelImportPlan;
    const chosen = months.filter(m => m.selected);
    const totalSalesRows = chosen.reduce((a, m) => a + m.sales.length, 0);
    const totalExpRows = chosen.reduce((a, m) => a + m.expenses.length, 0);
    const grandOmz = chosen.reduce((a, m) => a + m.summary.totalOmzet, 0);
    const grandBhp = chosen.reduce((a, m) => a + m.summary.pengeluaranJasa, 0);
    const grandOpr = chosen.reduce((a, m) => a + m.summary.pengeluaranOperasional, 0);
    const grandNet = chosen.reduce((a, m) => a + m.summary.profitBersih, 0);
    const grandBagi = Math.round(grandNet / 3);

    prevEl.innerHTML = `
      <div class="info-strip-soap" style="margin-bottom:10px;background:#ECFDF5;border-color:#A7F3D0;">
        <strong>📊 File Terbaca: ${esc(fin.excelImportFileName)}</strong>
        <div class="muted-sm" style="margin-top:3px;">
          Terpilih <strong>${chosen.length} bulan</strong> (${totalSalesRows} penjualan + ${totalExpRows} pengeluaran) •
          Total Omzet: <strong>${formatRpFinance(grandOmz)}</strong> • Profit Bersih: <strong>${formatRpFinance(grandNet)}</strong> • Bagi 3: <strong>${formatRpFinance(grandBagi)}/pihak</strong>
        </div>
      </div>

      <div class="table-scroll" style="max-height:340px;">
        <table class="raker-table" style="min-width:780px;font-size:11.5px;">
          <thead>
            <tr>
              <th style="width:32px;">Pilih</th>
              <th>Bulan &amp; Sheet Dipakai</th>
              <th class="num">Omzet</th>
              <th class="num">Modal (Jasa/Prd)</th>
              <th class="num">BHP</th>
              <th class="num">Operasional</th>
              <th class="num">Profit Bersih</th>
              <th class="num">Bagi 3 / Pihak</th>
            </tr>
          </thead>
          <tbody>
            ${months.map(m => {
              const s = m.summary;
              const cloudTag = (m.existingCloudSales > 0 || m.existingCloudExp > 0)
                ? `<span class="badge-soft" style="background:#FEF3C7;color:#92400E;font-size:10px;margin-left:4px;">Cloud: ${m.existingCloudSales} jual, ${m.existingCloudExp} keluar (akan diperbarui rapi)</span>`
                : `<span class="badge-soft" style="background:#DCFCE7;color:#166534;font-size:10px;margin-left:4px;">Baru</span>`;
              return `
                <tr style="${m.selected ? "" : "opacity:0.55;background:#F8FAFC;"}">
                  <td style="text-align:center;">
                    <input type="checkbox" ${m.selected ? "checked" : ""} onchange="app.toggleFinanceExcelMonth('${esc(m.monthId)}', this.checked)" />
                  </td>
                  <td>
                    <strong>${esc(formatMonthLabel(m.monthId))}</strong> <span class="mono muted-sm">(${esc(m.sheetName)})</span>${cloudTag}
                    <div class="muted-sm" style="font-size:10.5px;">${esc(m.reason)} • ${m.sales.length} jual, ${m.expenses.length} keluar</div>
                  </td>
                  <td class="num mono">${formatRpFinance(s.totalOmzet)}</td>
                  <td class="num mono">${formatRpFinance(s.totalModalJasa)} / ${formatRpFinance(s.totalModalProduk)}</td>
                  <td class="num mono">${formatRpFinance(s.pengeluaranJasa)}</td>
                  <td class="num mono">${formatRpFinance(s.pengeluaranOperasional)}</td>
                  <td class="num mono"><strong>${formatRpFinance(s.profitBersih)}</strong></td>
                  <td class="num mono" style="color:#059669;font-weight:700;">${formatRpFinance(s.bagiPengelola)}</td>
                </tr>
              `;
            }).join("")}
          </tbody>
          <tfoot>
            <tr style="background:#F0FDF4;font-weight:800;">
              <td></td>
              <td>TOTAL TERPILIH (${chosen.length} bulan)</td>
              <td class="num mono">${formatRpFinance(grandOmz)}</td>
              <td class="num mono">-</td>
              <td class="num mono">${formatRpFinance(grandBhp)}</td>
              <td class="num mono">${formatRpFinance(grandOpr)}</td>
              <td class="num mono">${formatRpFinance(grandNet)}</td>
              <td class="num mono" style="color:#059669;">${formatRpFinance(grandBagi)}</td>
            </tr>
          </tfoot>
        </table>
      </div>

      ${ignoredSheets.length ? `
        <details style="margin-top:8px;">
          <summary class="muted-sm" style="cursor:pointer;font-weight:600;">🧹 ${ignoredSheets.length} sheet duplikat / referensi otomatis dilewati (klik untuk rincian)</summary>
          <ul class="muted-sm" style="margin:6px 0 0 18px;font-size:11px;">
            ${ignoredSheets.map(ig => `<li><strong>${esc(ig.name)}</strong>: ${esc(ig.reason)}</li>`).join("")}
          </ul>
        </details>
      ` : ""}
    `;

    if (btn) {
      btn.classList.toggle("hidden", chosen.length === 0);
      btn.textContent = `💾 Simpan ${chosen.length} Bulan (${totalSalesRows} Jual + ${totalExpRows} Keluar) ke Cloud`;
    }
  }

  async function commitExcelImport() {
    if (!isAdmin() || !fin.excelImportPlan) return;
    const chosen = fin.excelImportPlan.months.filter(m => m.selected);
    if (!chosen.length) {
      showToast("⚠️ Centang minimal 1 bulan untuk disimpan.");
      return;
    }
    const replaceMonths = chosen.filter(m => m.existingCloudSales > 0 || m.existingCloudExp > 0);
    const confirmMsg = replaceMonths.length > 0
      ? `Simpan ${chosen.length} bulan terpilih ke Cloud?\n\nBulan yang sudah ada data di Cloud (${replaceMonths.map(m => formatMonthLabel(m.monthId)).join(", ")}) akan diganti bersih agar tidak ada transaksi ganda. Bulan lain (seperti November/Desember) TIDAK tersentuh.`
      : `Simpan ${chosen.length} bulan laporan keuangan ke Cloud Firestore?`;
    if (!confirm(confirmMsg)) return;

    const btn = document.getElementById("btnCommitFinExcel");
    if (btn) { btn.disabled = true; btn.textContent = "Menyimpan ke Cloud..."; }

    try {
      const email = getState().profile?.email || "admin@gsm";
      const nowIso = new Date().toISOString();
      const chosenIds = new Set(chosen.map(m => m.monthId));
      const ops = [];

      // 1. Clean existing docs ONLY for the explicitly selected months (prevents ANY duplication)
      fin.sales.forEach(s => {
        const m = s.monthId || (s.date || "").slice(0, 7);
        if (chosenIds.has(m)) ops.push({ type: "del", col: "financeSales", id: s.id });
      });
      fin.expenses.forEach(x => {
        const m = x.monthId || (x.date || "").slice(0, 7);
        if (chosenIds.has(m)) ops.push({ type: "del", col: "financeExpenses", id: x.id });
      });

      // 2. Write verified sales & expenses
      let totalSales = 0;
      let totalExp = 0;
      for (const m of chosen) {
        for (const s of m.sales) {
          ops.push({
            type: "set",
            col: "financeSales",
            id: s.id,
            data: {
              id: s.id,
              date: s.date,
              monthId: s.monthId,
              category: s.category,
              modalBucket: s.modalBucket,
              telegramPos: s.telegramPos,
              itemName: s.itemName,
              qty: s.qty,
              omzet: s.omzet,
              modalUnit: s.modalUnit,
              totalModal: s.totalModal,
              profitKotor: s.profitKotor,
              note: s.note || "",
              source: "import",
              createdBy: email,
              updatedAt: nowIso,
              updatedBy: email
            }
          });
          totalSales++;
        }
        for (const x of m.expenses) {
          const payload = {
            id: x.id,
            date: x.date,
            monthId: x.monthId,
            type: x.type,
            description: x.description,
            hasNota: Boolean(x.hasNota),
            amount: x.amount,
            note: x.note || "",
            createdBy: email,
            updatedAt: nowIso,
            updatedBy: email
          };
          if (x.type === "operasional" && x.subCategory) payload.subCategory = x.subCategory;
          ops.push({ type: "set", col: "financeExpenses", id: x.id, data: payload });
          totalExp++;
        }
      }

      for (let i = 0; i < ops.length; i += 400) {
        const batch = writeBatch(db);
        ops.slice(i, i + 400).forEach(op => {
          const ref = doc(db, op.col, op.id);
          if (op.type === "del") batch.delete(ref);
          else batch.set(ref, op.data);
        });
        await batch.commit();
      }

      if (typeof writeAuditLog === "function") {
        writeAuditLog({
          entity: "finance",
          docId: `excel-raker-${chosen[0].year}`,
          action: "import",
          summary: `Impor Excel Raker ${fin.excelImportFileName}: ${chosen.length} bulan (${totalSales} penjualan, ${totalExp} pengeluaran)`,
          before: null,
          after: { months: chosen.map(m => m.monthId), totalSales, totalExp }
        });
      }

      fin.selectedMonth = `${chosen[0].year}-ALL`;
      fin.excelImportPlan = null;
      closeModal("modalFinanceExcelImport");
      render();
      showToast(`✅ Berhasil impor ${chosen.length} bulan (${totalSales} penjualan + ${totalExp} pengeluaran) ke Cloud!`);
    } catch (err) {
      console.error("Commit Finance Excel error:", err);
      showToast("❌ Gagal menyimpan ke Cloud: " + err.message);
    } finally {
      if (btn) { btn.disabled = false; }
    }
  }

  return {
    startListeners,
    cleanup,
    render,
    selectMonth,
    setSubTab,
    setFilterDate,
    setSearchQuery,
    openSaleModal,
    onSaleItemPicked,
    onSaleQtyChanged,
    onSaleOmzetTyped,
    updateSaleLivePreview,
    submitSale,
    deleteSale,
    openExpenseModal,
    pickExpensePreset,
    onExpenseDescInput,
    onExpenseSubCatChange,
    setOprCatFilter,
    copyCashflowText,
    cycleExpenseSubCat,
    submitExpense,
    toggleExpenseNota,
    deleteExpense,
    openTelegramImportModal,
    handleTelegramFileSelect,
    previewTelegramImport,
    editTgPreviewRow,
    commitTelegramImport,
    openTelegramCopyModal,
    renderTelegramCopyPreview,
    copyTelegramReport,
    openExcelImportModal,
    handleExcelFile,
    toggleExcelMonth,
    commitExcelImport,
    openCatalogModal,
    setCatalogSearch,
    setCatalogFilter,
    openCatalogEditForm,
    saveCatalogItem,
    exportCsv,
    printPdf
  };
}
