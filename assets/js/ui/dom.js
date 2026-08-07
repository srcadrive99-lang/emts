/* Tiny DOM + UI utilities */
(function (KB) {
  "use strict";
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;" }[c]));
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  function el(tag, attrs = {}, html) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === "class") n.className = v;
      else if (k === "html") n.innerHTML = v;
      else if (k.startsWith("on") && typeof v === "function") n.addEventListener(k.slice(2), v);
      else if (v !== null && v !== undefined) n.setAttribute(k, v);
    }
    if (html !== undefined) n.innerHTML = html;
    return n;
  }
  let toastT;
  function toast(msg) {
    let n = $(".toast"); if (!n) { n = el("div", { class: "toast" }); document.body.appendChild(n); }
    n.textContent = msg; n.classList.add("show");
    clearTimeout(toastT); toastT = setTimeout(() => n.classList.remove("show"), 2200);
  }
  function sheet(title, contentHTML, onMount) {
    let bg = $(".sheet-bg"), sh = $(".sheet");
    if (!bg) { bg = el("div", { class: "sheet-bg" }); document.body.appendChild(bg); bg.addEventListener("click", closeSheet); }
    if (!sh) { sh = el("div", { class: "sheet" }); document.body.appendChild(sh); }
    sh.innerHTML = `<div class="grab"></div>` + (title ? `<div class="section-title" style="margin-top:0">${esc(title)}<span class="rule"></span></div>` : "") + contentHTML;
    requestAnimationFrame(() => { bg.classList.add("open"); sh.classList.add("open"); });
    if (onMount) onMount(sh);
  }
  function closeSheet() { const bg = $(".sheet-bg"), sh = $(".sheet"); if (bg) bg.classList.remove("open"); if (sh) sh.classList.remove("open"); }

  KB.UI = KB.UI || {};
  Object.assign(KB.UI, { esc, el, $, $$, toast, sheet, closeSheet });
})(window.KB = window.KB || {});
