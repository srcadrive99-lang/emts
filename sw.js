/* Service worker — offline shell for protocol / triage / med functions.
   AI functions that require a backend proxy need connectivity; the
   deterministic Demo RAG mode and all protocol data work offline. */
const CACHE = "srca-ems-v1";
const ASSETS = [
  "./", "./index.html", "./manifest.webmanifest",
  "./assets/css/app.css",
  "./assets/icons/icon.svg", "./assets/icons/icon-maskable.svg",
  "./assets/js/data/synonyms.js", "./assets/js/data/medications.js",
  "./assets/js/data/scope.js", "./assets/js/data/procedures.js",
  "./assets/js/data/triage.js", "./assets/js/data/protocols.js",
  "./assets/js/engine/retrieval.js", "./assets/js/engine/caseState.js",
  "./assets/js/engine/intent.js", "./assets/js/engine/triageEngine.js",
  "./assets/js/engine/medCalc.js", "./assets/js/engine/scopeEngine.js",
  "./assets/js/engine/llm.js", "./assets/js/engine/assistant.js",
  "./assets/js/ui/dom.js", "./assets/js/ui/render.js", "./assets/js/ui/wizard.js",
  "./tests/qa-suite.js", "./assets/js/app.js"
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET") return;
  // network-first for backend AI calls; cache-first for app shell
  if (url.pathname.includes("/api/")) return;
  e.respondWith(
    caches.match(e.request).then(hit => hit || fetch(e.request).then(res => {
      const copy = res.clone();
      if (res.ok && url.origin === location.origin) caches.open(CACHE).then(c => c.put(e.request, copy));
      return res;
    }).catch(() => hit))
  );
});
