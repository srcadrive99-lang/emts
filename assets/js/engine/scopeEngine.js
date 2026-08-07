/* ============================================================
   Scope-of-practice engine. AI interprets → validated matrix
   decides authorization. Distinguishes CLINICALLY INDICATED
   from AUTHORIZED FOR THIS PRACTITIONER and routes escalation.
   ============================================================ */
(function (KB) {
  "use strict";

  function levelName(id) { const l = KB.SCOPE.levelById(id); return l ? l.name : id; }

  /* check(actionId, roleId) */
  function check(actionId, roleId) {
    const a = KB.SCOPE.actionById(actionId);
    if (!a) return null;
    const authorized = a.authorized.includes(roleId);
    const mc = a.mc;
    // lowest-rank level that may perform (for escalation guidance)
    const minLevel = a.authorized
      .map(id => KB.SCOPE.levelById(id))
      .sort((x, y) => x.rank - y.rank)[0];
    const higher = KB.SCOPE.levels
      .filter(l => a.authorized.includes(l.id) && l.rank > KB.SCOPE.rankOf(roleId))
      .sort((x, y) => x.rank - y.rank)[0];
    return {
      action: a, authorized, medicalControl: mc, minLevel,
      escalateTo: authorized ? null : (higher || minLevel),
      badge: !authorized ? "OUTSIDE YOUR SCOPE" : (mc ? "MEDICAL CONTROL REQUIRED" : "AUTHORIZED FOR YOUR LEVEL"),
      badgeClass: !authorized ? "crit" : (mc ? "mc" : "ok"),
      citation: a.citation
    };
  }

  // map medication / procedure to an action id for scope checks
  function actionForMed(medId) {
    const map = {
      aspirin: "aspirin_admin", ntg: "ntg_admin", adenosine: "adenosine_admin",
      epi_im: "epi_im", epi_arrest: "arrest_meds", amiodarone: "arrest_meds",
      atropine: "arrest_meds", salbutamol: "neb", ipratropium: "neb",
      dextrose: "dextrose_admin", glucagon: "glucagon_admin", midazolam: "midazolam_admin",
      naloxone: "naloxone_admin", ondansetron: "dextrose_admin", fentanyl: "midazolam_admin",
      txa: "txa_admin", mag: "arrest_meds"
    };
    return map[medId] || null;
  }
  function actionForProc(procId) {
    const map = { "needle-thoracostomy": "needle_thora", cpap: "cpap", ecg12: "ecg12", io: "io_access", sga: "sga" };
    return map[procId] || null;
  }

  KB.SCOPE_ENGINE = { check, actionForMed, actionForProc, levelName };
})(window.KB = window.KB || {});
