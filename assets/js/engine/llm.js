/* ============================================================
   LLM provider configuration — SECURE by default.
   • Default mode = "demo" (deterministic, offline, no secret).
   • Optional "backend" mode = a proxy URL you deploy that holds
     the API key server-side (recommended). See server/proxy.example.js.
   • No API key is embedded in this client. Pasting a raw key is
     intentionally NOT offered as the default path.
   The provider can be swapped without touching clinical logic:
   the assistant only calls LLM.enabled()/LLM.complete().
   ============================================================ */
(function (KB) {
  "use strict";
  const KEY = "srca_llm_cfg";
  let cfg = load() || { mode: "demo", backendUrl: "", model: "claude" };

  function load() { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch {} }
  function get() { return { ...cfg }; }
  function set(next) { cfg = { ...cfg, ...next }; save(); }
  function enabled() { return cfg.mode === "backend" && !!cfg.backendUrl; }

  // Optional: send retrieved evidence + question to a backend proxy that
  // performs generation. Returns null on failure so the deterministic
  // composer remains the fallback (app stays useful offline).
  async function complete(payload) {
    if (!enabled()) return null;
    try {
      const res = await fetch(cfg.backendUrl, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model: cfg.model, ...payload })
      });
      if (!res.ok) return null;
      const data = await res.json();
      return data.text || data.completion || null;
    } catch { return null; }
  }

  KB.LLM = { get, set, enabled, complete };
})(window.KB = window.KB || {});
