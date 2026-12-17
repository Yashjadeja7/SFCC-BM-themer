/* Labs › Safety net.
   1. Production only: buttons that are hard to undo (Delete, Remove,
      Activate, Run, Start, Replicate, Import, Invalidate, Clear cache …) ask
      once more, naming the instance, before BM's own handler (and its own
      confirm, if any) runs.
   2. Everywhere: leaving a form you changed and didn't save shows the
      browser's "Leave site?" warning.
   3. Everywhere (top frame): a timer before BM's 15-minute idle logout,
      from the last request any tab of this BM made. It never keeps the
      session alive; it only tells you. */
(function () {
  "use strict";
  const L = window.SFCCLABS;
  if (!L || !L.register) return;

  const IDLE_MS = 15 * 60 * 1000;
  const SEEN_KEY = "sfccThemer.lastReq";        // site localStorage: last BM request (ms)
  const DANGER = /^\s*(delete|remove|purge|clear( all)?( caches?)?|invalidate|activate|deactivate|start( replication)?|replicate|run( now| job)?|execute|import|publish|restore|reset all)\b/i;
  const CSS = `
    .sf-back { position: absolute; inset: 0; background: rgba(0,0,0,.35); pointer-events: auto; display: grid; place-items: center; }
    .sf-dlg { width: min(420px, calc(100vw - 32px)); background: var(--bg); color: var(--fg); border-radius: 12px; box-shadow: var(--shadow);
      border-top: 5px solid #c62828; padding: 16px 18px; }
    .sf-dlg h2 { margin: 0 0 6px; font-size: 15px; }
    .sf-dlg p { margin: 0 0 14px; color: var(--mut); }
    .sf-dlg .acts { display: flex; justify-content: flex-end; gap: 8px; }
    .sf-chip.warn .k { color: var(--warn); }
    .sf-chip.bad .k { color: var(--bad); }
    .sf-tip { pointer-events: auto; position: absolute; right: 12px; bottom: 48px; width: 300px; background: var(--bg); color: var(--fg);
      border: 1px solid var(--line); border-radius: 10px; box-shadow: var(--shadow); padding: 10px 12px; }
    .sf-tip p { margin: 0 0 6px; }
  `;

  function controlOf(t) {
    if (!t || !t.closest) return null;
    const el = t.closest("button, input[type=submit], input[type=button], input[type=image], a[href], [role=button]");
    if (!el || el.disabled || el.localName === "sfcc-labs-ui") return null;
    return el;
  }
  function labelOf(el) {
    const s = (el.localName === "input" ? el.value : el.textContent) || el.getAttribute("aria-label") || el.title || "";
    return s.replace(/\s+/g, " ").trim().slice(0, 60);
  }
  const isSearchy = (el) => /^(search|hidden)$/i.test(el.type || "") || /search|query|filter|find|^q$/i.test((el.name || "") + " " + (el.id || ""));

  L.register({
    id: "safety",
    frames: "all",
    start(ctx) {
      const signal = ctx.signal;
      let style = null;
      const ui = () => { const u = ctx.ui; if (!style) style = u.css(CSS); return u; };

      /* ---------- 1. second confirm on production ---------- */
      let bypass = null, dialog = null;
      function ask(el, label, go) {
        const u = ui();
        const back = document.createElement("div"); back.className = "sf-back";
        const dlg = document.createElement("div"); dlg.className = "sf-dlg";
        dlg.setAttribute("role", "alertdialog"); dlg.setAttribute("aria-modal", "true");
        const name = L.ENVS.production.name + (ctx.dcfg.label ? " · " + ctx.dcfg.label : "");
        const h = document.createElement("h2"); h.id = "sf-h"; h.textContent = label + " on " + name + "?";
        const p = document.createElement("p"); p.id = "sf-p";
        p.textContent = "You're on the production instance (" + ctx.host + "). This can't easily be undone.";
        dlg.setAttribute("aria-labelledby", "sf-h"); dlg.setAttribute("aria-describedby", "sf-p");
        const acts = document.createElement("div"); acts.className = "acts";
        const cancel = document.createElement("button"); cancel.type = "button"; cancel.className = "btn sf-cancel"; cancel.textContent = "Cancel";
        const ok = document.createElement("button"); ok.type = "button"; ok.className = "btn danger sf-ok"; ok.textContent = label + " on production";
        acts.append(cancel, ok);
        dlg.append(h, p, acts);
        back.appendChild(dlg);
        u.layer.appendChild(back);
        dialog = back;
        const close = (yes) => {
          back.remove(); dialog = null;
          if (yes) go(); else try { el.focus(); } catch (e) {}
        };
        cancel.addEventListener("click", () => close(false));
        ok.addEventListener("click", () => close(true));
        back.addEventListener("click", (e) => { if (e.target === back) close(false); });
        dlg.addEventListener("keydown", (e) => {
          if (e.key === "Escape") { e.preventDefault(); close(false); }
          if (e.key === "Tab") { e.preventDefault(); (u.root.activeElement === ok ? cancel : ok).focus(); }
        });
        cancel.focus();
      }
      window.addEventListener("click", (e) => {
        if (ctx.env !== "production") return;
        const el = controlOf(e.target);
        if (!el) return;
        if (bypass === el) { bypass = null; return; }
        const label = labelOf(el);
        if (!DANGER.test(label)) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        if (dialog) return;
        ask(el, label.replace(/^\s+/, ""), () => { bypass = el; el.click(); });
      }, { capture: true, signal });

      /* ---------- 2. unsaved changes ---------- */
      const touched = new Set();
      function formOf(el) {
        const f = el.form || (el.closest && el.closest("form"));
        if (!f || (f.method || "get").toLowerCase() !== "post") return null;
        return f;
      }
      document.addEventListener("input", (e) => {
        const el = e.target;
        if (!e.isTrusted || !el || !/^(input|textarea|select)$/.test(el.localName) || isSearchy(el)) return;
        const f = formOf(el); if (f) touched.add(f);
      }, { capture: true, signal });
      document.addEventListener("change", (e) => {
        const el = e.target;
        if (!e.isTrusted || !el || !/^(input|select)$/.test(el.localName) || isSearchy(el)) return;
        const f = formOf(el); if (f) touched.add(f);
      }, { capture: true, signal });
      document.addEventListener("submit", (e) => touched.delete(e.target), { capture: true, signal });
      document.addEventListener("reset", (e) => touched.delete(e.target), { capture: true, signal });
      // Changed = a field differs from what the page loaded with.
      function changed(f) {
        if (!f.isConnected) return false;
        for (const el of f.elements) {
          if (isSearchy(el) || el.disabled) continue;
          const t = (el.type || "").toLowerCase();
          if (t === "checkbox" || t === "radio") { if (el.checked !== el.defaultChecked) return true; }
          else if (el.localName === "select") { for (const o of el.options) if (o.selected !== o.defaultSelected) return true; }
          else if (el.localName === "textarea" || el.localName === "input") { if (t !== "submit" && t !== "button" && el.value !== el.defaultValue) return true; }
        }
        return false;
      }
      function dirty() { for (const f of touched) if (changed(f)) return true; return false; }
      window.addEventListener("beforeunload", (e) => {
        if (!dirty()) return;
        e.preventDefault();
        e.returnValue = "";
      }, { signal });

      /* ---------- 3. logout timer (top frame) ---------- */
      let chip = null, tip = null, timer = 0, last = 0;
      const BM_REQ = /\/on\/demandware\.store\/Sites-Site\//;
      function seen(ms) {
        if (ms <= last) return;
        last = ms;
        try { if ((+localStorage.getItem(SEEN_KEY) || 0) < ms) localStorage.setItem(SEEN_KEY, String(Math.round(ms))); } catch (e) {}
      }
      function readSeen() { try { last = Math.max(last, +localStorage.getItem(SEEN_KEY) || 0); } catch (e) {} }
      // With the troubleshooting log on (localStorage "sfccThemer.debug" = "1"),
      // "sfccThemer.debugSkewMin" pretends that many minutes have passed.
      function now() {
        let skew = 0;
        try { if (localStorage.getItem("sfccThemer.debug") === "1") skew = (+localStorage.getItem("sfccThemer.debugSkewMin") || 0) * 60000; } catch (e) {}
        return Date.now() + skew;
      }
      function fmtLeft(ms) {
        if (ms <= 0) return "";
        const m = Math.ceil(ms / 60000);
        return m <= 1 ? "under 1 min" : "about " + m + " min";
      }
      function drawChip() {
        clearTimeout(timer);
        readSeen();
        const left = last ? IDLE_MS - (now() - last) : IDLE_MS;
        const show = left <= 5 * 60000;
        if (!show) {
          if (chip) { chip.remove(); chip = null; }
          if (tip) { tip.remove(); tip = null; }
        } else {
          const u = ui();
          if (!chip) {
            chip = document.createElement("button"); chip.type = "button"; chip.className = "chip sf-chip";
            chip.addEventListener("click", () => toggleTip());
            u.dock.appendChild(chip);
          }
          const out = left <= 0;
          chip.className = "chip sf-chip " + (out || left <= 60000 ? "bad" : "warn");
          chip.replaceChildren();
          const k = document.createElement("span"); k.className = "k";
          k.textContent = out ? "Probably logged out" : "BM logout in";
          chip.appendChild(k);
          if (!out) { const v = document.createElement("span"); v.textContent = fmtLeft(left); chip.appendChild(v); }
          const unsaved = dirty();
          if (unsaved) { const d = document.createElement("span"); d.textContent = "· unsaved changes"; chip.appendChild(d); }
          chip.setAttribute("aria-label", chip.textContent + ". Business Manager logs you out after 15 minutes without a request.");
          if (tip) fillTip(out, unsaved);
        }
        // Re-check on the next 15 s mark, or sooner near the end.
        timer = setTimeout(drawChip, left > 6 * 60000 ? Math.min(left - 5 * 60000 + 200, 60000) : 15000);
      }
      function fillTip(out, unsaved) {
        tip.replaceChildren();
        const p1 = document.createElement("p");
        p1.textContent = out ? "It's been over 15 minutes since this BM last heard from you, so it has probably logged you out. Your next click may open the login page."
          : "Business Manager logs you out after 15 minutes without a request (a PCI rule; it can't be changed). Any click or save in BM resets it.";
        tip.appendChild(p1);
        if (unsaved) { const p2 = document.createElement("p"); p2.textContent = "You have unsaved changes on this page: save them, or copy anything long first."; tip.appendChild(p2); }
        const p3 = document.createElement("p"); p3.className = "mut"; p3.textContent = "Estimated from this browser's requests to this BM, in all its tabs.";
        tip.appendChild(p3);
      }
      function toggleTip() {
        if (tip) { tip.remove(); tip = null; return; }
        tip = document.createElement("div"); tip.className = "sf-tip"; tip.setAttribute("role", "note");
        ui().layer.appendChild(tip);
        readSeen();
        fillTip(now() - last >= IDLE_MS, dirty());
      }
      if (ctx.isTop) {
        try { seen(performance.timeOrigin || Date.now()); } catch (e) { seen(Date.now()); }
        try {
          const po = new PerformanceObserver((list) => {
            let t = 0;
            for (const en of list.getEntries()) if (BM_REQ.test(en.name)) t = Math.max(t, performance.timeOrigin + en.responseEnd);
            if (t) { seen(t); drawChip(); }
          });
          po.observe({ type: "resource", buffered: true });
          signal.addEventListener("abort", () => po.disconnect(), { once: true });
        } catch (e) {}
        window.addEventListener("storage", (e) => { if (e.key === SEEN_KEY) drawChip(); }, { signal });
        document.addEventListener("visibilitychange", () => { if (!document.hidden) drawChip(); }, { signal });
        drawChip();
      }

      return {
        update(c) { ctx = c; },
        stop() { clearTimeout(timer); if (chip) chip.remove(); if (tip) tip.remove(); if (dialog) dialog.remove(); if (style) style.remove(); },
        ask() { return { ok: true, dirty: dirty() }; }
      };
    }
  });
})();
