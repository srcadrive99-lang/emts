/* ============================================================
   Triage Wizard — sequential, branching, deterministic.
   Guided mode: one question at a time, dynamic skipping.
   Quick mode: NL scenario → extract vars → confirm → engine.
   Both end in KB.TRIAGE_ENGINE.
   ============================================================ */
(function (KB) {
  "use strict";
  const { esc, el, toast } = KB.UI;

  let vars = {};        // wizard scratch variables
  let order = [];       // resolved visible step order
  let idx = 0;
  let mode = "menu";    // menu | guided | quick | result

  function reset() { vars = {}; idx = 0; mode = "menu"; }
  function seedFromCase() {
    const cs = KB.CASE.get();
    vars = KB.TRIAGE_ENGINE.varsFromCase(cs);
    // keep only defined
    Object.keys(vars).forEach(k => { if (vars[k] === undefined || vars[k] === false && k!=="arrest") {} });
  }

  function visibleSteps() {
    return KB.TRIAGE.WIZARD.filter(s => !s.showIf || s.showIf(vars));
  }

  function html(container) {
    const cs = KB.CASE.get();
    let h = `<div class="section-title">Triage Wizard<span class="rule"></span>
      <span class="badge info">${esc(KB.TRIAGE.FRAMEWORK.version)}</span></div>`;

    if (mode === "menu") {
      h += `<div class="card raised-lg">
        <div class="band"><span class="code">TRIAGE</span><span class="band-title">Determine acuity</span></div>
        <p class="small muted">The AI interprets your input; a validated rule engine decides the level. Framework thresholds are placeholders — validate against the official SRCA triage source.</p>
        <div class="stack mt">
          <button class="btn primary block" data-wiz="guided">▶ Guided triage (step-by-step)</button>
          <button class="btn block" data-wiz="quick">⚡ Quick triage (type a scenario)</button>
        </div>
      </div>`;
      if (cs.triage) h += `<div class="section-title">Current result<span class="rule"></span></div>` + KB.UI.render.triageResultCard(cs.triage);
      if (cs.triageHistory && cs.triageHistory.length) h += historyCard(cs);
      container.innerHTML = h; return;
    }

    if (mode === "quick") {
      h += `<div class="card raised-lg">
        <div class="band"><span class="code">⚡</span><span class="band-title">Quick triage</span><span class="spacer"></span><button class="btn sm ghost" data-wiz="menu">Back</button></div>
        <div class="field"><label>Describe the patient</label>
          <textarea class="input" id="quickInput" rows="3" placeholder="e.g., 67M chest pain, pale, BP 82/50, GCS 15, SpO2 93"></textarea></div>
        <button class="btn primary block mt" data-wiz="quick-run">Extract & assess</button>
        <div id="quickOut"></div>
      </div>`;
      container.innerHTML = h; return;
    }

    if (mode === "guided") {
      order = visibleSteps();
      if (idx >= order.length) { mode = "result"; return html(container); }
      const step = order[idx];
      const res = KB.TRIAGE_ENGINE.evaluate(vars);
      // progress
      h += `<div class="wizprog">${order.map((s,i)=>`<div class="step ${i<idx?'done':i===idx?'cur':''}"></div>`).join("")}</div>`;
      // live summary
      h += `<div class="inset row between" style="margin-bottom:12px">
        <div><span class="emboss">LIVE SEVERITY</span><b style="display:block">Level ${res.level} · ${esc(res.name)}</b></div>
        <div class="level-badge ${res.cls}" style="width:46px;height:46px;border-radius:12px"><b style="font-size:18px">${res.level}</b></div>
      </div>`;
      if (res.critical) h += `<div class="block-warn" style="margin-bottom:12px"><b style="color:var(--crit)">⚠ CRITICAL CRITERION MET</b> — ${esc(res.why)}. You may continue for completeness or exit to case.</div>`;

      h += `<div class="card raised-lg">
        <div class="row between"><span class="emboss">STEP ${idx+1} / ${order.length}</span>
          <button class="btn sm ghost" data-wiz="menu">Exit</button></div>
        <h3 style="margin:8px 0 4px;color:var(--brand-ink)">${esc(step.title)}</h3>`;
      if (step.kind === "choice") {
        h += step.options.map((o,i)=>`<button class="opt ${optSel(step,o)}" data-opt="${i}"><span class="k">${i+1}</span><span>${esc(o.label)}</span>${o.critical?'<span class="badge crit" style="margin-inline-start:auto">CRIT</span>':''}</button>`).join("");
      } else if (step.kind === "number") {
        const cur = vars[step.key] != null ? vars[step.key] : "";
        h += `<div class="field mt"><input class="input" id="wizNum" type="number" inputmode="decimal" min="${step.min||0}" max="${step.max||999}" value="${cur}" placeholder="Enter value or skip"></div>
          <div class="row mt" style="gap:8px"><button class="btn primary" data-wiz="num-ok">Set</button><button class="btn ghost" data-wiz="num-skip">Skip</button></div>`;
      }
      h += `<div class="row between mt2">
        <button class="btn ghost sm" data-wiz="back" ${idx===0?'disabled':''}>← Back</button>
        <button class="btn sm" data-wiz="skip">Skip →</button>
      </div></div>`;
      container.innerHTML = h; return;
    }

    if (mode === "result") {
      const res = KB.TRIAGE_ENGINE.evaluate(vars);
      KB.CASE.setTriage(res);
      h += `<div class="card raised-lg"><div class="band"><span class="code">RESULT</span><span class="band-title">Triage determination</span></div>`;
      h += KB.UI.render.triageResultCard(res);
      const miss = KB.TRIAGE_ENGINE.missing(vars);
      if (miss.length) h += `<p class="small muted mt">Not entered: ${miss.map(esc).join(", ")} — result uses available data.</p>`;
      h += `<div class="wrap mt2">
        <button class="btn primary" data-wiz="save">SAVE CASE</button>
        <button class="btn ghost" data-wiz="edit">EDIT ANSWERS</button>
        <button class="btn ghost" data-wiz="reset">RESET</button>
        <button class="btn ghost" data-nav="#/ask">EXIT TO CASE</button>
      </div></div>`;
      container.innerHTML = h; return;
    }
  }
  function optSel(step, o) {
    return Object.entries(o.set||{}).every(([k,v]) => vars[k] === v) && Object.keys(o.set||{}).length ? "sel" : "";
  }

  function historyCard(cs) {
    return `<div class="section-title">Triage history<span class="rule"></span></div>
      <div class="card"><ul style="margin-left:16px">${cs.triageHistory.map(h=>`<li><b>${esc(h.note)}</b> — ${esc(h.why||"")}</li>`).join("")}</ul></div>`;
  }

  // event handling from app router (delegated)
  function handle(action, ctx) {
    const container = ctx.container;
    if (action === "guided") { seedFromCase(); mode = "guided"; idx = 0; }
    else if (action === "quick") { mode = "quick"; }
    else if (action === "menu") { mode = "menu"; }
    else if (action === "back") { if (idx>0) idx--; }
    else if (action === "skip") { idx++; }
    else if (action === "num-skip") { idx++; }
    else if (action === "num-ok") {
      const v = parseFloat(KB.UI.$("#wizNum").value);
      const step = order[idx]; if (!isNaN(v)) vars[step.key] = v;
      // sync some vars into case
      syncToCase(step.key, v); idx++;
    }
    else if (action === "num-input") {}
    else if (action === "quick-run") { quickRun(container); return; }
    else if (action === "save") { toast("Triage saved to case"); location.hash = "#/ask"; return; }
    else if (action === "edit") { mode = "guided"; idx = 0; }
    else if (action === "reset") { reset(); }
    html(container);
  }

  function handleOption(optIdx, ctx) {
    const step = order[idx];
    const o = step.options[optIdx];
    Object.assign(vars, o.set || {});
    // sync into real case where meaningful
    Object.entries(o.set||{}).forEach(([k,v]) => syncToCase(k, v));
    idx++;
    html(ctx.container);
  }

  function syncToCase(k, v) {
    const cs = KB.CASE.get();
    const passthrough = ["spo2","sbp","hr","gcs","pain","ageGroup","responsive","airwayThreat","severeRespDistress","silentChest","majorHemorrhage","focalNeuro","seizing","arrest","perfusion"];
    if (passthrough.includes(k)) { cs[k] = v; KB.CASE.save(); }
  }

  function quickRun(container) {
    const txt = KB.UI.$("#quickInput").value.trim();
    if (!txt) { toast("Type a scenario"); return; }
    KB.CASE.ingest(txt);              // extract into the live case
    seedFromCase();
    const res = KB.TRIAGE_ENGINE.evaluate(vars);
    KB.CASE.setTriage(res);
    const cs = KB.CASE.get();
    const understood = [];
    [["age","y"],["sbp",""],["hr",""],["spo2","%"],["gcs",""],["pain","/10"]].forEach(([k,u])=>{ if(cs[k]!=null) understood.push(`${k.toUpperCase()} ${cs[k]}${u}`); });
    if (cs.complaint) understood.unshift(cs.complaint);
    const miss = KB.TRIAGE_ENGINE.missing(vars);
    let out = `<div class="inset mt"><span class="emboss">UNDERSTOOD</span><p class="small">${understood.length?understood.map(esc).join(" · "):"(no discrete variables parsed)"}</p></div>`;
    out += KB.UI.render.triageResultCard(res);
    if (miss.length) out += `<div class="block-warn mt"><b>Missing decisive values:</b> ${miss.map(esc).join(", ")}. <button class="btn sm" data-wiz="guided" style="margin-top:6px">Open guided wizard</button></div>`;
    out += `<div class="wrap mt2"><button class="btn primary" data-wiz="save">SAVE CASE</button><button class="btn ghost" data-nav="#/ask">EXIT TO CASE</button></div>`;
    KB.UI.$("#quickOut").innerHTML = out;
  }

  KB.WIZARD = { html, handle, handleOption, reset, get mode() { return mode; } };
})(window.KB = window.KB || {});
