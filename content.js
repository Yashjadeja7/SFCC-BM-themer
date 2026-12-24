/* SFCC BM Companion — content script (v2). Runs at document_start in all frames on
   SFCC BM hosts, but only THEMES hosts the user has explicitly added (allowlist).
   Each added host has its own theme profile. Optional per-host "Auto-fix contrast"
   runs a light DOM pass to repair leftover unreadable / mismatched spots.
   The top frame also answers the popup's page-check tools: scan the page for
   hard-to-read spots, highlight them, save fixes, and a click-to-fix picker. */
(function () {
  "use strict";
  const ENGINE = window.SFCCTHEMER;
  if (!ENGINE) return;
  // Storefront pages on the same host (and the Page Designer canvas) keep
  // their own look: no theme, no boot paint, no page-change fade.
  if (ENGINE.isStorefrontPath(location.pathname)) return;
  // background.js injects this into tabs that were open at install/update time.
  // Skip it only if a copy from the CURRENT extension lifetime already runs
  // here. After an update the old copy is orphaned (chrome.runtime.id is gone):
  // let the new one start, and the old one stands down (see alive()).
  const RT = chrome.runtime;
  const alive = () => { try { return !!RT.id; } catch (e) { return false; } };
  if (typeof window.__sfccThemerAlive === "function" && window.__sfccThemerAlive()) return;
  window.__sfccThemerAlive = alive;

  // Another copy of this extension (the Store version next to one loaded from a
  // folder) shares the page but not our settings. Each copy has a style element
  // and a saved first paint of its own: sharing them, a copy that's off here
  // emptied both, and every second page opened without its theme.
  const COPY = alive() ? String(RT.id) : "x";
  const STYLE_ID = "sfcc-bm-themer-style-" + COPY;
  const AF = "data-sfcc-af";          // value: what auto-fix set, e.g. "bg:card fg:text"
  const AF_ORIG = "data-sfcc-af-o";
  const SCAN_ATTR = "data-sfcc-scan";
  const UI_ID = "sfcc-themer-ui";
  const PREVIEW_ID = "sfcc-themer-preview";
  const host = location.hostname;
  const isTop = window.top === window;
  let settings = null;

  // Page-change timeline, off unless localStorage["sfccThemer.debug"] === "1"
  // on the BM site. Keeps the last few page changes (page name + timings only,
  // no query string or page text) in localStorage["sfccThemer.debuglog"].
  let dbg = null;
  try { if (isTop && localStorage.getItem("sfccThemer.debug") === "1") dbg = []; } catch (e) {}
  const note = function () {
    if (dbg) dbg.push([Math.round(performance.now())].concat(Array.prototype.slice.call(arguments)));
  };
  function flushDbg() {
    if (!dbg || !dbg.length) return;
    try {
      const all = JSON.parse(localStorage.getItem("sfccThemer.debuglog") || "[]");
      all.push({ page: location.pathname.split("/").pop(), log: dbg });
      localStorage.setItem("sfccThemer.debuglog", JSON.stringify(all.slice(-8)));
    } catch (e) {}
    dbg = [];
  }
  let fixes = [];   // this host's saved page fixes
  let pack = null;  // downloaded rule pack (applied only when settings.rulePack)
  let afTimer = null;

  function domainCfg() {
    return settings && settings.domains ? settings.domains[host] : null;
  }
  function isActive() {
    return !!(settings && settings.enabled && domainCfg());
  }
  // Active AND restyled (not "smooth page changes only")
  function restyles() {
    return isActive() && !domainCfg().original;
  }
  // Before the body is parsed we can't tell; use what the last page was.
  function isModern() {
    if (document.querySelector("ccbm, [class*='slds-'], .ldsbm")) return true;
    return !document.body && bootModern != null ? bootModern : false;
  }
  function theme() {
    const c = domainCfg();
    return (c && c.theme) || ENGINE.DEFAULT_THEME;
  }

  // Our rules win ties by coming last. Another copy's style may follow ours:
  // two copies that both want the last place would swap for ever.
  function overtaken(el) {
    for (let n = el.nextElementSibling; n; n = n.nextElementSibling) if (!n.hasAttribute("data-sfcc-themer")) return true;
    return false;
  }
  function ensureStyleEl() {
    let el = document.getElementById(STYLE_ID);
    if (!el) {
      el = document.createElement("style");
      el.id = STYLE_ID;
      el.setAttribute("data-sfcc-themer", "1");
      (document.head || document.documentElement).appendChild(el);
    }
    if (el.parentNode && overtaken(el)) el.parentNode.appendChild(el);
    return el;
  }

  /* ---------- instant first paint ---------- */
  // Extension storage answers asynchronously, so a new BM page could paint
  // stock white before the theme arrives: the white flash between pages. The
  // last CSS this host rendered is cached in the page's own localStorage (read
  // synchronously) and applied at document_start; storage then confirms it.
  const BOOT_KEY = "sfccThemer.boot." + (isTop ? "top." : "frame.") + COPY;
  const BOOT_V = 1;
  let bootModern = null;
  let bootWritten = null;
  (function bootPaint() {
    try {
      const b = JSON.parse(localStorage.getItem(BOOT_KEY) || "null");
      if (!b || b.v !== BOOT_V || typeof b.css !== "string") return;
      bootModern = !!b.modern;
      bootWritten = b.css;
      ensureStyleEl().textContent = b.css;
    } catch (e) {}
  })();
  function writeBoot(css, modern) {
    if (css === bootWritten) return;
    bootWritten = css;
    try {
      if (css == null) localStorage.removeItem(BOOT_KEY);
      else localStorage.setItem(BOOT_KEY, JSON.stringify({ v: BOOT_V, modern: modern, css: css }));
    } catch (e) {}
  }

  // Up to 2.4.1 the saved first paint had no copy in its name.
  try { localStorage.removeItem("sfccThemer.boot." + (isTop ? "top" : "frame")); } catch (e) {}

  // An orphaned copy (extension updated or reloaded while this page stayed
  // open) must not repaint its stale theme over the new copy's.
  let retired = false;
  function retireIfOrphaned() {
    if (retired) return true;
    if (alive()) return false;
    retired = true;
    try { obs.disconnect(); } catch (e) {}
    clearTimeout(afTimer);
    return true;
  }

  function render() {
    if (retireIfOrphaned()) return;
    if (!settings) return;   // not loaded yet: keep the cached first paint
    const el = document.getElementById(STYLE_ID);
    const cfg = domainCfg();
    if (!isActive() || !cfg) {
      if (el) el.textContent = "";
      writeBoot(null);
      clearAutoFix();
      stopPicker();
      hideNavBar();
      return;
    }
    const t = cfg.theme || ENGINE.DEFAULT_THEME;
    const modern = isModern();
    if (cfg.original) {
      // BM keeps its own look: only the smooth page changes, if they're on
      const nav = settings.smoothNav ? ENGINE.buildNavCSS(t, true) : "";
      const st = ensureStyleEl();
      if (st.textContent !== nav) st.textContent = nav;
      if (document.body) writeBoot(nav || null, modern);
      if (!nav) hideNavBar();
      clearAutoFix();
      stopPicker();
      return;
    }
    let css = modern ? ENGINE.buildModernCSS(t) : ENGINE.buildClassicCSS(t);
    if (settings.smoothNav) css += ENGINE.buildNavCSS(t);
    // rule pack first, then this domain's own fixes (which win on a tie)
    if (settings.rulePack && pack) css += ENGINE.buildRulesCSS(pack.rules, t);
    css += ENGINE.buildRulesCSS(fixes, t);
    const st = ensureStyleEl();
    if (st.textContent !== css) st.textContent = css;
    // only cache once the page shows what it is (classic vs modern)
    if (document.body) writeBoot(css, modern);
    if (!settings.smoothNav) hideNavBar();
    if (cfg.autoContrast) scheduleAutoFix();
    else clearAutoFix();
  }

  /* ---------- loading bar while BM fetches the next page ---------- */
  const NAV_ID = "sfcc-themer-progress";
  let navTimer = null;
  function showNavBar() {
    hideNavBar();
    const bar = document.createElement("div");
    bar.id = NAV_ID;
    bar.setAttribute("aria-hidden", "true");
    (document.documentElement).appendChild(bar);
    // a download or a cancelled navigation leaves the page in place
    navTimer = setTimeout(() => { bar.classList.add("done"); setTimeout(hideNavBar, 400); }, 12000);
  }
  function hideNavBar() {
    clearTimeout(navTimer); navTimer = null;
    const b = document.getElementById(NAV_ID);
    if (b) b.remove();
  }
  if (isTop) {
    // Some BM menu links (Customer Groups, …) answer with an empty page that
    // only redirects: <meta http-equiv="refresh" content="0; url=…">. Chrome
    // takes about half a second to follow it, and a page change snapshots the
    // page it leaves, so the screen went old page → blank page (black in dark
    // mode) → new page. The first time, follow the redirect at once and
    // remember the kind of link (page name, menu item and parameter names,
    // never the values or tokens); afterwards resolve the redirect in the
    // background while the old page stays up, and go straight to the target.
    const REDIR_KEY = "sfccThemer.redirects";
    const refreshTarget = (content) => {
      const r = /^\s*0+(?:\.0*)?\s*[;,]\s*url\s*=\s*['"]?([^'"]+)/i.exec(content || "");
      return r ? r[1].trim() : null;   // only an immediate (0 s) redirect
    };
    const redirectTo = () => {
      const m = document.querySelector('meta[http-equiv="refresh" i]');
      return m ? refreshTarget(m.getAttribute("content")) : null;
    };
    const redirKey = (u) => u.pathname.split("/").pop() + "|" + (u.searchParams.get("SelectedMenuItem") || "") +
      "|" + Array.from(u.searchParams.keys()).sort().join(",");
    const knownRedirects = () => { try { return JSON.parse(localStorage.getItem(REDIR_KEY) || "[]"); } catch (e) { return []; } };
    const rememberRedirect = (u, on) => {
      try {
        const k = redirKey(u), list = knownRedirects().filter((x) => x !== k);
        if (on) list.push(k);
        localStorage.setItem(REDIR_KEY, JSON.stringify(list.slice(-50)));
      } catch (e) {}
    };
    let skipping = null;   // the target we're on our way to
    const skipRedirect = (u) => {
      const go = (href) => { if (skipping === u.href) { skipping = href; location.assign(href); } };
      skipping = u.href;
      note("skip-redirect");
      fetch(u.href, { credentials: "same-origin" })
        .then((r) => (r.ok ? r.text() : ""))
        .then((t) => {
          const m = t && t.length < 20000 && new DOMParser().parseFromString(t, "text/html").querySelector('meta[http-equiv="refresh" i]');
          const to = m && refreshTarget(m.getAttribute("content"));
          const target = to ? new URL(to, u.href) : null;
          if (target && target.origin === location.origin) go(target.href);
          else { rememberRedirect(u, false); go(u.href); }   // no longer a redirect page
        }, () => go(u.href));
    };
    try {
      if (window.navigation) {
        window.navigation.addEventListener("navigate", (e) => {
          if (retireIfOrphaned() || !settings || !settings.smoothNav || !isActive()) return;
          if (e.hashChange || e.downloadRequest != null) return;
          if (e.destination && e.destination.sameDocument) return;
          const dest = e.destination && e.destination.url;
          if (skipping && dest === skipping) return;   // our own next step: keep the bar going
          skipping = null;
          showNavBar();
          try {
            const u = new URL(dest);
            if (e.cancelable && e.navigationType !== "traverse" && !e.formData && u.origin === location.origin &&
                knownRedirects().indexOf(redirKey(u)) >= 0) {
              e.preventDefault();
              skipRedirect(u);
            }
          } catch (err) {}
        });
      }
    } catch (e) {}
    // back/forward cache restore: the old bar would still be showing
    window.addEventListener("pageshow", (e) => { if (e.persisted) hideNavBar(); });

    // BM's first frame is empty: <ccbm class="is-loading"> stays hidden until
    // its navigation module loads, so the fade would go old page → blank page →
    // content (a white or black flash). The theme CSS starts the fade paused on
    // the old page; release it once BM shows the new one. Only a DOM attribute
    // and CSS, so it works from the content script's isolated world, and a
    // hard timer always releases it.
    const root = document.documentElement;
    let released = false, bootBar = false;
    const release = (why) => {
      if (released) return;
      released = true;
      note("release", why);
      try { root.setAttribute("data-sfcc-nav", "go"); } catch (e) {}
      if (bootBar) hideNavBar();
    };
    // Shown = BM revealed its app AND nothing keeps the body invisible: the
    // "Demandware With Ease" extension sets body{opacity:0} until its toolbar
    // has loaded, which is later still. DWE's stylesheet itself often arrives
    // AFTER BM shows the page (seen on Catalogs), so "body visible" can be true
    // for a moment before DWE hides it again. Once DWE has been seen on this
    // site, also wait for its ready marker on <body>.
    const DWE_KEY = "sfccThemer.dwe";
    let dweSeen = false;
    try { dweSeen = localStorage.getItem(DWE_KEY) === "1"; } catch (e) {}
    const dweReady = () => !!document.body &&
      (document.body.hasAttribute("data-dwithease-toolbar") || document.body.hasAttribute("data-dwithease-webdav"));
    const rememberDwe = (on) => {
      if (on === dweSeen) return;
      dweSeen = on;
      try { if (on) localStorage.setItem(DWE_KEY, "1"); else localStorage.removeItem(DWE_KEY); } catch (e) {}
    };
    // On a redirect-only page (see redirectTo): keep the old page, go on at once.
    const navOn = () => settings ? !!(isActive() && settings.smoothNav)
      : !!(bootWritten && bootWritten.indexOf(NAV_ID) >= 0);
    const followRedirect = () => {
      const url = redirectTo();
      if (!url || !navOn()) return;
      note("redirect");
      try {
        const u = new URL(url, location.href);
        if (u.origin !== location.origin) return;
        rememberRedirect(new URL(location.href), true);
        location.replace(u.href);
      } catch (e) {}
    };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", followRedirect, { once: true });
    else followRedirect();
    const shown = () => {
      if (document.readyState === "loading" || !document.body) return false;
      if (redirectTo()) return false;
      if (dweReady()) rememberDwe(true);
      else if (dweSeen) return false;
      return !hiddenNow() && !appPending();
    };
    const hiddenNow = () => {
      const b = document.body && getComputedStyle(document.body);
      if (!b || parseFloat(b.opacity) < 0.05 || b.visibility === "hidden") return true;
      const app = document.querySelector("ccbm");
      return !!app && getComputedStyle(app).display === "none";
    };
    // Screens such as Customer Groups (ViewApplication-BM) are a script app in
    // #bm-root that renders after the page has loaded, often after the 3 s
    // timer: first nothing, then the screen's frame with its table masked
    // ("dw-loading-message" and a "dw-progress" line), then the rows. Until
    // the rows are in, the page looks blank.
    const appState = () => {
      const r = document.getElementById("bm-root");
      if (!r) return "";
      if (!r.innerText.trim()) return "empty";
      const busy = r.querySelectorAll(".dw-loading-message, .dw-progress");
      for (let i = 0; i < busy.length; i++) if (busy[i].offsetWidth || busy[i].offsetHeight) return "loading";
      return "ready";
    };
    const appPending = () => { const st = appState(); return st === "empty" || st === "loading"; };
    const waitShown = () => {
      if (released) return;
      if (shown()) requestAnimationFrame(() => release("shown"));   // one frame to paint it
      else requestAnimationFrame(waitShown);
    };
    // A reload has no old page to hold, so the hidden phase shows the (themed)
    // background: keep the loading bar up there too until the page appears.
    if (bootWritten && bootWritten.indexOf(NAV_ID) >= 0) { showNavBar(); bootBar = true; }
    requestAnimationFrame(waitShown);
    setTimeout(() => {
      // Learn whether DWE runs here: remember it once its marker shows up, and
      // forget it if we waited for a marker that never came (DWE removed).
      if (dweReady()) rememberDwe(true);
      else if (dweSeen && !released) rememberDwe(false);
      // a page still hidden, or an app screen still rendering, gets longer, up
      // to 8 s in all: fading now would only show an empty page
      if (!released && (hiddenNow() || appPending())) setTimeout(() => release("timeout-app"), 5000);
      else release("timeout");
    }, 3000);
    // ...and when leaving a page, by which time DWE's toolbar is normally there
    addEventListener("pagehide", () => { if (dweReady()) rememberDwe(true); });

    if (dbg) {
      note("boot", !!bootWritten, bootWritten ? /paused!important/.test(bootWritten) : false);
      addEventListener("pagereveal", (e) => {
        const vt = e.viewTransition;
        note("pagereveal", vt ? "vt" : "no-vt");
        // finished always resolves; only ready rejects when the transition is skipped
        if (vt) {
          vt.ready.then(() => note("vt-ready"), () => note("vt-skipped"));
          vt.finished.then(() => note("vt-finished"));
        }
      });
      addEventListener("pageswap", (e) => { note("pageswap", e.viewTransition ? "vt" : "no-vt"); flushDbg(); });
      addEventListener("pagehide", flushDbg);
      let prev = "";
      const sample = () => {
        const c = document.querySelector("ccbm"), b = document.body;
        let vt = "";
        try {
          vt = document.getAnimations().filter((a) => a.effect && /view-transition/.test(a.effect.pseudoElement || ""))
            .map((a) => a.effect.pseudoElement.replace("::view-transition-", "") + ":" + a.playState).join(" ");
        } catch (e) {}
        const hidden = [].filter.call(document.querySelectorAll(".is-loading"), (el) => getComputedStyle(el).display === "none").length;
        const k = [document.readyState, c ? getComputedStyle(c).display : "no-ccbm", "hidden:" + hidden,
          appState() ? "app:" + appState() : "",
          b ? "body:" + getComputedStyle(b).opacity : "no-body", vt].join(" ");
        if (k !== prev) { note(k); prev = k; }
        if (performance.now() < 8000) requestAnimationFrame(sample);
        else flushDbg();
      };
      requestAnimationFrame(sample);
    }
  }

  /* ---------- colour helpers ---------- */
  // Computed colours, as Chrome reports them: rgb()/rgba() (comma or space
  // syntax), color(srgb …) from color-mix(), and anything else (oklch(), lab()…)
  // converted by painting one canvas pixel. null for transparent / unknown.
  const alphaOf = (v) => v == null ? 1 : /%$/.test(v) ? parseFloat(v) / 100 : +v;
  const colorCache = new Map();
  let colorCtx = null;
  function parseColor(c) {
    c = String(c || "").trim();
    if (!c || c === "transparent" || c === "none") return null;
    let m = c.match(/^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)\s*(?:[,/]\s*([\d.]+%?)\s*)?\)$/);
    if (m) return { r: +m[1], g: +m[2], b: +m[3], a: alphaOf(m[4]) };
    m = c.match(/^color\(srgb\s+([-\d.e]+)\s+([-\d.e]+)\s+([-\d.e]+)\s*(?:\/\s*([\d.]+%?)\s*)?\)$/);
    const to255 = (v) => Math.max(0, Math.min(255, Math.round(+v * 255)));
    if (m) return { r: to255(m[1]), g: to255(m[2]), b: to255(m[3]), a: alphaOf(m[4]) };
    if (colorCache.has(c)) return colorCache.get(c);
    let out = null;
    try {
      if (!colorCtx) colorCtx = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
      colorCtx.clearRect(0, 0, 1, 1);
      colorCtx.fillStyle = "rgba(0,0,0,0)";
      colorCtx.fillStyle = c;            // ignored (stays transparent) if c isn't a colour
      colorCtx.fillRect(0, 0, 1, 1);
      const d = colorCtx.getImageData(0, 0, 1, 1).data;
      out = d[3] ? { r: d[0], g: d[1], b: d[2], a: d[3] / 255 } : null;
    } catch (e) { out = null; }
    if (colorCache.size > 500) colorCache.clear();
    colorCache.set(c, out);
    return out;
  }
  function rgbOfHex(hex) {
    if (hex === "transparent") return null;
    const n = parseInt(String(hex).slice(1), 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255, a: 1 };
  }
  function hex(c) {
    if (!c) return "?";
    const h = (v) => Math.round(v).toString(16).padStart(2, "0");
    return "#" + h(c.r) + h(c.g) + h(c.b);
  }
  function lum(c) {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
  }
  function sat(c) { return (Math.max(c.r, c.g, c.b) - Math.min(c.r, c.g, c.b)) / 255; }
  function contrast(a, b) {
    const l1 = lum(a), l2 = lum(b);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  }
  const DARK_RGB = { r: 24, g: 24, b: 24 }, LIGHT_RGB = { r: 232, g: 232, b: 234 };
  function effBg(el) {
    let n = el;
    while (n && n.nodeType === 1) {
      const c = parseColor(getComputedStyle(n).backgroundColor);
      if (c && c.a > 0.5) return c;
      n = n.parentElement;
    }
    return { r: 26, g: 31, b: 41 };
  }
  // The surface text actually sits on: the first ancestor with an opaque colour.
  // null when a background image (e.g. the header gradient) comes first, since
  // its colour can't be read reliably.
  function surfaceOf(el) {
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
      const cs = getComputedStyle(n);
      const c = parseColor(cs.backgroundColor);
      if (c && c.a > 0.5) return { c: c, el: n };
      if (cs.backgroundImage && cs.backgroundImage !== "none") return null;
    }
    return { c: { r: 255, g: 255, b: 255, a: 1 }, el: null };
  }
  // Elements whose colours aren't text/background: media, script, and all SVG
  // (SVG text is painted with fill, which colour fixes don't change).
  const SVG_NS = "http://www.w3.org/2000/svg";
  const SKIP_TAGS = { IMG: 1, VIDEO: 1, CANVAS: 1, IFRAME: 1, SCRIPT: 1, STYLE: 1, NOSCRIPT: 1, PICTURE: 1, OPTION: 1 };
  function classOf(el) { return el.getAttribute("class") || ""; }
  function hasOwnText(el) {
    for (let c = el.firstChild; c; c = c.nextSibling) {
      if (c.nodeType === 3 && c.textContent.trim().length > 1) return true;
    }
    return false;
  }

  /* ---------- auto-fix contrast ---------- */
  // AF_ORIG holds, per property auto-fix set, the inline value and priority it
  // replaced ({"color":["","" ]}), so undoing touches only those properties and
  // keeps any inline style BM set since (display, size, position…).
  function readOrig(el) {
    try { const o = JSON.parse(el.getAttribute(AF_ORIG) || "{}"); return o && typeof o === "object" ? o : {}; }
    catch (e) { return {}; }
  }
  function markAndSet(el, prop, val, tok) {
    if (!el.hasAttribute(AF)) el.setAttribute(AF, "");
    const orig = readOrig(el);
    if (!(prop in orig)) {
      orig[prop] = [el.style.getPropertyValue(prop), el.style.getPropertyPriority(prop)];
      el.setAttribute(AF_ORIG, JSON.stringify(orig));
    }
    el.style.setProperty(prop, val, "important");
    // remember which theme token this stands for, so a scan can save it as a fix
    const key = prop === "color" ? "fg" : "bg";
    const parts = el.getAttribute(AF).split(" ").filter((x) => x && x.indexOf(key + ":") !== 0);
    parts.push(key + ":" + tok);
    el.setAttribute(AF, parts.join(" "));
  }
  function unfixEl(el) {
    const orig = readOrig(el);
    for (const prop in orig) {
      const o = Array.isArray(orig[prop]) ? orig[prop] : ["", ""];
      if (o[0]) el.style.setProperty(prop, o[0], o[1] || ""); else el.style.removeProperty(prop);
    }
    if (el.getAttribute("style") === "") el.removeAttribute("style");
    el.removeAttribute(AF);
    el.removeAttribute(AF_ORIG);
  }
  function clearAutoFix(root) {
    const scope = root || document;
    if (root && root.hasAttribute && root.hasAttribute(AF)) unfixEl(root);
    scope.querySelectorAll("[" + AF + "]").forEach(unfixEl);
  }
  function scheduleAutoFix() {
    if (afTimer) clearTimeout(afTimer);
    afTimer = setTimeout(runAutoFix, 250);
  }
  const SKIP_BG = /badge|pill|avatar|status|notif|toast|swatch|slds-icon|slds-avatar|chip|tag_/i;
  const isButtonish = (el, cls) => el.tagName === "BUTTON" || cls.indexOf("button") !== -1;
  function runAutoFix() {
    const cfg = domainCfg();
    if (!restyles() || !cfg || !cfg.autoContrast) return;
    const t = cfg.theme || ENGINE.DEFAULT_THEME;
    if (!ENGINE.resolveDark(t.mode)) return;
    const surface = t.darkSurface || "#1b1a24";
    const panel = ENGINE.shade(surface, 6);
    const lightFg = "#e8e8ea", darkFg = "#181818";
    let scanned = 0;
    // the element being fixed in the picker keeps its real colours, so the
    // live preview isn't hidden behind auto-fix's inline !important
    const picked = picker && picker.st.selected;
    const nodes = document.querySelectorAll("ccbm *");
    for (let i = 0; i < nodes.length; i++) {
      const el = nodes[i];
      if (SKIP_TAGS[el.tagName] || el.namespaceURI === SVG_NS) continue;
      if (picked && picked.contains(el)) continue;
      if (++scanned > 6000) break;
      const cs = getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden") continue;
      if (!el.getClientRects().length) continue;
      const cls = classOf(el);
      const ownBg = parseColor(cs.backgroundColor);
      if (ownBg && ownBg.a > 0.6) {
        const L = lum(ownBg);
        if (L > 0.72 && sat(ownBg) < 0.18 && !SKIP_BG.test(cls) &&
            el.offsetWidth > 34 && el.offsetHeight > 12 &&
            (!cs.backgroundImage || cs.backgroundImage === "none")) {
          const page = !isButtonish(el, cls) && L > 0.9;
          markAndSet(el, "background-color", page ? surface : panel, page ? "page" : "card");
        }
      }
      if (hasOwnText(el)) {
        const fg = parseColor(cs.color);
        if (fg && fg.a > 0.4 && sat(fg) < 0.15) {
          const bg = effBg(el);
          // pick whichever of the two text colours actually contrasts more with
          // this background (a luminance cut-off gets mid-tones wrong)
          if (contrast(fg, bg) < 3.0) {
            const useDark = contrast(DARK_RGB, bg) >= contrast(LIGHT_RGB, bg);
            markAndSet(el, "color", useDark ? darkFg : lightFg, useDark ? "ink" : "text");
          }
        }
      }
    }
  }

  /* ---------- stable selectors for saved fixes ---------- */
  // Class names that describe state or look generated would make a fix match
  // the wrong things (or nothing, next visit).
  const BAD_CLASS = /^(ng-|is-|has-|js-|slds-is-|slds-has-|ui-state)|hover|focus|active|selected|open|visible|hidden|disabled|sfcc|\d{3,}/i;
  function goodClasses(el) {
    return [...el.classList].filter((c) => /^[A-Za-z_][\w-]{1,60}$/.test(c) && !BAD_CLASS.test(c)).slice(0, 3);
  }
  // tag.class.class, walking up (child combinators) to the nearest element that
  // has usable classes; at most 3 levels. null if nothing stable is found or
  // the selector would match too much.
  function selectorFor(el) {
    const parts = [];
    let strong = false;
    for (let n = el, d = 0; n && n.nodeType === 1 && d < 3; n = n.parentElement, d++) {
      if (n.localName === "ccbm" || n === document.body || n === document.documentElement) break;
      if (!/^[a-z][a-z0-9-]*$/.test(n.localName)) return null;
      const cls = goodClasses(n);
      parts.unshift(n.localName + cls.map((c) => "." + c).join(""));
      if (cls.length) { strong = true; break; }
    }
    if (!strong) return null;
    const sel = (el.closest("ccbm") ? "ccbm " : "") + parts.join(" > ");
    try {
      const all = document.querySelectorAll(sel);
      if (all.length > 400 || [...all].indexOf(el) < 0) return null;
    } catch (e) { return null; }
    return ENGINE.safeSelector(sel);
  }

  /* ---------- page check: scan / highlight / save ---------- */
  let lastScan = [];   // [{ el, kind, fixes:[{p,v}] }]  kind: "text" | "bg" | "auto" | "follow"
  let lastRules = [];
  let hlTimer = null;

  function textToken(T, bg) {
    if (contrast(rgbOfHex(T.tok.text), bg) >= 4.5) return "text";
    return ["text", "ink", "paper"].map((k) => [k, contrast(rgbOfHex(T.tok[k]), bg)])
      .sort((a, b) => b[1] - a[1])[0][0];
  }

  function scanPage() {
    clearHighlight();
    const T = ENGINE.themeTokens(theme());
    const dark = T.dark;
    const items = [];
    const bgFix = new Map();   // element -> token its background will get
    let scanned = 0, autoFixed = 0;
    const nodes = document.body ? document.body.getElementsByTagName("*") : [];
    for (let i = 0; i < nodes.length && scanned < 8000; i++) {
      const el = nodes[i];
      if (SKIP_TAGS[el.tagName] || el.namespaceURI === SVG_NS || el.id === UI_ID) continue;
      scanned++;
      const cs = getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden" || cs.opacity === "0") continue;
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) continue;
      // spots auto-fix is already repairing: offer to keep them as real fixes
      if (el.hasAttribute(AF)) {
        const fx = el.getAttribute(AF).split(" ").map((x) => x.split(":"))
          .filter((x) => x.length === 2 && (x[0] === "fg" || x[0] === "bg") && ENGINE.RULE_TOKENS.indexOf(x[1]) >= 0)
          .map((x) => ({ p: x[0], v: x[1] }));
        if (fx.length) { autoFixed++; items.push({ el: el, kind: "auto", fixes: fx }); }
        continue;
      }
      if (el.closest("[disabled],[aria-disabled='true']")) continue; // disabled text is meant to be faint
      const cls = classOf(el);
      if (dark) {
        const own = parseColor(cs.backgroundColor);
        if (own && own.a > 0.6 && (!cs.backgroundImage || cs.backgroundImage === "none")) {
          const L = lum(own);
          if (L > 0.72 && sat(own) < 0.18 && !SKIP_BG.test(cls) && r.width > 34 && r.height > 12) {
            const v = !isButtonish(el, cls) && L > 0.9 ? "page" : "card";
            bgFix.set(el, v);
            items.push({ el: el, kind: "bg", bg: own, fixes: [{ p: "bg", v: v }] });
          }
        }
      }
      if (!hasOwnText(el)) continue;
      const fg = parseColor(cs.color);
      if (!fg || fg.a <= 0.4) continue;
      const s = surfaceOf(el);
      if (!s) continue;
      const ratio = contrast(fg, s.c);
      // if the surface is about to be fixed, judge the text against its new colour
      const bgAfter = s.el && bgFix.has(s.el) ? (rgbOfHex(T.tok[bgFix.get(s.el)]) || s.c) : s.c;
      const ratioAfter = bgAfter === s.c ? ratio : contrast(fg, bgAfter);
      if (ratioAfter >= 3) continue;
      // "follow": readable now, but would not be once its light surface is fixed
      items.push({ el: el, kind: ratio < 3 ? "text" : "follow", fg: fg, bg: s.c, ratio: ratio, fixes: [{ p: "fg", v: textToken(T, bgAfter) }] });
    }
    lastScan = items;
    const mode = dark ? "dark" : "light";
    const rules = [];
    let unfixable = 0;
    items.forEach((it) => {
      it.sel = selectorFor(it.el);
      if (!it.sel) { unfixable++; return; }
      it.fixes.forEach((f) => rules.push({ s: it.sel, p: f.p, v: f.v, m: mode }));
    });
    lastRules = ENGINE.normalizeRules(rules, 300);
    const problems = items.filter((it) => it.kind === "text" || it.kind === "bg");
    return {
      ok: true,
      issues: problems.length,
      autoFixed: autoFixed,
      unfixable: unfixable,
      scanned: scanned,
      mode: mode,
      release: bmRelease(),
      screen: screenName(),
      sample: problems.slice(0, 30).map((it) => ({
        kind: it.kind,
        ratio: it.ratio ? Math.round(it.ratio * 100) / 100 : null,
        fg: it.fg ? hex(it.fg) : null,
        bg: hex(it.bg),
        sel: it.sel || null
      })),
      rules: lastRules
    };
  }

  function clearHighlight() {
    clearTimeout(hlTimer); hlTimer = null;
    document.querySelectorAll("[" + SCAN_ATTR + "]").forEach((e) => e.removeAttribute(SCAN_ATTR));
    const st = document.getElementById("sfcc-themer-scan-style");
    if (st) st.remove();
  }
  function highlight() {
    clearHighlight();
    const els = lastScan.filter((it) => (it.kind === "text" || it.kind === "bg") && it.el.isConnected).map((it) => it.el);
    if (!els.length) return 0;
    const st = document.createElement("style");
    st.id = "sfcc-themer-scan-style";
    st.textContent = "[" + SCAN_ATTR + "]{outline:2px dashed #f59e0b!important;outline-offset:1px!important;}";
    (document.head || document.documentElement).appendChild(st);
    els.forEach((e) => e.setAttribute(SCAN_ATTR, ""));
    const r = els[0].getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) els[0].scrollIntoView({ block: "center" });
    hlTimer = setTimeout(clearHighlight, 8000);
    return els.length;
  }

  // The theme editor in the popup: outline the part of BM it's about to change.
  // Boxes on top of the page, so nothing on the page itself is touched.
  const PART_ID = "sfcc-themer-part";
  let partTimer = null;
  function showPart(key) {
    clearTimeout(partTimer);
    const old = document.getElementById(PART_ID);
    if (old) old.remove();
    const part = ENGINE.PARTS.find((p) => p.key === key);
    if (!part) return 0;
    const box = document.createElement("div"), taken = [];
    box.id = PART_ID;
    box.setAttribute("aria-hidden", "true");
    box.style.cssText = "position:fixed;inset:0;z-index:2147483646;pointer-events:none;";
    for (const el of document.querySelectorAll(part.at)) {
      const r = el.getBoundingClientRect();
      const x = Math.max(0, r.left), y = Math.max(0, r.top), w = Math.min(innerWidth, r.right) - x, ht = Math.min(innerHeight, r.bottom) - y;
      if (w < 4 || ht < 4 || taken.some((t) => t.contains(el))) continue;
      taken.push(el);
      const b = document.createElement("div");
      b.style.cssText = "position:fixed;box-sizing:border-box;border:3px solid #f59e0b;border-radius:3px;box-shadow:0 0 0 1px rgba(0,0,0,.55),inset 0 0 0 1px rgba(0,0,0,.55);" +
        "left:" + x + "px;top:" + y + "px;width:" + w + "px;height:" + ht + "px;";
      box.appendChild(b);
      if (taken.length >= 60) break;
    }
    if (taken.length) document.documentElement.appendChild(box);
    partTimer = setTimeout(() => box.remove(), 6000);   // the popup may close without a word
    return taken.length;
  }

  // Merge rules into this host's saved fixes (fixes live under their own storage
  // key so they never race with the popup's settings writes).
  function saveFixes(newRules) {
    return new Promise((res) => {
      try {
        chrome.storage.local.get("sfccThemerFixes", (r) => {
          const all = ENGINE.normalizeFixes(r && r.sfccThemerFixes);
          const list = ENGINE.normalizeRules((all[host] || []).concat(newRules || []), 300);
          if (list.length) all[host] = list; else delete all[host];
          chrome.storage.local.set({ sfccThemerFixes: all }, () => res({ ok: true, saved: (newRules || []).length, total: list.length }));
        });
      } catch (e) { res({ ok: false }); }
    });
  }

  // BM shows its release in the nav footer ("26.10 | Mode 22.7 | POD …"). Only
  // the release number is reported.
  function bmRelease() {
    if (!document.body) return "";
    const re = /\b(\d{2}\.\d{1,2})\s*\|\s*Mode\b/;
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let n, i = 0;
    while ((n = w.nextNode()) && i++ < 20000) {
      const m = n.textContent.match(re);
      if (m) return m[1];
    }
    return "";
  }
  // Pipeline name only (no host, site id or query string, which carries a CSRF token).
  function screenName() {
    const seg = location.pathname.split("/").pop() || "";
    return seg.split(";")[0].replace(/[^\w.-]/g, "").slice(0, 80) || "(root)";
  }

  /* ---------- click-to-fix picker ---------- */
  // A full-screen layer inside a closed shadow root: page clicks never reach BM
  // while picking, and BM's CSS can't touch the picker's own UI.
  let picker = null;
  const CHOICES = {
    fg: { label: "Text", opts: [["text", "Default"], ["muted", "Muted"], ["link", "Accent"], ["ink", "Black"], ["paper", "White"]] },
    bg: { label: "Background", opts: [["page", "Page"], ["card", "Card"], ["raised", "Raised"], ["none", "Clear"]] },
    bd: { label: "Border", opts: [["border", "Default"], ["none", "None"]] }
  };
  const PICKER_CSS = `
    :host{all:initial}
    *{box-sizing:border-box;font:13px/1.4 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
    .catch{position:fixed;inset:0;cursor:crosshair;background:transparent}
    .box{position:fixed;pointer-events:none;border:2px solid #2b7fd6;background:rgba(43,127,214,.10);border-radius:2px;display:none}
    .tip{position:fixed;top:10px;left:50%;transform:translateX(-50%);padding:6px 12px;border-radius:6px;
      background:#1f2124;color:#e7e9ec;box-shadow:0 4px 16px rgba(0,0,0,.35);pointer-events:none;white-space:nowrap}
    .panel{position:fixed;bottom:16px;width:300px;padding:12px;border-radius:8px;background:#1f2124;color:#e7e9ec;
      border:1px solid #383b40;box-shadow:0 8px 28px rgba(0,0,0,.45);display:none}
    .head{display:flex;align-items:center;justify-content:space-between;margin-bottom:6px}
    .title{font-weight:600}
    .x{border:none;background:none;color:#a4abb4;cursor:pointer;font-size:14px;padding:2px 6px;border-radius:4px}
    .x:hover{background:#313438;color:#e7e9ec}
    .sel{font:11px/1.4 ui-monospace,Consolas,monospace;color:#a4abb4;word-break:break-all;margin-bottom:2px}
    .meta{font-size:12px;color:#a4abb4;margin-bottom:8px}
    .grp{margin:8px 0 0}
    .lab{font-size:12px;font-weight:600;margin-bottom:4px}
    .opts{display:flex;flex-wrap:wrap;gap:4px}
    .opt{border:1px solid #4a4e55;background:#1f2124;color:#e7e9ec;border-radius:4px;padding:3px 8px;font-size:12px;cursor:pointer}
    .opt:hover{background:#27292d}
    .opt[aria-pressed="true"]{border-color:#5aa3ea;background:#22324a}
    .opt:disabled{opacity:.45;cursor:default}
    .foot{display:flex;gap:6px;margin-top:12px}
    .btn{flex:1;border:1px solid #4a4e55;background:#27292d;color:#e7e9ec;border-radius:6px;padding:6px 8px;font-size:12px;font-weight:600;cursor:pointer}
    .btn:hover{background:#313438}
    .btn.primary{background:#1f6fc5;border-color:#1f6fc5;color:#fff}
    .btn.primary:hover{background:#2b7fd6}
    .btn:disabled{opacity:.45;cursor:default}
    .note{font-size:12px;color:#a4abb4;margin-top:8px;min-height:16px}
    :focus-visible{outline:2px solid #5aa3ea;outline-offset:2px}
  `;
  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function startPicker() {
    if (picker || !isTop || !document.documentElement) return;
    const hostEl = document.createElement("div");
    hostEl.id = UI_ID;
    hostEl.style.cssText = "all:initial;position:fixed;inset:0;z-index:2147483647;";
    const root = hostEl.attachShadow({ mode: "closed" });
    const style = el("style"); style.textContent = PICKER_CSS;
    const catchEl = el("div", "catch");
    const box = el("div", "box");
    const tip = el("div", "tip", "Click the element to fix · Esc to cancel");
    const panel = el("div", "panel");
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-label", "Fix this element");

    const head = el("div", "head");
    const close = el("button", "x", "✕");
    close.type = "button"; close.setAttribute("aria-label", "Close");
    head.append(el("span", "title", "Fix this element"), close);
    const selLine = el("div", "sel");
    const meta = el("div", "meta");
    const groups = {};
    const groupWrap = el("div");
    Object.keys(CHOICES).forEach((p) => {
      const g = el("div", "grp");
      const opts = el("div", "opts");
      opts.setAttribute("role", "group");
      opts.setAttribute("aria-label", CHOICES[p].label);
      groups[p] = CHOICES[p].opts.map(([v, label]) => {
        const b = el("button", "opt", label);
        b.type = "button"; b.dataset.v = v; b.setAttribute("aria-pressed", "false");
        b.addEventListener("click", () => choose(p, v));
        opts.appendChild(b);
        return b;
      });
      g.append(el("div", "lab", CHOICES[p].label), opts);
      groupWrap.appendChild(g);
    });
    const foot = el("div", "foot");
    const parentBtn = el("button", "btn", "Select parent");
    const cancelBtn = el("button", "btn", "Cancel");
    const saveBtn = el("button", "btn primary", "Save fix");
    [parentBtn, cancelBtn, saveBtn].forEach((b) => { b.type = "button"; });
    foot.append(parentBtn, cancelBtn, saveBtn);
    const note = el("div", "note");
    note.setAttribute("role", "status");
    panel.append(head, selLine, meta, groupWrap, foot, note);
    root.append(style, catchEl, box, tip, panel);
    document.documentElement.appendChild(hostEl);

    const st = { target: null, selected: null, sel: null, choice: {} };
    picker = { hostEl: hostEl, st: st };

    function targetAt(x, y) {
      const list = document.elementsFromPoint(x, y);
      for (const e of list) {
        if (e === hostEl || e === document.documentElement || e === document.body || e.localName === "ccbm") continue;
        return e;
      }
      return null;
    }
    function drawBox(t) {
      if (!t) { box.style.display = "none"; return; }
      const r = t.getBoundingClientRect();
      Object.assign(box.style, { display: "block", left: r.left + "px", top: r.top + "px", width: r.width + "px", height: r.height + "px" });
    }
    function preview() {
      let prev = document.getElementById(PREVIEW_ID);
      const rules = currentRules();
      if (!rules.length) { if (prev) prev.remove(); return; }
      if (!prev) {
        prev = document.createElement("style");
        prev.id = PREVIEW_ID;
        (document.head || document.documentElement).appendChild(prev);
      }
      prev.textContent = ENGINE.buildRulesCSS(rules, theme());
    }
    function currentRules() {
      if (!st.sel) return [];
      const mode = ENGINE.resolveDark(theme().mode) ? "dark" : "light";
      return Object.keys(st.choice).map((p) => ({ s: st.sel, p: p, v: st.choice[p], m: mode }));
    }
    function choose(p, v) {
      if (st.choice[p] === v) delete st.choice[p]; else st.choice[p] = v;
      groups[p].forEach((b) => b.setAttribute("aria-pressed", b.dataset.v === st.choice[p] ? "true" : "false"));
      saveBtn.disabled = !Object.keys(st.choice).length;
      preview();
    }
    function select(t) {
      const before = st.selected;
      st.selected = t; st.choice = {};
      const prev = document.getElementById(PREVIEW_ID); if (prev) prev.remove();
      // show (and preview against) the element's own colours, not auto-fix's
      clearAutoFix(t);
      if (before && !t.contains(before)) scheduleAutoFixIfOn();
      drawBox(t);
      tip.style.display = "none";
      st.sel = selectorFor(t);
      Object.values(groups).forEach((bs) => bs.forEach((b) => { b.setAttribute("aria-pressed", "false"); b.disabled = !st.sel; }));
      saveBtn.disabled = true;
      parentBtn.disabled = !t.parentElement || t.parentElement === document.body || t.parentElement.localName === "ccbm";
      note.textContent = "";
      const cs = getComputedStyle(t);
      const fg = parseColor(cs.color), s = surfaceOf(t);
      const colours = fg && s ? "Text " + hex(fg) + " on " + hex(s.c) + " · " + contrast(fg, s.c).toFixed(1) + ":1" : "";
      if (st.sel) {
        selLine.textContent = st.sel;
        let n = 0; try { n = document.querySelectorAll(st.sel).length; } catch (e) {}
        meta.textContent = (n === 1 ? "1 match" : n + " matches") + " on this page" + (colours ? " · " + colours : "");
      } else {
        selLine.textContent = t.localName;
        meta.textContent = colours;
        note.textContent = "This element has no stable class names. Try Select parent.";
      }
      const r = t.getBoundingClientRect();
      panel.style.display = "block";
      panel.style.left = r.left + r.width / 2 > innerWidth / 2 ? "16px" : "";
      panel.style.right = r.left + r.width / 2 > innerWidth / 2 ? "" : "16px";
      const first = st.sel ? groups.fg[0] : parentBtn;
      if (first && !first.disabled) first.focus();
    }

    catchEl.addEventListener("pointermove", (e) => {
      if (st.selected) return;
      st.target = targetAt(e.clientX, e.clientY);
      drawBox(st.target);
    });
    catchEl.addEventListener("click", (e) => {
      e.preventDefault(); e.stopPropagation();
      const t = targetAt(e.clientX, e.clientY);
      if (t) select(t);
    });
    // let the wheel scroll whatever is under the pointer
    catchEl.addEventListener("wheel", (e) => {
      e.preventDefault();
      let n = targetAt(e.clientX, e.clientY);
      while (n && n !== document.documentElement) {
        const ov = getComputedStyle(n).overflowY;
        if ((ov === "auto" || ov === "scroll") && n.scrollHeight > n.clientHeight) break;
        n = n.parentElement;
      }
      if (n && n !== document.documentElement) n.scrollBy(0, e.deltaY); else window.scrollBy(0, e.deltaY);
      drawBox(st.selected || targetAt(e.clientX, e.clientY));
    }, { passive: false });
    close.addEventListener("click", stopPicker);
    cancelBtn.addEventListener("click", stopPicker);
    parentBtn.addEventListener("click", () => { if (st.selected && st.selected.parentElement) select(st.selected.parentElement); });
    saveBtn.addEventListener("click", () => {
      const rules = currentRules();
      if (!rules.length) return;
      saveBtn.disabled = true;
      saveFixes(rules).then((res) => {
        if (!res.ok) { note.textContent = "Couldn't save the fix."; saveBtn.disabled = false; return; }
        note.textContent = "Saved. You can undo it in the extension: Theme, Fix a page that's hard to read.";
        setTimeout(stopPicker, 1400);
      });
    });
    picker.onKey = (e) => {
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); stopPicker(); }
    };
    window.addEventListener("keydown", picker.onKey, true);
  }

  function stopPicker() {
    if (!picker) return;
    window.removeEventListener("keydown", picker.onKey, true);
    picker.hostEl.remove();
    const prev = document.getElementById(PREVIEW_ID);
    if (prev) prev.remove();
    picker = null;
    scheduleAutoFixIfOn();   // re-repair whatever the picker left alone
  }
  function scheduleAutoFixIfOn() {
    const c = domainCfg();
    if (restyles() && c && c.autoContrast) scheduleAutoFix();
  }

  /* ---------- popup messages (top frame only) ---------- */
  // Settings arrive asynchronously; a popup message that comes in first waits
  // for them instead of being told the page isn't themed.
  let markReady = null;
  const ready = new Promise((res) => { markReady = res; });
  // Returns true when the answer is sent later (fixAll).
  function answer(msg, sendResponse) {
    if (!isActive()) { sendResponse({ ok: false, error: "inactive" }); return false; }
    if (!restyles()) { sendResponse({ ok: false, error: "original" }); return false; }
    if (msg.type === "part") { sendResponse({ ok: true, n: showPart(msg.key) }); return false; }
    if (msg.type === "scan") { sendResponse(scanPage()); return false; }
    if (msg.type === "highlight") { sendResponse({ ok: true, n: highlight() }); return false; }
    if (msg.type === "pick") { startPicker(); sendResponse({ ok: true }); return false; }
    if (msg.type === "fixAll") { saveFixes(lastRules).then(sendResponse); return true; }
    sendResponse({ ok: false, error: "unknown" });
    return false;
  }
  if (isTop) {
    try {
      chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
        if (!msg || msg.sfccThemer !== 1 || !sender || sender.id !== chrome.runtime.id) return;
        if (!settings) { ready.then(() => answer(msg, sendResponse)); return true; }
        return answer(msg, sendResponse);
      });
    } catch (e) {}
  }

  /* ---------- load / migrate ---------- */
  function apply(raw) {
    const res = ENGINE.normalizeSettings(raw);
    settings = res.settings;
    note("settings");
    // Migration from v1: auto-add THIS host once, preserving the old look.
    if (res.migratedFromV1 && isTop && settings.enabled && !settings.domains[host]) {
      settings.domains[host] = {
        theme: ENGINE.clone(settings.seedTheme),
        autoContrast: !!settings._seedAutoContrast,
        label: "",
        presetId: settings._seedPreset || null
      };
      delete settings._seedAutoContrast;
      delete settings._seedPreset;
      save(); // persists the v2 shape
    }
    render();
    markReady();
  }
  function save() {
    try { chrome.storage.local.set({ sfccThemer: settings }); } catch (e) {}
  }
  // which stored values a storage change has already given us
  const seen = { settings: false, fixes: false, pack: false };
  function load() {
    try {
      chrome.storage.local.get(["sfccThemer", "sfccThemerFixes", "sfccThemerPack"], (res) => {
        res = res || {};
        // A change that arrived while this read was pending is newer: keep it.
        if (!seen.fixes) fixes = ENGINE.normalizeFixes(res.sfccThemerFixes)[host] || [];
        if (!seen.pack) pack = ENGINE.normalizePack(res.sfccThemerPack);
        if (seen.settings) { render(); markReady(); }
        else apply(res.sfccThemer);
      });
    } catch (e) { apply(null); }
  }

  try {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== "local") return;
      let changed = false;
      if (changes.sfccThemer) {
        settings = ENGINE.normalizeSettings(changes.sfccThemer.newValue).settings;
        seen.settings = changed = true;
      }
      if (changes.sfccThemerFixes) {
        fixes = ENGINE.normalizeFixes(changes.sfccThemerFixes.newValue)[host] || [];
        seen.fixes = changed = true;
      }
      if (changes.sfccThemerPack) {
        pack = ENGINE.normalizePack(changes.sfccThemerPack.newValue);
        seen.pack = changed = true;
      }
      if (changed && settings) { clearAutoFix(); render(); }
    });
  } catch (e) {}

  try { matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => { if (settings) clearAutoFix(); render(); }); } catch (e) {}

  // Keep the theme's <style> last in its parent, so stylesheets BM adds later
  // (often to <head>) can't override it. Capped per second in case another
  // extension fights for the last slot too.
  let reorders = 0, reorderWindow = 0;
  const obs = new MutationObserver(() => {
    if (retireIfOrphaned() || !isActive()) return;
    const el = document.getElementById(STYLE_ID);
    if (!el) render();
    else if (overtaken(el)) {
      const now = Date.now();
      if (now - reorderWindow > 1000) { reorderWindow = now; reorders = 0; }
      if (++reorders <= 20) el.parentNode.appendChild(el);
    }
    const c = domainCfg(); if (c && c.autoContrast && !c.original) scheduleAutoFix();
  });
  function startObserver() {
    if (document.documentElement) obs.observe(document.documentElement, { childList: true, subtree: false });
    if (document.head) obs.observe(document.head, { childList: true });
    if (document.body) obs.observe(document.body, { childList: true, subtree: true });
  }

  load();
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => { render(); startObserver(); });
  } else {
    render(); startObserver();
  }
})();
