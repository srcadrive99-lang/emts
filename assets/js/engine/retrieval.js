/* ============================================================
   Multi-layer retrieval (Levels 1–6).
   Builds a hybrid index over protocol sections, medications,
   and procedures, then ranks with: exact, synonym/terminology,
   semantic (token/idf overlap), clinical context, intent, and
   cross-protocol expansion. Returns units with matched-layer
   trace so answers can show WHY something was retrieved.
   ============================================================ */
(function (KB) {
  "use strict";

  const STOP = new Set("the a an of to for and or is are in on with without my this that what how do i can give when not it".split(" "));
  const norm = s => (s || "").toLowerCase().replace(/[^a-z0-9؀-ۿ/]+/g, " ").replace(/\s+/g, " ").trim();
  const toks = s => norm(s).split(" ").filter(w => w && !STOP.has(w));

  // ---- concept detection over any text ----
  const isAscii = s => /^[\x00-\x7f]+$/.test(s);
  function tagMatch(s, tag) {
    const nt = norm(tag);
    if (!nt) return false;
    if (isAscii(nt)) {
      // word-boundary match for latin tags so "mi" doesn't hit "minutes"
      const re = new RegExp("(^|[^a-z0-9])" + nt.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "([^a-z0-9]|$)");
      return re.test(s);
    }
    return s.includes(nt); // Arabic: substring
  }
  function detectConcepts(text) {
    const s = norm(text);
    const out = [];
    for (const [id, c] of Object.entries(KB.CONCEPTS)) {
      if (c.tags.some(tag => tagMatch(s, tag))) out.push(id);
    }
    return out;
  }
  KB.detectConcepts = detectConcepts;

  // map a unit to concepts by scanning its text against tags
  function unitConcepts(text) { return detectConcepts(text); }

  let INDEX = [];
  let DF = {};          // document frequency for idf
  let N = 0;

  function build() {
    INDEX = [];
    // protocol sections
    KB.PROTOCOLS.forEach(p => {
      p.sections.forEach(sec => {
        const body = sectionText(sec);
        const text = `${p.code} ${p.title} ${sec.h} ${body} ${(sec.terms || []).join(" ")}`;
        INDEX.push({
          kind: "section", code: p.code, anchor: sec.a,
          title: `${p.code} · ${sec.h}`, protoTitle: p.title, category: p.category,
          page: p.page, text, tokens: toks(text),
          concepts: unitConcepts(text + " " + p.title),
          heading: sec.h, related: p.related || [],
          citation: { protocol: p.code, section: p.title, anchor: sec.a, page: p.page },
          secType: sec.type
        });
      });
    });
    // medications
    KB.MEDS.forEach(m => {
      const text = [m.generic, (m.aka || []).join(" "), m.class, m.indications.join(" "),
        m.contraindications.join(" "), (m.cautions || []).join(" "),
        m.adult && m.adult.text, m.pediatric && (m.pediatric.text || m.pediatric.note)].filter(Boolean).join(" ");
      INDEX.push({
        kind: "med", medId: m.id, code: m.citation.protocol, anchor: m.citation.anchor,
        title: m.generic, protoTitle: "Medication", category: "Medicine",
        page: m.citation.page, text, tokens: toks(text),
        concepts: unitConcepts(text), related: [m.citation.protocol],
        citation: m.citation
      });
    });
    // procedures
    KB.PROCEDURES.forEach(pr => {
      const text = [pr.name, pr.indications.join(" "), pr.contraindications.join(" "), (pr.steps || []).join(" ")].join(" ");
      INDEX.push({
        kind: "procedure", procId: pr.id, code: pr.protocol, anchor: pr.citation.anchor,
        title: pr.name, protoTitle: "Procedure", category: "Procedures",
        page: pr.citation.page, text, tokens: toks(text),
        concepts: unitConcepts(text), related: [pr.protocol], citation: pr.citation
      });
    });
    // idf
    DF = {}; N = INDEX.length;
    INDEX.forEach(u => { new Set(u.tokens).forEach(tk => DF[tk] = (DF[tk] || 0) + 1); });
    INDEX.forEach(u => { u._tf = tf(u.tokens); });
  }

  function sectionText(sec) {
    if (sec.type === "text") return sec.md;
    if (sec.type === "list" || sec.type === "warn") return (sec.items || []).join(". ");
    if (sec.type === "algo") return (sec.steps || []).join(". ");
    if (sec.type === "drug") return (sec.items || []).map(id => { const m = KB.medById(id); return m ? m.generic + " " + m.indications.join(" ") : id; }).join(". ");
    if (sec.type === "table") return (sec.rows || []).flat().join(" ");
    return "";
  }
  function tf(tokens) { const f = {}; tokens.forEach(t => f[t] = (f[t] || 0) + 1); return f; }
  function idf(tk) { return Math.log((N + 1) / ((DF[tk] || 0) + 1)) + 1; }

  /* retrieve(query, { caseState, intents, limit }) */
  function retrieve(query, opts = {}) {
    if (!INDEX.length) build();
    const cs = opts.caseState || {};
    const intents = opts.intents || [];
    const qTokens = toks(query);
    const qConcepts = detectConcepts(query);
    // Level 4: fold in active-case concepts so short follow-ups ("what next?") still target the right material
    const ctxConcepts = [...new Set([...(cs.concepts || []), ...qConcepts])];
    const nq = norm(query);

    const scored = INDEX.map(u => {
      let score = 0; const layers = [];

      // L1 exact / literal
      if (u.code && nq.includes(u.code.toLowerCase())) { score += 6; layers.push("L1:code"); }
      if (nq && norm(u.heading || u.title).includes(nq) && nq.length > 3) { score += 5; layers.push("L1:heading"); }
      qTokens.forEach(tk => { if ((u.title || "").toLowerCase().includes(tk)) score += 1.2; });

      // L3 semantic-ish: idf-weighted token overlap
      let sem = 0;
      qTokens.forEach(tk => { if (u._tf[tk]) sem += idf(tk) * Math.min(2, u._tf[tk]); });
      if (sem > 0) { score += sem; layers.push("L3:semantic"); }

      // L2 synonym / terminology via concept tags
      const qcOverlap = qConcepts.filter(c => u.concepts.includes(c));
      if (qcOverlap.length) { score += 5 * qcOverlap.length; layers.push("L2:synonym"); }

      // L4 clinical context (active case)
      const ctxOverlap = ctxConcepts.filter(c => u.concepts.includes(c) && !qConcepts.includes(c));
      if (ctxOverlap.length) { score += 2.2 * ctxOverlap.length; layers.push("L4:context"); }
      if (cs.pathway && u.code === cs.pathway) { score += 2.5; layers.push("L4:pathway"); }

      // L5 intent-based boosts
      if (intents.includes("contraindication") && /contraind/i.test(u.text)) { score += 4; layers.push("L5:intent"); }
      if (intents.includes("contraindication") && u.secType === "warn") { score += 3; }
      if (intents.includes("dose") && u.kind === "med") { score += 4; layers.push("L5:intent"); }
      if (intents.includes("procedure") && u.kind === "procedure") { score += 4; layers.push("L5:intent"); }
      if (intents.includes("destination") && u.code === "S-8") { score += 5; layers.push("L5:intent"); }
      if (intents.includes("next_step") && (u.secType === "algo")) { score += 2; }

      return { u, score, layers: [...new Set(layers)] };
    }).filter(r => r.score > 0.5)
      .sort((a, b) => b.score - a.score);

    // L6 cross-protocol expansion: pull related protocol sections of top hits
    const top = scored.slice(0, opts.limit || 8);
    const present = new Set(top.map(r => r.u.code + "#" + r.u.anchor));
    const expand = [];
    top.slice(0, 3).forEach(r => {
      (r.u.related || []).forEach(rc => {
        INDEX.filter(u => u.code === rc).slice(0, 1).forEach(u => {
          const k = u.code + "#" + u.anchor;
          if (!present.has(k)) { present.add(k); expand.push({ u, score: r.score * 0.35, layers: ["L6:cross"] }); }
        });
      });
    });

    const results = [...top, ...expand].sort((a, b) => b.score - a.score).slice(0, opts.limit || 8);
    return { results, qConcepts, ctxConcepts };
  }

  KB.RETRIEVAL = { build, retrieve, detectConcepts, get index() { return INDEX; } };
})(window.KB = window.KB || {});
