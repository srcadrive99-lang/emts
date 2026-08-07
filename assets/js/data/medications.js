/* ============================================================
   Medication database.
   Structured numeric fields drive the DETERMINISTIC calculator.
   `verified:false` => content is seeded on the SRCA CPG framework
   and must be validated against the official source before use.
   Concentrations are only used for volume calc when present.
   ============================================================ */
(function (KB) {
  "use strict";

  // scope keys reference KB.SCOPE.levels ids: emt, aemt, paramedic, ccp, physician
  const MEDS = [
    {
      id: "aspirin", generic: "Aspirin (ASA)", aka: ["asa","aspirin","salicylate"], class: "Antiplatelet",
      indications: ["Suspected ACS / ischemic chest pain"],
      contraindications: ["Known aspirin allergy","Active GI bleed","Suspected aortic dissection"],
      cautions: ["Recent GI bleed"],
      adult: { text: "300 mg PO, chewed", route: "PO (chewed)" },
      pediatric: null,
      routes: ["PO"], interval: "Single dose", maxSingle: 300, maxCumulative: 300,
      scope: ["emt","aemt","paramedic","ccp","physician"], medicalControl: false,
      alternatives: [], citation: { protocol: "C-1", section: "medications", anchor: "aspirin", page: 50 },
      verified: false
    },
    {
      id: "ntg", generic: "Nitroglycerin (GTN)", aka: ["nitro","ntg","gtn","glyceryl trinitrate","نيترو"], class: "Vasodilator / nitrate",
      indications: ["Ischemic chest pain with SBP adequate","Cardiogenic pulmonary edema (per protocol)"],
      contraindications: ["SBP < 90 mmHg","PDE-5 inhibitor within 24–48 h (e.g., sildenafil/tadalafil)",
        "Suspected right ventricular / inferior MI with hypotension","HR < 50 or > 100 (per protocol)"],
      cautions: ["Establish IV access before administration","Recheck BP between doses"],
      adult: { text: "0.4 mg SL, may repeat every 5 min", route: "SL", perDose: 0.4 },
      pediatric: null,
      routes: ["SL","spray"], interval: "Every 5 min", maxSingle: 0.4, maxCumulative: 1.2,
      scope: ["paramedic","ccp","physician"], medicalControl: false,
      alternatives: ["Analgesia per pain protocol if ischemic pain persists"],
      citation: { protocol: "C-1", section: "contraindications", anchor: "nitroglycerin-contraindications", page: 51 },
      verified: false
    },
    {
      id: "adenosine", generic: "Adenosine", aka: ["adenosine","adenocard"], class: "Antiarrhythmic",
      indications: ["Stable narrow-complex regular tachycardia (SVT) refractory to vagal maneuvers"],
      contraindications: ["2nd/3rd degree AV block without pacemaker","Known WPW with irregular wide complex","Asthma (relative)"],
      cautions: ["Rapid IV push followed by flush","Transient asystole expected"],
      adult: { text: "6 mg rapid IV push; if no conversion, 12 mg; may repeat 12 mg", route: "IV rapid push", perDose: 6 },
      pediatric: { mgPerKg: 0.1, maxSingle: 6, secondMgPerKg: 0.2, secondMax: 12, route: "IV rapid push" },
      routes: ["IV"], interval: "1–2 min between doses", maxSingle: 12, maxCumulative: 30,
      scope: ["paramedic","ccp","physician"], medicalControl: false,
      alternatives: ["Synchronized cardioversion if unstable","Vagal maneuvers first-line"],
      citation: { protocol: "C-2", section: "treatment", anchor: "adenosine", page: 56 },
      verified: false
    },
    {
      id: "epi_im", generic: "Epinephrine 1:1000 (IM)", aka: ["epi","adrenaline","epinephrine im","1:1000"], class: "Sympathomimetic",
      indications: ["Anaphylaxis"],
      contraindications: ["No absolute contraindication in anaphylaxis"],
      cautions: ["Use 1:1000 for IM only — never IV push in anaphylaxis"],
      adult: { text: "0.5 mg (0.5 mL of 1:1000) IM, repeat every 5 min PRN", route: "IM", perDose: 0.5,
        concentration: { mg: 1, ml: 1 } },
      pediatric: { mgPerKg: 0.01, maxSingle: 0.5, route: "IM", concentration: { mg: 1, ml: 1 } },
      routes: ["IM"], interval: "Every 5 min PRN", maxSingle: 0.5, maxCumulative: null,
      scope: ["emt","aemt","paramedic","ccp","physician"], medicalControl: false,
      alternatives: ["IV/IO epinephrine infusion for refractory anaphylaxis (advanced scope / medical control)"],
      citation: { protocol: "M-4", section: "treatment", anchor: "epinephrine-im", page: 72 },
      verified: false
    },
    {
      id: "epi_arrest", generic: "Epinephrine 1:10000 (IV/IO, arrest)", aka: ["epi arrest","adrenaline arrest","1:10000"], class: "Sympathomimetic",
      indications: ["Cardiac arrest (non-shockable immediately; shockable after 2nd shock per protocol)"],
      contraindications: [],
      cautions: ["1 mg (10 mL of 1:10000) — do not confuse with 1:1000"],
      adult: { text: "1 mg IV/IO every 3–5 min", route: "IV/IO", perDose: 1, concentration: { mg: 1, ml: 10 } },
      pediatric: { mgPerKg: 0.01, maxSingle: 1, route: "IV/IO", concentration: { mg: 1, ml: 10 } },
      routes: ["IV","IO"], interval: "Every 3–5 min", maxSingle: 1, maxCumulative: null,
      scope: ["paramedic","ccp","physician"], medicalControl: false,
      alternatives: [], citation: { protocol: "R-1", section: "medications", anchor: "epinephrine-arrest", page: 30 },
      verified: false
    },
    {
      id: "amiodarone", generic: "Amiodarone", aka: ["amiodarone","cordarone"], class: "Antiarrhythmic",
      indications: ["Shock-refractory VF / pulseless VT"],
      contraindications: ["Non-shockable rhythms in arrest"],
      cautions: [],
      adult: { text: "300 mg IV/IO after 3rd shock; second dose 150 mg", route: "IV/IO", perDose: 300 },
      pediatric: { mgPerKg: 5, maxSingle: 300, route: "IV/IO" },
      routes: ["IV","IO"], interval: "Per arrest algorithm", maxSingle: 300, maxCumulative: 450,
      scope: ["paramedic","ccp","physician"], medicalControl: false,
      alternatives: ["Lidocaine where amiodarone unavailable (per protocol)"],
      citation: { protocol: "R-1", section: "medications", anchor: "amiodarone", page: 31 },
      verified: false
    },
    {
      id: "atropine", generic: "Atropine", aka: ["atropine"], class: "Anticholinergic",
      indications: ["Symptomatic bradycardia with poor perfusion"],
      contraindications: ["Bradycardia due to hypothermia (relative)","Mobitz II / 3rd degree (may be ineffective)"],
      cautions: ["Prepare for pacing if ineffective"],
      adult: { text: "0.5 mg IV, repeat every 3–5 min", route: "IV", perDose: 0.5 },
      pediatric: { mgPerKg: 0.02, maxSingle: 0.5, minSingle: 0.1, route: "IV/IO" },
      routes: ["IV","IO"], interval: "Every 3–5 min", maxSingle: 0.5, maxCumulative: 3,
      scope: ["paramedic","ccp","physician"], medicalControl: false,
      alternatives: ["Transcutaneous pacing","Epinephrine/dopamine infusion (advanced scope)"],
      citation: { protocol: "C-3", section: "treatment", anchor: "atropine", page: 60 },
      verified: false
    },
    {
      id: "salbutamol", generic: "Salbutamol (Albuterol)", aka: ["salbutamol","albuterol","ventolin"], class: "Beta-2 agonist",
      indications: ["Bronchospasm — asthma / COPD","Hyperkalemia (adjunct)"],
      contraindications: ["Known hypersensitivity"],
      cautions: ["Tachycardia","Continuous nebulization for severe cases"],
      adult: { text: "5 mg nebulized, repeat/continuous PRN", route: "NEB", perDose: 5 },
      pediatric: { fixed: 2.5, note: "2.5 mg nebulized (≤ set weight/age per protocol); 5 mg for larger children", route: "NEB" },
      routes: ["NEB","MDI"], interval: "Repeat / continuous", maxSingle: 5, maxCumulative: null,
      scope: ["emt","aemt","paramedic","ccp","physician"], medicalControl: false,
      alternatives: ["Add ipratropium","Consider IM epinephrine if impending respiratory failure / silent chest"],
      citation: { protocol: "M-3", section: "treatment", anchor: "salbutamol", page: 66 },
      verified: false
    },
    {
      id: "ipratropium", generic: "Ipratropium bromide", aka: ["ipratropium","atrovent"], class: "Anticholinergic bronchodilator",
      indications: ["Moderate–severe bronchospasm (adjunct to salbutamol)"],
      contraindications: ["Hypersensitivity"],
      cautions: [],
      adult: { text: "0.5 mg nebulized with salbutamol", route: "NEB", perDose: 0.5 },
      pediatric: { fixed: 0.25, note: "0.25 mg nebulized (per protocol)", route: "NEB" },
      routes: ["NEB"], interval: "Up to 3 doses", maxSingle: 0.5, maxCumulative: 1.5,
      scope: ["emt","aemt","paramedic","ccp","physician"], medicalControl: false,
      alternatives: [], citation: { protocol: "M-3", section: "treatment", anchor: "ipratropium", page: 66 },
      verified: false
    },
    {
      id: "dextrose", generic: "Dextrose (D10 / D25 / D50)", aka: ["dextrose","glucose","d10","d25","d50","sugar"], class: "Carbohydrate",
      indications: ["Symptomatic hypoglycemia with IV access"],
      contraindications: ["Hyperglycemia"],
      cautions: ["Prefer D10 titrated; avoid extravasation of concentrated dextrose","Recheck BGL after"],
      adult: { text: "D10 10 g (100 mL) IV, titrate to response; or D50 25 g", route: "IV", perDose: 10 },
      pediatric: { note: "D10 2–5 mL/kg IV (per protocol)", mlPerKgD10Low: 2, mlPerKgD10High: 5, route: "IV" },
      routes: ["IV","IO"], interval: "Repeat to target BGL", maxSingle: null, maxCumulative: null,
      scope: ["aemt","paramedic","ccp","physician"], medicalControl: false,
      alternatives: ["Glucagon IM if no IV access","Oral glucose if awake and able to swallow"],
      citation: { protocol: "M-1", section: "treatment", anchor: "dextrose", page: 62 },
      verified: false
    },
    {
      id: "glucagon", generic: "Glucagon", aka: ["glucagon"], class: "Hormone",
      indications: ["Hypoglycemia without IV access"],
      contraindications: ["Known pheochromocytoma"],
      cautions: ["Slower onset than dextrose; ineffective in depleted glycogen stores"],
      adult: { text: "1 mg IM", route: "IM", perDose: 1 },
      pediatric: { note: "0.5 mg IM if < 25 kg; 1 mg IM if ≥ 25 kg (per protocol)", route: "IM" },
      routes: ["IM"], interval: "May repeat once", maxSingle: 1, maxCumulative: 2,
      scope: ["emt","aemt","paramedic","ccp","physician"], medicalControl: false,
      alternatives: ["IV dextrose preferred when access available"],
      citation: { protocol: "M-1", section: "treatment", anchor: "glucagon", page: 62 },
      verified: false
    },
    {
      id: "midazolam", generic: "Midazolam", aka: ["midazolam","versed","dormicum"], class: "Benzodiazepine",
      indications: ["Active seizure / status epilepticus","Sedation per protocol"],
      contraindications: ["Known hypersensitivity","Respiratory depression (caution)"],
      cautions: ["Monitor airway and respirations","Have BVM ready"],
      adult: { text: "10 mg IM or 5 mg IV/IN (per protocol)", route: "IM/IV/IN", perDose: 10 },
      pediatric: { mgPerKg: 0.15, maxSingle: 5, route: "IM", imMgPerKg: 0.15, ivMgPerKg: 0.1 },
      routes: ["IM","IV","IN"], interval: "May repeat once per protocol", maxSingle: 10, maxCumulative: 20,
      scope: ["paramedic","ccp","physician"], medicalControl: false,
      alternatives: ["Diazepam / lorazepam where stocked (per protocol)"],
      citation: { protocol: "M-2", section: "treatment", anchor: "midazolam", page: 64 },
      verified: false
    },
    {
      id: "naloxone", generic: "Naloxone", aka: ["naloxone","narcan"], class: "Opioid antagonist",
      indications: ["Suspected opioid overdose with respiratory depression"],
      contraindications: ["Known hypersensitivity"],
      cautions: ["Titrate to adequate respirations, not full arousal","Short duration — may re-sedate"],
      adult: { text: "0.4–2 mg IV/IM/IN, titrate; repeat every 2–3 min", route: "IV/IM/IN", perDose: 0.4 },
      pediatric: { mgPerKg: 0.1, maxSingle: 2, route: "IV/IM/IN" },
      routes: ["IV","IM","IN"], interval: "Every 2–3 min", maxSingle: 2, maxCumulative: 10,
      scope: ["emt","aemt","paramedic","ccp","physician"], medicalControl: false,
      alternatives: ["Ventilatory support with BVM is the priority"],
      citation: { protocol: "T-3", section: "treatment", anchor: "naloxone", page: 80 },
      verified: false
    },
    {
      id: "ondansetron", generic: "Ondansetron", aka: ["ondansetron","zofran"], class: "Antiemetic (5-HT3)",
      indications: ["Nausea / vomiting"],
      contraindications: ["Known long QT syndrome (caution)","Hypersensitivity"],
      cautions: ["QT prolongation with other QT drugs"],
      adult: { text: "4 mg IV/IM/ODT", route: "IV/IM/ODT", perDose: 4 },
      pediatric: { mgPerKg: 0.1, maxSingle: 4, route: "IV/ODT" },
      routes: ["IV","IM","ODT"], interval: "May repeat once", maxSingle: 4, maxCumulative: 8,
      scope: ["aemt","paramedic","ccp","physician"], medicalControl: false,
      alternatives: [], citation: { protocol: "M-5", section: "treatment", anchor: "ondansetron", page: 68 },
      verified: false
    },
    {
      id: "fentanyl", generic: "Fentanyl", aka: ["fentanyl"], class: "Opioid analgesic",
      indications: ["Moderate–severe pain"],
      contraindications: ["Hypotension (relative)","Respiratory depression","Allergy"],
      cautions: ["Monitor respirations and BP","Naloxone available"],
      adult: { text: "1 mcg/kg IV/IN (typical 25–50 mcg), titrate", route: "IV/IN", mcgPerKg: 1 },
      pediatric: { mcgPerKg: 1, maxSingle: 50, route: "IV/IN" },
      routes: ["IV","IN","IM"], interval: "Titrate per protocol", maxSingle: 100, maxCumulative: 200,
      scope: ["paramedic","ccp","physician"], medicalControl: false,
      alternatives: ["Morphine","Ketamine (analgesic dose) per protocol"],
      citation: { protocol: "G-3", section: "treatment", anchor: "fentanyl", page: 20 },
      verified: false
    },
    {
      id: "txa", generic: "Tranexamic acid (TXA)", aka: ["txa","tranexamic"], class: "Antifibrinolytic",
      indications: ["Trauma with significant hemorrhage / signs of shock, within time window"],
      contraindications: ["Known hypersensitivity","> 3 h from injury (per protocol)"],
      cautions: ["Give as slow infusion, not rapid push"],
      adult: { text: "1 g IV over 10 min (loading)", route: "IV infusion", perDose: 1000 },
      pediatric: { mgPerKg: 15, maxSingle: 1000, route: "IV infusion" },
      routes: ["IV"], interval: "Loading then maintenance per protocol", maxSingle: 1000, maxCumulative: 2000,
      scope: ["paramedic","ccp","physician"], medicalControl: true,
      alternatives: [], citation: { protocol: "T-1", section: "treatment", anchor: "txa", page: 76 },
      verified: false
    },
    {
      id: "mag", generic: "Magnesium sulfate", aka: ["magnesium","mag sulfate","mgso4"], class: "Electrolyte",
      indications: ["Severe/life-threatening bronchospasm (adjunct)","Torsades de pointes","Eclampsia"],
      contraindications: ["Heart block","Hypermagnesemia"],
      cautions: ["Monitor for hypotension and reflexes"],
      adult: { text: "2 g IV over 10–20 min (bronchospasm/eclampsia)", route: "IV", perDose: 2000 },
      pediatric: { mgPerKg: 40, maxSingle: 2000, route: "IV" },
      routes: ["IV"], interval: "Per protocol", maxSingle: 2000, maxCumulative: 4000,
      scope: ["paramedic","ccp","physician"], medicalControl: true,
      alternatives: [], citation: { protocol: "M-3", section: "escalation", anchor: "magnesium", page: 67 },
      verified: false
    }
  ];

  KB.MEDS = MEDS;
  KB.medById = function (id) { return MEDS.find(m => m.id === id) || null; };
})(window.KB = window.KB || {});
