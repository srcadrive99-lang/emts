/* Deep-link integrity validator (Node).
   Verifies every citation anchor used across medications, scope,
   procedures, and triage rules resolves to a real protocol section.
   This enforces the "validate every source deep link" requirement. */
const fs = require("fs");
const path = require("path");
global.window = global;
global.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
global.CustomEvent = class {}; global.document = { dispatchEvent() {}, addEventListener() {} };

const root = path.join(__dirname, "..");
["assets/js/data/synonyms.js","assets/js/data/medications.js","assets/js/data/scope.js",
 "assets/js/data/procedures.js","assets/js/data/triage.js","assets/js/data/protocols.js"]
  .forEach(f => eval(fs.readFileSync(path.join(root, f), "utf8")));

const KB = global.KB;
const problems = [];
const check = (code, anchor, where) => {
  const p = KB.protoByCode(code);
  if (!p) return problems.push(`${where}: protocol ${code} missing`);
  if (anchor && !p.sections.some(s => s.a === anchor)) problems.push(`${where}: ${code}#${anchor} — anchor not found`);
};

KB.MEDS.forEach(m => check(m.citation.protocol, m.citation.anchor, "med:" + m.id));
KB.SCOPE.actions.forEach(a => check(a.citation.protocol, a.citation.anchor, "scope:" + a.id));
KB.PROCEDURES.forEach(p => check(p.citation.protocol, p.citation.anchor, "proc:" + p.id));
KB.TRIAGE.RULES.forEach(r => r.cite && check(r.cite.protocol, r.cite.anchor, "triage:" + r.id));
KB.PROTOCOLS.forEach(p => (p.related || []).forEach(rc => { if (!KB.protoByCode(rc)) problems.push(`proto ${p.code}: related ${rc} missing`); }));

let anchors = 0;
KB.PROTOCOLS.forEach(p => anchors += p.sections.length);
console.log(`Protocols: ${KB.PROTOCOLS.length} · anchors: ${anchors} · meds: ${KB.MEDS.length} · procedures: ${KB.PROCEDURES.length} · scope actions: ${KB.SCOPE.actions.length}`);
if (problems.length) { console.error("\nBROKEN LINKS:\n" + problems.map(p => " - " + p).join("\n")); process.exit(1); }
console.log("All source deep-links resolve. ✅");
