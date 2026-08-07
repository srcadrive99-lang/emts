/* ============================================================
   Assistant orchestrator (RAG).
   USER WORDS → meaning → concepts → intent → case context →
   retrieval → deterministic engines → grounded, cited answer.

   Generation is deterministic (offline demo mode). If a backend
   LLM is configured it is used to phrase the same grounded
   evidence; the deterministic composer is always the fallback so
   the app stays clinically useful without connectivity.
   Every SRCA-derived claim carries a one-tap evidence deep-link.
   ============================================================ */
(function (KB) {
  "use strict";

  const CONCEPT_PATHWAY = {
    chest_pain: "C-1", cardiac_arrest: "R-1", tachycardia: "C-2", bradycardia: "C-3",
    bronchospasm: "M-3", dyspnea: "M-3", hypoxia: "M-3", anaphylaxis: "M-4",
    hypoglycemia: "M-1", ams: "M-1", seizure: "M-2", stroke: "N-1",
    hemorrhage: "T-1", trauma: "T-1", pneumothorax: "P-2", tox: "T-3",
    nausea: "M-5", pain: "G-3", airway: "P-5", iv_access: "P-4"
  };

  function ev(code, anchor, claim, label) {
    const p = KB.protoByCode(code);
    const sec = p && KB.sectionByAnchor(code, anchor);
    const page = p ? p.page : "?";
    return {
      code, anchor, page,
      protoTitle: p ? p.title : code,
      label: label || `${code} · ${p ? shortTitle(p.title) : code} · p.${page}`,
      claim: claim || (sec ? sec.h : "")
    };
  }
  function shortTitle(t) { return t.split("(")[0].split("—")[0].trim().slice(0, 26); }

  function primaryPathway(cs, retrieved) {
    for (const c of (cs.concepts || [])) if (CONCEPT_PATHWAY[c]) return CONCEPT_PATHWAY[c];
    if (retrieved && retrieved.length) return retrieved[0].u.code;
    return cs.pathway || null;
  }

  function answer(text) {
    const cs = KB.CASE.get();
    const ingest = KB.CASE.ingest(text);          // update case first
    const parsed = KB.INTENT.detect(text);
    const intents = parsed.intents;
    const { results } = KB.RETRIEVAL.retrieve(text, { caseState: KB.CASE.get(), intents, limit: 8 });
    const cs2 = KB.CASE.get();

    const blocks = [];
    const evidence = [];
    const addEv = e => { if (!evidence.some(x => x.code === e.code && x.anchor === e.anchor)) evidence.push(e); return e; };

    // deterioration banner
    if (ingest.deteriorated) {
      blocks.push({ t: "warn", h: "⚠ Deterioration detected", items: [
        "Patient state changed for the worse — reassess priorities.",
        cs2.triage ? "Previous triage level may no longer be valid — recalculate." : "Consider (re)triage."
      ]});
    }

    // choose dominant handler
    const has = i => intents.includes(i);
    const canIphrase = /\bcan i (give|do|use|administer|start|push)\b|\bam i allowed\b/i.test(text);
    let handled = false;

    if ((has("dose") || has("pediatric_dose") || has("max_dose") || has("contraindication") || has("indication")) && !parsed.med && !parsed.proc) {
      notInCPG(blocks); handled = true;
    }
    else if (canIphrase && parsed.med) { canIGive(parsed.med, cs2, blocks, addEv); handled = true; }
    else if ((has("dose") || has("pediatric_dose") || has("max_dose")) && parsed.med) { doseAnswer(parsed.med, cs2, blocks, addEv, intents); handled = true; }
    else if (has("contraindication") && parsed.med) { contraAnswer(parsed.med, cs2, blocks, addEv); handled = true; }
    else if (has("indication") && parsed.med) { indicationAnswer(parsed.med, blocks, addEv); handled = true; }
    else if (has("scope") || has("medical_control")) { scopeAnswer(parsed, cs2, blocks, addEv); handled = true; }
    else if (has("procedure") && parsed.proc) { procedureAnswer(parsed.proc, cs2, blocks, addEv); handled = true; }
    else if (has("triage") || has("why_triage")) { triageAnswer(cs2, blocks, addEv, has("why_triage")); handled = true; }
    else if (has("destination")) { destinationAnswer(cs2, blocks, addEv); handled = true; }
    else if (has("treatment_failure") || has("next_step") || has("reassess")) { nextStepAnswer(cs2, blocks, addEv, intents, results); handled = true; }
    else if (has("diagnosis")) { diagnosisAnswer(cs2, blocks, addEv, results); handled = true; }
    else if (parsed.med) { doseAnswer(parsed.med, cs2, blocks, addEv, intents); handled = true; }

    if (!handled) generalClinical(text, cs2, blocks, addEv, results, intents);

    // set pathway from best guess
    const pw = primaryPathway(cs2, results);
    if (pw) KB.CASE.setPathway(pw);

    // Always attach top retrieved evidence not already cited
    results.slice(0, 4).forEach(r => addEv(ev(r.u.code, r.u.anchor, r.u.heading || r.u.title)));

    // evidence block
    if (evidence.length) blocks.push({ t: "evidence", links: evidence });

    // provenance note if any unverified
    blocks.push({ t: "prov" });

    const suggestions = suggestFollowups(intents, parsed, cs2);
    return { user: text, blocks, evidence, intents, meta: { pathway: pw, changed: ingest.changed, deteriorated: ingest.deteriorated } };
  }

  /* ---------- handlers ---------- */
  function doseAnswer(med, cs, blocks, addEv, intents) {
    const res = KB.MEDCALC.calc(med.id, { weight: cs.weight, ageGroup: cs.ageGroup });
    const peds = res.isPeds;
    blocks.push({ t: "lead", text: `${med.generic} — ${peds ? "pediatric" : "adult"} dose` });
    if (res.needWeight) {
      blocks.push({ t: "warn", h: "Missing decisive value", items: ["Weight is required to calculate the pediatric dose. Enter it in the case or reply with the weight (e.g., “18 kg”)."] });
    } else {
      blocks.push({ t: "calc", res });
    }
    // scope for administration
    const actId = KB.SCOPE_ENGINE.actionForMed(med.id);
    if (actId) { const sc = KB.SCOPE_ENGINE.check(actId, cs.practitioner); if (sc) { blocks.push({ t: "scope", sc }); addEv(ev(sc.citation.protocol, sc.citation.anchor, "Provider authorization")); } }
    if (med.contraindications.length && !intents.includes("max_dose"))
      blocks.push({ t: "section", h: "Key contraindications", items: med.contraindications.slice(0, 4), ev1: true });
    addEv(ev(med.citation.protocol, med.citation.anchor, `${med.generic} dosing`));
  }

  function notInCPG(blocks) {
    blocks.push({ t: "lead", text: "Not specified in the SRCA CPG" });
    blocks.push({ t: "apply", text: "No matching medication or procedure is present in the loaded SRCA protocols, so I won’t state a dose, contraindication, or authorization for it. Name a drug/procedure that exists in the library, or add it via the ingestion pipeline." });
  }

  function canIGive(med, cs, blocks, addEv) {
    const role = KB.SCOPE.levelById(cs.practitioner);
    blocks.push({ t: "lead", text: `Can I give ${med.generic}? — clinically indicated vs authorized` });
    blocks.push({ t: "section", h: "Indications", items: med.indications, ev1: true });
    // patient-specific contraindications first (safety)
    const flags = patientContraFlags(med, cs);
    if (flags.length) blocks.push({ t: "warn", h: "Contraindicated in THIS patient", items: flags });
    if (med.contraindications.length) blocks.push({ t: "section", h: "Contraindications", items: med.contraindications.slice(0, 5) });
    // authorization
    const actId = KB.SCOPE_ENGINE.actionForMed(med.id);
    if (actId) {
      const sc = KB.SCOPE_ENGINE.check(actId, cs.practitioner);
      blocks.push({ t: "scope", sc, showEscalation: true });
      blocks.push({ t: "apply", text: sc.authorized
        ? (flags.length ? "Clinically it would otherwise be considered, BUT a contraindication applies to this patient — do not give."
            : "Authorized for your level" + (sc.medicalControl ? " — obtain Medical Control first." : "."))
        : `OUTSIDE your selected scope (${role ? role.short : cs.practitioner}). ${sc.escalateTo ? "Escalate to " + sc.escalateTo.name : "Consult Medical Control"}.` });
      addEv(ev(sc.citation.protocol, sc.citation.anchor, "Scope of practice"));
    }
    addEv(ev(med.citation.protocol, med.citation.anchor, `${med.generic}`));
  }

  function contraAnswer(med, cs, blocks, addEv) {
    blocks.push({ t: "lead", text: `${med.generic} — contraindications & cautions` });
    blocks.push({ t: "section", h: "Contraindications", items: med.contraindications, ev1: true });
    if (med.cautions && med.cautions.length) blocks.push({ t: "section", h: "Cautions", items: med.cautions });
    // patient-specific application
    const flags = patientContraFlags(med, cs);
    if (flags.length) blocks.push({ t: "warn", h: "Applies to THIS patient", items: flags });
    else blocks.push({ t: "apply", text: "No entered case value currently triggers a listed contraindication — reassess if data changes." });
    addEv(ev(med.citation.protocol, med.citation.anchor, "Contraindications"));
  }

  function patientContraFlags(med, cs) {
    const f = [];
    if (med.id === "ntg") {
      if (KB.TRIAGE.isNum(cs.sbp) && cs.sbp < 90) f.push(`SBP ${cs.sbp} < 90 mmHg → nitroglycerin contraindicated.`);
      if (/pde|sildenafil|tadalafil|viagra|cialis/i.test((cs.meds||[]).join(" ")+" "+(cs.log||[]).map(l=>l.text).join(" "))) f.push("PDE-5 inhibitor reported → nitroglycerin contraindicated.");
    }
    if (med.id === "aspirin" && (cs.allergies||[]).some(a=>/aspirin|asa|salicyl/i.test(a))) f.push("Aspirin allergy reported.");
    return f;
  }

  function indicationAnswer(med, blocks, addEv) {
    blocks.push({ t: "lead", text: `${med.generic} — indications` });
    blocks.push({ t: "section", h: "Indications", items: med.indications, ev1: true });
    addEv(ev(med.citation.protocol, med.citation.anchor, "Indications"));
  }

  function scopeAnswer(parsed, cs, blocks, addEv) {
    let actId = null, label = null;
    if (parsed.med) { actId = KB.SCOPE_ENGINE.actionForMed(parsed.med.id); label = parsed.med.generic; }
    else if (parsed.proc) { actId = KB.SCOPE_ENGINE.actionForProc(parsed.proc.id); label = parsed.proc.name; }
    if (!actId) {
      blocks.push({ t: "lead", text: "Scope of practice" });
      blocks.push({ t: "apply", text: "Tell me the specific medication or procedure (e.g., “Can I give adenosine?”, “Can I do needle decompression?”) and I’ll check it against your selected level." });
      return;
    }
    const sc = KB.SCOPE_ENGINE.check(actId, cs.practitioner);
    const role = KB.SCOPE.levelById(cs.practitioner);
    blocks.push({ t: "lead", text: `${label} — authorization for ${role ? role.name : cs.practitioner}` });
    blocks.push({ t: "scope", sc, showEscalation: true });
    blocks.push({ t: "apply", text: sc.authorized
      ? "Clinically indicated AND authorized for your level" + (sc.medicalControl ? " — but obtain Medical Control first." : ".")
      : `Even if clinically indicated, this is OUTSIDE your selected scope. Next permissible step: ${sc.escalateTo ? "escalate to " + sc.escalateTo.name : "consult Medical Control"}.` });
    addEv(ev(sc.citation.protocol, sc.citation.anchor, "Scope of practice"));
  }

  function procedureAnswer(proc, cs, blocks, addEv) {
    blocks.push({ t: "lead", text: proc.name });
    blocks.push({ t: "section", h: "Indications", items: proc.indications, ev1: true });
    if (proc.contraindications.length) blocks.push({ t: "section", h: "Contraindications", items: proc.contraindications });
    if (proc.equipment) blocks.push({ t: "section", h: "Equipment", items: proc.equipment });
    blocks.push({ t: "steps", h: "Steps", items: proc.steps });
    if (proc.confirmation) blocks.push({ t: "section", h: "Confirmation", items: proc.confirmation });
    if (proc.failed) blocks.push({ t: "section", h: "If it fails", items: proc.failed });
    const actId = KB.SCOPE_ENGINE.actionForProc(proc.id);
    if (actId) { const sc = KB.SCOPE_ENGINE.check(actId, cs.practitioner); if (sc) blocks.push({ t: "scope", sc }); }
    addEv(ev(proc.citation.protocol, proc.citation.anchor, proc.name));
  }

  function triageAnswer(cs, blocks, addEv, why) {
    const vars = KB.TRIAGE_ENGINE.varsFromCase(cs);
    const miss = KB.TRIAGE_ENGINE.missing(vars);
    const res = KB.TRIAGE_ENGINE.evaluate(vars);
    KB.CASE.setTriage(res);
    blocks.push({ t: "triage", res });
    if (miss.length && res.level > 1) {
      blocks.push({ t: "warn", h: "For a firmer level, I still need", items: miss.concat(["Tap TRIAGE to open the guided wizard for the exact sequence."]) });
    }
    res.decisive.forEach(d => addEv(ev(d.cite.protocol, d.cite.anchor, d.why)));
  }

  function destinationAnswer(cs, blocks, addEv) {
    blocks.push({ t: "lead", text: "Destination / bypass" });
    const p = KB.protoByCode("S-8");
    const sec = KB.sectionByAnchor("S-8", "bypass");
    blocks.push({ t: "section", h: "Criteria", items: sec.items, ev1: true });
    // tailor
    const tips = [];
    if ((cs.concepts||[]).includes("chest_pain")) tips.push("Suspected STEMI → nearest PCI-capable center; pre-notify (C-1).");
    if ((cs.concepts||[]).includes("stroke")) tips.push("Acute stroke in window → stroke-capable center (N-1).");
    if ((cs.concepts||[]).includes("trauma") || (cs.concepts||[]).includes("hemorrhage")) tips.push("Major trauma criteria → trauma center (T-1).");
    if (tips.length) blocks.push({ t: "apply", text: tips.join(" ") });
    addEv(ev("S-8", "bypass", "Bypass criteria"));
  }

  function nextStepAnswer(cs, blocks, addEv, intents, results) {
    const pw = primaryPathway(cs, results);
    const p = pw && KB.protoByCode(pw);
    if (!p) { blocks.push({ t: "lead", text: "What next?" }); blocks.push({ t: "apply", text: "No active pathway yet. Describe the chief complaint or key vitals and I’ll place the patient in the right protocol." }); return; }
    const algo = p.sections.find(s => s.type === "algo") || p.sections.find(s => s.type === "list");
    blocks.push({ t: "lead", text: `WHAT NEXT — ${p.code} ${shortTitle(p.title)}` });

    // position: which meds already given
    const given = (cs.givenMeds || []).map(g => g.name);
    if (given.length) blocks.push({ t: "apply", text: "Already given: " + given.join(", ") + "." });

    if (intents.includes("treatment_failure")) {
      const lastMed = (cs.givenMeds || [])[cs.givenMeds.length - 1];
      const items = ["Reassess ABCs, vitals, and treatment response first."];
      if (lastMed) {
        const m = KB.medById(lastMed.id);
        if (m) {
          const count = (cs.givenMeds||[]).filter(g=>g.id===m.id).length;
          if (m.maxCumulative && m.perDoseCount) {}
          items.push(`${m.generic}: check repeat interval (${m.interval || "per protocol"}) and max${m.maxCumulative ? " cumulative " + m.maxCumulative + " mg" : ""}. Given ${count}× so far.`);
          if (m.alternatives && m.alternatives.length) items.push("Alternatives/escalation: " + m.alternatives.join("; ") + ".");
        }
      }
      items.push("If refractory, follow the escalation branch of " + p.code + " and consider cross-protocol actions.");
      blocks.push({ t: "section", h: "Treatment not working — escalation", items });
    } else if (algo) {
      const steps = algo.type === "algo" ? algo.steps : algo.items;
      const next = steps.filter(st => !given.some(g => st.toLowerCase().includes(g.toLowerCase().split(" ")[0])));
      blocks.push({ t: "steps", h: "Next protocol-directed actions", items: (next.length ? next : steps).slice(0, 5) });
    }
    // scope-aware note for headline drug of pathway
    addEv(ev(p.code, algo ? algo.a : p.sections[0].a, "Next step"));
    p.related.slice(0, 2).forEach(rc => { const rp = KB.protoByCode(rc); if (rp) addEv(ev(rc, rp.sections[0].a, "Related")); });
  }

  function diagnosisAnswer(cs, blocks, addEv, results) {
    blocks.push({ t: "lead", text: "EMS working impression" });
    const concepts = (cs.concepts || []);
    if (!concepts.length) { blocks.push({ t: "apply", text: "Give me the presentation (symptoms/vitals) and I’ll frame a working impression and pathway." }); return; }
    const labels = concepts.map(c => KB.CONCEPTS[c] ? KB.CONCEPTS[c].label : c);
    blocks.push({ t: "section", h: "Suggested EMS working diagnosis (not definitive)", items: labels });
    const pw = primaryPathway(cs, results);
    if (pw) { const p = KB.protoByCode(pw); blocks.push({ t: "apply", text: `Most applicable protocol: ${p.code} — ${p.title}.` }); addEv(ev(pw, p.sections[0].a, "Applicable protocol")); }
    blocks.push({ t: "general", text: "Prehospital assessment supports a working diagnosis and protocol pathway, not a definitive diagnosis. Confirm in hospital." });
  }

  function generalClinical(text, cs, blocks, addEv, results, intents) {
    const qc = KB.RETRIEVAL.detectConcepts(text);
    const allC = [...(cs.concepts || []), ...qc];
    let pw = null;
    for (const c of allC) { if (CONCEPT_PATHWAY[c]) { pw = CONCEPT_PATHWAY[c]; break; } }
    const p = pw && KB.protoByCode(pw);
    if (p) {
      blocks.push({ t: "lead", text: `${p.code} — ${shortTitle(p.title)}` });
      const rec = p.sections.find(s => s.a === "recognition");
      if (rec) blocks.push({ t: "para", text: rec.md });
      const algo = p.sections.find(s => s.type === "algo");
      if (algo) blocks.push({ t: "steps", h: "Immediate actions", items: algo.steps.slice(0, 5) });
      addEv(ev(p.code, algo ? algo.a : p.sections[0].a, "Immediate actions"));
    } else if (results.length && qc.length > 0) {
      blocks.push({ t: "lead", text: "Most relevant guidance" });
      blocks.push({ t: "para", text: results[0].u.text.slice(0, 240) + "…" });
      addEv(ev(results[0].u.code, results[0].u.anchor, results[0].u.heading || results[0].u.title));
    } else {
      blocks.push({ t: "lead", text: "Not specified in the SRCA CPG" });
      blocks.push({ t: "apply", text: "I couldn’t match that to the loaded SRCA protocols. Rephrase with the clinical problem, a symptom, a medication, or a protocol code — or add patient details to the case." });
      return;
    }
  }

  function suggestFollowups(intents, parsed, cs) {
    const s = [];
    if (parsed.med) { s.push("Contraindications?"); s.push("Alternative?"); }
    if ((cs.concepts||[]).length) { s.push("What next?"); s.push("Triage now?"); }
    if (intents.includes("triage")) s.push("Why this level?");
    s.push("Show evidence");
    return [...new Set(s)].slice(0, 5);
  }

  KB.ASSISTANT = { answer, ev, primaryPathway };
})(window.KB = window.KB || {});
