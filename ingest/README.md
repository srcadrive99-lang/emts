# Protocol Ingestion Pipeline

Version-aware pipeline that turns the **official SRCA CPG PDF** into the
structured, searchable knowledge base this app consumes
(`assets/js/data/*.js`). It is designed to be re-run when SRCA publishes a
new guideline version, without rebuilding the application.

> **Provenance note.** In this environment the official PDF host
> (`www.srca.org.sa`) is blocked by the network egress proxy, so the shipped
> knowledge base is **seeded on the SRCA CPG structure** and every entry is
> flagged `verified:false`. Run this pipeline against the real PDF to replace
> the seed with authoritative, page-accurate content and flip `verified:true`.

## Stages (maps to the 33-step requirement)

1. **Acquire** — download the official PDF (`--url` or `--pdf <local>`).
2. **Validate source/version** — checksum + detect `v2.x` in the document; refuse silent version mixing.
3. **Extract text** with a layout-preserving extractor (e.g. `pdfjs-dist`, `pdfplumber`).
4–5. **Page mapping** — keep both PDF page index and printed page number.
6–10. **Structure detection** — protocol codes, titles, headings, subheadings, paragraphs.
11–15. **Preserve structure** — bullets, tables (row/column relationships), algorithms and their branches.
16–27. **Clinical tagging** — medications, doses, contraindications, indications, warnings, provider classifications, scope-of-practice rules, Medical Control instructions, adult/pediatric distinctions, triage/severity, procedure steps, destination rules.
28. **Stable anchors** — deterministic `source_anchor` per unit (used by in-app deep links `/#/protocol/CODE~anchor`).
29. **Semantic chunking** — structural units, not fixed-character chunks.
30. **Embeddings/index** — optional vector index for semantic retrieval (the app ships a pure-JS idf+concept hybrid that needs no server).
31. **Keyword/full-text index** — built at runtime by `retrieval.js`.
32. **Metadata** — the per-unit schema below.
33. **Validate deep links** — `node ingest/validate-links.js` (every citation must resolve).

## Per-unit metadata schema

```jsonc
{
  "guideline_version": "v2.1",
  "source_document": "SRCA Clinical Practice Guidelines of EMS",
  "protocol_code": "C-1",
  "protocol_title": "Chest Pain & Acute Coronary Syndrome",
  "clinical_category": "Cardiology",
  "PDF_page": 50, "printed_page": 49,
  "section": "medications", "subsection": null,
  "paragraph_id": null, "bullet_id": null,
  "table_id": null, "row_id": null, "column_context": null,
  "algorithm_id": null, "algorithm_branch": null,
  "source_anchor": "nitroglycerin-contraindications",
  "medication_name": "Nitroglycerin", "procedure_name": null,
  "audience": "adult",
  "practitioner_classification": ["paramedic","ccp","physician"],
  "medical_control": false, "physician_order": false,
  "indication": false, "contraindication": true, "warning": true,
  "treatment_step": false, "severity": false, "triage_relevance": false,
  "transport_destination": false,
  "exact_source_text": "…verbatim text from the PDF…",
  "verified": true
}
```

## Run

```bash
node ingest/ingest.js --pdf ./clinical-practice-guidelines-of-ems-v2-1_1.pdf
node ingest/validate-links.js      # integrity gate — must pass before shipping
node tests/run.js                  # clinical QA gate
```

`ingest.js` in this repo is a documented scaffold: it performs stages 1–2
(acquire + version validation) and emits the target schema. Wire your chosen
PDF-parsing library into stages 3–29 to produce `assets/js/data/protocols.gen.js`.
