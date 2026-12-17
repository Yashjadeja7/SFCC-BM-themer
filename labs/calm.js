/* Labs › Calm mode: hide the parts of BM you never use (a banner, a tile, a
   menu entry). Pick an element (from the popup's Labs tab or the chip), see
   how many elements it matches, and hide it. Hidden parts are kept per BM in
   chrome.storage ("sfccThemerHide") as CSS selectors and a short label, and
   apply only while this experiment is on: turn it off and everything is back.
   The chip ("3 hidden") lists them, shows them again for a moment, or brings
   one back for good. */
(function () {
  "use strict";
  const L = window.SFCCLABS, E = window.SFCCTHEMER;
  if (!L || !L.register || !E) return;

  const KEY = "sfccThemerHide", MAX = 100;
  const SHOW = "data-sfcc-calm-show";
  const CSS = `
    .cm-hover { position: fixed; pointer-events: none; outline: 2px solid var(--acc); outline-offset: 1px; background: rgba(11,107,203,.08); border-radius: 3px; }
    .cm-bar { pointer-events: auto; position: absolute; left: 50%; top: 12px; transform: translateX(-50%); display: flex; align-items: center; gap: 8px;
      background: var(--bg); color: var(--fg); border: 1px solid var(--line); border-radius: 10px; box-shadow: var(--shadow); padding: 8px 10px; max-width: calc(100vw - 24px); }
    .cm-bar .what { max-width: 360px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .cm-panel ul { list-style: none; margin: 0 0 10px; padding: 0; border: 1px solid var(--line); border-radius: 8px; }
    .cm-panel li { display: flex; align-items: center; gap: 8px; padding: 6px 8px; }
    .cm-panel li + li { border-top: 1px solid var(--line); }
    .cm-panel li span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .cm-panel .acts { display: flex; gap: 6px; flex-wrap: wrap; }
  `;

  function normalize(all) {
    const out = {};
    if (!all || typeof all !== "object") return out;
    for (const host in all) {
      if (!/^[a-z0-9.-]{1,253}$/i.test(host) || !Array.isArray(all[host])) continue;
      const seen = {};
      out[host] = all[host].map((r) => {
        const s = r && E.safeSelector(r.s);
        if (!s || seen[s]) return null;
        seen[s] = 1;
        return { s, label: typeof r.label === "string" ? r.label.replace(/[\u0000-\u001f]/g, "").slice(0, 48) : "" };
      }).filter(Boolean).slice(-MAX);
    }
    return out;
  }

  /* ---------- selectors for a picked element ---------- */
  const UNSTABLE = /^(is-|has-|ng-|css-|sc-|jsx-|active$|selected$|hover$|focus|open$|current$|visible$|hidden$|show$|slds-is-|slds-has-)|\d{3,}|[A-Z0-9]{6,}/;
  const esc = (s) => (window.CSS && CSS.escape ? CSS.escape(s) : s.replace(/[^\w-]/g, "\\$&"));
  // The BM screen a link opens, from the href as written (not resolved: an
  // href="#" must not turn into the current page's name).
  function pipelineOf(a) {
    const m = /\/([A-Za-z]\w*-\w+)(?:[?#;]|$)/.exec(a.getAttribute("href") || "");
    return m ? m[1] : "";
  }
  function classPart(el) {
    const cls = Array.from(el.classList).filter((c) => !UNSTABLE.test(c) && c.length < 40).slice(0, 2);
    return el.localName + cls.map((c) => "." + esc(c)).join("");
  }
  function count(sel) { try { return document.querySelectorAll(sel).length; } catch (e) { return 0; } }
  function selectorFor(el) {
    const ok = (sel) => { try { return !!sel && el.matches(sel); } catch (e) { return false; } };
    // 1. A link to a BM screen, or an element that is mostly that link (a
    //    menu entry): name the screen. Menu entries share all their classes.
    const words = (n) => (n.textContent || "").replace(/\s+/g, " ").trim().length;
    const a = el.localName === "a" ? el : el.querySelectorAll("a[href]").length === 1 ? el.querySelector("a[href]") : null;
    const pipe = a && (a === el || words(a) >= words(el) * 0.6) && pipelineOf(a);
    if (pipe) {
      const link = 'a[href*="/' + pipe + '"]';
      const sel = a === el ? link : el.localName + (el.querySelector(":scope > " + link) ? ":has(> " + link + ")" : ":has(" + link + ")");
      if (ok(sel)) return sel;
    }
    // 2. A stable id.
    if (el.id && /^[A-Za-z][\w-]{2,40}$/.test(el.id) && !UNSTABLE.test(el.id) && ok("#" + esc(el.id))) return "#" + esc(el.id);
    // 3. A short path of stable classes, made unique with :nth-child if needed.
    const parts = [];
    let n = el;
    for (let i = 0; i < 3 && n && n !== document.body && n.localName !== "ccbm"; i++, n = n.parentElement) {
      parts.unshift(classPart(n));
      const sel = parts.join(" > ");
      if (count(sel) === 1) return sel;
    }
    const base = parts.join(" > ");
    if (count(base) > 1 && el.parentElement) {
      const idx = Array.from(el.parentElement.children).indexOf(el) + 1;
      const sel = base + ":nth-child(" + idx + ")";
      if (count(sel) >= 1) return sel;
    }
    return base;
  }
  function labelFor(el) {
    const raw = (el.getAttribute("aria-label") || el.title || el.textContent || "").replace(/\s+/g, " ").trim();
    let t = raw.slice(0, 48);
    if (!t || L.sensitiveKind(raw)) t = "";            // never keep personal data
    return t || (el.localName + (el.classList[0] ? "." + el.classList[0] : ""));
  }

  L.register({
    id: "calm",
    frames: "top",
    start(ctx) {
      const host = ctx.host, signal = ctx.signal;
      let rules = [], style = null, chip = null, panel = null, picking = null;
      const ui = () => { const u = ctx.ui; if (!style) style = u.css(CSS); return u; };

      function apply() {
        const css = rules.map((r) => "html:not([" + SHOW + "]) :is(" + r.s + "){display:none!important}\n" +
          "html[" + SHOW + "] :is(" + r.s + "){outline:2px dashed #b25e00!important;outline-offset:-2px!important;opacity:.55!important}").join("\n");
        ctx.pageCSS("sfcc-labs-calm", css);
        drawChip();
      }
      function load() {
        try { chrome.storage.local.get(KEY, (r) => { rules = normalize(r && r[KEY])[host] || []; apply(); }); } catch (e) {}
      }
      function save(next) {
        try {
          chrome.storage.local.get(KEY, (r) => {
            const all = normalize(r && r[KEY]);
            if (next.length) all[host] = next.slice(-MAX); else delete all[host];
            chrome.storage.local.set({ [KEY]: all });
          });
        } catch (e) {}
      }
      chrome.storage.onChanged.addListener(function onCh(ch, area) {
        if (signal.aborted) { chrome.storage.onChanged.removeListener(onCh); return; }
        if (area === "local" && ch[KEY]) { rules = normalize(ch[KEY].newValue)[host] || []; apply(); if (panel) drawPanel(); }
      });

      const onPage = () => rules.filter((r) => count(r.s) > 0);

      /* ---------- chip + panel ---------- */
      function drawChip() {
        const here = onPage().length;
        if (!here && !panel) { if (chip) { chip.remove(); chip = null; } return; }
        const u = ui();
        if (!chip) {
          chip = document.createElement("button"); chip.type = "button"; chip.className = "chip cm-chip";
          chip.setAttribute("aria-haspopup", "dialog");
          chip.addEventListener("click", () => (panel ? closePanel() : openPanel()));
          u.dock.appendChild(chip);
        }
        chip.textContent = here + " hidden";
        chip.title = "Calm mode: " + here + " part" + (here === 1 ? "" : "s") + " of this page hidden";
      }
      function openPanel() {
        panel = document.createElement("div"); panel.className = "panel cm-panel";
        panel.setAttribute("role", "dialog"); panel.setAttribute("aria-label", "Hidden parts");
        ui().layer.appendChild(panel);
        drawPanel();
        const f = panel.querySelector("button"); if (f) f.focus();
        panel.addEventListener("keydown", (e) => { if (e.key === "Escape") closePanel(); });
      }
      function closePanel() {
        if (!panel) return;
        panel.remove(); panel = null;
        document.documentElement.removeAttribute(SHOW);
        drawChip();
        if (chip) chip.focus();
      }
      function drawPanel() {
        if (!panel) return;
        panel.replaceChildren();
        const h = document.createElement("h2"); h.textContent = "Hidden on this page";
        const x = document.createElement("button"); x.type = "button"; x.className = "x"; x.textContent = "×"; x.setAttribute("aria-label", "Close");
        x.addEventListener("click", closePanel); h.appendChild(x); panel.appendChild(h);
        const list = onPage();
        if (list.length) {
          const ul = document.createElement("ul");
          list.forEach((r) => {
            const li = document.createElement("li");
            const t = document.createElement("span"); t.textContent = r.label || r.s; t.title = r.s;
            const b = document.createElement("button"); b.type = "button"; b.className = "btn cm-unhide"; b.textContent = "Show";
            b.title = "Stop hiding this";
            b.addEventListener("click", () => { rules = rules.filter((x) => x !== r); save(rules); apply(); drawPanel(); });
            li.append(t, b); ul.appendChild(li);
          });
          panel.appendChild(ul);
        } else {
          const p = document.createElement("p"); p.className = "mut"; p.textContent = "Nothing is hidden on this page."; panel.appendChild(p);
        }
        const acts = document.createElement("div"); acts.className = "acts";
        const peek = document.createElement("button"); peek.type = "button"; peek.className = "btn cm-peek";
        const showing = document.documentElement.hasAttribute(SHOW);
        peek.textContent = showing ? "Hide them again" : "Show them for now";
        peek.setAttribute("aria-pressed", String(showing));
        peek.addEventListener("click", () => { document.documentElement.toggleAttribute(SHOW); drawPanel(); });
        const pick = document.createElement("button"); pick.type = "button"; pick.className = "btn primary cm-pick"; pick.textContent = "Hide something else";
        pick.addEventListener("click", () => { closePanel(); startPick(); });
        acts.append(pick, peek);
        panel.appendChild(acts);
      }

      /* ---------- picker ---------- */
      function startPick() {
        if (picking) return;
        const u = ui();
        const box = document.createElement("div"); box.className = "cm-hover"; box.hidden = true;
        const bar = document.createElement("div"); bar.className = "cm-bar"; bar.setAttribute("role", "dialog"); bar.setAttribute("aria-label", "Hide part of the page");
        u.layer.append(box, bar);
        const ac = new AbortController();
        picking = { box, bar, ac, target: null, locked: false };
        const opt = { capture: true, signal: ac.signal };
        const drawBar = () => {
          bar.replaceChildren();
          const t = picking.target;
          const what = document.createElement("span"); what.className = "what";
          if (!t || !picking.locked) { what.textContent = "Click the part of the page to hide. Esc to stop."; bar.append(what, button("Cancel", "btn cm-cancel", stopPick)); return; }
          const sel = selectorFor(t), n = count(sel);
          what.textContent = "Hide “" + labelFor(t) + "”" + (n > 1 ? " and " + (n - 1) + " more like it" : "") + "?";
          what.title = sel;
          const up = button("Bigger", "btn cm-parent", () => { if (t.parentElement && t.parentElement !== document.body) { picking.target = t.parentElement; frame(); drawBar(); } });
          up.title = "Pick the element around it";
          bar.append(what, up, button("Hide", "btn primary cm-hide", () => {
            const next = rules.filter((r) => r.s !== sel).concat([{ s: sel, label: labelFor(t) }]);
            rules = next; save(next); stopPick(); apply();
          }), button("Cancel", "btn cm-cancel", stopPick));
          const hb = bar.querySelector(".cm-hide"); if (hb) hb.focus();
        };
        const frame = () => {
          const t = picking.target;
          if (!t) { box.hidden = true; return; }
          const r = t.getBoundingClientRect();
          box.hidden = false;
          Object.assign(box.style, { left: r.left + "px", top: r.top + "px", width: r.width + "px", height: r.height + "px" });
        };
        const pickable = (el) => el && el.nodeType === 1 && el !== u.host && el !== document.documentElement && el !== document.body && el.localName !== "ccbm";
        document.addEventListener("mousemove", (e) => {
          if (picking.locked) return;
          const el = e.target;
          if (!pickable(el)) return;
          picking.target = el; frame();
        }, opt);
        document.addEventListener("click", (e) => {
          if (e.target === u.host) return;     // our own bar
          e.preventDefault(); e.stopImmediatePropagation();
          if (!pickable(e.target)) return;
          picking.target = e.target; picking.locked = true; frame(); drawBar();
        }, opt);
        ["mousedown", "mouseup", "pointerdown", "pointerup", "submit"].forEach((t) => document.addEventListener(t, (e) => { if (e.target !== u.host) { e.preventDefault(); e.stopImmediatePropagation(); } }, opt));
        document.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.preventDefault(); stopPick(); } }, opt);
        window.addEventListener("scroll", frame, { capture: true, passive: true, signal: ac.signal });
        drawBar();
      }
      function button(text, cls, fn) { const b = document.createElement("button"); b.type = "button"; b.className = cls; b.textContent = text; b.addEventListener("click", fn); return b; }
      function stopPick() {
        if (!picking) return;
        picking.ac.abort(); picking.box.remove(); picking.bar.remove(); picking = null;
      }

      ctx.ready(() => {
        load();
        let mt = 0;
        const mo = new MutationObserver(() => { clearTimeout(mt); mt = setTimeout(drawChip, 500); });
        mo.observe(document.body || document.documentElement, { childList: true, subtree: true });
        signal.addEventListener("abort", () => { mo.disconnect(); clearTimeout(mt); }, { once: true });
      });

      return {
        update(c) { ctx = c; },
        stop() { stopPick(); if (panel) panel.remove(); if (chip) chip.remove(); if (style) style.remove(); document.documentElement.removeAttribute(SHOW); },
        ask(msg) {
          if (msg.type === "pick") { startPick(); return { ok: true }; }
          return { ok: true, hidden: rules.length, onPage: onPage().length };
        }
      };
    }
  });
})();
