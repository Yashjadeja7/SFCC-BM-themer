/* Tools › Privacy blur: for sharing your screen in a call.

   What gets blurred follows from BM's own labels, not from what a value looks
   like: "Phone:" next to it, or the "Email" column above it (the groups are in
   labs/lib.js, PRIVACY_GROUPS). The user has the last word: "Choose" on the
   chip, then a click on any value blurs or shows everything with that label,
   on every screen, from then on. Email addresses are also caught without a
   label, because they can't be mistaken for anything else.

   The page is only marked with an attribute (data-sfcc-pv); its structure isn't
   changed, and only labels you choose are stored, never values. To avoid a
   flash of readable data, the site's localStorage keeps a flag while blurring
   is on ("sfccThemer.boot.pv") and the page starts blurred until the first
   pass. */
(function () {
  "use strict";
  const L = window.SFCCLABS, E = window.SFCCTHEMER;
  if (!L || !L.register || !E || E.isStorefrontPath(location.pathname)) return;

  const ATTR = "data-sfcc-pv", PEEK = "data-sfcc-peek", READY = "data-sfcc-pv-ready", BOOT_KEY = "sfccThemer.boot.pv";
  const BOOT_ID = "sfcc-labs-pv-boot", STYLE_ID = "sfcc-labs-pv";
  const isTop = window.top === window;

  // Early: blur the whole page until the first pass has marked it.
  let bootStyle = null;
  try {
    if (localStorage.getItem(BOOT_KEY) === "1") {
      bootStyle = document.createElement("style");
      bootStyle.id = BOOT_ID;
      bootStyle.textContent = `html:not([${READY}]) body{filter:blur(8px)!important}`;
      (document.head || document.documentElement).appendChild(bootStyle);
      setTimeout(dropBoot, 4000);   // never leave a page blurred by mistake
    }
  } catch (e) {}
  function dropBoot() { if (bootStyle) { bootStyle.remove(); bootStyle = null; } }
  function setBootFlag(on) { try { if (on) localStorage.setItem(BOOT_KEY, "1"); else localStorage.removeItem(BOOT_KEY); } catch (e) {} }

  // A table cell keeps its borders sharp: its text turns into its own shadow
  // and only what's inside it is filtered. Not with `color`: that loses against
  // the theme's !important colors and leaves the text readable.
  const PAGE_CSS = `
    [${ATTR}]:not(td):not(th),td[${ATTR}]>*{filter:blur(5px)!important}
    td[${ATTR}]{-webkit-text-fill-color:transparent!important;text-shadow:0 0 8px rgba(140,140,140,.9)!important}
    html[${PEEK}] [${ATTR}],html[${PEEK}] td[${ATTR}]>*{filter:none!important}
    html[${PEEK}] td[${ATTR}]{-webkit-text-fill-color:currentcolor!important;text-shadow:none!important}`;
  const UI_CSS = `
    .pv-chip { gap: 2px; padding: 0 4px 0 10px; cursor: default; }
    .pv-chip svg { width: 14px; height: 14px; flex: none; }
    .pv-label { margin: 0 4px; }
    .pv-chip button { border: 0; background: transparent; color: var(--fg); font: inherit; padding: 3px 7px; border-radius: 10px; cursor: pointer; }
    .pv-chip button:hover { background: var(--bg2); }
    .pv-catch { pointer-events: auto; position: absolute; inset: 0; cursor: pointer; }
    .pv-box { position: absolute; border: 2px solid var(--acc); border-radius: 4px; }
    .pv-say { position: absolute; padding: 3px 8px; border-radius: 6px; background: var(--bg); border: 1px solid var(--line); box-shadow: var(--shadow); white-space: nowrap; }
    .pv-bar { pointer-events: auto; position: absolute; top: 12px; left: 50%; transform: translateX(-50%); display: flex; align-items: center; gap: 12px;
      padding: 8px 8px 8px 14px; border-radius: 10px; background: var(--bg); border: 1px solid var(--line); box-shadow: var(--shadow); }
    [hidden] { display: none !important; }
  `;
  const EYE_OFF = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M1.5 8S4 3.5 8 3.5 14.5 8 14.5 8 12 12.5 8 12.5 1.5 8 1.5 8z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><circle cx="8" cy="8" r="2" fill="currentColor"/><path d="M2.5 13.5 13.5 2.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
  const SKIP = /^(script|style|noscript|template|svg|math|option|textarea|sfcc-labs-ui)$/i;
  const FIELD = "input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=submit]):not([type=button]):not([type=image]), select, textarea";

  /* ---------- labels and their values ---------- */
  const cellText = (c) => (c.textContent || "").replace(/\s+/g, " ").trim();
  const isHeaderCell = (c) => c.localName === "th" || /\btable_header\b/.test(c.className);
  function isLabelCell(c) {
    if (c.querySelector("input, select, textarea, td")) return false;
    const t = cellText(c);
    return t.length > 1 && t.length <= 60 && (/:\s*\*?$/.test(t) || /\binfobox_title\b/.test(c.className));
  }
  // Calls found(valueElement, label) for every labelled value below `root`.
  function eachLabelled(root, found) {
    const tables = Array.from(root.querySelectorAll("table"));
    if (root.localName === "table") tables.unshift(root);
    tables.forEach((tb) => {
      let cols = null;
      for (const row of tb.rows) {
        const cells = Array.from(row.cells), filled = cells.filter((c) => cellText(c));
        if (filled.length > 1 && filled.every(isHeaderCell)) { cols = cells.map(cellText); continue; }
        if (cols && cells.length === cols.length) { cells.forEach((c, i) => { if (cols[i]) value(c, cols[i], found); }); continue; }
        cells.forEach((c, i) => {
          if (!isLabelCell(c)) return;
          const v = cells[i + 1] || beside(c);
          if (v) value(v, cellText(c), found);
        });
      }
    });
    // The new UI: label and control in one form element, or a definition list.
    root.querySelectorAll(".slds-form-element").forEach((f) => {
      const l = f.querySelector(".slds-form-element__label"), c = f.querySelector(".slds-form-element__control, .slds-form-element__static");
      if (l && c && !c.contains(l)) value(c, cellText(l), found);
    });
    root.querySelectorAll("dt").forEach((dt) => { const dd = dt.nextElementSibling; if (dd && dd.localName === "dd") found(dd, cellText(dt)); });
    root.querySelectorAll("lightning-input, lightning-textarea, lightning-combobox").forEach((h) => {
      const l = h.shadowRoot && h.shadowRoot.querySelector("label"); if (l) found(h, cellText(l));
    });
    root.querySelectorAll("label[for]").forEach((l) => { const f = document.getElementById(l.htmlFor); if (f && f.matches(FIELD)) found(f, cellText(l)); });
  }
  // A label alone in a small table of its own ("Billing Address:"): its value
  // is in the cell next to that table.
  function beside(cell) {
    const t = cellText(cell);
    for (let p = cell; (p = p.parentElement.closest("td")) && cellText(p) === t;) if (p.nextElementSibling) return p.nextElementSibling;
    return null;
  }
  // A cell with form fields: the fields are the value, not the cell.
  function value(cell, label, found) {
    const fields = cell.querySelectorAll(FIELD);
    if (fields.length) { fields.forEach((f) => found(f, label)); return; }
    if (cell.querySelectorAll("td").length > 30 || !cellText(cell)) return;
    found(cell, label);
  }

  L.register({
    id: "privacy",
    frames: "all",
    off() { dropBoot(); setBootFlag(false); },
    start(ctx) {
      const signal = ctx.signal;
      let active = false, rules = L.normalizePrivacy(), rulesKey = "", mo = null, peekTimer = 0, chip = null, uiStyle = null;
      let labels = new WeakMap();   // value element -> its label

      const setMark = (el, why) => { if (why) { if (el.getAttribute(ATTR) !== why) el.setAttribute(ATTR, why); } else if (el.hasAttribute(ATTR)) el.removeAttribute(ATTR); };
      function scan(root) {
        if (!active || !root || root.nodeType !== 1 || SKIP.test(root.localName)) return;
        eachLabelled(root, (el, label) => { labels.set(el, label); setMark(el, L.privacyReason(label, rules)); });
        if (rules.off.indexOf("contact") >= 0) return;
        const email = (el) => {
          for (let p = el; p && p !== document.body; p = p.parentElement) {
            if (p.hasAttribute(ATTR)) return;
            if (labels.has(p) && rules.skip.indexOf(L.normLabel(labels.get(p))) >= 0) return;
          }
          setMark(el, "email");
        };
        const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
          acceptNode: (n) => n.nodeType === 1 ? (SKIP.test(n.localName) || n.hasAttribute(ATTR) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_SKIP)
            : L.hasEmail(n.data) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP
        });
        const hits = [];
        while (w.nextNode()) hits.push(w.currentNode.parentElement);
        hits.forEach((p) => { if (p && !/^(html|body|ccbm|main|form|table|tbody|tr)$/.test(p.localName)) email(p); });
        root.querySelectorAll("input").forEach((f) => { if (/^(text|email|search)$/.test(f.type) && L.hasEmail(f.value)) email(f); });
      }
      function clearAll() {
        document.querySelectorAll("[" + ATTR + "]").forEach((e) => e.removeAttribute(ATTR));
        labels = new WeakMap();
      }

      function setActive(on) {
        // Off, and it was off here already: the flag can still be there from before it was switched off on another BM.
        if (on === active) { if (!on) { setBootFlag(false); dropBoot(); } return; }
        active = on;
        setBootFlag(on);
        if (!on) {
          stopChoosing();
          if (mo) { mo.disconnect(); mo = null; }
          clearAll();
          const s = document.getElementById(STYLE_ID); if (s) s.remove();
          document.documentElement.removeAttribute(READY);
          dropBoot();
          return;
        }
        ctx.pageCSS(STYLE_ID, PAGE_CSS);
        ctx.ready(() => {
          if (!active) return;
          scan(document.body);
          document.documentElement.setAttribute(READY, "");
          dropBoot();
          // Observer callbacks run before the next frame, so new content is
          // marked before it's painted. A new cell needs its whole table: the
          // label is in the header row.
          mo = new MutationObserver((list) => {
            const roots = new Set();
            const add = (n) => { const e = n.nodeType === 1 ? n : n.parentElement; if (e && e.isConnected) roots.add(e.closest("table, .slds-form-element") || e); };
            list.forEach((m) => { if (m.type === "characterData") add(m.target); else m.addedNodes.forEach(add); });
            roots.forEach(scan);
            if (roots.size) drawChip();
          });
          mo.observe(document.body, { childList: true, subtree: true, characterData: true });
          drawChip();
        });
      }

      /* peek: every frame shows its data until state.peekUntil */
      function applyPeek(until) {
        clearTimeout(peekTimer);
        const left = (until || 0) - Date.now(), on = active && left > 0 && left < 60000;
        document.documentElement.toggleAttribute(PEEK, on);
        if (on) peekTimer = setTimeout(() => { document.documentElement.removeAttribute(PEEK); drawChip(); }, left);
      }

      /* ---------- chip (top frame) ---------- */
      const btn = (cls, text, title, fn) => { const b = document.createElement("button"); b.type = "button"; b.className = cls; b.textContent = text; b.title = title; b.addEventListener("click", fn); return b; };
      function drawChip() {
        if (!isTop) return;
        if (!active) { if (chip) { chip.remove(); chip = null; } return; }
        const u = ctx.ui;
        if (!uiStyle) uiStyle = u.css(UI_CSS);
        if (!chip) {
          chip = document.createElement("div");
          chip.className = "chip pv-chip";
          chip.setAttribute("role", "group");
          chip.setAttribute("aria-label", "Privacy blur");
          chip.innerHTML = EYE_OFF;
          const label = document.createElement("span"); label.className = "pv-label";
          chip.append(label,
            btn("", "Choose", "Pick what to blur or show on this screen", choose),
            btn("", "Peek", "Show everything for 5 seconds", () => ctx.setState({ peekUntil: Date.now() + 5000 })),
            btn("", "Off", "Stop blurring, on every BM", () => ctx.setState({ privacy: false, peekUntil: 0 })));
          u.dock.appendChild(chip);
        }
        // What's really hidden now: on screen, and with something in it.
        const n = Array.from(document.querySelectorAll("[" + ATTR + "]")).filter((e) => e.getClientRects().length && (e.value || cellText(e)) && !e.parentElement.closest("[" + ATTR + "]")).length;
        chip.querySelector(".pv-label").textContent = document.documentElement.hasAttribute(PEEK) ? "Showing" : n ? n + " blurred" : "Nothing to blur here";
      }

      /* ---------- choosing ---------- */
      let picking = null;
      // The labelled value under the pointer: the element and its label.
      function valueAt(x, y) {
        const under = document.elementsFromPoint(x, y).find((e) => e !== ctx.ui.host);
        for (let e = under; e && e !== document.body; e = e.parentElement) if (labels.has(e)) return { el: e, label: labels.get(e) };
        return null;
      }
      function choose() {
        if (picking) { stopChoosing(); return; }
        const u = ctx.ui, make = (cls) => { const d = document.createElement("div"); d.className = cls; return d; };
        const root = make(""), layer = make("pv-catch"), box = make("pv-box"), say = make("pv-say"), bar = make("pv-bar"), text = document.createElement("span");
        text.textContent = "Click a value to blur or show it. It applies wherever BM uses the same label.";
        const done = btn("btn primary", "Done", "", stopChoosing);
        bar.setAttribute("role", "dialog"); bar.setAttribute("aria-label", "Choose what to blur");
        bar.append(text, done);
        box.hidden = say.hidden = true;
        root.append(layer, box, say, bar);
        u.layer.appendChild(root);
        const point = (e) => {
          const v = valueAt(e.clientX, e.clientY);
          box.hidden = say.hidden = !v;
          if (!v) return;
          const r = v.el.getBoundingClientRect(), on = !!L.privacyReason(v.label, rules);
          box.style.cssText = `left:${r.left - 2}px;top:${r.top - 2}px;width:${r.width}px;height:${r.height}px`;
          say.textContent = (on ? "Show “" : "Blur “") + v.label.replace(/[:*\s]+$/, "") + "”";
          say.style.cssText = `left:${Math.min(r.left, innerWidth - 200)}px;top:${r.bottom + 30 > innerHeight ? r.top - 30 : r.bottom + 6}px`;
        };
        layer.addEventListener("pointermove", point);
        layer.addEventListener("click", (e) => {
          const v = valueAt(e.clientX, e.clientY);
          if (!v) return;
          setRules(L.togglePrivacyLabel(v.label, rules));
          ctx.setState({ privacyRules: rules });
          point(e);
        });
        // Let the page scroll under the layer.
        layer.addEventListener("wheel", (e) => {
          let s = document.elementsFromPoint(e.clientX, e.clientY).find((x) => x !== u.host);
          while (s && !(s.scrollHeight > s.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(s).overflowY))) s = s.parentElement;
          (s || document.scrollingElement).scrollTop += e.deltaY;
          box.hidden = say.hidden = true;
          e.preventDefault();
        }, { passive: false });
        const key = (e) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); stopChoosing(); } };
        window.addEventListener("keydown", key, true);
        picking = { root, key };
        done.focus();
      }
      function stopChoosing() {
        if (!picking) return;
        window.removeEventListener("keydown", picking.key, true);
        picking.root.remove(); picking = null;
      }

      function setRules(r) {
        const key = JSON.stringify(r);
        if (key === rulesKey) return;
        rules = r; rulesKey = key;
        if (!active || document.readyState === "loading") return;
        clearAll(); scan(document.body); drawChip();
      }
      // Field values change without DOM mutations.
      ["input", "change"].forEach((t) => document.addEventListener(t, (e) => { const f = e.target; if (active && f && f.parentElement && /^(input|select)$/.test(f.localName) && !f.hasAttribute(ATTR)) scan(f.parentElement); }, { capture: true, signal }));

      function apply(c) {
        ctx = c;
        setRules(L.normalizePrivacy(c.state.privacyRules));
        setActive(!!c.state.privacy);
        applyPeek(c.state.peekUntil);
        drawChip();
      }
      apply(ctx);
      return {
        update: apply,
        stop() { setActive(false); clearTimeout(peekTimer); document.documentElement.removeAttribute(PEEK); if (chip) chip.remove(); if (uiStyle) uiStyle.remove(); }
      };
    }
  });
})();
