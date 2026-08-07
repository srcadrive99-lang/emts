/* ============================================================
   Sample SECURE backend proxy for the optional LLM mode.
   The API key stays server-side (env var) and is NEVER shipped
   to the browser. Point Settings → Backend proxy URL at this
   endpoint (e.g. https://your-host/api/chat).

   This is a minimal reference — deploy on any Node host or adapt
   to a serverless function (Vercel/Cloudflare/Lambda). It receives
   the user's question plus the RETRIEVED SRCA evidence (already
   selected client-side) and asks the model to phrase a grounded
   answer. The provider can be swapped without touching the app.

   Run:  ANTHROPIC_API_KEY=sk-... node server/proxy.example.js
   ============================================================ */
const http = require("http");
const https = require("https");

const KEY = process.env.ANTHROPIC_API_KEY;           // never hard-code
const MODEL = process.env.LLM_MODEL || "claude-sonnet-5";
const PORT = process.env.PORT || 8787;

const SYSTEM = `You are an EMS clinical reference assistant for the Saudi Red Crescent
Authority (SRCA) Clinical Practice Guidelines. Ground every operational
instruction ONLY in the SRCA evidence provided in the request. Distinguish
four evidence levels: (1) explicit SRCA text, (2) SRCA-supported synthesis,
(3) clinical inference, (4) general medical knowledge — and label level 4
separately. If the answer is not in the supplied evidence, say
"Not specified in the SRCA CPG." Never invent doses, page numbers, scope
rules, or citations. Keep each SRCA claim attached to its provided citation.`;

function cors(res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
}

const server = http.createServer((req, res) => {
  cors(res);
  if (req.method === "OPTIONS") { res.writeHead(204); return res.end(); }
  if (req.method !== "POST") { res.writeHead(405); return res.end("POST only"); }

  let body = "";
  req.on("data", c => (body += c));
  req.on("end", () => {
    if (!KEY) { res.writeHead(500); return res.end(JSON.stringify({ error: "Server missing ANTHROPIC_API_KEY" })); }
    let payload; try { payload = JSON.parse(body); } catch { res.writeHead(400); return res.end("bad json"); }

    const userContent = [
      "QUESTION:\n" + (payload.question || ""),
      "\nACTIVE CASE:\n" + JSON.stringify(payload.caseState || {}, null, 2),
      "\nSRCA EVIDENCE (retrieved):\n" + (payload.evidence || []).map(e =>
        `- ${e.code} · ${e.protoTitle} · p.${e.page} [${e.anchor}]: ${e.text || e.claim || ""}`).join("\n")
    ].join("\n");

    const data = JSON.stringify({
      model: payload.model && /claude/.test(payload.model) ? MODEL : MODEL,
      max_tokens: 1024,
      system: SYSTEM,
      messages: [{ role: "user", content: userContent }]
    });

    const options = {
      hostname: "api.anthropic.com", path: "/v1/messages", method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": KEY,
        "anthropic-version": "2023-06-01",
        "content-length": Buffer.byteLength(data)
      }
    };
    const up = https.request(options, r => {
      let out = ""; r.on("data", c => (out += c));
      r.on("end", () => {
        try {
          const j = JSON.parse(out);
          const text = (j.content && j.content.map(b => b.text).join("")) || "";
          res.writeHead(200, { "content-type": "application/json" });
          res.end(JSON.stringify({ text }));
        } catch (e) { res.writeHead(502); res.end(JSON.stringify({ error: "upstream", detail: out.slice(0, 400) })); }
      });
    });
    up.on("error", e => { res.writeHead(502); res.end(JSON.stringify({ error: e.message })); });
    up.write(data); up.end();
  });
});

server.listen(PORT, () => console.log(`SRCA EMS LLM proxy on :${PORT} (model ${MODEL})`));
