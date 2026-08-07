/* ============================================================
   Intent detection (Level-5). One message may carry several
   intents. Also resolves referenced medication / procedure /
   protocol so downstream engines can act deterministically.
   ============================================================ */
(function (KB) {
  "use strict";
  const norm = s => (s || "").toLowerCase();

  function detect(text) {
    const s = norm(text);
    const intents = [];
    for (const [intent, phrases] of Object.entries(KB.INTENTS)) {
      if (phrases.some(p => s.includes(norm(p)))) intents.push(intent);
    }
    // very short follow-ups imply next_step when case is active
    if (!intents.length && s.split(" ").length <= 3 &&
        /(next|then|now|بعد|كمان|و بعد)/.test(s)) intents.push("next_step");

    // resolve entities
    const med = KB.MEDS.find(m => [m.generic.toLowerCase().split(" ")[0], ...(m.aka || [])].some(n => n && s.includes(norm(n)))) || null;
    const proc = KB.PROCEDURES.find(p => norm(p.name).split(" ").some(w => w.length > 4 && s.includes(w)) ||
      (p.id === "needle-thoracostomy" && /needle|thoraco|decompress|chest decompress|هبوط رئة/.test(s)) ||
      (p.id === "cpap" && /cpap/.test(s)) ||
      (p.id === "io" && /\bio\b|intraoss/.test(s)) ||
      (p.id === "sga" && /sga|igel|i-gel|lma|supraglottic/.test(s)) ||
      (p.id === "ecg12" && /12 lead|12-lead|ecg|ekg/.test(s))) || null;
    const codeMatch = (text.match(/\b([A-Z]-\d{1,2})\b/) || [])[1];
    const proto = codeMatch ? KB.protoByCode(codeMatch) : null;

    return { intents: [...new Set(intents)], med, proc, proto };
  }

  KB.INTENT = { detect };
})(window.KB = window.KB || {});
