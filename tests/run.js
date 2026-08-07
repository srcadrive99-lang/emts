/* Headless runner for the clinical QA suite (Node).
   Shims the minimal browser globals the data/engine modules use,
   loads them, and executes KB.QA.run(). Exit code = failures. */
const fs = require("fs");
const path = require("path");

// --- browser shims ---
global.window = global;
const store = {};
global.localStorage = {
  getItem: k => (k in store ? store[k] : null),
  setItem: (k, v) => { store[k] = String(v); },
  removeItem: k => { delete store[k]; }
};
global.CustomEvent = class { constructor(t, o) { this.type = t; this.detail = o && o.detail; } };
global.document = { dispatchEvent() {}, addEventListener() {}, querySelector() { return null; }, querySelectorAll() { return []; } };

const root = path.join(__dirname, "..");
const files = [
  "assets/js/data/synonyms.js", "assets/js/data/medications.js", "assets/js/data/scope.js",
  "assets/js/data/procedures.js", "assets/js/data/triage.js", "assets/js/data/protocols.js",
  "assets/js/engine/retrieval.js", "assets/js/engine/caseState.js", "assets/js/engine/intent.js",
  "assets/js/engine/triageEngine.js", "assets/js/engine/medCalc.js", "assets/js/engine/scopeEngine.js",
  "assets/js/engine/llm.js", "assets/js/engine/assistant.js",
  "tests/qa-suite.js"
];
for (const f of files) {
  const code = fs.readFileSync(path.join(root, f), "utf8");
  try { (0, eval)(code); } catch (e) { console.error("Load error in " + f + ":", e.message); process.exit(2); }
}

const r = global.KB.QA.run();
console.log("\nSRCA EMS — Clinical QA suite");
console.log("=".repeat(48));
r.details.forEach(d => console.log(`${d.ok ? "PASS" : "FAIL"}  ${d.name}${d.ok ? "" : "  — " + d.msg}`));
console.log("=".repeat(48));
console.log(`${r.passed}/${r.total} passed, ${r.failed} failed`);
process.exit(r.failed ? 1 : 0);
