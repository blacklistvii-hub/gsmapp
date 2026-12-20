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
  celfia: "Celvia",
  salsabila: "Salsabila",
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
  aliska: "Aliska",
  aliyya: "Aliyya"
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
    .replace(/\([^)]*(?:\([^)]*\)[^)]*)*\)/g, "")
    .replace(/\(.*$/g, "")
    .replace(/\s*[•·]\s*(?:hr-\d+|hari\s+ke-\d+)\)?/gi, "")
    .replace(/\)\s*$/g, "")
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
    .replace(/\([^)]*(?:\([^)]*\)[^)]*)*\)/g, " ")
    .replace(/\s*[•·]\s*(?:hr-\d+|hari\s+ke-\d+)\)?/gi, " ")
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
    salsabila: "salsabila", salsa: "salsabila", salsabilla: "salsabila", salsabiila: "salsabila", salshabila: "salsabila",
    lathifah: "lathifah", latifah: "lathifah", latifa: "lathifah",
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
    resti: "resti", aliska: "aliska",
    aliyah: "aliyya", aliyya: "aliyya", aliya: "aliyya"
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
    const m = suhuStr.match(/(\d{2})[.,]\s*(\d)/);
    if (m) suhu = parseFloat(`${m[1]}.${m[2]}`);
    else {
      const m2 = suhuStr.match(/\b(3[2-9]|4[0-2])\b/);
      if (m2) suhu = parseFloat(m2[1]);
    }
  }
  let sistolik = null, diastolik = null, nadi = null;
  if (tensiStr) {
    const tm = tensiStr.match(/(\d{2,3})\s*\/\s*(\d{2,3})/);
    if (tm) {
      const sVal = parseInt(tm[1], 10);
      const dVal = parseInt(tm[2], 10);
      if (sVal > dVal) {
        sistolik = sVal;
        diastolik = dVal;
      }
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

  const fieldRe = /^[-•–*]?\s*\*?\s*(nama|keluhan(?:\s+awal(?:\s*[-–]\s*kemar[ei]n)?|\s+hari\s+ini|\s+pagi|\s+malam|\s+siang|\s+sore)?|penanganan(?:\s+awal|\s+pagi|\s+malam|\s+siang|\s+sore|\s+yg\s+telah\s+diberikan)?|lama\s+sakit|keterangan|keterancgan|suhu(?:\s+pagi|\s+malam|\s+siang|\s+sore)?|tensi(?:\s+pagi|\s+malam|\s+siang|\s+sore)?|perkembangan(?:\s+\d{1,2}\s+[a-zA-Z]+|\s+pagi|\s+malam|\s+siang|\s+sore)?|perkembangn|catatan(?:\s+terapi)?|note|pantangan|hasil\s+berobat|hasil\s+lab|asam\s+urat|nadi|tindakan|obat|diagnosa|diagnosis|status)\s*\*?\s*[:;]\s*\*?\s*(.*)$/i;

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i].replace(/[\u2060\u200b\u200e\u200f]/g, "").trim();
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
        const pinMatch = candidate.match(/📌\s*(.+)$/);
        const locationNote = pinMatch
          ? pinMatch[1].trim().slice(0, 120)
          : (/istirahat di\s*rumah/i.test(candidate) ? "Istirahat di rumah"
            : /rawat inap/i.test(candidate) ? "Rawat Inap RS"
            : /observasi/i.test(candidate) ? "Observasi" : "");
        const nameClean = cleanName(candidate.replace(/📌[\s\S]*$/, ""));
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
          keluhanPagi: "",
          keluhanMalam: "",
          penangananPagi: "",
          penangananMalam: "",
          perkembanganPagi: "",
          perkembanganMalam: "",
          lastField: null
        };
        continue;
      }
    }

    if (!current) continue;

    const fm = rawLine.match(fieldRe);
    if (fm) {
      let fk = fm[1].toLowerCase().replace(/\s+/g, " ").trim();
      const fv = fm[2].replace(/^\*+|\*+$/g, "").trim();
      if (fk === "nama") { current.lastField = null; continue; }
      const isPantangan = fk === "pantangan";
      // Capture Pagi/Malam shift-specific fields for dual-shift WA format!
      if (fk === "keluhan pagi" && fv && fv !== "-") current.keluhanPagi = fv;
      if (fk === "keluhan malam" && fv && fv !== "-") current.keluhanMalam = fv;
      if (fk === "penanganan pagi" && fv && fv !== "-") current.penangananPagi = fv;
      if (fk === "penanganan malam" && fv && fv !== "-") current.penangananMalam = fv;
      if (fk === "perkembangan pagi" && fv && fv !== "-") current.perkembanganPagi = fv;
      if (fk === "perkembangan malam" && fv && fv !== "-") current.perkembanganMalam = fv;

      if (fk.startsWith("keluhan")) fk = "keluhan";
      else if (fk.startsWith("penanganan")) fk = "penanganan";
      else if (fk === "keterancgan" || fk === "lama sakit") fk = "keterangan";
      else if (fk.startsWith("suhu")) fk = "suhu";
      else if (fk.startsWith("tensi")) fk = "tensi";
      else if (fk.startsWith("perkembangan") || fk === "perkembangn") fk = "perkembangan";
      else if (fk.startsWith("catatan") || fk === "note") fk = "catatan";
      else if (fk === "obat" || fk === "tindakan") fk = "penanganan";
      else if (fk === "hasil lab" || fk === "diagnosa" || fk === "diagnosis") fk = "hasil berobat";
      else if (isPantangan) fk = "catatan";
      const mapField = {
        keluhan: "keluhan", penanganan: "penanganan", keterangan: "keterangan",
        suhu: "suhuRaw", tensi: "tensiRaw", "asam urat": "asamUratRaw",
        "hasil berobat": "hasilBerobat", perkembangan: "perkembangan", catatan: "catatan"
      };
      const target = mapField[fk];
      if (target) {
        if (fv && fv !== "-") {
          const valClean = isPantangan ? `Pantangan: ${fv}` : fv;
          current[target] = current[target] ? `${current[target]}; ${valClean}` : valClean;
        }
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
  const quickHeaderRe = /DATA\s+PENGECEKAN\s+PASIEN|(?:^|\n)\s*nama\s*[:;][\s\S]+(?:^|\n)\s*nama\s*[:;]/i;

  const ingestBubble = (body, fallbackIso, h24, time24, sender) => {
    if (!body || body.length < 60) return;
    if (reportHeaderRe.test(body) && body.length >= 150) {
      const meta = extractHeaderDateShift(body, fallbackIso, h24, time24);
      if (!meta.isoDate) return;
      const entries = parseReportBody(body);
      if (!entries.length) return;
      reportMap.set(`${meta.isoDate}_${meta.shift}`, {
        ...meta,
        sender: nicePetugasName(sender),
        entries
      });
    } else if (quickHeaderRe.test(body)) {
      const fbShift = (h24 != null && (h24 >= 18 || h24 <= 4)) ? "Malam" : "Pagi";
      const q = parseQuickCheckText(body, fallbackIso, fbShift);
      if (!q || !q.entries || !q.entries.length) return;
      const key = `${q.isoDate}_${q.shift}`;
      // Do not overwrite a richer official UPDATE DATA SAKIT for the exact same date+shift unless none exists yet
      if (!reportMap.has(key) || reportMap.get(key)._isQuick) {
        reportMap.set(key, {
          isoDate: q.isoDate,
          shift: q.shift,
          time24: time24 || q.time24,
          sender: nicePetugasName(sender),
          entries: q.entries,
          _isQuick: true
        });
      }
    }
  };

  if (hasIosIdBracket) {
    const chunks = cleaned.split(/(?=^\[\d{1,2}\/\d{1,2}\/\d{2,4}\s+\d{1,2}\.\d{2})/m);
    for (const c of chunks) {
      const mm = c.match(/^\[(\d{1,2})\/(\d{1,2})\/(\d{2,4})\s+(\d{1,2})\.(\d{2})(?:\.\d{2})?\]\s+([^:]+):\s*([\s\S]*)/);
      if (!mm) continue;
      const [, p1, p2, yr, hr, min, sender, body] = mm;
      const yearFull = yr.length === 2 ? `20${yr}` : yr;
      const dNum = parseInt(p2, 10) <= 12 ? parseInt(p1, 10) : parseInt(p2, 10);
      const mNum = parseInt(p2, 10) <= 12 ? parseInt(p2, 10) : parseInt(p1, 10);
      const fallbackIso = `${yearFull}-${String(mNum).padStart(2, "0")}-${String(dNum).padStart(2, "0")}`;
      const h24 = parseInt(hr, 10);
      const time24 = `${String(h24).padStart(2, "0")}:${min}`;
      ingestBubble(body, fallbackIso, h24, time24, sender);
    }
  } else if (hasBracketExport) {
    const chunks = cleaned.split(/(?=\[\d{1,2}\/\d{1,2}\/\d{2,4},\s+\d{1,2}:\d{2})/);
    for (const c of chunks) {
      const mm = c.match(/^\[(\d{1,2})\/(\d{1,2})\/(\d{2,4}),\s+(\d{1,2}):(\d{2})(?::\d{2})?\s*([AP]M)?\]\s+([^:]+):\s*([\s\S]*)/i);
      if (!mm) continue;
      const [, p1, p2, yr, hr, min, ampm, sender, body] = mm;
      const yearFull = yr.length === 2 ? `20${yr}` : yr;
      const mNum = parseInt(p1, 10) <= 12 ? parseInt(p1, 10) : parseInt(p2, 10);
      const dNum = parseInt(p1, 10) <= 12 ? parseInt(p2, 10) : parseInt(p1, 10);
      const fallbackIso = `${yearFull}-${String(mNum).padStart(2, "0")}-${String(dNum).padStart(2, "0")}`;
      let h24 = parseInt(hr, 10);
      if (ampm) h24 = (h24 % 12) + (ampm.toUpperCase() === "PM" ? 12 : 0);
      const time24 = `${String(h24).padStart(2, "0")}:${min}`;
      ingestBubble(body, fallbackIso, h24, time24, sender);
    }
  } else if (hasDashExport) {
    const chunks = cleaned.split(/(?=^\d{1,2}\/\d{1,2}\/\d{2,4}[,\s]+\d{1,2}[:.]\d{2}\s*-\s*)/m);
    for (const c of chunks) {
      const mm = c.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})[,\s]+(\d{1,2})[:.](\d{2})\s*-\s*([^:]+):\s*([\s\S]*)/);
      if (!mm) continue;
      const [, p1, p2, yr, hr, min, sender, body] = mm;
      const yearFull = yr.length === 2 ? `20${yr}` : yr;
      // Android Indonesian exports are typically DD/MM/YY
      const dNum = parseInt(p2, 10) <= 12 ? parseInt(p1, 10) : parseInt(p2, 10);
      const mNum = parseInt(p2, 10) <= 12 ? parseInt(p2, 10) : parseInt(p1, 10);
      const fallbackIso = `${yearFull}-${String(mNum).padStart(2, "0")}-${String(dNum).padStart(2, "0")}`;
      const h24 = parseInt(hr, 10);
      const time24 = `${String(h24).padStart(2, "0")}:${min}`;
      ingestBubble(body, fallbackIso, h24, time24, sender);
    }
  } else {
    // Direct copy-paste of 1 or more report bubbles without WA export timestamps
    const quick = parseQuickCheckText(cleaned, toDate || fromDate || null, null);
    if (quick && quick.entries.length > 0 && !/UPDATE\s+DATA\s+SAKIT|DATA\s+SAKIT\s+SANTRI/i.test(cleaned)) {
      reportMap.set(`${quick.isoDate}_${quick.shift}`, {
        isoDate: quick.isoDate,
        shift: quick.shift,
        time24: quick.time24,
        sender: defaultSender,
        entries: quick.entries
      });
    } else {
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

function getLocalTodayIsoWa() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function randomShortTag() {
  return Math.random().toString(36).slice(2, 5).toUpperCase();
}

export function buildMergePlan(reports, existingPatients, existingDailyReports, options = {}) {
  const { adminEmail = "blacklistvii@gmail.com", autoDischargeMissing = false, archivePatients = [] } = options;
  if (!reports.length) {
    return { reports: [], matchedPatients: 0, newPatients: 0, totalCheckins: 0, autoDischargedNames: [], patientWrites: [], checkinWrites: [], dailyWrites: [] };
  }

  // Index existing cloud patients + 2026 archive patients by canonicalKey so RM IDs NEVER duplicate!
  const existingByKey = new Map();
  const existingById = new Map();
  const archiveByKey = new Map();
  const archiveById = new Map();
  const usedIds = new Set();
  for (const ap of (archivePatients || [])) {
    if (!ap?.id || !ap.name) continue;
    usedIds.add(ap.id);
    archiveById.set(ap.id, ap);
    const ak1 = ap.key || canonicalKey(ap.name, ap.group, ap.divisi);
    const ak2 = canonicalKey(ap.name, ap.group, ap.divisi);
    if (ak1) archiveByKey.set(ak1, ap);
    if (ak2) archiveByKey.set(ak2, ap);
  }
  for (const p of existingPatients) {
    usedIds.add(p.id);
    if (!p.firstSeen || !p.name) continue;
    existingById.set(p.id, p);
    const k1 = p.key || canonicalKey(p.name, p.group, p.divisi);
    const k2 = canonicalKey(p.name, p.group, p.divisi);
    if (k1) existingByKey.set(k1, p);
    if (k2) existingByKey.set(k2, p);
  }

  // Track next sequential patient ID
  let maxSeq = Math.max(existingPatients.length, (archivePatients || []).length);
  [...existingPatients, ...(archivePatients || [])].forEach(p => {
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
      const mergeKey = e.resolvedKey || e.key;
      if (seenInRep.has(mergeKey)) continue;
      seenInRep.add(mergeKey);

      if (!importedByKey.has(mergeKey)) {
        const existing = (e.resolvedPatientId ? existingById.get(e.resolvedPatientId) : null) || existingByKey.get(mergeKey) || existingByKey.get(e.key) || null;
        const archHit = !existing ? ((e.resolvedPatientId ? archiveById.get(e.resolvedPatientId) : null) || archiveByKey.get(mergeKey) || archiveByKey.get(e.key) || null) : null;
        const baseMeta = existing || archHit;
        let id = baseMeta ? baseMeta.id : (e.resolvedPatientId || null);
        if (!id) {
          const ym = rep.isoDate.slice(2, 4) + rep.isoDate.slice(5, 7);
          do {
            maxSeq += 1;
            id = `GSM-${ym}-${String(maxSeq).padStart(2, "0")}-${randomShortTag()}`;
          } while (usedIds.has(id));
          usedIds.add(id);
        } else {
          usedIds.add(id);
        }
        const preferredName = existing
          ? existing.name
          : (e.resolvedName || baseMeta?.name || e.name);
        importedByKey.set(mergeKey, {
          existing: baseMeta,
          isNew: !baseMeta && !e.resolvedFromRm,
          matchedRm: Boolean(baseMeta || e.resolvedFromRm),
          id,
          key: (existing?.key || mergeKey || e.key),
          name: preferredName,
          group: existing?.pondokRole || existing?.group || e.resolvedPondokRole || baseMeta?.group || e.group || "Umum",
          divisi: (e.divisi && e.divisi !== "Umum") ? e.divisi : (existing?.divisi || e.resolvedDivisi || baseMeta?.divisi || "Umum"),
          masterMeta: {
            gender: e.resolvedGender || null,
            roleType: e.resolvedRoleType || null,
            pondokRole: e.resolvedPondokRole || null,
            biodata: e.resolvedBiodata || null,
            golDarah: e.resolvedGolDarah || null,
            riwayatKronis: e.resolvedRiwayatKronis || null
          },
          checkins: []
        });
      }

      const rec = importedByKey.get(mergeKey);
      if (e.divisi && e.divisi !== "Umum" && mergeKey !== "ayah bg syam") rec.divisi = e.divisi;
      if (e.group && e.group !== "Umum" && mergeKey !== "ayah bg syam") rec.group = e.group;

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

      // Merge into dailyReports map WITH Pagi/Malam shift snapshots so Tab Hari Ini & Tab RM sync 100%!
      const prevEntry = dayBucket.entries[rec.id] || {};
      const hasBothInMsg = Boolean(e.keluhanPagi || e.penangananPagi || e.perkembanganPagi) && Boolean(e.keluhanMalam || e.penangananMalam || e.perkembanganMalam);
      const addedShifts = hasBothInMsg ? ["Pagi", "Malam"] : [rep.shift];
      const entryShifts = Array.from(new Set([...(prevEntry.shifts || []), ...addedShifts]));
      const makeSnap = (kel, pen, perk) => ({
        keluhan: (kel || checkinDoc.keluhan).slice(0, 500),
        penanganan: (pen || checkinDoc.penanganan).slice(0, 500),
        perkembangan: (perk || checkinDoc.perkembangan).slice(0, 500),
        catatan: checkinDoc.catatan,
        hasilBerobat: checkinDoc.hasilBerobat,
        locationNote: checkinDoc.locationNote,
        suhu: checkinDoc.suhu,
        sistolik: checkinDoc.sistolik,
        diastolik: checkinDoc.diastolik,
        nadi: checkinDoc.nadi,
        rr: checkinDoc.rr,
        spo2: checkinDoc.spo2,
        time: checkinDoc.time,
        petugas: checkinDoc.petugas
      });
      const shiftPatch = hasBothInMsg
        ? {
            pagi: makeSnap(e.keluhanPagi, e.penangananPagi, e.perkembanganPagi),
            malam: makeSnap(e.keluhanMalam, e.penangananMalam, e.perkembanganMalam)
          }
        : (rep.shift === "Pagi"
            ? { pagi: makeSnap(e.keluhanPagi || checkinDoc.keluhan, e.penangananPagi || checkinDoc.penanganan, e.perkembanganPagi || checkinDoc.perkembangan) }
            : { malam: makeSnap(e.keluhanMalam || checkinDoc.keluhan, e.penangananMalam || checkinDoc.penanganan, e.perkembanganMalam || checkinDoc.perkembangan) });
      dayBucket.entries[rec.id] = {
        ...prevEntry,
        patientId: rec.id,
        name: rec.name,
        divisi: rec.divisi || "Umum",
        keluhan: checkinDoc.keluhan.slice(0, 140),
        penanganan: checkinDoc.penanganan.slice(0, 140),
        hasilBerobat: checkinDoc.hasilBerobat.slice(0, 140),
        hariKe: checkinDoc.hariKe || prevEntry?.hariKe || null,
        suhu: checkinDoc.suhu ?? prevEntry?.suhu ?? null,
        shifts: entryShifts,
        ...shiftPatch
      };
    }
  }

  // Evaluate flags & triage for each updated/new patient
  const latestReport = reports[reports.length - 1];
  const latestRepKeys = new Set(latestReport.entries.flatMap(e => [e.key, e.resolvedKey].filter(Boolean)));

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

    rec.checkins.forEach((c) => {
      const gap = prevDate ? daysBetweenIso(prevDate, c.date) : 999;
      const explicitHari = (c.hariKe && c.hariKe > 1 && c.hariKe <= 3650) ? c.hariKe : null;
      if (!episodeStartIso || gap >= 3) {
        // Start of a new episode (or gap >= 3 days since last Cloud record):
        // ALWAYS honor explicit "Keterangan: X hari" from WA report (even for returning patients!)
        const initOffset = explicitHari ? (explicitHari - 1) : 0;
        episodeStartIso = addDaysIso(c.date, -initOffset);
      }
      let autoHari = Math.max(1, Math.min(3650, daysBetweenIso(episodeStartIso, c.date) + 1));
      // If WA explicitly states a larger ongoing day count (e.g. "12 hari" or "22 hari") while Cloud was stuck at 1, re-anchor!
      if (explicitHari && explicitHari > autoHari) {
        episodeStartIso = addDaysIso(c.date, -(explicitHari - 1));
        autoHari = explicitHari;
      }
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
    const isExplicitSembuh = /alhamdulillah\s+sudah\s+sembuh|sudah\s+sembuh|sudah\s+sehat\s+kembali/i.test(`${lastImp.perkembangan || ""} ${lastImp.locationNote || ""}`) ||
      (autoDischargeMissing && !latestRepKeys.has(rec.key));
    const isPemulihanPin = /masa\s+pemulihan/i.test(lastImp.locationNote || "");

    const effHari = lastImp.hariKe || 1;
    const ev = evalFlagsAndTriage(lastImp, effHari, isExplicitSembuh);
    if (!isExplicitSembuh && isPemulihanPin) {
      ev.triage = "hijau";
      ev.trend = "membaik";
    }

    // Estimate updated checkinCount conservatively
    const addedUniqueDates = rec.checkins.filter(c => !ex || c.date > (ex.lastSeen || "") || (c.date === ex.lastSeen && c.shift !== ex.lastShiftChecked?.shift)).length;
    const newCount = (ex?.checkinCount || 0) + addedUniqueDates;

    const mm = rec.masterMeta || {};
    const effGender = ex?.gender || mm.gender || null;
    const effRoleType = ex?.roleType || mm.roleType || null;
    const effPondokRole = ex?.pondokRole || mm.pondokRole || null;
    const effGolDarah = ex?.golDarah || mm.golDarah || null;
    const effRiwayatKronis = ex?.riwayatKronis || mm.riwayatKronis || null;
    const effBiodata = ex?.biodata || mm.biodata || null;

    const patientDoc = shouldUpdateTop
      ? {
          id: rec.id,
          key: rec.key.slice(0, 100),
          name: rec.name.slice(0, 100),
          group: (effPondokRole || rec.group || "Umum").slice(0, 60),
          divisi: (rec.divisi || "Umum").slice(0, 80),
          ...(effGender === "L" || effGender === "P" ? { gender: effGender } : {}),
          ...(effRoleType === "pengurus" || effRoleType === "santri" ? { roleType: effRoleType } : {}),
          ...(effPondokRole ? { pondokRole: String(effPondokRole).slice(0, 60) } : {}),
          ...(ex?.alergi ? { alergi: ex.alergi } : {}),
          ...(effRiwayatKronis ? { riwayatKronis: String(effRiwayatKronis).slice(0, 400) } : {}),
          ...(ex?.pantangan ? { pantangan: ex.pantangan } : {}),
          ...(effGolDarah ? { golDarah: String(effGolDarah).slice(0, 10) } : {}),
          ...(effBiodata ? { biodata: effBiodata } : {}),
          ...(ex?.careMode ? { careMode: ex.careMode } : {}),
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
          ...(p.gender ? { gender: p.gender } : {}),
          ...(p.roleType ? { roleType: p.roleType } : {}),
          ...(p.pondokRole ? { pondokRole: p.pondokRole } : {}),
          ...(p.alergi ? { alergi: p.alergi } : {}),
          ...(p.riwayatKronis ? { riwayatKronis: p.riwayatKronis } : {}),
          ...(p.pantangan ? { pantangan: p.pantangan } : {}),
          ...(p.golDarah ? { golDarah: p.golDarah } : {}),
          ...(p.biodata ? { biodata: p.biodata } : {}),
          ...(p.careMode ? { careMode: p.careMode } : {}),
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

// =========================================================================
// QUICK FIELD CHECK PARSER ("Data Pengecekan Pasien") & OFFICIAL WA COMPOSER
// =========================================================================

const ID_DAYS_FULL = ["Ahad", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const ID_MONTHS_FULL = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember"
];

function formatIndoDateFull(iso) {
  if (!iso || iso.length !== 10) return iso || "-";
  const [y, m, d] = iso.split("-").map(Number);
  return `${String(d).padStart(2, "0")} ${ID_MONTHS_FULL[m - 1] || m} ${y}`;
}

function getIndoDayName(iso) {
  if (!iso || iso.length !== 10) return "";
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return ID_DAYS_FULL[dt.getUTCDay()] || "";
}

function fmtSuhuIndo(val) {
  if (val == null || Number.isNaN(val)) return "";
  return String(val).replace(".", ",");
}

/**
 * Parse compact field-staff checking text ("Data Pengecekan Pasien" with unnumbered "Nama :" blocks).
 * Also cleanly merges duplicate patient entries within the same paste (e.g. Yahya written twice).
 */
export function parseQuickCheckText(rawText, fallbackIso = null, fallbackShift = null) {
  const cleanedRaw = String(rawText || "").replace(/\u2060|\u200b|\u200e|\u200f|\ufeff/g, "").trim();
  if (!cleanedRaw) return null;

  // Join split-line field headers like "Perkembangan\nMalam: ..." or "Keluhan\nPagi: ..."
  const cleaned = cleanedRaw.replace(
    /\b(Keluhan|Penanganan|Perkembangan|Tensi|Suhu|Keterangan|Catatan)\s*\r?\n\s*(Pagi|Malam|Siang|Sore|Awal)\s*[:;]/gi,
    "$1 $2:"
  );

  const lines = cleaned.split(/\r?\n/);

  // Detect date from first 10 lines (e.g. "Rabu, 09 Desember 2026")
  const headStr = lines.slice(0, 10).join(" ").replace(/[_*]/g, " ");
  let isoDate = fallbackIso || getLocalTodayIsoWa();
  const dm = headStr.match(/(\d{1,2})\s+([a-zA-Z]+)\s+(20\d{2})/);
  if (dm) {
    const dNum = parseInt(dm[1], 10);
    const mNum = MONTHS_MAP[dm[2].toLowerCase()];
    const yNum = parseInt(dm[3], 10);
    if (mNum && dNum >= 1 && dNum <= 31) {
      isoDate = `${yNum}-${String(mNum).padStart(2, "0")}-${String(dNum).padStart(2, "0")}`;
    }
  }

  // Detect shift from explicit header line (first 4 lines) OR field labels (Keluhan Pagi / Keluhan Malam / Suhu Malam)
  const topHeaderStr = lines.slice(0, 4).join(" ").replace(/[_*]/g, " ");
  let shift = fallbackShift || "Pagi";
  const explicitShiftMatch = topHeaderStr.match(/\bshift\s+(pagi|malam)\b/i);
  const malamHits = (cleaned.match(/\b(?:keluhan|tensi|suhu|perkembangan|penanganan)\s+malam\b/gi) || []).length;
  const pagiHits = (cleaned.match(/\b(?:keluhan|tensi|suhu|perkembangan|penanganan)\s+pagi\b/gi) || []).length;
  if (explicitShiftMatch) shift = explicitShiftMatch[1].toLowerCase() === "malam" ? "Malam" : "Pagi";
  else if (malamHits > pagiHits && malamHits > 0) shift = "Malam";
  else if (pagiHits > malamHits && pagiHits > 0) shift = "Pagi";
  else if (/\bmalam\b/i.test(topHeaderStr)) shift = "Malam";
  else if (/\bpagi\b/i.test(topHeaderStr)) shift = "Pagi";
  const time24 = shift === "Malam" ? "21:00" : "09:00";

  const namaRe = /^(?:\d+\.\s*)?[-•–*]?\s*\*?\s*nama\s*\*?\s*[:;]\s*\*?\s*(.+)$/i;
  const ignoreHintRe = /^[-•–*]?\s*\*?\s*(?:riwayat\s*\([^)]*\)\s*[:;]|_\(target\s+cek|panduan\s+tim)/i;
  const quickFieldRe = /^[-•–*]?\s*\*?\s*(keluhan(?:\s+(?:pagi|malam|awal|hari\s+ini))?|penanganan(?:\s+(?:pagi|malam|awal|yg\s+telah\s+diberikan))?|tensi(?:\s+(?:pagi|malam))?|suhu(?:\s+(?:pagi|malam))?|perkembangan(?:\s+(?:pagi|malam))?|keterangan|catatan|note|hasil\s+berobat|hasil\s+lab|pantangan|asam\s+urat)\s*\*?\s*[:;]\s*\*?\s*(.*)$/i;
  const bareFieldRe = /^[-•–*]?\s*\*?\s*(keluhan(?:\s+(?:pagi|malam|awal))?|penanganan(?:\s+(?:pagi|malam|awal))?|tensi(?:\s+(?:pagi|malam))?|suhu(?:\s+(?:pagi|malam))?|perkembangan(?:\s+(?:pagi|malam))?|keterangan|catatan|note|hasil\s+berobat|pantangan)\s*\*?$/i;
  const nonNameLineRe = /^(?:data\s+pengecekan|update\s+data|rekap|\d{1,2}\s+[a-z]+|\d+\s*hari|suhu\b|tensi\b|sudah\b|belum\b|alhamdulil+ah\b|masih\b|tidak\b|baru\b|obat\b|demam\b|batuk\b|pilek\b|pusing\b|mual\b|sakit\b|kaki\b|tangan\b)/i;

  const findNextNonEmpty = (idx) => {
    for (let j = idx + 1; j < lines.length; j++) {
      const t = lines[j].trim();
      if (t) return t;
    }
    return "";
  };

  const makeEntry = (rawNm) => {
    const cleanedNm = rawNm
      .replace(/\*+/g, "")
      .replace(/^\d+\.\s*/, "")
      .replace(/\s*\([^)]*(?:\([^)]*\)[^)]*)*\)\s*$/g, "")
      .replace(/\s*[•·-]\s*(?:hr-\d+|hari\s+ke-\d+)\)?\s*$/i, "")
      .replace(/\)\s*$/, "")
      .trim();
    const nameClean = cleanName(cleanedNm);
    const key = canonicalKey(nameClean);
    return {
      rawName: cleanedNm,
      name: PREFERRED_NAMES[key] || (nameClean.charAt(0).toUpperCase() + nameClean.slice(1)),
      key,
      group: "Umum",
      divisi: "",
      locationNote: "",
      keluhan: "",
      penanganan: "",
      keterangan: "",
      suhuRaw: "",
      tensiRaw: "",
      asamUratRaw: "",
      hasilBerobat: "",
      perkembangan: "",
      catatan: "",
      pantangan: "",
      lastField: null,
      lastFieldEmpty: false
    };
  };

  const mapFieldTarget = (fk) => {
    if (fk.startsWith("keluhan")) return "keluhan";
    if (fk.startsWith("penanganan")) return "penanganan";
    if (fk.startsWith("tensi")) return "tensiRaw";
    if (fk.startsWith("suhu")) return "suhuRaw";
    if (fk.startsWith("perkembangan")) return "perkembangan";
    if (fk.startsWith("keterangan")) return "keterangan";
    if (fk.startsWith("hasil")) return "hasilBerobat";
    if (fk.startsWith("pantangan")) return "pantangan";
    if (fk.startsWith("asam urat")) return "asamUratRaw";
    if (fk === "catatan" || fk === "note") return "catatan";
    return null;
  };

  const rawEntries = [];
  let current = null;
  let prevWasBlank = true;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) {
      prevWasBlank = true;
      continue;
    }

    // Ignore auto-generated reference hint lines (e.g. "• Riwayat (16 Des Malam): ...") when parsing filled team sheets back
    if (ignoreHintRe.test(line)) {
      prevWasBlank = false;
      continue;
    }

    const nm = line.match(namaRe);
    if (nm) {
      if (current) rawEntries.push(current);
      current = makeEntry(nm[1]);
      prevWasBlank = false;
      continue;
    }

    const fm = line.match(quickFieldRe);
    if (fm) {
      if (!current) { prevWasBlank = false; continue; }
      const fk = fm[1].toLowerCase().replace(/\s+/g, " ").trim();
      const fv = fm[2].replace(/^\*+|\*+$/g, "").trim();
      const target = mapFieldTarget(fk);

      if (target) {
        if (fv && fv !== "-") {
          const niceFv = fv
            .replace(/\balhamdulil+ah\b/gi, "Alhamdulillah")
            .replace(/\bmasi\b/gi, "masih")
            .replace(/\bdenan\b/gi, "demam")
            .replace(/\bdi\s+lipat\b/gi, "dilipat")
            .replace(/\bpuskemas\b|\bpukesmas\b/gi, "Puskesmas")
            .replace(/\bflucadek\b/gi, "Flucadex")
            .replace(/\bparasetamol\b/gi, "Paracetamol");
          if (!current[target] || current[target] === "-") current[target] = niceFv;
          else if (!current[target].toLowerCase().includes(niceFv.toLowerCase())) current[target] = `${current[target]}; ${niceFv}`;
          current.lastFieldEmpty = false;
        } else {
          current.lastFieldEmpty = true;
        }
        current.lastField = target;
      }
      prevWasBlank = false;
      continue;
    }

    // Standalone bare field label without colon (e.g., "Catatan" on its own line)
    const bm = line.match(bareFieldRe);
    if (bm) {
      if (current) {
        const target = mapFieldTarget(bm[1].toLowerCase().replace(/\s+/g, " ").trim());
        if (target) {
          current.lastField = target;
          current.lastFieldEmpty = true;
        }
      }
      prevWasBlank = false;
      continue;
    }

    // Bare patient name line without "Nama:" prefix (e.g. "Malika" or "Elsya" followed by "Keluhan Malam: ...")
    const nextLine = findNextNonEmpty(i);
    const bareCandidate = line.replace(/^\d+\.\s*/, "").replace(/\*+/g, "").trim();
    const looksLikeBareName =
      bareCandidate.length >= 2 &&
      bareCandidate.length <= 55 &&
      !/[:;]/.test(bareCandidate) &&
      !nonNameLineRe.test(bareCandidate) &&
      quickFieldRe.test(nextLine) &&
      (prevWasBlank || !current || (!current.lastFieldEmpty && /^[-•–*]?\s*\*?\s*keluhan/i.test(nextLine)));

    if (looksLikeBareName) {
      if (current) rawEntries.push(current);
      current = makeEntry(bareCandidate);
      prevWasBlank = false;
      continue;
    }

    if (!current) {
      prevWasBlank = false;
      continue;
    }

    if (current.lastField && line.length < 180) {
      const cont = line.replace(/^[-•–]\s*/, "").replace(/\*/g, "").trim();
      if (cont && cont !== "-") {
        current[current.lastField] = current[current.lastField] ? `${current[current.lastField]} ${cont}` : cont;
        current.lastFieldEmpty = false;
      }
    }
    prevWasBlank = false;
  }
  if (current) rawEntries.push(current);

  if (rawEntries.length === 0) return null;

  // Deduplicate & merge repeated names inside the same paste (e.g., Yahya written 2x)
  const mergedMap = new Map();
  const dupCounts = new Map();
  for (const e of rawEntries) {
    if (!e.key || e.key.length < 2) continue;
    dupCounts.set(e.key, (dupCounts.get(e.key) || 0) + 1);
    if (!mergedMap.has(e.key)) {
      mergedMap.set(e.key, { ...e });
    } else {
      const ex = mergedMap.get(e.key);
      const normDup = s => String(s || "").toLowerCase().replace(/\bdan\b/g, " ").replace(/[^a-z0-9]+/g, " ").trim();
      const mergeStr = (a, b) => {
        if (!b || b === "-") return a;
        if (!a || a === "-") return b;
        const na = normDup(a), nb = normDup(b);
        if (na === nb || na.includes(nb)) return a;
        if (nb.includes(na)) return b;
        return `${a}; ${b}`;
      };
      ex.keluhan = mergeStr(ex.keluhan, e.keluhan);
      ex.penanganan = mergeStr(ex.penanganan, e.penanganan);
      ex.suhuRaw = ex.suhuRaw || e.suhuRaw;
      ex.tensiRaw = ex.tensiRaw || e.tensiRaw;
      ex.perkembangan = mergeStr(ex.perkembangan, e.perkembangan);
      ex.catatan = mergeStr(ex.catatan, e.catatan);
      ex.hasilBerobat = mergeStr(ex.hasilBerobat, e.hasilBerobat);
      ex.pantangan = mergeStr(ex.pantangan, e.pantangan);
      ex.keterangan = ex.keterangan || e.keterangan;
    }
  }

  const entries = Array.from(mergedMap.values()).map(e => {
    const v = parseVitals(e.suhuRaw, e.tensiRaw, e.asamUratRaw);
    const isNewOnset = /baru\s+sakit|sakit\s+(?:pagi|malam|siang|hari)\s+ini/i.test(`${e.perkembangan} ${e.keterangan}`);
    return { ...e, vitals: v, isNewOnset };
  });

  const mergedDuplicates = [];
  for (const [k, cnt] of dupCounts.entries()) {
    if (cnt > 1) {
      const nm = mergedMap.get(k)?.name || k;
      mergedDuplicates.push(`${nm} (${cnt}×)`);
    }
  }

  return {
    isoDate,
    shift,
    time24,
    entries,
    mergedDuplicates
  };
}

/**
 * Compose Official WhatsApp Report ready for Doctor Crosscheck & Pengasuh/Wakil Pengasuh Group.
 * Automatically enriches quick-check entries with historical Pondok Role, Divisi, Keluhan Awal,
 * Penanganan, Hasil Berobat, and Hari ke-X from GSM Workspace Cloud + 2026 Archive!
 */
export function composeOfficialPengasuhReport({
  quickReport,
  mergedPatients = [],
  includeOtherActive = false,
  selectedExtraIds = null,
  inferPondokRoleFn = null
}) {
  const isoDate = quickReport?.isoDate || getLocalTodayIsoWa();
  const shift = quickReport?.shift || "Pagi";
  const shiftLow = shift.toLowerCase();
  const dayName = getIndoDayName(isoDate);
  const dateLong = formatIndoDateFull(isoDate);

  // Build fast lookup by ID and canonicalKey from Cloud + Archive patients
  const dbByKey = new Map();
  const dbById = new Map();
  for (const p of mergedPatients) {
    if (p.id) dbById.set(p.id, p);
    const k = canonicalKey(p.name, p.group, p.divisi) || p.key;
    if (!k) continue;
    const prev = dbByKey.get(k);
    // Prefer live Cloud patient (not _fromArchive2026) or newer lastSeen
    if (!prev || (prev._fromArchive2026 && !p._fromArchive2026) || (p.lastSeen || "") > (prev.lastSeen || "")) {
      dbByKey.set(k, p);
    }
  }

  const SECTION_ORDER = [
    { key: "WAKIL PENGASUH", header: "*WAKIL PENGASUH*" },
    { key: "WAKIL WAKIL PENGASUH", header: "*WAKIL WAKIL PENGASUH*" },
    { key: "KETUA DIVISI", header: "*KETUA DIVISI*" },
    { key: "PENGURUS ASHQAF/ MARYAM", header: "*PENGURUS ASHQAF/ MARYAM*" },
    { key: "SANTRI/SANTRIWATI", header: "*SANTRI/SANTRIWATI*" },
    { key: "BABY TAHFIDZ", header: "*BABY TAHFIDZ*" },
    { key: "HUSNUL KHATIMAH", header: "*HUSNUL KHATIMAH*" }
  ];

  function resolveWaSection(dbPatient, rawName, rawDiv) {
    const pr = dbPatient && typeof inferPondokRoleFn === "function"
      ? inferPondokRoleFn(dbPatient)
      : (dbPatient?.pondokRole || dbPatient?.group || "");
    const ctx = `${pr} ${dbPatient?.group || ""} ${dbPatient?.divisi || ""} ${rawDiv || ""} ${rawName || ""}`.toLowerCase();

    if (/wakil\s+wakil\s+pengasuh|wwp\b/i.test(ctx)) return "WAKIL WAKIL PENGASUH";
    if (/wakil\s+pengasuh/i.test(ctx)) return "WAKIL PENGASUH";
    if (/ketua\s+divisi/i.test(ctx)) return "KETUA DIVISI";
    if (/khusnul|husnul\s*kh[ao]timah|ummi\s+waliy|oma\s+|uti\s+|jiddah|\bbu\s+rini\b/i.test(ctx)) return "HUSNUL KHATIMAH";
    if (/baby\s*tahfidz|\bbbt\b|\bbaby\b/i.test(ctx) && !/div\.?\s*baby|ketua|pengurus/i.test(ctx)) return "BABY TAHFIDZ";
    if (pr === "Pengurus" || pr === "Keluarga / Umum" || dbPatient?.roleType === "pengurus" || /^kak\s+(luthfia|fia|nisrina|ajeng|mita|malika|sazkia|arifah|zum|riska|meysa|putri|neneng|salwa|sareah)/i.test(rawName || "")) {
      return "PENGURUS ASHQAF/ MARYAM";
    }
    return "SANTRI/SANTRIWATI";
  }

  const buckets = Object.fromEntries(SECTION_ORDER.map(s => [s.key, []]));
  const includedKeys = new Set();

  // Crosscheck clinical audit collectors
  const redFlags = [];
  const thermometerChecks = [];
  const missingPenanganan = [];
  const unmatchedNewNames = [];
  let matchedDbCount = 0;

  const quickEntries = quickReport?.entries || [];

  for (const e of quickEntries) {
    const dbP = (e.resolvedPatientId ? dbById.get(e.resolvedPatientId) : null) || dbByKey.get(e.resolvedKey || e.key) || dbByKey.get(e.key) || null;
    if (dbP || e.resolvedFromRm) matchedDbCount += 1;
    else unmatchedNewNames.push(e.name);

    includedKeys.add(e.key);
    if (e.resolvedKey) includedKeys.add(e.resolvedKey);
    if (dbP) {
      const dbk = canonicalKey(dbP.name, dbP.group, dbP.divisi) || dbP.key;
      if (dbk) includedKeys.add(dbk);
    }
    const sectionTarget = dbP || (e.resolvedFromRm ? { name: e.resolvedName, pondokRole: e.resolvedPondokRole, group: e.resolvedPondokRole, divisi: e.resolvedDivisi, roleType: e.resolvedRoleType } : null);
    const section = resolveWaSection(sectionTarget, e.resolvedName || e.rawName || e.name, e.resolvedDivisi || e.divisi);
    const displayName = dbP?.name || e.resolvedName || e.rawName || e.name;
    const divisi = dbP?.divisi || e.resolvedDivisi || e.divisi || (section === "BABY TAHFIDZ" ? "Baby Tahfidz" : section === "HUSNUL KHATIMAH" ? "Husnul Khatimah" : "Umum");
    const prevLc = dbP?.latestCheckin || {};

    // Determine whether this is a continuing episode or brand-new acute onset
    const daysSinceLast = (dbP?.lastSeen && dbP.lastSeen.length === 10) ? daysBetweenIso(dbP.lastSeen, isoDate) : 999;
    const isOngoing = Boolean(dbP && !e.isNewOnset && dbP.status === "aktif" && daysSinceLast >= 0 && daysSinceLast < 3);
    const hariKe = isOngoing
      ? Math.max(1, (dbP.currentHariKe || 1) + Math.max(0, daysSinceLast))
      : 1;

    const stripLeakedSubfields = s => String(s || "")
      .replace(/\s+(?:keluhan|perkembangan|tensi|suhu|penanganan)\s+(?:awal|pagi|malam|siang|sore)\s*:[\s\S]*$/i, "")
      .trim();
    const extractLeakedPenanganan = s => {
      const m = String(s || "").match(/\bpenanganan(?:\s+awal|\s+pagi|\s+malam)?\s*:\s*([\s\S]+?)(?=\s+(?:keluhan|perkembangan|tensi|suhu|keterangan|catatan|hasil\s+berobat)\b\s*[:;]|$)/i);
      return m ? m[1].trim() : "";
    };
    const keluhanAwal = isOngoing ? stripLeakedSubfields(prevLc.keluhan || "") : "";
    const leakedPen = isOngoing ? extractLeakedPenanganan(prevLc.keluhan || "") : "";
    const penangananAwal = e.penanganan || (isOngoing ? (stripLeakedSubfields(prevLc.penanganan || "") || leakedPen) : "");
    const hasilBerobat = e.hasilBerobat || (isOngoing ? stripLeakedSubfields(prevLc.hasilBerobat || "") : "");
    const catatan = e.catatan || (isOngoing ? stripLeakedSubfields(prevLc.catatan || "") : "");
    const locationPin = e.locationNote || (isOngoing ? (prevLc.locationNote || "") : "");

    const v = e.vitals || parseVitals(e.suhuRaw, e.tensiRaw, e.asamUratRaw);
    const tensiStr = v.sistolik
      ? `${v.sistolik}/${v.diastolik}${v.nadi ? ` (${v.nadi})` : ""}`
      : (e.tensiRaw || "");
    const suhuStr = v.suhu != null ? fmtSuhuIndo(v.suhu) : (e.suhuRaw || "");
    const suhuNote = (v.suhu != null && v.suhu < 35.0) ? " (Cek ulang / pengaruh ruang ber-AC)" : "";

    // Clinical crosscheck rules
    if (v.suhu != null && v.suhu >= 38.0) {
      redFlags.push({ name: displayName, detail: `Demam tinggi (${fmtSuhuIndo(v.suhu)}°C) — pantau ketat antipiretik & hidrasi` });
    }
    if (v.suhu != null && v.suhu < 35.0) {
      thermometerChecks.push({ name: displayName, suhu: fmtSuhuIndo(v.suhu) });
    }
    if (v.sistolik != null && (v.sistolik >= 140 || (v.diastolik != null && v.diastolik >= 90))) {
      redFlags.push({ name: displayName, detail: `Hipertensi (TD ${tensiStr}) — perlu evaluasi dokter & pantau tensi ulang` });
    } else if (v.sistolik != null && (v.sistolik <= 95 || (v.diastolik != null && v.diastolik <= 55))) {
      redFlags.push({ name: displayName, detail: `Hipotensi / Tensi rendah (TD ${tensiStr}) — cukupkan cairan & istirahat` });
    }
    if (v.nadi != null && v.nadi >= 110) {
      redFlags.push({ name: displayName, detail: `Takikardia / Nadi cepat (${v.nadi}x/mnt)` });
    }
    const kelLow = (e.keluhan || "").toLowerCase();
    if (/muntah.*\d+\s*x|muntah\s+subuh|muntah2|muntah²/i.test(kelLow)) {
      redFlags.push({ name: displayName, detail: `Muntah berulang ("${e.keluhan.slice(0, 70)}") — waspada dehidrasi & pertimbangkan antiemetik/oralit` });
    }
    if (/sesak|nafas\s*berat|mimisan/i.test(kelLow)) {
      redFlags.push({ name: displayName, detail: `Keluhan gawat ("${e.keluhan.slice(0, 70)}") — wajib evaluasi dokter segera` });
    }
    if (!penangananAwal || penangananAwal === "-") {
      missingPenanganan.push(displayName);
    }

    buckets[section].push({
      displayName,
      divisi,
      locationPin,
      isOngoing,
      hariKe,
      keluhanAwal,
      keluhanShift: e.keluhan || "",
      penanganan: penangananAwal,
      tensiStr,
      suhuStr,
      suhuNote,
      perkembangan: e.perkembangan || "",
      hasilBerobat,
      catatan,
      pantangan: e.pantangan || "",
      fromQuickCheck: true
    });
  }

  // Optionally append ONLY explicitly selected (or resting/RS) active Cloud patients not in quick check paste
  let otherActiveCount = 0;
  const extraAllowedSet = Array.isArray(selectedExtraIds) ? new Set(selectedExtraIds) : null;
  if (includeOtherActive || (extraAllowedSet && extraAllowedSet.size > 0)) {
    const liveActive = mergedPatients.filter(p => !p._fromArchive2026 && p.status === "aktif");
    for (const p of liveActive) {
      const k = canonicalKey(p.name, p.group, p.divisi) || p.key;
      if (!k || includedKeys.has(k)) continue;
      if (extraAllowedSet) {
        if (!extraAllowedSet.has(p.id)) continue;
      }
      includedKeys.add(k);
      otherActiveCount += 1;

      const section = resolveWaSection(p, p.name, p.divisi);
      const lc = p.latestCheckin || {};
      const daysSince = (p.lastSeen && p.lastSeen.length === 10) ? Math.max(0, daysBetweenIso(p.lastSeen, isoDate)) : 0;
      const hariKe = Math.max(1, (p.currentHariKe || 1) + daysSince);
      const cleanSub = s => String(s || "")
        .replace(/\s+(?:keluhan|perkembangan|tensi|suhu|penanganan)\s+(?:awal|pagi|malam|siang|sore)\s*:[\s\S]*$/i, "")
        .trim();
      const leakedPenEx = (() => {
        const m = String(lc.keluhan || "").match(/\bpenanganan(?:\s+awal|\s+pagi|\s+malam)?\s*:\s*([\s\S]+?)(?=\s+(?:keluhan|perkembangan|tensi|suhu|keterangan|catatan|hasil\s+berobat)\b\s*[:;]|$)/i);
        return m ? m[1].trim() : "";
      })();
      buckets[section].push({
        displayName: p.name,
        divisi: p.divisi || "Umum",
        locationPin: lc.locationNote || "",
        isOngoing: true,
        hariKe,
        keluhanAwal: cleanSub(lc.keluhan || ""),
        keluhanShift: "",
        penanganan: cleanSub(lc.penanganan || "") || leakedPenEx,
        tensiStr: "",
        suhuStr: "",
        suhuNote: "",
        perkembangan: cleanSub(lc.perkembangan || ""),
        hasilBerobat: cleanSub(lc.hasilBerobat || ""),
        catatan: cleanSub(lc.catatan || ""),
        pantangan: p.pantangan || "",
        fromQuickCheck: false
      });
    }
  }

  // Build clean, concise WhatsApp output matching Syam's exact official Pengasuh group template
  const out = [];
  out.push("*UPDATE DATA SAKIT SANTRI & SANTRIWATI*");
  out.push("*Ashqaf & Maryam College*");
  out.push(`_${dayName ? `${dayName} ` : ""}${shift}_, ${dateLong}`);

  let num = 1;
  for (const sec of SECTION_ORDER) {
    const list = buckets[sec.key];
    if (!list || list.length === 0) continue;

    // Sort by divisi inside section for tidy grouping
    list.sort((a, b) => a.divisi.localeCompare(b.divisi) || a.displayName.localeCompare(b.displayName));

    out.push("");
    out.push(sec.header);

    for (const item of list) {
      if (sec.key !== "HUSNUL KHATIMAH") {
        out.push(`▶️ ${item.divisi}`);
      }
      const pinTxt = item.locationPin ? ` 📌 ${item.locationPin}` : "";
      out.push(`*${num++}. ${item.displayName}*${pinTxt}`);

      if (item.isOngoing && item.keluhanAwal && item.keluhanAwal !== "-") {
        out.push(`- *Keluhan awal:* ${item.keluhanAwal}`);
      }
      if (item.isOngoing) {
        if (item.penanganan && item.penanganan !== "-") {
          out.push(`- *Penanganan:* ${item.penanganan}`);
        } else {
          out.push(`- *Penanganan:* `);
        }
        out.push(`- *Keterangan:* ${item.hariKe} hari`);
        if (item.fromQuickCheck || item.tensiStr) {
          out.push(`- *Tensi ${shiftLow}:* ${item.tensiStr || "-"}`);
        }
        if (item.fromQuickCheck || item.suhuStr) {
          out.push(`- *Suhu ${shiftLow}:* ${item.suhuStr ? `${item.suhuStr}${item.suhuNote}` : "-"}`);
        }
        if (item.keluhanShift && item.keluhanShift !== "-") {
          out.push(`- *Keluhan ${shiftLow}:* ${item.keluhanShift}`);
        }
        if (item.perkembangan && item.perkembangan !== "-") {
          out.push(`- *Perkembangan ${shiftLow}:* ${item.perkembangan}`);
        } else if (item.fromQuickCheck) {
          out.push(`- *Perkembangan ${shiftLow}:* -`);
        }
      } else {
        // Brand new onset today (shift ini)
        out.push(`- *Keluhan ${shiftLow}:* ${item.keluhanShift || "-"}`);
        out.push(`- *Penanganan ${shiftLow}:* ${item.penanganan || ""}`);
        out.push(`- *Keterangan:* ${shift} ini`);
        if (item.tensiStr) out.push(`- *Tensi ${shiftLow}:* ${item.tensiStr}`);
        if (item.suhuStr) out.push(`- *Suhu ${shiftLow}:* ${item.suhuStr}${item.suhuNote}`);
        if (item.perkembangan && !/^baru\s+sakit|^sakit\s+(pagi|malam)\s+ini$/i.test(item.perkembangan.trim())) {
          out.push(`- *Perkembangan ${shiftLow}:* ${item.perkembangan}`);
        }
      }

      if (item.hasilBerobat) out.push(`- *Hasil berobat:* ${item.hasilBerobat}`);
      if (item.catatan) out.push(`- *Catatan:* ${item.catatan}`);
      if (item.pantangan) out.push(`- *Pantangan:* ${item.pantangan}`);
      out.push("");
    }
  }

  out.push("*CATATAN PENTING DARI TIM GSM* 🙏🏻");
  out.push("1. _*NAMA TERTERA*_ diharapkan istirahat dan mengikuti peraturan dari tim GSM.");
  out.push("2. Boleh beraktivitas kembali jika sudah dicek ulang dan dinyatakan sembuh.");
  out.push("3. *Pendataan:* Jam 07.00–10.00 (Pagi) & 19.00–22.00 (Malam)");
  out.push("");
  out.push("Tetap jaga kesehatan semuanya, banyak minum air putih, banyak-banyak bersyukur dan istirahat cukup 🤗.");

  return {
    text: out.join("\n").replace(/\n{3,}/g, "\n\n"),
    meta: { isoDate, shift, dayName, dateLong },
    crosscheck: {
      totalChecked: quickEntries.length,
      otherActiveCount,
      totalIncluded: num - 1,
      matchedDbCount,
      unmatchedNewNames,
      mergedDuplicates: quickReport?.mergedDuplicates || [],
      redFlags,
      thermometerChecks,
      missingPenanganan
    }
  };
}

/**
 * Build Hospital-Grade SBAR Report specifically for Doctor Crosscheck & Therapy Orders.
 * Automatically groups by Clinical Priority (Merah -> Kuning -> Hijau), attaches RM number,
 * Allergies / Chronic history / 2026 recurring count, and highlights specific questions for the doctor.
 */
export function composeDoctorSbarReport({
  quickReport,
  mergedPatients = [],
  dailyReports = [],
  includeOtherActive = false,
  selectedExtraIds = null,
  inferPondokRoleFn = null
}) {
  const isoDate = quickReport?.isoDate || getLocalTodayIsoWa();
  const shift = quickReport?.shift || "Pagi";
  const dayName = getIndoDayName(isoDate);
  const dateLong = formatIndoDateFull(isoDate);

  const dbByKey = new Map();
  const dbById = new Map();
  for (const p of mergedPatients) {
    if (p.id) dbById.set(p.id, p);
    const k = canonicalKey(p.name, p.group, p.divisi) || p.key;
    if (!k) continue;
    const prev = dbByKey.get(k);
    if (!prev || (prev._fromArchive2026 && !p._fromArchive2026) || (p.lastSeen || "") > (prev.lastSeen || "")) {
      dbByKey.set(k, p);
    }
  }

  // Count 2026 illness episodes per canonicalKey from dailyReports for instant medical background
  const epCountByKey = new Map();
  const datesByKey = new Map();
  const idToKey = new Map();
  mergedPatients.forEach(p => {
    const k = canonicalKey(p.name, p.group, p.divisi) || p.key;
    if (k) idToKey.set(p.id, k);
  });
  (dailyReports || []).forEach(d => {
    if (!d?.date || !d.entries) return;
    for (const [pid, e] of Object.entries(d.entries)) {
      const k = idToKey.get(pid) || canonicalKey(e.name || "", "", e.divisi || "");
      if (!k) continue;
      if (!datesByKey.has(k)) datesByKey.set(k, new Set());
      datesByKey.get(k).add(d.date);
    }
  });
  for (const [k, dSet] of datesByKey.entries()) {
    const sorted = Array.from(dSet).sort();
    let eps = 0, prev = null;
    for (const dt of sorted) {
      if (!prev || daysBetweenIso(prev, dt) >= 3) eps += 1;
      prev = dt;
    }
    epCountByKey.set(k, eps);
  }

  const stripLeaked = s => String(s || "")
    .replace(/\s+(?:keluhan|perkembangan|tensi|suhu|penanganan)\s+(?:awal|pagi|malam|siang|sore)\s*:[\s\S]*$/i, "")
    .trim();

  const items = [];
  const includedKeys = new Set();

  const pushCandidate = (e, dbP, fromQuick) => {
    const v = e.vitals || parseVitals(e.suhuRaw, e.tensiRaw, e.asamUratRaw);
    const displayName = dbP?.name || e.resolvedName || e.rawName || e.name;
    const rmId = dbP?.id || e.resolvedPatientId || "Pasien Baru";
    const roleSrc = dbP || (e.resolvedFromRm ? { pondokRole: e.resolvedPondokRole, group: e.resolvedPondokRole, divisi: e.resolvedDivisi, roleType: e.resolvedRoleType } : null);
    const pondokRole = roleSrc && typeof inferPondokRoleFn === "function" ? inferPondokRoleFn(roleSrc) : (roleSrc?.pondokRole || roleSrc?.group || "Umum");
    const divisi = dbP?.divisi || e.resolvedDivisi || e.divisi || "-";
    const prevLc = dbP?.latestCheckin || {};
    const daysSince = (dbP?.lastSeen && dbP.lastSeen.length === 10) ? daysBetweenIso(dbP.lastSeen, isoDate) : 999;
    const isOngoing = Boolean(dbP && !e.isNewOnset && dbP.status === "aktif" && daysSince >= 0 && daysSince < 3);
    const hariKe = isOngoing ? Math.max(1, (dbP.currentHariKe || 1) + Math.max(0, daysSince)) : 1;

    const alerts = [];
    if (v.suhu != null && v.suhu >= 38.0) alerts.push(`Demam Tinggi ${fmtSuhuIndo(v.suhu)}°C`);
    if (v.sistolik != null && (v.sistolik >= 140 || (v.diastolik != null && v.diastolik >= 90))) alerts.push(`Hipertensi TD ${v.sistolik}/${v.diastolik}`);
    else if (v.sistolik != null && (v.sistolik <= 95 || (v.diastolik != null && v.diastolik <= 55))) alerts.push(`Hipotensi TD ${v.sistolik}/${v.diastolik}`);
    if (v.nadi != null && v.nadi >= 110) alerts.push(`Takikardia N ${v.nadi}x/m`);
    const kelStr = e.keluhan || (isOngoing ? stripLeaked(prevLc.keluhan || "") : "") || "-";
    if (/muntah.*\d+\s*x|muntah\s+subuh|muntah2|muntah²/i.test(kelStr)) alerts.push("Muntah berulang (waspada dehidrasi)");
    if (/sesak|nafas\s*berat|mimisan/i.test(kelStr)) alerts.push("Keluhan gawat (sesak/mimisan)");

    const tempWarn = (v.suhu != null && v.suhu < 35.0) ? `⚠️ Cek ulang termometer/AC (${fmtSuhuIndo(v.suhu)}°C)` : "";
    const terapiJalan = e.penanganan || (isOngoing ? stripLeaked(prevLc.penanganan || "") : "");
    const needOrder = !terapiJalan || terapiJalan === "-";

    const prio = alerts.length > 0 ? "merah" : (needOrder || !/normal|tidak demam|membaik|berkurang/i.test(e.perkembangan || "")) ? "kuning" : "hijau";

    const vParts = [];
    if (v.sistolik != null) vParts.push(`TD ${v.sistolik}/${v.diastolik}`);
    if (v.nadi != null) vParts.push(`N ${v.nadi}x/m`);
    if (v.suhu != null) vParts.push(`S ${fmtSuhuIndo(v.suhu)}°C`);
    const ttvLine = vParts.length ? vParts.join(" | ") : "Belum terukur";

    const bgParts = [];
    if (dbP?.alergi && !/^tidak ada|-$/i.test(dbP.alergi.trim())) bgParts.push(`🚨 Alergi: ${dbP.alergi}`);
    if (dbP?.riwayatKronis) bgParts.push(`Riwayat: ${dbP.riwayatKronis}`);
    if (dbP?.pantangan) bgParts.push(`Pantangan: ${dbP.pantangan}`);
    if (isOngoing && prevLc.hasilBerobat) bgParts.push(`Hasil dokter/lab: ${prevLc.hasilBerobat}`);
    const ep2026 = epCountByKey.get(e.key) || 0;
    if (ep2026 >= 2) bgParts.push(`Frekuensi 2026: ${ep2026}× sakit`);

    items.push({
      prio,
      displayName,
      rmId,
      pondokRole,
      divisi,
      hariKe,
      kelStr,
      ttvLine,
      tempWarn,
      perkembangan: e.perkembangan || "",
      terapiJalan,
      doctorOrder: prevLc.doctorOrder || "",
      bgLine: bgParts.join(" • "),
      alerts,
      needOrder,
      fromQuick
    });
  };

  for (const e of (quickReport?.entries || [])) {
    const dbP = (e.resolvedPatientId ? dbById.get(e.resolvedPatientId) : null) || dbByKey.get(e.resolvedKey || e.key) || dbByKey.get(e.key) || null;
    includedKeys.add(e.key);
    if (e.resolvedKey) includedKeys.add(e.resolvedKey);
    if (dbP) {
      const dbk = canonicalKey(dbP.name, dbP.group, dbP.divisi) || dbP.key;
      if (dbk) includedKeys.add(dbk);
    }
    pushCandidate(e, dbP, true);
  }

  const extraSet = Array.isArray(selectedExtraIds) ? new Set(selectedExtraIds) : null;
  if (includeOtherActive || (extraSet && extraSet.size > 0)) {
    const liveActive = mergedPatients.filter(p => !p._fromArchive2026 && p.status === "aktif");
    for (const p of liveActive) {
      const k = canonicalKey(p.name, p.group, p.divisi) || p.key;
      if (!k || includedKeys.has(k)) continue;
      if (extraSet && !extraSet.has(p.id)) continue;
      includedKeys.add(k);
      const lc = p.latestCheckin || {};
      pushCandidate({
        key: k,
        name: p.name,
        rawName: p.name,
        divisi: p.divisi,
        keluhan: lc.keluhan || "",
        penanganan: lc.penanganan || "",
        perkembangan: lc.perkembangan || "",
        suhuRaw: lc.suhu != null ? String(lc.suhu) : "",
        tensiRaw: lc.sistolik ? `${lc.sistolik}/${lc.diastolik}${lc.nadi ? ` (${lc.nadi})` : ""}` : "",
        isNewOnset: false
      }, p, false);
    }
  }

  const merah = items.filter(x => x.prio === "merah");
  const kuning = items.filter(x => x.prio === "kuning");
  const hijau = items.filter(x => x.prio === "hijau");

  const lines = [];
  lines.push(`🩺 *CROSSCHECK DOKTER GSM (FORMAT SBAR)*`);
  lines.push(`*Ashqaf & Maryam College* — _${dayName ? `${dayName} ` : ""}${shift}, ${dateLong}_`);
  lines.push(`Total: *${items.length} pasien* (🔴 ${merah.length} Prioritas | 🟡 ${kuning.length} Observasi | 🟢 ${hijau.length} Membaik)`);

  let no = 1;
  const renderBucket = (title, arr) => {
    if (!arr.length) return;
    lines.push("");
    lines.push("━━━━━━━━━━━━━━━━━━━━");
    lines.push(title);
    lines.push("━━━━━━━━━━━━━━━━━━━━");
    arr.forEach(it => {
      lines.push(`\n*${no++}. ${it.displayName}* (RM: \`${it.rmId}\` • ${it.pondokRole} / ${it.divisi} • *Hari ke-${it.hariKe}*)`);
      lines.push(`• *S (Keluhan):* ${it.kelStr}${it.perkembangan ? ` | _Perkembangan:_ ${it.perkembangan}` : ""}`);
      lines.push(`• *O (TTV):* ${it.ttvLine}${it.tempWarn ? ` — ${it.tempWarn}` : ""}`);
      if (it.bgLine) lines.push(`• *B (Riwayat RM):* ${it.bgLine}`);
      lines.push(`• *P (Terapi Berjalan):* ${it.terapiJalan || "_Belum ada penanganan_"}`);
      if (it.doctorOrder) lines.push(`• *Order Dokter Sblmnya:* ${it.doctorOrder}`);
      if (it.alerts.length) {
        lines.push(`• ⚠️ *A/R (Mohon Evaluasi Dokter):* ${it.alerts.join("; ")}`);
      } else if (it.needOrder) {
        lines.push(`• 💊 *R:* Mohon instruksi obat / penanganan shift ${shift.toLowerCase()}.`);
      }
    });
  };

  renderBucket(`🔴 *PRIORITAS EVALUASI DOKTER (${merah.length})*`, merah);
  renderBucket(`🟡 *OBSERVASI & PERLU PENANGANAN (${kuning.length})*`, kuning);
  renderBucket(`🟢 *STABIL / MEMBAIK (${hijau.length})*`, hijau);

  lines.push("");
  lines.push(`Mohon arahan & verifikasi terapi dari Dokter sebelum laporan resmi di-upload ke Grup Wakil Pengasuh & Pengasuh. Syukron jazakumullahu khairan 🙏🏻`);

  return lines.join("\n");
}
