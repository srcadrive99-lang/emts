/* ============================================================
   Deterministic triage engine. AI interprets → THIS decides.
   Evaluates ordered rules against extracted variables and
   returns the most acute matched level with the decisive-criteria
   chain and source citations.
   ============================================================ */
(function (KB) {
  "use strict";

  // Build the variable vector the rules expect from a case-state object
  function varsFromCase(cs) {
    return {
      ageGroup: cs.ageGroup, age: cs.age,
      arrest: cs.arrest === true,
      responsive: cs.responsive,
      gcs: cs.gcs, airwayThreat: cs.airwayThreat === true,
      spo2: cs.spo2, severeRespDistress: cs.severeRespDistress === true, silentChest: cs.silentChest === true,
      sbp: cs.sbp, hr: cs.hr, perfusion: cs.perfusion,
      majorHemorrhage: cs.majorHemorrhage === true,
      focalNeuro: cs.focalNeuro === true, seizing: cs.seizing === true,
      pain: cs.pain,
      highRiskComplaint: cs.concepts && cs.concepts.includes("chest_pain") ? "cardiac_cp" : cs.highRiskComplaint,
      highRiskMechanism: cs.highRiskMechanism === true,
      moderateComplaint: cs.moderateComplaint, mildComplaint: cs.mildComplaint,
      immediateIntervention: cs.immediateIntervention === true
    };
  }

  // Evaluate a raw variable vector
  function evaluate(vars) {
    const matched = [];
    KB.TRIAGE.RULES.forEach(r => { try { if (r.when(vars)) matched.push(r); } catch {} });
    if (!matched.length) {
      return {
        level: 5, name: level(5).name, cls: level(5).cls, urgency: level(5).urgency,
        why: "No high-acuity criteria met on entered data.",
        decisive: [], criteria: [], critical: false, framework: KB.TRIAGE.FRAMEWORK.name,
        version: KB.TRIAGE.FRAMEWORK.version, verified: KB.TRIAGE.FRAMEWORK.verified, at: Date.now()
      };
    }
    // most acute = lowest level number
    matched.sort((a, b) => a.level - b.level);
    const winner = matched[0];
    const decisive = matched.filter(m => m.level === winner.level);
    const lv = level(winner.level);
    return {
      level: winner.level, name: lv.name, cls: lv.cls, urgency: lv.urgency,
      why: decisive.map(d => d.why).join("; "),
      decisive: decisive.map(d => ({ id: d.id, why: d.why, cite: d.cite, crit: !!d.crit })),
      criteria: matched.map(m => ({ id: m.id, why: m.why, level: m.level, cite: m.cite })),
      critical: decisive.some(d => d.crit),
      framework: KB.TRIAGE.FRAMEWORK.name, version: KB.TRIAGE.FRAMEWORK.version,
      verified: KB.TRIAGE.FRAMEWORK.verified, at: Date.now()
    };
  }

  function evaluateCase(cs) { return evaluate(varsFromCase(cs)); }

  // How complete is the data? returns missing decisive variables
  function missing(vars) {
    const need = [];
    if (vars.arrest) return need;
    if (vars.responsive === undefined) need.push("responsiveness");
    if (vars.spo2 === undefined) need.push("SpO₂");
    if (vars.sbp === undefined) need.push("systolic BP");
    if (vars.hr === undefined) need.push("heart rate");
    return need;
  }

  function level(n) { return KB.TRIAGE.FRAMEWORK.levels.find(l => l.level === n); }

  KB.TRIAGE_ENGINE = { evaluate, evaluateCase, varsFromCase, missing, level };
})(window.KB = window.KB || {});
