/* Renderers: answer blocks, case bar, protocol doc, med/scope/triage cards */
(function (KB) {
  "use strict";
  const { esc, el } = KB.UI;

  function evLink(e) {
    return `<a class="evidence-link" href="#/protocol/${esc(e.code)}~${esc(e.anchor)}" data-ev="1">
      <span>${esc(e.label)}</span><span class="arrow">→</span></a>`;
  }

  /* ---- assistant answer ---- */
  function answerHTML(ans) {
    let h = `<div class="card answer raised-lg">
      <div class="band"><span class="code">AI</span><span class="band-title">Assistant</span>
      <span class="spacer"></span>${KB.LLM.enabled() ? '<span class="badge info">LLM</span>' : '<span class="badge ok">DEMO RAG</span>'}</div>`;
    ans.blocks.forEach(b => { h += block(b); });
    // follow-up quick actions
    h += `</div>`;
    return h;
  }

  function block(b) {
    switch (b.t) {
      case "lead": return `<p style="font-weight:800;font-size:15.5px;color:var(--brand-ink)">${esc(b.text)}</p>`;
      case "para": return `<p>${esc(b.text)}</p>`;
      case "apply": return `<div class="block-evidence"><h4>Applies to this patient</h4><p>${esc(b.text)}</p></div>`;
      case "general": return `<div class="block-general"><span class="evtag l4">L4 · GENERAL</span> <p style="margin-top:6px">${esc(b.text)}</p><p class="tiny muted">General medical knowledge — not an SRCA protocol instruction.</p></div>`;
      case "section": return `<h4>${esc(b.h)} ${b.ev1 ? '<span class="evtag l1">L1 · SRCA TEXT</span>' : ''}</h4><ul>${(b.items||[]).map(i=>`<li>${esc(i)}</li>`).join("")}</ul>`;
      case "steps": return `<h4>${esc(b.h)}</h4><ol style="margin:6px 0 6px 18px">${(b.items||[]).map(i=>`<li style="margin:4px 0">${esc(i)}</li>`).join("")}</ol>`;
      case "warn": return `<div class="block-warn"><h4 style="color:var(--crit);margin-top:0">${esc(b.h||"Warning")}</h4><ul>${(b.items||[]).map(i=>`<li>${esc(i)}</li>`).join("")}</ul></div>`;
      case "scope": return scopeCard(b.sc, b.showEscalation);
      case "calc": return calcCard(b.res);
      case "triage": return triageResultCard(b.res, true);
      case "evidence": return `<h4>Source evidence</h4><div class="wrap" style="margin-top:4px">${b.links.map(evLink).join("")}</div>`;
      case "prov": return KB.GUIDELINE.verified ? "" : `<p class="tiny muted" style="margin-top:10px">Guideline: ${esc(KB.GUIDELINE.source_document)} ${esc(KB.GUIDELINE.guideline_version)}. Seeded content pending validation against the official source — not for clinical use.</p>`;
      default: return "";
    }
  }

  function scopeCard(sc, showEsc) {
    const cls = sc.badgeClass;
    let extra = "";
    if (!sc.authorized && sc.escalateTo) extra = `<p class="small">Escalate to <b>${esc(sc.escalateTo.name)}</b> or consult Medical Control.</p>`;
    else if (sc.medicalControl) extra = `<p class="small">Requires <b>online Medical Control</b> before administration.</p>`;
    return `<div class="block-scope">
      <div class="row between"><b>${esc(sc.action.label)}</b><span class="badge ${cls}">${esc(sc.badge)}</span></div>
      ${extra}
      <p class="tiny muted">Authorized levels: ${sc.action.authorized.map(id=>esc(KB.SCOPE.levelById(id).short)).join(", ")}${sc.medicalControl?" · Medical Control":""}</p>
    </div>`;
  }

  function calcCard(res) {
    if (res.error) return `<p>${esc(res.error)}</p>`;
    let h = `<div class="inset" style="margin:8px 0">
      <div class="row between"><span class="emboss">${res.isPeds ? "PEDIATRIC" : "ADULT"} DOSE</span>${res.verified?'':'<span class="badge warn">VERIFY</span>'}</div>
      <div style="font-size:20px;font-weight:900;color:var(--brand-ink);margin:4px 0">${esc(res.dose||"—")}${res.volume?` · ${esc(res.volume)}`:""}</div>`;
    if (res.steps && res.steps.length) h += `<div class="tiny mono muted">${res.steps.map(esc).join("<br>")}</div>`;
    const meta = [];
    if (res.maxSingle) meta.push(`Max single: ${esc(res.maxSingle)}`);
    if (res.maxCumulative) meta.push(`Max cumulative: ${esc(res.maxCumulative)}`);
    if (res.interval) meta.push(`Interval: ${esc(res.interval)}`);
    if (res.concentration) meta.push(`Conc: ${esc(res.concentration)}`);
    if (meta.length) h += `<div class="tiny" style="margin-top:6px">${meta.join(" &nbsp;·&nbsp; ")}</div>`;
    if (res.warnings && res.warnings.length) h += `<div class="tiny" style="color:var(--warn);margin-top:6px">${res.warnings.map(esc).join("<br>")}</div>`;
    h += `</div>`;
    return h;
  }

  /* ---- triage result card ---- */
  function triageResultCard(res, compact) {
    const staleTag = res.stale ? `<span class="badge warn">STALE — RECALC</span>` : "";
    let h = `<div class="card raised-lg" style="margin-top:8px">
      <div class="row" style="gap:14px">
        <div class="level-badge ${res.cls}"><b>${res.level}</b><small>LEVEL</small></div>
        <div style="flex:1">
          <div class="row between"><b style="font-size:16px">${esc(res.name)}</b>${staleTag}</div>
          <p class="small muted">${esc(res.urgency)}</p>
          ${res.critical?'<span class="badge crit">CRITICAL CRITERION MET</span>':''}
        </div>
      </div>
      <div class="inset" style="margin-top:10px">
        <span class="emboss">DECISIVE CRITERIA</span>
        <ul style="margin:6px 0 0 16px">${(res.decisive.length?res.decisive:[{why:res.why}]).map(d=>`<li>${esc(d.why)}</li>`).join("")}</ul>
      </div>`;
    if (res.decisive && res.decisive.length) {
      h += `<div class="wrap" style="margin-top:8px">${res.decisive.filter(d=>d.cite).map(d=>evLink(KB.ASSISTANT.ev(d.cite.protocol,d.cite.anchor,d.why))).join("")}</div>`;
    }
    h += `<p class="tiny muted" style="margin-top:8px">${esc(res.framework)} · ${esc(res.version)}${res.verified?"":" · framework (validate against official triage source)"}</p></div>`;
    return h;
  }

  /* ---- live case bar ---- */
  function caseBar(cs) {
    const A = (f, v) => KB.CASE.abnormal(f, v) ? "abn" : "";
    const cell = (label, val, cls = "") => `<div class="inset cell"><span class="emboss">${esc(label)}</span><b class="${cls}">${val==null||val===""?"—":esc(val)}</b></div>`;
    const cells = [
      cell("AGE", cs.age != null ? cs.age + (cs.ageGroup==="peds"?"y (peds)":cs.ageGroup==="infant"?"m (inf)":"y") : (cs.ageGroup||"")),
      cell("WT", cs.weight != null ? cs.weight + " kg" : ""),
      cell("SBP", cs.sbp != null ? cs.sbp + (cs.dbp?"/"+cs.dbp:"") : "", A("sbp", cs.sbp)),
      cell("HR", cs.hr, A("hr", cs.hr)),
      cell("SpO₂", cs.spo2 != null ? cs.spo2 + "%" : "", A("spo2", cs.spo2)),
      cell("RR", cs.rr, A("rr", cs.rr)),
      cell("GCS", cs.gcs, A("gcs", cs.gcs)),
      cell("BGL", cs.bgl != null ? cs.bgl + " mmol/L" : "", A("bgl", cs.bgl))
    ].join("");
    let meta = "";
    const bits = [];
    if (cs.complaint) bits.push(`<b>${esc(cs.complaint)}</b>`);
    if (cs.pathway) bits.push(`Pathway: ${esc(cs.pathway)}`);
    if (cs.givenMeds && cs.givenMeds.length) bits.push(`Given: ${cs.givenMeds.map(g=>esc(g.name.split(" ")[0])).join(", ")}`);
    const role = KB.SCOPE.levelById(cs.practitioner);
    bits.push(`Level: ${esc(role?role.short:cs.practitioner)}`);
    if (cs.triage) bits.push(`Triage: <b>${cs.triage.level}</b>${cs.triage.stale?" (stale)":""}`);
    meta = bits.length ? `<p class="small" style="margin-top:8px">${bits.join(" &nbsp;·&nbsp; ")}</p>` : "";
    return `<div class="card">
      <div class="band"><span class="code">CASE</span><span class="band-title">Live case summary</span><span class="spacer"></span>
        <button class="btn sm ghost" data-act="new-case">NEW CASE</button></div>
      <div class="casebar">${cells}</div>${meta}
      <p class="tiny muted" style="margin-top:8px">Do not enter patient name, ID, or phone — only clinical data.</p>
    </div>`;
  }

  /* ---- protocol document ---- */
  function protocolDoc(p, highlight) {
    let h = `<div class="card raised-lg">
      <div class="band"><span class="code">${esc(p.code)}</span><span class="band-title">${esc(p.title)}</span></div>
      <p class="tiny muted">${esc(p.category)} · ${esc(KB.GUIDELINE.source_document)} ${esc(KB.GUIDELINE.guideline_version)} · p.${p.page}</p>
      <div class="doc">`;
    p.sections.forEach(s => { h += docSection(p, s, highlight); });
    if (p.related && p.related.length) {
      h += `<h3>Related protocols</h3><div class="wrap">${p.related.map(c=>{const rp=KB.protoByCode(c);return rp?`<a class="pill" href="#/protocol/${c}">${esc(c)} · ${esc(rp.title.split("—")[0].split("(")[0].trim())}</a>`:""}).join("")}</div>`;
    }
    h += `</div></div>`;
    return h;
  }

  function docSection(p, s, highlight) {
    const hl = highlight === s.a ? "hl" : "";
    const askBtn = `<button class="btn sm ghost" style="margin-top:6px" data-askthis="${esc(p.code)}~${esc(s.a)}">🤖 Ask AI about this</button>`;
    let inner = "";
    if (s.type === "text") inner = `<p class="p">${esc(s.md)}</p>`;
    else if (s.type === "list") inner = `<ul>${s.items.map(i=>`<li>${esc(i)}</li>`).join("")}</ul>`;
    else if (s.type === "warn") inner = `<div class="warnrow"><ul>${s.items.map(i=>`<li>${esc(i)}</li>`).join("")}</ul></div>`;
    else if (s.type === "algo") inner = `<ol style="margin-left:18px">${s.steps.map(i=>`<li style="margin:5px 0">${esc(i)}</li>`).join("")}</ol>`;
    else if (s.type === "drug") inner = s.items.map(id => drugRow(KB.medById(id))).join("");
    else if (s.type === "table") inner = `<table><thead><tr>${s.head.map(x=>`<th>${esc(x)}</th>`).join("")}</tr></thead><tbody>${s.rows.map(r=>`<tr>${r.map(c=>`<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
    return `<div id="a-${esc(s.a)}" class="anchor ${hl}"><h3>${esc(s.h)}</h3>${inner}${askBtn}</div>`;
  }

  function drugRow(m) {
    if (!m) return "";
    return `<div class="drugrow"><b>${esc(m.generic)}</b> — ${esc(m.adult?m.adult.text:"")}
      <div class="tiny muted">Peds: ${esc(m.pediatric?(m.pediatric.text||m.pediatric.note||(m.pediatric.mgPerKg?m.pediatric.mgPerKg+" mg/kg (max "+m.pediatric.maxSingle+")":"per protocol")):"—")} · Scope: ${m.scope.map(s=>esc(KB.SCOPE.levelById(s).short)).join(", ")}${m.medicalControl?" · Medical Control":""}</div>
      <a class="evidence-link" href="#/meds~${esc(m.id)}" style="margin-top:6px">Open drug card →</a></div>`;
  }

  KB.UI.render = { answerHTML, caseBar, protocolDoc, triageResultCard, calcCard, scopeCard, evLink, drugRow, block };
})(window.KB = window.KB || {});
