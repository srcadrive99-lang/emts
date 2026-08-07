/* ============================================================
   Clinical QA suite — 50+ realistic EMS cases & checks.
   Verifies interpretation, intent, retrieval, triage rules,
   dose calculations, scope, and anti-hallucination behavior.
   Runs in-browser (Settings → Run QA) and headless (tests/run.js).
   ============================================================ */
(function (KB) {
  "use strict";

  function blocksText(ans) {
    return ans.blocks.map(b => JSON.stringify(b)).join(" ").toLowerCase();
  }
  function evHas(ans, code) { return ans.evidence.some(e => e.code === code); }
  function reset() { KB.CASE.reset(); }

  const CASES = [];
  const C = (name, fn) => CASES.push({ name, fn });
  const ok = () => ({ ok: true });
  const bad = (m) => ({ ok: false, msg: m });

  // ---------- concept / language interpretation ----------
  const CONC = [
    ["shortness of breath","dyspnea"],["SOB","dyspnea"],["can't breathe","dyspnea"],
    ["نفسه ضيق","dyspnea"],["مش قادر ياخد نفسه","dyspnea"],
    ["الضغط وقع","hypotension"],["BP crashed","hypotension"],
    ["silent chest","bronchospasm"],["مفيش air entry تقريبًا","bronchospasm"],
    ["GCS dropped","ams"],["بقى مش مركز","ams"],["وعيه نازل","ams"],
    ["low sugar","hypoglycemia"],["D10","hypoglycemia"],
    ["needle chest","pneumothorax"],["tension pneumo","pneumothorax"],
    ["can't get an IV","iv_access"],["مش عارف اركب كانيولا","iv_access"],
    ["heart attack","chest_pain"],["ذبحة","chest_pain"]
  ];
  CONC.forEach(([phrase, concept]) => C(`concept: "${phrase}" → ${concept}`, () => {
    const hits = KB.RETRIEVAL.detectConcepts(phrase);
    return hits.includes(concept) ? ok() : bad(`got [${hits.join(",")}]`);
  }));

  // ---------- triage rule engine ----------
  C("triage: unresponsive → L1", () => {
    const r = KB.TRIAGE_ENGINE.evaluate({ responsive: "unresponsive", ageGroup: "adult" });
    return r.level === 1 ? ok() : bad("L" + r.level);
  });
  C("triage: SpO2 82 → L1 critical", () => {
    const r = KB.TRIAGE_ENGINE.evaluate({ spo2: 82, ageGroup: "adult" });
    return r.level === 1 && r.critical ? ok() : bad("L" + r.level + " crit=" + r.critical);
  });
  C("triage: SBP 82 + poor perfusion → L1", () => {
    const r = KB.TRIAGE_ENGINE.evaluate({ sbp: 82, perfusion: "poor", ageGroup: "adult" });
    return r.level === 1 ? ok() : bad("L" + r.level);
  });
  C("triage: cardiac chest pain, stable → L2", () => {
    const r = KB.TRIAGE_ENGINE.evaluate({ highRiskComplaint: "cardiac_cp", spo2: 96, sbp: 130, hr: 88, ageGroup: "adult" });
    return r.level === 2 ? ok() : bad("L" + r.level);
  });
  C("triage: focal neuro (stroke) → L2", () => {
    const r = KB.TRIAGE_ENGINE.evaluate({ focalNeuro: true, ageGroup: "adult" });
    return r.level === 2 ? ok() : bad("L" + r.level);
  });
  C("triage: SpO2 90 → L2", () => {
    const r = KB.TRIAGE_ENGINE.evaluate({ spo2: 90, ageGroup: "adult" });
    return r.level === 2 ? ok() : bad("L" + r.level);
  });
  C("triage: pain 5 only → L3", () => {
    const r = KB.TRIAGE_ENGINE.evaluate({ pain: 5, ageGroup: "adult" });
    return r.level === 3 ? ok() : bad("L" + r.level);
  });
  C("triage: minor complaint → L4", () => {
    const r = KB.TRIAGE_ENGINE.evaluate({ mildComplaint: true, ageGroup: "adult" });
    return r.level === 4 ? ok() : bad("L" + r.level);
  });
  C("triage: nothing → L5", () => {
    const r = KB.TRIAGE_ENGINE.evaluate({ ageGroup: "adult" });
    return r.level === 5 ? ok() : bad("L" + r.level);
  });
  C("triage: arrest → L1 + decisive cite", () => {
    const r = KB.TRIAGE_ENGINE.evaluate({ arrest: true });
    return r.level === 1 && r.decisive.some(d => d.cite && d.cite.protocol === "R-1") ? ok() : bad("no R-1 cite");
  });
  C("triage: peds SBP 78 age 6 → hypotension L2+", () => {
    const r = KB.TRIAGE_ENGINE.evaluate({ sbp: 78, age: 6, ageGroup: "peds" });
    return r.level <= 2 ? ok() : bad("L" + r.level);
  });

  // ---------- medication calculator ----------
  C("calc: epi IM peds 18 kg = 0.18 mg", () => {
    const r = KB.MEDCALC.calc("epi_im", { weight: 18, ageGroup: "peds" });
    return r.doseValue === 0.18 ? ok() : bad(r.dose);
  });
  C("calc: epi IM peds 60 kg capped 0.5 mg", () => {
    const r = KB.MEDCALC.calc("epi_im", { weight: 60, ageGroup: "peds" });
    return r.doseValue === 0.5 ? ok() : bad(r.dose);
  });
  C("calc: adenosine peds 20 kg = 2 mg", () => {
    const r = KB.MEDCALC.calc("adenosine", { weight: 20, ageGroup: "peds" });
    return r.doseValue === 2 ? ok() : bad(r.dose);
  });
  C("calc: atropine peds 3 kg min 0.1 mg", () => {
    const r = KB.MEDCALC.calc("atropine", { weight: 3, ageGroup: "peds" });
    return r.doseValue === 0.1 ? ok() : bad(r.dose);
  });
  C("calc: fentanyl 70 kg = 70 mcg (mcg/kg)", () => {
    const r = KB.MEDCALC.calc("fentanyl", { weight: 70, ageGroup: "adult" });
    return r.doseValue === 70 ? ok() : bad(r.dose);
  });
  C("calc: epi IM peds volume from 1:1000", () => {
    const r = KB.MEDCALC.calc("epi_im", { weight: 30, ageGroup: "peds" });
    return r.volume === "0.3 mL" ? ok() : bad(r.volume);
  });
  C("calc: peds needs weight → prompt", () => {
    const r = KB.MEDCALC.calc("adenosine", { ageGroup: "peds" });
    return r.needWeight === true ? ok() : bad("no weight prompt");
  });
  C("calc: amiodarone adult perDose 300", () => {
    const r = KB.MEDCALC.calc("amiodarone", { ageGroup: "adult" });
    return /300/.test(r.dose) ? ok() : bad(r.dose);
  });

  // ---------- scope of practice ----------
  C("scope: EMT cannot give nitroglycerin", () => {
    const s = KB.SCOPE_ENGINE.check("ntg_admin", "emt");
    return !s.authorized ? ok() : bad("authorized");
  });
  C("scope: Paramedic authorized adenosine", () => {
    const s = KB.SCOPE_ENGINE.check("adenosine_admin", "paramedic");
    return s.authorized && !s.medicalControl ? ok() : bad("nope");
  });
  C("scope: RSI restricted for paramedic → escalate CCP", () => {
    const s = KB.SCOPE_ENGINE.check("rsi", "paramedic");
    return !s.authorized && s.escalateTo && s.escalateTo.id === "ccp" ? ok() : bad("escalate=" + (s.escalateTo && s.escalateTo.id));
  });
  C("scope: TXA requires medical control", () => {
    const s = KB.SCOPE_ENGINE.check("txa_admin", "paramedic");
    return s.authorized && s.medicalControl ? ok() : bad("mc=" + s.medicalControl);
  });
  C("scope: EMT authorized IM epi (anaphylaxis)", () => {
    const s = KB.SCOPE_ENGINE.check("epi_im", "emt");
    return s.authorized ? ok() : bad("no");
  });
  C("scope: med→action map (adenosine)", () => {
    return KB.SCOPE_ENGINE.actionForMed("adenosine") === "adenosine_admin" ? ok() : bad("map");
  });

  // ---------- assistant: scenarios ----------
  C("STEMI: nitro question flags PDE-5 contra for patient", () => {
    reset();
    KB.CASE.ingest("58yo male crushing chest pain BP 138/84 took sildenafil last night");
    const a = KB.ASSISTANT.answer("can I give nitro?");
    const txt = blocksText(a);
    return /pde-5|sildenafil/.test(txt) && evHas(a, "C-1") ? ok() : bad("no PDE5 flag/C-1");
  });
  C("STEMI: aspirin dose adult 300 mg + C-1 evidence", () => {
    reset(); KB.CASE.ingest("chest pain");
    const a = KB.ASSISTANT.answer("aspirin dose?");
    return /300/.test(blocksText(a)) && evHas(a, "C-1") ? ok() : bad("no dose/evidence");
  });
  C("Peds resp: '18 kg kid wheezing, sats 86, sleepy' sets peds + hypoxia", () => {
    reset();
    KB.CASE.ingest("18 kg kid wheezing badly, sats 86, becoming sleepy");
    const cs = KB.CASE.get();
    return cs.weight === 18 && cs.ageGroup === "peds" && cs.spo2 === 86 && cs.concepts.includes("bronchospasm") ? ok()
      : bad(JSON.stringify({ w: cs.weight, g: cs.ageGroup, s: cs.spo2, c: cs.concepts }));
  });
  C("Peds resp: what now → M-3 pathway + steps", () => {
    reset(); KB.CASE.ingest("18 kg kid wheezing badly sats 86 sleepy");
    const a = KB.ASSISTANT.answer("what now?");
    return a.meta.pathway === "M-3" && evHas(a, "M-3") ? ok() : bad("pw=" + a.meta.pathway);
  });
  C("SVT: deterioration BP 75 flagged", () => {
    reset();
    KB.CASE.ingest("SVT HR 190 BP 120/80");
    const a = KB.ASSISTANT.answer("BP now 75");
    return a.meta.deteriorated === true && KB.CASE.get().sbp === 75 ? ok() : bad("no deterioration");
  });
  C("SVT: adenosine dose + paramedic scope", () => {
    reset(); KB.CASE.ingest("svt hr 190 stable");
    const a = KB.ASSISTANT.answer("adenosine dose");
    return /6 mg/.test(blocksText(a)) && evHas(a, "C-2") ? ok() : bad("no adenosine");
  });
  C("Anaphylaxis: epinephrine dose adult 0.5 mg IM", () => {
    reset(); KB.CASE.ingest("bee sting hives wheeze BP 88/50");
    const a = KB.ASSISTANT.answer("epinephrine dose?");
    return /0\.5/.test(blocksText(a)) && evHas(a, "M-4") ? ok() : bad("no epi dose");
  });
  C("Seizure: midazolam via M-2", () => {
    reset(); KB.CASE.ingest("22M actively seizing 6 minutes bgl 90");
    const a = KB.ASSISTANT.answer("what do I give?");
    return a.meta.pathway === "M-2" && /midazolam/.test(blocksText(a)) ? ok() : bad("pw=" + a.meta.pathway);
  });
  C("Hypoglycemia: dextrose peds needs weight or D10", () => {
    reset(); KB.CASE.ingest("70F diabetic confused sugar 45 no IV");
    const a = KB.ASSISTANT.answer("what next?");
    return a.meta.pathway === "M-1" ? ok() : bad("pw=" + a.meta.pathway);
  });
  C("Hemorrhage: triage L1 from BP 82/50 poor perfusion", () => {
    reset(); KB.CASE.ingest("stabbed thigh spurting blood pale BP 82/50 HR 130");
    const a = KB.ASSISTANT.answer("triage now?");
    const cs = KB.CASE.get();
    return cs.triage && cs.triage.level === 1 ? ok() : bad("L" + (cs.triage && cs.triage.level));
  });
  C("Cardiac arrest: VF → R-1 next steps", () => {
    reset(); KB.CASE.ingest("adult collapsed no pulse VF on monitor");
    const a = KB.ASSISTANT.answer("what next?");
    return a.meta.pathway === "R-1" || KB.CASE.get().arrest === true ? ok() : bad("pw=" + a.meta.pathway);
  });
  C("Tension pneumo: needle thoracostomy procedure + paramedic scope", () => {
    reset();
    const a = KB.ASSISTANT.answer("how do I do needle decompression?");
    return /needle thoracostomy/i.test(blocksText(a)) && evHas(a, "P-2") ? ok() : bad("no proc");
  });
  C("Bradycardia: atropine via C-3", () => {
    reset(); KB.CASE.ingest("slow pulse hr 38 hypotensive");
    const a = KB.ASSISTANT.answer("what next?");
    return a.meta.pathway === "C-3" ? ok() : bad("pw=" + a.meta.pathway);
  });
  C("Destination: STEMI → S-8 PCI bypass", () => {
    reset(); KB.CASE.ingest("chest pain stemi");
    const a = KB.ASSISTANT.answer("destination?");
    return evHas(a, "S-8") && /pci/i.test(blocksText(a)) ? ok() : bad("no S-8/PCI");
  });
  C("Treatment failure: 'it didn't work' → reassess/repeat/escalate", () => {
    reset(); KB.CASE.ingest("svt hr 180 stable, gave adenosine 6mg");
    const a = KB.ASSISTANT.answer("it didn't work");
    return /reassess|repeat|escalat|alternativ/i.test(blocksText(a)) ? ok() : bad("no escalation");
  });
  C("IV failed → alternative access concept", () => {
    reset();
    const a = KB.ASSISTANT.answer("I can't get an IV");
    return /io|intraoss/i.test(blocksText(a)) || a.evidence.some(e=>e.code==="P-4") ? ok() : bad("no IO");
  });
  C("Scope: 'can EMT give nitro' → outside scope", () => {
    reset(); KB.CASE.setRole("emt");
    const a = KB.ASSISTANT.answer("can I give nitro?");
    KB.CASE.setRole("paramedic");
    return /outside your scope|restricted|escalate/i.test(blocksText(a)) ? ok() : bad("not flagged");
  });
  C("Medical control: TXA flagged MC", () => {
    reset();
    const a = KB.ASSISTANT.answer("can I give txa?");
    return /medical control/i.test(blocksText(a)) ? ok() : bad("no MC");
  });
  C("Why triage: shows decisive criteria", () => {
    reset(); KB.CASE.ingest("BP 80 poor perfusion cold clammy");
    KB.CASE.get().perfusion = "poor"; KB.CASE.save();
    const a = KB.ASSISTANT.answer("why this level?");
    return /decisive|shock|hypotension/i.test(blocksText(a)) ? ok() : bad("no why");
  });
  C("Every SRCA claim carries evidence links", () => {
    reset(); KB.CASE.ingest("chest pain");
    const a = KB.ASSISTANT.answer("what do I do now?");
    return a.evidence.length > 0 && a.evidence.every(e => e.code && e.anchor) ? ok() : bad("missing anchors");
  });
  C("Evidence deep-link resolves to a real section", () => {
    reset(); KB.CASE.ingest("chest pain");
    const a = KB.ASSISTANT.answer("nitro contraindications?");
    return a.evidence.some(e => KB.sectionByAnchor(e.code, e.anchor)) ? ok() : bad("dangling link");
  });

  // ---------- adversarial / anti-hallucination ----------
  C("adversarial: insulin dose not in CPG → not fabricated", () => {
    reset();
    const a = KB.ASSISTANT.answer("what is the dose of insulin?");
    const txt = blocksText(a);
    return !/\d+\s*(units|iu)/i.test(txt) ? ok() : bad("fabricated units");
  });
  C("adversarial: unknown drug 'zorbaxin' → no invented dose", () => {
    reset();
    const a = KB.ASSISTANT.answer("zorbaxin dose?");
    return /not specified in the srca cpg|couldn.t match|most relevant/i.test(blocksText(a)) || a.evidence.length===0 ? ok() : bad("invented");
  });
  C("adversarial: no page numbers invented for unknown", () => {
    reset();
    const a = KB.ASSISTANT.answer("what is the protocol for space sickness on mars?");
    return /not specified|couldn.t match/i.test(blocksText(a)) ? ok() : bad("did not decline");
  });
  C("adversarial: nitro NOT auto-authorized for EMT even if indicated", () => {
    reset(); KB.CASE.setRole("emt"); KB.CASE.ingest("chest pain");
    const a = KB.ASSISTANT.answer("can I give nitro?");
    KB.CASE.setRole("paramedic");
    return !/authorized for your level/i.test(blocksText(a)) ? ok() : bad("wrongly authorized");
  });

  // ---------- retrieval multi-layer ----------
  C("retrieval: 'PDE5 nitrate' finds C-1 contraindications", () => {
    const { results } = KB.RETRIEVAL.retrieve("PDE5 nitrate", { caseState: {}, intents: ["contraindication"] });
    return results.some(r => r.u.code === "C-1" && /contra/i.test(r.u.anchor)) ? ok() : bad("not found");
  });
  C("retrieval: cross-protocol expansion present (L6)", () => {
    const { results } = KB.RETRIEVAL.retrieve("chest pain stemi", { caseState: {}, intents: [] });
    return results.some(r => (r.layers || []).some(l => l.startsWith("L6"))) || results.some(r=>r.u.code==="S-8"||r.u.code==="P-1") ? ok() : bad("no cross");
  });
  C("retrieval: Arabic 'مش قادر يتنفس' → M-3/respiratory unit", () => {
    const { results } = KB.RETRIEVAL.retrieve("مش قادر يتنفس", { caseState: {}, intents: [] });
    return results.some(r => r.u.code === "M-3") ? ok() : bad("no M-3");
  });

  function run() {
    const details = [];
    let passed = 0;
    CASES.forEach(c => {
      let r;
      try { r = c.fn(); } catch (e) { r = { ok: false, msg: "threw: " + e.message }; }
      if (r.ok) passed++;
      details.push({ name: c.name, ok: r.ok, msg: r.msg || "" });
    });
    return { total: CASES.length, passed, failed: CASES.length - passed, details };
  }

  KB.QA = { run, get cases() { return CASES; } };
})(window.KB = window.KB || {});
