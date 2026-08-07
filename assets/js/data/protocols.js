/* ============================================================
   Protocol library. The visible operational authority.
   Every section carries a stable `a` (anchor) used by evidence
   deep-links (/protocol/CODE#anchor) and highlighting.
   Content is structured on the SRCA CPG framework and seeded with
   standard EMS clinical content — `verified:false` marks entries
   pending validation against the official SRCA CPG v2.1.
   ============================================================ */
(function (KB) {
  "use strict";

  const GUIDELINE = {
    source_document: "SRCA Clinical Practice Guidelines of EMS",
    guideline_version: "v2.1 (framework)",
    source_url: "https://www.srca.org.sa/wp-content/uploads/2025/06/clinical-practice-guidelines-of-ems-v2-1_1.pdf",
    ingested: "framework-seed",
    verified: false
  };

  // helpers to author blocks compactly
  const t  = (a,h,md,terms)      => ({ a, h, type:"text",  md, terms });
  const L  = (a,h,items,terms)   => ({ a, h, type:"list",  items, terms });
  const W  = (a,h,items,terms)   => ({ a, h, type:"warn",  items, terms });
  const D  = (a,h,items,terms)   => ({ a, h, type:"drug",  items, terms });
  const TB = (a,h,head,rows,terms)=>({ a, h, type:"table", head, rows, terms });
  const AL = (a,h,steps,terms)   => ({ a, h, type:"algo",  steps, terms });

  const PROTOCOLS = [
    /* ---------------- GENERAL ---------------- */
    { code:"G-1", title:"General Patient Care — Primary & Secondary Survey", category:"General",
      related:["G-3","R-1","T-1"], page:12,
      sections:[
        t("primary-survey","Primary survey (C-A-B / A-B-C-D-E)",
          "Assess and treat immediate life threats in order: catastrophic hemorrhage, airway, breathing, circulation, disability, exposure. Correct each threat before moving on."),
        L("airway","Airway",
          ["Assess patency; look for obstruction, stridor, secretions.","Open airway (head-tilt/chin-lift or jaw-thrust if trauma).","Suction as needed; consider adjuncts/advanced airway per scope."],["airway","stridor","obstruction"]),
        L("breathing","Breathing",
          ["Rate, effort, symmetry, SpO2, breath sounds.","Give oxygen to maintain target saturation.","Treat life-threatening chest findings (e.g., tension pneumothorax)."],["breathing","spo2","oxygen"]),
        L("disability","Disability (neuro)",
          ["AVPU / GCS.","Pupils.","Check blood glucose in any altered patient.","Identify focal deficit (stroke)."],["gcs","avpu","neuro"]),
        t("secondary-survey","Secondary survey",
          "Focused history (SAMPLE) and head-to-toe / OPQRST as time and acuity allow. Reassess vitals and interventions frequently.")
      ]},

    { code:"G-3", title:"Pain Management", category:"General", related:["T-1"], page:19,
      sections:[
        t("pain","Assessment","Assess severity (0–10), quality, and cause. Treat reversible causes. Provide analgesia for moderate–severe pain per protocol and scope."),
        D("fentanyl","Analgesia — fentanyl", ["fentanyl"], ["pain","analgesia","fentanyl"]),
        W("cautions","Cautions", ["Monitor respirations and BP.","Have naloxone and airway equipment ready.","Reduce dose in hypotension / elderly."])
      ]},

    /* ---------------- RESUSCITATION ---------------- */
    { code:"R-1", title:"Adult Cardiac Arrest & Post-ROSC", category:"Resuscitation",
      related:["C-2","C-3","P-5","P-4"], page:28,
      sections:[
        t("recognition","Recognition","Unresponsive, not breathing normally, no pulse. Start high-quality CPR immediately and attach defibrillator."),
        AL("algorithm","Arrest algorithm",
          ["High-quality CPR: 100–120/min, depth 5–6 cm, full recoil, minimize interruptions.",
           "Attach pads; analyze rhythm.",
           "Shockable (VF/pVT): defibrillate → resume CPR 2 min → rhythm check.",
           "Give epinephrine 1 mg IV/IO every 3–5 min (immediately for non-shockable).",
           "After 3rd shock: amiodarone 300 mg IV/IO (then 150 mg).",
           "Treat reversible causes (H's & T's).",
           "Airway: BVM → supraglottic airway; continuous waveform capnography."],
          ["cpr","defibrillation","vf","pulseless"]),
        D("epinephrine-arrest","Epinephrine (arrest)", ["epi_arrest"], ["epinephrine","adrenaline","arrest"]),
        D("amiodarone","Amiodarone", ["amiodarone"], ["amiodarone","vf","refractory"]),
        L("rosc","Return of spontaneous circulation (ROSC)",
          ["Support oxygenation/ventilation (avoid hyper-oxygenation and hyperventilation).","Obtain 12-lead ECG — see P-1; if STEMI, activate per destination protocol.","Treat hypotension (fluids ± vasopressor per scope/medical control).","Target normoglycemia and normothermia; transport to appropriate center."],
          ["rosc","post arrest","post-resuscitation"])
      ]},

    /* ---------------- CARDIOLOGY ---------------- */
    { code:"C-1", title:"Chest Pain & Acute Coronary Syndrome (ACS)", category:"Cardiology",
      related:["P-1","C-2","S-8","G-3"], page:49,
      sections:[
        t("recognition","Recognition","Ischemic-type chest pain/pressure ± radiation, dyspnea, diaphoresis, nausea. Consider ACS. Treat as time-critical."),
        AL("algorithm","Immediate actions",
          ["Position of comfort; oxygen only if SpO2 below target.",
           "Acquire 12-lead ECG early (P-1); identify STEMI.",
           "Aspirin 300 mg chewed (if no contraindication).",
           "Nitroglycerin for ongoing ischemic pain IF blood pressure adequate and no contraindication.",
           "Analgesia per G-3 if pain persists.",
           "Activate STEMI/cath pathway and apply destination/bypass criteria (S-8)."],
          ["acs","stemi","chest pain","mi"]),
        D("aspirin","Aspirin", ["aspirin"], ["aspirin","antiplatelet"]),
        D("medications","Nitroglycerin", ["ntg"], ["nitroglycerin","nitro","gtn"]),
        W("nitroglycerin-contraindications","Nitroglycerin — contraindications",
          ["SBP < 90 mmHg.","PDE-5 inhibitor (sildenafil/tadalafil/vardenafil) within 24–48 h.","Right ventricular / inferior MI with hypotension.","Establish IV access before administration."],
          ["nitro contraindication","pde5","sildenafil","inferior mi","hypotension"]),
        t("stemi","STEMI pathway","≥1 mm ST elevation in ≥2 contiguous leads (per criteria) → STEMI. Minimize scene time, pre-notify and transport to PCI-capable center per S-8. Obtain right-sided leads for inferior STEMI before nitrates."),
        t("destination","Destination","Apply Hospital Bypass / destination criteria — see S-8.")
      ]},

    { code:"C-2", title:"Tachycardia (incl. SVT)", category:"Cardiology", related:["R-1","P-1"], page:55,
      sections:[
        t("recognition","Recognition","HR typically > 150 with symptoms. Determine stable vs unstable and narrow vs wide, regular vs irregular. Obtain 12-lead (P-1)."),
        AL("treatment","Treatment",
          ["Unstable (hypotension, altered mentation, ischemia, shock) → synchronized cardioversion.",
           "Stable narrow regular (SVT) → vagal maneuvers first.",
           "If refractory → adenosine 6 mg rapid IV push, then 12 mg (may repeat 12 mg).",
           "Reassess rhythm and perfusion after each step."],
          ["svt","cardioversion","vagal","adenosine"]),
        D("adenosine","Adenosine", ["adenosine"], ["adenosine","svt"]),
        W("cardioversion","Synchronized cardioversion",["Deliver synchronized shock for unstable tachycardia per protocol energy settings.","Sedate if time permits."], ["cardioversion","unstable"]),
        W("unstable","Unstable criteria",
          ["Hypotension / shock","Altered mental status","Ischemic chest pain","Acute heart failure"], ["unstable tachycardia"])
      ]},

    { code:"C-3", title:"Bradycardia", category:"Cardiology", related:["R-1"], page:60,
      sections:[
        t("recognition","Recognition","HR < 50 with signs of poor perfusion (hypotension, altered mentation, ischemia, shock)."),
        AL("treatment","Treatment",
          ["Identify and treat reversible causes.",
           "Atropine 0.5 mg IV, repeat every 3–5 min (max 3 mg).",
           "If refractory → transcutaneous pacing and/or epinephrine/dopamine infusion (advanced scope / medical control)."],
          ["bradycardia","atropine","pacing"]),
        D("atropine","Atropine", ["atropine"], ["atropine"]),
        W("pacing","Transcutaneous pacing",["Apply pacing pads; set rate and increase output to electrical then mechanical capture.","Provide analgesia/sedation as needed."], ["pacing","transcutaneous"])
      ]},

    /* ---------------- MEDICINE ---------------- */
    { code:"M-1", title:"Altered Mental Status & Hypoglycemia", category:"Medicine", related:["M-2","T-3"], page:62,
      sections:[
        t("recognition","Recognition","For any altered patient check blood glucose. Consider AEIOU-TIPS causes. Treat hypoglycemia promptly."),
        AL("treatment","Treatment",
          ["Airway/breathing support as needed.",
           "Check BGL. If low and IV access: dextrose IV.",
           "If no IV access: glucagon IM.",
           "Reassess mental status and recheck BGL.",
           "Consider naloxone if opioid toxidrome (T-3)."],
          ["hypoglycemia","glucose","altered"]),
        D("dextrose","Dextrose", ["dextrose"], ["dextrose","glucose","d10","d50"]),
        D("glucagon","Glucagon", ["glucagon"], ["glucagon"])
      ]},

    { code:"M-2", title:"Seizure", category:"Medicine", related:["M-1"], page:63,
      sections:[
        t("recognition","Recognition","Active generalized seizure or status epilepticus (≥ 5 min or recurrent without recovery). Protect from injury, position, oxygen, check BGL."),
        AL("treatment","Treatment",
          ["Protect airway; give oxygen; check and treat hypoglycemia (M-1).",
           "Active/prolonged seizure → midazolam (IM/IV/IN per protocol).",
           "Reassess; may repeat once per protocol.",
           "Monitor respirations after benzodiazepine."],
          ["seizure","status","benzodiazepine"]),
        D("midazolam","Midazolam", ["midazolam"], ["midazolam","seizure"])
      ]},

    { code:"M-3", title:"Respiratory Distress & Bronchospasm", category:"Medicine", related:["P-3","M-4","P-5"], page:65,
      sections:[
        t("recognition","Recognition","Dyspnea with wheeze / prolonged expiration (asthma, COPD). Assess SpO2, work of breathing, air entry, mental status."),
        W("severity","Severity / red flags",
          ["Silent chest or minimal air entry","Exhaustion / rising ETCO2","Cyanosis, SpO2 < 92%","Altered mental status","Impending respiratory failure"],
          ["silent chest","severe asthma","impending failure","hypoxia"]),
        AL("treatment","Treatment",
          ["Oxygen to target SpO2.",
           "Salbutamol nebulized (repeat/continuous for severe).",
           "Add ipratropium for moderate–severe.",
           "Consider CPAP if adequate drive (P-3).",
           "Severe/life-threatening → consider IM epinephrine and magnesium (escalation).",
           "Prepare for advanced airway if deteriorating (P-5)."],
          ["salbutamol","nebulizer","cpap","bronchospasm"]),
        D("salbutamol","Salbutamol", ["salbutamol"], ["salbutamol","albuterol","ventolin"]),
        D("ipratropium","Ipratropium", ["ipratropium"], ["ipratropium","atrovent"]),
        D("magnesium","Magnesium (escalation)", ["mag"], ["magnesium","severe asthma"]),
        t("escalation","Escalation","For life-threatening bronchospasm not responding to nebulizers, consider IM epinephrine and IV magnesium (medical control as required), and prepare for ventilatory support.")
      ]},

    { code:"M-4", title:"Anaphylaxis & Allergic Reaction", category:"Medicine", related:["M-3","P-5"], page:72,
      sections:[
        t("recognition","Recognition","Acute onset with skin/mucosal changes PLUS respiratory compromise and/or hypotension after likely allergen. Airway swelling and shock are life threats."),
        AL("treatment","Treatment",
          ["IM epinephrine 1:1000 immediately — repeat every 5 min PRN.",
           "High-flow oxygen; support airway (early advanced airway if swelling progressing).",
           "IV fluids for hypotension.",
           "Adjuncts: nebulized salbutamol for bronchospasm; antihistamine/steroid per protocol.",
           "Refractory shock → IV/IO epinephrine (advanced scope / medical control)."],
          ["anaphylaxis","epinephrine","allergic"]),
        D("epinephrine-im","Epinephrine IM", ["epi_im"], ["epinephrine","adrenaline","anaphylaxis"])
      ]},

    { code:"M-5", title:"Nausea & Vomiting", category:"Medicine", related:[], page:68,
      sections:[
        t("recognition","Recognition","Symptomatic nausea/vomiting. Treat underlying cause; provide antiemetic per protocol."),
        D("ondansetron","Ondansetron", ["ondansetron"], ["ondansetron","antiemetic","zofran"])
      ]},

    /* ---------------- NEUROLOGY ---------------- */
    { code:"N-1", title:"Stroke / Suspected CVA", category:"Neurology", related:["M-1","S-8"], page:70,
      sections:[
        t("recognition","Recognition","Sudden focal deficit: facial droop, arm drift, speech disturbance (FAST/positive stroke screen). Establish last-known-well time and blood glucose."),
        AL("treatment","Treatment",
          ["Support ABCs; give oxygen only if hypoxic.",
           "Check BGL — treat hypoglycemia (mimic).",
           "Perform stroke screen; note last-known-well.",
           "Minimize scene time; pre-notify and transport to stroke-capable center (S-8)."],
          ["stroke","fast","cva","last known well"])
      ]},

    /* ---------------- TRAUMA ---------------- */
    { code:"T-1", title:"Major Hemorrhage & Shock", category:"Trauma", related:["T-2","P-4","S-8"], page:74,
      sections:[
        t("recognition","Recognition","External hemorrhage or signs of shock (tachycardia, hypotension, poor perfusion, altered mentation). Control catastrophic bleeding first."),
        AL("shock","Management",
          ["Control external hemorrhage: direct pressure → tourniquet for limb bleeding → wound packing.",
           "Airway/oxygenation.",
           "Vascular access (P-4); judicious fluids to maintain perfusion (permissive hypotension in trauma per protocol).",
           "TXA for significant hemorrhage within time window (medical control as required).",
           "Rapid transport to trauma center (S-8); keep warm."],
          ["shock","hemorrhage","tourniquet","txa"]),
        W("tourniquet","Tourniquet",["Apply proximal to life-threatening limb hemorrhage.","Tighten until bleeding stops and distal pulse is lost.","Note the time of application; do not loosen."], ["tourniquet"]),
        D("txa","Tranexamic acid", ["txa"], ["txa","tranexamic"])
      ]},

    { code:"T-2", title:"Trauma Triage & High-Risk Mechanism", category:"Trauma", related:["T-1","P-2","S-8"], page:78,
      sections:[
        L("mechanism","High-risk mechanisms",
          ["High-speed MVC / ejection / death in same compartment","Fall > standard height","Penetrating injury to head/neck/torso","Pedestrian/cyclist struck","Extremes of age with significant mechanism"],
          ["mechanism","high risk","mvc","fall","penetrating"]),
        t("thoracic","Thoracic injury","Assess for tension pneumothorax (see P-2) and other chest life threats during the primary survey.")
      ]},

    { code:"T-3", title:"Toxicology / Opioid Overdose", category:"Trauma", related:["M-1"], page:80,
      sections:[
        t("recognition","Recognition","Opioid toxidrome: decreased consciousness, respiratory depression, pinpoint pupils. Support ventilation first."),
        AL("treatment","Treatment",
          ["Support ventilation with BVM — this is the priority.",
           "Naloxone titrated to adequate respirations (IV/IM/IN).",
           "Anticipate re-sedation (short half-life); reassess."],
          ["naloxone","opioid","overdose"]),
        D("naloxone","Naloxone", ["naloxone"], ["naloxone","narcan","opioid"])
      ]},

    /* ---------------- SPECIAL / DESTINATION ---------------- */
    { code:"S-8", title:"Destination & Hospital Bypass", category:"Special Care", related:["C-1","N-1","T-1"], page:100,
      sections:[
        L("bypass","Bypass / specialty destination criteria",
          ["STEMI → nearest PCI-capable center; pre-notify.","Acute stroke within window → stroke-capable center.","Major trauma meeting criteria → trauma center.","Consider transport time, patient stability, and available resources."],
          ["bypass","destination","pci","stroke center","trauma center"]),
        t("destination","Decision","Balance the specialty need against patient stability and transport time. Involve medical control where the choice is not clear-cut.")
      ]},

    /* ---------------- PROCEDURES ---------------- */
    { code:"P-1", title:"12-Lead ECG & STEMI Recognition", category:"Procedures", related:["C-1","C-2"], page:88,
      sections:[ t("ecg12","Procedure","See procedure detail. Correct lead placement is essential; obtain right-sided leads for inferior STEMI before nitrates.", ["12 lead","ecg","stemi"]) ], proc:"ecg12" },
    { code:"P-2", title:"Needle Thoracostomy", category:"Procedures", related:["T-2","M-3"], page:96,
      sections:[ t("needle-thoracostomy","Procedure","Decompress tension pneumothorax. See procedure detail for landmarks, steps, confirmation, and failed-procedure pathway.", ["needle","chest decompression","tension pneumothorax"]) ], proc:"needle-thoracostomy" },
    { code:"P-3", title:"CPAP", category:"Procedures", related:["M-3"], page:89,
      sections:[ t("cpap","Procedure","Non-invasive positive pressure for pulmonary edema / severe obstructive disease with adequate drive. See procedure detail and contraindications.", ["cpap","noninvasive"]) ], proc:"cpap" },
    { code:"P-4", title:"Vascular Access (IV / IO)", category:"Procedures", related:["T-1","R-1"], page:90,
      sections:[
        t("iv","Peripheral IV","Establish peripheral IV for medication/fluid. If two attempts fail in a critical patient, escalate to IO.", ["iv","cannula","access"]),
        t("io","Intraosseous","Rapid alternative access when IV fails or is impractical in a critically ill/injured patient. See procedure detail.", ["io","intraosseous","access"])
      ], proc:"io" },
    { code:"P-5", title:"Airway — SGA, Intubation, RSI", category:"Procedures", related:["R-1","M-3","M-4"], page:92,
      sections:[
        t("sga","Supraglottic airway","First-line advanced airway for many crews. See procedure detail and confirmation.", ["sga","igel","lma","airway"]),
        t("eti","Endotracheal intubation","Advanced scope (CCP/physician). Confirm with waveform capnography.", ["intubation","eti","tube"]),
        t("rsi","Rapid sequence intubation","Advanced scope, medical control as required.", ["rsi","rapid sequence"])
      ], proc:"sga" }
  ];

  // Attach category order + quick lookups
  KB.GUIDELINE = GUIDELINE;
  KB.PROTOCOLS = PROTOCOLS;
  KB.CATEGORIES = ["General","Resuscitation","Cardiology","Medicine","Neurology","Trauma","Special Care","Procedures"];
  KB.protoByCode = code => PROTOCOLS.find(p => p.code === code) || null;
  KB.sectionByAnchor = (code, anchor) => {
    const p = KB.protoByCode(code); if (!p) return null;
    return p.sections.find(s => s.a === anchor) || null;
  };
})(window.KB = window.KB || {});
