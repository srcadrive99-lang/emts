#!/usr/bin/env node
/* Protocol ingestion scaffold (stages 1–2 runnable; 3–29 pluggable).
   Usage:
     node ingest/ingest.js --pdf ./cpg-v2-1.pdf
     node ingest/ingest.js --url https://www.srca.org.sa/.../cpg.pdf
   Emits the target unit schema and stamps the guideline version so
   different versions are never silently mixed. */
const fs = require("fs");
const https = require("https");
const crypto = require("crypto");

const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, arr) => {
  if (x.startsWith("--")) a.push([x.slice(2), arr[i + 1] && !arr[i + 1].startsWith("--") ? arr[i + 1] : true]);
  return a;
}, []));

const SOURCE = "SRCA Clinical Practice Guidelines of EMS";
const DEFAULT_URL = "https://www.srca.org.sa/wp-content/uploads/2025/06/clinical-practice-guidelines-of-ems-v2-1_1.pdf";

function log(step, msg) { console.log(`[${step}] ${msg}`); }

async function acquire() {
  if (args.pdf) {
    if (!fs.existsSync(args.pdf)) throw new Error("PDF not found: " + args.pdf);
    return fs.readFileSync(args.pdf);
  }
  const url = typeof args.url === "string" ? args.url : DEFAULT_URL;
  log(1, "Downloading " + url);
  return await new Promise((res, rej) => {
    https.get(url, r => {
      if (r.statusCode !== 200) return rej(new Error("HTTP " + r.statusCode + " (host may be egress-blocked; use --pdf)"));
      const chunks = []; r.on("data", c => chunks.push(c)); r.on("end", () => res(Buffer.concat(chunks)));
    }).on("error", rej);
  });
}

function detectVersion(buf) {
  const head = buf.slice(0, 4000).toString("latin1");
  const m = head.match(/v?2\.\d(?:\.\d)?/i);
  return m ? m[0].replace(/^v/i, "v") : "unknown";
}

// Stages 3–29: plug a layout-preserving PDF parser here (pdfjs-dist / pdfplumber).
// Emit an array of units following ingest/README.md schema.
function parseToUnits(/* buf */) {
  return []; // TODO: implement with chosen parser; see ingest/README.md
}

(async () => {
  try {
    const buf = await acquire();
    const sha = crypto.createHash("sha256").update(buf).digest("hex").slice(0, 16);
    const version = detectVersion(buf);
    log(2, `Acquired ${buf.length} bytes · sha256:${sha} · detected version ${version}`);
    if (version === "unknown") log("!", "Could not detect version in header — set --version to avoid silent mixing.");
    const units = parseToUnits(buf);
    const out = {
      guideline_version: (typeof args.version === "string" ? args.version : version),
      source_document: SOURCE, source_sha256: sha, ingested_units: units.length, units
    };
    const dest = "ingest/protocols.gen.json";
    fs.writeFileSync(dest, JSON.stringify(out, null, 2));
    log(32, `Wrote ${dest} (${units.length} units).`);
    if (!units.length) log("i", "Scaffold only — wire a PDF parser into parseToUnits() to populate units. See ingest/README.md.");
  } catch (e) {
    console.error("Ingestion failed:", e.message);
    process.exit(1);
  }
})();
