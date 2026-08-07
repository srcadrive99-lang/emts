/* ============================================================
   Practitioner classifications + scope-of-practice matrix.
   Levels are CONFIGURABLE — replace with the exact SRCA CPG
   Scope of Practice appendix classifications on ingestion.
   Ordered by increasing authority for escalation logic.
   ============================================================ */
(function (KB) {
  "use strict";

  const LEVELS = [
    { id: "emt",       short: "EMT",        name: "Emergency Medical Technician", rank: 1,
      note: "Basic life support scope." },
    { id: "aemt",      short: "AEMT",       name: "Advanced EMT",                 rank: 2,
      note: "BLS plus limited advanced skills (varies by SRCA scope)." },
    { id: "paramedic", short: "Paramedic",  name: "Paramedic / EMS Specialist",   rank: 3,
      note: "Advanced life support scope." },
    { id: "ccp",       short: "CCP",        name: "Critical Care Practitioner",   rank: 4,
      note: "Extended critical-care scope." },
    { id: "physician", short: "Physician",  name: "EMS Physician / Medical Control", rank: 5,
      note: "Full scope / provides online medical direction." }
  ];

  // Action-level matrix. authorized = list of level ids that may perform independently.
  // mc = requires Medical Control (online medical direction) even if within scope.
  const ACTIONS = [
    { id: "aspirin_admin", label: "Administer aspirin", authorized: ["emt","aemt","paramedic","ccp","physician"], mc: false, citation: { protocol: "C-1", anchor: "aspirin", page: 50 } },
    { id: "ntg_admin", label: "Administer nitroglycerin", authorized: ["paramedic","ccp","physician"], mc: false, citation: { protocol: "C-1", anchor: "nitroglycerin-contraindications", page: 51 } },
    { id: "iv_access", label: "Peripheral IV cannulation", authorized: ["aemt","paramedic","ccp","physician"], mc: false, citation: { protocol: "P-4", anchor: "iv", page: 90 } },
    { id: "io_access", label: "Intraosseous access", authorized: ["paramedic","ccp","physician"], mc: false, citation: { protocol: "P-4", anchor: "io", page: 91 } },
    { id: "ecg12", label: "Acquire & interpret 12-lead ECG", authorized: ["paramedic","ccp","physician"], mc: false, citation: { protocol: "P-1", anchor: "ecg12", page: 88 } },
    { id: "adenosine_admin", label: "Administer adenosine", authorized: ["paramedic","ccp","physician"], mc: false, citation: { protocol: "C-2", anchor: "adenosine", page: 56 } },
    { id: "cardioversion", label: "Synchronized cardioversion", authorized: ["paramedic","ccp","physician"], mc: true, citation: { protocol: "C-2", anchor: "cardioversion", page: 57 } },
    { id: "pacing", label: "Transcutaneous pacing", authorized: ["paramedic","ccp","physician"], mc: true, citation: { protocol: "C-3", anchor: "pacing", page: 60 } },
    { id: "epi_im", label: "IM epinephrine (anaphylaxis)", authorized: ["emt","aemt","paramedic","ccp","physician"], mc: false, citation: { protocol: "M-4", anchor: "epinephrine-im", page: 72 } },
    { id: "neb", label: "Nebulized bronchodilator", authorized: ["emt","aemt","paramedic","ccp","physician"], mc: false, citation: { protocol: "M-3", anchor: "salbutamol", page: 66 } },
    { id: "cpap", label: "Apply CPAP", authorized: ["paramedic","ccp","physician"], mc: false, citation: { protocol: "P-3", anchor: "cpap", page: 89 } },
    { id: "sga", label: "Insert supraglottic airway", authorized: ["paramedic","ccp","physician"], mc: false, citation: { protocol: "P-5", anchor: "sga", page: 92 } },
    { id: "eti", label: "Endotracheal intubation", authorized: ["ccp","physician"], mc: false, citation: { protocol: "P-5", anchor: "eti", page: 93 } },
    { id: "rsi", label: "Rapid sequence intubation", authorized: ["ccp","physician"], mc: true, citation: { protocol: "P-5", anchor: "rsi", page: 94 } },
    { id: "needle_thora", label: "Needle thoracostomy", authorized: ["paramedic","ccp","physician"], mc: false, citation: { protocol: "P-2", anchor: "needle-thoracostomy", page: 96 } },
    { id: "midazolam_admin", label: "Administer midazolam (seizure)", authorized: ["paramedic","ccp","physician"], mc: false, citation: { protocol: "M-2", anchor: "midazolam", page: 64 } },
    { id: "dextrose_admin", label: "IV dextrose", authorized: ["aemt","paramedic","ccp","physician"], mc: false, citation: { protocol: "M-1", anchor: "dextrose", page: 62 } },
    { id: "glucagon_admin", label: "IM glucagon", authorized: ["emt","aemt","paramedic","ccp","physician"], mc: false, citation: { protocol: "M-1", anchor: "glucagon", page: 62 } },
    { id: "naloxone_admin", label: "Administer naloxone", authorized: ["emt","aemt","paramedic","ccp","physician"], mc: false, citation: { protocol: "T-3", anchor: "naloxone", page: 80 } },
    { id: "tourniquet", label: "Apply tourniquet", authorized: ["emt","aemt","paramedic","ccp","physician"], mc: false, citation: { protocol: "T-1", anchor: "tourniquet", page: 75 } },
    { id: "txa_admin", label: "Administer TXA", authorized: ["paramedic","ccp","physician"], mc: true, citation: { protocol: "T-1", anchor: "txa", page: 76 } },
    { id: "arrest_meds", label: "Arrest medications (epi/amiodarone)", authorized: ["paramedic","ccp","physician"], mc: false, citation: { protocol: "R-1", anchor: "epinephrine-arrest", page: 30 } }
  ];

  KB.SCOPE = {
    levels: LEVELS,
    actions: ACTIONS,
    levelById: id => LEVELS.find(l => l.id === id) || null,
    actionById: id => ACTIONS.find(a => a.id === id) || null,
    rankOf: id => (LEVELS.find(l => l.id === id) || { rank: 0 }).rank
  };
})(window.KB = window.KB || {});
