/* ============================================================
   Deterministic medication calculator.
   AI interprets → THIS computes. Never free-form arithmetic.
   Applies weight-based dose, then official maximum, then volume
   from concentration only when concentration is known.
   ============================================================ */
(function (KB) {
  "use strict";
  const r2 = x => Math.round(x * 100) / 100;

  /* calc(medId, { weight, ageGroup }) */
  function calc(medId, opts = {}) {
    const m = KB.medById(medId);
    if (!m) return { error: "Unknown medication" };
    const isPeds = opts.ageGroup === "peds" || opts.ageGroup === "infant";
    const weight = opts.weight;
    const out = { med: m, isPeds, weight, steps: [], warnings: [], citation: m.citation, verified: m.verified };

    if (isPeds && m.pediatric) {
      const p = m.pediatric;
      if ((p.mgPerKg || p.mcgPerKg) && weight === undefined) {
        out.warnings.push("Weight is required to calculate the pediatric dose.");
        out.needWeight = true;
        return out;
      }
      if (p.mgPerKg) {
        const raw = p.mgPerKg * weight;
        out.steps.push(`${p.mgPerKg} mg/kg × ${weight} kg = ${r2(raw)} mg`);
        let dose = raw;
        if (p.maxSingle && dose > p.maxSingle) { dose = p.maxSingle; out.steps.push(`Capped at max single dose ${p.maxSingle} mg`); }
        if (p.minSingle && dose < p.minSingle) { dose = p.minSingle; out.steps.push(`Raised to min dose ${p.minSingle} mg`); }
        out.dose = `${r2(dose)} mg`; out.doseValue = r2(dose); out.doseUnit = "mg";
        volume(out, dose, "mg", p.concentration || (m.adult && m.adult.concentration));
      } else if (p.mcgPerKg) {
        const raw = p.mcgPerKg * weight;
        out.steps.push(`${p.mcgPerKg} mcg/kg × ${weight} kg = ${r2(raw)} mcg`);
        let dose = raw;
        if (p.maxSingle && dose > p.maxSingle) { dose = p.maxSingle; out.steps.push(`Capped at max single dose ${p.maxSingle} mcg`); }
        out.dose = `${r2(dose)} mcg`; out.doseValue = r2(dose); out.doseUnit = "mcg";
      } else if (p.mlPerKgD10Low) {
        out.steps.push(`D10: ${p.mlPerKgD10Low}–${p.mlPerKgD10High} mL/kg × ${weight} kg = ${r2(p.mlPerKgD10Low*weight)}–${r2(p.mlPerKgD10High*weight)} mL`);
        out.dose = `${r2(p.mlPerKgD10Low*weight)}–${r2(p.mlPerKgD10High*weight)} mL of D10`;
      } else if (p.fixed) {
        out.dose = `${p.fixed} ${m.routes[0] === "NEB" ? "mg (neb)" : "mg"}`;
        out.steps.push(`Fixed pediatric dose: ${p.fixed} mg`);
      } else if (p.note) {
        out.dose = p.note; out.steps.push("Pediatric dose per protocol: " + p.note);
      }
    } else {
      // adult
      const a = m.adult;
      if (!a) { out.warnings.push("No adult dosing entry."); return out; }
      out.dose = a.text; out.doseValue = a.perDose;
      if (a.mcgPerKg && weight !== undefined) {
        const raw = a.mcgPerKg * weight;
        let dose = Math.min(raw, m.maxSingle || raw);
        out.steps.push(`${a.mcgPerKg} mcg/kg × ${weight} kg = ${r2(raw)} mcg${dose < raw ? ` (capped ${m.maxSingle} mcg)` : ""}`);
        out.dose = `${r2(dose)} mcg`; out.doseValue = r2(dose); out.doseUnit = "mcg";
      } else if (a.perDose) {
        volume(out, a.perDose, /mg/.test(a.route) || true ? "mg" : "mg", a.concentration);
      }
    }

    if (m.maxSingle) out.maxSingle = `${m.maxSingle} ${m.id === "fentanyl" ? "mcg" : (m.id==="txa"||m.id==="mag" ? "mg" : "mg")}`;
    if (m.maxCumulative) out.maxCumulative = `${m.maxCumulative}`;
    if (m.interval) out.interval = m.interval;
    if (!m.verified) out.warnings.push("Dose seeded on SRCA framework — verify against official SRCA CPG before clinical use.");
    return out;
  }

  function volume(out, doseMg, unit, conc) {
    if (!conc || !conc.mg || !conc.ml) return;
    const vol = doseMg / (conc.mg / conc.ml);
    out.concentration = `${conc.mg} mg / ${conc.ml} mL`;
    out.volume = `${r2(vol)} mL`;
    out.steps.push(`Volume = ${doseMg} mg ÷ (${conc.mg} mg/${conc.ml} mL) = ${r2(vol)} mL`);
  }

  KB.MEDCALC = { calc };
})(window.KB = window.KB || {});
