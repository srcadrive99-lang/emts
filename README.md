# SRCA EMS — Intelligent Clinical Reference & Decision Support

A **mobile-first, light-only PWA** that turns the Saudi Red Crescent Authority
(SRCA) **Clinical Practice Guidelines of EMS** into an intelligent clinical
operating reference: a browsable protocol library, a natural-language clinical
assistant (RAG), a deterministic triage engine + wizard, a scope-of-practice
engine, a drug database with a deterministic dose calculator, procedure guides,
and one-tap protocol evidence with exact in-app deep links.

The official protocol stays the **visible operational authority**; the AI is an
intelligent layer for understanding, retrieval, context, triage, scope checks,
calculation, navigation, and explanation.

---

## ⚠️ Important provenance & safety disclaimer

- The official source PDF host (`www.srca.org.sa`) is **blocked by the network
  egress proxy in this build environment**, so the guideline could not be
  fetched and parsed here.
- The shipped knowledge base is therefore **structured on the SRCA CPG v2.1
  framework and seeded with standard EMS clinical content**. Every clinical
  entry is flagged `verified:false` and the UI shows a "pending validation"
  banner.
- **This is a working prototype, not a clinical tool.** Doses, thresholds,
  scope rules, page numbers, and triage criteria must be validated against the
  official SRCA CPG (run `ingest/`) before any real use.
- The app is engineered to **refuse to fabricate**: if something is not in the
  loaded protocols it answers *"Not specified in the SRCA CPG."*

---

## Run it (no build step, no dependencies)

It's static files. Serve the folder and open it on a phone-sized viewport:

```bash
# any static server
python3 -m http.server 8080
# then open http://localhost:8080
```

The assistant runs in **Demo RAG mode** by default — fully deterministic and
**offline**, no API key. Optional live-LLM mode is configured in *Settings*
(see "AI configuration" below).

## Test it

```bash
node tests/run.js            # 73 clinical QA checks (interpretation, triage,
                             # dosing, scope, retrieval, anti-hallucination)
node ingest/validate-links.js# every source deep-link resolves to a real section
```
You can also run the QA suite in-app: **More → Settings → Run clinical QA suite**.

## Try it in 30 seconds

Open the app → tap a **Demo case** (STEMI, Peds respiratory, SVT, Anaphylaxis,
Seizure, Hypoglycemia, Hemorrhage, Cardiac arrest). Then ask, in plain language
(EN or عربي): `what next?`, `dose?`, `can I give nitro?`, `triage now?`,
`why this level?`, `contraindications?`, `alternative?`, `destination?`,
`show evidence`. Change a vital (e.g. *"BP now 75"*) and watch the case, pathway,
and triage update.

---

## What it does (feature → where)

| Capability | Implementation |
|---|---|
| Complete protocol library + visual navigation | `data/protocols.js`, Home/Protocols views |
| Natural-language clinical search | Home search + `engine/retrieval.js` |
| Intelligent assistant / RAG | `engine/assistant.js` (orchestrator) |
| Multi-layer retrieval (exact→synonym→semantic→context→intent→cross-protocol) | `engine/retrieval.js` |
| Intent detection | `engine/intent.js` |
| Active patient case memory + deterioration detection | `engine/caseState.js` |
| **WHAT NEXT** (position in protocol) | `assistant.nextStepAnswer` |
| Deterministic **triage rule engine** | `engine/triageEngine.js` + `data/triage.js` |
| Sequential branching **Triage Wizard** (Guided + Quick) | `ui/wizard.js` |
| Practitioner classification + **scope-of-practice engine** | `engine/scopeEngine.js` + `data/scope.js` |
| Medical-Control / physician-order distinctions | scope matrix `mc` flag |
| Drug database + **deterministic dose calculator** (weight → max → volume) | `data/medications.js` + `engine/medCalc.js` |
| Procedure/skills assistant | `data/procedures.js` |
| Exact citations + **one-tap internal deep links + evidence highlight** | `ui/render.js`, `viewProtocol` |
| Bidirectional AI ↔ protocol navigation ("Ask AI about this") | protocol viewer ↔ assistant |
| Evidence levels (explicit SRCA / synthesis / inference / general) | answer blocks + `evtag` |
| Version-aware ingestion pipeline | `ingest/` |
| Mobile-first light-only 3D tactile UI | `css/app.css` |
| PWA / offline shell | `manifest.webmanifest`, `sw.js` |
| Secure AI config (no client secret) + demo mode | `engine/llm.js`, `server/proxy.example.js` |
| 50+ clinical QA + adversarial anti-hallucination tests | `tests/qa-suite.js` |

### Deterministic engines (AI interprets → validated rules decide)
- **Triage:** the model extracts variables; `triageEngine.js` assigns the level
  from ordered rules and records the decisive-criteria chain + citations.
- **Dosing:** `medCalc.js` computes weight-based dose, applies the official
  maximum, then volume from concentration (only when concentration is known —
  never invented).
- **Scope:** `scopeEngine.js` decides authorization from the matrix and
  distinguishes *clinically indicated* from *authorized for this practitioner*.

---

## AI configuration (secure)

No API key is embedded in the client. Two modes (Settings):

1. **Demo RAG (default):** deterministic, offline answer composer built from
   retrieval + the validated engines. Fully testable with no credentials.
2. **Backend proxy:** deploy `server/proxy.example.js` (key in an env var,
   server-side only) and set its URL. The app sends the question + already
   retrieved SRCA evidence; the model only *phrases* grounded answers. If the
   backend is unreachable, the deterministic composer remains the fallback so
   the app stays clinically useful offline.

The provider is swappable without touching clinical logic (the app only calls
`LLM.enabled()` / `LLM.complete()`).

---

## Architecture

```
index.html ── app shell, bottom nav, compose bar
assets/css/app.css ── light-only 3D tactile design system
assets/js/
  data/      synonyms · medications · scope · procedures · triage · protocols
  engine/    retrieval · caseState · intent · triageEngine · medCalc ·
             scopeEngine · llm · assistant
  ui/        dom · render · wizard
  app.js     hash router · views · event delegation · demo cases
ingest/      ingestion pipeline + deep-link validator
server/      sample secure LLM proxy
tests/       clinical QA suite + headless runner
sw.js        offline service worker
```

Privacy: the app asks for clinical data only and warns against entering patient
name / ID / phone. Case state is kept in `localStorage` on the device.
