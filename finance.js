// ===============================================================
// GSM Care — Finance GSM Engine (Accounting, Telegram Parser & Generator)
// Rumus terverifikasi 100% sesuai audit Laporan Keuangan GSM Oktober 2026
// ===============================================================

import {
  TELEGRAM_POSITIONS,
  DEFAULT_LEGENDA_CATALOG,
  DEFAULT_DAILY_TARGET,
  OPR_SUBCATEGORIES
} from "./finance-catalog.js?v=67";

export const TALANGAN_CATEGORIES = {
  beli_obat: { key: "beli_obat", label: "💊 Beli Obat / Strip Cek", short: "Beli Obat" },
  pengobatan: { key: "pengobatan", label: "🏥 Biaya Pengobatan / Berobat", short: "Pengobatan" },
  lainnya: { key: "lainnya", label: "📦 Talangan Lainnya", short: "Lainnya" }
};

/**
 * Parse structured Dana Talangan metadata encoded cleanly at the end of `expense.note`:
 * Format: `[[TLG:<cat>|<0|1|1:YYYY-MM-DD>|<keterangan_talangan>]]`
 * Guarantees `publicNote` stays 100% clean for monthly PDFs, Cashflow slides, and monthly Excel exports.
 */
export function parseExpenseTalangan(expOrNote) {
  const raw = typeof expOrNote === "string" ? expOrNote : String(expOrNote?.note || "");
  const rx = /\s*\[\[TLG:([a-z_]+)\|([01](?::\d{4}-\d{2}-\d{2})?)\|([^\]]*)\]\]\s*$/;
  const m = raw.match(rx);
  if (!m) {
    return {
      publicNote: raw.trim(),
      isTalangan: false,
      talanganCategory: "beli_obat",
      talanganReimbursed: false,
      talanganReimbursedDate: "",
      talanganFor: ""
    };
  }
  const publicNote = raw.slice(0, m.index).trim();
  const cat = TALANGAN_CATEGORIES[m[1]] ? m[1] : "beli_obat";
  const stPart = m[2] || "0";
  const talanganReimbursed = stPart.startsWith("1");
  const talanganReimbursedDate = stPart.length > 2 ? stPart.slice(2, 12) : "";
  const talanganFor = String(m[3] || "").trim();
  return {
    publicNote,
    isTalangan: true,
    talanganCategory: cat,
    talanganReimbursed,
    talanganReimbursedDate,
    talanganFor
  };
}

/**
 * Pack public note + optional Dana Talangan metadata into `<= 300` chars (strictly compliant with firestore.rules).
 */
export function packExpenseNote(publicNote = "", talangan = null) {
  const cleanPub = String(publicNote || "").replace(/\[\[TLG:[^\]]*\]\]/g, "").trim();
  if (!talangan || !talangan.isTalangan) {
    return cleanPub.slice(0, 300);
  }
  const cat = TALANGAN_CATEGORIES[talangan.talanganCategory] ? talangan.talanganCategory : "beli_obat";
  const st = talangan.talanganReimbursed
    ? (talangan.talanganReimbursedDate && /^\d{4}-\d{2}-\d{2}$/.test(talangan.talanganReimbursedDate)
        ? `1:${talangan.talanganReimbursedDate}`
        : "1")
    : "0";
  const forTxt = String(talangan.talanganFor || "")
    .replace(/[\|\[\]\r\n]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 130);
  const tag = `[[TLG:${cat}|${st}|${forTxt}]]`;
  const maxPubLen = Math.max(0, 298 - tag.length);
  const trimmedPub = cleanPub.slice(0, maxPubLen).trim();
  return trimmedPub ? `${trimmedPub}\n${tag}` : tag;
}

/**
 * Compute Dashboard & Report metrics for Dana Talangan Kas GSM.
 */
export function computeTalanganSummary(allExpenses = [], monthId = "") {
  const isFullYear = /^\d{4}-ALL$/.test(String(monthId || ""));
  const yearPrefix = isFullYear ? `${String(monthId).slice(0, 4)}-` : "";
  const matchPeriod = (item) => {
    if (!monthId) return true;
    const m = item.monthId || (item.date || "").slice(0, 7);
    return isFullYear ? m.startsWith(yearPrefix) : m === monthId;
  };

  let cumUnpaidAmount = 0;
  let cumUnpaidCount = 0;
  let cumTotalAmount = 0;
  let cumTotalCount = 0;
  const items = [];

  const byCategory = {
    beli_obat: { ...TALANGAN_CATEGORIES.beli_obat, total: 0, count: 0, unpaidAmount: 0, reimbursedAmount: 0 },
    pengobatan: { ...TALANGAN_CATEGORIES.pengobatan, total: 0, count: 0, unpaidAmount: 0, reimbursedAmount: 0 },
    lainnya: { ...TALANGAN_CATEGORIES.lainnya, total: 0, count: 0, unpaidAmount: 0, reimbursedAmount: 0 }
  };

  let totalAmount = 0;
  let unpaidAmount = 0;
  let unpaidCount = 0;
  let reimbursedAmount = 0;
  let reimbursedCount = 0;

  for (const e of allExpenses || []) {
    const tlg = parseExpenseTalangan(e);
    if (!tlg.isTalangan) continue;
    const amt = Number(e.amount) || 0;
    cumTotalAmount += amt;
    cumTotalCount += 1;
    if (!tlg.talanganReimbursed) {
      cumUnpaidAmount += amt;
      cumUnpaidCount += 1;
    }

    if (!matchPeriod(e)) continue;
    items.push({ ...e, tlg });
    totalAmount += amt;
    if (tlg.talanganReimbursed) {
      reimbursedAmount += amt;
      reimbursedCount += 1;
    } else {
      unpaidAmount += amt;
      unpaidCount += 1;
    }
    const bucket = byCategory[tlg.talanganCategory] || byCategory.lainnya;
    bucket.total += amt;
    bucket.count += 1;
    if (tlg.talanganReimbursed) bucket.reimbursedAmount += amt;
    else bucket.unpaidAmount += amt;
  }

  items.sort((a, b) => (a.date || "").localeCompare(b.date || "") || (a.id || "").localeCompare(b.id || ""));

  return {
    monthId,
    items,
    count: items.length,
    totalAmount,
    unpaidAmount,
    unpaidCount,
    reimbursedAmount,
    reimbursedCount,
    byCategory,
    cumTotalAmount,
    cumTotalCount,
    cumUnpaidAmount,
    cumUnpaidCount
  };
}

export function buildTalanganWaSummary(stats, periodLabel) {
  const bc = stats.byCategory || {};
  const lines = [
    `*LAPORAN INTERNAL DANA TALANGAN KAS GSM*`,
    `Periode: *${periodLabel}*`,
    ``,
    `*RINGKASAN DANA DITALANGKAN*`,
    `• Total Ditalangkan: *${formatRpFinance(stats.totalAmount)}* (${stats.count} item)`,
    `  - Beli Obat / Strip Cek: ${formatRpFinance(bc.beli_obat?.total || 0)} (${bc.beli_obat?.count || 0} item)`,
    `  - Biaya Pengobatan: ${formatRpFinance(bc.pengobatan?.total || 0)} (${bc.pengobatan?.count || 0} item)`,
    ...(bc.lainnya?.count > 0 ? [`  - Lainnya: ${formatRpFinance(bc.lainnya.total)} (${bc.lainnya.count} item)`] : []),
    `• Belum Diganti (Piutang Kas): *${formatRpFinance(stats.unpaidAmount)}* (${stats.unpaidCount} item)`,
    `• Sudah Diganti / Lunas: ${formatRpFinance(stats.reimbursedAmount)} (${stats.reimbursedCount} item)`,
    ``,
    `*RINCIAN TRANSAKSI TALANGAN*`
  ];
  if (stats.items.length === 0) {
    lines.push(`• (Belum ada pengeluaran talangan pada periode ini)`);
  } else {
    stats.items.forEach((it, idx) => {
      const cat = TALANGAN_CATEGORIES[it.tlg.talanganCategory]?.short || "Talangan";
      const st = it.tlg.talanganReimbursed ? "✅ Lunas" : "⏳ Belum diganti";
      lines.push(`${idx + 1}. ${formatDateShortTable(it.date)} | [${cat}] *${it.description}* — ${formatRpFinance(it.amount)}`);
      lines.push(`   Detail: ${it.tlg.talanganFor || "-"} (${st})`);
    });
  }
  lines.push(``);
  lines.push(`_Laporan internal GSM Workspace (tidak dicetak di PDF Raker bulanan)_`);
  return lines.join("\n");
}

/**
 * Classify an operational expense into the 3 Raker Cashflow PPT columns:
 * 'operasional' | 'pengobatan' | 'konsumsi'.
 * Respects explicit `subCategory` saved in Firestore; smartly auto-classifies legacy entries.
 */
export function classifyOprSubCategory(e) {
  if (e?.subCategory === "operasional" || e?.subCategory === "pengobatan" || e?.subCategory === "konsumsi") {
    return e.subCategory;
  }
  const cleanNote = parseExpenseTalangan(e).publicNote;
  const txt = `${e?.description || ""} ${cleanNote}`.toLowerCase();
  if (/konsumsi|makan|minum|cemilan|camilan|snack|nasi|bubur|air\s*mineral|galon|beli\s*air|belikan\s*makan|kopi|teh|roti|jajan|sarapan|buah/i.test(txt)) {
    return "konsumsi";
  }
  if (/stok\s*obat|biaya\s*berobat|berobat\s*santri|obat\s*mihr[oa]b|\bp3k\b|apotek|puskesmas|rumah\s*sakit|\brs\b|dokter|cek\s*lab|perban|alkohol|betadine|paracetamol|sanmol|madu|herbal|terapi\s*santri|klinik/i.test(txt)) {
    return "pengobatan";
  }
  return "operasional";
}

export function buildCashflowSlideText(monthLabel, cashflowGroups) {
  const cols = [cashflowGroups.operasional, cashflowGroups.pengobatan, cashflowGroups.konsumsi];
  const lines = [`CASHFLOW GSM ${String(monthLabel || "").toUpperCase()}`, ""];
  cols.forEach(col => {
    lines.push(`${col.short} — ${formatRpFinance(col.total)} (${col.items.length} item)`);
    if (col.items.length === 0) {
      lines.push("• (Belum ada transaksi)");
    } else {
      col.items.forEach(it => {
        const cleanNote = parseExpenseTalangan(it).publicNote;
        const extra = cleanNote ? ` — ${cleanNote}` : "";
        lines.push(`• ${it.description}${extra} (${formatRpFinance(it.amount)})`);
      });
    }
    lines.push("");
  });
  const grandTotal = cols.reduce((a, c) => a + c.total, 0);
  lines.push(`TOTAL CASHFLOW PENGELUARAN: ${formatRpFinance(grandTotal)}`);
  return lines.join("\n");
}

const ID_MONTH_MAP = {
  januari: 1, jan: 1,
  februari: 2, feb: 2, pebruari: 2,
  maret: 3, mar: 3,
  april: 4, apr: 4,
  mei: 5,
  juni: 6, jun: 6,
  juli: 7, jul: 7,
  agustus: 8, agu: 8, agt: 8,
  september: 9, sep: 9, sept: 9,
  oktober: 10, okt: 10,
  november: 11, nov: 11, nopember: 11,
  desember: 12, des: 12
};

const ID_MONTH_NAMES = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember"
];

const ID_DAY_NAMES = ["Ahad", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];

export function formatRpFinance(num) {
  const n = Math.round(Number(num) || 0);
  const sign = n < 0 ? "-" : "";
  return `${sign}Rp${Math.abs(n).toLocaleString("id-ID")}`;
}

export function formatRpTelegram(num) {
  const n = Math.round(Number(num) || 0);
  if (n === 0) return "Rp. -";
  return `Rp. ${n.toLocaleString("id-ID")}`;
}

export function formatDateLongId(iso) {
  if (!iso || iso.length !== 10) return iso || "-";
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  const dayName = ID_DAY_NAMES[dt.getDay()];
  const dd = String(d).padStart(2, "0");
  return `${dayName}, ${dd} ${ID_MONTH_NAMES[m - 1]} ${y}`;
}

export function formatDateShortTable(iso) {
  if (!iso || iso.length !== 10) return iso || "-";
  const shortMonths = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
  const [y, m, d] = iso.split("-").map(Number);
  return `${d}-${shortMonths[m - 1]}-${y}`;
}

/**
 * Merge built-in `legenda.pdf` catalog with Cloud Firestore overrides/additions (`/financeCatalog`).
 */
export function mergeCatalogWithOverrides(cloudCatalogDocs = []) {
  const map = new Map();
  for (const item of DEFAULT_LEGENDA_CATALOG) {
    map.set(item.id, { ...item, isCustom: false });
  }
  for (const docItem of cloudCatalogDocs) {
    if (!docItem || !docItem.id) continue;
    const base = map.get(docItem.id);
    map.set(docItem.id, {
      ...(base || {}),
      ...docItem,
      aliases: base?.aliases || [],
      isCustom: !base
    });
  }
  return Array.from(map.values()).sort((a, b) => {
    if ((a.telegramPos || 9) !== (b.telegramPos || 9)) return (a.telegramPos || 9) - (b.telegramPos || 9);
    // Items with known modal price first for quick access
    const aHasPrice = (a.modal > 0 || a.sellPrice > 0) ? 0 : 1;
    const bHasPrice = (b.modal > 0 || b.sellPrice > 0) ? 0 : 1;
    if (aHasPrice !== bHasPrice) return aHasPrice - bHasPrice;
    return a.name.localeCompare(b.name, "id");
  });
}

/**
 * Check whether a finance transaction belongs to the tiered Jasa Terapi modal schema
 * (Pos 2 Infaq Terapi / therapy services; excludes Pos 1 pure cash donations, baksos, lapak, ongkir & GCU).
 */
export function isTieredJasaItem(itemName = "", category = "", modalBucket = "", telegramPos = 0) {
  const bucket = modalBucket || (category === "Jasa" && !/gcu/i.test(itemName || "") ? "jasa" : "produk");
  if (bucket !== "jasa") return false;
  const pos = Number(telegramPos) || 0;
  if (pos === 2) return true;
  if (pos === 1 || pos === 8) {
    return /terapi|bekam|topung|totok|akupuntur|akupresur|yomeho|yumeiho|fisioterapi/i.test(String(itemName || ""));
  }
  return category === "Jasa" && !/gcu/i.test(String(itemName || ""));
}

/**
 * Tiered Modal Jasa & Fee Terapis calculator per patient unit:
 * - < Rp25.000      : Rp0 (0%)
 * - Rp25.000–49.999 : Flat Rp15.000 (GSM Rp5.000, BHP Rp5.000, Bekam/Terapis Rp5.000) -> 60% at Rp25rb
 * - Rp50.000–99.999 : Flat Rp20.000 (GSM Rp5.000, BHP Rp5.000, Bekam Rp5.000, Topung Rp5.000) -> 40% at Rp50rb
 * - Rp100.000–149.999: Flat Rp25.000 (GSM Rp5.000, BHP Rp5.000, Bekam & Topung Rp15.000) -> 25% at Rp100rb
 * - >= Rp150.000    : 20% × Omzet (5% GSM, 5% BHP, 10% Bekam & Topung)
 */
export function computeTieredJasaModal(totalOmzet, qty = 1, itemName = "") {
  const safeQty = Math.max(1, Number(qty) || 1);
  const safeOmzet = Math.max(0, Number(totalOmzet) || 0);
  const unitOmzet = safeOmzet / safeQty;
  const nm = String(itemName || "");
  const isOnlyTopung = /topung|totok/i.test(nm) && !/bekam|moxa|paket/i.test(nm);
  const isOnlyBekam = /bekam/i.test(nm) && !/topung|totok|moxa|paket/i.test(nm);

  let tierKey = "tier0";
  let tierLabel = "< Rp25rb (Rp0)";
  let pct = 0;
  let gsmUnit = 0;
  let bhpUnit = 0;
  let bekamUnit = 0;
  let topungUnit = 0;

  if (unitOmzet >= 150000) {
    tierKey = "tier4";
    tierLabel = "≥ Rp150rb (20%)";
    pct = 20;
    gsmUnit = Math.round(unitOmzet * 0.05);
    bhpUnit = Math.round(unitOmzet * 0.05);
    const therapistPool = Math.round(unitOmzet * 0.10);
    if (isOnlyTopung) {
      topungUnit = therapistPool;
    } else if (isOnlyBekam) {
      bekamUnit = therapistPool;
    } else {
      bekamUnit = Math.round(therapistPool / 2);
      topungUnit = therapistPool - bekamUnit;
    }
  } else if (unitOmzet >= 100000) {
    tierKey = "tier3";
    tierLabel = "Rp100rb–149rb (Flat Rp25rb)";
    pct = Math.round((25000 / unitOmzet) * 100);
    gsmUnit = 5000;
    bhpUnit = 5000;
    const therapistPool = 15000;
    if (isOnlyTopung) {
      topungUnit = therapistPool;
    } else if (isOnlyBekam) {
      bekamUnit = therapistPool;
    } else {
      bekamUnit = 7500;
      topungUnit = 7500;
    }
  } else if (unitOmzet >= 50000) {
    tierKey = "tier2";
    tierLabel = "Rp50rb–99rb (Flat Rp20rb)";
    pct = Math.round((20000 / unitOmzet) * 100);
    gsmUnit = 5000;
    bhpUnit = 5000;
    const therapistPool = 10000;
    if (isOnlyTopung) {
      topungUnit = therapistPool;
    } else if (isOnlyBekam) {
      bekamUnit = therapistPool;
    } else {
      bekamUnit = 5000;
      topungUnit = 5000;
    }
  } else if (unitOmzet >= 25000) {
    tierKey = "tier1";
    tierLabel = "Rp25rb–49rb (Flat Rp15rb)";
    pct = Math.round((15000 / unitOmzet) * 100);
    gsmUnit = 5000;
    bhpUnit = 5000;
    if (isOnlyTopung) {
      topungUnit = 5000;
    } else {
      bekamUnit = 5000;
    }
  }

  const modalUnit = gsmUnit + bhpUnit + bekamUnit + topungUnit;
  const gsm = Math.round(gsmUnit * safeQty);
  const bhp = Math.round(bhpUnit * safeQty);
  const bekam = Math.round(bekamUnit * safeQty);
  const topung = Math.round(topungUnit * safeQty);
  const totalModal = Math.round(modalUnit * safeQty);
  const profitKotor = Math.round(safeOmzet - totalModal);

  return {
    tierKey,
    tierLabel,
    pct,
    unitOmzet: Math.round(unitOmzet),
    modalUnit,
    totalModal,
    profitKotor,
    gsmUnit,
    bhpUnit,
    bekamUnit,
    topungUnit,
    gsm,
    bhp,
    bekam,
    topung
  };
}

/**
 * Compute exact monthly Finance GSM summary matching October 2026 audit:
 * - Total Omzet = sum(sale.omzet)
 * - Total Modal Jasa = sum(sale.totalModal where modalBucket === 'jasa')
 * - Total Modal Produk = sum(sale.totalModal where modalBucket === 'produk')  [includes Paket GCU!]
 * - Profit Kotor = Total Omzet - (Total Modal Jasa + Total Modal Produk)
 * - Sisa Modal Jasa = Total Modal Jasa - sum(expenses where type === 'jasa_bhp')
 * - Profit Bersih = Profit Kotor - sum(expenses where type === 'operasional')
 * - Bagi Hasil 3 Bagian = Math.round(Profit Bersih / 3) each (Pengelola, Koperasi, Pondok)
 */
export function computeMonthlyFinanceSummary(sales = [], expenses = [], monthId = "") {
  const isFullYear = /^\d{4}-ALL$/.test(String(monthId || ""));
  const yearPrefix = isFullYear ? `${String(monthId).slice(0, 4)}-` : "";
  const matchPeriod = (item) => {
    if (!monthId) return true;
    const m = item.monthId || (item.date || "").slice(0, 7);
    return isFullYear ? m.startsWith(yearPrefix) : m === monthId;
  };
  const mSales = sales.filter(matchPeriod);
  const mExpenses = expenses.filter(matchPeriod);

  let totalOmzet = 0;
  let totalModalJasa = 0;
  let totalModalProduk = 0;
  let totalQtyJasa = 0;
  let totalQtyProduk = 0;

  const byPos = {};
  for (const p of TELEGRAM_POSITIONS) {
    byPos[p.pos] = { ...p, omzet: 0, modal: 0, profitKotor: 0, count: 0 };
  }

  const jasaAlloc = {
    gsm: 0,
    bhp: 0,
    bekam: 0,
    topung: 0,
    legacy: 0,
    lainnya: 0,
    tieredMatchCount: 0,
    legacyCount: 0,
    tieredPotentialTotal: 0
  };

  for (const s of mSales) {
    const omzet = Number(s.omzet) || 0;
    const totalModal = s.totalModal != null ? Number(s.totalModal) : (Number(s.qty) || 1) * (Number(s.modalUnit) || 0);
    const bucket = s.modalBucket || (s.category === "Jasa" && !/gcu/i.test(s.itemName || "") ? "jasa" : "produk");
    const qty = Number(s.qty) || 0;
    const pos = Number(s.telegramPos) || (s.category === "Jasa" ? 2 : 3);

    totalOmzet += omzet;
    if (bucket === "jasa") {
      totalModalJasa += totalModal;
      if (isTieredJasaItem(s.itemName, s.category, bucket, pos)) {
        const tiered = computeTieredJasaModal(omzet, Math.max(1, qty || 1), s.itemName);
        if (Math.abs(totalModal - tiered.totalModal) <= 5) {
          jasaAlloc.tieredMatchCount += 1;
          jasaAlloc.gsm += tiered.gsm;
          jasaAlloc.bhp += tiered.bhp;
          jasaAlloc.bekam += tiered.bekam;
          jasaAlloc.topung += tiered.topung;
        } else {
          jasaAlloc.legacyCount += 1;
          jasaAlloc.legacy += totalModal;
          jasaAlloc.tieredPotentialTotal += tiered.totalModal;
        }
      } else {
        jasaAlloc.lainnya += totalModal;
      }
    } else {
      totalModalProduk += totalModal;
    }
    if (s.category === "Jasa") totalQtyJasa += qty;
    else totalQtyProduk += qty;

    if (byPos[pos]) {
      byPos[pos].omzet += omzet;
      byPos[pos].modal += totalModal;
      byPos[pos].profitKotor += (omzet - totalModal);
      byPos[pos].count += 1;
    }
  }

  const totalModalAll = totalModalJasa + totalModalProduk;
  const profitKotor = totalOmzet - totalModalAll;

  const jasaExpenses = mExpenses.filter(e => e.type === "jasa_bhp").sort((a, b) => (a.date || "").localeCompare(b.date || ""));
  const oprExpenses = mExpenses.filter(e => e.type === "operasional").sort((a, b) => (a.date || "").localeCompare(b.date || ""));

  const pengeluaranJasa = jasaExpenses.reduce((acc, e) => acc + (Number(e.amount) || 0), 0);
  const sisaModalJasa = totalModalJasa - pengeluaranJasa;

  const pengeluaranOperasional = oprExpenses.reduce((acc, e) => acc + (Number(e.amount) || 0), 0);
  const profitBersih = profitKotor - pengeluaranOperasional;

  // Group operational expenses into the 3 Raker Cashflow columns (Operasional / Pengobatan / Konsumsi)
  const cashflowGroups = Object.fromEntries(
    OPR_SUBCATEGORIES.map(sc => [sc.key, { ...sc, items: [], total: 0 }])
  );
  for (const e of oprExpenses) {
    const scKey = classifyOprSubCategory(e);
    const enriched = { ...e, resolvedSubCategory: scKey };
    cashflowGroups[scKey].items.push(enriched);
    cashflowGroups[scKey].total += (Number(e.amount) || 0);
  }

  // Exact integer 3-way split so bagiPengelola + bagiKoperasi + bagiPondok === profitBersih (zero Rp1-Rp2 drift)
  const bagiBase = Math.trunc(profitBersih / 3);
  const bagiRem = profitBersih - (bagiBase * 3);
  const remStep = bagiRem > 0 ? 1 : (bagiRem < 0 ? -1 : 0);
  const absRem = Math.abs(bagiRem);
  const bagiPengelola = bagiBase + (absRem >= 1 ? remStep : 0);
  const bagiKoperasi = bagiBase + (absRem >= 2 ? remStep : 0);
  const bagiPondok = bagiBase;
  const notaJasaComplete = jasaExpenses.filter(e => e.hasNota).length;
  const notaOprComplete = oprExpenses.filter(e => e.hasNota).length;

  return {
    monthId,
    salesCount: mSales.length,
    totalQtyJasa,
    totalQtyProduk,
    totalOmzet,
    totalModalJasa,
    totalModalProduk,
    totalModalAll,
    profitKotor,
    jasaExpenses,
    oprExpenses,
    cashflowGroups,
    pengeluaranJasa,
    sisaModalJasa,
    jasaAlloc,
    sisaPosBhp: jasaAlloc.bhp - pengeluaranJasa,
    pengeluaranOperasional,
    profitBersih,
    bagiPengelola,
    bagiKoperasi,
    bagiPondok,
    bagiSelisihPembulatan: absRem,
    notaJasaComplete,
    notaOprComplete,
    talangan: computeTalanganSummary(mExpenses, monthId),
    byPos: Object.values(byPos)
  };
}

/**
 * Generate the exact Telegram Daily Income Report text for a given date (`YYYY-MM-DD`).
 */
export function buildTelegramDailyReport(allSales = [], isoDate, dailyTarget = DEFAULT_DAILY_TARGET) {
  const daySales = allSales.filter(s => s.date === isoDate);
  const grouped = {};
  for (const p of TELEGRAM_POSITIONS) {
    grouped[p.pos] = { omzet: 0, items: [] };
  }

  let totalRealized = 0;
  for (const s of daySales) {
    const pos = Number(s.telegramPos) || (s.category === "Jasa" ? 2 : 3);
    const omzet = Number(s.omzet) || 0;
    totalRealized += omzet;
    if (!grouped[pos]) grouped[pos] = { omzet: 0, items: [] };
    grouped[pos].omzet += omzet;
    grouped[pos].items.push(s);
  }

  const lines = [
    "Bismillah, Afwan, izin melaporkan🙏",
    "",
    "*Laporan Pemasukan Harian Griya Sehat*",
    formatDateLongId(isoDate),
    ""
  ];

  for (const p of TELEGRAM_POSITIONS) {
    const g = grouped[p.pos];
    let detailStr = "";
    if (g.items.length > 0) {
      // Compact detail summary inside parentheses
      const parts = g.items.map(it => {
        const cleanName = (it.itemName || "")
          .replace(/^[\u{1F300}-\u{1FAFF}\u2600-\u27BF\uFE0F\u200D]+\s*/gu, "")
          .replace(/^Jahe Santri-/i, "jahe ")
          .replace(/^Madu Manis(-Botol)?\s*/i, "madu ")
          .trim();
        if (it.note && p.pos === 2 && /\bsantri\b|\borg\b|\bpasien\b/i.test(it.note)) {
          return it.note.trim();
        }
        if (p.pos === 2 && /terapi internal/i.test(cleanName)) {
          return `${it.qty} santri`;
        }
        return `${it.qty} ${cleanName}`;
      });
      detailStr = ` (${parts.join(", ")})`;
    }
    lines.push(`${p.pos}. ${p.label} : ${formatRpTelegram(g.omzet)}${detailStr}`);
  }

  lines.push(`Target omzet perhari : ${formatRpTelegram(dailyTarget)}`);
  lines.push(`Omzet terealisasi : ${formatRpTelegram(totalRealized)}`);

  return lines.join("\n");
}

// ==================== TELEGRAM PARSER (PASTE & RESULT.JSON) ====================

function parseRupiahValue(raw) {
  if (!raw) return 0;
  const cleaned = String(raw).replace(/rp\.?/gi, "").trim();
  if (!cleaned || cleaned === "-" || cleaned === "—") return 0;
  // Extract first monetary number sequence (dots/commas as thousand separators)
  const m = cleaned.match(/(\d[\d.,]*)/);
  if (!m) return 0;
  const digits = m[1].replace(/[.,]/g, "");
  return parseInt(digits, 10) || 0;
}

function parseIndoDateLine(text) {
  // Matches e.g. "Ahad, 01 November 2026" or "15 Okt 2026"
  const m = text.match(/\b(\d{1,2})\s+([A-Za-z]+)\s+(20\d{2})\b/);
  if (!m) return null;
  const day = parseInt(m[1], 10);
  const mon = ID_MONTH_MAP[m[2].toLowerCase()];
  const year = parseInt(m[3], 10);
  if (!mon || day < 1 || day > 31) return null;
  return `${year}-${String(mon).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function normalizeStr(s) {
  return String(s || "")
    .toLowerCase()
    .replace(/[\u{1F300}-\u{1FAFF}\u2600-\u27BF\uFE0F\u200D]/gu, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function matchCatalogItem(queryText, catalog, preferredPos = null) {
  const q = normalizeStr(queryText);
  if (!q) return null;

  let best = null;
  let bestScore = 0;

  for (const item of catalog) {
    if (item.active === false) continue;
    const candidates = [item.name, ...(item.aliases || [])].map(normalizeStr).filter(Boolean);
    for (const cand of candidates) {
      let score = 0;
      if (q === cand) score = 100;
      else if (q.includes(cand) && cand.length >= 4) score = 70 + Math.min(20, cand.length);
      else if (cand.includes(q) && q.length >= 4) score = 60 + Math.min(20, q.length);
      else {
        // Token overlap
        const qToks = q.split(" ").filter(t => t.length >= 2);
        const cToks = new Set(cand.split(" ").filter(t => t.length >= 2));
        if (qToks.length > 0) {
          let hits = 0;
          for (const t of qToks) {
            if (cToks.has(t)) hits += 1;
          }
          if (hits > 0) {
            score = (hits / Math.max(qToks.length, cToks.size)) * 65;
          }
        }
      }
      if (preferredPos && item.telegramPos === preferredPos && score > 0) {
        score += 12;
      }
      if (score > bestScore) {
        bestScore = score;
        best = item;
      }
    }
  }
  return bestScore >= 40 ? best : null;
}

function splitTelegramParenthetical(detailText, lineOmzet, posNum, catalog) {
  const segments = detailText
    .split(/[,;+&]+|\bdan\b/i)
    .map(s => s.trim())
    .filter(Boolean);

  if (segments.length === 0) return [];

  const parsedParts = segments.map(seg => {
    // Match leading qty: "4 jahe 100gr" or "2 santri" or "jahe 100gr x3"
    let qty = 1;
    let label = seg;
    const leadMatch = seg.match(/^(\d+)\s*(?:x\s*)?(.+)$/i);
    const trailMatch = seg.match(/^(.+?)\s*(?:x\s*(\d+)|(\d+)\s*(?:pcs|btl|botol|org|orang|santri|sesi|scht|box|pck))$/i);
    if (leadMatch) {
      qty = Math.max(1, parseInt(leadMatch[1], 10));
      label = leadMatch[2].trim();
    } else if (trailMatch) {
      qty = Math.max(1, parseInt(trailMatch[2] || trailMatch[3], 10));
      label = trailMatch[1].trim();
    }

    // Special case for Pos 2 (Infaq Terapi): "2 santri" -> Terapi Internal, "1 external" -> Terapi External
    let matched = null;
    if (posNum === 2) {
      if (/ekst|ext|luar/i.test(label)) {
        matched = catalog.find(c => c.id === "terapi-external") || matchCatalogItem("terapi external", catalog, 2);
      } else if (/bekam/i.test(label)) {
        matched = catalog.find(c => c.id === "terapi-bekam") || matchCatalogItem("terapi bekam", catalog, 2);
      } else if (/akupuntur/i.test(label)) {
        matched = catalog.find(c => c.id === "terapi-akupuntur") || matchCatalogItem("terapi akupuntur", catalog, 2);
      } else if (/topung|totok/i.test(label)) {
        matched = catalog.find(c => c.id === "terapi-topung") || matchCatalogItem("terapi topung", catalog, 2);
      } else if (/yomeho|yumeiho/i.test(label)) {
        matched = catalog.find(c => c.id === "terapi-yomeho") || matchCatalogItem("terapi yomeho", catalog, 2);
      } else if (/akupresur/i.test(label)) {
        matched = catalog.find(c => c.id === "terapi-akupresur") || matchCatalogItem("terapi akupresur", catalog, 2);
      } else {
        matched = catalog.find(c => c.id === "terapi-internal") || matchCatalogItem("terapi internal", catalog, 2);
      }
    } else {
      matched = matchCatalogItem(label, catalog, posNum);
    }

    const posMeta = TELEGRAM_POSITIONS.find(p => p.pos === posNum) || TELEGRAM_POSITIONS[2];
    const modalUnit = matched ? (Number(matched.modal) || 0) : 0;
    const estSell = matched && matched.sellPrice > 0 ? matched.sellPrice : (modalUnit > 0 ? modalUnit : 10000);

    return {
      itemName: matched ? matched.name : label,
      category: matched ? matched.category : posMeta.defaultCat,
      modalBucket: matched ? matched.modalBucket : posMeta.defaultBucket,
      telegramPos: posNum,
      qty,
      modalUnit,
      estValue: qty * estSell,
      note: seg,
      matchedCatalog: Boolean(matched)
    };
  });

  // Allocate exact lineOmzet proportionally across sub-items so sum === lineOmzet with zero drift!
  if (parsedParts.length === 1) {
    parsedParts[0].omzet = lineOmzet;
  } else {
    const totalEst = parsedParts.reduce((a, p) => a + p.estValue, 0);
    let allocated = 0;
    parsedParts.forEach((p, idx) => {
      if (idx === parsedParts.length - 1) {
        p.omzet = Math.max(0, lineOmzet - allocated);
      } else {
        // Round to nearest 1000 if clean, else exact integer
        const rawShare = totalEst > 0 ? (lineOmzet * p.estValue) / totalEst : lineOmzet / parsedParts.length;
        const share = lineOmzet % 1000 === 0 ? Math.round(rawShare / 1000) * 1000 : Math.round(rawShare);
        p.omzet = Math.max(0, Math.min(lineOmzet - allocated, share));
        allocated += p.omzet;
      }
    });
  }

  return parsedParts.map(p => {
    let modalUnit = p.modalUnit;
    let totalModal = Math.round(p.qty * modalUnit);
    if (isTieredJasaItem(p.itemName, p.category, p.modalBucket, p.telegramPos)) {
      const tiered = computeTieredJasaModal(p.omzet, p.qty, p.itemName);
      modalUnit = tiered.modalUnit;
      totalModal = tiered.totalModal;
    }
    return {
      itemName: p.itemName,
      category: p.category,
      modalBucket: p.modalBucket,
      telegramPos: p.telegramPos,
      qty: p.qty,
      omzet: p.omzet,
      modalUnit,
      totalModal,
      profitKotor: p.omzet - totalModal,
      note: p.note,
      matchedCatalog: p.matchedCatalog
    };
  });
}

/**
 * Extract plain text blocks from either raw pasted Telegram messages OR Telegram Desktop `result.json`.
 */
export function extractTelegramBlocks(rawInput) {
  const trimmed = String(rawInput || "").trim();
  if (!trimmed) return [];

  // Check if JSON (Telegram Desktop export `result.json`)
  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    try {
      const parsed = JSON.parse(trimmed);
      const msgs = Array.isArray(parsed) ? parsed : (Array.isArray(parsed.messages) ? parsed.messages : []);
      const blocks = [];
      for (const m of msgs) {
        let txt = "";
        if (typeof m.text === "string") txt = m.text;
        else if (Array.isArray(m.text)) {
          txt = m.text.map(part => (typeof part === "string" ? part : (part?.text || ""))).join("");
        }
        if (/Laporan Pemasukan Harian Griya Sehat/i.test(txt)) {
          blocks.push(txt);
        }
      }
      if (blocks.length > 0) return blocks;
    } catch (_) {
      // Fall through to plain text parsing
    }
  }

  // Split plain text by header occurrences
  const chunks = trimmed.split(/(?=\*?Laporan Pemasukan Harian Griya Sehat\*?)/i).filter(c => /Laporan Pemasukan Harian/i.test(c));
  return chunks.length > 0 ? chunks : [trimmed];
}

/**
 * Parse 1 or multiple Telegram daily income messages into ready-to-save FinanceSale rows.
 */
export function parseTelegramFinanceText(rawInput, catalog = DEFAULT_LEGENDA_CATALOG, fallbackDateIso = "") {
  const blocks = extractTelegramBlocks(rawInput);
  const reports = [];
  const allRows = [];

  for (const block of blocks) {
    const cleanBlock = block.replace(/\u2060|\u200B/g, ""); // Strip invisible word-joiners from Telegram copy!
    const lines = cleanBlock.split(/\r?\n/).map(l => l.trim()).filter(Boolean);

    let reportDate = fallbackDateIso || "";
    let reportedTotal = 0;

    for (const line of lines) {
      const maybeDate = parseIndoDateLine(line);
      if (maybeDate && !reportDate) reportDate = maybeDate;
      if (/^Omzet terealisasi/i.test(line)) {
        reportedTotal = parseRupiahValue(line.split(":")[1] || "");
      }
    }

    if (!reportDate) continue;

    const blockRows = [];
    for (const line of lines) {
      const m = line.match(/^([1-8])\.\s*([^:]+?)\s*:\s*(.*)$/);
      if (!m) continue;

      const posNum = parseInt(m[1], 10);
      const posLabel = m[2].trim();
      const valPart = m[3].trim();

      // Separate parenthetical breakdown if present
      const parenMatch = valPart.match(/^(.*?)\(([^)]+)\)\s*$/);
      const moneyStr = parenMatch ? parenMatch[1].trim() : valPart;
      const detailStr = parenMatch ? parenMatch[2].trim() : "";

      const lineOmzet = parseRupiahValue(moneyStr);
      if (lineOmzet <= 0 && !detailStr) continue;

      if (detailStr) {
        const splitRows = splitTelegramParenthetical(detailStr, lineOmzet, posNum, catalog);
        for (const r of splitRows) {
          blockRows.push({
            ...r,
            date: reportDate,
            monthId: reportDate.slice(0, 7),
            source: "telegram"
          });
        }
      } else if (lineOmzet > 0) {
        const posMeta = TELEGRAM_POSITIONS.find(p => p.pos === posNum) || TELEGRAM_POSITIONS[0];
        let matched = null;
        if (posNum === 1) matched = catalog.find(c => c.id === "infaq-umum");
        else if (posNum === 2) matched = catalog.find(c => c.id === "terapi-internal");
        else if (posNum === 8) matched = catalog.find(c => c.id === "paket-gcu");
        else matched = matchCatalogItem(posLabel, catalog, posNum);

        const itemName = matched ? matched.name : posLabel;
        const category = matched ? matched.category : posMeta.defaultCat;
        const modalBucket = matched ? matched.modalBucket : posMeta.defaultBucket;
        const qty = 1;
        let modalUnit = matched ? (Number(matched.modal) || 0) : 0;
        let totalModal = qty * modalUnit;
        if (isTieredJasaItem(itemName, category, modalBucket, posNum)) {
          const tiered = computeTieredJasaModal(lineOmzet, qty, itemName);
          modalUnit = tiered.modalUnit;
          totalModal = tiered.totalModal;
        }

        blockRows.push({
          date: reportDate,
          monthId: reportDate.slice(0, 7),
          itemName,
          category,
          modalBucket,
          telegramPos: posNum,
          qty,
          omzet: lineOmzet,
          modalUnit,
          totalModal,
          profitKotor: lineOmzet - totalModal,
          note: "",
          source: "telegram",
          matchedCatalog: Boolean(matched)
        });
      }
    }

    const parsedTotal = blockRows.reduce((a, r) => a + r.omzet, 0);
    reports.push({
      date: reportDate,
      reportedTotal,
      parsedTotal,
      rowsCount: blockRows.length,
      mismatch: reportedTotal > 0 && reportedTotal !== parsedTotal
    });
    allRows.push(...blockRows);
  }

  return { reports, rows: allRows };
}

/**
 * Export Finance GSM report to Excel-compatible UTF-8 BOM CSV.
 * @param {string} scope - 'all' | 'sales' | 'jasa_bhp' | 'operasional'
 */
export function safeCsvCell(v) {
  if (typeof v === "number" && Number.isFinite(v)) return `"${v}"`;
  let s = String(v ?? "");
  if (/^[\t\r]*[=+\-@\t\r]/.test(s)) s = "'" + s;
  return `"${s.replace(/"/g, '""')}"`;
}

export function buildFinanceCsv(monthId, sales, expenses, summary, scope = "all") {
  const csvEsc = safeCsvCell;
  const lines = [];

  if (scope === "dashboard") {
    lines.push([`RINGKASAN DASHBOARD KEUANGAN GRIYA SEHAT MARYAM — PERIODE ${monthId}`].map(csvEsc).join(","));
    lines.push("");
    lines.push(["KOMPONEN RINGKASAN", "NOMINAL (Rp)"].map(csvEsc).join(","));
    lines.push(["Total Omzet", summary.totalOmzet].map(csvEsc).join(","));
    lines.push(["Total Modal Jasa", summary.totalModalJasa].map(csvEsc).join(","));
    lines.push(["Total Modal Produk", summary.totalModalProduk].map(csvEsc).join(","));
    lines.push(["Profit Kotor", summary.profitKotor].map(csvEsc).join(","));
    lines.push(["Pengeluaran Modal Jasa & BHP", summary.pengeluaranJasa].map(csvEsc).join(","));
    lines.push(["Sisa Saldo Modal Jasa", summary.sisaModalJasa].map(csvEsc).join(","));
    lines.push(["Pengeluaran Operasional", summary.pengeluaranOperasional].map(csvEsc).join(","));
    lines.push(["Profit Bersih", summary.profitBersih].map(csvEsc).join(","));
    lines.push(["1/3 Pengelola", summary.bagiPengelola].map(csvEsc).join(","));
    lines.push(["1/3 Koperasi", summary.bagiKoperasi].map(csvEsc).join(","));
    lines.push(["1/3 Pondok", summary.bagiPondok].map(csvEsc).join(","));
    return "\uFEFF" + lines.join("\r\n");
  }

  if (scope === "sales") {
    lines.push([`LAPORAN PENJUALAN PRODUK DAN JASA GRIYA SEHAT MARYAM — PERIODE ${monthId}`].map(csvEsc).join(","));
    lines.push("");
    lines.push(["RINGKASAN PENJUALAN", "NOMINAL (Rp)"].map(csvEsc).join(","));
    lines.push(["Total Omzet", summary.totalOmzet].map(csvEsc).join(","));
    lines.push(["Total Modal Jasa", summary.totalModalJasa].map(csvEsc).join(","));
    lines.push(["Total Modal Produk", summary.totalModalProduk].map(csvEsc).join(","));
    lines.push(["Profit Kotor", summary.profitKotor].map(csvEsc).join(","));
    lines.push("");
    lines.push(["No", "Tanggal", "Kategori", "Bucket Modal", "Produk/Jasa", "Omzet", "Jml", "Modal", "Total Modal", "Profit Kotor", "Catatan"].map(csvEsc).join(","));
    const sortedSales = [...sales].sort((a, b) => (a.date || "").localeCompare(b.date || ""));
    sortedSales.forEach((s, i) => {
      lines.push([
        i + 1, s.date, s.category, s.modalBucket, s.itemName,
        s.omzet, s.qty, s.modalUnit, s.totalModal, s.profitKotor, s.note || ""
      ].map(csvEsc).join(","));
    });
    lines.push(["", "", "", "", "TOTAL", summary.totalOmzet, summary.totalQtyJasa + summary.totalQtyProduk, "", summary.totalModalAll, summary.profitKotor, ""].map(csvEsc).join(","));
    return "\uFEFF" + lines.join("\r\n");
  }

  if (scope === "jasa_bhp") {
    const ja = summary.jasaAlloc || {};
    lines.push([`LAPORAN PENGELUARAN JASA & BHP GRIYA SEHAT MARYAM — PERIODE ${monthId}`].map(csvEsc).join(","));
    lines.push("");
    lines.push(["RINGKASAN MODAL JASA & BHP", "NOMINAL (Rp)"].map(csvEsc).join(","));
    lines.push(["Modal Jasa (dari Penjualan Terapi)", summary.totalModalJasa].map(csvEsc).join(","));
    if (ja.tieredMatchCount > 0) {
      lines.push(["  • Alokasi Pos GSM", ja.gsm || 0].map(csvEsc).join(","));
      lines.push(["  • Alokasi Pos BHP", ja.bhp || 0].map(csvEsc).join(","));
      lines.push(["  • Alokasi Fee Bekam", ja.bekam || 0].map(csvEsc).join(","));
      lines.push(["  • Alokasi Fee Topung", ja.topung || 0].map(csvEsc).join(","));
    }
    lines.push(["Pengeluaran Modal Jasa & BHP", summary.pengeluaranJasa].map(csvEsc).join(","));
    lines.push(["Sisa Saldo Modal Jasa", summary.sisaModalJasa].map(csvEsc).join(","));
    lines.push("");
    lines.push(["No", "Tanggal", "Kategori/Keterangan", "Nota", "Nominal", "Catatan"].map(csvEsc).join(","));
    summary.jasaExpenses.forEach((e, i) => {
      lines.push([i + 1, e.date, e.description, e.hasNota ? "YA" : "BELUM", e.amount, parseExpenseTalangan(e).publicNote].map(csvEsc).join(","));
    });
    lines.push(["", "", "TOTAL PENGELUARAN JASA & BHP", "", summary.pengeluaranJasa, ""].map(csvEsc).join(","));
    return "\uFEFF" + lines.join("\r\n");
  }

  if (scope === "operasional") {
    const cf = summary.cashflowGroups || {};
    lines.push([`LAPORAN PENGELUARAN OPERASIONAL & CASHFLOW GSM — PERIODE ${monthId}`].map(csvEsc).join(","));
    lines.push("");
    lines.push(["RINGKASAN CASHFLOW & BAGI HASIL 1/3", "NOMINAL (Rp)"].map(csvEsc).join(","));
    lines.push(["Profit Kotor", summary.profitKotor].map(csvEsc).join(","));
    lines.push(["  • Cashflow: Operasional", cf.operasional?.total || 0].map(csvEsc).join(","));
    lines.push(["  • Cashflow: Pengobatan", cf.pengobatan?.total || 0].map(csvEsc).join(","));
    lines.push(["  • Cashflow: Konsumsi", cf.konsumsi?.total || 0].map(csvEsc).join(","));
    lines.push(["Total Pengeluaran Operasional", summary.pengeluaranOperasional].map(csvEsc).join(","));
    lines.push(["Profit Bersih", summary.profitBersih].map(csvEsc).join(","));
    lines.push(["1/3 Pengelola", summary.bagiPengelola].map(csvEsc).join(","));
    lines.push(["1/3 Koperasi", summary.bagiKoperasi].map(csvEsc).join(","));
    lines.push(["1/3 Pondok", summary.bagiPondok].map(csvEsc).join(","));
    lines.push("");
    lines.push(["No", "Tanggal", "Kategori Cashflow", "Keterangan", "Nota", "Nominal", "Catatan"].map(csvEsc).join(","));
    const labelMap = { operasional: "Operasional", pengobatan: "Pengobatan", konsumsi: "Konsumsi" };
    summary.oprExpenses.forEach((e, i) => {
      const sc = classifyOprSubCategory(e);
      lines.push([i + 1, e.date, labelMap[sc] || "Operasional", e.description, e.hasNota ? "YA" : "BELUM", e.amount, parseExpenseTalangan(e).publicNote].map(csvEsc).join(","));
    });
    lines.push(["", "", "", "TOTAL PENGELUARAN OPERASIONAL", "", summary.pengeluaranOperasional, ""].map(csvEsc).join(","));
    return "\uFEFF" + lines.join("\r\n");
  }

  if (scope === "talangan") {
    const tStats = computeTalanganSummary(expenses, monthId);
    const bc = tStats.byCategory || {};
    lines.push([`LAPORAN INTERNAL DANA TALANGAN KAS GSM — PERIODE ${monthId || "SEMUA"}`].map(csvEsc).join(","));
    lines.push("");
    lines.push(["RINGKASAN DANA TALANGAN KAS GSM", "NOMINAL (Rp)", "JUMLAH ITEM"].map(csvEsc).join(","));
    lines.push(["Total Dana Ditalangkan Kas GSM", tStats.totalAmount, tStats.count].map(csvEsc).join(","));
    lines.push(["  • Beli Obat / Strip Cek", bc.beli_obat?.total || 0, bc.beli_obat?.count || 0].map(csvEsc).join(","));
    lines.push(["  • Biaya Pengobatan / Berobat", bc.pengobatan?.total || 0, bc.pengobatan?.count || 0].map(csvEsc).join(","));
    lines.push(["  • Talangan Lainnya", bc.lainnya?.total || 0, bc.lainnya?.count || 0].map(csvEsc).join(","));
    lines.push(["Belum Diganti (Piutang Kas GSM)", tStats.unpaidAmount, tStats.unpaidCount].map(csvEsc).join(","));
    lines.push(["Sudah Diganti / Lunas", tStats.reimbursedAmount, tStats.reimbursedCount].map(csvEsc).join(","));
    lines.push("");
    lines.push(["No", "Tanggal", "Pos Kas", "Keperluan Talangan", "Keterangan Pengeluaran", "Detail Talangan", "Status Penggantian", "Nota", "Nominal"].map(csvEsc).join(","));
    tStats.items.forEach((e, i) => {
      const catLbl = TALANGAN_CATEGORIES[e.tlg.talanganCategory]?.short || "Talangan";
      const posLbl = e.type === "jasa_bhp" ? "Jasa & BHP" : "Operasional";
      const stLbl = e.tlg.talanganReimbursed
        ? (e.tlg.talanganReimbursedDate ? `SUDAH DIGANTI (${e.tlg.talanganReimbursedDate})` : "SUDAH DIGANTI")
        : "BELUM DIGANTI";
      lines.push([
        i + 1, e.date, posLbl, catLbl, e.description, e.tlg.talanganFor || "", stLbl, e.hasNota ? "YA" : "BELUM", e.amount
      ].map(csvEsc).join(","));
    });
    lines.push(["", "", "", "", "TOTAL DANA TALANGAN", "", "", "", tStats.totalAmount].map(csvEsc).join(","));
    return "\uFEFF" + lines.join("\r\n");
  }

  lines.push([`LAPORAN KEUANGAN GRIYA SEHAT MARYAM — PERIODE ${monthId}`].map(csvEsc).join(","));
  lines.push("");

  // Section 1: Ringkasan Eksekutif & Bagi Hasil 1/3
  lines.push(["RINGKASAN KEUANGAN & BAGI HASIL 1/3", "NOMINAL (Rp)"].map(csvEsc).join(","));
  lines.push(["Total Omzet", summary.totalOmzet].map(csvEsc).join(","));
  lines.push(["Total Modal Jasa", summary.totalModalJasa].map(csvEsc).join(","));
  lines.push(["Total Modal Produk", summary.totalModalProduk].map(csvEsc).join(","));
  lines.push(["Profit Kotor", summary.profitKotor].map(csvEsc).join(","));
  lines.push(["Pengeluaran Modal Jasa & BHP", summary.pengeluaranJasa].map(csvEsc).join(","));
  lines.push(["Sisa Saldo Modal Jasa", summary.sisaModalJasa].map(csvEsc).join(","));
  lines.push(["Pengeluaran Operasional", summary.pengeluaranOperasional].map(csvEsc).join(","));
  lines.push(["Profit Bersih", summary.profitBersih].map(csvEsc).join(","));
  lines.push(["1/3 Pengelola", summary.bagiPengelola].map(csvEsc).join(","));
  lines.push(["1/3 Koperasi", summary.bagiKoperasi].map(csvEsc).join(","));
  lines.push(["1/3 Pondok", summary.bagiPondok].map(csvEsc).join(","));
  lines.push("");

  // Section 2: Penjualan Produk & Jasa
  lines.push(["1. LAPORAN PENJUALAN PRODUK DAN JASA"].map(csvEsc).join(","));
  lines.push(["No", "Tanggal", "Kategori", "Bucket Modal", "Produk/Jasa", "Omzet", "Jml", "Modal", "Total Modal", "Profit Kotor", "Catatan"].map(csvEsc).join(","));
  const sortedSales = [...sales].sort((a, b) => (a.date || "").localeCompare(b.date || ""));
  sortedSales.forEach((s, i) => {
    lines.push([
      i + 1, s.date, s.category, s.modalBucket, s.itemName,
      s.omzet, s.qty, s.modalUnit, s.totalModal, s.profitKotor, s.note || ""
    ].map(csvEsc).join(","));
  });
  lines.push("");

  // Section 3: Pengeluaran Jasa & BHP
  lines.push(["2. LAPORAN PENGELUARAN JASA & BHP"].map(csvEsc).join(","));
  lines.push(["No", "Tanggal", "Kategori/Keterangan", "Nota", "Nominal"].map(csvEsc).join(","));
  summary.jasaExpenses.forEach((e, i) => {
    lines.push([i + 1, e.date, e.description, e.hasNota ? "YA" : "BELUM", e.amount].map(csvEsc).join(","));
  });
  lines.push(["", "", "TOTAL PENGELUARAN JASA & BHP", "", summary.pengeluaranJasa].map(csvEsc).join(","));
  lines.push("");

  // Section 4: Pengeluaran Operasional
  lines.push(["3. LAPORAN PENGELUARAN OPERASIONAL"].map(csvEsc).join(","));
  lines.push(["No", "Tanggal", "Kategori/Keterangan", "Nota", "Nominal"].map(csvEsc).join(","));
  summary.oprExpenses.forEach((e, i) => {
    lines.push([i + 1, e.date, e.description, e.hasNota ? "YA" : "BELUM", e.amount].map(csvEsc).join(","));
  });
  lines.push(["", "", "TOTAL PENGELUARAN OPERASIONAL", "", summary.pengeluaranOperasional].map(csvEsc).join(","));

  return "\uFEFF" + lines.join("\r\n");
}

// ==================== SMART RAKER EXCEL WORKBOOK PARSER (2026) ====================

const RAKER_MONTH_PATTERNS = [
  [/januari|\bjan\b/i, 1], [/februari|\bfeb\b/i, 2], [/maret|\bmar\b/i, 3],
  [/april|\bapr\b/i, 4], [/\bmei\b/i, 5], [/juni|\bjun\b/i, 6],
  [/juli|\bjul\b/i, 7], [/agustus|\bagt\b|\bagu\b/i, 8], [/september|\bsept?\b/i, 9],
  [/oktober|\bokt\b/i, 10], [/november|\bnov\b/i, 11], [/desember|\bdes\b/i, 12]
];

function rakerExcelSerialToIso(v, fallbackYear = 2026, fallbackMonth = 1) {
  if (typeof v === "number" && v > 40000 && v < 55000) {
    return new Date(Math.round((v - 25569) * 86400 * 1000)).toISOString().slice(0, 10);
  }
  const s = String(v || "").trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const dmy = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})$/);
  if (dmy) {
    const yy = dmy[3].length === 2 ? `20${dmy[3]}` : dmy[3];
    return `${yy}-${dmy[2].padStart(2, "0")}-${dmy[1].padStart(2, "0")}`;
  }
  return `${fallbackYear}-${String(fallbackMonth).padStart(2, "0")}-01`;
}

function detectRakerSheetMonthYear(sheetName, rows) {
  const r3 = String(rows[2]?.[0] || "");
  const yrMatch = `${sheetName} ${r3}`.match(/\b(20\d{2})\b/);
  const year = yrMatch ? Number(yrMatch[1]) : 2026;
  let month = 0;
  for (const [re, m] of RAKER_MONTH_PATTERNS) {
    if (re.test(sheetName)) { month = m; break; }
  }
  if (!month) {
    for (const [re, m] of RAKER_MONTH_PATTERNS) {
      if (re.test(r3)) { month = m; break; }
    }
  }
  return { year, month };
}

function classifyRakerSaleItem(itemName, rawKat, gcuInJasa = false) {
  const low = String(itemName || "").toLowerCase().trim();
  const isGcu = /\bgcu\b|gula\s*darah|asam\s*urat|kolestrol|kolesterol/i.test(low);
  const isJasaByName = isGcu || /terapi|bekam|topung|yomeho|yumeiho|akupresur|akupuntur|sinar|infaq|donasi|sewa\s*lapak|ongkir|baksos|cek\s*kesehatan|fisioterapi|profit\s*aplikasi/i.test(low);
  const category = rawKat ? (/jasa/i.test(String(rawKat)) ? "Jasa" : "Produk") : (isJasaByName ? "Jasa" : "Produk");
  const modalBucket = (category === "Jasa" && (!isGcu || gcuInJasa)) ? "jasa" : "produk";
  let telegramPos = 3;
  if (/infaq\s*umum|donasi|sewa\s*lapak|ongkir|baksos/i.test(low)) telegramPos = 1;
  else if (isGcu) telegramPos = 8;
  else if (category === "Jasa") telegramPos = 2;
  else if (/^hni[-\s]|pgh\s/i.test(low)) telegramPos = 5;
  else if (/sr12/i.test(low)) telegramPos = 4;
  return { category, modalBucket, telegramPos, isGcu };
}

function parseSingleRakerSheet(ws, sheetName, XLSX) {
  const rows = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: "" });
  const { year, month } = detectRakerSheetMonthYear(sheetName, rows);
  if (!month) return null;
  const monthId = `${year}-${String(month).padStart(2, "0")}`;
  const isRev = /^\s*rev\b/i.test(sheetName);
  const r5 = rows[4] || [];
  const hasKat = String(r5[2] || "").toLowerCase().includes("kategori");

  // Read Excel's own Modal Jasa / Modal Produk reference box (cols O..AA, rows 1..10) to match exact GCU bucket convention
  let excelModalJasa = null;
  let excelModalProduk = null;
  for (let rr = 0; rr < 10; rr++) {
    for (let cc = 14; cc < 28; cc++) {
      const addr = XLSX.utils.encode_cell({ r: rr, c: cc });
      const label = String(ws[addr]?.v || "").trim();
      if (/modal\s*jasa/i.test(label) && excelModalJasa === null) {
        const c1 = ws[XLSX.utils.encode_cell({ r: rr, c: cc + 1 })]?.v;
        const c2 = ws[XLSX.utils.encode_cell({ r: rr, c: cc + 2 })]?.v;
        const num = typeof c1 === "number" ? c1 : (typeof c2 === "number" ? c2 : null);
        if (num != null) excelModalJasa = Math.round(num);
      }
      if (/modal\s*produk/i.test(label) && excelModalProduk === null) {
        const c1 = ws[XLSX.utils.encode_cell({ r: rr, c: cc + 1 })]?.v;
        const c2 = ws[XLSX.utils.encode_cell({ r: rr, c: cc + 2 })]?.v;
        const num = typeof c1 === "number" ? c1 : (typeof c2 === "number" ? c2 : null);
        if (num != null) excelModalProduk = Math.round(num);
      }
    }
  }

  // Extract raw sales first to determine whether GCU belongs in Modal Jasa (Jan–Jun) or Modal Produk (Jul–Okt)
  const colDate = 1;
  const colKat = hasKat ? 2 : -1;
  const colName = hasKat ? 3 : 2;
  const colOmz = hasKat ? 4 : 3;
  const colQty = hasKat ? 5 : 4;
  const colMU = hasKat ? 6 : 5;
  const colMT = hasKat ? 7 : 6;

  const rawSales = [];
  for (let i = 5; i < rows.length; i++) {
    const r = rows[i] || [];
    const nm = String(r[colName] || "").trim();
    if (!nm || /^total/i.test(nm) || /^total/i.test(String(r[0] || "")) || /^total/i.test(String(r[1] || ""))) continue;
    const omz = Math.round(Number(r[colOmz]) || 0);
    const rawQty = Number(r[colQty]);
    const qty = Number.isFinite(rawQty) && rawQty > 0 ? rawQty : 1;
    const mu = Math.max(0, Math.round(Number(r[colMU]) || 0));
    const mt = Math.max(0, Math.round(Number(r[colMT]) || 0));
    if (!r[colDate] && omz === 0) continue;
    rawSales.push({
      date: rakerExcelSerialToIso(r[colDate], year, month),
      rawKat: colKat >= 0 ? String(r[colKat] || "").trim() : "",
      itemName: nm.slice(0, 140),
      qty,
      omzet: Math.max(0, omz),
      modalUnit: mu,
      totalModal: mt,
      profitKotor: Math.max(0, omz) - mt
    });
  }

  let jasaNonGcuSum = 0;
  let gcuModalSum = 0;
  rawSales.forEach(rs => {
    const c = classifyRakerSaleItem(rs.itemName, rs.rawKat, false);
    if (c.isGcu) gcuModalSum += rs.totalModal;
    else if (c.modalBucket === "jasa") jasaNonGcuSum += rs.totalModal;
  });
  const gcuInJasa = excelModalJasa != null && gcuModalSum > 0
    ? Math.abs((jasaNonGcuSum + gcuModalSum) - excelModalJasa) < Math.abs(jasaNonGcuSum - excelModalJasa)
    : (month <= 6);

  const sales = rawSales.map((rs, idx) => {
    const { category, modalBucket, telegramPos } = classifyRakerSaleItem(rs.itemName, rs.rawKat, gcuInJasa);
    return {
      id: `raker26-${monthId}-s${String(idx + 1).padStart(3, "0")}`,
      date: rs.date,
      monthId,
      category,
      modalBucket,
      telegramPos,
      itemName: rs.itemName,
      qty: rs.qty,
      omzet: rs.omzet,
      modalUnit: rs.modalUnit,
      totalModal: rs.totalModal,
      profitKotor: rs.profitKotor,
      note: `Impor Excel Raker (${sheetName})`.slice(0, 300),
      source: "import"
    };
  });

  // Extract expenses: ONLY first Jasa/BHP table & ONLY first Operasional table (prevents duplicate col AF in Agu/Sep!)
  const expenses = [];
  const r1 = rows[0] || [];
  let foundJasa = false;
  let foundOpr = false;
  for (let c = 15; c < Math.max(r1.length, 36); c++) {
    const title = String(r1[c] || "").trim();
    if (!/pengeluaran/i.test(title)) continue;
    const isJasaTbl = /jasa|bhp/i.test(title);
    if (isJasaTbl && foundJasa) continue;
    if (!isJasaTbl && foundOpr) continue;

    let hRow = -1;
    let tCol = c;
    for (let hr = 3; hr <= 11; hr++) {
      for (let tc = Math.max(15, c - 1); tc <= c + 2; tc++) {
        if (/^tanggal$/i.test(String((rows[hr] || [])[tc] || "").trim())) {
          hRow = hr;
          tCol = tc;
          break;
        }
      }
      if (hRow >= 0) break;
    }
    if (hRow < 0) continue;
    const hdr = rows[hRow] || [];
    let descCol = tCol + 1;
    let notaCol = -1;
    let amtCol = -1;
    for (let kc = tCol + 1; kc <= tCol + 5; kc++) {
      const h = String(hdr[kc] || "").toLowerCase();
      if (/nota/i.test(h)) notaCol = kc;
      else if (/nominal|jumlah|biaya|harga|total/i.test(h)) amtCol = kc;
      else if (/kategori|ket|uraian|item|pengeluaran/i.test(h)) descCol = kc;
    }
    if (amtCol < 0) amtCol = notaCol >= 0 ? notaCol + 1 : tCol + 2;
    if (isJasaTbl) foundJasa = true;
    else foundOpr = true;

    let idx = 0;
    for (let i = hRow + 1; i < rows.length; i++) {
      const rr = rows[i] || [];
      const desc = String(rr[descCol] || "").trim();
      const amt = Math.max(0, Math.round(Number(rr[amtCol]) || 0));
      if ((!desc && amt === 0) || /^total/i.test(desc) || /^total/i.test(String(rr[tCol] || ""))) continue;
      if (!desc) continue;
      idx++;
      const expDate = rakerExcelSerialToIso(rr[tCol], year, month);
      const expObj = {
        id: `raker26-${monthId}-${isJasaTbl ? "bhp" : "opr"}${String(idx).padStart(3, "0")}`,
        date: expDate,
        monthId,
        type: isJasaTbl ? "jasa_bhp" : "operasional",
        description: desc.slice(0, 200),
        hasNota: Boolean(notaCol >= 0 && (rr[notaCol] === true || /^true|ada|ya|1$/i.test(String(rr[notaCol] || "")))),
        amount: amt,
        note: `Impor Excel Raker (${sheetName})`.slice(0, 300)
      };
      if (!isJasaTbl) expObj.subCategory = classifyOprSubCategory(expObj);
      expenses.push(expObj);
    }
  }

  // Quality diagnostics: detect copied/wrong-month expenses (e.g. Rev PENJUALAN MEI has June expenses; PENJUALAN NOV has Oct expenses)
  const expSameMonthCount = expenses.filter(e => e.date.startsWith(monthId)).length;
  const expWrongMonthCount = expenses.length - expSameMonthCount;
  const hasWrongMonthExpenses = expenses.length > 0 && expWrongMonthCount > expSameMonthCount;
  const isDraftTemplate = (sales.length <= 2 && hasWrongMonthExpenses) || (sales.length === 0 && expenses.length === 0);

  const summary = computeMonthlyFinanceSummary(sales, expenses, monthId);
  return {
    sheetName,
    monthId,
    year,
    month,
    isRev,
    sales,
    expenses,
    summary,
    excelModalJasa,
    excelModalProduk,
    hasWrongMonthExpenses,
    isDraftTemplate
  };
}

/**
 * Smart multi-sheet Raker Finance workbook parser:
 * - Deduplicates `PENJUALAN <BLN>` vs `Rev PENJUALAN <BLN>` intelligently
 * - Chooses official Pimpinan `Rev` report when valid (Jun–Okt)
 * - Auto-rejects broken/unaligned `Rev` copies (e.g. Rev Mei with June expenses -> uses real Mei)
 * - Flags incomplete template drafts (e.g. Nov with Oct expenses) so existing Cloud data stays safe
 */
export function parseRakerFinanceWorkbook(wb, XLSX) {
  const byMonth = new Map();
  const ignoredSheets = [];

  for (const name of wb.SheetNames || []) {
    if (/^\s*(master|report|legenda|template)\s*$/i.test(name)) {
      ignoredSheets.push({ name, reason: "Sheet referensi/rekap (bukan transaksi bulanan)" });
      continue;
    }
    const parsed = parseSingleRakerSheet(wb.Sheets[name], name, XLSX);
    if (!parsed) {
      ignoredSheets.push({ name, reason: "Bukan sheet laporan bulanan" });
      continue;
    }
    if (!byMonth.has(parsed.monthId)) byMonth.set(parsed.monthId, []);
    byMonth.get(parsed.monthId).push(parsed);
  }

  const months = [];
  const sortedMonthIds = Array.from(byMonth.keys()).sort();

  for (const monthId of sortedMonthIds) {
    const candidates = byMonth.get(monthId);
    let chosen = candidates[0];
    let reason = `Sheet tunggal (${chosen.sheetName})`;

    if (candidates.length > 1) {
      const revCand = candidates.find(c => c.isRev);
      const rawCand = candidates.find(c => !c.isRev) || candidates[0];
      if (revCand && !revCand.hasWrongMonthExpenses && !revCand.isDraftTemplate) {
        chosen = revCand;
        reason = `Dipakai versi Laporan Pimpinan (${revCand.sheetName}); duplikat ${rawCand.sheetName} otomatis dilewati`;
        ignoredSheets.push({ name: rawCand.sheetName, reason: `Duplikat ${revCand.sheetName} (sudah terwakili versi Rev Pimpinan)` });
      } else {
        chosen = rawCand;
        reason = revCand?.hasWrongMonthExpenses
          ? `Dipakai ${rawCand.sheetName}; ${revCand.sheetName} dilewati karena tanggal pengeluarannya bukan bulan ini`
          : `Dipakai ${rawCand.sheetName}`;
        if (revCand) ignoredSheets.push({ name: revCand.sheetName, reason: "Pengeluaran masih salinan bulan lain / belum selesai" });
      }
    } else if (chosen.isDraftTemplate) {
      reason = `⚠️ Draft template (${chosen.sales.length} penjualan, pengeluaran masih copas bulan lain) — dilewati default`;
    }

    months.push({
      ...chosen,
      reason,
      selected: !chosen.isDraftTemplate
    });
  }

  return { months, ignoredSheets };
}

// ==================== PENGELOLAAN UANG MODAL & LABA PER PRODUK (ACCOUNTING ENGINE) ====================

export const CAPITAL_START_MONTH = "2027-01";

export const CAPITAL_TX_TYPES = {
  modal_in: { key: "modal_in", label: "💰 Suntik / Modal Awal", short: "Modal Masuk", tone: "in" },
  modal_out: { key: "modal_out", label: "🏦 Tarik Modal", short: "Tarik Modal", tone: "out" },
  restock: { key: "restock", label: "📦 Belanja Stok / Produksi Batch", short: "Belanja Stok", tone: "stock" },
  prod_expense: { key: "prod_expense", label: "🧾 Pengeluaran Khusus Produk", short: "Pengeluaran Produk", tone: "exp" }
};

export const DEFAULT_MANAGED_PRODUCTS = [
  {
    id: "prod-jahe-santri",
    name: "Jahe Santri",
    categoryLabel: "Herbal Produksi Pondok",
    unitLabel: "pcs",
    hppUnit: 20000,
    sellPrice: 35000,
    openingStock: 0,
    matchKeywords: ["jahe santri", "jahe 100", "jahe 200", "jahe mak nur", "jahe bang bari"],
    active: true,
    notes: "Mencakup varian Jahe Santri 100gr (HPP Rp13rb), 200gr (HPP Rp20rb), & distribusi mitra."
  },
  {
    id: "prod-qaf-madu",
    name: "Qaf Madu",
    categoryLabel: "Repack & Madu Pondok",
    unitLabel: "btl",
    hppUnit: 20000,
    sellPrice: 50000,
    openingStock: 0,
    matchKeywords: ["qaf madu", "madu manis", "madu pahit", "madu kelulut", "sarang madu"],
    active: true,
    notes: "Mencakup Qaf Madu / Madu Manis, Madu Pahit, Madu Kelulut (100ml, 250ml, 500ml, 1L)."
  },
  {
    id: "prod-gurah-mata",
    name: "Gurah Mata",
    categoryLabel: "Herbal Tetes & Mitra",
    unitLabel: "btl",
    hppUnit: 5000,
    sellPrice: 20000,
    openingStock: 0,
    matchKeywords: ["gurah mata", "gurah bang bari", "gurah"],
    active: true,
    notes: "Gurah Mata 12ml (HPP Rp5rb, Jual Rp20rb) & distribusi mitra."
  }
];

export function mergeManagedProducts(cloudDocs = []) {
  const map = new Map();
  for (const p of DEFAULT_MANAGED_PRODUCTS) {
    map.set(p.id, { ...p, isDefault: true });
  }
  for (const d of cloudDocs || []) {
    if (!d || !d.id) continue;
    const base = map.get(d.id);
    map.set(d.id, {
      ...(base || {}),
      ...d,
      matchKeywords: Array.isArray(d.matchKeywords) && d.matchKeywords.length
        ? d.matchKeywords
        : (base?.matchKeywords || [String(d.name || "").toLowerCase()]),
      isDefault: Boolean(base)
    });
  }
  return Array.from(map.values())
    .filter(p => p.active !== false)
    .sort((a, b) => (a.isDefault === b.isDefault ? a.name.localeCompare(b.name, "id") : (a.isDefault ? -1 : 1)));
}

export function matchSaleToManagedProduct(sale, products = []) {
  const nameLow = String(sale?.itemName || "").toLowerCase().trim();
  if (!nameLow) return null;
  // Prefer longest matching keyword to avoid accidental collisions
  let bestProd = null;
  let bestLen = 0;
  for (const p of products) {
    const kws = Array.isArray(p.matchKeywords) && p.matchKeywords.length
      ? p.matchKeywords
      : [String(p.name || "").toLowerCase()];
    for (const rawKw of kws) {
      const kw = String(rawKw || "").toLowerCase().trim();
      if (kw.length >= 3 && nameLow.includes(kw) && kw.length > bestLen) {
        bestLen = kw.length;
        bestProd = p;
      }
    }
  }
  return bestProd;
}

/**
 * Accountant-grade Capital & Product P&L Engine:
 * 1. Balance Sheet (Cumulative up to active period end):
 *    - Saldo Kas Modal = Modal Awal/Top-Up - Tarik Modal - Belanja Stok + HPP Kembali dari Penjualan
 *    - Nilai Aset Stok = max(0, Stok Masuk - Stok Terjual) * HPP Efektif
 *    - Total Kekayaan Modal = Saldo Kas Modal + Nilai Aset Stok
 * 2. Income Statement / P&L (Strictly for active month or YYYY-ALL):
 *    - Profit Kotor = Omzet - HPP Terjual
 *    - Keuntungan Bersih = Profit Kotor - Pengeluaran Khusus Produk
 *    - Margin Bersih (%) = (Keuntungan Bersih / Omzet) * 100
 *    - BEP Status = compares Profit Kotor against Belanja Stok in period
 */
export function computeProductCapitalAnalytics({ products = [], capitalTxs = [], sales = [], monthId = "", capitalStartMonth = CAPITAL_START_MONTH }) {
  const startMonth = capitalStartMonth || CAPITAL_START_MONTH;
  const isFullYear = /^\d{4}-ALL$/.test(String(monthId || ""));
  const yearPrefix = isFullYear ? `${String(monthId).slice(0, 4)}-` : "";
  const cumCutoff = isFullYear ? `${String(monthId).slice(0, 4)}-12` : (monthId || "9999-12");
  const isPreCapitalEra = Boolean(monthId && cumCutoff < startMonth);

  const inPeriod = (m) => {
    if (!monthId) return true;
    return isFullYear ? String(m || "").startsWith(yearPrefix) : String(m || "") === monthId;
  };
  const upToPeriod = (m) => {
    if (isPreCapitalEra) return false;
    const mm = String(m || "");
    if (!mm) return true;
    if (mm < startMonth) return false;
    return monthId ? mm <= cumCutoff : true;
  };

  // Pre-match sales to managed products
  const salesByProdCum = new Map();
  const salesByProdPeriod = new Map();
  for (const p of products) {
    salesByProdCum.set(p.id, []);
    salesByProdPeriod.set(p.id, []);
  }

  for (const s of sales || []) {
    const prod = matchSaleToManagedProduct(s, products);
    if (!prod) continue;
    const m = s.monthId || (s.date || "").slice(0, 7);
    if (upToPeriod(m)) salesByProdCum.get(prod.id).push(s);
    if (inPeriod(m)) salesByProdPeriod.get(prod.id).push(s);
  }

  // Group capital txs by productId (including 'umum' shared pool)
  const txsByProdCum = new Map();
  const txsByProdPeriod = new Map();
  for (const p of products) {
    txsByProdCum.set(p.id, []);
    txsByProdPeriod.set(p.id, []);
  }
  const umumTxsCum = [];
  const umumTxsPeriod = [];

  for (const tx of capitalTxs || []) {
    const m = tx.monthId || (tx.date || "").slice(0, 7);
    if (tx.productId === "umum" || !txsByProdCum.has(tx.productId)) {
      if (upToPeriod(m)) umumTxsCum.push(tx);
      if (inPeriod(m)) umumTxsPeriod.push(tx);
    } else {
      if (upToPeriod(m)) txsByProdCum.get(tx.productId).push(tx);
      if (inPeriod(m)) txsByProdPeriod.get(tx.productId).push(tx);
    }
  }

  const productCards = products.map(p => {
    const cumTxs = txsByProdCum.get(p.id) || [];
    const perTxs = txsByProdPeriod.get(p.id) || [];
    const cumSales = salesByProdCum.get(p.id) || [];
    const perSales = salesByProdPeriod.get(p.id) || [];

    // 1. Cumulative Capital & Stock (Balance Sheet)
    const modalMasukCum = cumTxs.filter(t => t.txType === "modal_in").reduce((a, t) => a + (Number(t.amount) || 0), 0);
    const modalTarikCum = cumTxs.filter(t => t.txType === "modal_out").reduce((a, t) => a + (Number(t.amount) || 0), 0);
    const belanjaStokCum = cumTxs.filter(t => t.txType === "restock").reduce((a, t) => a + (Number(t.amount) || 0), 0);
    const restockQtyCum = cumTxs.filter(t => t.txType === "restock").reduce((a, t) => a + (Number(t.qty) || 0), 0);
    const hppKembaliCum = cumSales.reduce((a, s) => a + (Number(s.totalModal) || 0), 0);
    const qtyTerjualCum = cumSales.reduce((a, s) => a + (Number(s.qty) || 0), 0);

    const modalNetDisetor = modalMasukCum - modalTarikCum;
    const saldoKasModal = modalNetDisetor - belanjaStokCum + hppKembaliCum;

    const openingStock = isPreCapitalEra ? 0 : (Number(p.openingStock) || 0);
    const stokMasukCum = openingStock + restockQtyCum;
    const hasStockTracking = stokMasukCum > 0;
    const stokSisa = hasStockTracking ? (stokMasukCum - qtyTerjualCum) : null;
    const avgBatchHpp = restockQtyCum > 0 ? Math.round(belanjaStokCum / restockQtyCum) : (Number(p.hppUnit) || 0);
    const nilaiAsetStok = hasStockTracking ? Math.max(0, stokSisa) * avgBatchHpp : 0;
    const totalAsetModal = saldoKasModal + nilaiAsetStok;

    // 2. Active Period P&L (Income Statement)
    const qtyTerjual = perSales.reduce((a, s) => a + (Number(s.qty) || 0), 0);
    const omzet = perSales.reduce((a, s) => a + (Number(s.omzet) || 0), 0);
    const hppTerjual = perSales.reduce((a, s) => a + (Number(s.totalModal) || 0), 0);
    const profitKotor = omzet - hppTerjual;
    const pengeluaranProduk = perTxs.filter(t => t.txType === "prod_expense").reduce((a, t) => a + (Number(t.amount) || 0), 0);
    const belanjaStokPeriod = perTxs.filter(t => t.txType === "restock").reduce((a, t) => a + (Number(t.amount) || 0), 0);
    const modalMasukPeriod = perTxs.filter(t => t.txType === "modal_in").reduce((a, t) => a + (Number(t.amount) || 0), 0);
    const profitBersih = profitKotor - pengeluaranProduk;
    const marginBersihPct = omzet > 0 ? Math.round((profitBersih / omzet) * 1000) / 10 : 0;

    // 3. BEP (Break-Even Point) indicator on batch spend
    const avgProfitPerUnit = qtyTerjual > 0
      ? Math.max(0, profitKotor / qtyTerjual)
      : Math.max(0, (Number(p.sellPrice) || 0) - (Number(p.hppUnit) || 0));
    let bepText = "";
    let bepReached = false;
    if (belanjaStokCum > 0) {
      if (omzet >= belanjaStokCum || hppKembaliCum + profitKotor >= belanjaStokCum) {
        bepReached = true;
        bepText = "✅ Balik Modal Tercapai";
      } else if (avgProfitPerUnit > 0) {
        const sisaRp = belanjaStokCum - (hppKembaliCum + Math.max(0, profitKotor));
        const unitNeed = Math.max(1, Math.ceil(sisaRp / Math.max(1, (Number(p.sellPrice) || avgProfitPerUnit))));
        bepText = `🎯 ~${unitNeed} ${p.unitLabel || "pcs"} lagi utk balik modal`;
      }
    }

    return {
      product: p,
      // Period P&L
      salesCount: perSales.length,
      qtyTerjual,
      omzet,
      hppTerjual,
      profitKotor,
      pengeluaranProduk,
      profitBersih,
      marginBersihPct,
      belanjaStokPeriod,
      modalMasukPeriod,
      // Cumulative Capital & Inventory
      modalMasukCum,
      modalTarikCum,
      modalNetDisetor,
      belanjaStokCum,
      hppKembaliCum,
      saldoKasModal,
      hasStockTracking,
      stokMasukCum,
      qtyTerjualCum,
      stokSisa,
      avgBatchHpp,
      nilaiAsetStok,
      totalAsetModal,
      bepReached,
      bepText
    };
  });

  // Shared ("umum") capital pool
  const umumModalMasuk = umumTxsCum.filter(t => t.txType === "modal_in").reduce((a, t) => a + (Number(t.amount) || 0), 0);
  const umumModalTarik = umumTxsCum.filter(t => t.txType === "modal_out").reduce((a, t) => a + (Number(t.amount) || 0), 0);
  const umumBelanja = umumTxsCum.filter(t => t.txType === "restock").reduce((a, t) => a + (Number(t.amount) || 0), 0);
  const umumExpPeriod = umumTxsPeriod.filter(t => t.txType === "prod_expense").reduce((a, t) => a + (Number(t.amount) || 0), 0);

  const totals = {
    modalMasukCum: productCards.reduce((a, c) => a + c.modalMasukCum, 0) + umumModalMasuk,
    modalTarikCum: productCards.reduce((a, c) => a + c.modalTarikCum, 0) + umumModalTarik,
    modalNetDisetor: productCards.reduce((a, c) => a + c.modalNetDisetor, 0) + (umumModalMasuk - umumModalTarik),
    belanjaStokCum: productCards.reduce((a, c) => a + c.belanjaStokCum, 0) + umumBelanja,
    hppKembaliCum: productCards.reduce((a, c) => a + c.hppKembaliCum, 0),
    saldoKasModal: productCards.reduce((a, c) => a + c.saldoKasModal, 0) + (umumModalMasuk - umumModalTarik - umumBelanja),
    nilaiAsetStok: productCards.reduce((a, c) => a + c.nilaiAsetStok, 0),
    totalAsetModal: productCards.reduce((a, c) => a + c.totalAsetModal, 0) + (umumModalMasuk - umumModalTarik - umumBelanja),
    omzet: productCards.reduce((a, c) => a + c.omzet, 0),
    hppTerjual: productCards.reduce((a, c) => a + c.hppTerjual, 0),
    profitKotor: productCards.reduce((a, c) => a + c.profitKotor, 0),
    pengeluaranProduk: productCards.reduce((a, c) => a + c.pengeluaranProduk, 0) + umumExpPeriod,
    profitBersih: productCards.reduce((a, c) => a + c.profitBersih, 0) - umumExpPeriod
  };

  const periodTxs = (capitalTxs || [])
    .filter(t => inPeriod(t.monthId || (t.date || "").slice(0, 7)))
    .sort((a, b) => (b.date || "").localeCompare(a.date || "") || (b.id || "").localeCompare(a.id || ""));

  return {
    monthId,
    capitalStartMonth: startMonth,
    isPreCapitalEra,
    productCards,
    totals,
    periodTxs,
    allTxs: [...(capitalTxs || [])].sort((a, b) => (b.date || "").localeCompare(a.date || "") || (b.id || "").localeCompare(a.id || ""))
  };
}

export function buildCapitalWaSummary(analytics, periodLabel) {
  const t = analytics.totals;
  const lines = [
    `*LAPORAN MODAL & LABA PRODUK GSM*`,
    `Periode: *${periodLabel}*`,
    ``,
    `*1. RINGKASAN KAS MODAL (MULAI JAN 2027)*`,
    `• Modal Disetor (Net): ${formatRpFinance(t.modalNetDisetor)}`,
    `• Belanja Stok/Bahan: ${formatRpFinance(t.belanjaStokCum)}`,
    `• Modal Kembali (HPP Terjual): ${formatRpFinance(t.hppKembaliCum)}`,
    `• *Saldo Kas Modal Siap Putar:* ${formatRpFinance(t.saldoKasModal)}`,
    ...(t.nilaiAsetStok > 0 ? [`• Nilai Aset Stok Tersisa: ${formatRpFinance(t.nilaiAsetStok)}`] : []),
    ``,
    `*2. LABA BERSIH PER PRODUK (${periodLabel.toUpperCase()})*`
  ];
  analytics.productCards.forEach((c, idx) => {
    lines.push(`${idx + 1}. *${c.product.name}* (${c.qtyTerjual} ${c.product.unitLabel || "pcs"} terjual)`);
    lines.push(`   Omzet ${formatRpFinance(c.omzet)} | HPP ${formatRpFinance(c.hppTerjual)} | Keluar ${formatRpFinance(c.pengeluaranProduk)}`);
    lines.push(`   *Untung Bersih: ${formatRpFinance(c.profitBersih)}* (${c.marginBersihPct}%) • Kas Modal: ${formatRpFinance(c.saldoKasModal)}`);
  });
  lines.push(``);
  lines.push(`*TOTAL UNTUNG BERSIH PRODUK:* ${formatRpFinance(t.profitBersih)}`);
  lines.push(`_GSM Workspace Cloud_`);
  return lines.join("\n");
}
