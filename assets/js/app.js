/* ============================================================
   App shell — hash router, views, event delegation, bootstrap.
   ============================================================ */
(function (KB) {
  "use strict";
  const { esc, el, $, $$, toast, sheet, closeSheet } = KB.UI;
  const R = KB.UI.render;

  const convo = loadConvo();          // AI conversation (persisted)
  let fromAsk = false;                // track evidence navigation origin

  function loadConvo() { try { return JSON.parse(localStorage.getItem("srca_convo")) || []; } catch { return []; } }
  function saveConvo() { try { localStorage.setItem("srca_convo", JSON.stringify(convo.slice(-40))); } catch {} }

  /* ---------------- Router ---------------- */
  function parseHash() {
    let h = (location.hash || "#/home").replace(/^#\//, "");
    let anchor = null, param = null;
    if (h.includes("~")) { [h, param] = h.split("~"); }
    const parts = h.split("/");
    return { route: parts[0] || "home", id: parts[1], param };
  }

  function navTo(hash) { location.hash = hash; }
  window.addEventListener("hashchange", render);

  function setActiveNav(route) {
    $$(".navbtn").forEach(b => b.classList.toggle("active", b.dataset.route === route ||
      (route === "protocol" && b.dataset.route === "protocols") ||
      ((route === "scope" || route === "settings" || route === "more") && b.dataset.route === "more")));
  }

  function render() {
    const { route, id, param } = parseHash();
    const view = $("#view");
    document.body.dataset.route = route === "protocol" ? "protocols" : route;
    const roleChip = $("#roleChip"); if (roleChip) { const l = KB.SCOPE.levelById(KB.CASE.get().practitioner); roleChip.textContent = l ? l.short : "—"; }
    setActiveNav(route);
    if (route !== "protocol") window.scrollTo(0, 0);
    switch (route) {
      case "home": return viewHome(view);
      case "protocols": return viewProtocols(view);
      case "protocol": return viewProtocol(view, id, param);
      case "ask": return viewAsk(view);
      case "triage": return viewTriage(view);
      case "meds": return viewMeds(view, param);
      case "scope": return viewScope(view);
      case "settings": return viewSettings(view);
      case "more": return viewMore(view);
      default: return viewHome(view);
    }
    window.scrollTo(0, 0);
  }

  /* ---------------- Views ---------------- */
  function viewHome(v) {
    const cs = KB.CASE.get();
    const cats = [
      ["Resuscitation","🫀","R"],["Cardiology","❤️","C"],["Medicine","💊","M"],
      ["Neurology","🧠","N"],["Trauma","🩹","T"],["Procedures","🛠️","P"],
      ["Special Care","🏥","S"],["General","📋","G"]
    ];
    v.innerHTML = `
      ${cs.complaint || cs.sbp!=null || cs.givenMeds.length ? R.caseBar(cs) : ""}
      <div class="section-title">Quick actions<span class="rule"></span></div>
      <div class="wrap">
        <a class="pill solid" href="#/ask">🤖 Ask AI</a>
        <a class="pill" href="#/triage">🎯 Triage</a>
        <button class="pill" data-quick="What next?">➡️ What next?</button>
        <a class="pill" href="#/meds">💉 Medications</a>
        <button class="pill danger" data-act="new-case">🔄 New case</button>
      </div>
      <div class="section-title">Search<span class="rule"></span></div>
      <div class="card"><div class="field">
        <input class="input" id="homeSearch" placeholder="Symptom, drug, protocol code, or a question — EN / عربي">
      </div><div id="homeResults"></div></div>
      <div class="section-title">Protocol library<span class="rule"></span></div>
      <div class="grid cols-2">
        ${cats.map(([name,ic,pref])=>{const n=KB.PROTOCOLS.filter(p=>p.category===name).length;return `
          <button class="card tile tappable" data-cat="${esc(name)}">
            <div class="ic">${ic}</div><b>${esc(name)}</b><small>${n} protocol${n!==1?"s":""}</small>
          </button>`}).join("")}
      </div>
      <div class="section-title">Demo cases<span class="rule"></span></div>
      <div class="grid cols-2">
        ${DEMOS.map((d,i)=>`<button class="card tile tappable" data-demo="${i}"><div class="ic">${d.ic}</div><b>${esc(d.title)}</b><small>${esc(d.sub)}</small></button>`).join("")}
      </div>
      <p class="provbanner mt2">⚕ Framework prototype. Content seeded on the SRCA CPG ${esc(KB.GUIDELINE.guideline_version)} structure and pending validation against the official source. Not for clinical use.</p>
    `;
    const si = $("#homeSearch");
    si.addEventListener("input", () => runSearch(si.value, $("#homeResults")));
  }

  function runSearch(q, out) {
    if (!q || q.trim().length < 2) { out.innerHTML = ""; return; }
    const { results, qConcepts } = KB.RETRIEVAL.retrieve(q, { caseState: KB.CASE.get(), intents: KB.INTENT.detect(q).intents, limit: 8 });
    if (!results.length) { out.innerHTML = `<p class="small muted mt">No match in loaded protocols. Try the AI assistant for interpretation.</p>`; return; }
    const chips = qConcepts.length ? `<div class="wrap" style="margin:8px 0">${qConcepts.map(c=>`<span class="badge info">${esc(KB.CONCEPTS[c].label)}</span>`).join("")}</div>` : "";
    out.innerHTML = chips + results.map(r => {
      const u = r.u;
      const href = u.kind === "med" ? `#/meds~${u.medId}` : `#/protocol/${u.code}~${u.anchor}`;
      return `<a class="card tappable" href="${href}" style="display:block;margin-top:8px;padding:11px 13px">
        <div class="row between"><b>${esc(u.title)}</b><span class="badge info">${esc(u.code)}</span></div>
        <p class="tiny muted" style="margin-top:3px">${esc((u.protoTitle||"").slice(0,60))} · ${(r.layers||[]).map(esc).join(" ")}</p>
      </a>`;
    }).join("");
  }

  function viewProtocols(v) {
    let h = `<div class="section-title">Protocols<span class="rule"></span></div>`;
    KB.CATEGORIES.forEach(cat => {
      const list = KB.PROTOCOLS.filter(p => p.category === cat);
      if (!list.length) return;
      h += `<div class="section-title">${esc(cat)}<span class="rule"></span></div>`;
      h += list.map(p => `<a class="card tappable" href="#/protocol/${p.code}" style="display:block;margin-bottom:8px">
        <div class="band"><span class="code">${esc(p.code)}</span><span class="band-title">${esc(p.title.split("—")[0].split("(")[0].trim())}</span><span class="spacer"></span><span class="arrow">›</span></div>
        <p class="tiny muted" style="margin-top:2px">p.${p.page} · ${p.sections.length} sections${p.related.length?" · links: "+p.related.join(", "):""}</p>
      </a>`).join("");
    });
    v.innerHTML = h;
  }

  function viewProtocol(v, code, anchor) {
    const p = KB.protoByCode(code);
    if (!p) { v.innerHTML = `<div class="card">Protocol ${esc(code)} not found.</div>`; return; }
    let h = `<div class="row between" style="margin-bottom:10px">
      <button class="btn ghost sm" data-nav="${fromAsk?'#/ask':'#/protocols'}">← ${fromAsk?'Back to answer':'Protocols'}</button>
      <div class="wrap">${prevNextEv(code, anchor)}</div>
    </div>`;
    h += R.protocolDoc(p, anchor);
    if (p.proc) { const pr = KB.procById(p.proc); if (pr) h += procDetail(pr); }
    // Ask-this quick actions bar
    h += `<div class="askthis">
      ${["Explain this","Apply to my patient","When does this apply?","What is the next step?","Which practitioner?","Does this affect triage?"].map(a=>`<button class="pill" data-askbar="${esc(a)}">${esc(a)}</button>`).join("")}
    </div>`;
    v.innerHTML = h;
    if (anchor) {
      const t = $("#a-" + CSS.escape(anchor));
      if (t) { setTimeout(() => { t.scrollIntoView({ behavior: "smooth", block: "center" }); t.classList.add("hl"); }, 60); }
    }
    fromAsk = false;
  }

  function prevNextEv(code, anchor) {
    const p = KB.protoByCode(code); if (!p || !anchor) return "";
    const i = p.sections.findIndex(s => s.a === anchor);
    if (i < 0) return "";
    let h = "";
    if (i > 0) h += `<a class="btn ghost sm" href="#/protocol/${code}~${p.sections[i-1].a}">‹ Prev</a>`;
    if (i < p.sections.length - 1) h += `<a class="btn ghost sm" href="#/protocol/${code}~${p.sections[i+1].a}">Next ›</a>`;
    return h;
  }

  function procDetail(pr) {
    const sc = KB.SCOPE_ENGINE.check(pr.actionId, KB.CASE.get().practitioner);
    return `<div class="card raised-lg mt"><div class="band"><span class="code">SKILL</span><span class="band-title">${esc(pr.name)}</span></div>
      ${sc?R.scopeCard(sc):""}
      ${sec("Indications", pr.indications)}${sec("Contraindications", pr.contraindications)}${sec("Equipment", pr.equipment)}
      <h4>Steps</h4><ol style="margin-left:18px">${pr.steps.map(s=>`<li style="margin:5px 0">${esc(s)}</li>`).join("")}</ol>
      ${sec("Confirmation", pr.confirmation)}${sec("Complications", pr.complications)}${sec("If it fails", pr.failed)}</div>`;
    function sec(h, items){ return items&&items.length?`<h4>${esc(h)}</h4><ul>${items.map(i=>`<li>${esc(i)}</li>`).join("")}</ul>`:""; }
  }

  function viewAsk(v) {
    const cs = KB.CASE.get();
    v.innerHTML = `
      ${R.caseBar(cs)}
      ${cs.triage ? `<div class="mt">${R.triageResultCard(cs.triage)}</div>` : ""}
      <div class="section-title">Quick actions<span class="rule"></span></div>
      <div class="askthis" style="position:static">
        ${["What next?","Triage now?","Dose?","Contraindications?","Indications?","Alternative?","Reassess","My scope","Medical Control?","Destination?","Show evidence"].map(a=>`<button class="pill" data-quick="${esc(a)}">${esc(a)}</button>`).join("")}
      </div>
      <div class="chat mt2" id="chat">${convo.map(renderTurn).join("")}</div>
      <div style="height:8px"></div>
    `;
    const chat = $("#chat");
    chat.scrollIntoView({ block: "end" });
    if (!convo.length) chat.innerHTML = `<div class="card"><p class="small muted">Ask anything clinical — full sentences, abbreviations, or field shorthand, EN or عربي. e.g. “18 kg kid wheezing badly, sats 86, becoming sleepy, what now?”</p></div>`;
  }

  function renderTurn(turn) {
    if (turn.role === "user") return `<div class="msg user"><div class="bubble">${esc(turn.text)}</div></div>`;
    return `<div class="msg ai">${R.answerHTML(turn.ans)}
      <div class="wrap" style="margin-top:8px">${(turn.ans.__suggest||[]).map(s=>`<button class="pill" data-quick="${esc(s)}">${esc(s)}</button>`).join("")}</div></div>`;
  }

  function ask(text) {
    if (!text || !text.trim()) return;
    convo.push({ role: "user", text: text.trim() });
    const chat = $("#chat"); if (chat) { chat.insertAdjacentHTML("beforeend", renderTurn(convo[convo.length-1])); chat.insertAdjacentHTML("beforeend", `<div class="msg ai" id="pending"><div class="card"><div class="typing"><i></i><i></i><i></i></div></div></div>`); chat.scrollIntoView({block:"end"}); window.scrollTo(0,1e6); }
    setTimeout(() => {
      const ans = KB.ASSISTANT.answer(text.trim());
      ans.__suggest = suggest(ans);
      convo.push({ role: "ai", ans });
      saveConvo();
      const p = $("#pending"); if (p) p.remove();
      if (chat) { chat.insertAdjacentHTML("beforeend", renderTurn(convo[convo.length-1])); window.scrollTo(0,1e6); }
      refreshCaseBars();
    }, 180);
  }
  function suggest(ans) {
    const s = [];
    if (ans.intents.includes("dose")) s.push("Contraindications?","Alternative?");
    if (ans.meta.pathway) s.push("What next?","Triage now?","Show evidence");
    return [...new Set(s)].slice(0,4);
  }

  function viewTriage(v) { KB.WIZARD.html(v); }

  function viewMeds(v, openId) {
    let h = `<div class="section-title">Medications<span class="rule"></span></div>
      <div class="card"><div class="field"><input class="input" id="medSearch" placeholder="Search drug / indication"></div></div>
      <div id="medList" class="mt"></div>`;
    v.innerHTML = h;
    const list = $("#medList");
    const draw = (q="") => {
      const ql = q.toLowerCase();
      const meds = KB.MEDS.filter(m => !ql || [m.generic,...(m.aka||[]),...m.indications].join(" ").toLowerCase().includes(ql));
      list.innerHTML = meds.map(m => `<button class="card tappable" data-med="${m.id}" style="display:block;width:100%;text-align:start;margin-bottom:8px">
        <div class="row between"><b>${esc(m.generic)}</b><span class="badge ${m.medicalControl?'mc':'info'}">${m.medicalControl?'MC':esc(m.class.split(" ")[0])}</span></div>
        <p class="tiny muted" style="margin-top:3px">${esc(m.indications[0]||"")}</p></button>`).join("");
    };
    draw();
    $("#medSearch").addEventListener("input", e => draw(e.target.value));
    if (openId) openMed(openId);
  }

  function openMed(id) {
    const m = KB.medById(id); if (!m) return;
    const cs = KB.CASE.get();
    const res = KB.MEDCALC.calc(id, { weight: cs.weight, ageGroup: cs.ageGroup });
    const actId = KB.SCOPE_ENGINE.actionForMed(id);
    const sc = actId ? KB.SCOPE_ENGINE.check(actId, cs.practitioner) : null;
    const secL = (h, items) => items&&items.length?`<h4>${esc(h)}</h4><ul>${items.map(i=>`<li>${esc(i)}</li>`).join("")}</ul>`:"";
    const body = `
      <div class="row between"><b style="font-size:16px">${esc(m.generic)}</b><span class="badge info">${esc(m.class)}</span></div>
      <p class="tiny muted">aka ${esc((m.aka||[]).join(", "))}</p>
      ${sc?R.scopeCard(sc):""}
      <div class="section-title">Calculator<span class="rule"></span></div>
      <div class="row" style="gap:8px"><div class="field" style="flex:1"><label>Weight (kg)</label><input class="input" id="calcWt" type="number" value="${cs.weight||''}" placeholder="kg"></div>
      <div class="field" style="flex:1"><label>Group</label><select class="input" id="calcGrp"><option value="adult" ${cs.ageGroup!=='peds'&&cs.ageGroup!=='infant'?'selected':''}>Adult</option><option value="peds" ${cs.ageGroup==='peds'?'selected':''}>Pediatric</option><option value="infant" ${cs.ageGroup==='infant'?'selected':''}>Infant</option></select></div></div>
      <div id="calcOut" class="mt">${R.calcCard(res)}</div>
      ${secL("Indications", m.indications)}
      ${secL("Contraindications", m.contraindications)}
      ${secL("Cautions", m.cautions)}
      ${m.alternatives&&m.alternatives.length?secL("Alternatives / escalation", m.alternatives):""}
      <div class="wrap mt">${R.evLink(KB.ASSISTANT.ev(m.citation.protocol, m.citation.anchor, m.generic+" — source"))}</div>
    `;
    sheet(null, body, (root) => {
      const recalc = () => {
        const wt = parseFloat($("#calcWt").value);
        const grp = $("#calcGrp").value;
        $("#calcOut").innerHTML = R.calcCard(KB.MEDCALC.calc(id, { weight: isNaN(wt)?undefined:wt, ageGroup: grp }));
      };
      $("#calcWt").addEventListener("input", recalc);
      $("#calcGrp").addEventListener("change", recalc);
    });
  }

  function viewScope(v) {
    const cs = KB.CASE.get();
    let h = `<div class="section-title">Practitioner scope<span class="rule"></span></div>
      <div class="card"><div class="field"><label>Your classification</label>
      <select class="input" id="roleSel">${KB.SCOPE.levels.map(l=>`<option value="${l.id}" ${cs.practitioner===l.id?'selected':''}>${esc(l.name)}</option>`).join("")}</select></div>
      <p class="tiny muted mt">Classifications are configurable — replace with the official SRCA Scope of Practice appendix on ingestion.</p></div>
      <div class="card mt"><div class="field"><label>Filter</label>
      <select class="input" id="scopeFilter"><option value="mine">My scope</option><option value="all">All actions</option>${KB.SCOPE.levels.map(l=>`<option value="lvl:${l.id}">${esc(l.short)}</option>`).join("")}<option value="mc">Medical Control</option></select></div></div>
      <div id="scopeList" class="mt"></div>`;
    v.innerHTML = h;
    const draw = () => {
      const role = cs.practitioner; const f = $("#scopeFilter").value;
      let acts = KB.SCOPE.actions.slice();
      if (f === "mine") acts = acts.filter(a => a.authorized.includes(role));
      else if (f === "mc") acts = acts.filter(a => a.mc);
      else if (f.startsWith("lvl:")) { const id=f.slice(4); acts = acts.filter(a => a.authorized.includes(id)); }
      $("#scopeList").innerHTML = acts.map(a => {
        const ok = a.authorized.includes(role);
        return `<a class="card tappable" href="#/protocol/${a.citation.protocol}~${a.citation.anchor}" style="display:block;margin-bottom:8px;padding:11px 13px">
          <div class="row between"><b>${esc(a.label)}</b><span class="badge ${!ok?'crit':a.mc?'mc':'ok'}">${!ok?'RESTRICTED':a.mc?'MEDICAL CONTROL':'AUTHORIZED'}</span></div>
          <p class="tiny muted" style="margin-top:3px">Levels: ${a.authorized.map(id=>esc(KB.SCOPE.levelById(id).short)).join(", ")} · ${esc(a.citation.protocol)}</p></a>`;
      }).join("") || `<p class="small muted">No actions for this filter.</p>`;
    };
    draw();
    $("#roleSel").addEventListener("change", e => { KB.CASE.setRole(e.target.value); toast("Role set: "+KB.SCOPE.levelById(e.target.value).short); draw(); refreshCaseBars(); });
    $("#scopeFilter").addEventListener("change", draw);
  }

  function viewSettings(v) {
    const cfg = KB.LLM.get();
    v.innerHTML = `<div class="section-title">Settings — AI provider<span class="rule"></span></div>
      <div class="card">
        <p class="small">The assistant runs in <b>Demo RAG mode</b> by default: fully deterministic, offline, no API key. Optionally point it at a backend proxy you deploy that holds the key server-side (recommended). No secret is stored in this client.</p>
        <div class="field mt"><label>Mode</label><select class="input" id="llmMode">
          <option value="demo" ${cfg.mode==='demo'?'selected':''}>Demo RAG (offline, deterministic)</option>
          <option value="backend" ${cfg.mode==='backend'?'selected':''}>Backend proxy (LLM)</option></select></div>
        <div class="field mt"><label>Backend proxy URL</label><input class="input" id="llmUrl" value="${esc(cfg.backendUrl||'')}" placeholder="https://your-proxy.example/api/chat"></div>
        <p class="tiny muted mt">See <b>server/proxy.example.js</b> in the repo for a sample serverless proxy that keeps your key secret.</p>
        <button class="btn primary block mt" data-act="save-llm">Save</button>
      </div>
      <div class="section-title">Data & version<span class="rule"></span></div>
      <div class="card">
        <p class="small">${esc(KB.GUIDELINE.source_document)} · <b>${esc(KB.GUIDELINE.guideline_version)}</b></p>
        <p class="tiny muted">${esc(KB.TRIAGE.FRAMEWORK.source)}</p>
        <button class="btn block mt" data-act="run-tests">▶ Run clinical QA suite</button>
        <div id="qaOut" class="mt"></div>
      </div>`;
    $("#qaOut") && renderQAlink();
  }
  function renderQAlink() {}

  function viewMore(v) {
    v.innerHTML = `<div class="section-title">More<span class="rule"></span></div>
      <div class="grid cols-2">
        <a class="card tile tappable" href="#/scope"><div class="ic">🧑‍⚕️</div><b>Practitioner scope</b><small>Authorization matrix</small></a>
        <a class="card tile tappable" href="#/meds"><div class="ic">💉</div><b>Medications</b><small>Drug DB + calculator</small></a>
        <a class="card tile tappable" href="#/protocols"><div class="ic">📚</div><b>All protocols</b><small>Full library</small></a>
        <a class="card tile tappable" href="#/settings"><div class="ic">⚙️</div><b>Settings</b><small>AI · version · QA</small></a>
      </div>
      <div class="card mt2"><b>About</b><p class="small muted mt">Intelligent EMS clinical reference built on the SRCA CPG framework. Retrieval (exact→synonym→semantic→context→intent→cross-protocol), deterministic triage & dose engines, scope-of-practice checking, and one-tap protocol evidence.</p></div>`;
  }

  function refreshCaseBars() {
    const { route } = parseHash();
    if (route === "ask" || route === "home") render();
  }

  /* ---------------- Demo cases ---------------- */
  const DEMOS = [
    { ic:"❤️", title:"STEMI", sub:"58M chest pain", seed:"58yo male crushing chest pain, diaphoretic, BP 138/84, HR 88, SpO2 96, ECG inferior STEMI. Reports took sildenafil last night.", q:"What do I do now and can I give nitro?" },
    { ic:"🫁", title:"Peds resp", sub:"18kg wheeze", seed:"18 kg kid wheezing badly, sats 86, becoming sleepy", q:"what now?" },
    { ic:"⚡", title:"SVT", sub:"HR 190", seed:"SVT HR 190 BP 120/80, stable, tried vagal no change", q:"what next?" },
    { ic:"💉", title:"Anaphylaxis", sub:"allergic + SOB", seed:"25F bee sting, hives, throat tightening, wheeze, BP 88/50", q:"dose of epinephrine?" },
    { ic:"🧠", title:"Seizure", sub:"active fitting", seed:"22M actively seizing 6 minutes, BGL 90", q:"what do I give and dose?" },
    { ic:"🍬", title:"Hypoglycemia", sub:"AMS diabetic", seed:"70F diabetic, confused, sugar 45, no IV yet", q:"what next?" },
    { ic:"🩸", title:"Hemorrhage", sub:"shock", seed:"30M stabbed thigh, spurting blood, pale, BP 82/50, HR 130", q:"what next and triage?" },
    { ic:"🫀", title:"Cardiac arrest", sub:"VF", seed:"adult collapsed, no pulse, VF on monitor", q:"what next?" }
  ];
  function runDemo(i) {
    const d = DEMOS[i];
    KB.CASE.reset();
    KB.CASE.ingest(d.seed);
    convo.length = 0; convo.push({ role:"user", text: d.seed + " — " + d.q });
    navTo("#/ask");
    setTimeout(() => { const ans = KB.ASSISTANT.answer(d.seed + " " + d.q); ans.__suggest = suggest(ans); convo.push({role:"ai",ans}); saveConvo(); render(); }, 60);
  }

  /* ---------------- Event delegation ---------------- */
  document.addEventListener("click", (e) => {
    const t = e.target.closest("[data-nav],[data-cat],[data-demo],[data-quick],[data-med],[data-act],[data-wiz],[data-opt],[data-askthis],[data-askbar],[data-ev]");
    if (!t) return;
    if (t.dataset.ev) { fromAsk = (parseHash().route === "ask" || parseHash().route === "protocol"); return; } // let hash nav proceed
    if (t.hasAttribute("data-nav")) { e.preventDefault(); navTo(t.dataset.nav); return; }
    if (t.dataset.cat) { document.body.dataset.route = "protocols"; setActiveNav("protocols"); showCategory(t.dataset.cat); window.scrollTo(0,0); return; }
    if (t.dataset.demo) { runDemo(+t.dataset.demo); return; }
    if (t.dataset.quick) { navTo("#/ask"); setTimeout(()=>ask(t.dataset.quick), 40); return; }
    if (t.dataset.med) { openMed(t.dataset.med); return; }
    if (t.dataset.askthis) { const [code,anchor]=t.dataset.askthis.split("~"); const p=KB.protoByCode(code); const sec=KB.sectionByAnchor(code,anchor); askAboutSection(p,sec); return; }
    if (t.dataset.askbar) { const {id,param}=parseHash(); const p=KB.protoByCode(id); navTo("#/ask"); setTimeout(()=>ask(`${t.dataset.askbar} (${p?p.code:''} ${param||''})`),40); return; }
    if (t.dataset.act) { doAction(t.dataset.act); return; }
    if (t.hasAttribute("data-wiz")) { KB.WIZARD.handle(t.dataset.wiz, { container: $("#view") }); return; }
    if (t.hasAttribute("data-opt")) { KB.WIZARD.handleOption(+t.dataset.opt, { container: $("#view") }); return; }
  });

  function showCategory(cat) {
    const v = $("#view");
    const list = KB.PROTOCOLS.filter(p => p.category === cat);
    v.innerHTML = `<div class="row between" style="margin-bottom:10px"><button class="btn ghost sm" data-nav="#/home">← Home</button><b>${esc(cat)}</b></div>` +
      list.map(p => `<a class="card tappable" href="#/protocol/${p.code}" style="display:block;margin-bottom:8px">
        <div class="band"><span class="code">${esc(p.code)}</span><span class="band-title">${esc(p.title.split("—")[0].split("(")[0].trim())}</span><span class="spacer"></span>›</div>
        <p class="tiny muted" style="margin-top:2px">p.${p.page} · ${p.sections.length} sections</p></a>`).join("");
  }

  function askAboutSection(p, sec) {
    if (!p || !sec) return;
    const actions = ["Explain this","What does this mean?","Apply this to my patient","When does this apply?","When does this not apply?","What is the next step?","Which practitioner can perform this?","Does this affect triage level?"];
    sheet("Ask AI about: " + sec.h, `<p class="small muted">${esc(p.code)} · ${esc(sec.h)}</p>
      <div class="stack mt">${actions.map(a=>`<button class="btn block ghost" data-askq="${esc(a)}">${esc(a)}</button>`).join("")}</div>`, (root)=>{
      root.querySelectorAll("[data-askq]").forEach(b => b.addEventListener("click", () => {
        closeSheet(); navTo("#/ask");
        setTimeout(()=>ask(`${b.dataset.askq} — re: ${p.code} ${sec.h} ("${sectionSnippet(sec)}")`), 60);
      }));
    });
  }
  function sectionSnippet(sec){ if(sec.type==='text')return sec.md.slice(0,80); if(sec.items)return sec.items[0]; if(sec.steps)return sec.steps[0]; return sec.h; }

  function doAction(a) {
    if (a === "new-case") {
      KB.CASE.reset(); convo.length = 0; saveConvo(); KB.WIZARD.reset();
      toast("New case started"); render();
    } else if (a === "save-llm") {
      KB.LLM.set({ mode: $("#llmMode").value, backendUrl: $("#llmUrl").value.trim() });
      toast("Saved · " + ($("#llmMode").value === "backend" ? "Backend proxy" : "Demo RAG"));
    } else if (a === "run-tests") {
      const out = $("#qaOut");
      if (!KB.QA) { out.innerHTML = `<p class="small muted">QA suite not loaded (tests/qa-suite.js).</p>`; return; }
      const r = KB.QA.run();
      out.innerHTML = `<div class="inset"><span class="emboss">RESULTS</span>
        <b style="display:block;font-size:18px;color:${r.failed?'var(--warn)':'var(--ok)'}">${r.passed}/${r.total} passed</b>
        <div class="tiny mono muted" style="max-height:260px;overflow:auto;margin-top:6px">${r.details.map(d=>`${d.ok?'✅':'❌'} ${esc(d.name)}${d.ok?'':' — '+esc(d.msg)}`).join("<br>")}</div></div>`;
    }
  }

  /* ---------------- Ask input (fixed bar) ---------------- */
  function wireAskBar() {
    $("#askForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const inp = $("#askInput");
      const val = inp.value; inp.value = "";
      if (parseHash().route !== "ask") navTo("#/ask");
      setTimeout(()=>ask(val), 30);
    });
  }

  /* ---------------- Bootstrap ---------------- */
  function boot() {
    KB.RETRIEVAL.build();
    document.addEventListener("case:changed", () => {});
    wireAskBar();
    if (!location.hash) location.hash = "#/home";
    render();
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(()=>{});
  }
  document.addEventListener("DOMContentLoaded", boot);
  KB.APP = { ask, runDemo, render };
})(window.KB = window.KB || {});
