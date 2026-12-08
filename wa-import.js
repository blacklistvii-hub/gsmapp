// =========================================================================
// GSM Care — Client-Side WhatsApp Export (.txt) & Paste Parser + Cloud Merge
// Supports bracket format [M/D/YY, H:MM:SS AM/PM], dash format DD/MM/YY,
// and direct copy-paste of WhatsApp report messages (without timestamps).
// =========================================================================

const MONTHS_MAP = {
  januari: 1, jan: 1, january: 1,
  februari: 2, feb: 2, pebruari: 2, february: 2,
  maret: 3, mar: 3, march: 3,
  april: 4, apr: 4,
  mei: 5, may: 5,
  juni: 6, jun: 6, june: 6,
  juli: 7, jul: 7, july: 7,
  agustus: 8, agu: 8, agt: 8, aug: 8, august: 8,
  september: 9, sep: 9, sept: 9,
  oktober: 10, okt: 10, oct: 10, october: 10,
  november: 11, nov: 11, nopember: 11, nop: 11,
  desember: 12, des: 12, dec: 12, december: 12
};

const PREFERRED_NAMES = {
  dita: "Kak Dita",
  raudah: "Kak Raudah (Ms. Raudhah)",
  yulia: "Kak Yulia",
  dede: "Kak Dede",
  mita: "Kak Mita",
  elsya: "Elsya",
  luthfia: "Kak Luthfia (Fia)",
  putri_pengurus: "Kak Putri (Gemar)",
  putri_santri: "Putri (Kesantrian)",
  "ayah bg syam": "Ayah Bg Syam",
  ghoni: "Ghoni",
  roya: "Roya",
  khanza: "Khanza",
  "habib fakhrurrazi": "Habib Fakhrurrazi (Habib Aji)",
  "nurul pratiwi": "Ust. Nurul Pratiwi (Kak Uul)",
  "imam komeny": "Imam Komeny (Bg Komeni)",
  zumriyah: "Kak Zum (Zumriyah)",
  avanza: "Avanza (Panja)",
  nurhaliza: "Nurhaliza (Liza)",
  hermayanti: "Hermayanti (Yanti)",
  "al farizi": "Al Farizi",
  "al fatih": "Al Fatih",
  atirah: "Atirah",
  celfia: "Celfia",
  meysa: "Kak Meysa",
  riska: "Kak Riska",
  siska: "Kak Siska",
  raya: "Raya",
  syakinah: "Syakinah",
  syifaullinnas: "Syifaullinnas",
  "ummi waliyyah": "Ummi Waliyyah",
  "oma sukarti": "Oma Sukarti",
  hana: "Hana",
  mika: "Mika",
  cinta: "Cinta",
  resti: "Kak Resti",
  aliska: "Aliska"
};

export function normalizeDivisi(d) {
  if (!d) return "";
  return d
    .replace(/Maryam\s+Collage/gi, "Maryam College")
    .replace(/Maryam\s+kids/gi, "Maryam Kids")
    .replace(/Div\.\s*bma\s+offi?line/gi, "Div. BMA Offline")
    .replace(/Div\s*\.\s*Baby\s+tahfidz/gi, "Div. Baby Tahfidz")
    .replace(/Aulaadul\s+jannah|Auladul\s+Jannah/gi, "Auladul Jannah")
    .replace(/Div\.\s*CS\s+online/gi, "Div. CS Online")
    .replace(/Div\.\s*Literasi\s*\./gi, "Div. Literasi")
    .replace(/\s+/g, " ")
    .trim();
}

function cleanName(rawName) {
  let s = String(rawName || "")
    .replace(/\*/g, "")
    .replace(/^nama\s*[:;.\-]\s*/i, "")
    .replace(/\bkeluhan\s*[:;].*$/i, "")
    .replace(/\bpenanganan\s*[:;].*$/i, "")
    .replace(/\bketerangan\s*[:;].*$/i, "")
    .replace(/📌.*$/u, "")
    .replace(/\(.*?\)/g, "")
    .replace(/\(.*$/g, "")
    .replace(/istirahat di rumah/i, "")
    .replace(/rawat inap.*$/i, "")
    .replace(/rawat jalan.*$/i, "")
    .replace(/di rumah/i, "")
    .replace(/di mihrab/i, "")
    .replace(/\s+/g, " ")
    .trim();
  return s.replace(/^[.\-:)\s]+/, "").replace(/[.\-:\s]+$/, "").trim();
}

export function canonicalKey(name, group = "", divisi = "") {
  const k = String(name || "")
    .toLowerCase()
    .replace(/\bkeluhan\s*[:;].*$/i, "")
    .replace(/\(.*?\)/g, " ")
    .replace(/^(kaka|kak|kk|ka|ustadzah|ustadz|ust\.?|bg|bang|mbak|mba|adek|dek|ade|miss|ms\.?)\s+/g, "")
    .replace(/[^a-z0-9\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();

  if (k === "putri") {
    if (/pengurus/i.test(group) || /gemar/i.test(divisi) || /^kak/i.test(name)) return "putri_pengurus";
    return "putri_santri";
  }

  const aliases = {
    elsya: "elsya", elsa: "elsya", elsha: "elsya",
    raudah: "raudah", raudhah: "raudah", raudhoh: "raudah", "ms raudhah": "raudah", "ms raudah": "raudah",
    salsabila: "salsabila", salsa: "salsabila",
    lathifah: "lathifah", latifah: "lathifah",
    alfath: "alfath", "al fath": "alfath", alfat: "alfath",
    "al fatih": "al fatih", alfatih: "al fatih",
    "al farizi": "al farizi", alfarizi: "al farizi",
    "ayah bg syam": "ayah bg syam", "ayah bang syam": "ayah bg syam", "ayah syam": "ayah bg syam",
    husein: "husein", husain: "husein", husen: "husein",
    laila: "laila", layla: "laila",
    rasyid: "rasyid", rasid: "rasyid",
    celfia: "celfia", selfia: "celfia", celfi: "celfia", celvia: "celfia",
    harif: "harif", arif: "harif",
    muza: "muza", muzza: "muza",
    nazma: "nazma", najma: "nazma",
    arifah: "arifah", arifa: "arifah",
    hasanah: "hasanah", hasana: "hasanah",
    dita: "dita", "dita rawat jalan": "dita",
    ghoni: "ghoni", ghoniy: "ghoni",
    roya: "roya", royya: "roya",
    khanza: "khanza", khansa: "khanza",
    fia: "luthfia", luthfia: "luthfia",
    "habib aji": "habib fakhrurrazi", "habib fakhrurrazi": "habib fakhrurrazi", "habib fahrurrazi": "habib fakhrurrazi", "habib razi": "habib fakhrurrazi",
    "nurul pratiwi": "nurul pratiwi", uul: "nurul pratiwi", ul: "nurul pratiwi",
    komeni: "imam komeny", komeny: "imam komeny", "imam komeny": "imam komeny", "imam komeni": "imam komeny",
    zum: "zumriyah", zumriyah: "zumriyah",
    avanza: "avanza", panja: "avanza",
    nurhaliza: "nurhaliza", liza: "nurhaliza",
    hermayanti: "hermayanti", yanti: "hermayanti",
    atira: "atirah", atirah: "atirah",
    meysa: "meysa", "kaka meysa": "meysa",
    risca: "riska", riska: "riska",
    sisca: "siska", siska: "siska",
    raya: "raya", rayya: "raya",
    syakina: "syakinah", syakinah: "syakinah",
    syifaulinnas: "syifaullinnas", syifaullinnas: "syifaullinnas",
    "umi waliyyah": "ummi waliyyah", "ummi waliyyah": "ummi waliyyah", "umi waliyya": "ummi waliyyah", "ummi waliyya": "ummi waliyyah",
    oma: "oma sukarti", "oma sukarti": "oma sukarti",
    hana: "hana", hanna: "hana", "hana khumairoh": "hana",
    mika: "mika", mikha: "mika",
    cinta: "cinta", "cinta p2": "cinta",
    resti: "resti", aliska: "aliska"
  };
  return aliases[k] || k;
}

function nicePetugasName(sender) {
  const s = String(sender || "").replace(/^\s*~\s*/, "").trim();
  const map = {
    "CS Griya Sehat Maryam": "CS GSM",
    "Master Topung Mita": "Kak Mita",
    "Istri Sholehah": "Kak Mita",
    "+62 898-4751-488": "Tim GSM (488)",
    "ADMIN MIHROB MARYAM": "Admin Mihrob",
    "Master Syam Ajmal": "Admin GSM (Syam)",
    Anda: "Admin GSM (Syam)",
    Sazkia: "Sazkia"
  };
  if (/justmalika/i.test(s)) return "Malika";
  return map[s] || s || "Tim GSM";
}

function parseVitals(suhuStr, tensiStr, asamUratStr) {
  let suhu = null;
  if (suhuStr) {
    const m = suhuStr.match(/(\d{2})[.,](\d)/);
    if (m) suhu = parseFloat(`${m[1]}.${m[2]}`);
    else {
      const m2 = suhuStr.match(/\b(3[4-9]|4[0-2])\b/);
      if (m2) suhu = parseFloat(m2[1]);
    }
  }
  let sistolik = null, diastolik = null, nadi = null;
  if (tensiStr) {
    const tm = tensiStr.match(/(\d{2,3})\s*\/\s*(\d{2,3})/);
    if (tm) {
      sistolik = parseInt(tm[1], 10);
      diastolik = parseInt(tm[2], 10);
    }
    const nm = tensiStr.match(/\(\s*(\d{2,3})\s*\)/) || tensiStr.match(/nadi\s*[:=]?\s*(\d{2,3})/i);
    if (nm) nadi = parseInt(nm[1], 10);
  }
  let asamUrat = null;
  if (asamUratStr) {
    const am = asamUratStr.match(/(\d{1,2})[.,](\d)/);
    if (am) asamUrat = parseFloat(`${am[1]}.${am[2]}`);
  }
  const clampNum = (v, min, max) => (v != null && typeof v === "number" && v >= min && v <= max ? v : null);
  const clampInt = (v, min, max) => (v != null && Number.isInteger(v) && v >= min && v <= max ? v : null);
  return {
    suhu: clampNum(suhu, 30, 45),
    sistolik: clampInt(sistolik, 40, 300),
    diastolik: clampInt(diastolik, 20, 200),
    nadi: clampInt(nadi, 20, 250),
    asamUrat: clampNum(asamUrat, 0, 30)
  };
}

function extractHeaderDateShift(body, fallbackDateIso, fallbackHour24, fallbackTime24) {
  const headLines = body.split(/\r?\n/).slice(0, 8).join(" ").replace(/[_*]/g, " ");
  let isoDate = fallbackDateIso || null;

  const dm = headLines.match(/(\d{1,2})\s+([a-zA-Z]+)\s+(20\d{2})/);
  if (dm) {
    const dNum = parseInt(dm[1], 10);
    const mNum = MONTHS_MAP[dm[2].toLowerCase()];
    const yNum = parseInt(dm[3], 10);
    if (mNum && dNum >= 1 && dNum <= 31) {
      isoDate = `${yNum}-${String(mNum).padStart(2, "0")}-${String(dNum).padStart(2, "0")}`;
    }
  }

  let shift = "Pagi";
  if (/malam/i.test(headLines)) shift = "Malam";
  else if (/siang/i.test(headLines)) shift = (fallbackHour24 != null && fallbackHour24 >= 18) ? "Malam" : "Pagi";
  else if (fallbackHour24 != null && (fallbackHour24 >= 18 || fallbackHour24 <= 4)) shift = "Malam";

  if (fallbackHour24 != null && fallbackHour24 >= 19 && shift === "Pagi") shift = "Malam";

  const time24 = fallbackTime24 || (shift === "Malam" ? "21:00" : "09:00");
  return { isoDate, shift, time24 };
}

function parseReportBody(body) {
  const lines = body.split(/\r?\n/);
  const entries = [];
  let currentGroup = "Umum";
  let currentDivisi = "";
  let current = null;

  const groupPatterns = [
    { re: /^WAKIL\s+WAKIL\s+PENGASUH/i, val: "Wakil Wakil Pengasuh" },
    { re: /^WAKIL\s+PENGASUH/i, val: "Wakil Pengasuh" },
    { re: /^KETUA\s+DIVISI/i, val: "Ketua Divisi" },
    { re: /^PENGURUS/i, val: "Pengurus" },
    { re: /^SANTRI\s*\/?\s*SANTRIWATI/i, val: "Santri/Santriwati" },
    { re: /^SANTRIWATI\b/i, val: "Santri/Santriwati" },
    { re: /^SANTRI\b/i, val: "Santri/Santriwati" },
    { re: /^BABY\s+TAHFIDZ/i, val: "Baby Tahfidz" },
    { re: /^(?:HUSNUL|KHUSNUL)\s+KH[AO]TIMAH/i, val: "Khusnul Khotimah" },
    { re: /^DEWAN\s+GURU/i, val: "Dewan Guru" }
  ];

  const fieldRe = /^[-•–*]?\s*\*?\s*(keluhan(?:\s+awal|\s+hari\s+ini)?|penanganan(?:\s+yg\s+telah\s+diberikan)?|keterangan|keterancgan|suhu|tensi|perkembangan|perkembangn|catatan|note|hasil berobat|hasil lab|asam urat|nadi|tindakan|obat|diagnosa|diagnosis|status)\s*\*?\s*[:;]\s*\*?\s*(.*)$/i;

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i].trim();
    if (!rawLine) continue;
    if (/CATATAN PENTING DARI TIM GSM|Nama tersebut diharapkan|diharapkan untuk melakukan istirahat/i.test(rawLine)) break;

    const cleanLine = rawLine.replace(/\*/g, "").trim();
    let matchedGroup = false;
    for (const gp of groupPatterns) {
      if (gp.re.test(cleanLine) && cleanLine.length < 40) {
        currentGroup = gp.val;
        matchedGroup = true;
        break;
      }
    }
    if (matchedGroup) continue;

    if (/^[▶▶️]/.test(rawLine)) {
      const divTxt = normalizeDivisi(rawLine.replace(/[▶▶️*]/g, "").replace(/^divisi\s*:\s*/i, "Div. ").trim());
      if (/^wakil\s+wakil\s+pengasuh/i.test(divTxt)) { currentGroup = "Wakil Wakil Pengasuh"; currentDivisi = divTxt; }
      else if (/^wakil\s+pengasuh/i.test(divTxt)) { currentGroup = "Wakil Pengasuh"; currentDivisi = divTxt; }
      else if (/^ketua\s+divisi/i.test(divTxt)) { currentGroup = "Ketua Divisi"; currentDivisi = divTxt; }
      else if (/^pengurus$/i.test(divTxt)) { currentGroup = "Pengurus"; currentDivisi = "Pengurus"; }
      else if (/^(?:sd|baby|bbt|auladul)/i.test(divTxt)) { currentGroup = "Baby Tahfidz"; currentDivisi = divTxt; }
      else if (/^(?:husnul|khusnul)\s+kh/i.test(divTxt)) { currentGroup = "Khusnul Khotimah"; currentDivisi = "Husnul Khatimah"; }
      else currentDivisi = divTxt;
      continue;
    }

    const pm = cleanLine.match(/^(\d{1,2})\.\s+(.+)$/);
    if (pm && !fieldRe.test(rawLine)) {
      const candidate = pm[2].trim();
      if (
        candidate.length <= 65 &&
        !/^(nama tertera|boleh beraktivitas|pendataan|masuk mihrab|tgl\.?\s*\d|tanggal\s*\d|hari\s+(?:senin|selasa|rabu|kamis|jum|sabtu|ahad|minggu))/i.test(candidate)
      ) {
        if (current) entries.push(current);
        // Capture inline Keluhan if written on the same line as Name (e.g. "Aliska Keluhan: demam")
        const inlineKeluhanMatch = candidate.match(/\bkeluhan\s*[:;]\s*(.+)$/i);
        const inlineKeluhan = inlineKeluhanMatch ? inlineKeluhanMatch[1].trim() : "";
        const locationNote = /istirahat di rumah/i.test(candidate) ? "Istirahat di rumah"
          : /rawat inap/i.test(candidate) ? "Rawat Inap RS"
          : /observasi/i.test(candidate) ? "Observasi" : "";
        const nameClean = cleanName(candidate);
        const key = canonicalKey(nameClean, currentGroup, currentDivisi);
        let grp = currentGroup;
        let div = currentDivisi;
        if (key === "ayah bg syam") {
          grp = "Keluarga / Umum";
          div = "Keluarga Pengurus";
        }
        current = {
          name: PREFERRED_NAMES[key] || (nameClean.charAt(0).toUpperCase() + nameClean.slice(1)),
          key,
          group: grp,
          divisi: div || "Umum",
          locationNote,
          keluhan: inlineKeluhan,
          penanganan: "",
          keterangan: "",
          suhuRaw: "",
          tensiRaw: "",
          asamUratRaw: "",
          hasilBerobat: "",
          perkembangan: "",
          catatan: "",
          lastField: null
        };
        continue;
      }
    }

    if (!current) continue;

    const fm = rawLine.match(fieldRe);
    if (fm) {
      let fk = fm[1].toLowerCase().trim();
      const fv = fm[2].replace(/^\*+|\*+$/g, "").trim();
      if (fk.startsWith("keluhan")) fk = "keluhan";
      if (fk.startsWith("penanganan")) fk = "penanganan";
      if (fk === "keterancgan") fk = "keterangan";
      if (fk === "perkembangn") fk = "perkembangan";
      if (fk === "note") fk = "catatan";
      if (fk === "obat" || fk === "tindakan") fk = "penanganan";
      if (fk === "hasil lab" || fk === "diagnosa" || fk === "diagnosis") fk = "hasil berobat";
      const mapField = {
        keluhan: "keluhan", penanganan: "penanganan", keterangan: "keterangan",
        suhu: "suhuRaw", tensi: "tensiRaw", "asam urat": "asamUratRaw",
        "hasil berobat": "hasilBerobat", perkembangan: "perkembangan", catatan: "catatan"
      };
      const target = mapField[fk];
      if (target) {
        current[target] = current[target] ? `${current[target]}; ${fv}` : fv;
        current.lastField = target;
      }
    } else if (current.lastField && rawLine.length < 180) {
      const cont = rawLine.replace(/^[-•–]\s*/, "").replace(/\*/g, "").trim();
      if (cont) current[current.lastField] = `${current[current.lastField]} ${cont}`.trim();
    }
  }
  if (current) entries.push(current);
  return entries.filter(e => e.key && e.key.length >= 2);
}

/**
 * Parse raw WhatsApp export (.txt) OR directly pasted report messages
 * and filter by optional ISO date range [fromDate, toDate].
 */
export function parseWhatsAppText(rawText, fromDate = "", toDate = "", defaultSender = "Tim GSM") {
  const cleaned = String(rawText || "").replace(/\u2060|\u200b|\u200e|\u200f|\ufeff/g, "");
  const reportMap = new Map();

  // Detect format 1A: iOS Indonesian bracket export [DD/MM/YY HH.MM.SS] Sender: body (no comma, dot time)
  const hasIosIdBracket = /^\[\d{1,2}\/\d{1,2}\/\d{2,4}\s+\d{1,2}\.\d{2}(?:\.\d{2})?\]\s+[^:]+:/m.test(cleaned);
  // Detect format 1B: iOS/Desktop bracket export [M/D/YY, H:MM:SS AM/PM] Sender: body
  const hasBracketExport = /\[\d{1,2}\/\d{1,2}\/\d{2,4},\s+\d{1,2}:\d{2}(?::\d{2})?\s*[AP]?M?\]/i.test(cleaned);
  // Detect format 2: Android dash export DD/MM/YY, HH.MM - Sender: body
  const hasDashExport = /^\d{1,2}\/\d{1,2}\/\d{2,4}[,\s]+\d{1,2}[:.]\d{2}\s*-\s*[^:]+:/m.test(cleaned);

  const reportHeaderRe = /UPDATE\s+DATA\s+SAKIT|DATA\s+SAKIT\s+(?:SANTRI|MARYAM|ASHQAF)|REKAPAN\s+DATA\s+SAKIT/i;

  if (hasIosIdBracket) {
    const chunks = cleaned.split(/(?=^\[\d{1,2}\/\d{1,2}\/\d{2,4}\s+\d{1,2}\.\d{2})/m);
    for (const c of chunks) {
      const mm = c.match(/^\[(\d{1,2})\/(\d{1,2})\/(\d{2,4})\s+(\d{1,2})\.(\d{2})(?:\.\d{2})?\]\s+([^:]+):\s*([\s\S]*)/);
      if (!mm) continue;
      const [, p1, p2, yr, hr, min, sender, body] = mm;
      if (!reportHeaderRe.test(body) || body.length < 150) continue;
      const yearFull = yr.length === 2 ? `20${yr}` : yr;
      const dNum = parseInt(p2, 10) <= 12 ? parseInt(p1, 10) : parseInt(p2, 10);
      const mNum = parseInt(p2, 10) <= 12 ? parseInt(p2, 10) : parseInt(p1, 10);
      const fallbackIso = `${yearFull}-${String(mNum).padStart(2, "0")}-${String(dNum).padStart(2, "0")}`;
      const h24 = parseInt(hr, 10);
      const time24 = `${String(h24).padStart(2, "0")}:${min}`;

      const meta = extractHeaderDateShift(body, fallbackIso, h24, time24);
      if (!meta.isoDate) continue;
      const entries = parseReportBody(body);
      if (!entries.length) continue;
      reportMap.set(`${meta.isoDate}_${meta.shift}`, {
        ...meta,
        sender: nicePetugasName(sender),
        entries
      });
    }
  } else if (hasBracketExport) {
    const chunks = cleaned.split(/(?=\[\d{1,2}\/\d{1,2}\/\d{2,4},\s+\d{1,2}:\d{2})/);
    for (const c of chunks) {
      const mm = c.match(/^\[(\d{1,2})\/(\d{1,2})\/(\d{2,4}),\s+(\d{1,2}):(\d{2})(?::\d{2})?\s*([AP]M)?\]\s+([^:]+):\s*([\s\S]*)/i);
      if (!mm) continue;
      const [, p1, p2, yr, hr, min, ampm, sender, body] = mm;
      if (!reportHeaderRe.test(body) || body.length < 150) continue;
      const yearFull = yr.length === 2 ? `20${yr}` : yr;
      const mNum = parseInt(p1, 10) <= 12 ? parseInt(p1, 10) : parseInt(p2, 10);
      const dNum = parseInt(p1, 10) <= 12 ? parseInt(p2, 10) : parseInt(p1, 10);
      const fallbackIso = `${yearFull}-${String(mNum).padStart(2, "0")}-${String(dNum).padStart(2, "0")}`;
      let h24 = parseInt(hr, 10);
      if (ampm) h24 = (h24 % 12) + (ampm.toUpperCase() === "PM" ? 12 : 0);
      const time24 = `${String(h24).padStart(2, "0")}:${min}`;

      const meta = extractHeaderDateShift(body, fallbackIso, h24, time24);
      if (!meta.isoDate) continue;
      const entries = parseReportBody(body);
      if (!entries.length) continue;
      reportMap.set(`${meta.isoDate}_${meta.shift}`, {
        ...meta,
        sender: nicePetugasName(sender),
        entries
      });
    }
  } else if (hasDashExport) {
    const chunks = cleaned.split(/(?=^\d{1,2}\/\d{1,2}\/\d{2,4}[,\s]+\d{1,2}[:.]\d{2}\s*-\s*)/m);
    for (const c of chunks) {
      const mm = c.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})[,\s]+(\d{1,2})[:.](\d{2})\s*-\s*([^:]+):\s*([\s\S]*)/);
      if (!mm) continue;
      const [, p1, p2, yr, hr, min, sender, body] = mm;
      if (!(/UPDATE DATA SAKIT|DATA SAKIT SANTRI/i.test(body)) || body.length < 200) continue;
      const yearFull = yr.length === 2 ? `20${yr}` : yr;
      // Android Indonesian exports are typically DD/MM/YY
      const dNum = parseInt(p2, 10) <= 12 ? parseInt(p1, 10) : parseInt(p2, 10);
      const mNum = parseInt(p2, 10) <= 12 ? parseInt(p2, 10) : parseInt(p1, 10);
      const fallbackIso = `${yearFull}-${String(mNum).padStart(2, "0")}-${String(dNum).padStart(2, "0")}`;
      const h24 = parseInt(hr, 10);
      const time24 = `${String(h24).padStart(2, "0")}:${min}`;

      const meta = extractHeaderDateShift(body, fallbackIso, h24, time24);
      if (!meta.isoDate) continue;
      const entries = parseReportBody(body);
      if (!entries.length) continue;
      reportMap.set(`${meta.isoDate}_${meta.shift}`, {
        ...meta,
        sender: nicePetugasName(sender),
        entries
      });
    }
  } else {
    // Direct copy-paste of 1 or more report bubbles without WA export timestamps
    const blocks = cleaned.split(/(?=\*?UPDATE DATA SAKIT|\*?DATA SAKIT SANTRI)/i).filter(b => b.trim().length > 150);
    for (const block of blocks) {
      const meta = extractHeaderDateShift(block, toDate || fromDate || null, null, null);
      if (!meta.isoDate) continue;
      const entries = parseReportBody(block);
      if (!entries.length) continue;
      reportMap.set(`${meta.isoDate}_${meta.shift}`, {
        ...meta,
        sender: defaultSender,
        entries
      });
    }
  }

  let reports = Array.from(reportMap.values()).sort((a, b) =>
    a.isoDate !== b.isoDate ? a.isoDate.localeCompare(b.isoDate) : (a.shift === "Pagi" ? -1 : 1)
  );

  if (fromDate) reports = reports.filter(r => r.isoDate >= fromDate);
  if (toDate) reports = reports.filter(r => r.isoDate <= toDate);

  return reports;
}

/**
 * Build a complete merge plan against existing Cloud Firestore patients & dailyReports
 * without mutating anything yet (so Admin can preview before saving to Cloud).
 */
function daysBetweenIso(isoA, isoB) {
  if (!isoA || !isoB) return 0;
  const [ya, ma, da] = isoA.split("-").map(Number);
  const [yb, mb, db] = isoB.split("-").map(Number);
  return Math.round((Date.UTC(yb, mb - 1, db) - Date.UTC(ya, ma - 1, da)) / 86400000);
}

function addDaysIso(iso, deltaDays) {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}

export function buildMergePlan(reports, existingPatients, existingDailyReports, options = {}) {
  const { adminEmail = "blacklistvii@gmail.com", autoDischargeMissing = false } = options;
  if (!reports.length) {
    return { reports: [], matchedPatients: 0, newPatients: 0, totalCheckins: 0, autoDischargedNames: [], patientWrites: [], checkinWrites: [], dailyWrites: [] };
  }

  // Index existing cloud patients by canonicalKey (ignore legacy non-GSM-Care docs missing firstSeen/name)
  const existingByKey = new Map();
  const usedIds = new Set();
  for (const p of existingPatients) {
    usedIds.add(p.id);
    if (!p.firstSeen || !p.name) continue;
    const k1 = p.key || canonicalKey(p.name, p.group, p.divisi);
    const k2 = canonicalKey(p.name, p.group, p.divisi);
    if (k1) existingByKey.set(k1, p);
    if (k2) existingByKey.set(k2, p);
  }

  // Track next sequential patient ID
  let maxSeq = existingPatients.length;
  existingPatients.forEach(p => {
    const m = (p.id || "").match(/GSM-\d{4}-(\d+)/);
    if (m) maxSeq = Math.max(maxSeq, parseInt(m[1], 10));
  });

  // Collect checkins per canonicalKey across imported reports
  const importedByKey = new Map(); // key -> { existing, isNew, id, name, group, divisi, checkins: [] }
  const dailyMap = new Map(); // isoDate -> { date, day, shifts: Set, entries: {} }

  // Seed dailyMap with existing dailyReports for dates we will touch so we merge safely
  const existingDailyByDate = new Map(existingDailyReports.map(d => [d.date, d]));

  for (const rep of reports) {
    if (!dailyMap.has(rep.isoDate)) {
      const prevDay = existingDailyByDate.get(rep.isoDate);
      dailyMap.set(rep.isoDate, {
        date: rep.isoDate,
        day: parseInt(rep.isoDate.slice(8, 10), 10),
        shifts: new Set(prevDay?.shifts || []),
        entries: { ...(prevDay?.entries || {}) }
      });
    }
    const dayBucket = dailyMap.get(rep.isoDate);
    dayBucket.shifts.add(rep.shift);

    const seenInRep = new Set();
    for (const e of rep.entries) {
      if (seenInRep.has(e.key)) continue;
      seenInRep.add(e.key);

      if (!importedByKey.has(e.key)) {
        const existing = existingByKey.get(e.key) || null;
        let id = existing ? existing.id : null;
        if (!id) {
          const ym = rep.isoDate.slice(2, 4) + rep.isoDate.slice(5, 7);
          do {
            maxSeq += 1;
            id = `GSM-${ym}-${String(maxSeq).padStart(2, "0")}`;
          } while (usedIds.has(id));
          usedIds.add(id);
        }
        importedByKey.set(e.key, {
          existing,
          isNew: !existing,
          id,
          key: e.key,
          name: existing ? existing.name : e.name,
          group: existing ? existing.group : e.group,
          divisi: e.divisi && e.divisi !== "Umum" ? e.divisi : (existing?.divisi || "Umum"),
          checkins: []
        });
      }

      const rec = importedByKey.get(e.key);
      if (e.divisi && e.divisi !== "Umum" && e.key !== "ayah bg syam") rec.divisi = e.divisi;
      if (e.group && e.group !== "Umum" && e.key !== "ayah bg syam") rec.group = e.group;

      const vitals = parseVitals(e.suhuRaw, e.tensiRaw, e.asamUratRaw);
      const hariMatch = (e.keterangan || "").match(/(\d+)\s*hari/i);
      let hariKe = hariMatch ? parseInt(hariMatch[1], 10) : null;
      if (hariKe === null && /pagi ini|shubuh ini|subuh ini|malam ini|tadi malam|siang ini|sore ini|baru/i.test(e.keterangan || "")) {
        hariKe = 1;
      }
      if (hariKe !== null && (hariKe < 1 || hariKe > 3650)) hariKe = null;

      const cid = `${rep.isoDate}_${rep.shift}`;
      const ttvVerified = Boolean(vitals.suhu != null || vitals.sistolik != null || vitals.nadi != null);
      const checkinDoc = {
        id: cid,
        date: rep.isoDate,
        shift: rep.shift,
        time: (rep.time24 || "09:00").slice(0, 20),
        petugas: (rep.sender || "Tim GSM").slice(0, 100),
        hariKe,
        keluhan: (e.keluhan || "-").slice(0, 500),
        penanganan: (e.penanganan || "-").slice(0, 500),
        keterangan: (e.keterangan || "").slice(0, 300),
        hasilBerobat: (e.hasilBerobat || "").slice(0, 500),
        perkembangan: (e.perkembangan || "").slice(0, 500),
        catatan: (e.catatan || "").slice(0, 500),
        locationNote: (e.locationNote || "").slice(0, 120),
        suhu: vitals.suhu,
        sistolik: vitals.sistolik,
        diastolik: vitals.diastolik,
        nadi: vitals.nadi,
        rr: null,
        spo2: null,
        asamUrat: vitals.asamUrat,
        ttvVerified,
        createdBy: adminEmail,
        updatedAt: new Date().toISOString()
      };
      rec.checkins.push(checkinDoc);

      // Merge into dailyReports map
      const prevEntry = dayBucket.entries[rec.id];
      const entryShifts = prevEntry ? Array.from(new Set([...(prevEntry.shifts || []), rep.shift])) : [rep.shift];
      dayBucket.entries[rec.id] = {
        patientId: rec.id,
        name: rec.name,
        divisi: rec.divisi || "Umum",
        keluhan: checkinDoc.keluhan.slice(0, 140),
        penanganan: checkinDoc.penanganan.slice(0, 140),
        hariKe: checkinDoc.hariKe || prevEntry?.hariKe || null,
        suhu: checkinDoc.suhu ?? prevEntry?.suhu ?? null,
        shifts: entryShifts
      };
    }
  }

  // Evaluate flags & triage for each updated/new patient
  const latestReport = reports[reports.length - 1];
  const latestRepKeys = new Set(latestReport.entries.map(e => e.key));

  function evalFlagsAndTriage(c, hariKe, isExplicitSembuh) {
    const flags = [];
    const txt = `${c.keluhan} ${c.perkembangan} ${c.catatan} ${c.hasilBerobat}`.toLowerCase();
    if (c.nadi && c.nadi >= 110) flags.push(`Takikardia (Nadi ${c.nadi}x/mnt)`);
    if ((c.sistolik && c.sistolik < 95) || (c.diastolik && c.diastolik < 50)) flags.push(`Hipotensi (TD ${c.sistolik}/${c.diastolik})`);
    if (c.suhu && c.suhu >= 38.5) flags.push(`Demam Tinggi (${c.suhu}°C)`);
    if (/mimisan/i.test(c.keluhan)) flags.push("Riwayat Mimisan (Waspada DBD)");
    if (/nafas\s+(terasa\s+)?berat|sesak/i.test(c.keluhan) && !/berkurang signifikan/i.test(c.catatan)) flags.push("Keluhan Napas Berat (Wajib Cek RR/SpO2)");
    if (/sakit kuning/i.test(c.keluhan) && (hariKe || 0) >= 30) flags.push(`Sakit Kuning Kronis (${hariKe} hari)`);
    if (/menggigil/i.test(c.keluhan) && /nyeri pinggang/i.test(c.keluhan) && (hariKe || 0) >= 7) flags.push(`Demam + Nyeri Pinggang ${hariKe} Hari`);
    if (/chikungunya/i.test(txt)) flags.push(/positif\s+chikungunya/i.test(txt) ? "Klaster: Positif Chikungunya" : "Klaster: Suspek Chikungunya");

    let triage = "kuning";
    if (isExplicitSembuh) triage = "sembuh";
    else if (flags.some(f => /Takikardia|Hipotensi|Demam Tinggi|Mimisan|Napas Berat|Kronis|Nyeri Pinggang/i.test(f))) triage = "merah";
    else if (/rawat jalan|hampir kering|sudah terasa nyaman|tidak berdarah|operasi cabut gigi|tgl 7\s+tindakan/i.test(txt) && !/demam|muntah|pusing|chikungunya/i.test(c.keluhan)) triage = "hijau";

    let trend = "stabil";
    if (/membaik|alhamdulil+ah|kering|kempes|nyaman|turun|berkurang|tidak demam|tidak mimisan|nda muntah|mendingan|normal/i.test(`${c.perkembangan} ${c.catatan}`)) trend = "membaik";
    if (triage === "merah" && !/alhamdulil+ah/i.test(c.perkembangan)) trend = "waspada";

    return { flags: flags.slice(0, 20), triage, trend, status: isExplicitSembuh ? "sembuh" : "aktif" };
  }

  const patientWrites = [];
  const checkinWrites = [];
  let matchedPatients = 0;
  let newPatients = 0;

  for (const rec of importedByKey.values()) {
    if (rec.isNew) newPatients += 1;
    else matchedPatients += 1;

    // Sort checkins chronologically and calculate SYSTEM-CONTROLLED calendar Hari ke-X
    // (immune to manual day-count typos in WhatsApp reports!)
    rec.checkins.sort((a, b) => a.date !== b.date ? a.date.localeCompare(b.date) : (a.shift === "Pagi" ? -1 : 1));
    const ex = rec.existing;

    // Determine exact episode anchor date:
    // - If existing ACTIVE patient in Cloud: anchor = ex.lastSeen - (ex.currentHariKe - 1) days
    //   UNLESS there is a >= 3-day gap (new episode!)
    // - If existing SEMBUH patient returning with a new illness: new episode starting at rec.checkins[0].date (Hari ke-1)
    // - If brand-new patient: use initial WA hariKe ONLY for the very first anchor (in case already sick N days), else Hari ke-1
    let episodeStartIso = null;
    let prevDate = ex && ex.status === "aktif" ? ex.lastSeen : null;
    if (ex && ex.status === "aktif" && ex.lastSeen && ex.currentHariKe >= 1) {
      episodeStartIso = addDaysIso(ex.lastSeen, -(ex.currentHariKe - 1));
    }

    rec.checkins.forEach((c, idx) => {
      const gap = prevDate ? daysBetweenIso(prevDate, c.date) : 999;
      if (!episodeStartIso || gap >= 3) {
        // Start of a new episode!
        const initOffset = (!ex && idx === 0 && c.hariKe && c.hariKe > 1 && c.hariKe <= 3650) ? (c.hariKe - 1) : 0;
        episodeStartIso = addDaysIso(c.date, -initOffset);
      }
      const autoHari = Math.max(1, Math.min(3650, daysBetweenIso(episodeStartIso, c.date) + 1));
      c.hariKe = autoHari;
      c.keterangan = `${autoHari} hari`;
      prevDate = c.date;
      checkinWrites.push({ patientId: rec.id, checkinId: c.id, data: c });
    });

    const lastImp = rec.checkins[rec.checkins.length - 1];
    // Only overwrite patient's top-level latest state if this imported report is >= existing lastSeen (or new patient)
    const shouldUpdateTop = !ex || lastImp.date >= (ex.lastSeen || "");
    const firstSeen = (ex && typeof ex.firstSeen === "string" && ex.firstSeen.length === 10)
      ? ex.firstSeen
      : rec.checkins[0].date; // preserve immutable firstSeen & guarantee never undefined!
    const isExplicitSembuh = /alhamdulillah\s+sudah\s+sembuh|sudah\s+sembuh/i.test(lastImp.perkembangan || "") ||
      (autoDischargeMissing && !latestRepKeys.has(rec.key));

    const effHari = lastImp.hariKe || 1;
    const ev = evalFlagsAndTriage(lastImp, effHari, isExplicitSembuh);

    // Estimate updated checkinCount conservatively
    const addedUniqueDates = rec.checkins.filter(c => !ex || c.date > (ex.lastSeen || "") || (c.date === ex.lastSeen && c.shift !== ex.lastShiftChecked?.shift)).length;
    const newCount = (ex?.checkinCount || 0) + addedUniqueDates;

    const patientDoc = shouldUpdateTop
      ? {
          id: rec.id,
          key: rec.key.slice(0, 100),
          name: rec.name.slice(0, 100),
          group: (ex?.pondokRole || rec.group || "Umum").slice(0, 60),
          divisi: (rec.divisi || "Umum").slice(0, 80),
          ...(ex?.gender ? { gender: ex.gender } : {}),
          ...(ex?.roleType ? { roleType: ex.roleType } : {}),
          ...(ex?.pondokRole ? { pondokRole: ex.pondokRole } : {}),
          firstSeen,
          lastSeen: lastImp.date,
          triage: ev.triage,
          status: ev.status,
          trend: ev.trend,
          flags: ev.flags,
          currentHariKe: Math.max(1, Math.min(3650, effHari)),
          dischargedDate: ev.status === "sembuh" ? lastImp.date : null,
          isCluster: ev.flags.some(f => /Klaster|Mimisan/i.test(f)),
          checkinCount: Math.max(rec.checkins.length, newCount),
          latestCheckin: lastImp,
          lastShiftChecked: {
            date: lastImp.date,
            shift: lastImp.shift,
            time: lastImp.time,
            petugas: lastImp.petugas,
            ttvVerified: Boolean(lastImp.ttvVerified)
          },
          updatedAt: new Date().toISOString(),
          updatedBy: adminEmail
        }
      : {
          ...ex,
          id: rec.id,
          firstSeen,
          checkinCount: Math.max(ex.checkinCount || 0, newCount),
          updatedAt: new Date().toISOString(),
          updatedBy: adminEmail
        };

    patientWrites.push({ patientId: rec.id, data: patientDoc, isNew: rec.isNew, name: rec.name });
  }

  // Optional auto-discharge for existing active GSM Care patients that disappeared by the latest imported report
  const autoDischargedNames = [];
  if (autoDischargeMissing) {
    for (const p of existingPatients) {
      // Skip inactive or legacy docs from old apps that lack valid GSM Care schema fields
      if (p.status !== "aktif" || !p.firstSeen || typeof p.firstSeen !== "string" || p.firstSeen.length !== 10 || !p.name) continue;
      const pk = p.key || canonicalKey(p.name, p.group, p.divisi);
      if (latestRepKeys.has(pk)) continue;
      if ((p.lastSeen || "") >= latestReport.isoDate) continue;
      // Not already written above as sembuh
      if (patientWrites.some(w => w.patientId === p.id)) {
        const w = patientWrites.find(x => x.patientId === p.id);
        if (w.data.status === "sembuh") autoDischargedNames.push(p.name);
        continue;
      }
      autoDischargedNames.push(p.name);
      patientWrites.push({
        patientId: p.id,
        isNew: false,
        name: p.name,
        data: {
          id: p.id,
          key: (p.key || pk || "").slice(0, 100),
          name: p.name.slice(0, 100),
          group: (p.group || "Umum").slice(0, 60),
          divisi: (p.divisi || "Umum").slice(0, 80),
          firstSeen: p.firstSeen,
          lastSeen: latestReport.isoDate,
          triage: "sembuh",
          status: "sembuh",
          trend: "membaik",
          flags: [],
          currentHariKe: Math.max(1, Math.min(3650, Math.round(p.currentHariKe || 1))),
          dischargedDate: latestReport.isoDate,
          isCluster: false,
          checkinCount: Math.max(0, Math.round(p.checkinCount || 1)),
          latestCheckin: p.latestCheckin || null,
          lastShiftChecked: p.lastShiftChecked || null,
          updatedAt: new Date().toISOString(),
          updatedBy: adminEmail
        }
      });
    }
  }

  const dailyWrites = Array.from(dailyMap.values()).map(d => ({
    isoDate: d.date,
    data: {
      date: d.date,
      day: d.day,
      totalSakit: Object.keys(d.entries).length,
      shifts: Array.from(d.shifts).filter(s => s === "Pagi" || s === "Malam").slice(0, 2),
      entries: d.entries,
      updatedAt: new Date().toISOString()
    }
  }));

  return {
    reports,
    matchedPatients,
    newPatients,
    totalCheckins: checkinWrites.length,
    autoDischargedNames,
    patientWrites,
    checkinWrites,
    dailyWrites
  };
}
