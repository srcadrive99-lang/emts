/* ============================================================
   Active patient case state + NL variable extraction.
   Every message updates the case. Detects deterioration and
   flags that a prior triage result may be stale.
   ============================================================ */
(function (KB) {
  "use strict";

  const KEY = "srca_case_v1";
  const num = s => { const n = parseFloat(s); return isNaN(n) ? undefined : n; };

  function blank() {
    return {
      startedAt: Date.now(),
      age: undefined, ageGroup: undefined, sex: undefined, weight: undefined,
      complaint: undefined, concepts: [], symptoms: [],
      responsive: undefined, gcs: undefined,
      airwayThreat: undefined, rr: undefined, spo2: undefined,
      severeRespDistress: undefined, silentChest: undefined,
      hr: undefined, sbp: undefined, dbp: undefined, perfusion: undefined,
      temp: undefined, bgl: undefined,
      majorHemorrhage: undefined, focalNeuro: undefined, seizing: undefined,
      arrest: undefined, pain: undefined, pregnant: undefined,
      allergies: [], meds: [], history: [],
      givenMeds: [],            // [{id, name, dose, at}]
      pathway: undefined,       // protocol code
      triage: null,             // last triage result
      triageHistory: [],        // [{level, name, why, at}]
      practitioner: "paramedic",
      log: []                   // free narrative bits
    };
  }

  let state = load() || blank();

  function load() { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {} bump(); }
  function bump() { document.dispatchEvent(new CustomEvent("case:changed", { detail: state })); }

  function reset() { state = blank(); state.practitioner = getRole(); save(); return state; }
  function get() { return state; }
  function getRole() { try { return localStorage.getItem("srca_role") || "paramedic"; } catch { return "paramedic"; } }
  function setRole(r) { state.practitioner = r; try { localStorage.setItem("srca_role", r); } catch {} save(); }

  // detect abnormal vitals for display
  function abnormal(field, val) {
    if (val === undefined) return false;
    const peds = state.ageGroup === "peds" || state.ageGroup === "infant";
    switch (field) {
      case "spo2": return val < 94;
      case "sbp":  return val < (peds ? 80 : 90) || val > 200;
      case "hr":   return peds ? (val > 160 || val < 60) : (val > 120 || val < 50);
      case "rr":   return peds ? (val > 40 || val < 15) : (val > 24 || val < 10);
      case "gcs":  return val < 15;
      case "bgl":  return val < 4 || val > 11;
      case "temp": return val < 35 || val > 38.5;
      default: return false;
    }
  }

  // Extract clinical variables from a user message; returns {changed:[], deteriorated:bool}
  function ingest(text) {
    const raw = text || "";
    const s = raw.toLowerCase();
    const changed = [];
    const before = snapshot();

    // --- age / age group ---
    let m = s.match(/(\d{1,3})\s*(?:yo|y\/o|yr|yrs|year|years|-year-old|سنة|سنه|عام)/);
    if (m) { setV("age", num(m[1]), changed); }
    m = s.match(/(\d{1,2})\s*(?:month|months|شهر|شهور|اشهر)/);
    if (m && !state.age) { state.ageGroup = num(m[1]) < 12 ? "infant" : "peds"; changed.push("ageGroup"); }
    if (/\b(kid|child|paediatric|pediatric|peds|infant|baby|toddler|طفل|رضيع|بيبي)\b/.test(s)) {
      if (state.ageGroup === undefined) { state.ageGroup = /infant|baby|رضيع|بيبي/.test(s) ? "infant" : "peds"; changed.push("ageGroup"); }
    }
    if (state.age !== undefined && state.ageGroup === undefined) {
      state.ageGroup = state.age < 1 ? "infant" : state.age < 14 ? "peds" : "adult"; changed.push("ageGroup");
    }

    // --- weight ---
    m = s.match(/(\d{1,3}(?:\.\d)?)\s*(?:kg|kgs|kilo|كجم|كيلو|كغم)/);
    if (m) setV("weight", num(m[1]), changed);

    // --- sex ---
    if (/\b(male|man|boy|ذكر|رجل|ولد)\b/.test(s)) setV("sex", "M", changed);
    else if (/\b(female|woman|girl|أنثى|انثى|امرأة|بنت|ست)\b/.test(s)) setV("sex", "F", changed);

    // --- blood pressure ---
    m = s.match(/(\d{2,3})\s*\/\s*(\d{2,3})/);
    if (m) { setV("sbp", num(m[1]), changed); setV("dbp", num(m[2]), changed); }
    m = s.match(/(?:bp|sbp|systolic|الضغط|ضغط)\D{0,6}(\d{2,3})/);
    if (m) setV("sbp", num(m[1]), changed);
    m = s.match(/(?:صار|بقى|now)\s*(\d{2,3})\b/);
    if (m && /ضغط|الضغط|bp|pressure/.test(s)) setV("sbp", num(m[1]), changed);

    // --- heart rate ---
    m = s.match(/(?:hr|heart rate|pulse|نبض|النبض)\D{0,6}(\d{2,3})/);
    if (m) setV("hr", num(m[1]), changed);

    // --- SpO2 ---
    m = s.match(/(?:spo2|sats?|sat|o2 sat|oxygen|الأكسجين|الاكسجين|اكسجين)\D{0,6}(\d{2,3})/);
    if (m) setV("spo2", clamp(num(m[1]), 40, 100), changed);

    // --- RR ---
    m = s.match(/(?:rr|resp rate|respiratory rate|تنفس)\D{0,6}(\d{1,2})/);
    if (m) setV("rr", num(m[1]), changed);

    // --- GCS ---
    m = s.match(/gcs\D{0,4}(\d{1,2})/);
    if (m) setV("gcs", clamp(num(m[1]), 3, 15), changed);

    // --- glucose ---
    m = s.match(/(?:bgl|rbs|glucose|blood sugar|sugar|السكر|سكر)\D{0,6}(\d{1,3}(?:\.\d)?)/);
    if (m) { let g = num(m[1]); if (g > 40) g = +(g / 18).toFixed(1); setV("bgl", g, changed); } // mg/dL→mmol

    // --- temp ---
    m = s.match(/(?:temp|temperature|حرارة)\D{0,6}(\d{2}(?:\.\d)?)/);
    if (m) setV("temp", num(m[1]), changed);

    // --- pain ---
    m = s.match(/(?:pain|ألم|الم|وجع)\D{0,8}(\d{1,2})\s*\/?\s*10?/);
    if (m) setV("pain", clamp(num(m[1]), 0, 10), changed);
    else { m = s.match(/(\d{1,2})\s*\/\s*10/); if (m) setV("pain", clamp(num(m[1]), 0, 10), changed); }

    // --- flags ---
    if (/no pulse|pulseless|cardiac arrest|not breathing|قلبه وقف|توقف قلب/.test(s)) setV("arrest", true, changed);
    if (/silent chest|no air entry|صدر مقفول|مفيش air entry/.test(s)) setV("silentChest", true, changed);
    if (/facial droop|slurred|weakness one side|one-sided|hemipar|وشه مايل|شلل نصفي/.test(s)) setV("focalNeuro", true, changed);
    if (/seizing|fitting|convuls|status epilep|بيتشنج|تشنج مستمر/.test(s)) setV("seizing", true, changed);
    if (/pregnan|حامل/.test(s)) setV("pregnant", true, changed);
    if (/tourniquet|spurting|massive bleed|exsanguinat|نزيف شديد|نزيف كبير/.test(s)) setV("majorHemorrhage", true, changed);

    // --- responsiveness ---
    if (/unresponsive|unconscious|not responding|مش واعي|غايب عن الوعي/.test(s)) setV("responsive", "unresponsive", changed);
    else if (/responds to pain|painful stimuli/.test(s)) setV("responsive", "pain", changed);
    else if (/responds to voice|to voice/.test(s)) setV("responsive", "voice", changed);

    // --- concepts (chief complaint / symptoms) ---
    const hits = KB.detectConcepts ? KB.detectConcepts(raw) : [];
    hits.forEach(c => {
      if (!state.concepts.includes(c)) { state.concepts.push(c); changed.push("concepts"); }
    });
    if (!state.complaint && hits.length) {
      const primary = hits[0];
      state.complaint = KB.CONCEPTS[primary] ? KB.CONCEPTS[primary].label : primary;
      changed.push("complaint");
    }

    // --- medication administration ("gave X", "X given", "X 6mg") ---
    KB.MEDS.forEach(med => {
      const names = [med.generic.toLowerCase().split(" ")[0], ...(med.aka || [])];
      const found = names.some(n => n && s.includes(n));
      if (found && /(gave|given|administered|pushed|اعطيت|أعطيت|ادي|اديت)/.test(s)) {
        if (!state.givenMeds.some(g => g.id === med.id) || /again|repeat|second|تاني|كمان/.test(s)) {
          const dm = s.match(new RegExp("(\\d+(?:\\.\\d+)?)\\s*(mg|mcg|g)"));
          state.givenMeds.push({ id: med.id, name: med.generic, dose: dm ? dm[0] : null, at: Date.now() });
          changed.push("givenMeds");
        }
      }
    });

    if (raw.trim()) state.log.push({ text: raw.trim(), at: Date.now() });

    // finalize age group if age set
    if (state.age !== undefined && state.ageGroup === undefined)
      state.ageGroup = state.age < 1 ? "infant" : state.age < 14 ? "peds" : "adult";

    const deteriorated = detectDeterioration(before);
    if (changed.length) save();
    return { changed: [...new Set(changed)], deteriorated };
  }

  function setV(k, v, changed) { if (v === undefined) return; if (state[k] !== v) { state[k] = v; changed.push(k); } }
  function clamp(v, lo, hi) { return v === undefined ? v : Math.max(lo, Math.min(hi, v)); }
  function snapshot() { return { sbp: state.sbp, spo2: state.spo2, gcs: state.gcs, hr: state.hr, arrest: state.arrest, responsive: state.responsive }; }

  function detectDeterioration(b) {
    let d = false;
    if (state.arrest && !b.arrest) d = true;
    if (state.responsive === "unresponsive" && b.responsive !== "unresponsive") d = true;
    if (isNum(state.sbp) && isNum(b.sbp) && state.sbp < b.sbp - 15) d = true;
    if (isNum(state.spo2) && isNum(b.spo2) && state.spo2 < b.spo2 - 4) d = true;
    if (isNum(state.gcs) && isNum(b.gcs) && state.gcs < b.gcs - 2) d = true;
    if (d && state.triage) state.triage.stale = true;
    return d;
  }
  function isNum(x) { return typeof x === "number" && !isNaN(x); }

  function setTriage(res) {
    if (state.triage && state.triage.level !== res.level) {
      state.triageHistory.push({
        level: state.triage.level, name: state.triage.name,
        why: res.why, at: Date.now(),
        note: `${state.triage.level} → ${res.level}`
      });
    }
    res.stale = false;
    state.triage = res;
    save();
  }
  function setPathway(code) { if (state.pathway !== code) { state.pathway = code; save(); } }

  KB.CASE = { get, reset, ingest, save, setTriage, setPathway, abnormal, setRole, getRole };
})(window.KB = window.KB || {});
