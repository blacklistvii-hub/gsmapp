// =====================================================================
// GSM Workspace — GSM App Pusat × E-Ashqaf Interoperability Mapper
// File: gsmHubMapper.js (Pure Functions — Zero Side Effects, Zero External API)
//
// 100% PRIVAT INTERNAL PONDOK ASHQAF & MARYAM COLLEGE
// Mengadopsi format standar internasional HL7 FHIR R4 secara mandiri untuk
// sinkronisasi data klinis antar cabang E-Ashqaf -> GSM App Pusat.
// TIDAK terhubung ke server pemerintah / SATUSEHAT.
// =====================================================================

function escHtml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function cleanDigits(s) {
  return String(s || "").replace(/[^\d]/g, "");
}

function fmtDateId(iso) {
  if (!iso || String(iso).length < 10) return "-";
  const months = [
    "Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember"
  ];
  const [y, m, d] = String(iso).slice(0, 10).split("-").map(Number);
  return `${d} ${months[(m || 1) - 1] || m} ${y}`;
}

/**
 * Validasi kelengkapan data 1 kunjungan E-Ashqaf sebelum sinkronisasi ke GSM App Pusat.
 * Menandai field wajib yang kosong (NIK 16 digit, General Consent, No. RM, ICD-10, status terkunci)
 * serta rekomendasi kelengkapan (TTL, ID Pasien GSM Pusat, NIK/ID Nakes, TTV, KFA, ICD-9-CM/LOINC).
 */
export function validateEncounterForGsmHub({ encounter, patient = null, prescription = null, practitioner = null } = {}) {
  const missingRequired = [];
  const warnings = [];
  const passed = [];

  if (!encounter) {
    return {
      ready: false,
      scorePct: 0,
      missingRequired: ["Dokumen kunjungan (encounter) tidak ditemukan"],
      warnings: [],
      passed: []
    };
  }

  const bio = patient?.biodata || {};
  const nik = cleanDigits(bio.nik || encounter.nik || "");
  const noRm = String(encounter.noRm || patient?.noRm || encounter.patientId || "").trim();
  const dob = String(bio.tanggalLahir || "").trim();
  const icds = Array.isArray(encounter.soapData?.icd10Codes) ? encounter.soapData.icd10Codes : [];
  const validIcds = icds.filter(x => x && x.code && x.code !== "LAIN");
  const td = encounter.triageData || {};
  const orders = Array.isArray(encounter.specialOrders) ? encounter.specialOrders : [];
  const rxItems = Array.isArray(prescription?.items) ? prescription.items : [];

  // --- WAJIB (CRITICAL) ---
  if (noRm) passed.push(`No. RM tersedia (${noRm})`);
  else missingRequired.push("No. Rekam Medis (No. RM) kosong");

  if (nik.length === 16) passed.push("NIK 16 digit pasien valid");
  else missingRequired.push("NIK 16 digit pasien belum lengkap (lengkapi di Edit Biodata RM)");

  if (patient?.generalConsent?.agreed === true) passed.push("General Consent pasien tercatat disetujui");
  else missingRequired.push("General Consent pasien belum dicentang/disetujui");

  if (validIcds.length > 0) passed.push(`Diagnosis ICD-10 terisi (${validIcds.map(x => x.code).join(", ")})`);
  else missingRequired.push("Diagnosis standar ICD-10 belum dipilih di Stasiun 3");

  if (encounter.status === "finished" && encounter.locked === true) {
    passed.push("Kunjungan berstatus Selesai & Terkunci permanen");
  } else {
    missingRequired.push(`Kunjungan belum selesai/terkunci (status saat ini: ${encounter.status || "-"})`);
  }

  // --- DISARANKAN (WARNINGS) ---
  if (dob.length === 10) passed.push(`Tanggal Lahir (TTL) lengkap (${dob})`);
  else warnings.push("Tanggal Lahir (TTL) pasien belum diisi");

  if (patient?.ihsNumber) passed.push(`ID Pasien GSM Pusat tersedia (${patient.ihsNumber})`);
  else warnings.push("ID Pasien GSM Pusat belum diisi (opsional, akan di-generate saat sinkron pusat)");

  if (practitioner?.nikNakes || practitioner?.ihsPractitionerId) {
    passed.push("Identitas Nakes GSM (NIK/ID Nakes) tersedia");
  } else {
    warnings.push("NIK Nakes / ID Nakes GSM pada akun petugas belum diisi di menu Pengaturan");
  }

  if (td.suhu != null || td.sistolik != null || td.nadi != null) {
    passed.push("Data TTV Triase tercatat");
  } else {
    warnings.push("Data TTV Triase (Suhu / Tensi / Nadi) belum terisi");
  }

  if (rxItems.length > 0) {
    const missingKfa = rxItems.filter(it => !String(it.kfaCode || "").trim());
    if (!missingKfa.length) passed.push(`Semua item resep (${rxItems.length}) memiliki kode KFA/Herbal`);
    else warnings.push(`${missingKfa.length} dari ${rxItems.length} item resep belum memiliki kode KFA`);
  }

  if (orders.length > 0) {
    const missingCodes = orders.filter(o => !o.icd9Code && !o.loincCode);
    if (!missingCodes.length) passed.push(`Semua order penunjang (${orders.length}) memiliki kode ICD-9-CM / LOINC`);
    else warnings.push(`${missingCodes.length} order penunjang belum diberi kode ICD-9-CM / LOINC`);
  }

  const totalChecks = passed.length + missingRequired.length + warnings.length;
  const scorePct = totalChecks > 0 ? Math.round((passed.length / totalChecks) * 100) : 0;

  return {
    ready: missingRequired.length === 0,
    scorePct,
    missingRequired,
    warnings,
    passed
  };
}

/**
 * Pure Function Mapper: Mengubah 1 kunjungan E-Ashqaf menjadi JSON HL7 FHIR R4 Bundle
 * (Patient, Encounter, Observation, Condition, Procedure, MedicationRequest, MedicationDispense)
 * untuk pertukaran data privat E-Ashqaf Cabang -> GSM App Pusat.
 */
export function mapEncounterToGsmHubFhirBundle({ encounter, patient = null, prescription = null, practitioner = null, poli = null } = {}) {
  if (!encounter) return null;

  const nowIso = new Date().toISOString();
  const bio = patient?.biodata || {};
  const noRm = String(encounter.noRm || patient?.noRm || encounter.patientId || "RM-UNKNOWN");
  const nik = cleanDigits(bio.nik || encounter.nik || "");
  const patientRef = `Patient/${encounter.patientId}`;
  const encounterRef = `Encounter/${encounter.id}`;
  const practId = practitioner?.ihsPractitionerId || practitioner?.email || encounter.examinedBy || encounter.createdBy || "nakes-gsm";
  const practName = practitioner?.name || encounter.examinedBy || encounter.createdBy || "Petugas GSM";
  const branchId = encounter.branchId || "pusat-gsm";
  const branchName = encounter.branchName || "Pusat GSM (Mihrob Utama)";
  const entries = [];

  const pushEntry = (resource) => {
    entries.push({
      fullUrl: `urn:gsm-hub:${resource.resourceType}:${resource.id}`,
      resource,
      request: {
        method: "PUT",
        url: `${resource.resourceType}/${resource.id}`
      }
    });
  };

  // 1. Patient Resource
  const patientIdentifiers = [
    { system: "https://gsm-hub.ashqaf.internal/id/no-rm", value: noRm }
  ];
  if (nik) patientIdentifiers.push({ system: "https://gsm-hub.ashqaf.internal/id/nik", value: nik });
  if (patient?.ihsNumber) patientIdentifiers.push({ system: "https://gsm-hub.ashqaf.internal/id/gsm-hub-patient", value: patient.ihsNumber });

  pushEntry({
    resourceType: "Patient",
    id: encounter.patientId,
    identifier: patientIdentifiers,
    active: true,
    name: [{ use: "official", text: bio.namaLengkap || encounter.patientName }],
    gender: patient?.gender === "P" ? "female" : (patient?.gender === "L" ? "male" : "unknown"),
    ...(bio.tanggalLahir ? { birthDate: bio.tanggalLahir } : {}),
    ...(bio.noHp ? { telecom: [{ system: "phone", value: bio.noHp, use: "mobile" }] } : {}),
    ...(bio.alamat ? { address: [{ use: "home", text: bio.alamat }] } : {}),
    extension: [
      {
        url: "https://gsm-hub.ashqaf.internal/fhir/StructureDefinition/general-consent",
        valueBoolean: Boolean(patient?.generalConsent?.agreed)
      }
    ]
  });

  // 2. Encounter Resource
  const fhirStatusMap = {
    arrived: "arrived",
    triaged: "triaged",
    in_progress: "in-progress",
    special_care: "in-progress",
    pharmacy: "in-progress",
    finished: "finished",
    cancelled: "cancelled"
  };

  pushEntry({
    resourceType: "Encounter",
    id: encounter.id,
    identifier: [
      { system: "https://gsm-hub.ashqaf.internal/id/queue-number", value: encounter.queueNumber }
    ],
    status: fhirStatusMap[encounter.status] || "in-progress",
    class: {
      system: "http://terminology.hl7.org/CodeSystem/v3-ActCode",
      code: "AMB",
      display: "ambulatory"
    },
    subject: { reference: patientRef, display: encounter.patientName },
    participant: [
      {
        individual: {
          reference: `Practitioner/${practId}`,
          display: practName
        }
      }
    ],
    period: {
      start: encounter.registeredAt || `${encounter.date}T00:00:00+07:00`,
      ...(encounter.lockedAt ? { end: encounter.lockedAt } : {})
    },
    location: [
      {
        location: {
          reference: `Location/${poli?.locationIhsId || encounter.poliId}`,
          display: `${branchName} — ${encounter.poliName}`
        }
      }
    ],
    serviceProvider: {
      reference: `Organization/${branchId}`,
      display: branchName
    }
  });

  // 3. Observation Resources (TTV, Antropometri & Lab LOINC)
  const td = encounter.triageData || {};
  const obsTime = encounter.triagedAt || encounter.registeredAt || nowIso;
  let obsIdx = 1;

  const addSimpleObs = (loincCode, display, value, unit, categoryCode = "vital-signs") => {
    if (value == null || value === "" || Number.isNaN(Number(value))) return;
    pushEntry({
      resourceType: "Observation",
      id: `${encounter.id}-obs-${obsIdx++}`,
      status: "final",
      category: [{
        coding: [{ system: "http://terminology.hl7.org/CodeSystem/observation-category", code: categoryCode }]
      }],
      code: {
        coding: [{ system: "http://loinc.org", code: loincCode, display }]
      },
      subject: { reference: patientRef, display: encounter.patientName },
      encounter: { reference: encounterRef },
      effectiveDateTime: obsTime,
      valueQuantity: { value: Number(value), unit }
    });
  };

  addSimpleObs("8310-5", "Body temperature", td.suhu, "Cel");
  addSimpleObs("8867-4", "Heart rate", td.nadi, "/min");
  addSimpleObs("9279-1", "Respiratory rate", td.rr, "/min");
  addSimpleObs("2708-6", "Oxygen saturation in Arterial blood", td.spo2, "%");
  addSimpleObs("29463-7", "Body weight", td.bb, "kg");
  addSimpleObs("8302-2", "Body height", td.tb, "cm");
  addSimpleObs("39156-5", "Body mass index (BMI)", td.imt, "kg/m2");

  if (td.sistolik != null && td.diastolik != null) {
    pushEntry({
      resourceType: "Observation",
      id: `${encounter.id}-obs-${obsIdx++}`,
      status: "final",
      category: [{
        coding: [{ system: "http://terminology.hl7.org/CodeSystem/observation-category", code: "vital-signs" }]
      }],
      code: {
        coding: [{ system: "http://loinc.org", code: "85354-9", display: "Blood pressure panel" }]
      },
      subject: { reference: patientRef, display: encounter.patientName },
      encounter: { reference: encounterRef },
      effectiveDateTime: obsTime,
      component: [
        {
          code: { coding: [{ system: "http://loinc.org", code: "8480-6", display: "Systolic blood pressure" }] },
          valueQuantity: { value: Number(td.sistolik), unit: "mmHg" }
        },
        {
          code: { coding: [{ system: "http://loinc.org", code: "8462-4", display: "Diastolic blood pressure" }] },
          valueQuantity: { value: Number(td.diastolik), unit: "mmHg" }
        }
      ]
    });
  }

  // Lab Observations from Stasiun 4 specialOrders
  const orders = Array.isArray(encounter.specialOrders) ? encounter.specialOrders : [];
  for (const ord of orders) {
    if (!ord.loincCode) continue;
    const numVal = Number(String(ord.labValue || "").replace(",", "."));
    const hasNum = String(ord.labValue || "").trim() !== "" && Number.isFinite(numVal);
    pushEntry({
      resourceType: "Observation",
      id: `${encounter.id}-obs-${obsIdx++}`,
      status: ord.done ? "final" : "preliminary",
      category: [{
        coding: [{ system: "http://terminology.hl7.org/CodeSystem/observation-category", code: "laboratory" }]
      }],
      code: {
        coding: [{ system: "http://loinc.org", code: ord.loincCode, display: ord.loincName || ord.label }]
      },
      subject: { reference: patientRef, display: encounter.patientName },
      encounter: { reference: encounterRef },
      effectiveDateTime: ord.completedAt || encounter.specialCareAt || nowIso,
      ...(hasNum
        ? { valueQuantity: { value: numVal, unit: ord.labUnit || "" } }
        : { valueString: String(ord.labValue || ord.resultNote || "-") })
    });
  }

  // 4. Condition Resources (ICD-10 Diagnoses)
  const icds = Array.isArray(encounter.soapData?.icd10Codes) ? encounter.soapData.icd10Codes : [];
  icds.forEach((dx, idx) => {
    pushEntry({
      resourceType: "Condition",
      id: `${encounter.id}-cond-${idx + 1}`,
      clinicalStatus: {
        coding: [{ system: "http://terminology.hl7.org/CodeSystem/condition-clinical", code: "active" }]
      },
      category: [{
        coding: [{ system: "http://terminology.hl7.org/CodeSystem/condition-category", code: "encounter-diagnosis" }]
      }],
      code: {
        coding: [{ system: "http://hl7.org/fhir/sid/icd-10", code: dx.code, display: dx.name }],
        text: `${dx.code} — ${dx.name}`
      },
      subject: { reference: patientRef, display: encounter.patientName },
      encounter: { reference: encounterRef },
      recordedDate: encounter.examinedAt || encounter.date
    });
  });

  // 5. Procedure Resources (ICD-9-CM from Stasiun 4)
  let procIdx = 1;
  for (const ord of orders) {
    if (!ord.icd9Code) continue;
    pushEntry({
      resourceType: "Procedure",
      id: `${encounter.id}-proc-${procIdx++}`,
      status: ord.done ? "completed" : "in-progress",
      code: {
        coding: [{ system: "http://hl7.org/fhir/sid/icd-9-cm", code: ord.icd9Code, display: ord.icd9Name || ord.label }],
        text: ord.label
      },
      subject: { reference: patientRef, display: encounter.patientName },
      encounter: { reference: encounterRef },
      performedDateTime: ord.completedAt || encounter.specialCareAt || encounter.date,
      ...(ord.resultNote ? { note: [{ text: ord.resultNote }] } : {})
    });
  }

  // 6 & 7. MedicationRequest & MedicationDispense Resources (KFA / Herbal GSM)
  const rxItems = Array.isArray(prescription?.items) ? prescription.items : [];
  rxItems.forEach((it, idx) => {
    const reqId = `${encounter.id}-medreq-${idx + 1}`;
    const medCoding = {
      coding: [{
        system: "https://gsm-hub.ashqaf.internal/fhir/CodeSystem/kfa-herbal",
        code: it.kfaCode || "UNMAPPED",
        display: it.namaObat
      }],
      text: `${it.namaObat}${it.dosis ? ` (${it.dosis})` : ""}`
    };

    pushEntry({
      resourceType: "MedicationRequest",
      id: reqId,
      status: prescription?.status === "dispensed" ? "completed" : "active",
      intent: "order",
      medicationCodeableConcept: medCoding,
      subject: { reference: patientRef, display: encounter.patientName },
      encounter: { reference: encounterRef },
      authoredOn: prescription?.prescribedAt || encounter.examinedAt || nowIso,
      dosageInstruction: [{ text: it.aturanPakai || "-" }],
      dispenseRequest: {
        quantity: { value: Number(it.qty) || 1, unit: "unit" }
      }
    });

    if (prescription?.status === "dispensed") {
      pushEntry({
        resourceType: "MedicationDispense",
        id: `${encounter.id}-meddisp-${idx + 1}`,
        status: "completed",
        medicationCodeableConcept: medCoding,
        subject: { reference: patientRef, display: encounter.patientName },
        context: { reference: encounterRef },
        authorizingPrescription: [{ reference: `MedicationRequest/${reqId}` }],
        quantity: { value: Number(it.qty) || 1, unit: "unit" },
        whenHandedOver: prescription.dispensedAt || nowIso,
        dosageInstruction: [{ text: it.aturanPakai || "-" }],
        ...(prescription.educationNotes ? { note: [{ text: prescription.educationNotes }] } : {})
      });
    }
  });

  return {
    resourceType: "Bundle",
    id: `gsm-hub-bundle-${encounter.id}`,
    type: "transaction",
    timestamp: nowIso,
    meta: {
      source: `urn:e-ashqaf:${branchId}`,
      tag: [
        { system: "https://gsm-hub.ashqaf.internal/sync-mode", code: "private-internal-pondok", display: "E-Ashqaf -> GSM App Pusat (Non-Pemerintah)" }
      ]
    },
    total: entries.length,
    entry: entries
  };
}

/**
 * Menghasilkan HTML siap cetak (Print / PDF) untuk Resume Medis & Kartu Kontrol Pasien E-Ashqaf.
 */
export function buildEncounterResumePrintHtml({ encounter, patient = null, prescription = null } = {}) {
  if (!encounter) return "";
  const bio = patient?.biodata || {};
  const td = encounter.triageData || {};
  const soap = encounter.soapData || {};
  const icds = Array.isArray(soap.icd10Codes) ? soap.icd10Codes : [];
  const orders = Array.isArray(encounter.specialOrders) ? encounter.specialOrders : [];
  const rxItems = Array.isArray(prescription?.items) ? prescription.items : [];
  const adendums = Array.isArray(encounter.adendums) ? encounter.adendums : [];
  const eduText = prescription?.educationNotes || encounter.educationNote || "";
  const followUp = prescription?.followUpDate || encounter.followUpDate || "";

  const vitalsParts = [];
  if (td.sistolik != null && td.diastolik != null) vitalsParts.push(`TD: ${td.sistolik}/${td.diastolik} mmHg`);
  if (td.nadi != null) vitalsParts.push(`Nadi: ${td.nadi} x/m`);
  if (td.suhu != null) vitalsParts.push(`Suhu: ${String(td.suhu).replace(".", ",")}°C`);
  if (td.rr != null) vitalsParts.push(`RR: ${td.rr} x/m`);
  if (td.spo2 != null) vitalsParts.push(`SpO2: ${td.spo2}%`);
  if (td.bb != null) vitalsParts.push(`BB: ${String(td.bb).replace(".", ",")} kg`);
  if (td.tb != null) vitalsParts.push(`TB: ${String(td.tb).replace(".", ",")} cm`);
  if (td.imt != null) vitalsParts.push(`IMT: ${String(td.imt).replace(".", ",")} (${td.imtCategory || "-"})`);

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>Resume Medis &amp; Kartu Kontrol — ${escHtml(encounter.patientName)}</title>
  <style>
    body { font-family: 'Segoe UI', Arial, sans-serif; color: #0F172A; margin: 24px; line-height: 1.45; font-size: 13px; }
    .hdr { border-bottom: 2px solid #065F46; padding-bottom: 10px; margin-bottom: 14px; display: flex; justify-content: space-between; align-items: flex-start; }
    .hdr h1 { margin: 0; font-size: 18px; color: #065F46; }
    .hdr .sub { font-size: 12px; color: #475569; margin-top: 2px; }
    .badge { display: inline-block; padding: 3px 9px; border-radius: 6px; background: #ECFDF5; border: 1px solid #6EE7B7; color: #065F46; font-weight: 700; font-size: 12px; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 18px; background: #F8FAFC; border: 1px solid #CBD5E1; border-radius: 8px; padding: 10px 12px; margin-bottom: 14px; }
    .sec { margin-bottom: 12px; }
    .sec h3 { margin: 0 0 5px; font-size: 13.5px; color: #065F46; border-bottom: 1px solid #E2E8F0; padding-bottom: 3px; }
    table { width: 100%; border-collapse: collapse; margin-top: 4px; font-size: 12.5px; }
    th, td { border: 1px solid #CBD5E1; padding: 6px 8px; text-align: left; }
    th { background: #F1F5F9; }
    .kontrol-box { margin-top: 14px; padding: 12px; border: 2px dashed #059669; border-radius: 10px; background: #F0FDF4; }
    .sign-row { margin-top: 22px; display: flex; justify-content: space-between; font-size: 12px; color: #334155; }
    .no-print { margin-bottom: 12px; }
    @media print { .no-print { display: none; } body { margin: 10mm; } }
  </style>
</head>
<body>
  <div class="no-print">
    <button onclick="window.print()" style="padding:8px 16px;background:#059669;color:#fff;border:none;border-radius:8px;font-weight:700;cursor:pointer;">🖨️ Cetak / Simpan PDF</button>
    <button onclick="window.close()" style="padding:8px 14px;background:#E2E8F0;color:#0F172A;border:none;border-radius:8px;font-weight:700;cursor:pointer;margin-left:6px;">Tutup</button>
  </div>

  <div class="hdr">
    <div>
      <h1>GRIYA SEHAT MARYAM — E-ASHQAF</h1>
      <div class="sub">Pondok Ashqaf &amp; Maryam College • Resume Medis &amp; Kartu Kontrol Pasien</div>
    </div>
    <div style="text-align:right;">
      <div class="badge">${escHtml(encounter.queueNumber)} • ${escHtml(encounter.poliName)}</div>
      <div class="sub" style="margin-top:4px;">${escHtml(fmtDateId(encounter.date))}</div>
    </div>
  </div>

  <div class="grid">
    <div><strong>Nama Pasien:</strong> ${escHtml(bio.namaLengkap || encounter.patientName)}</div>
    <div><strong>No. RM:</strong> ${escHtml(encounter.noRm || encounter.patientId)}</div>
    <div><strong>NIK:</strong> ${escHtml(bio.nik || encounter.nik || "-")}</div>
    <div><strong>Cabang E-Ashqaf:</strong> ${escHtml(encounter.branchName || "Pusat GSM")}</div>
    <div><strong>Tanggal Lahir:</strong> ${escHtml(bio.tanggalLahir ? fmtDateId(bio.tanggalLahir) : "-")}</div>
    <div><strong>Alergi:</strong> ${escHtml(td.alergiText || patient?.alergi || "Tidak ada catatan alergi")}</div>
  </div>

  <div class="sec">
    <h3>1. Ringkasan Triase, Antropometri &amp; SOAP</h3>
    <div><strong>TTV &amp; Antropometri:</strong> ${escHtml(vitalsParts.join(" • ") || "-")}</div>
    <div><strong>S (Keluhan):</strong> ${escHtml(soap.s || td.keluhanUtama || "-")}</div>
    <div><strong>O (Pemeriksaan):</strong> ${escHtml(soap.o || "-")}</div>
    <div><strong>A (Diagnosis ICD-10):</strong> ${escHtml(icds.map(d => `${d.code} — ${d.name}${d.primary ? " (Utama)" : ""}`).join("; ") || soap.a || "-")}</div>
    <div><strong>P (Rencana Terapi):</strong> ${escHtml(soap.p || "-")}</div>
  </div>

  ${orders.length ? `
    <div class="sec">
      <h3>2. Tindakan Khusus &amp; Hasil Penunjang</h3>
      <table>
        <thead><tr><th>Tindakan / Lab</th><th>Kode (ICD-9 / LOINC)</th><th>Hasil &amp; Catatan</th></tr></thead>
        <tbody>
          ${orders.map(o => `
            <tr>
              <td>${escHtml(o.label)}</td>
              <td>${escHtml([o.icd9Code ? `ICD-9: ${o.icd9Code}` : "", o.loincCode ? `LOINC: ${o.loincCode}` : ""].filter(Boolean).join(" • ") || "-")}</td>
              <td>${escHtml([o.labValue ? `${o.labValue} ${o.labUnit || ""}`.trim() : "", o.resultNote || ""].filter(Boolean).join(" — ") || "-")}</td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>
  ` : ""}

  ${rxItems.length ? `
    <div class="sec">
      <h3>3. Obat &amp; Herbal yang Diberikan</h3>
      <table>
        <thead><tr><th>Nama Obat / Herbal</th><th>Kode</th><th>Dosis</th><th>Qty</th><th>Aturan Pakai</th></tr></thead>
        <tbody>
          ${rxItems.map(it => `
            <tr>
              <td><strong>${escHtml(it.namaObat)}</strong></td>
              <td>${escHtml(it.kfaCode || "-")}</td>
              <td>${escHtml(it.dosis || "-")}</td>
              <td>${escHtml(String(it.qty || 1))}</td>
              <td>${escHtml(it.aturanPakai || "-")}</td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>
  ` : ""}

  <div class="kontrol-box">
    <div style="font-weight:800;font-size:14px;color:#065F46;margin-bottom:4px;">📅 KARTU KONTROL &amp; EDUKASI PASIEN</div>
    <div><strong>Jadwal Kontrol Kembali:</strong> ${followUp ? `<strong style="font-size:14px;color:#B91C1C;">${escHtml(fmtDateId(followUp))}</strong>` : "Kontrol bila keluhan berlanjut / belum membaik dalam 3 hari"}</div>
    <div style="margin-top:4px;"><strong>Edukasi Farmasi &amp; Tim GSM:</strong> ${escHtml(eduText || "Minum obat/herbal sesuai aturan pakai, perbanyak air putih, dan istirahat cukup.")}</div>
  </div>

  ${adendums.length ? `
    <div class="sec" style="margin-top:12px;">
      <h3>Catatan Adendum Rekam Medis</h3>
      ${adendums.map(a => `<div style="margin-bottom:4px;">• <strong>[${escHtml(a.category || "Adendum")}]</strong> ${escHtml(a.note)} <em>(${escHtml(a.authorName || a.authorEmail || "-")} • ${escHtml(fmtDateId(a.createdAt))})</em></div>`).join("")}
    </div>
  ` : ""}

  <div class="sign-row">
    <div>Pemeriksa: <strong>${escHtml(encounter.examinedBy || "-")}</strong></div>
    <div>Farmasi / Penyerah: <strong>${escHtml(prescription?.dispensedBy || encounter.dispensedBy || "-")}</strong></div>
    <div>Status RM: <strong>${encounter.locked ? "🔒 Terkunci Permanen" : "Aktif"}</strong></div>
  </div>
</body>
</html>`;
}
