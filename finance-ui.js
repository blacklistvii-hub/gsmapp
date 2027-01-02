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
  parseRakerFinanceWorkbook,
  CAPITAL_START_MONTH,
  CAPITAL_TX_TYPES,
  mergeManagedProducts,
  computeProductCapitalAnalytics,
  buildCapitalWaSummary,
  isTieredJasaItem,
  computeTieredJasaModal,
  TALANGAN_CATEGORIES,
  parseExpenseTalangan,
  packExpenseNote,
  computeTalanganSummary,
  buildTalanganWaSummary
} from "./finance.js?v=103";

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
    productDocs: [],   // Live from /financeProducts
    products: mergeManagedProducts([]),
    capitalTxs: [],    // Live from /financeCapitalTx
    capitalFilterProduct: "semua",
    capitalLedgerScope: "period", // 'period' | 'all'
    walletEditProductId: null,
    savingWalletQuick: false,
    editingProductId: null,
    editingCapitalTxId: null,
    savingProduct: false,
    savingCapitalTx: false,
    selectedMonth: getState().todayIso.slice(0, 7),
    subTab: "sales",   // 'sales' | 'jasa_bhp' | 'operasional' | 'modal_produk' | 'talangan'
    oprCatFilter: "semua", // 'semua' | 'operasional' | 'pengobatan' | 'konsumsi'
    talanganScope: "period", // 'period' | 'all'
    talanganCatFilter: "semua", // 'semua' | 'beli_obat' | 'pengobatan' | 'lainnya'
    talanganStatusFilter: "semua", // 'semua' | 'belum' | 'lunas'
    filterDate: "",
    searchQuery: "",
    telegramPreviewRows: [],
    telegramReportsMeta: [],
    excelImportPlan: null,
    excelImportFileName: "",
    excelImportMode: "all", // 'all' (Jasa+Produk+Pengeluaran) | 'produk_only' (Khusus Produk, anti-duplikat ketat)
    catalogFilter: "all",
    catalogSearch: "",
    editingSaleId: null,
    editingExpenseId: null,
    editingCatalogId: null,
    savingCatalog: false,
    omzetManuallyEdited: false,
    modalManuallyEdited: false,
    subCatManuallyEdited: false,
    unsubCatalog: null,
    unsubSales: null,
    unsubExpenses: null,
    unsubProducts: null,
    unsubCapitalTxs: null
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

  function getCapitalDefaultDate() {
    const d = getDefaultDateForSelectedMonth();
    if (d.slice(0, 7) < CAPITAL_START_MONTH) {
      const today = getState().todayIso || `${CAPITAL_START_MONTH}-01`;
      return today >= `${CAPITAL_START_MONTH}-01` ? today : `${CAPITAL_START_MONTH}-01`;
    }
    return d;
  }

  function cleanup() {
    [fin.unsubCatalog, fin.unsubSales, fin.unsubExpenses, fin.unsubProducts, fin.unsubCapitalTxs].forEach(fn => {
      if (typeof fn === "function") fn();
    });
    fin.unsubCatalog = fin.unsubSales = fin.unsubExpenses = fin.unsubProducts = fin.unsubCapitalTxs = null;
  }

  function refreshWalletModalIfOpen() {
    const modal = document.getElementById("modalFinanceWalletEdit");
    if (modal && !modal.classList.contains("hidden") && fin.walletEditProductId) {
      renderWalletEditModal();
    }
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
        refreshWalletModalIfOpen();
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

      // 4. Managed Products (Modal & Laba per Produk)
      fin.unsubProducts = onSnapshot(
        collection(db, "financeProducts"),
        (snap) => {
          fin.productDocs = snap.docs.map(d => ({ ...d.data(), id: d.id }));
          fin.products = mergeManagedProducts(fin.productDocs);
          if (getState().currentTab === "finance") render();
          refreshWalletModalIfOpen();
        },
        (err) => console.error("Finance products listener error:", err)
      );

      // 5. Capital & Product Expense Ledger
      fin.unsubCapitalTxs = onSnapshot(
        collection(db, "financeCapitalTx"),
        (snap) => {
          fin.capitalTxs = snap.docs
            .map(d => ({ ...d.data(), id: d.id }))
            .sort((a, b) => (b.date || "").localeCompare(a.date || "") || (b.id || "").localeCompare(a.id || ""));
          if (getState().currentTab === "finance") render();
          refreshWalletModalIfOpen();
        },
        (err) => console.error("Finance capital tx listener error:", err)
      );
    } else {
      fin.expenses = [];
      fin.productDocs = [];
      fin.products = mergeManagedProducts([]);
      fin.capitalTxs = [];
    }
  }

  function getAvailableMonths() {
    const set = new Set([getState().todayIso.slice(0, 7), CAPITAL_START_MONTH, "2026-12", "2026-11", "2026-10"]);
    const years = new Set([getState().todayIso.slice(0, 4), CAPITAL_START_MONTH.slice(0, 4), "2026"]);
    fin.sales.forEach(s => {
      const m = s.monthId || (s.date || "").slice(0, 7);
      if (m && m.length === 7) { set.add(m); years.add(m.slice(0, 4)); }
    });
    fin.expenses.forEach(e => {
      const m = e.monthId || (e.date || "").slice(0, 7);
      if (m && m.length === 7) { set.add(m); years.add(m.slice(0, 4)); }
    });
    fin.capitalTxs.forEach(tx => {
      const m = tx.monthId || (tx.date || "").slice(0, 7);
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
    show("finTabModalBtn", viewer);
    show("finTabTalanganBtn", viewer);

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

    // Update badge on Dana Talangan tab (unpaid count across all months, else period count)
    const tlgBadge = document.getElementById("finTalanganTabBadge");
    if (tlgBadge && viewer) {
      const allTlgStats = computeTalanganSummary(fin.expenses, "");
      const badgeNum = allTlgStats.unpaidCount > 0 ? allTlgStats.unpaidCount : (summary.talangan?.count || 0);
      tlgBadge.textContent = String(badgeNum);
      tlgBadge.classList.toggle("hidden", badgeNum === 0);
    }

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
    document.getElementById("finPanelModalProduk")?.classList.toggle("hidden", !viewer || fin.subTab !== "modal_produk");
    document.getElementById("finPanelTalangan")?.classList.toggle("hidden", !viewer || fin.subTab !== "talangan");

    renderSalesPanel(monthSales, summary, viewer, admin);
    if (viewer) {
      renderJasaPanel(summary, admin);
      renderOprPanel(summary, admin);
      renderModalProdukPanel(admin);
      renderTalanganPanel(admin);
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
    const ja = summary.jasaAlloc || {};
    const sisaBhp = (ja.bhp || 0) - summary.pengeluaranJasa;
    const isAuditedHist = !/^\d{4}-ALL$/.test(fin.selectedMonth) && fin.selectedMonth <= "2026-11";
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

    const existingExtra = document.getElementById("finJasaAllocExtra");
    if (existingExtra) existingExtra.remove();
    if (sumEl && sumEl.parentNode) {
      const extraWrap = document.createElement("div");
      extraWrap.id = "finJasaAllocExtra";
      extraWrap.innerHTML = `
        <div class="fin-jasa-alloc-grid">
          <div class="fin-jasa-alloc-card is-gsm">
            <div class="fin-jasa-alloc-label">🏥 Pos Kas / Modal GSM</div>
            <div class="fin-jasa-alloc-val mono">${formatRpFinance(ja.gsm || 0)}</div>
            <div class="fin-jasa-alloc-sub">5% (atau Rp5rb flat &lt;150rb)</div>
          </div>
          <div class="fin-jasa-alloc-card is-bhp">
            <div class="fin-jasa-alloc-label">🩹 Pos BHP (Bahan Habis Pakai)</div>
            <div class="fin-jasa-alloc-val mono">${formatRpFinance(ja.bhp || 0)}</div>
            <div class="fin-jasa-alloc-sub">Terpakai ${formatRpFinance(summary.pengeluaranJasa)} · Sisa <strong style="color:${sisaBhp < 0 ? "#DC2626" : "#065F46"};">${formatRpFinance(sisaBhp)}</strong></div>
          </div>
          <div class="fin-jasa-alloc-card is-bekam">
            <div class="fin-jasa-alloc-label">🩸 Pos Fee Bekam</div>
            <div class="fin-jasa-alloc-val mono">${formatRpFinance(ja.bekam || 0)}</div>
            <div class="fin-jasa-alloc-sub">5% / Rp5rb–7,5rb sesuai tier</div>
          </div>
          <div class="fin-jasa-alloc-card is-topung">
            <div class="fin-jasa-alloc-label">💆 Pos Fee Topung</div>
            <div class="fin-jasa-alloc-val mono">${formatRpFinance(ja.topung || 0)}</div>
            <div class="fin-jasa-alloc-sub">5% / Rp5rb–7,5rb (mulai 50rb)</div>
          </div>
        </div>
        <div class="fin-tier-guide">
          <strong>📐 Skema Modal Jasa Otomatis:</strong>
          <span class="badge-soft">&lt;25rb = Rp0</span>
          <span class="badge-soft">25rb–49rb = Rp15rb (60%: 5rb GSM, 5rb BHP, 5rb Bekam)</span>
          <span class="badge-soft">50rb–99rb = Rp20rb (40%: @5rb GSM/BHP/Bekam/Topung)</span>
          <span class="badge-soft">100rb–149rb = Rp25rb (25%: 5rb GSM, 5rb BHP, 15rb Terapis)</span>
          <span class="badge-soft">≥150rb = 20% (5% GSM, 5% BHP, 10% Bekam+Topung)</span>
        </div>
        ${admin && (ja.legacyCount || 0) > 0 ? `
          <div class="info-strip-soap no-print" style="margin-bottom:12px;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;background:${isAuditedHist ? "#FFFBEB" : "#ECFDF5"};border-color:${isAuditedHist ? "#FDE68A" : "#A7F3D0"};">
            <div style="font-size:12.5px;">
              <strong>${isAuditedHist ? "⚠️ Data Historis Ter-audit:" : "✨ Pembaruan Skema Berjenjang:"}</strong>
              Ditemukan <strong>${ja.legacyCount} transaksi Terapi</strong> memakai hitungan modal lama (${formatRpFinance(ja.legacy || 0)} → skema baru ${formatRpFinance(ja.tieredPotentialTotal || 0)}).
              ${isAuditedHist ? " <em>Bulan Okt–Nov sudah diaudit; biarkan tetap jika tidak ingin mengubah angka historis.</em>" : ""}
            </div>
            <button type="button" class="btn-sm btn-sm-primary" onclick="app.syncFinanceLegacyJasaTiered()">🔄 Terapkan ke ${ja.legacyCount} Transaksi</button>
          </div>
        ` : ""}
      `;
      sumEl.parentNode.insertBefore(extraWrap, sumEl.nextSibling);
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
                  ? col.items.map(it => {
                      const pubNote = parseExpenseTalangan(it).publicNote;
                      return `
                      <li class="fin-cf-item" ${admin ? `onclick="app.openFinanceExpenseModal('operasional','${esc(it.id)}')" title="Klik untuk edit item"` : ""}>
                        <span class="fin-cf-bullet">•</span>
                        <span class="fin-cf-desc">${esc(it.description)}${pubNote ? ` <span class="fin-cf-note">(${esc(pubNote)})</span>` : ""}</span>
                        <span class="fin-cf-item-amt mono">${formatRpFinance(it.amount)}</span>
                      </li>
                    `;
                    }).join("")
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

    // Internal-only Talangan summary strip (hidden automatically in monthly PDF)
    const oldTlgStrip = document.getElementById("finOprTalanganStrip");
    if (oldTlgStrip) oldTlgStrip.remove();
    const tlgSum = summary.talangan;
    if (sumEl && sumEl.parentNode && tlgSum && tlgSum.count > 0) {
      const strip = document.createElement("div");
      strip.id = "finOprTalanganStrip";
      strip.className = "info-strip-soap no-print";
      strip.style.cssText = "margin-bottom:10px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;background:#FFFBEB;border-color:#FDE68A;";
      strip.innerHTML = `
        <div style="font-size:12.5px;color:#92400E;">
          <strong>🤝 Info Internal Dana Talangan (Tidak tercetak di PDF Bulanan):</strong>
          Total <strong>${formatRpFinance(tlgSum.totalAmount)}</strong> (${tlgSum.count} item • Beli Obat ${formatRpFinance(tlgSum.byCategory.beli_obat.total)} · Pengobatan ${formatRpFinance(tlgSum.byCategory.pengobatan.total)} · Belum diganti <strong>${formatRpFinance(tlgSum.unpaidAmount)}</strong>)
        </div>
        <button type="button" class="btn-sm" style="background:#fff;border-color:#FCD34D;color:#92400E;font-weight:700;" onclick="app.setFinanceSubTab('talangan')">🤝 Buka Dashboard Talangan →</button>
      `;
      sumEl.parentNode.insertBefore(strip, sumEl.nextSibling);
    }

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
              const tlg = parseExpenseTalangan(e);
              const tlgCatShort = TALANGAN_CATEGORIES[tlg.talanganCategory]?.short || "Talangan";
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
                  ${tlg.publicNote ? `<div class="muted-sm">${esc(tlg.publicNote)}</div>` : ""}
                  ${tlg.isTalangan ? `
                    <div class="fin-talangan-meta ${tlg.talanganReimbursed ? "is-lunas" : ""} no-print" title="Info talangan internal — disembunyikan otomatis saat cetak PDF Bulanan">
                      <span>🤝 Talangan (${esc(tlgCatShort)})${tlg.talanganFor ? `: ${esc(tlg.talanganFor)}` : ""}</span>
                      <span>• ${tlg.talanganReimbursed ? "✅ Sudah Diganti" : "⏳ Belum Diganti"}</span>
                    </div>
                  ` : ""}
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
    fin.modalManuallyEdited = Boolean(editId);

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

  function syncTieredModalInputIfEligible() {
    if (fin.modalManuallyEdited) return;
    const itemName = (document.getElementById("fsItemName")?.value || "").trim();
    const category = document.getElementById("fsCategory")?.value || "Produk";
    const modalBucket = document.getElementById("fsModalBucket")?.value || "produk";
    const telegramPos = parseInt(document.getElementById("fsTelegramPos")?.value, 10) || 3;
    if (!isTieredJasaItem(itemName, category, modalBucket, telegramPos)) return;
    const qty = Math.max(1, Number(document.getElementById("fsQty")?.value) || 1);
    const omzet = Math.max(0, Number(document.getElementById("fsOmzet")?.value) || 0);
    const tiered = computeTieredJasaModal(omzet, qty, itemName);
    const modalEl = document.getElementById("fsModalUnit");
    if (modalEl) modalEl.value = String(tiered.modalUnit);
  }

  function onSaleItemPicked() {
    fin.modalManuallyEdited = false;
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
    syncTieredModalInputIfEligible();
    updateSaleLivePreview();
  }

  function onSaleQtyChanged() {
    const val = (document.getElementById("fsItemName").value || "").trim();
    const matched = fin.catalog.find(c => c.name.toLowerCase() === val.toLowerCase());
    const qty = Math.max(1, Number(document.getElementById("fsQty").value) || 1);
    if (matched && matched.sellPrice > 0 && !fin.omzetManuallyEdited) {
      document.getElementById("fsOmzet").value = String(matched.sellPrice * qty);
    }
    syncTieredModalInputIfEligible();
    updateSaleLivePreview();
  }

  function onSaleOmzetTyped() {
    fin.omzetManuallyEdited = true;
    syncTieredModalInputIfEligible();
    updateSaleLivePreview();
  }

  function onSaleMetaChanged() {
    syncTieredModalInputIfEligible();
    updateSaleLivePreview();
  }

  function onSaleModalUnitTyped() {
    fin.modalManuallyEdited = true;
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
    const itemName = (document.getElementById("fsItemName")?.value || "").trim();
    const category = document.getElementById("fsCategory")?.value || "Produk";
    const modalBucket = document.getElementById("fsModalBucket")?.value || "produk";
    const telegramPos = parseInt(document.getElementById("fsTelegramPos")?.value, 10) || 3;
    const qty = Math.max(1, Number(document.getElementById("fsQty").value) || 1);
    const omzet = Number(document.getElementById("fsOmzet").value) || 0;
    const modalUnit = Number(document.getElementById("fsModalUnit").value) || 0;
    const totalModal = Math.round(qty * modalUnit);
    const profit = Math.round(omzet - totalModal);
    const bucket = modalBucket === "jasa" ? "Modal Jasa" : "Modal Produk";

    let tierHtml = "";
    if (isTieredJasaItem(itemName, category, modalBucket, telegramPos) && omzet > 0) {
      const t = computeTieredJasaModal(omzet, qty, itemName);
      tierHtml = `
        <div class="fin-live-breakdown">
          <span class="fin-tier-pill">📐 ${esc(t.tierLabel)} · ${t.pct}%</span>
          <span class="fin-tier-pill">🏥 GSM: ${formatRpFinance(t.gsm)}</span>
          <span class="fin-tier-pill">🩹 BHP: ${formatRpFinance(t.bhp)}</span>
          ${t.bekam > 0 ? `<span class="fin-tier-pill">🩸 Bekam: ${formatRpFinance(t.bekam)}</span>` : ""}
          ${t.topung > 0 ? `<span class="fin-tier-pill">💆 Topung: ${formatRpFinance(t.topung)}</span>` : ""}
        </div>
      `;
    }

    box.innerHTML = `
      <div><span>Total Modal (${bucket}):</span> <strong class="mono">${formatRpFinance(totalModal)}</strong></div>
      <div><span>Profit Kotor:</span> <strong class="mono" style="color:${profit < 0 ? "#DC2626" : "#059669"};">${formatRpFinance(profit)}</strong></div>
      ${tierHtml}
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

  function openExpenseModal(type, editId = null, presetTalangan = false) {
    if (!isAdmin()) return;
    fin.editingExpenseId = editId || null;
    fin.subCatManuallyEdited = Boolean(editId);
    const existing = editId ? fin.expenses.find(e => e.id === editId) : null;
    const actualType = existing ? existing.type : type;
    const tlg = existing ? parseExpenseTalangan(existing) : null;

    document.getElementById("feType").value = actualType;
    document.getElementById("feModalTitle").textContent =
      (existing ? "✏️ Edit " : "➕ Catat ") +
      (actualType === "jasa_bhp" ? "Pengeluaran Modal Jasa & BHP" : "Pengeluaran Operasional / Cashflow");
    document.getElementById("feDate").value = existing ? existing.date : getDefaultDateForSelectedMonth();
    document.getElementById("feDesc").value = existing ? existing.description : "";
    document.getElementById("feAmount").value = existing ? String(existing.amount) : "";
    document.getElementById("feHasNota").checked = existing ? Boolean(existing.hasNota) : true;
    document.getElementById("feNote").value = tlg ? tlg.publicNote : "";

    const isTlgEl = document.getElementById("feIsTalangan");
    if (isTlgEl) isTlgEl.checked = existing ? Boolean(tlg?.isTalangan) : Boolean(presetTalangan);
    const catTlgEl = document.getElementById("feTalanganCat");
    if (catTlgEl) catTlgEl.value = tlg?.talanganCategory || "beli_obat";
    const stTlgEl = document.getElementById("feTalanganStatus");
    if (stTlgEl) stTlgEl.value = tlg?.talanganReimbursed ? "lunas" : "belum";
    const forTlgEl = document.getElementById("feTalanganFor");
    if (forTlgEl) forTlgEl.value = tlg?.talanganFor || "";
    onExpenseTalanganToggle();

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

  function onExpenseTalanganToggle() {
    const on = Boolean(document.getElementById("feIsTalangan")?.checked);
    document.getElementById("feTalanganFieldsWrap")?.classList.toggle("hidden", !on);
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
      const rawPublicNote = document.getElementById("feNote").value.trim();
      const isTalangan = Boolean(document.getElementById("feIsTalangan")?.checked);
      const talanganCategory = document.getElementById("feTalanganCat")?.value || "beli_obat";
      const talanganReimbursed = (document.getElementById("feTalanganStatus")?.value || "belum") === "lunas";
      const talanganFor = (document.getElementById("feTalanganFor")?.value || "").trim();

      if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !description || !Number.isFinite(amount) || amount < 0) {
        showToast("⚠️ Lengkapi tanggal, keterangan, dan nominal (>= 0)!");
        return;
      }
      if (isTalangan && !talanganFor) {
        showToast("⚠️ Isi keterangan pembayaran apa yang ditalangkan oleh Kas GSM!");
        return;
      }

      const existing = fin.editingExpenseId ? fin.expenses.find(x => x.id === fin.editingExpenseId) : null;
      const prevTlg = existing ? parseExpenseTalangan(existing) : null;
      const talanganReimbursedDate = talanganReimbursed
        ? (prevTlg?.talanganReimbursedDate || getState().todayIso || date)
        : "";
      const note = packExpenseNote(rawPublicNote, {
        isTalangan,
        talanganCategory,
        talanganFor,
        talanganReimbursed,
        talanganReimbursedDate
      });
      const subCategory = type === "operasional"
        ? (document.getElementById("feSubCategory")?.value || classifyOprSubCategory({ description, note }))
        : null;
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
    if ((field === "qty" || field === "omzet") && isTieredJasaItem(r.itemName, r.category, r.modalBucket, r.telegramPos)) {
      const tiered = computeTieredJasaModal(r.omzet, r.qty, r.itemName);
      r.modalUnit = tiered.modalUnit;
      r.totalModal = tiered.totalModal;
    } else {
      r.totalModal = Math.round(r.qty * r.modalUnit);
    }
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

  async function syncLegacyJasaToTiered() {
    if (!isAdmin()) return;
    const isYearAll = /^\d{4}-ALL$/.test(fin.selectedMonth);
    const yrPrefix = isYearAll ? `${fin.selectedMonth.slice(0, 4)}-` : "";
    const targets = [];
    let oldTotal = 0;
    let newTotal = 0;

    for (const s of fin.sales) {
      const m = s.monthId || (s.date || "").slice(0, 7);
      const inPeriod = isYearAll ? m.startsWith(yrPrefix) : m === fin.selectedMonth;
      if (!inPeriod) continue;
      if (!isTieredJasaItem(s.itemName, s.category, s.modalBucket, s.telegramPos)) continue;
      const qty = Math.max(1, Number(s.qty) || 1);
      const omzet = Number(s.omzet) || 0;
      const prevModal = s.totalModal != null ? Number(s.totalModal) : qty * (Number(s.modalUnit) || 0);
      const tiered = computeTieredJasaModal(omzet, qty, s.itemName);
      if (Math.abs(prevModal - tiered.totalModal) > 5) {
        targets.push({ sale: s, tiered, prevModal });
        oldTotal += prevModal;
        newTotal += tiered.totalModal;
      }
    }

    if (targets.length === 0) {
      showToast("✅ Semua transaksi Jasa Terapi pada periode ini sudah sesuai skema berjenjang.");
      return;
    }

    const ok = confirm(
      `Terapkan skema modal berjenjang ke ${targets.length} transaksi Terapi di periode ${formatMonthLabel(fin.selectedMonth)}?\n\n` +
      `Total Modal Jasa: ${formatRpFinance(oldTotal)} → ${formatRpFinance(newTotal)}`
    );
    if (!ok) return;

    const userEmail = getState().profile.email;
    const nowIso = new Date().toISOString();
    try {
      for (let i = 0; i < targets.length; i += 400) {
        const chunk = targets.slice(i, i + 400);
        const batch = writeBatch(db);
        for (const { sale, tiered } of chunk) {
          batch.update(doc(db, "financeSales", sale.id), {
            modalUnit: tiered.modalUnit,
            totalModal: tiered.totalModal,
            profitKotor: tiered.profitKotor,
            updatedAt: nowIso,
            updatedBy: userEmail
          });
        }
        await batch.commit();
      }
      if (typeof writeAuditLog === "function") {
        writeAuditLog({
          entity: "financeSale",
          docId: `tiered-${fin.selectedMonth}`,
          action: "update",
          summary: `Hitung ulang skema modal jasa berjenjang (${targets.length} transaksi, ${fin.selectedMonth})`,
          before: { totalModalJasa: oldTotal, count: targets.length },
          after: { totalModalJasa: newTotal, count: targets.length }
        });
      }
      showToast(`✅ ${targets.length} transaksi Terapi diperbarui ke Skema Berjenjang!`);
    } catch (err) {
      console.error("Sync tiered jasa error:", err);
      showToast("❌ Gagal memperbarui skema modal jasa: " + err.message);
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
    const csvExpenses = scope === "talangan" && fin.talanganScope === "all" ? fin.expenses : monthExpenses;
    const csvPeriodId = scope === "talangan" && fin.talanganScope === "all" ? "SEMUA" : fin.selectedMonth;
    const csv = buildFinanceCsv(csvPeriodId, monthSales, csvExpenses, summary, scope);

    const fileMap = {
      dashboard: `Dashboard-Keuangan-GSM-${fin.selectedMonth}.csv`,
      sales: `Laporan-Penjualan-GSM-${fin.selectedMonth}.csv`,
      jasa_bhp: `Laporan-Jasa-BHP-GSM-${fin.selectedMonth}.csv`,
      operasional: `Laporan-Operasional-Bagi3-GSM-${fin.selectedMonth}.csv`,
      talangan: `Laporan-Khusus-Dana-Talangan-GSM-${csvPeriodId}.csv`,
      all: `Laporan-Keuangan-Lengkap-GSM-${fin.selectedMonth}.csv`
    };
    const labelMap = {
      dashboard: "Dashboard Keuangan",
      sales: "Penjualan Harian",
      jasa_bhp: "Modal Jasa & BHP",
      operasional: "Operasional & Bagi 3",
      talangan: "Dana Talangan Kas GSM",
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
      sales: `1. LAPORAN PENJUALAN PRODUK & JASA — ${monthUpper}`,
      jasa_bhp: `2. LAPORAN PENGELUARAN JASA & BHP — ${monthUpper}`,
      operasional: `3. RINCIAN PENGELUARAN OPERASIONAL & BAGI HASIL 1/3 — ${monthUpper}`,
      cashflow: `SLIDE CASHFLOW GSM — ${monthUpper}`,
      modal_produk: `4. PENGELOLAAN UANG MODAL & LABA PER PRODUK — ${monthUpper}`,
      talangan: `LAPORAN INTERNAL DANA TALANGAN KAS GSM — ${fin.talanganScope === "all" ? "SEMUA PERIODE" : monthUpper}`,
      all: `LAPORAN KEUANGAN GRIYA SEHAT MARYAM — ${monthUpper}`
    };
    const printTitle = document.getElementById("printFinanceTitle");
    if (printTitle) printTitle.textContent = titleMap[scope] || titleMap.all;

    const allScopeClasses = [
      "print-scope-all",
      "print-scope-dashboard",
      "print-scope-sales",
      "print-scope-jasa_bhp",
      "print-scope-operasional",
      "print-scope-cashflow",
      "print-scope-modal_produk",
      "print-scope-talangan"
    ];
    document.body.classList.remove("printing-p3ai", ...allScopeClasses);
    document.body.classList.add("printing-finance", `print-scope-${scope}`);

    let done = false;
    const cleanupPrint = () => {
      if (done) return;
      done = true;
      document.body.classList.remove("printing-finance", ...allScopeClasses);
    };
    window.addEventListener("afterprint", cleanupPrint, { once: true });
    window.print();
    // Safe fallback (60s) so switching Landscape/Portrait in Chrome Print Preview never loses scope
    setTimeout(cleanupPrint, 60000);
  }

  // ==================== SMART EXCEL RAKER WORKBOOK IMPORT (ADMIN) ====================
  function openExcelImportModal() {
    if (!isAdmin()) return;
    fin.excelImportPlan = null;
    fin.excelImportFileName = "";
    fin.excelImportMode = "all";
    const fileEl = document.getElementById("finExcelImportFile");
    if (fileEl) fileEl.value = "";
    const prevEl = document.getElementById("finExcelPreviewBox");
    if (prevEl) {
      prevEl.innerHTML = `<div class="muted-sm" style="padding:14px;text-align:center;">Pilih file <strong>BERKAS RAKER-Laporan Penjualan GSM 2026.xlsx</strong> — sistem otomatis memilih sheet resmi Pimpinan (<code>Rev</code>), melewati duplikat, &amp; mendukung mode <strong>Semua Data</strong> maupun <strong>Khusus Produk Saja</strong>.</div>`;
    }
    const btn = document.getElementById("btnCommitFinExcel");
    if (btn) btn.classList.add("hidden");
    document.getElementById("modalFinanceExcelImport")?.classList.remove("hidden");
  }

  function setExcelImportMode(mode) {
    fin.excelImportMode = mode === "produk_only" ? "produk_only" : "all";
    renderExcelImportPreview();
  }

  function makeStrictSaleSig(s) {
    return `${s.date || ""}|${String(s.itemName || "").toLowerCase().trim()}|${Number(s.qty) || 0}|${Math.round(Number(s.omzet) || 0)}`;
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
    const isProdukOnly = fin.excelImportMode === "produk_only";
    const existingCloudSigs = new Set(fin.sales.map(makeStrictSaleSig));
    const chosen = months.filter(m => m.selected);

    // Compute per-month stats according to active mode ('all' vs 'produk_only' with strict cloud dedup!)
    const monthView = months.map(m => {
      if (!isProdukOnly) {
        return {
          ...m,
          effSales: m.sales,
          effExp: m.expenses,
          skippedDupCount: 0,
          effSummary: m.summary
        };
      }
      const seenLocal = new Set();
      const prodSales = [];
      let skippedDup = 0;
      for (const s of m.sales) {
        if (s.category !== "Produk") continue;
        const sig = makeStrictSaleSig(s);
        if (seenLocal.has(sig) || existingCloudSigs.has(sig)) {
          skippedDup++;
          continue;
        }
        seenLocal.add(sig);
        prodSales.push(s);
      }
      return {
        ...m,
        effSales: prodSales,
        effExp: [],
        skippedDupCount: skippedDup,
        effSummary: computeMonthlyFinanceSummary(prodSales, [], m.monthId)
      };
    });

    const chosenView = monthView.filter(m => m.selected);
    const totalSalesRows = chosenView.reduce((a, m) => a + m.effSales.length, 0);
    const totalExpRows = chosenView.reduce((a, m) => a + m.effExp.length, 0);
    const totalSkippedDups = chosenView.reduce((a, m) => a + m.skippedDupCount, 0);
    const grandOmz = chosenView.reduce((a, m) => a + m.effSummary.totalOmzet, 0);
    const grandModPrd = chosenView.reduce((a, m) => a + m.effSummary.totalModalProduk, 0);
    const grandBhp = chosenView.reduce((a, m) => a + m.effSummary.pengeluaranJasa, 0);
    const grandOpr = chosenView.reduce((a, m) => a + m.effSummary.pengeluaranOperasional, 0);
    const grandNet = chosenView.reduce((a, m) => a + m.effSummary.profitBersih, 0);
    const grandBagi = Math.round(grandNet / 3);

    prevEl.innerHTML = `
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;">
        <button type="button" class="chip ${!isProdukOnly ? "active" : ""}" onclick="app.setFinanceExcelMode('all')">📋 Semua Data (Jasa + Produk + Pengeluaran)</button>
        <button type="button" class="chip ${isProdukOnly ? "active" : ""}" onclick="app.setFinanceExcelMode('produk_only')">📦 Khusus Produk Saja (Anti-Duplikat Ketat)</button>
      </div>

      <div class="info-strip-soap" style="margin-bottom:10px;background:#ECFDF5;border-color:#A7F3D0;">
        <strong>📊 File Terbaca: ${esc(fin.excelImportFileName)}</strong>
        <div class="muted-sm" style="margin-top:3px;">
          ${isProdukOnly
            ? `Mode <strong>Khusus Produk</strong>: <strong>${totalSalesRows} transaksi produk baru</strong>${totalSkippedDups > 0 ? ` (${totalSkippedDups} baris identik sudah ada di Cloud &amp; otomatis dilewati)` : " (0 duplikat!)"} • Omzet Produk: <strong>${formatRpFinance(grandOmz)}</strong> • Modal: <strong>${formatRpFinance(grandModPrd)}</strong> • Profit Kotor: <strong>${formatRpFinance(grandNet)}</strong>`
            : `Terpilih <strong>${chosenView.length} bulan</strong> (${totalSalesRows} penjualan + ${totalExpRows} pengeluaran) • Total Omzet: <strong>${formatRpFinance(grandOmz)}</strong> • Profit Bersih: <strong>${formatRpFinance(grandNet)}</strong> • Bagi 3: <strong>${formatRpFinance(grandBagi)}/pihak</strong>`}
        </div>
      </div>

      <div class="table-scroll" style="max-height:340px;">
        <table class="raker-table" style="min-width:780px;font-size:11.5px;">
          <thead>
            <tr>
              <th style="width:32px;">Pilih</th>
              <th>Bulan &amp; Sheet Dipakai</th>
              <th class="num">Omzet</th>
              <th class="num">${isProdukOnly ? "Modal Produk" : "Modal (Jasa/Prd)"}</th>
              ${isProdukOnly ? `<th class="num">Unit</th>` : `<th class="num">BHP</th><th class="num">Operasional</th>`}
              <th class="num">${isProdukOnly ? "Profit Kotor" : "Profit Bersih"}</th>
              ${isProdukOnly ? `<th class="num">Status Duplikat</th>` : `<th class="num">Bagi 3 / Pihak</th>`}
            </tr>
          </thead>
          <tbody>
            ${monthView.map(m => {
              const s = m.effSummary;
              const cloudTag = isProdukOnly
                ? (m.skippedDupCount > 0
                    ? `<span class="badge-soft" style="background:#FEF3C7;color:#92400E;font-size:10px;margin-left:4px;">Skip ${m.skippedDupCount} duplikat Cloud</span>`
                    : `<span class="badge-soft" style="background:#DCFCE7;color:#166534;font-size:10px;margin-left:4px;">✅ 0 Duplikat</span>`)
                : ((m.existingCloudSales > 0 || m.existingCloudExp > 0)
                    ? `<span class="badge-soft" style="background:#FEF3C7;color:#92400E;font-size:10px;margin-left:4px;">Cloud: ${m.existingCloudSales} jual, ${m.existingCloudExp} keluar (akan diperbarui rapi)</span>`
                    : `<span class="badge-soft" style="background:#DCFCE7;color:#166534;font-size:10px;margin-left:4px;">Baru</span>`);
              return `
                <tr style="${m.selected ? "" : "opacity:0.55;background:#F8FAFC;"}">
                  <td style="text-align:center;">
                    <input type="checkbox" ${m.selected ? "checked" : ""} onchange="app.toggleFinanceExcelMonth('${esc(m.monthId)}', this.checked)" />
                  </td>
                  <td>
                    <strong>${esc(formatMonthLabel(m.monthId))}</strong> <span class="mono muted-sm">(${esc(m.sheetName)})</span>${cloudTag}
                    <div class="muted-sm" style="font-size:10.5px;">${esc(m.reason)} • ${m.effSales.length} ${isProdukOnly ? "produk" : `jual, ${m.effExp.length} keluar`}</div>
                  </td>
                  <td class="num mono">${formatRpFinance(s.totalOmzet)}</td>
                  <td class="num mono">${isProdukOnly ? formatRpFinance(s.totalModalProduk) : `${formatRpFinance(s.totalModalJasa)} / ${formatRpFinance(s.totalModalProduk)}`}</td>
                  ${isProdukOnly
                    ? `<td class="num mono">${s.totalQtyProduk}</td>`
                    : `<td class="num mono">${formatRpFinance(s.pengeluaranJasa)}</td><td class="num mono">${formatRpFinance(s.pengeluaranOperasional)}</td>`}
                  <td class="num mono"><strong>${formatRpFinance(s.profitBersih)}</strong></td>
                  ${isProdukOnly
                    ? `<td class="num">${m.skippedDupCount > 0 ? `🛡️ ${m.skippedDupCount} diskip` : "✅ Aman"}</td>`
                    : `<td class="num mono" style="color:#059669;font-weight:700;">${formatRpFinance(s.bagiPengelola)}</td>`}
                </tr>
              `;
            }).join("")}
          </tbody>
          <tfoot>
            <tr style="background:#F0FDF4;font-weight:800;">
              <td></td>
              <td>TOTAL TERPILIH (${chosenView.length} bulan)</td>
              <td class="num mono">${formatRpFinance(grandOmz)}</td>
              <td class="num mono">${isProdukOnly ? formatRpFinance(grandModPrd) : "-"}</td>
              ${isProdukOnly
                ? `<td class="num mono">${chosenView.reduce((a, m) => a + m.effSummary.totalQtyProduk, 0)}</td>`
                : `<td class="num mono">${formatRpFinance(grandBhp)}</td><td class="num mono">${formatRpFinance(grandOpr)}</td>`}
              <td class="num mono">${formatRpFinance(grandNet)}</td>
              ${isProdukOnly
                ? `<td class="num">${totalSkippedDups > 0 ? `🛡️ ${totalSkippedDups} diskip` : "✅ Bersih"}</td>`
                : `<td class="num mono" style="color:#059669;">${formatRpFinance(grandBagi)}</td>`}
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
      btn.classList.toggle("hidden", chosenView.length === 0 || (isProdukOnly && totalSalesRows === 0));
      btn.textContent = isProdukOnly
        ? `💾 Simpan ${totalSalesRows} Transaksi Produk ke Cloud (Anti-Duplikat)`
        : `💾 Simpan ${chosenView.length} Bulan (${totalSalesRows} Jual + ${totalExpRows} Keluar) ke Cloud`;
    }
  }

  async function commitExcelImport() {
    if (!isAdmin() || !fin.excelImportPlan) return;
    const isProdukOnly = fin.excelImportMode === "produk_only";
    const chosen = fin.excelImportPlan.months.filter(m => m.selected);
    if (!chosen.length) {
      showToast("⚠️ Centang minimal 1 bulan untuk disimpan.");
      return;
    }
    const replaceMonths = !isProdukOnly ? chosen.filter(m => m.existingCloudSales > 0 || m.existingCloudExp > 0) : [];
    const confirmMsg = isProdukOnly
      ? `Simpan transaksi KHUSUS PRODUK dari ${chosen.length} bulan terpilih ke Cloud?\n\nSistem memakai filter anti-duplikat ketat (tanggal + produk + qty + omzet): transaksi yang sudah ada di Cloud otomatis dilewati dan data Jasa/Pengeluaran TIDAK disentuh.`
      : (replaceMonths.length > 0
          ? `Simpan ${chosen.length} bulan terpilih ke Cloud?\n\nBulan yang sudah ada data di Cloud (${replaceMonths.map(m => formatMonthLabel(m.monthId)).join(", ")}) akan diganti bersih agar tidak ada transaksi ganda. Bulan lain (seperti November/Desember) TIDAK tersentuh.`
          : `Simpan ${chosen.length} bulan laporan keuangan ke Cloud Firestore?`);
    if (!confirm(confirmMsg)) return;

    const btn = document.getElementById("btnCommitFinExcel");
    if (btn) { btn.disabled = true; btn.textContent = "Menyimpan ke Cloud..."; }

    try {
      const email = getState().profile?.email || "admin@gsm";
      const nowIso = new Date().toISOString();
      const chosenIds = new Set(chosen.map(m => m.monthId));
      const existingCloudSigs = new Set(fin.sales.map(makeStrictSaleSig));
      const seenLocalSigs = new Set();
      const ops = [];

      // 1. In 'all' mode, clean existing docs ONLY for the explicitly selected months (prevents ANY duplication)
      // In 'produk_only' mode, NEVER delete existing Cloud records — append strictly non-duplicate Produk rows only!
      if (!isProdukOnly) {
        fin.sales.forEach(s => {
          const m = s.monthId || (s.date || "").slice(0, 7);
          if (chosenIds.has(m)) ops.push({ type: "del", col: "financeSales", id: s.id });
        });
        fin.expenses.forEach(x => {
          const m = x.monthId || (x.date || "").slice(0, 7);
          if (chosenIds.has(m)) ops.push({ type: "del", col: "financeExpenses", id: x.id });
        });
      }

      // 2. Write verified sales & expenses
      let totalSales = 0;
      let totalExp = 0;
      for (const m of chosen) {
        for (const s of m.sales) {
          if (isProdukOnly) {
            if (s.category !== "Produk") continue;
            const sig = makeStrictSaleSig(s);
            if (existingCloudSigs.has(sig) || seenLocalSigs.has(sig)) continue;
            seenLocalSigs.add(sig);
          }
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
        if (!isProdukOnly) {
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

  // ==================== SUB-TAB 4: PENGELOLAAN UANG MODAL & LABA PER PRODUK ====================
  function renderModalProdukPanel(admin) {
    const panel = document.getElementById("finPanelModalProduk");
    if (!panel) return;

    const analytics = computeProductCapitalAnalytics({
      products: fin.products,
      capitalTxs: fin.capitalTxs,
      sales: fin.sales,
      monthId: fin.selectedMonth
    });
    const t = analytics.totals;
    const periodLabel = formatMonthLabel(fin.selectedMonth);
    const filteredCards = fin.capitalFilterProduct === "semua"
      ? analytics.productCards
      : analytics.productCards.filter(c => c.product.id === fin.capitalFilterProduct);
    const periodTxsFiltered = fin.capitalFilterProduct === "semua"
      ? analytics.periodTxs
      : analytics.periodTxs.filter(x => x.productId === fin.capitalFilterProduct);
    const allTxsFiltered = fin.capitalFilterProduct === "semua"
      ? analytics.allTxs
      : analytics.allTxs.filter(x => x.productId === fin.capitalFilterProduct);
    const isAllLedger = fin.capitalLedgerScope === "all";
    const filteredTxs = isAllLedger ? allTxsFiltered : periodTxsFiltered;

    const kpiHtml = `
      <div class="fin-stat-grid" style="grid-template-columns:repeat(auto-fit,minmax(210px,1fr));margin-bottom:14px;">
        <div class="fin-stat-card" style="border-left:4px solid #0284C7;">
          <div class="fin-stat-label">💰 Modal Disetor (Kumulatif)</div>
          <div class="fin-stat-val mono">${formatRpFinance(t.modalNetDisetor)}</div>
          <div class="fin-stat-sub">Masuk: ${formatRpFinance(t.modalMasukCum)}${t.modalTarikCum > 0 ? ` • Tarik: ${formatRpFinance(t.modalTarikCum)}` : ""}</div>
        </div>
        <div class="fin-stat-card" style="border-left:4px solid #D97706;">
          <div class="fin-stat-label">🔄 Putaran Belanja &amp; HPP Kembali</div>
          <div class="fin-stat-val mono">${formatRpFinance(t.hppKembaliCum)}</div>
          <div class="fin-stat-sub">HPP Kembali • Belanja Stok: <strong>${formatRpFinance(t.belanjaStokCum)}</strong></div>
        </div>
        <div class="fin-stat-card" style="border-left:4px solid ${t.saldoKasModal >= 0 ? "#059669" : "#DC2626"};background:${t.saldoKasModal >= 0 ? "#F0FDF4" : "#FEF2F2"};">
          <div class="fin-stat-label">🏦 Saldo Kas Modal Siap Putar</div>
          <div class="fin-stat-val mono" style="color:${t.saldoKasModal >= 0 ? "#065F46" : "#991B1B"};">${formatRpFinance(t.saldoKasModal)}</div>
          <div class="fin-stat-sub">Aset Stok: ${formatRpFinance(t.nilaiAsetStok)} • Total Modal: <strong>${formatRpFinance(t.totalAsetModal)}</strong></div>
        </div>
        <div class="fin-stat-card" style="border-left:4px solid #7C3AED;background:#FAF5FF;">
          <div class="fin-stat-label">📈 Untung Bersih Produk (${esc(periodLabel)})</div>
          <div class="fin-stat-val mono" style="color:${t.profitBersih >= 0 ? "#5B21B6" : "#991B1B"};">${formatRpFinance(t.profitBersih)}</div>
          <div class="fin-stat-sub">Omzet ${formatRpFinance(t.omzet)} − HPP ${formatRpFinance(t.hppTerjual)} − Keluar ${formatRpFinance(t.pengeluaranProduk)}</div>
        </div>
      </div>
    `;

    const cardsHtml = filteredCards.map(c => {
      const p = c.product;
      const netColor = c.profitBersih >= 0 ? "#065F46" : "#991B1B";
      const kasColor = c.saldoKasModal >= 0 ? "#0369A1" : "#B91C1C";
      const marginBadge = c.omzet > 0
        ? `<span class="badge-soft" style="background:${c.profitBersih >= 0 ? "#DCFCE7" : "#FEE2E2"};color:${netColor};font-weight:700;">Margin ${String(c.marginBersihPct).replace(".", ",")}%</span>`
        : `<span class="badge-soft" style="font-size:11px;">Belum ada penjualan di periode ini</span>`;
      const bepBadge = c.bepText
        ? `<span class="badge-soft" style="background:${c.bepReached ? "#ECFDF5" : "#FEF3C7"};color:${c.bepReached ? "#065F46" : "#92400E"};font-size:11px;">${esc(c.bepText)}</span>`
        : "";
      const stokInfo = c.hasStockTracking
        ? `<strong>${c.stokSisa} ${esc(p.unitLabel || "pcs")}</strong> <span class="muted-sm">(Masuk ${c.stokMasukCum} − Terjual ${c.qtyTerjualCum} • Aset ${formatRpFinance(c.nilaiAsetStok)})</span>`
        : `<span class="muted-sm">Belum catat stok awal/belanja (Terjual kumulatif: ${c.qtyTerjualCum} ${esc(p.unitLabel || "pcs")})</span>`;

      return `
        <div class="card-block" style="margin-bottom:12px;border-left:4px solid #0D9488;">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap;margin-bottom:10px;">
            <div>
              <div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap;">
                <h3 style="margin:0;font-size:16px;">🌿 ${esc(p.name)}</h3>
                <span class="badge-soft" style="font-size:11px;">${esc(p.categoryLabel || "Produk GSM")}</span>
                ${marginBadge}
                ${bepBadge}
              </div>
              <div class="muted-sm" style="margin-top:3px;">
                HPP acuan: <strong>${formatRpFinance(c.avgBatchHpp)}/${esc(p.unitLabel || "pcs")}</strong> •
                Harga jual: <strong>${formatRpFinance(p.sellPrice)}/${esc(p.unitLabel || "pcs")}</strong>
                ${p.notes ? ` • ${esc(p.notes)}` : ""}
              </div>
            </div>
            ${admin ? `
              <div style="display:flex;gap:5px;flex-wrap:wrap;">
                <button type="button" class="btn-sm btn-sm-primary" onclick="app.openFinanceCapitalTxModal('${esc(p.id)}','modal_in')">💰 + Modal</button>
                <button type="button" class="btn-sm" style="background:#FFFBEB;border-color:#FCD34D;color:#92400E;" onclick="app.openFinanceCapitalTxModal('${esc(p.id)}','restock')">📦 + Belanja Stok</button>
                <button type="button" class="btn-sm" style="background:#FEF2F2;border-color:#FECACA;color:#991B1B;" onclick="app.openFinanceCapitalTxModal('${esc(p.id)}','prod_expense')">🧾 + Pengeluaran</button>
                <button type="button" class="btn-sm" onclick="app.openFinanceProductModal('${esc(p.id)}')">✏️ Edit</button>
              </div>
            ` : ""}
          </div>

          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:10px;">
            <!-- Kolom Kiri: Laba Rugi Periode Terpilih -->
            <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;padding:10px 12px;">
              <div style="font-size:11px;font-weight:800;letter-spacing:0.04em;color:#475569;margin-bottom:6px;">📊 LABA RUGI (${esc(periodLabel.toUpperCase())})</div>
              <div style="display:flex;justify-content:space-between;font-size:12.5px;padding:2px 0;">
                <span>Omzet (${c.qtyTerjual} ${esc(p.unitLabel || "pcs")} • ${c.salesCount}× transaksi)</span>
                <strong class="mono">${formatRpFinance(c.omzet)}</strong>
              </div>
              <div style="display:flex;justify-content:space-between;font-size:12.5px;padding:2px 0;color:#64748B;">
                <span>(-) HPP / Modal Terjual → balik ke Kas Modal</span>
                <span class="mono">${formatRpFinance(c.hppTerjual)}</span>
              </div>
              <div style="display:flex;justify-content:space-between;font-size:12.5px;padding:2px 0;">
                <span>Profit Kotor Produk</span>
                <strong class="mono">${formatRpFinance(c.profitKotor)}</strong>
              </div>
              <div style="display:flex;justify-content:space-between;font-size:12.5px;padding:2px 0;color:#B91C1C;">
                <span>(-) Pengeluaran Khusus Produk</span>
                <span class="mono">${formatRpFinance(c.pengeluaranProduk)}</span>
              </div>
              <div style="display:flex;justify-content:space-between;font-size:13.5px;padding:6px 0 0;margin-top:4px;border-top:1px dashed #CBD5E1;color:${netColor};">
                <strong>Keuntungan Bersih</strong>
                <strong class="mono">${formatRpFinance(c.profitBersih)}</strong>
              </div>
            </div>

            <!-- Kolom Kanan: Dompet Kas Modal & Stok Kumulatif -->
            <div style="background:#F0F9FF;border:1px solid #BAE6FD;border-radius:10px;padding:10px 12px;">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:6px;">
                <div style="font-size:11px;font-weight:800;letter-spacing:0.04em;color:#0369A1;">🏦 DOMPET KAS MODAL &amp; STOK (MULAI JAN 2027)</div>
                ${admin ? `<button type="button" class="btn-sm no-print" style="padding:2px 8px;font-size:11px;background:#fff;border-color:#7DD3FC;color:#0369A1;font-weight:700;" onclick="app.openFinanceWalletEditModal('${esc(p.id)}')">✏️ Edit Dompet Kas</button>` : ""}
              </div>
              <div style="display:flex;justify-content:space-between;font-size:12.5px;padding:2px 0;">
                <span>Modal Disetor (Awal + Top-Up − Tarik)</span>
                <strong class="mono">${formatRpFinance(c.modalNetDisetor)}</strong>
              </div>
              <div style="display:flex;justify-content:space-between;font-size:12.5px;padding:2px 0;color:#B45309;">
                <span>(-) Belanja Bahan / Stok Produksi</span>
                <span class="mono">${formatRpFinance(c.belanjaStokCum)}</span>
              </div>
              <div style="display:flex;justify-content:space-between;font-size:12.5px;padding:2px 0;color:#047857;">
                <span>(+) Modal Kembali dari Penjualan (HPP)</span>
                <span class="mono">${formatRpFinance(c.hppKembaliCum)}</span>
              </div>
              <div style="display:flex;justify-content:space-between;font-size:13.5px;padding:6px 0 2px;margin-top:4px;border-top:1px dashed #7DD3FC;color:${kasColor};">
                <strong>Saldo Kas Modal Siap Putar</strong>
                <strong class="mono">${formatRpFinance(c.saldoKasModal)}</strong>
              </div>
              <div style="font-size:11.5px;margin-top:4px;padding-top:4px;border-top:1px solid #E0F2FE;">
                📦 Sisa Stok: ${stokInfo}
              </div>
            </div>
          </div>
        </div>
      `;
    }).join("");

    const ledgerRowsHtml = filteredTxs.length ? `
      <div class="table-scroll">
        <table class="raker-table" style="min-width:680px;font-size:12px;">
          <thead>
            <tr>
              <th>Tanggal</th>
              <th>Produk</th>
              <th>Jenis Mutasi</th>
              <th>Keterangan</th>
              <th class="num">Qty</th>
              <th class="num">Nominal</th>
              <th>Nota</th>
              ${admin ? `<th class="no-print">Aksi</th>` : ""}
            </tr>
          </thead>
          <tbody>
            ${filteredTxs.map(tx => {
              const meta = CAPITAL_TX_TYPES[tx.txType] || { short: tx.txType, tone: "in" };
              const pillBg = meta.tone === "in" ? "#DCFCE7;color:#166534"
                : (meta.tone === "stock" ? "#FEF3C7;color:#92400E"
                  : (meta.tone === "exp" ? "#FEE2E2;color:#991B1B" : "#E0E7FF;color:#3730A3"));
              return `
                <tr>
                  <td class="mono" style="white-space:nowrap;">${formatDateShortTable(tx.date)}</td>
                  <td><strong>${esc(tx.productName || "Kas Modal Umum")}</strong></td>
                  <td><span class="badge-soft" style="background:${pillBg};font-size:10.5px;">${esc(meta.short)}</span></td>
                  <td>
                    ${esc(tx.description)}
                    ${tx.note ? `<div class="muted-sm" style="font-size:10.5px;">${esc(tx.note)}</div>` : ""}
                  </td>
                  <td class="num mono">${tx.qty > 0 ? tx.qty : "-"}</td>
                  <td class="num mono"><strong>${formatRpFinance(tx.amount)}</strong></td>
                  <td>
                    ${admin
                      ? `<button type="button" class="btn-sm" onclick="app.toggleFinanceCapitalTxNota('${esc(tx.id)}')">${tx.hasNota ? "✅ Ada" : "⬜ Belum"}</button>`
                      : (tx.hasNota ? "✅" : "⬜")}
                  </td>
                  ${admin ? `
                    <td class="no-print" style="white-space:nowrap;">
                      <button type="button" class="btn-sm" onclick="app.openFinanceCapitalTxModal('${esc(tx.productId)}','${esc(tx.txType)}','${esc(tx.id)}')">✏️</button>
                      <button type="button" class="btn-sm btn-sm-danger" onclick="app.deleteFinanceCapitalTx('${esc(tx.id)}')">🗑️</button>
                    </td>
                  ` : ""}
                </tr>
              `;
            }).join("")}
          </tbody>
        </table>
      </div>
    ` : `<div class="empty-state" style="padding:20px 12px;">Belum ada mutasi kas modal / belanja stok / pengeluaran produk pada periode <strong>${esc(periodLabel)}</strong>. Klik tombol <strong>💰 + Modal</strong>, <strong>📦 + Belanja Stok</strong>, atau <strong>🧾 + Pengeluaran</strong> di kartu produk di atas.</div>`;

    panel.innerHTML = `
      <div class="card-block" style="margin-bottom:12px;">
        <div class="card-block-head" style="margin-bottom:12px;">
          <div>
            <h3>4. Pengelolaan Uang Modal &amp; Laba per Produk</h3>
            <p class="muted-sm">Memisahkan <strong>Kas Modal Berputar</strong> (Modal Awal − Belanja Stok + HPP Terjual) dari <strong>Keuntungan Bersih Produk</strong> agar modal usaha GSM tetap utuh</p>
          </div>
          <div class="no-print" style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
            <select class="select-input" style="width:auto;min-width:165px;" onchange="app.setFinanceCapitalFilterProduct(this.value)">
              <option value="semua" ${fin.capitalFilterProduct === "semua" ? "selected" : ""}>🌿 Semua Produk (${fin.products.length})</option>
              ${fin.products.map(p => `<option value="${esc(p.id)}" ${fin.capitalFilterProduct === p.id ? "selected" : ""}>${esc(p.name)}</option>`).join("")}
            </select>
            <button type="button" class="btn-sm" onclick="app.printFinancePdf('modal_produk')">🖨️ PDF Modal Produk</button>
            <button type="button" class="btn-secondary" onclick="app.copyFinanceCapitalWa()">📋 Salin Laporan WA</button>
            ${admin ? `<button type="button" class="btn-sm" style="background:#FEF2F2;border-color:#FECACA;color:#991B1B;" onclick="app.resetFinanceCapitalBook('')" title="Hapus catatan uji coba mutasi modal/stok &amp; mulai bersih dari Rp0 per Januari 2027">🧹 Reset Dompet Kas (0)</button>` : ""}
            ${admin ? `<button type="button" class="btn-secondary" onclick="app.openFinanceCapitalTxModal('','modal_in')">+ Mutasi Modal / Belanja</button>` : ""}
            ${admin ? `<button type="button" class="btn-primary" onclick="app.openFinanceProductModal()">+ Tambah Produk</button>` : ""}
          </div>
        </div>
        ${kpiHtml}
      </div>

      ${analytics.isPreCapitalEra ? `
        <div class="info-strip-soap no-print" style="margin-bottom:12px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;background:#EFF6FF;border-color:#BFDBFE;">
          <div style="font-size:12.5px;color:#1E3A8A;">
            <strong>📌 Dompet Kas Modal &amp; Stok dimulai bersih sejak Januari 2027.</strong>
            Data penjualan Jan–Des 2026 tetap tampil utuh di kolom <em>Laba Rugi</em> kiri untuk hitungan manual Anda, dan tidak dicampur ke Dompet Kas 2027.
          </div>
          <button type="button" class="btn-sm btn-sm-primary" onclick="app.selectFinanceMonth('${CAPITAL_START_MONTH}')">➡️ Buka Januari 2027</button>
        </div>
      ` : ""}

      ${cardsHtml}

      <div class="card-block">
        <div class="card-block-head">
          <div>
            <h3>📒 Buku Besar Kas Modal &amp; Pengeluaran Produk (${isAllLedger ? "Semua Riwayat Kumulatif" : esc(periodLabel)})</h3>
            <p class="muted-sm">Riwayat modal masuk/tarik, belanja stok/produksi batch, dan pengeluaran khusus produk</p>
          </div>
          <span class="badge-soft">${filteredTxs.length} mutasi</span>
        </div>
        <div class="unit-detail-filters no-print" style="margin-bottom:10px;">
          <button type="button" class="chip ${!isAllLedger ? "active" : ""}" onclick="app.setFinanceCapitalLedgerScope('period')">📅 Periode ${esc(periodLabel)} (${periodTxsFiltered.length})</button>
          <button type="button" class="chip ${isAllLedger ? "active" : ""}" onclick="app.setFinanceCapitalLedgerScope('all')">📚 Semua Riwayat Kumulatif (${allTxsFiltered.length})</button>
        </div>
        ${ledgerRowsHtml}
      </div>
    `;
  }

  function setCapitalFilterProduct(prodId) {
    fin.capitalFilterProduct = prodId || "semua";
    render();
  }

  function setCapitalLedgerScope(scope) {
    fin.capitalLedgerScope = scope === "all" ? "all" : "period";
    render();
  }

  function copyCapitalWa() {
    const analytics = computeProductCapitalAnalytics({
      products: fin.products,
      capitalTxs: fin.capitalTxs,
      sales: fin.sales,
      monthId: fin.selectedMonth
    });
    const txt = buildCapitalWaSummary(analytics, formatMonthLabel(fin.selectedMonth));
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(txt).then(() => showToast("📋 Ringkasan Modal & Laba Produk disalin untuk WA!"));
    } else {
      const ta = document.createElement("textarea");
      ta.value = txt;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
      showToast("📋 Ringkasan Modal & Laba Produk disalin untuk WA!");
    }
  }

  function openProductModal(productId = null) {
    if (!isAdmin()) return;
    const p = productId ? fin.products.find(x => x.id === productId) : null;
    fin.editingProductId = p ? p.id : null;
    document.getElementById("fpModalTitle").textContent = p ? `✏️ Edit Produk — ${p.name}` : "🌿 Tambah Produk Baru (Modal & Laba)";
    document.getElementById("fpName").value = p ? p.name : "";
    document.getElementById("fpCategory").value = p ? (p.categoryLabel || "Produk Pondok") : "Produk Pondok";
    document.getElementById("fpUnit").value = p ? (p.unitLabel || "pcs") : "pcs";
    document.getElementById("fpHpp").value = p ? (p.hppUnit || 0) : "";
    document.getElementById("fpSellPrice").value = p ? (p.sellPrice || 0) : "";
    document.getElementById("fpOpeningStock").value = p ? (p.openingStock || 0) : "0";
    document.getElementById("fpOpeningModal").value = "";
    document.getElementById("fpOpeningModalWrap")?.classList.toggle("hidden", Boolean(p));
    const walletBridge = document.getElementById("fpEditWalletBridge");
    if (walletBridge) {
      walletBridge.classList.toggle("hidden", !p);
      if (p) {
        const analytics = computeProductCapitalAnalytics({
          products: fin.products,
          capitalTxs: fin.capitalTxs,
          sales: fin.sales,
          monthId: fin.selectedMonth
        });
        const card = analytics.productCards.find(c => c.product.id === p.id);
        const sub = document.getElementById("fpEditWalletBridgeSub");
        if (sub && card) {
          sub.textContent = `Modal Disetor saat ini: ${formatRpFinance(card.modalNetDisetor)} • Belanja Stok: ${formatRpFinance(card.belanjaStokCum)} • Saldo Siap Putar: ${formatRpFinance(card.saldoKasModal)}`;
        }
      }
    }
    document.getElementById("fpKeywords").value = p ? (p.matchKeywords || []).join(", ") : "";
    document.getElementById("fpNotes").value = p ? (p.notes || "") : "";
    const syncCb = document.getElementById("fpSyncCatalog");
    if (syncCb) syncCb.checked = !p;
    document.getElementById("fpSyncCatalogWrap")?.classList.toggle("hidden", Boolean(p));
    const delBtn = document.getElementById("btnDeleteFinProduct");
    if (delBtn) delBtn.classList.toggle("hidden", !p || p.isDefault);
    document.getElementById("modalFinanceProduct")?.classList.remove("hidden");
  }

  async function submitProduct(e) {
    e.preventDefault();
    if (!isAdmin() || fin.savingProduct) return;
    const name = (document.getElementById("fpName")?.value || "").trim().slice(0, 120);
    if (!name) return;
    fin.savingProduct = true;
    const btn = document.getElementById("btnSaveFinProduct");
    if (btn) btn.disabled = true;

    try {
      const existing = fin.editingProductId ? fin.products.find(x => x.id === fin.editingProductId) : null;
      const productId = existing ? existing.id : `prod-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 32)}-${Date.now().toString(36).slice(-4)}`;
      const hppUnit = Math.max(0, Math.round(Number(document.getElementById("fpHpp")?.value) || 0));
      const sellPrice = Math.max(0, Math.round(Number(document.getElementById("fpSellPrice")?.value) || 0));
      const openingStock = Math.max(0, Number(document.getElementById("fpOpeningStock")?.value) || 0);
      const openingModal = existing ? 0 : Math.max(0, Math.round(Number(document.getElementById("fpOpeningModal")?.value) || 0));
      const rawKw = (document.getElementById("fpKeywords")?.value || "").trim();
      const kwList = rawKw
        ? rawKw.split(",").map(s => s.trim().toLowerCase()).filter(s => s.length >= 2).slice(0, 20)
        : [name.toLowerCase()];
      const categoryLabel = (document.getElementById("fpCategory")?.value || "Produk Pondok").trim().slice(0, 60);
      const unitLabel = (document.getElementById("fpUnit")?.value || "pcs").trim().slice(0, 30);
      const notes = (document.getElementById("fpNotes")?.value || "").trim().slice(0, 300);
      const email = getState().profile?.email || "admin@gsm";
      const nowIso = new Date().toISOString();

      const cloudExisting = fin.productDocs.find(x => x.id === productId);
      const payload = {
        id: productId,
        name,
        categoryLabel,
        unitLabel,
        hppUnit,
        sellPrice,
        openingStock,
        matchKeywords: kwList,
        active: true,
        notes,
        createdBy: cloudExisting?.createdBy || email,
        updatedAt: nowIso,
        updatedBy: email
      };

      const batch = writeBatch(db);
      batch.set(doc(db, "financeProducts", productId), payload);

      // Optional: also add to Master Katalog Penjualan Harian so it's immediately selectable in + Input Harian!
      if (!existing && document.getElementById("fpSyncCatalog")?.checked) {
        const catId = `cat-${productId}`.slice(0, 80);
        batch.set(doc(db, "financeCatalog", catId), {
          id: catId,
          name,
          category: "Produk",
          modalBucket: "produk",
          telegramPos: 3,
          modal: hppUnit,
          sellPrice,
          unitLabel,
          active: true,
          updatedAt: nowIso,
          updatedBy: email
        });
      }

      // Optional: auto-record initial Modal Awal transaction if filled!
      if (!existing && openingModal > 0) {
        const txId = slugId("fcap");
        const dateIso = getCapitalDefaultDate();
        batch.set(doc(db, "financeCapitalTx", txId), {
          id: txId,
          date: dateIso,
          monthId: dateIso.slice(0, 7),
          productId,
          productName: name,
          txType: "modal_in",
          description: `Modal awal produk ${name}`.slice(0, 200),
          amount: openingModal,
          qty: 0,
          hasNota: false,
          note: "Dibuat otomatis saat tambah produk baru",
          createdBy: email,
          updatedAt: nowIso,
          updatedBy: email
        });
      }

      await batch.commit();
      if (typeof writeAuditLog === "function") {
        writeAuditLog({
          entity: "financeProduct",
          docId: productId,
          action: existing ? "update" : "create",
          summary: `${existing ? "Ubah" : "Tambah"} produk terkelola ${name} (HPP ${formatRpFinance(hppUnit)}, Jual ${formatRpFinance(sellPrice)})`,
          before: existing ? { hppUnit: existing.hppUnit, sellPrice: existing.sellPrice, openingStock: existing.openingStock } : null,
          after: { hppUnit, sellPrice, openingStock, openingModal }
        });
      }
      closeModal("modalFinanceProduct");
      showToast(`✅ Produk "${name}" tersimpan${openingModal > 0 ? ` + Modal awal ${formatRpFinance(openingModal)}` : ""}!`);
    } catch (err) {
      console.error("Save finance product error:", err);
      showToast("❌ Gagal menyimpan produk: " + err.message);
    } finally {
      fin.savingProduct = false;
      if (btn) btn.disabled = false;
    }
  }

  async function deleteProduct(productId) {
    if (!isAdmin()) return;
    const targetId = productId || fin.editingProductId;
    const p = fin.products.find(x => x.id === targetId);
    if (!p || p.isDefault) return;
    if (!confirm(`Hapus produk "${p.name}" dari daftar pengelolaan modal? (Mutasi lama tetap tersimpan di riwayat.)`)) return;
    try {
      await deleteDoc(doc(db, "financeProducts", p.id));
      closeModal("modalFinanceProduct");
      showToast(`🗑️ Produk "${p.name}" dihapus.`);
    } catch (err) {
      showToast("❌ Gagal menghapus produk: " + err.message);
    }
  }

  function openCapitalTxModal(productId = "", txType = "modal_in", txId = null) {
    if (!isAdmin()) return;
    const tx = txId ? fin.capitalTxs.find(x => x.id === txId) : null;
    fin.editingCapitalTxId = tx ? tx.id : null;

    const prodSel = document.getElementById("fcapProductId");
    if (prodSel) {
      prodSel.innerHTML = [
        ...fin.products.map(p => `<option value="${esc(p.id)}">🌿 ${esc(p.name)}</option>`),
        `<option value="umum">🏦 Kas Modal Umum (Gabungan)</option>`
      ].join("");
      prodSel.value = tx ? tx.productId : (productId || fin.products[0]?.id || "umum");
    }
    document.getElementById("fcapModalTitle").textContent = tx ? "✏️ Edit Mutasi Modal / Produk" : "💼 Catat Mutasi Modal / Belanja Stok / Pengeluaran Produk";
    document.getElementById("fcapTxType").value = tx ? tx.txType : (txType || "modal_in");
    document.getElementById("fcapDate").value = tx ? tx.date : getCapitalDefaultDate();
    document.getElementById("fcapDesc").value = tx ? tx.description : "";
    document.getElementById("fcapAmount").value = tx ? tx.amount : "";
    document.getElementById("fcapQty").value = tx ? (tx.qty || "") : "";
    document.getElementById("fcapHasNota").checked = tx ? Boolean(tx.hasNota) : true;
    document.getElementById("fcapNote").value = tx ? (tx.note || "") : "";
    onCapitalTxTypeChange();
    document.getElementById("modalFinanceCapitalTx")?.classList.remove("hidden");
  }

  function onCapitalTxTypeChange() {
    const t = document.getElementById("fcapTxType")?.value || "modal_in";
    const qtyWrap = document.getElementById("fcapQtyWrap");
    if (qtyWrap) qtyWrap.classList.toggle("hidden", t !== "restock");
    const descEl = document.getElementById("fcapDesc");
    if (descEl) {
      const ph = {
        modal_in: "Contoh: Modal awal produksi Jahe Santri / Suntikan modal",
        modal_out: "Contoh: Pengembalian modal ke kas Pondok",
        restock: "Contoh: Belanja jahe merah, gula aren, pouch & stiker batch #1",
        prod_expense: "Contoh: Kardus packing, ongkir kirim, brosur/tester produk"
      };
      descEl.placeholder = ph[t] || "";
    }
    updateCapitalHppHint();
  }

  function updateCapitalHppHint() {
    const hint = document.getElementById("fcapHppHint");
    if (!hint) return;
    const t = document.getElementById("fcapTxType")?.value || "modal_in";
    const amt = Number(document.getElementById("fcapAmount")?.value) || 0;
    const qty = Number(document.getElementById("fcapQty")?.value) || 0;
    if (t === "restock" && amt > 0 && qty > 0) {
      const hpp = Math.round(amt / qty);
      hint.innerHTML = `🧮 <strong>HPP Batch Otomatis:</strong> ${formatRpFinance(amt)} ÷ ${qty} unit = <strong>${formatRpFinance(hpp)} / unit</strong> (otomatis potong Kas Modal &amp; tambah Stok — tidak dihitung rugi!).`;
      hint.classList.remove("hidden");
    } else if (t === "modal_in") {
      hint.innerHTML = `💡 <strong>Suntik / Modal Awal</strong> menambah <strong>Saldo Kas Modal Siap Putar</strong> (tidak memengaruhi untung/rugi bulanan).`;
      hint.classList.remove("hidden");
    } else if (t === "prod_expense") {
      hint.innerHTML = `💡 <strong>Pengeluaran Khusus Produk</strong> memotong <strong>Profit Kotor Produk</strong> → menghasilkan <strong>Keuntungan Bersih</strong> (tidak memotong Kas Modal).`;
      hint.classList.remove("hidden");
    } else {
      hint.classList.add("hidden");
    }
  }

  async function submitCapitalTx(e) {
    e.preventDefault();
    if (!isAdmin() || fin.savingCapitalTx) return;
    fin.savingCapitalTx = true;
    const btn = document.getElementById("btnSaveFinCapitalTx");
    if (btn) btn.disabled = true;

    try {
      const existing = fin.editingCapitalTxId ? fin.capitalTxs.find(x => x.id === fin.editingCapitalTxId) : null;
      const txId = existing ? existing.id : slugId("fcap");
      const productId = document.getElementById("fcapProductId")?.value || "umum";
      const prodObj = fin.products.find(p => p.id === productId);
      const productName = prodObj ? prodObj.name : "Kas Modal Umum";
      const txType = document.getElementById("fcapTxType")?.value || "modal_in";
      const date = document.getElementById("fcapDate")?.value || getDefaultDateForSelectedMonth();
      const description = (document.getElementById("fcapDesc")?.value || "").trim().slice(0, 200);
      const amount = Math.max(0, Math.round(Number(document.getElementById("fcapAmount")?.value) || 0));
      const qty = txType === "restock" ? Math.max(0, Number(document.getElementById("fcapQty")?.value) || 0) : 0;
      const hasNota = Boolean(document.getElementById("fcapHasNota")?.checked);
      const note = (document.getElementById("fcapNote")?.value || "").trim().slice(0, 300);
      if (!description || !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("Tanggal & keterangan wajib diisi.");

      const email = getState().profile?.email || "admin@gsm";
      const nowIso = new Date().toISOString();
      const payload = {
        id: txId,
        date,
        monthId: date.slice(0, 7),
        productId,
        productName,
        txType,
        description,
        amount,
        qty,
        hasNota,
        note,
        createdBy: existing?.createdBy || email,
        updatedAt: nowIso,
        updatedBy: email
      };

      await setDoc(doc(db, "financeCapitalTx", txId), payload);
      if (typeof writeAuditLog === "function") {
        writeAuditLog({
          entity: "financeCapitalTx",
          docId: txId,
          action: existing ? "update" : "create",
          summary: `${CAPITAL_TX_TYPES[txType]?.short || txType} ${productName}: ${description} (${formatRpFinance(amount)}${qty > 0 ? `, ${qty} unit` : ""})`,
          before: existing ? { amount: existing.amount, qty: existing.qty, txType: existing.txType } : null,
          after: { amount, qty, txType, productName }
        });
      }
      closeModal("modalFinanceCapitalTx");
      showToast(`✅ Mutasi ${CAPITAL_TX_TYPES[txType]?.short || "modal"} ${productName} tersimpan!`);
    } catch (err) {
      console.error("Save capital tx error:", err);
      showToast("❌ Gagal menyimpan mutasi: " + err.message);
    } finally {
      fin.savingCapitalTx = false;
      if (btn) btn.disabled = false;
    }
  }

  async function toggleCapitalTxNota(txId) {
    if (!isAdmin()) return;
    const tx = fin.capitalTxs.find(x => x.id === txId);
    if (!tx) return;
    try {
      await setDoc(doc(db, "financeCapitalTx", txId), {
        ...tx,
        hasNota: !tx.hasNota,
        updatedAt: new Date().toISOString(),
        updatedBy: getState().profile?.email || "admin@gsm"
      });
    } catch (err) {
      showToast("❌ Gagal ubah status nota: " + err.message);
    }
  }

  async function deleteCapitalTx(txId) {
    if (!isAdmin()) return;
    const tx = fin.capitalTxs.find(x => x.id === txId);
    if (!tx) return;
    if (!confirm(`Hapus mutasi "${tx.description}" (${formatRpFinance(tx.amount)}) dari Buku Kas Modal?`)) return;
    try {
      await deleteDoc(doc(db, "financeCapitalTx", txId));
      showToast("🗑️ Mutasi kas modal dihapus.");
    } catch (err) {
      showToast("❌ Gagal menghapus: " + err.message);
    }
  }

  function switchProductToWalletModal() {
    const pid = fin.editingProductId;
    closeModal("modalFinanceProduct");
    if (pid) openWalletEditModal(pid);
  }

  function openWalletEditModal(productId = null) {
    if (!isAdmin()) return;
    fin.walletEditProductId = productId || fin.products[0]?.id || "umum";
    renderWalletEditModal();
    document.getElementById("modalFinanceWalletEdit")?.classList.remove("hidden");
  }

  function renderWalletEditModal() {
    const pid = fin.walletEditProductId || fin.products[0]?.id || "umum";
    const sel = document.getElementById("fwProductSelect");
    if (sel) {
      sel.innerHTML = [
        ...fin.products.map(p => `<option value="${esc(p.id)}">🌿 ${esc(p.name)}</option>`),
        `<option value="umum">🏦 Kas Modal Umum (Gabungan)</option>`
      ].join("");
      sel.value = pid;
    }

    const rawCutoff = /^\d{4}-ALL$/.test(String(fin.selectedMonth || ""))
      ? `${String(fin.selectedMonth).slice(0, 4)}-12`
      : (fin.selectedMonth || "9999-12");
    const todayMonth = (getState().todayIso || `${CAPITAL_START_MONTH}-01`).slice(0, 7);
    const effMonthForWallet = rawCutoff < CAPITAL_START_MONTH
      ? (todayMonth >= CAPITAL_START_MONTH ? todayMonth : CAPITAL_START_MONTH)
      : fin.selectedMonth;
    const effCutoff = /^\d{4}-ALL$/.test(String(effMonthForWallet || ""))
      ? `${String(effMonthForWallet).slice(0, 4)}-12`
      : (effMonthForWallet || "9999-12");

    const analytics = computeProductCapitalAnalytics({
      products: fin.products,
      capitalTxs: fin.capitalTxs,
      sales: fin.sales,
      monthId: effMonthForWallet
    });
    const isUmum = pid === "umum";
    const prod = isUmum ? null : fin.products.find(p => p.id === pid);
    const card = isUmum ? null : analytics.productCards.find(c => c.product.id === pid);
    const prodName = isUmum ? "Kas Modal Umum" : (prod?.name || pid);

    const knownProdIds = new Set(fin.products.map(p => p.id));
    const prodAllTxs = fin.capitalTxs.filter(tx => (
      isUmum
        ? (tx.productId === "umum" || !knownProdIds.has(tx.productId))
        : tx.productId === pid
    ));
    const prodCumTxs = prodAllTxs.filter(tx => {
      const m = tx.monthId || (tx.date || "").slice(0, 7);
      return m >= CAPITAL_START_MONTH && m <= effCutoff;
    });

    const modalMasukCum = card ? card.modalMasukCum : prodCumTxs.filter(t => t.txType === "modal_in").reduce((a, t) => a + (Number(t.amount) || 0), 0);
    const modalTarikCum = card ? card.modalTarikCum : prodCumTxs.filter(t => t.txType === "modal_out").reduce((a, t) => a + (Number(t.amount) || 0), 0);
    const modalNetDisetor = modalMasukCum - modalTarikCum;
    const belanjaStokCum = card ? card.belanjaStokCum : prodCumTxs.filter(t => t.txType === "restock").reduce((a, t) => a + (Number(t.amount) || 0), 0);
    const hppKembaliCum = card ? card.hppKembaliCum : 0;
    const saldoKasModal = card ? card.saldoKasModal : (modalNetDisetor - belanjaStokCum);

    const titleEl = document.getElementById("fwModalTitle");
    if (titleEl) titleEl.textContent = `🏦 Edit Dompet Kas — ${prodName}`;

    const stripEl = document.getElementById("fwSummaryStrip");
    if (stripEl) {
      const stokSummary = card
        ? (card.hasStockTracking
            ? `Sisa Stok: <strong>${card.stokSisa} ${esc(prod?.unitLabel || "pcs")}</strong> (Awal ${prod?.openingStock || 0} + Belanja ${card.stokMasukCum - (prod?.openingStock || 0)} − Terjual ${card.qtyTerjualCum})`
            : `Stok Awal: <strong>${prod?.openingStock || 0} ${esc(prod?.unitLabel || "pcs")}</strong> • Terjual kumulatif: ${card.qtyTerjualCum}`)
        : "Dompet modal gabungan lintas produk";
      stripEl.innerHTML = `
        <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px;font-size:12.5px;">
          <span>Modal Disetor: <strong class="mono">${formatRpFinance(modalNetDisetor)}</strong></span>
          <span style="color:#B45309;">Belanja Stok: <strong class="mono">${formatRpFinance(belanjaStokCum)}</strong></span>
          ${!isUmum ? `<span style="color:#047857;">HPP Kembali: <strong class="mono">${formatRpFinance(hppKembaliCum)}</strong></span>` : ""}
          <span style="color:${saldoKasModal >= 0 ? "#0369A1" : "#B91C1C"};">Saldo Siap Putar: <strong class="mono">${formatRpFinance(saldoKasModal)}</strong></span>
        </div>
        <div class="muted-sm" style="margin-top:4px;font-size:11.5px;">📦 ${stokSummary}</div>
      `;
    }

    const modalInput = document.getElementById("fwTargetModalNet");
    if (modalInput) modalInput.value = String(Math.max(0, Math.round(modalNetDisetor)));

    const modalInCumList = prodCumTxs.filter(t => t.txType === "modal_in");
    const modalOutCumList = prodCumTxs.filter(t => t.txType === "modal_out");
    const hintEl = document.getElementById("fwModalNetHint");
    if (hintEl) {
      if (modalInCumList.length === 1 && modalOutCumList.length === 0) {
        hintEl.textContent = "Akan langsung mengubah nominal catatan Modal Masuk yang ada (atau menghapusnya jika diisi 0).";
      } else if (modalInCumList.length === 0 && modalOutCumList.length === 0) {
        hintEl.textContent = "Belum ada catatan Modal Disetor; mengisi nominal akan mencatat Modal Masuk awal.";
      } else {
        hintEl.textContent = `Terdapat ${modalInCumList.length + modalOutCumList.length} mutasi modal; menyimpan akan menambah baris koreksi selisih, atau edit langsung barisnya di tabel bawah.`;
      }
    }

    const stockWrap = document.getElementById("fwOpeningStockWrap");
    if (stockWrap) stockWrap.classList.toggle("hidden", isUmum);
    const stockInput = document.getElementById("fwOpeningStock");
    if (stockInput && !isUmum) stockInput.value = String(Number(prod?.openingStock) || 0);

    const quickBtns = document.getElementById("fwQuickAddBtns");
    if (quickBtns) {
      quickBtns.innerHTML = `
        <button type="button" class="btn-sm btn-sm-primary" onclick="app.openFinanceCapitalTxModal('${esc(pid)}','modal_in')">💰 + Modal</button>
        <button type="button" class="btn-sm" style="background:#FFFBEB;border-color:#FCD34D;color:#92400E;" onclick="app.openFinanceCapitalTxModal('${esc(pid)}','restock')">📦 + Belanja Stok</button>
        <button type="button" class="btn-sm" style="background:#EEF2FF;border-color:#C7D2FE;color:#3730A3;" onclick="app.openFinanceCapitalTxModal('${esc(pid)}','modal_out')">🏦 + Tarik Modal</button>
        <button type="button" class="btn-sm" style="background:#FEF2F2;border-color:#FECACA;color:#991B1B;" onclick="app.openFinanceCapitalTxModal('${esc(pid)}','prod_expense')">🧾 + Pengeluaran</button>
      `;
    }

    const listWrap = document.getElementById("fwTxListWrap");
    if (listWrap) {
      if (prodAllTxs.length === 0) {
        listWrap.innerHTML = `<div class="empty-state" style="padding:16px 12px;font-size:12px;">Belum ada riwayat mutasi modal / belanja stok / pengeluaran untuk <strong>${esc(prodName)}</strong>.</div>`;
      } else {
        listWrap.innerHTML = `
          <div class="table-scroll" style="max-height:260px;overflow-y:auto;">
            <table class="raker-table" style="min-width:560px;font-size:11.5px;">
              <thead>
                <tr>
                  <th>Tanggal</th>
                  <th>Jenis</th>
                  <th>Keterangan</th>
                  <th class="num">Qty</th>
                  <th class="num">Nominal</th>
                  <th style="text-align:center;">Aksi</th>
                </tr>
              </thead>
              <tbody>
                ${prodAllTxs.map(tx => {
                  const meta = CAPITAL_TX_TYPES[tx.txType] || { short: tx.txType, tone: "in" };
                  const pillBg = meta.tone === "in" ? "#DCFCE7;color:#166534"
                    : (meta.tone === "stock" ? "#FEF3C7;color:#92400E"
                      : (meta.tone === "exp" ? "#FEE2E2;color:#991B1B" : "#E0E7FF;color:#3730A3"));
                  return `
                    <tr>
                      <td class="mono" style="white-space:nowrap;">${formatDateShortTable(tx.date)}</td>
                      <td><span class="badge-soft" style="background:${pillBg};font-size:10px;">${esc(meta.short)}</span></td>
                      <td>
                        <strong>${esc(tx.description)}</strong>
                        ${tx.note ? `<div class="muted-sm" style="font-size:10px;">${esc(tx.note)}</div>` : ""}
                      </td>
                      <td class="num mono">${tx.qty > 0 ? tx.qty : "-"}</td>
                      <td class="num mono"><strong>${formatRpFinance(tx.amount)}</strong></td>
                      <td style="white-space:nowrap;text-align:center;">
                        <button type="button" class="btn-sm" title="Edit mutasi" onclick="app.openFinanceCapitalTxModal('${esc(tx.productId)}','${esc(tx.txType)}','${esc(tx.id)}')">✏️</button>
                        <button type="button" class="btn-sm btn-sm-danger" title="Hapus mutasi" onclick="app.deleteFinanceCapitalTx('${esc(tx.id)}')">🗑️</button>
                      </td>
                    </tr>
                  `;
                }).join("")}
              </tbody>
            </table>
          </div>
        `;
      }
    }
  }

  async function submitWalletQuickAdjust(e) {
    e.preventDefault();
    if (!isAdmin() || fin.savingWalletQuick) return;
    fin.savingWalletQuick = true;
    const btn = document.getElementById("btnSaveFinWalletQuick");
    if (btn) btn.disabled = true;

    try {
      const pid = fin.walletEditProductId || "umum";
      const isUmum = pid === "umum";
      const prod = isUmum ? null : fin.products.find(p => p.id === pid);
      const productName = isUmum ? "Kas Modal Umum" : (prod?.name || pid);
      const targetModalNet = Math.max(0, Math.round(Number(document.getElementById("fwTargetModalNet")?.value) || 0));
      const newOpeningStock = Math.max(0, Number(document.getElementById("fwOpeningStock")?.value) || 0);

      const rawCutoff = /^\d{4}-ALL$/.test(String(fin.selectedMonth || ""))
        ? `${String(fin.selectedMonth).slice(0, 4)}-12`
        : (fin.selectedMonth || "9999-12");
      const todayMonth = (getState().todayIso || `${CAPITAL_START_MONTH}-01`).slice(0, 7);
      const effCutoff = rawCutoff < CAPITAL_START_MONTH
        ? (todayMonth >= CAPITAL_START_MONTH ? todayMonth : CAPITAL_START_MONTH)
        : rawCutoff;
      const knownProdIds = new Set(fin.products.map(p => p.id));
      const prodCumTxs = fin.capitalTxs.filter(tx => {
        const matchProd = isUmum ? (tx.productId === "umum" || !knownProdIds.has(tx.productId)) : tx.productId === pid;
        if (!matchProd) return false;
        const m = tx.monthId || (tx.date || "").slice(0, 7);
        return m >= CAPITAL_START_MONTH && m <= effCutoff;
      });
      const modalInList = prodCumTxs.filter(t => t.txType === "modal_in");
      const modalOutList = prodCumTxs.filter(t => t.txType === "modal_out");
      const currentNet = modalInList.reduce((a, t) => a + (Number(t.amount) || 0), 0)
        - modalOutList.reduce((a, t) => a + (Number(t.amount) || 0), 0);

      const email = getState().profile?.email || "admin@gsm";
      const nowIso = new Date().toISOString();
      const batch = writeBatch(db);
      let hasChanges = false;
      const changeNotes = [];

      // 1. Koreksi Modal Disetor Net
      if (targetModalNet !== currentNet) {
        if (modalInList.length === 1 && modalOutList.length === 0) {
          const single = modalInList[0];
          if (targetModalNet === 0) {
            batch.delete(doc(db, "financeCapitalTx", single.id));
            changeNotes.push(`Hapus modal masuk ${formatRpFinance(single.amount)}`);
          } else {
            batch.set(doc(db, "financeCapitalTx", single.id), {
              id: single.id,
              date: single.date,
              monthId: single.monthId || single.date.slice(0, 7),
              productId: single.productId,
              productName: String(single.productName || productName).slice(0, 120),
              txType: "modal_in",
              description: String(single.description || `Modal disetor ${productName}`).slice(0, 200),
              amount: targetModalNet,
              qty: Number(single.qty) || 0,
              hasNota: Boolean(single.hasNota),
              note: String(single.note || "").slice(0, 300),
              createdBy: single.createdBy || email,
              updatedAt: nowIso,
              updatedBy: email
            });
            changeNotes.push(`Ubah modal ${formatRpFinance(single.amount)} → ${formatRpFinance(targetModalNet)}`);
          }
        } else if (modalInList.length === 0 && modalOutList.length === 0 && targetModalNet > 0) {
          const txId = slugId("fcap");
          const dateIso = getCapitalDefaultDate();
          batch.set(doc(db, "financeCapitalTx", txId), {
            id: txId,
            date: dateIso,
            monthId: dateIso.slice(0, 7),
            productId: pid,
            productName: productName.slice(0, 120),
            txType: "modal_in",
            description: `Modal disetor ${productName}`.slice(0, 200),
            amount: targetModalNet,
            qty: 0,
            hasNota: false,
            note: "Diset melalui Edit Dompet Kas",
            createdBy: email,
            updatedAt: nowIso,
            updatedBy: email
          });
          changeNotes.push(`Catat modal disetor ${formatRpFinance(targetModalNet)}`);
        } else {
          const diff = targetModalNet - currentNet;
          const txId = slugId("fcap");
          const dateIso = getCapitalDefaultDate();
          const txType = diff > 0 ? "modal_in" : "modal_out";
          batch.set(doc(db, "financeCapitalTx", txId), {
            id: txId,
            date: dateIso,
            monthId: dateIso.slice(0, 7),
            productId: pid,
            productName: productName.slice(0, 120),
            txType,
            description: `${diff > 0 ? "Koreksi tambah" : "Koreksi kurangi"} Modal Disetor ${productName}`.slice(0, 200),
            amount: Math.abs(diff),
            qty: 0,
            hasNota: false,
            note: `Penyesuaian Dompet Kas (${formatRpFinance(currentNet)} → ${formatRpFinance(targetModalNet)})`.slice(0, 300),
            createdBy: email,
            updatedAt: nowIso,
            updatedBy: email
          });
          changeNotes.push(`Koreksi modal ${formatRpFinance(currentNet)} → ${formatRpFinance(targetModalNet)}`);
        }
        hasChanges = true;
      }

      // 2. Koreksi Stok Awal Produk (strictly whitelisted fields for isValidFinanceProduct)
      if (!isUmum && prod && Number(prod.openingStock || 0) !== newOpeningStock) {
        const cloudExisting = fin.productDocs.find(x => x.id === pid);
        const kws = Array.isArray(prod.matchKeywords) && prod.matchKeywords.length
          ? prod.matchKeywords.slice(0, 20)
          : [String(prod.name || "").toLowerCase()];
        batch.set(doc(db, "financeProducts", pid), {
          id: prod.id,
          name: String(prod.name || "").slice(0, 120),
          categoryLabel: String(prod.categoryLabel || "Produk Pondok").slice(0, 60),
          unitLabel: String(prod.unitLabel || "pcs").slice(0, 30),
          hppUnit: Math.max(0, Math.round(Number(prod.hppUnit) || 0)),
          sellPrice: Math.max(0, Math.round(Number(prod.sellPrice) || 0)),
          openingStock: newOpeningStock,
          matchKeywords: kws,
          active: true,
          notes: String(prod.notes || "").slice(0, 300),
          createdBy: cloudExisting?.createdBy || email,
          updatedAt: nowIso,
          updatedBy: email
        });
        changeNotes.push(`Stok awal ${Number(prod.openingStock || 0)} → ${newOpeningStock}`);
        hasChanges = true;
      }

      if (!hasChanges) {
        showToast("ℹ️ Tidak ada perubahan angka pada Dompet Kas.");
        return;
      }

      await batch.commit();
      if (typeof writeAuditLog === "function") {
        writeAuditLog({
          entity: "financeCapitalTx",
          docId: `wallet-${pid}`,
          action: "update",
          summary: `Edit Dompet Kas ${productName}: ${changeNotes.join("; ")}`,
          before: { modalNetDisetor: currentNet, openingStock: prod ? Number(prod.openingStock || 0) : null },
          after: { modalNetDisetor: targetModalNet, openingStock: prod ? newOpeningStock : null }
        });
      }
      showToast(`✅ Dompet Kas "${productName}" berhasil diperbarui!`);
    } catch (err) {
      console.error("Save wallet quick adjust error:", err);
      showToast("❌ Gagal memperbarui Dompet Kas: " + err.message);
    } finally {
      fin.savingWalletQuick = false;
      if (btn) btn.disabled = false;
    }
  }

  async function resetCapitalBook2027(singleProductId = "") {
    if (!isAdmin()) return;
    const pid = String(singleProductId || "").trim();
    const isSingle = Boolean(pid);
    const isUmum = pid === "umum";
    const knownProdIds = new Set(fin.products.map(p => p.id));
    const singleProdObj = isSingle && !isUmum ? fin.products.find(p => p.id === pid) : null;
    const scopeName = isSingle
      ? (isUmum ? "Kas Modal Umum" : (singleProdObj?.name || pid))
      : "SEMUA PRODUK";

    const txsToDelete = fin.capitalTxs.filter(tx => {
      if (!isSingle) return true;
      if (isUmum) return tx.productId === "umum" || !knownProdIds.has(tx.productId);
      return tx.productId === pid;
    });
    const prodsToZero = isUmum
      ? []
      : fin.products.filter(p => {
          if (isSingle && p.id !== pid) return false;
          const cloudDoc = fin.productDocs.find(x => x.id === p.id);
          return Number(p.openingStock || 0) > 0 || Number(cloudDoc?.openingStock || 0) > 0;
        });

    if (txsToDelete.length === 0 && prodsToZero.length === 0) {
      if (fin.selectedMonth < CAPITAL_START_MONTH) {
        fin.selectedMonth = CAPITAL_START_MONTH;
        render();
      }
      showToast("✅ Dompet Kas Modal & Stok sudah bersih (Rp0 & Stok 0) mulai Januari 2027!");
      return;
    }

    const ok = confirm(
      `Reset bersih Dompet Kas Modal & Stok (${scopeName}) ke Rp0 & Stok 0 mulai Januari 2027?\n\n` +
      `• Menghapus ${txsToDelete.length} catatan mutasi modal / belanja stok / pengeluaran produk\n` +
      `• Mengatur Stok Awal ke 0 pada ${prodsToZero.length} produk\n` +
      `• Data Penjualan & Laba Rugi Jan–Des 2026 TETAP AMAN dan tidak dihapus.`
    );
    if (!ok) return;

    const email = getState().profile?.email || "admin@gsm";
    const nowIso = new Date().toISOString();
    try {
      const ops = [];
      for (const tx of txsToDelete) {
        ops.push({ type: "del", col: "financeCapitalTx", id: tx.id });
      }
      for (const prod of prodsToZero) {
        const cloudExisting = fin.productDocs.find(x => x.id === prod.id);
        const kws = Array.isArray(prod.matchKeywords) && prod.matchKeywords.length
          ? prod.matchKeywords.slice(0, 20)
          : [String(prod.name || "").toLowerCase()];
        ops.push({
          type: "set",
          col: "financeProducts",
          id: prod.id,
          data: {
            id: prod.id,
            name: String(prod.name || "").slice(0, 120),
            categoryLabel: String(prod.categoryLabel || "Produk Pondok").slice(0, 60),
            unitLabel: String(prod.unitLabel || "pcs").slice(0, 30),
            hppUnit: Math.max(0, Math.round(Number(prod.hppUnit) || 0)),
            sellPrice: Math.max(0, Math.round(Number(prod.sellPrice) || 0)),
            openingStock: 0,
            matchKeywords: kws,
            active: true,
            notes: String(prod.notes || "").slice(0, 300),
            createdBy: cloudExisting?.createdBy || email,
            updatedAt: nowIso,
            updatedBy: email
          }
        });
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
          entity: "financeCapitalTx",
          docId: `reset-2027-${pid || "all"}`,
          action: "delete",
          summary: `Reset Dompet Kas Modal (${scopeName}) mulai Jan 2027: hapus ${txsToDelete.length} mutasi, nol-kan stok awal ${prodsToZero.length} produk`,
          before: { txCount: txsToDelete.length, zeroedProducts: prodsToZero.map(p => p.name) },
          after: { capitalStartMonth: CAPITAL_START_MONTH }
        });
      }

      closeModal("modalFinanceWalletEdit");
      if (fin.selectedMonth < CAPITAL_START_MONTH) {
        fin.selectedMonth = CAPITAL_START_MONTH;
      }
      render();
      showToast(`✅ Dompet Kas Modal (${scopeName}) berhasil di-reset bersih mulai Januari 2027!`);
    } catch (err) {
      console.error("Reset capital book error:", err);
      showToast("❌ Gagal mereset Dompet Kas Modal: " + err.message);
    }
  }

  // ==================== SUB-TAB 5: DASHBOARD & REPORT KHUSUS DANA TALANGAN KAS GSM ====================
  function setTalanganScope(scope) {
    fin.talanganScope = scope === "all" ? "all" : "period";
    render();
  }

  function setTalanganCatFilter(cat) {
    fin.talanganCatFilter = cat || "semua";
    render();
  }

  function setTalanganStatusFilter(st) {
    fin.talanganStatusFilter = st || "semua";
    render();
  }

  function copyTalanganWa() {
    if (!isFinanceViewer()) return;
    const isAll = fin.talanganScope === "all";
    const stats = computeTalanganSummary(fin.expenses, isAll ? "" : fin.selectedMonth);
    const lbl = isAll ? "Semua Periode (Lintas Bulan)" : formatMonthLabel(fin.selectedMonth);
    const txt = buildTalanganWaSummary(stats, lbl);
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(txt).then(() => showToast("📋 Rekap WA Khusus Dana Talangan disalin!"));
    } else {
      const ta = document.createElement("textarea");
      ta.value = txt;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
      showToast("📋 Rekap WA Khusus Dana Talangan disalin!");
    }
  }

  async function toggleTalanganReimbursed(expId) {
    if (!isAdmin()) return;
    const existing = fin.expenses.find(x => x.id === expId);
    if (!existing) return;
    const tlg = parseExpenseTalangan(existing);
    if (!tlg.isTalangan) return;
    const nextReimbursed = !tlg.talanganReimbursed;
    const nextNote = packExpenseNote(tlg.publicNote, {
      ...tlg,
      talanganReimbursed: nextReimbursed,
      talanganReimbursedDate: nextReimbursed ? (getState().todayIso || existing.date) : ""
    });
    const userEmail = getState().profile.email;
    try {
      await setDoc(doc(db, "financeExpenses", expId), {
        id: existing.id,
        date: existing.date,
        monthId: existing.monthId || existing.date.slice(0, 7),
        type: existing.type,
        ...(existing.subCategory ? { subCategory: existing.subCategory } : {}),
        description: existing.description,
        hasNota: Boolean(existing.hasNota),
        amount: Number(existing.amount) || 0,
        note: nextNote,
        createdBy: existing.createdBy || userEmail,
        updatedAt: new Date().toISOString(),
        updatedBy: userEmail
      });
      if (typeof writeAuditLog === "function") {
        writeAuditLog({
          entity: "financeExpense",
          docId: expId,
          action: "update",
          summary: `Status talangan ${existing.description} (${formatRpFinance(existing.amount)}): ${nextReimbursed ? "Sudah Diganti" : "Belum Diganti"}`,
          before: { talanganReimbursed: tlg.talanganReimbursed },
          after: { talanganReimbursed: nextReimbursed }
        });
      }
      showToast(nextReimbursed ? "✅ Talangan ditandai SUDAH DIGANTI / LUNAS" : "⏳ Talangan dikembalikan ke BELUM DIGANTI");
    } catch (err) {
      showToast("❌ Gagal ubah status talangan: " + err.message);
    }
  }

  function renderTalanganPanel(admin) {
    const panel = document.getElementById("finPanelTalangan");
    if (!panel) return;

    const isAll = fin.talanganScope === "all";
    const periodLabel = formatMonthLabel(fin.selectedMonth);
    const periodStats = computeTalanganSummary(fin.expenses, fin.selectedMonth);
    const allStats = computeTalanganSummary(fin.expenses, "");
    const stats = isAll ? allStats : periodStats;
    const bc = stats.byCategory;

    let rows = [...stats.items];
    if (fin.talanganCatFilter !== "semua") {
      rows = rows.filter(r => r.tlg.talanganCategory === fin.talanganCatFilter);
    }
    if (fin.talanganStatusFilter === "belum") {
      rows = rows.filter(r => !r.tlg.talanganReimbursed);
    } else if (fin.talanganStatusFilter === "lunas") {
      rows = rows.filter(r => r.tlg.talanganReimbursed);
    }
    const filteredTotal = rows.reduce((a, r) => a + (Number(r.amount) || 0), 0);

    const kpiHtml = `
      <div class="fin-stat-grid" style="grid-template-columns:repeat(auto-fit,minmax(205px,1fr));margin-bottom:14px;">
        <div class="fin-stat-card" style="border-left:4px solid #D97706;background:#FFFBEB;">
          <div class="fin-stat-label">🤝 Total Uang Kas Ditalangkan</div>
          <div class="fin-stat-val mono" style="color:#92400E;">${formatRpFinance(stats.totalAmount)}</div>
          <div class="fin-stat-sub">${stats.count} transaksi (${isAll ? "Semua Bulan" : esc(periodLabel)})</div>
        </div>
        <div class="fin-stat-card" style="border-left:4px solid #0284C7;">
          <div class="fin-stat-label">💊 Talangan Beli Obat / Strip Cek</div>
          <div class="fin-stat-val mono">${formatRpFinance(bc.beli_obat.total)}</div>
          <div class="fin-stat-sub">${bc.beli_obat.count} item • Belum diganti: <strong>${formatRpFinance(bc.beli_obat.unpaidAmount)}</strong></div>
        </div>
        <div class="fin-stat-card" style="border-left:4px solid #059669;">
          <div class="fin-stat-label">🏥 Talangan Biaya Pengobatan</div>
          <div class="fin-stat-val mono">${formatRpFinance(bc.pengobatan.total)}</div>
          <div class="fin-stat-sub">${bc.pengobatan.count} item${bc.lainnya.count > 0 ? ` • Lainnya: ${formatRpFinance(bc.lainnya.total)}` : ` • Belum diganti: ${formatRpFinance(bc.pengobatan.unpaidAmount)}`}</div>
        </div>
        <div class="fin-stat-card" style="border-left:4px solid ${stats.unpaidAmount > 0 ? "#DC2626" : "#059669"};background:${stats.unpaidAmount > 0 ? "#FEF2F2" : "#F0FDF4"};">
          <div class="fin-stat-label">⏳ Belum Diganti (Piutang Kas GSM)</div>
          <div class="fin-stat-val mono" style="color:${stats.unpaidAmount > 0 ? "#991B1B" : "#065F46"};">${formatRpFinance(stats.unpaidAmount)}</div>
          <div class="fin-stat-sub">Sudah diganti: <strong>${formatRpFinance(stats.reimbursedAmount)}</strong>${!isAll && allStats.unpaidAmount !== stats.unpaidAmount ? ` • Lintas bln: ${formatRpFinance(allStats.unpaidAmount)}` : ""}</div>
        </div>
      </div>
    `;

    const tableHtml = rows.length ? `
      <div class="table-scroll">
        <table class="raker-table fin-table" style="min-width:680px;font-size:12.5px;">
          <thead>
            <tr>
              <th>Tanggal</th>
              <th>Pos Kas</th>
              <th>Keperluan</th>
              <th>Pengeluaran &amp; Detail Talangan</th>
              <th style="text-align:center;">Status Ganti</th>
              <th class="num-col">Nominal</th>
              ${admin ? `<th class="no-print" style="text-align:center;">Aksi</th>` : ""}
            </tr>
          </thead>
          <tbody>
            ${rows.map(e => {
              const catMeta = TALANGAN_CATEGORIES[e.tlg.talanganCategory] || TALANGAN_CATEGORIES.lainnya;
              const posLbl = e.type === "jasa_bhp" ? "Jasa & BHP" : "Operasional";
              const isLunas = Boolean(e.tlg.talanganReimbursed);
              return `
                <tr>
                  <td style="white-space:nowrap;">${formatDateShortTable(e.date)}</td>
                  <td style="white-space:nowrap;"><span class="badge-soft" style="font-size:10.5px;">${esc(posLbl)}</span></td>
                  <td style="white-space:nowrap;"><span class="badge-soft" style="background:${e.tlg.talanganCategory === "beli_obat" ? "#DBEAFE;color:#1D4ED8" : (e.tlg.talanganCategory === "pengobatan" ? "#DCFCE7;color:#166534" : "#F1F5F9;color:#334155")};font-size:11px;">${esc(catMeta.label)}</span></td>
                  <td>
                    <strong>${esc(e.description)}</strong>
                    <div style="font-size:12px;color:#92400E;margin-top:2px;">🤝 ${esc(e.tlg.talanganFor || "-")}</div>
                    ${e.tlg.publicNote ? `<div class="muted-sm" style="font-size:11px;">Catatan: ${esc(e.tlg.publicNote)}</div>` : ""}
                  </td>
                  <td style="text-align:center;white-space:nowrap;">
                    ${admin
                      ? `<button type="button" class="nota-toggle-btn ${isLunas ? "checked" : ""}" onclick="app.toggleFinanceTalanganStatus('${esc(e.id)}')" title="Klik untuk tandai Sudah Diganti / Belum Diganti">${isLunas ? "✅ Sudah Diganti" : "⏳ Belum Diganti"}</button>`
                      : `<span>${isLunas ? "✅ Lunas" : "⏳ Belum"}</span>`}
                    ${isLunas && e.tlg.talanganReimbursedDate ? `<div class="muted-sm" style="font-size:10px;margin-top:2px;">${formatDateShortTable(e.tlg.talanganReimbursedDate)}</div>` : ""}
                  </td>
                  <td class="num-col mono"><strong>${formatRpFinance(e.amount)}</strong></td>
                  ${admin ? `
                    <td class="no-print" style="text-align:center;white-space:nowrap;">
                      <button type="button" class="btn-icon-sm" title="Edit pengeluaran & talangan" onclick="app.openFinanceExpenseModal('${esc(e.type)}','${esc(e.id)}')">✏️</button>
                    </td>
                  ` : ""}
                </tr>
              `;
            }).join("")}
            <tr class="fin-total-row">
              <td colspan="5"><strong>TOTAL DANA TALANGAN (${rows.length} item)</strong></td>
              <td class="num-col mono"><strong>${formatRpFinance(filteredTotal)}</strong></td>
              ${admin ? `<td class="no-print"></td>` : ""}
            </tr>
          </tbody>
        </table>
      </div>
    ` : `
      <div class="empty-state" style="padding:26px 14px;">
        Belum ada catatan pengeluaran bertanda <strong>🤝 Dana Talangan</strong> ${isAll ? "" : `pada periode <strong>${esc(periodLabel)}</strong>`}.<br/>
        <span class="muted-sm">Untuk menandai pengeluaran lama (mis. tgl 30 Des beli kolesterol), buka tab <strong>Operasional</strong> → klik <strong>✏️</strong> pada barisnya → centang <strong>🤝 Uang Kas GSM Dipakai Nalangkan</strong>, atau klik <strong>+ Catat Talangan Baru</strong> di atas.</span>
      </div>
    `;

    panel.innerHTML = `
      <div class="card-block">
        <div class="card-block-head" style="margin-bottom:12px;">
          <div>
            <h3>🤝 Dashboard &amp; Report Khusus Dana Talangan Kas GSM</h3>
            <p class="muted-sm">Memantau uang kas GSM yang dipakai nalangkan beli obat / pengobatan. <strong>Keterangan talangan &amp; panel ini otomatis disembunyikan saat mencetak PDF Laporan Bulanan.</strong></p>
          </div>
          <div class="no-print" style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
            <button type="button" class="btn-sm" onclick="app.printFinancePdf('talangan')">🖨️ PDF Khusus Talangan</button>
            <button type="button" class="btn-sm" onclick="app.exportFinanceCsv('talangan')">📊 Excel Talangan</button>
            <button type="button" class="btn-secondary" onclick="app.copyFinanceTalanganWa()">📋 Salin WA</button>
            ${admin ? `<button type="button" class="btn-primary" onclick="app.openFinanceExpenseModal('operasional', null, true)">+ Catat Talangan Baru</button>` : ""}
          </div>
        </div>

        <div class="unit-detail-filters no-print" style="margin-bottom:12px;">
          <button type="button" class="chip ${!isAll ? "active" : ""}" onclick="app.setFinanceTalanganScope('period')">📅 Periode ${esc(periodLabel)} (${periodStats.count})</button>
          <button type="button" class="chip ${isAll ? "active" : ""}" onclick="app.setFinanceTalanganScope('all')">📚 Semua Lintas Bulan (${allStats.count})</button>
        </div>

        ${kpiHtml}

        <div class="unit-detail-filters no-print" style="margin-bottom:10px;">
          <button type="button" class="chip ${fin.talanganCatFilter === "semua" ? "active" : ""}" onclick="app.setFinanceTalanganCatFilter('semua')">Semua Kategori (${stats.count})</button>
          <button type="button" class="chip ${fin.talanganCatFilter === "beli_obat" ? "active" : ""}" onclick="app.setFinanceTalanganCatFilter('beli_obat')">💊 Beli Obat (${bc.beli_obat.count})</button>
          <button type="button" class="chip ${fin.talanganCatFilter === "pengobatan" ? "active" : ""}" onclick="app.setFinanceTalanganCatFilter('pengobatan')">🏥 Pengobatan (${bc.pengobatan.count})</button>
          ${bc.lainnya.count > 0 ? `<button type="button" class="chip ${fin.talanganCatFilter === "lainnya" ? "active" : ""}" onclick="app.setFinanceTalanganCatFilter('lainnya')">📦 Lainnya (${bc.lainnya.count})</button>` : ""}
          <span style="margin:0 4px;color:#CBD5E1;">|</span>
          <button type="button" class="chip ${fin.talanganStatusFilter === "semua" ? "active" : ""}" onclick="app.setFinanceTalanganStatusFilter('semua')">Semua Status</button>
          <button type="button" class="chip ${fin.talanganStatusFilter === "belum" ? "active" : ""}" onclick="app.setFinanceTalanganStatusFilter('belum')">⏳ Belum Diganti (${stats.unpaidCount})</button>
          <button type="button" class="chip ${fin.talanganStatusFilter === "lunas" ? "active" : ""}" onclick="app.setFinanceTalanganStatusFilter('lunas')">✅ Sudah Diganti (${stats.reimbursedCount})</button>
        </div>

        ${tableHtml}
      </div>
    `;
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
    onSaleMetaChanged,
    onSaleModalUnitTyped,
    updateSaleLivePreview,
    submitSale,
    deleteSale,
    syncLegacyJasaToTiered,
    openExpenseModal,
    pickExpensePreset,
    onExpenseDescInput,
    onExpenseSubCatChange,
    onExpenseTalanganToggle,
    setOprCatFilter,
    copyCashflowText,
    cycleExpenseSubCat,
    submitExpense,
    toggleExpenseNota,
    toggleTalanganReimbursed,
    deleteExpense,
    setTalanganScope,
    setTalanganCatFilter,
    setTalanganStatusFilter,
    copyTalanganWa,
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
    setExcelImportMode,
    toggleExcelMonth,
    commitExcelImport,
    openProductModal,
    submitProduct,
    deleteProduct,
    openCapitalTxModal,
    onCapitalTxTypeChange,
    updateCapitalHppHint,
    submitCapitalTx,
    toggleCapitalTxNota,
    deleteCapitalTx,
    setCapitalFilterProduct,
    setCapitalLedgerScope,
    openWalletEditModal,
    submitWalletQuickAdjust,
    switchProductToWalletModal,
    resetCapitalBook2027,
    copyCapitalWa,
    openCatalogModal,
    setCatalogSearch,
    setCatalogFilter,
    openCatalogEditForm,
    saveCatalogItem,
    exportCsv,
    printPdf
  };
}
