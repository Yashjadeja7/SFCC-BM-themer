/* Labs › Quick preview: for the HTML and JSON merchants paste into BM.
   A badge on text boxes that hold HTML opens a preview at desktop, tablet or
   mobile width, updated as you type, with notes (missing alt text, http://
   links, unclosed tags, and the content link functions BM resolves later:
   $url()$, $staticlink$, $include()$ …). Text boxes that hold JSON get a
   valid / error badge with the line, and a Format button. Fields holding a
   hex colour get a swatch.

   Safety: the preview is a sandboxed frame (no scripts, no forms, no
   navigation) with a Content-Security-Policy that blocks every request;
   images load only when you press "Load images". The HTML is cleaned in an
   inert DOMParser document first. Badges float in the extension's own layer;
   BM's page isn't changed, and a field changes only when you press Format. */
(function () {
  "use strict";
  const L = window.SFCCLABS;
  if (!L || !L.register) return;

  const CSS = `
    .pq-badge { pointer-events: auto; position: fixed; display: inline-flex; align-items: center; gap: 4px; height: 20px; padding: 0 7px;
      font-size: 11px; font-weight: 600; border-radius: 10px; border: 1px solid var(--line); background: var(--bg); color: var(--fg);
      box-shadow: 0 1px 3px rgba(0,0,0,.15); cursor: pointer; white-space: nowrap; }
    .pq-badge:hover { background: var(--bg2); }
    .pq-badge.ok { color: #2e7d32; }
    .wrap.dark .pq-badge.ok { color: #7dd08a; }
    .pq-badge.err { color: var(--bad); border-color: var(--bad); }
    .pq-sw { pointer-events: auto; position: fixed; width: 16px; height: 16px; border-radius: 4px; box-shadow: inset 0 0 0 1px rgba(0,0,0,.2), 0 0 0 1px rgba(255,255,255,.6); }
    .pq-drawer { pointer-events: auto; position: absolute; top: 0; right: 0; bottom: 0; width: min(760px, 60vw); min-width: 360px; display: flex; flex-direction: column;
      background: var(--bg); color: var(--fg); border-left: 1px solid var(--line); box-shadow: var(--shadow); }
    .pq-head { display: flex; align-items: center; gap: 8px; padding: 10px 12px; border-bottom: 1px solid var(--line); flex-wrap: wrap; }
    .pq-head h2 { font-size: 13px; margin: 0 auto 0 0; }
    .pq-seg { display: inline-flex; border: 1px solid var(--line); border-radius: 6px; overflow: hidden; }
    .pq-seg button { font: inherit; font-size: 12px; border: 0; background: var(--bg); color: var(--mut); padding: 4px 9px; cursor: pointer; }
    .pq-seg button[aria-pressed=true] { background: var(--bg2); color: var(--fg); font-weight: 600; }
    .pq-stage { flex: 1; overflow: auto; background: repeating-conic-gradient(var(--bg2) 0 25%, var(--bg) 0 50%) 0 0 / 16px 16px; position: relative; }
    .pq-frame-wrap { transform-origin: 0 0; position: absolute; left: 0; top: 0; }
    .pq-frame-wrap iframe { border: 0; background: #fff; display: block; }
    .pq-notes { border-top: 1px solid var(--line); padding: 8px 12px; max-height: 32%; overflow: auto; font-size: 12px; }
    .pq-notes ul { margin: 4px 0 0; padding-left: 18px; }
    .pq-notes code { font-family: ui-monospace, Menlo, Consolas, monospace; font-size: 11.5px; }
    .pq-json { pointer-events: auto; position: fixed; width: 320px; background: var(--bg); color: var(--fg); border: 1px solid var(--line);
      border-radius: 10px; box-shadow: var(--shadow); padding: 10px 12px; font-size: 12px; }
    .pq-json p { margin: 0 0 8px; }
    .pq-json .acts { display: flex; gap: 6px; justify-content: flex-end; }
  `;
  const WIDTHS = { Desktop: 1280, Tablet: 768, Mobile: 375 };
  const MAX_FIELDS = 150;

  // Clean HTML for the preview: inert parse, drop scripts / handlers / forms'
  // actions, neutralise links, stand in for BM's content link functions.
  function previewDoc(src, images) {
    const fnNote = '<span style="border:1px dashed #999;padding:1px 4px;color:#555;font:12px system-ui">$1</span>';
    let html = String(src || "")
      .replace(/\$include\(([^$]*)\)\$/g, (m, a) => fnNote.replace("$1", "Included: " + a.replace(/[<>&"']/g, "")))
      .replace(/\$(?:url|httpUrl|httpsUrl)\([^$]*\)\$/g, "#")
      .replace(/\$(?:staticlink|urlstatic)\$/g, "about:blank#static");
    const doc = new DOMParser().parseFromString(html, "text/html");
    doc.querySelectorAll("script, iframe, frame, object, embed, base, meta, link, portal").forEach((e) => e.remove());
    // The CSP below is a second line: Chrome's preload scanner can fetch an
    // image before a <meta> CSP applies, so resource URLs are removed here
    // unless the user asked for images (then only https: and data: stay).
    const RES = ["src", "srcset", "poster", "background", "data", "lowsrc", "dynsrc", "imagesrcset", "href"];
    const okUrl = (v) => /^\s*(https:|data:)/i.test(v);
    const cssUrls = (css) => images ? css.replace(/url\s*\(\s*(['"]?)\s*(?!https:|data:)[^)]*\)/gi, "none")
      : css.replace(/@import[^;]*;?/gi, "").replace(/url\s*\([^)]*\)/gi, "none").replace(/image-set\s*\([^)]*\)/gi, "none");
    doc.querySelectorAll("*").forEach((e) => {
      for (const a of Array.from(e.attributes)) if (/^on/i.test(a.name) || /^\s*javascript:/i.test(a.value)) e.removeAttribute(a.name);
      if (e.localName === "a" || e.localName === "area") {
        if (e.hasAttribute("href")) { e.setAttribute("title", e.getAttribute("href")); e.setAttribute("href", "#"); }
      } else {
        RES.forEach((a) => {
          if (!e.hasAttribute(a)) return;
          const v = e.getAttribute(a);
          if (!images || (a.indexOf("srcset") >= 0 ? v.split(",").some((x) => !okUrl(x)) : !okUrl(v))) e.removeAttribute(a);
        });
      }
      if (e.hasAttribute("style")) e.setAttribute("style", cssUrls(e.getAttribute("style")));
      if (e.localName === "style") e.textContent = cssUrls(e.textContent);
      if (e.localName === "form") e.removeAttribute("action");
    });
    const csp = "default-src 'none'; style-src 'unsafe-inline'; font-src data:" + (images ? " https:; img-src data: https:" : "; img-src data:");
    return '<!DOCTYPE html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="' + csp + '">' +
      '<style>body{margin:12px;font-family:system-ui,sans-serif}img:not([src]){display:inline-block;min-width:48px;min-height:32px;outline:1px dashed #bbb;background:#f3f3f3}</style></head><body>' +
      doc.body.innerHTML + "</body></html>";
  }

  L.register({
    id: "preview",
    frames: "all",
    start(ctx) {
      const signal = ctx.signal;
      let style = null;
      const ui = () => { const u = ctx.ui; if (!style) style = u.css(CSS); return u; };
      const tracked = new Map();   // element -> { kind, badge }
      let drawer = null, jsonPop = null;

      /* ---------- what each field holds ---------- */
      function kindOf(el) {
        if (el.localName === "textarea") {
          const v = el.value;
          if (L.looksLikeJSON(v)) return "json";
          if (L.looksLikeHTML(v)) return "html";
          return "";
        }
        if (el.localName === "input" && (el.type === "text" || el.type === "") && L.RE_HEX.test(el.value.trim())) return "color";
        return "";
      }
      function badgeFor(el, kind) {
        const u = ui();
        const rec = tracked.get(el);
        if (rec && rec.kind === kind) { fill(el, rec); return; }
        if (rec) rec.badge.remove();
        if (!kind) { tracked.delete(el); return; }
        let b;
        if (kind === "color") { b = document.createElement("span"); b.className = "pq-sw"; }
        else {
          b = document.createElement("button"); b.type = "button"; b.className = "pq-badge";
          b.addEventListener("click", (e) => { e.stopPropagation(); kind === "html" ? openPreview(el) : openJSON(el, b); });
        }
        u.layer.appendChild(b);
        const r = { kind, badge: b };
        tracked.set(el, r);
        fill(el, r);
      }
      function fill(el, rec) {
        const b = rec.badge;
        if (rec.kind === "color") { b.style.background = el.value.trim(); b.title = el.value.trim(); return; }
        if (rec.kind === "html") {
          const n = L.lintHTML(el.value).length;
          b.textContent = "Preview" + (n ? " · " + n + " note" + (n === 1 ? "" : "s") : "");
          b.title = "Preview this HTML (Labs)";
          b.className = "pq-badge";
          return;
        }
        const r = L.checkJSON(el.value);
        b.textContent = r.ok ? "JSON ✓" : "JSON ✗ line " + (r.line || "?");
        b.className = "pq-badge " + (r.ok ? "ok" : "err");
        b.title = r.ok ? "Valid JSON. Click to format it." : r.error + (r.hint ? " · " + r.hint : "");
      }
      function place() {
        for (const [el, rec] of tracked) {
          if (!el.isConnected) { rec.badge.remove(); tracked.delete(el); continue; }
          const r = el.getBoundingClientRect();
          const vis = r.width > 30 && r.height > 10 && r.bottom > 0 && r.top < innerHeight;
          rec.badge.hidden = !vis;
          if (!vis) continue;
          if (rec.kind === "color") {
            rec.badge.style.left = (r.right - 21) + "px";
            rec.badge.style.top = (r.top + (r.height - 16) / 2) + "px";
          } else {
            const w = rec.badge.offsetWidth || 70;
            rec.badge.style.left = Math.max(r.left + 4, r.right - w - 6) + "px";
            rec.badge.style.top = Math.max(0, r.top - 10) + "px";
          }
        }
      }
      let placeRaf = 0;
      const schedulePlace = () => { if (!placeRaf) placeRaf = requestAnimationFrame(() => { placeRaf = 0; place(); }); };
      function scan() {
        const els = document.querySelectorAll("textarea, input[type=text], input:not([type])");
        let n = 0;
        for (const el of els) {
          if (n >= MAX_FIELDS) break;
          const k = kindOf(el);
          if (k || tracked.has(el)) { badgeFor(el, k); n++; }
        }
        schedulePlace();
      }

      /* ---------- HTML preview drawer ---------- */
      let width = "Desktop", images = false, source = null, frame = null, wrapEl = null, stage = null, notes = null, refreshT = 0;
      function openPreview(el) {
        closeJSON();
        source = el;
        if (!drawer) buildDrawer();
        refresh();
        drawer.querySelector(".x").focus();
      }
      function buildDrawer() {
        const u = ui();
        drawer = document.createElement("div");
        drawer.className = "pq-drawer";
        drawer.setAttribute("role", "dialog");
        drawer.setAttribute("aria-label", "HTML preview");
        const head = document.createElement("div"); head.className = "pq-head";
        const h = document.createElement("h2"); h.textContent = "Preview";
        const seg = document.createElement("div"); seg.className = "pq-seg"; seg.setAttribute("role", "group"); seg.setAttribute("aria-label", "Width");
        Object.keys(WIDTHS).forEach((k) => {
          const b = document.createElement("button"); b.type = "button"; b.textContent = k; b.title = WIDTHS[k] + " px";
          b.setAttribute("aria-pressed", String(k === width));
          b.addEventListener("click", () => { width = k; seg.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b))); layout(); });
          seg.appendChild(b);
        });
        const img = document.createElement("button"); img.type = "button"; img.className = "btn pq-images"; img.textContent = "Load images";
        img.title = "Images are blocked until you ask, so nothing is requested by surprise.";
        img.setAttribute("aria-pressed", "false");
        img.addEventListener("click", () => { images = !images; img.setAttribute("aria-pressed", String(images)); img.textContent = images ? "Images on" : "Load images"; refresh(); });
        const x = document.createElement("button"); x.type = "button"; x.className = "x"; x.textContent = "×"; x.setAttribute("aria-label", "Close preview");
        x.addEventListener("click", closePreview);
        head.append(h, seg, img, x);
        stage = document.createElement("div"); stage.className = "pq-stage";
        wrapEl = document.createElement("div"); wrapEl.className = "pq-frame-wrap";
        frame = document.createElement("iframe");
        frame.setAttribute("sandbox", "");                 // no scripts, forms, popups or navigation
        frame.setAttribute("referrerpolicy", "no-referrer");
        frame.setAttribute("title", "Preview of the HTML in the text box");
        wrapEl.appendChild(frame); stage.appendChild(wrapEl);
        notes = document.createElement("div"); notes.className = "pq-notes"; notes.setAttribute("aria-live", "polite");
        drawer.append(head, stage, notes);
        drawer.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.stopPropagation(); closePreview(); } });
        u.layer.appendChild(drawer);
        new ResizeObserver(layout).observe(stage);
      }
      function layout() {
        if (!drawer) return;
        const w = WIDTHS[width], avail = stage.clientWidth || 600;
        const scale = Math.min(1, avail / w);
        const hgt = Math.max(300, (stage.clientHeight || 500) / scale);
        frame.style.width = w + "px"; frame.style.height = hgt + "px";
        wrapEl.style.transform = "scale(" + scale + ")";
      }
      function refresh() {
        if (!drawer || !source) return;
        const v = source.value;
        frame.srcdoc = previewDoc(v, images);
        layout();
        notes.replaceChildren();
        const issues = L.lintHTML(v), fns = L.linkFunctions(v);
        const title = document.createElement("div");
        title.textContent = issues.length ? "Notes" : "No problems found.";
        notes.appendChild(title);
        const ul = document.createElement("ul");
        issues.forEach((i) => { const li = document.createElement("li"); li.textContent = i.text; ul.appendChild(li); });
        Object.keys(fns).forEach((k) => {
          const li = document.createElement("li");
          const c = document.createElement("code"); c.textContent = "$" + k + (k === "staticlink" ? "" : "()") + "$";
          li.append(c, " ×" + fns[k] + ": " + (k === "include" ? "shown as a placeholder" : "filled in by the storefront; a dummy link here"));
          ul.appendChild(li);
        });
        if (ul.childElementCount) notes.appendChild(ul);
      }
      function closePreview() {
        if (!drawer) return;
        const back = source;
        drawer.remove(); drawer = frame = wrapEl = stage = notes = null; source = null;
        try { if (back) back.focus(); } catch (e) {}
      }

      /* ---------- JSON popover ---------- */
      function openJSON(el, badge) {
        closeJSON();
        const r = L.checkJSON(el.value);
        jsonPop = document.createElement("div"); jsonPop.className = "pq-json"; jsonPop.setAttribute("role", "dialog"); jsonPop.setAttribute("aria-label", "JSON check");
        const p = document.createElement("p");
        p.textContent = r.ok ? "Valid JSON." : "Not valid JSON: " + r.error + (r.line ? " (line " + r.line + ", column " + r.col + ")" : "") + "." + (r.hint ? " " + r.hint : "");
        const acts = document.createElement("div"); acts.className = "acts";
        if (r.ok) {
          const fmt = document.createElement("button"); fmt.type = "button"; fmt.className = "btn primary pq-format"; fmt.textContent = "Format";
          fmt.title = "Indent the JSON in the text box (you still need to save in BM)";
          fmt.addEventListener("click", () => {
            el.value = JSON.stringify(r.value, null, 2);
            el.dispatchEvent(new Event("input", { bubbles: true }));
            el.dispatchEvent(new Event("change", { bubbles: true }));
            closeJSON(); el.focus();
          });
          acts.appendChild(fmt);
        }
        const close = document.createElement("button"); close.type = "button"; close.className = "btn"; close.textContent = "Close";
        close.addEventListener("click", () => { closeJSON(); badge.focus(); });
        acts.appendChild(close);
        jsonPop.append(p, acts);
        jsonPop.addEventListener("keydown", (e) => { if (e.key === "Escape") { closeJSON(); badge.focus(); } });
        ui().layer.appendChild(jsonPop);
        const b = badge.getBoundingClientRect();
        jsonPop.style.left = Math.max(8, Math.min(b.right - 320, innerWidth - 328)) + "px";
        jsonPop.style.top = Math.min(b.bottom + 6, innerHeight - jsonPop.offsetHeight - 8) + "px";
        (jsonPop.querySelector(".pq-format") || close).focus();
      }
      function closeJSON() { if (jsonPop) { jsonPop.remove(); jsonPop = null; } }

      /* ---------- keep up with the page ---------- */
      document.addEventListener("input", (e) => {
        const el = e.target;
        if (!el || !/^(textarea|input)$/.test(el.localName)) return;
        const k = kindOf(el);
        if (k || tracked.has(el)) { badgeFor(el, k); schedulePlace(); }
        if (el === source) { clearTimeout(refreshT); refreshT = setTimeout(refresh, 200); }
      }, { capture: true, signal });
      window.addEventListener("scroll", schedulePlace, { capture: true, passive: true, signal });
      window.addEventListener("resize", schedulePlace, { passive: true, signal });
      document.addEventListener("pointerdown", (e) => { if (jsonPop && e.target !== ctx.ui.host) closeJSON(); }, { signal });
      let mt = 0;
      ctx.ready(() => {
        scan();
        const mo = new MutationObserver(() => { clearTimeout(mt); mt = setTimeout(scan, 300); schedulePlace(); });
        mo.observe(document.body || document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["style", "class", "hidden"] });
        signal.addEventListener("abort", () => mo.disconnect(), { once: true });
      });

      return {
        update(c) { ctx = c; },
        stop() {
          clearTimeout(mt); clearTimeout(refreshT); cancelAnimationFrame(placeRaf);
          for (const [, rec] of tracked) rec.badge.remove();
          tracked.clear(); closePreview(); closeJSON(); if (style) style.remove();
        }
      };
    }
  });
})();
