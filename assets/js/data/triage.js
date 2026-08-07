/* ============================================================
   Triage framework — deterministic acuity rules + wizard.
   FRAMEWORK IS CONFIGURABLE: replace rule thresholds and the
   wizard sequence with the official SRCA (or explicitly supplied
   official) triage guideline on ingestion. Version is tracked so
   an official triage source can be dropped in without a rebuild.

   The AI interprets language and extracts variables; THIS engine
   (triageEngine.js) makes the final categorical determination.
   ============================================================ */
(function (KB) {
  "use strict";

  const FRAMEWORK = {
    name: "EMS 5-Level Acuity (framework)",
    version: "framework-0.1",
    source: "Structured on SRCA CPG severity/triage principles — thresholds are placeholders pending validation against the official SRCA triage source.",
    verified: false,
    levels: [
      { level: 1, name: "Immediate / Resuscitation", cls: "lvl1", urgency: "Life threat — immediate intervention" },
      { level: 2, name: "Emergent", cls: "lvl2", urgency: "High risk — rapid assessment & treatment" },
      { level: 3, name: "Urgent", cls: "lvl3", urgency: "Stable but needs timely care" },
      { level: 4, name: "Less urgent", cls: "lvl4", urgency: "Lower acuity" },
      { level: 5, name: "Non-urgent", cls: "lvl5", urgency: "Minor" }
    ]
  };

  // Ordered rules, most critical first. First matching level wins as a
  // *floor* (engine keeps the most acute matched rule). `crit:true` marks a
  // criterion that alone determines high acuity.
  const RULES = [
    { id: "arrest", level: 1, crit: true, why: "Cardiac/respiratory arrest",
      when: v => v.arrest === true,
      cite: { protocol: "R-1", anchor: "recognition", page: 28 } },
    { id: "unresponsive", level: 1, crit: true, why: "Unresponsive (AVPU = U) / GCS ≤ 8",
      when: v => v.responsive === "unresponsive" || (isNum(v.gcs) && v.gcs <= 8),
      cite: { protocol: "G-1", anchor: "primary-survey", page: 12 } },
    { id: "airway", level: 1, crit: true, why: "Airway compromise / threat",
      when: v => v.airwayThreat === true,
      cite: { protocol: "G-1", anchor: "airway", page: 12 } },
    { id: "severe_hypoxia", level: 1, crit: true, why: "Severe hypoxia (SpO2 < 85%)",
      when: v => isNum(v.spo2) && v.spo2 < 85,
      cite: { protocol: "M-3", anchor: "severity", page: 65 } },
    { id: "silent_chest", level: 1, crit: true, why: "Silent chest / impending respiratory failure",
      when: v => v.silentChest === true,
      cite: { protocol: "M-3", anchor: "severity", page: 65 } },
    { id: "major_hemorrhage", level: 1, crit: true, why: "Uncontrolled major hemorrhage",
      when: v => v.majorHemorrhage === true,
      cite: { protocol: "T-1", anchor: "recognition", page: 74 } },
    { id: "shock_severe", level: 1, crit: true, why: "Shock — SBP low with poor perfusion",
      when: v => (isNum(v.sbp) && v.sbp < shockSBP(v)) && v.perfusion === "poor",
      cite: { protocol: "T-1", anchor: "shock", page: 74 } },
    { id: "status_seizure", level: 1, crit: true, why: "Active / status seizure",
      when: v => v.seizing === true,
      cite: { protocol: "M-2", anchor: "recognition", page: 63 } },
    { id: "immediate_intervention", level: 1, crit: true, why: "Immediate life-saving intervention required",
      when: v => v.immediateIntervention === true,
      cite: { protocol: "G-1", anchor: "primary-survey", page: 12 } },

    { id: "mod_hypoxia", level: 2, why: "Hypoxia (SpO2 85–91%)",
      when: v => isNum(v.spo2) && v.spo2 >= 85 && v.spo2 <= 91,
      cite: { protocol: "M-3", anchor: "severity", page: 65 } },
    { id: "severe_distress", level: 2, why: "Severe respiratory distress",
      when: v => v.severeRespDistress === true,
      cite: { protocol: "M-3", anchor: "severity", page: 65 } },
    { id: "gcs_mid", level: 2, why: "Reduced consciousness (GCS 9–13)",
      when: v => isNum(v.gcs) && v.gcs >= 9 && v.gcs <= 13,
      cite: { protocol: "G-1", anchor: "disability", page: 13 } },
    { id: "cardiac_cp", level: 2, why: "High-risk cardiac-sounding chest pain",
      when: v => v.highRiskComplaint === "cardiac_cp",
      cite: { protocol: "C-1", anchor: "recognition", page: 49 } },
    { id: "stroke", level: 2, why: "Acute focal neuro deficit / stroke signs",
      when: v => v.focalNeuro === true,
      cite: { protocol: "N-1", anchor: "recognition", page: 70 } },
    { id: "hypotension_borderline", level: 2, why: "Hypotension (SBP below age threshold)",
      when: v => isNum(v.sbp) && v.sbp < shockSBP(v),
      cite: { protocol: "T-1", anchor: "shock", page: 74 } },
    { id: "extreme_hr", level: 2, why: "Extreme heart rate (very fast / very slow)",
      when: v => isNum(v.hr) && (v.hr > 150 || v.hr < 40),
      cite: { protocol: "C-2", anchor: "recognition", page: 55 } },
    { id: "severe_pain", level: 2, why: "Severe pain (8–10/10)",
      when: v => isNum(v.pain) && v.pain >= 8,
      cite: { protocol: "G-3", anchor: "pain", page: 19 } },
    { id: "highrisk_mech", level: 2, why: "High-risk mechanism of injury",
      when: v => v.highRiskMechanism === true,
      cite: { protocol: "T-2", anchor: "mechanism", page: 78 } },

    { id: "moderate", level: 3, why: "Moderate symptoms / mildly abnormal vitals",
      when: v => (isNum(v.pain) && v.pain >= 4 && v.pain <= 7) ||
                 (isNum(v.spo2) && v.spo2 >= 92 && v.spo2 <= 93) ||
                 (isNum(v.hr) && (v.hr > 120 || v.hr < 50)) ||
                 v.moderateComplaint === true,
      cite: { protocol: "G-1", anchor: "secondary-survey", page: 14 } },

    { id: "mild", level: 4, why: "Mild symptoms, stable vitals",
      when: v => (isNum(v.pain) && v.pain >= 1 && v.pain <= 3) || v.mildComplaint === true,
      cite: { protocol: "G-1", anchor: "secondary-survey", page: 14 } }
  ];

  function isNum(x) { return typeof x === "number" && !isNaN(x); }
  // Age-adjusted hypotension threshold (placeholder — validate with official source)
  function shockSBP(v) {
    if (v.ageGroup === "infant") return 70;
    if (v.ageGroup === "peds") {
      if (isNum(v.age)) return 70 + 2 * v.age; // rough peds floor
      return 80;
    }
    return 90; // adult
  }

  // ---- Guided wizard: branching steps ----
  // Each step: id, title, help, kind (choice|number|multi), options[], key(s),
  // showIf(vars) optional. Options may set several vars via `set`.
  const WIZARD = [
    { id: "age", title: "Age group", kind: "choice", key: "ageGroup",
      options: [
        { label: "Adult (≥ 14 y)", set: { ageGroup: "adult" } },
        { label: "Child (1–13 y)", set: { ageGroup: "peds" } },
        { label: "Infant (< 1 y)", set: { ageGroup: "infant" } }
      ] },
    { id: "arrest", title: "Is the patient in cardiac/respiratory arrest?", kind: "choice",
      options: [
        { label: "Yes — no pulse / not breathing", set: { arrest: true }, critical: true },
        { label: "No", set: { arrest: false } }
      ] },
    { id: "responsive", title: "Responsiveness (AVPU)", kind: "choice", key: "responsive",
      showIf: v => !v.arrest,
      options: [
        { label: "Alert", set: { responsive: "alert" } },
        { label: "Responds to Voice", set: { responsive: "voice" } },
        { label: "Responds to Pain", set: { responsive: "pain" } },
        { label: "Unresponsive", set: { responsive: "unresponsive" }, critical: true }
      ] },
    { id: "airway", title: "Airway", kind: "choice", showIf: v => !v.arrest,
      options: [
        { label: "Patent / self-maintained", set: { airwayThreat: false } },
        { label: "Compromised / at risk (stridor, obstruction, can't protect)", set: { airwayThreat: true }, critical: true }
      ] },
    { id: "breathing", title: "Work of breathing", kind: "choice", showIf: v => !v.arrest,
      options: [
        { label: "Normal", set: { severeRespDistress: false, silentChest: false } },
        { label: "Mild–moderate distress", set: { severeRespDistress: false } },
        { label: "Severe distress", set: { severeRespDistress: true } },
        { label: "Silent chest / exhausted / impending failure", set: { silentChest: true, severeRespDistress: true }, critical: true }
      ] },
    { id: "spo2", title: "SpO₂ (%) — leave blank if unknown", kind: "number", key: "spo2",
      showIf: v => !v.arrest, min: 40, max: 100 },
    { id: "hemorrhage", title: "Major external hemorrhage?", kind: "choice", showIf: v => !v.arrest,
      options: [
        { label: "None / controlled", set: { majorHemorrhage: false } },
        { label: "Uncontrolled major bleeding", set: { majorHemorrhage: true }, critical: true }
      ] },
    { id: "sbp", title: "Systolic BP (mmHg) — blank if unknown", kind: "number", key: "sbp",
      showIf: v => !v.arrest, min: 30, max: 300 },
    { id: "perfusion", title: "Perfusion", kind: "choice", showIf: v => !v.arrest && (v.sbp === undefined || v.sbp < 110),
      options: [
        { label: "Warm, well perfused", set: { perfusion: "normal" } },
        { label: "Cold / clammy / mottled / delayed cap refill", set: { perfusion: "poor" } }
      ] },
    { id: "hr", title: "Heart rate (bpm) — blank if unknown", kind: "number", key: "hr",
      showIf: v => !v.arrest, min: 10, max: 300 },
    { id: "gcs", title: "GCS — blank if unknown", kind: "number", key: "gcs",
      showIf: v => !v.arrest && v.responsive !== "unresponsive", min: 3, max: 15 },
    { id: "neuro", title: "Acute focal neuro deficit (facial droop, unilateral weakness, slurred speech)?",
      kind: "choice", showIf: v => !v.arrest,
      options: [
        { label: "No", set: { focalNeuro: false } },
        { label: "Yes — stroke signs", set: { focalNeuro: true } }
      ] },
    { id: "seizing", title: "Actively seizing / prolonged (status) seizure?", kind: "choice", showIf: v => !v.arrest,
      options: [
        { label: "No", set: { seizing: false } },
        { label: "Yes — active/prolonged", set: { seizing: true }, critical: true }
      ] },
    { id: "pain", title: "Pain score (0–10) — blank if none/unknown", kind: "number", key: "pain",
      showIf: v => !v.arrest, min: 0, max: 10 },
    { id: "complaint", title: "Dominant high-risk complaint", kind: "choice", showIf: v => !v.arrest,
      options: [
        { label: "Cardiac-sounding chest pain", set: { highRiskComplaint: "cardiac_cp" } },
        { label: "High-risk injury mechanism", set: { highRiskMechanism: true } },
        { label: "Moderate illness/injury", set: { moderateComplaint: true } },
        { label: "Minor complaint", set: { mildComplaint: true } },
        { label: "None of these", set: {} }
      ] }
  ];

  KB.TRIAGE = { FRAMEWORK, RULES, WIZARD, shockSBP, isNum };
})(window.KB = window.KB || {});
