// =========================================================================
// GSM Care — Auto-Parser WA Koordinasi Jobdesc & Kehadiran HP (KPI 1.1)
// Membaca file .txt Export Chat WA atau copy-paste pesan koordinasi
// =========================================================================

const ID_MONTHS = {
  januari: 1, jan: 1, februari: 2, feb: 2, pebruari: 2, maret: 3, mar: 3,
  april: 4, apr: 4, mei: 5, juni: 6, jun: 6, juli: 7, jul: 7,
  agustus: 8, agu: 8, agt: 8, september: 9, sep: 9, sept: 9,
  oktober: 10, okt: 10, november: 11, nov: 11, nopember: 11, desember: 12, des: 12
};

function parseIndoDate(str) {
  if (!str) return null;
  const m = String(str).match(/\b(\d{1,2})\s+([A-Za-z]+)\s+(20\d{2})\b/);
  if (!m) return null;
  const d = parseInt(m[1], 10);
  const mon = ID_MONTHS[m[2].toLowerCase()];
  const y = parseInt(m[3], 10);
  if (!mon || d < 1 || d > 31) return null;
  return `${y}-${String(mon).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

function parseWaHeaderDate(str) {
  // Supports [29/11/26, 07.15.00] or 29/11/26 07.15 -
  const m = String(str).match(/^\[?(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);
  if (!m) return null;
  let d = parseInt(m[1], 10);
  let mon = parseInt(m[2], 10);
  let y = parseInt(m[3], 10);
  if (y < 100) y += 2000;
  if (mon > 12 && d <= 12) { const tmp = d; d = mon; mon = tmp; }
  if (mon < 1 || mon > 12 || d < 1 || d > 31) return null;
  return `${y}-${String(mon).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/**
 * Split raw WA export (.txt) or pasted messages into discrete message blocks.
 */
function splitWaMessages(rawText) {
  const clean = String(rawText || "").replace(/\r\n/g, "\n").replace(/\u200e|\u200f|\u2060/g, "");
  const lines = clean.split("\n");
  const msgs = [];
  let cur = null;

  const waLineRe = /^(\[\d{1,2}\/\d{1,2}\/\d{2,4}[,\s]+\d{1,2}[.:]\d{2}(?:[.:]\d{2})?(?:\s*[AP]M)?\]|\d{1,2}\/\d{1,2}\/\d{2,4}[,\s]+\d{1,2}[.:]\d{2}(?:\s*[AP]M)?\s*-\s)/i;

  for (const line of lines) {
    if (waLineRe.test(line)) {
      if (cur) msgs.push(cur);
      const headerDate = parseWaHeaderDate(line);
      // Strip timestamp & sender prefix
      const bodyStart = line.replace(waLineRe, "").replace(/^[^:]{1,60}:\s*/, "");
      cur = { headerDate, text: bodyStart };
    } else if (cur) {
      cur.text += "\n" + line;
    } else {
      cur = { headerDate: null, text: line };
    }
  }
  if (cur) msgs.push(cur);

  // If user pasted multiple messages without WA timestamps, split by known headers
  if (msgs.length === 1 && !msgs[0].headerDate) {
    const chunks = msgs[0].text
      .split(/(?=(?:\*?Jobdesc Griya Sehat\*?|Konfirmasi Pengembalian HP))/i)
      .map(s => s.trim())
      .filter(Boolean);
    if (chunks.length > 1) {
      return chunks.map(text => ({ headerDate: null, text }));
    }
  }

  return msgs;
}

/**
 * Count how many team members filled their Ambil / Kumpul time in
 * "Konfirmasi Pengembalian HP Amal Sholeh".
 */
function parseHpAttendanceBlock(text) {
  const lines = text.split("\n").map(l => l.trim());
  const presentNames = [];
  let curName = null;
  let curFilled = false;

  const commitCur = () => {
    if (curName && curFilled && !presentNames.includes(curName)) {
      presentNames.push(curName);
    }
  };

  for (const line of lines) {
    if (!line) {
      commitCur();
      curName = null;
      curFilled = false;
      continue;
    }
    if (/^(konfirmasi pengembalian|hari\s*:|tanggal\s*:)/i.test(line)) continue;

    const akMatch = line.match(/^(ambil|kumpul)\s*:\s*(.*)$/i);
    if (akMatch) {
      const val = (akMatch[2] || "").replace(/[-–—._\s]/g, "");
      if (val.length >= 2 && /\d/.test(val)) {
        curFilled = true;
      }
      continue;
    }

    // Otherwise treat short alphabetic line (e.g. "Malika", "Sazkia", "Arifah", "Mita", "Adam") as a member name
    const cleanName = line.replace(/[*_•\-✅📌]/g, "").trim();
    if (cleanName.length >= 2 && cleanName.length <= 35 && !/:/.test(cleanName)) {
      commitCur();
      curName = cleanName;
      curFilled = false;
    }
  }
  commitCur();
  return presentNames;
}

/**
 * Parse WA Koordinasi Jobdesc Griya Sehat chat into daily Syam KPI 1.1 entries:
 * - Jobdesc Griya Sehat -> syam-1.1-1 = 1 (Briefing & evaluasi jobdesc) + syam-1.1-2 = 1 (Membina & memotivasi tim)
 * - Konfirmasi Pengembalian HP Amal Sholeh -> syam-1.1-3 = max(count of filled members on that date)
 */
export function parseWaKoordinasiForKpi(rawText, filterMonthId = "") {
  const msgs = splitWaMessages(rawText);
  const byDate = new Map(); // isoDate -> { date, hasJobdesc, jobdescSnippet, hpPresentNames: Set }

  for (const m of msgs) {
    const txt = m.text || "";
    const isJobdesc = /jobdesc\s+griya\s+sehat/i.test(txt);
    const isHpAttend = /konfirmasi\s+pengembalian\s+hp/i.test(txt);
    if (!isJobdesc && !isHpAttend) continue;

    // Prefer explicit date inside message body, fallback to WA message timestamp
    const isoDate = parseIndoDate(txt) || m.headerDate;
    if (!isoDate) continue;
    if (filterMonthId && !isoDate.startsWith(filterMonthId)) continue;

    if (!byDate.has(isoDate)) {
      byDate.set(isoDate, { date: isoDate, hasJobdesc: false, hpPresentNames: new Set() });
    }
    const rec = byDate.get(isoDate);

    if (isJobdesc) {
      rec.hasJobdesc = true;
    }
    if (isHpAttend) {
      const names = parseHpAttendanceBlock(txt);
      names.forEach(n => rec.hpPresentNames.add(n));
    }
  }

  const days = Array.from(byDate.values())
    .sort((a, b) => a.date.localeCompare(b.date))
    .map(r => {
      const hpNames = Array.from(r.hpPresentNames);
      const updates = {};
      if (r.hasJobdesc) {
        updates["syam-1.1-1"] = 1;
        updates["syam-1.1-2"] = 1;
      }
      if (hpNames.length > 0) {
        updates["syam-1.1-3"] = hpNames.length;
      }
      return {
        date: r.date,
        hasJobdesc: r.hasJobdesc,
        hpPresentNames: hpNames,
        hpCount: hpNames.length,
        updates
      };
    });

  return {
    days,
    totalJobdescDays: days.filter(d => d.hasJobdesc).length,
    totalHpAttendanceCount: days.reduce((a, d) => a + d.hpCount, 0)
  };
}
