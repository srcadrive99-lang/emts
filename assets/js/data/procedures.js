/* ============================================================
   Procedure / skills reference. Each maps to a scope action id.
   ============================================================ */
(function (KB) {
  "use strict";

  const PROCEDURES = [
    {
      id: "needle-thoracostomy", name: "Needle thoracostomy (chest decompression)",
      actionId: "needle_thora", protocol: "P-2",
      indications: ["Tension pneumothorax: severe respiratory distress + hypotension + absent breath sounds one side ± tracheal deviation / distended neck veins"],
      contraindications: ["Simple pneumothorax without tension physiology"],
      equipment: ["14–16G ≥ 5 cm catheter","Antiseptic","Flutter valve/dressing"],
      steps: [
        "Identify landmark: 2nd intercostal space mid-clavicular line OR 4th–5th ICS anterior-axillary line (per protocol).",
        "Prep skin with antiseptic.",
        "Insert catheter just above the rib to avoid the neurovascular bundle.",
        "Listen/feel for rush of air; advance catheter, withdraw needle.",
        "Secure catheter and apply flutter valve/dressing."
      ],
      confirmation: ["Improved ventilation/compliance","Rising SpO2","Improving hemodynamics"],
      complications: ["Failure/kink","Bleeding","Lung laceration","Catheter occlusion — may need repeat"],
      failed: ["Repeat on same side / consider second site","Escalate to finger thoracostomy (advanced scope) per protocol"],
      citation: { protocol: "P-2", anchor: "needle-thoracostomy", page: 96 }, verified: false
    },
    {
      id: "cpap", name: "CPAP (Continuous Positive Airway Pressure)",
      actionId: "cpap", protocol: "P-3",
      indications: ["Cardiogenic pulmonary edema","Severe COPD/asthma exacerbation with adequate respiratory drive"],
      contraindications: ["Apnea / inadequate respiratory drive","Reduced GCS / unable to protect airway","Vomiting","Facial trauma","Hypotension (relative)","Pneumothorax"],
      equipment: ["CPAP device + mask","O2 source","Continuous SpO2/ETCO2"],
      steps: [
        "Explain to patient and coach.",
        "Start at low pressure (e.g., 5 cmH2O) and titrate per protocol.",
        "Ensure mask seal; monitor SpO2, ETCO2, BP, work of breathing.",
        "Reassess frequently for improvement or deterioration."
      ],
      confirmation: ["Reduced work of breathing","Improved SpO2/ETCO2"],
      complications: ["Hypotension","Gastric distension","Barotrauma","Intolerance"],
      failed: ["Consider medication escalation","Prepare for advanced airway if deteriorating / GCS falling"],
      citation: { protocol: "P-3", anchor: "cpap", page: 89 }, verified: false
    },
    {
      id: "ecg12", name: "12-lead ECG acquisition & STEMI recognition",
      actionId: "ecg12", protocol: "P-1",
      indications: ["Chest pain / suspected ACS","Arrhythmia","Syncope","Any concern for cardiac ischemia"],
      contraindications: ["None — do not delay time-critical care"],
      equipment: ["12-lead monitor","Electrodes"],
      steps: [
        "Place limb and precordial leads correctly (V1–V6).",
        "Minimize artifact; acquire tracing.",
        "Interpret for STEMI (≥1 mm ST elevation in ≥2 contiguous leads, per criteria).",
        "If inferior STEMI, obtain right-sided leads (V4R) to assess RV involvement (affects nitrate use).",
        "Transmit / activate cath lab per destination protocol."
      ],
      confirmation: ["Clear tracing, correct lead placement"],
      complications: ["Misplaced leads → misdiagnosis"],
      failed: ["Repeat acquisition, serial ECGs if evolving"],
      citation: { protocol: "P-1", anchor: "ecg12", page: 88 }, verified: false
    },
    {
      id: "io", name: "Intraosseous (IO) access",
      actionId: "io_access", protocol: "P-4",
      indications: ["Failed/urgent vascular access in critically ill/injured patient"],
      contraindications: ["Fracture in target bone","Infection at site","Prior IO/orthopedic hardware in bone","Inability to locate landmarks"],
      equipment: ["IO driver + needle set","Antiseptic","Flush","Pressure bag"],
      steps: [
        "Select site (proximal tibia typical).",
        "Prep skin; insert IO needle perpendicular until 'give'.",
        "Confirm placement (stable needle, aspirate/flush without extravasation).",
        "Give lidocaine for pain if conscious (per protocol), then flush.",
        "Connect and pressure-infuse."
      ],
      confirmation: ["Needle stands unsupported","Flushes without swelling"],
      complications: ["Extravasation","Compartment syndrome","Dislodgement"],
      failed: ["Try alternate site / opposite limb"],
      citation: { protocol: "P-4", anchor: "io", page: 91 }, verified: false
    },
    {
      id: "sga", name: "Supraglottic airway (SGA / i-gel) insertion",
      actionId: "sga", protocol: "P-5",
      indications: ["Unconscious patient without gag needing airway control","Failed BVM ventilation","Cardiac arrest airway"],
      contraindications: ["Intact gag reflex","Caustic ingestion","Upper airway obstruction (relative)"],
      equipment: ["Size-selected SGA","Lubricant","Capnography","Suction"],
      steps: [
        "Select size by weight.",
        "Pre-oxygenate; position airway.",
        "Insert per device technique until seated.",
        "Confirm with waveform capnography and chest rise; secure."
      ],
      confirmation: ["Waveform ETCO2","Bilateral chest rise / breath sounds","No epigastric sounds"],
      complications: ["Malposition","Aspiration","Laryngospasm"],
      failed: ["Reposition / resize","Revert to BVM","Escalate to intubation (CCP/physician scope) per protocol"],
      citation: { protocol: "P-5", anchor: "sga", page: 92 }, verified: false
    }
  ];

  KB.PROCEDURES = PROCEDURES;
  KB.procById = id => PROCEDURES.find(p => p.id === id) || null;
})(window.KB = window.KB || {});
