/* Tools › Quick preview: what the HTML in a text box will look like on the site,
   before anything is saved or published.

   A badge on text boxes that hold HTML opens a drawer that shows it with the
   site's own stylesheet and library images, at desktop, tablet or phone width,
   updated as you type, with notes (missing alt text, unclosed tags, images that
   aren't there …). Text boxes that hold JSON get a valid / error badge.

   - The stylesheet is <site>/css/global.css, where SFRA puts it; another path
     can be typed once per site.
   - BM's content links ($include(…)$, ?$staticlink$, $url(…)$) are resolved
     as far as the text allows: see resolveContent in labs/lib.js.

   Safety: the preview is a sandboxed frame (no scripts, forms or navigation).
   The HTML is cleaned in an inert document first. Files come only from this
   BM's own static folder; anything from another server waits for a click.
   Badges float in the extension's own layer; a field changes only when you
   press Format, and never while BM has it locked. */
(function () {
  "use strict";
  const L = window.SFCCLABS, E = window.SFCCTHEMER;
  if (!L || !L.register) return;

  const CSS = `
    [hidden] { display: none !important; }
    .pq-badge { pointer-events: auto; position: fixed; display: inline-flex; align-items: center; height: 20px; padding: 0 8px;
      font-size: 11px; font-weight: 600; border-radius: 10px; border: 1px solid var(--line); background: var(--bg); color: var(--fg);
      box-shadow: 0 1px 3px rgba(0,0,0,.15); cursor: pointer; white-space: nowrap; }
    .pq-badge:hover { background: var(--bg2); }
    .pq-badge.err { color: var(--bad); border-color: var(--bad); }
    .pq-drawer { pointer-events: auto; position: absolute; top: 0; right: 0; bottom: 0; width: min(820px, 62vw); min-width: 360px; display: flex; flex-direction: column;
      background: var(--bg); color: var(--fg); border-left: 1px solid var(--line); box-shadow: var(--shadow); }
    .pq-head { display: flex; align-items: center; gap: 8px; padding: 10px 12px; border-bottom: 1px solid var(--line); flex-wrap: wrap; }
    .pq-head h2 { font-size: 13px; margin: 0 auto 0 0; }
    .pq-seg { display: inline-flex; border: 1px solid var(--line); border-radius: 6px; overflow: hidden; }
    .pq-seg button { font: inherit; font-size: 12px; border: 0; background: var(--bg); color: var(--mut); padding: 4px 9px; cursor: pointer; }
    .pq-seg button[aria-pressed=true] { background: var(--bg2); color: var(--fg); font-weight: 600; }
    .pq-stage { flex: 1; overflow: auto; background: var(--bg2); position: relative; }
    .pq-fit { transform-origin: 0 0; position: absolute; top: 0; }
    .pq-fit iframe { border: 0; background: #fff; display: block; }
    .pq-notes { border-top: 1px solid var(--line); padding: 10px 12px; max-height: 34%; overflow: auto; font-size: 12px; }
    .pq-notes ul { margin: 0; padding-left: 18px; }
    .pq-notes li.ok { list-style: none; margin-left: -18px; color: var(--mut); }
    .pq-css { display: flex; align-items: center; gap: 6px; margin-top: 8px; }
    .pq-css input[type=text] { flex: 1; min-width: 0; }
    .pq-css label { white-space: nowrap; }
    .pq-json { pointer-events: auto; position: fixed; width: 320px; background: var(--bg); color: var(--fg); border: 1px solid var(--line);
      border-radius: 10px; box-shadow: var(--shadow); padding: 10px 12px; font-size: 12px; }
    .pq-json p { margin: 0 0 8px; }
    .pq-json .acts { display: flex; gap: 6px; justify-content: flex-end; }
  `;
  const WIDTHS = { Desktop: 1280, Tablet: 768, Phone: 375 };
  const STATIC = "/on/demandware.static/";
  const DEFAULT_CSS = "css/global.css";
  const NOWHERE = "about:srcdoc#";         // the top of the preview
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const button = (cls, text, fn) => { const b = el("button", cls, text); b.type = "button"; b.addEventListener("click", fn); return b; };

  /* ---------- files on this BM ---------- */
  // Only static files: any other BM address could do something when requested, and
  // the text decides the path ("../../on/demandware.store/…").
  function isStatic(url) { try { const u = new URL(url, location.origin); return u.origin === location.origin && u.pathname.startsWith(STATIC); } catch (e) { return false; } }
  // What's there stays there. What isn't can be uploaded any moment: look again
  // after ten seconds, not on every key.
  const checked = new Map();   // url -> { is: Promise<bool>, no: when it wasn't there }
  function exists(url, look) {
    if (!isStatic(url)) return Promise.resolve(false);
    let c = checked.get(url);
    if (!c || c.no && Date.now() - c.no > 10e3) { checked.set(url, c = { is: null, no: 0 }); c.is = look(url).then((ok) => { if (!ok) c.no = Date.now(); return ok; }); }
    return c.is;
  }
  const imageExists = (url) => exists(url, () => new Promise((res) => { const i = new Image(); i.onload = () => res(true); i.onerror = () => res(false); i.src = url; }));
  const cssExists = (url) => exists(url, () => fetch(url, { method: "HEAD", credentials: "same-origin", cache: "no-cache" }).then((r) => r.ok && /css/.test(r.headers.get("content-type") || ""), () => false));
  const forgetMissing = () => checked.forEach((c, url) => { if (c.no) checked.delete(url); });
  const libUrl = (lib, file) => STATIC + "-/Library-Sites-" + lib + "/default/" + file;
  // Where each library file is: { "images/a.png" (encoded): url }
  async function locate(files, libs) {
    const out = {};
    await Promise.all(files.slice(0, 60).map(async (f) => {
      const enc = encodeURI(f).replace(/['()]/g, (c) => "%" + c.charCodeAt(0).toString(16));
      for (const lib of libs) { const u = libUrl(lib, enc); if (await imageExists(u)) { out[enc] = u; return; } }
    }));
    return out;
  }

  /* ---------- the document in the frame ---------- */
  // Returns { doc, missing, external }.
  function buildDoc(src, where, cssUrl, allowExternal) {
    const doc = new DOMParser().parseFromString(L.resolveContent(src).html, "text/html");
    const missing = [], origin = location.origin;
    let external = 0;
    // An address from the HTML -> one the preview may load, or "".
    function safe(v) {
      v = String(v || "").trim();
      if (/^data:(image|font)\//i.test(v)) return v;
      const lib = /^sfcc-lib:(.*)$/.exec(v);
      if (lib) { if (where[lib[1]]) return origin + where[lib[1]]; if (missing.indexOf(lib[1]) < 0) missing.push(lib[1]); return ""; }
      let u; try { u = new URL(v, origin + "/"); } catch (e) { return ""; }
      if (u.origin === origin) return isStatic(u.href) ? u.href : "";
      if (u.protocol !== "https:") return "";
      external++;
      return allowExternal ? u.href : "";
    }
    const css = (t) => t.replace(/@import[^;]*;?/gi, "").replace(/image-set\s*\([^)]*\)/gi, "none")
      .replace(/url\s*\(\s*(["']?)(.*?)\1\s*\)/gi, (m, q, v) => { const s = safe(v); return s ? 'url("' + s.replace(/["\\\n]/g, "") + '")' : "none"; });
    doc.querySelectorAll("script, iframe, frame, object, embed, base, meta, link, portal, noscript").forEach((e) => e.remove());
    // An SVG animation can give a link another address later on.
    doc.querySelectorAll("animate, set").forEach((e) => { if (/href/i.test(e.getAttribute("attributeName") || "")) e.remove(); });
    doc.querySelectorAll("*").forEach((e) => {
      for (const a of Array.from(e.attributes)) if (/^on/i.test(a.name) || /^\s*(javascript|vbscript):/i.test(a.value) || /^(action|formaction|ping|srcdoc)$/i.test(a.name)) e.removeAttribute(a.name);
      // Lazy-loading scripts don't run here: show what they would load.
      if (e.localName === "img" && !e.getAttribute("src") && e.getAttribute("data-src")) e.setAttribute("src", e.getAttribute("data-src"));
      // Links look like links but lead nowhere: the sandbox doesn't stop the frame
      // itself from leaving, and in here a plain "#" is the address of the BM page.
      if (e.localName === "a" || e.localName === "area") ["href", "xlink:href"].forEach((a) => { if (e.hasAttribute(a)) e.setAttribute(a, NOWHERE); });
      else ["src", "poster", "background", "data", "href", "xlink:href"].forEach((a) => {
        if (!e.hasAttribute(a)) return;
        const v = e.getAttribute(a);
        if (/href$/.test(a) && v.charAt(0) === "#") return;     // <use href="#icon">
        const s = safe(v);
        if (s) e.setAttribute(a, s); else { e.removeAttribute(a); if (e.localName === "img") e.classList.add("sfcc-missing"); }
      });
      if (e.hasAttribute("srcset")) {
        const set = e.getAttribute("srcset").split(/,\s+/).map((x) => { const p = x.trim().split(/\s+/), s = safe(p[0]); return s ? [s].concat(p.slice(1)).join(" ") : ""; }).filter(Boolean);
        if (set.length) e.setAttribute("srcset", set.join(", ")); else e.removeAttribute("srcset");
      }
      if (e.hasAttribute("style")) e.setAttribute("style", css(e.getAttribute("style")));
      if (e.localName === "style") e.textContent = css(e.textContent);
    });
    // Second line of defence, and what holds back the stylesheet's own requests.
    const from = origin + STATIC + (allowExternal ? " https:" : "");
    const csp = "default-src 'none'; style-src 'unsafe-inline' " + from + "; img-src data: " + from + "; font-src data: " + from;
    return {
      missing, external,
      doc: '<!DOCTYPE html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="' + csp + '">' +
        '<meta name="viewport" content="width=device-width">' +
        (cssUrl ? '<link rel="stylesheet" href="' + origin + cssUrl + '">' : "<style>body{font-family:system-ui,sans-serif}</style>") +
        "<style>body{margin:0;padding:16px;background:#fff}.sfcc-missing{display:inline-block;min-width:80px;min-height:48px;outline:1px dashed #999;background:#f3f3f3}" +
        ".sfcc-include{display:inline-block;border:1px dashed #999;padding:2px 6px;color:#555;font:12px system-ui}</style></head>" +
        '<body><div class="content-asset">' + doc.body.innerHTML + "</div></body></html>"
    };
  }

  L.register({
    id: "preview",
    frames: "all",
    start(ctx) {
      const signal = ctx.signal, site = ctx.place.site, siteKey = ctx.host + "|" + site;
      let style = null;
      const ui = () => { const u = ctx.ui; if (!style) style = u.css(CSS); return u; };
      const tracked = new Map();   // textarea -> { kind, badge }
      let drawer = null, jsonPop = null;

      /* ---------- the content libraries this site uses ---------- */
      const known = () => (ctx.state.libs || {})[siteKey] || [];
      function learnLibraries(ids) {
        const now = known(), add = ids.filter((x, i) => /^[\w.-]{1,60}$/.test(x) && now.indexOf(x) < 0 && ids.indexOf(x) === i);
        if (site && add.length) ctx.setState({ libs: Object.assign({}, ctx.state.libs, { [siteKey]: add.concat(now).slice(0, 8) }) });
      }
      // "Content > Libraries > RefArchSharedLibrary > Content"
      function libraryInBreadcrumb() {
        const bc = document.querySelector(L.part("page.breadcrumb")), parts = bc ? bc.textContent.split(">").map((x) => x.trim()) : [];
        return parts.length > 3 && /^ViewLibrary/.test(ctx.place.screen) ? [parts[2]] : [];
      }

      /* ---------- badges ---------- */
      function kindOf(t) { return L.looksLikeJSON(t.value) ? "json" : L.looksLikeHTML(t.value) ? "html" : ""; }
      function track(t) {
        const kind = kindOf(t), rec = tracked.get(t);
        if (rec && rec.kind !== kind) { rec.badge.remove(); tracked.delete(t); }
        if (!kind) return;
        let r = tracked.get(t);
        if (!r) {
          const b = button("pq-badge", "", (e) => { e.stopPropagation(); if (kind === "html") openPreview(t); else openJSON(t, b); });
          ui().layer.appendChild(b);
          tracked.set(t, r = { kind, badge: b });
        }
        if (kind === "html") { r.badge.textContent = "Preview"; r.badge.title = "Preview this HTML with the site's styles"; return; }
        const j = L.checkJSON(t.value);
        r.badge.textContent = j.ok ? "JSON ✓" : "JSON error" + (j.line ? ", line " + j.line : "");
        r.badge.classList.toggle("err", !j.ok);
        r.badge.title = j.ok ? "Valid JSON" : j.error;
      }
      // Is the top right corner of the box on screen? BM scrolls inside panels,
      // so a box can be hidden below BM's header and still be "in the window".
      function cornerVisible(t, r) {
        if (r.width < 60 || r.height < 16) return false;
        let top = 0, bottom = innerHeight;
        for (let p = t.parentElement; p && p !== document.body; p = p.parentElement) {
          if (getComputedStyle(p).overflowY === "visible") continue;
          const c = p.getBoundingClientRect(); top = Math.max(top, c.top); bottom = Math.min(bottom, c.bottom);
        }
        return r.top >= top - 1 && r.top + 14 <= bottom;
      }
      function place() {
        for (const [t, rec] of tracked) {
          if (!t.isConnected) { rec.badge.remove(); tracked.delete(t); continue; }
          const r = t.getBoundingClientRect(), vis = cornerVisible(t, r);
          rec.badge.hidden = !vis;
          if (!vis) continue;
          rec.badge.style.left = Math.max(r.left + 4, r.right - rec.badge.offsetWidth - 8) + "px";
          rec.badge.style.top = Math.max(0, r.top - 10) + "px";
        }
      }
      let raf = 0;
      const schedulePlace = () => { if (!raf && tracked.size) raf = requestAnimationFrame(() => { raf = 0; place(); }); };
      function scan() {
        document.querySelectorAll("textarea").forEach(track);
        learnLibraries(Array.from(tracked.keys()).flatMap((t) => L.librariesIn(t.value)).concat(libraryInBreadcrumb()));
        schedulePlace();
      }

      /* ---------- HTML preview drawer ---------- */
      let width = "Desktop", external = false, styled = true, source = null, frame, fit, stage, notes, sizes, extBtn, ro = null, refreshT = 0, run = 0;
      const cssPath = () => (ctx.dcfg.css || {})[site] || DEFAULT_CSS;
      function openPreview(t) {
        closeJSON(); forgetMissing();
        source = t;
        if (!drawer) buildDrawer();
        refresh();
        drawer.querySelector(".x").focus();
      }
      function buildDrawer() {
        drawer = el("div", "pq-drawer");
        drawer.setAttribute("role", "dialog"); drawer.setAttribute("aria-label", "HTML preview");
        const head = el("div", "pq-head");
        sizes = el("div", "pq-seg"); sizes.setAttribute("role", "group"); sizes.setAttribute("aria-label", "Width");
        Object.keys(WIDTHS).forEach((k) => {
          const b = button("", k, () => { width = k; layout(); });
          b.title = WIDTHS[k] + " px"; sizes.appendChild(b);
        });
        extBtn = button("btn", "", () => { external = !external; refresh(); });
        extBtn.title = "Files from other servers aren't requested until you ask";
        extBtn.hidden = true;
        const x = button("x", "×", closePreview); x.setAttribute("aria-label", "Close preview");
        head.append(el("h2", "", "Preview"), extBtn, sizes, x);
        stage = el("div", "pq-stage"); fit = el("div", "pq-fit"); frame = document.createElement("iframe");
        frame.setAttribute("sandbox", "");                 // no scripts, forms, popups or navigation
        frame.setAttribute("referrerpolicy", "no-referrer");
        frame.title = "Preview of the HTML in the text box";
        fit.appendChild(frame); stage.appendChild(fit);
        notes = el("div", "pq-notes");
        drawer.append(head, stage, notes);
        drawer.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.stopPropagation(); closePreview(); } });
        ui().layer.appendChild(drawer);
        ro = new ResizeObserver(layout); ro.observe(stage);
      }
      function layout() {
        if (!drawer) return;
        const w = WIDTHS[width], avail = stage.clientWidth || 600, scale = Math.min(1, avail / w);
        frame.style.width = w + "px"; frame.style.height = Math.max(300, (stage.clientHeight || 500) / scale) + "px";
        fit.style.transform = "scale(" + scale + ")";
        fit.style.left = Math.max(0, (avail - w * scale) / 2) + "px";
        sizes.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.textContent === width)));
      }
      async function refresh() {
        if (!drawer || !source) return;
        const mine = ++run, src = source.value, res = L.resolveContent(src);
        const cssUrl = site ? STATIC + "Sites-" + site + "-Site/-/default/" + cssPath() : "";
        const libs = L.librariesIn(src).concat(known(), site || []).filter((x, i, a) => x && a.indexOf(x) === i);
        const [hasCss, where] = await Promise.all([cssUrl ? cssExists(cssUrl) : false, locate(res.files, libs)]);
        if (mine !== run || !drawer) return;             // a newer edit is on its way
        const d = buildDoc(src, where, styled && hasCss ? cssUrl : "", external);
        if (frame.srcdoc !== d.doc) frame.srcdoc = d.doc;
        layout();
        extBtn.hidden = !d.external;
        extBtn.textContent = external ? "Block other servers" : "Load " + d.external + " from other servers";
        drawNotes(L.lintHTML(src).map((i) => i.text), res, d, hasCss);
      }
      function drawNotes(issues, res, d, hasCss) {
        const ul = el("ul"), item = (t, title) => { const li = el("li", "", t); if (title) li.title = title; ul.appendChild(li); };
        issues.forEach((t) => item(t));
        const names = (a) => a.slice(0, 3).join(", ") + (a.length > 3 ? " and " + (a.length - 3) + " more" : "");
        const gone = d.missing.map((f) => { try { return decodeURI(f).split("/").pop(); } catch (e) { return f; } });
        if (gone.length) item((gone.length === 1 ? "Image not found on this instance: " : gone.length + " images not found on this instance: ") + names(gone), d.missing.join("\n"));
        if (res.includes.length) item("Filled in by the storefront, shown as a box here: " + names(res.includes));
        if (/<script\b/i.test(source.value)) item("Scripts don't run in the preview.");
        if (!ul.childElementCount) ul.appendChild(el("li", "ok", "No problems found."));
        notes.replaceChildren(ul);
        if (!site) return;
        const row = el("div", "pq-css"), on = document.createElement("input"), path = document.createElement("input"), lab = el("label", "", " Site styles");
        on.type = "checkbox"; on.checked = styled && hasCss; on.disabled = !hasCss;
        on.addEventListener("change", () => { styled = on.checked; refresh(); });
        lab.prepend(on);
        path.type = "text"; path.value = cssPath(); path.spellcheck = false; path.setAttribute("aria-label", "Path of the site's stylesheet");
        path.addEventListener("keydown", (e) => { if (e.key === "Enter") path.blur(); });
        path.addEventListener("change", () => {
          const v = path.value.trim().replace(/^\/+/, "") || DEFAULT_CSS;
          if (!E.validCssPath(v)) { say.textContent = "Use a path like css/global.css"; return; }
          ctx.dcfg.css = Object.assign({}, ctx.dcfg.css, { [site]: v });
          styled = true;
          ctx.saveDomain((dm) => { dm.css = Object.assign({}, dm.css, { [site]: v }); });
          refresh();
        });
        const say = el("span", "mut", hasCss ? "" : "Not found"); say.setAttribute("role", "status");
        row.append(lab, path, say);
        notes.appendChild(row);
      }
      function closePreview() {
        if (!drawer) return;
        const back = source;
        run++; ro.disconnect(); drawer.remove(); drawer = null; source = null; external = false;
        try { if (back) back.focus(); } catch (e) {}
      }

      /* ---------- JSON ---------- */
      function openJSON(t, badge) {
        closeJSON();
        const r = L.checkJSON(t.value), locked = t.disabled || t.readOnly;
        jsonPop = el("div", "pq-json"); jsonPop.setAttribute("role", "dialog"); jsonPop.setAttribute("aria-label", "JSON check");
        const p = el("p", "", r.ok ? "Valid JSON." : r.error + (r.line ? " (line " + r.line + ", column " + r.col + ")" : "") + "." + (r.hint ? " " + r.hint : ""));
        const acts = el("div", "acts"), close = button("btn", "Close", () => { closeJSON(); badge.focus(); });
        if (r.ok && !locked) {
          const f = button("btn primary", "Format", () => {
            t.value = JSON.stringify(r.value, null, 2);
            t.dispatchEvent(new Event("input", { bubbles: true }));
            t.dispatchEvent(new Event("change", { bubbles: true }));
            closeJSON(); t.focus();
          });
          f.title = "Indent it in the text box. You still need to save in BM.";
          acts.appendChild(f);
        }
        acts.appendChild(close);
        jsonPop.append(p, acts);
        jsonPop.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.stopPropagation(); closeJSON(); badge.focus(); } });
        ui().layer.appendChild(jsonPop);
        const b = badge.getBoundingClientRect();
        jsonPop.style.left = Math.max(8, Math.min(b.right - 320, innerWidth - 328)) + "px";
        jsonPop.style.top = Math.min(b.bottom + 6, innerHeight - jsonPop.offsetHeight - 8) + "px";
        acts.firstChild.focus();
      }
      function closeJSON() { if (jsonPop) { jsonPop.remove(); jsonPop = null; } }

      /* ---------- keeping up with the page ---------- */
      document.addEventListener("input", (e) => {
        if (!e.target || e.target.localName !== "textarea") return;
        track(e.target); schedulePlace();
        if (e.target === source) { clearTimeout(refreshT); refreshT = setTimeout(refresh, 250); }
      }, { capture: true, signal });
      window.addEventListener("scroll", schedulePlace, { capture: true, passive: true, signal });
      window.addEventListener("resize", schedulePlace, { passive: true, signal });
      document.addEventListener("pointerdown", (e) => { if (jsonPop && e.target !== ctx.ui.host) closeJSON(); }, { signal });
      let mt = 0;
      ctx.ready(() => {
        scan();
        const mo = new MutationObserver(() => { if (!mt) mt = setTimeout(() => { mt = 0; scan(); }, 300); schedulePlace(); });
        mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["style", "class", "hidden"] });
        signal.addEventListener("abort", () => mo.disconnect(), { once: true });
      });

      return {
        update(c) { ctx = c; },
        stop() {
          clearTimeout(mt); clearTimeout(refreshT); cancelAnimationFrame(raf);
          for (const [, rec] of tracked) rec.badge.remove();
          tracked.clear(); closePreview(); closeJSON(); if (style) style.remove();
        }
      };
    }
  });
})();
