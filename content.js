/* SFCC BM Themer — content script (v2). Runs at document_start in all frames on
   SFCC BM hosts, but only THEMES hosts the user has explicitly added (allowlist).
   Each added host has its own theme profile. Optional per-host "Auto-fix contrast"
   runs a light DOM pass to repair leftover unreadable / mismatched spots. */
(function () {
  "use strict";
  const ENGINE = window.SFCCTHEMER;
  if (!ENGINE) return;

  const STYLE_ID = "sfcc-bm-themer-style";
  const AF = "data-sfcc-af";
  const AF_ORIG = "data-sfcc-af-o";
  const host = location.hostname;
  const isTop = window.top === window;
  let settings = null;
  let afTimer = null;

  function domainCfg() {
    return settings && settings.domains ? settings.domains[host] : null;
  }
  function isActive() {
    return !!(settings && settings.enabled && domainCfg());
  }
  function isModern() {
    return !!document.querySelector("ccbm, [class*='slds-'], .ldsbm");
  }

  function ensureStyleEl() {
    let el = document.getElementById(STYLE_ID);
    if (!el) {
      el = document.createElement("style");
      el.id = STYLE_ID;
      el.setAttribute("data-sfcc-themer", "1");
      (document.head || document.documentElement).appendChild(el);
    }
    const parent = el.parentNode;
    if (parent && parent.lastChild !== el) parent.appendChild(el);
    return el;
  }

  function render() {
    const el = document.getElementById(STYLE_ID);
    const cfg = domainCfg();
    if (!isActive() || !cfg) {
      if (el) el.textContent = "";
      clearAutoFix();
      return;
    }
    const t = cfg.theme || ENGINE.DEFAULT_THEME;
    let css = ENGINE.buildModernCSS(t);
    if (!isModern()) css = ENGINE.buildClassicCSS(t);
    ensureStyleEl().textContent = css;
    if (cfg.autoContrast) scheduleAutoFix();
    else clearAutoFix();
  }

  /* ---------- auto-fix contrast ---------- */
  function parseColor(c) {
    const m = String(c).match(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?/);
    return m ? { r: +m[1], g: +m[2], b: +m[3], a: m[4] == null ? 1 : +m[4] } : null;
  }
  function lum(c) {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
  }
  function contrast(a, b) {
    const l1 = lum(a), l2 = lum(b);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  }
  function effBg(el) {
    let n = el;
    while (n && n.nodeType === 1) {
      const c = parseColor(getComputedStyle(n).backgroundColor);
      if (c && c.a > 0.5) return c;
      n = n.parentElement;
    }
    return { r: 26, g: 31, b: 41 };
  }
  function markAndSet(el, prop, val) {
    if (!el.hasAttribute(AF)) {
      el.setAttribute(AF_ORIG, el.getAttribute("style") || "");
      el.setAttribute(AF, "");
    }
    el.style.setProperty(prop, val, "important");
  }
  function clearAutoFix() {
    document.querySelectorAll("[" + AF + "]").forEach((el) => {
      const orig = el.getAttribute(AF_ORIG);
      if (orig) el.setAttribute("style", orig); else el.removeAttribute("style");
      el.removeAttribute(AF);
      el.removeAttribute(AF_ORIG);
    });
  }
  function scheduleAutoFix() {
    if (afTimer) clearTimeout(afTimer);
    afTimer = setTimeout(runAutoFix, 250);
  }
  function runAutoFix() {
    const cfg = domainCfg();
    if (!isActive() || !cfg || !cfg.autoContrast) return;
    const t = cfg.theme || ENGINE.DEFAULT_THEME;
    if (!ENGINE.resolveDark(t.mode)) return;
    const surface = t.darkSurface || "#1b1a24";
    const panel = ENGINE.shade(surface, 6);
    const lightFg = "#e8e8ea", darkFg = "#181818";
    const SKIP = /badge|pill|avatar|status|notif|toast|swatch|slds-icon|slds-avatar|chip|tag_/i;
    let scanned = 0;
    const nodes = document.querySelectorAll("ccbm *");
    for (let i = 0; i < nodes.length; i++) {
      const el = nodes[i];
      const tag = el.tagName;
      if (tag === "IMG" || tag === "SVG" || tag === "VIDEO" || tag === "CANVAS" || tag === "IFRAME") continue;
      if (++scanned > 6000) break;
      const cs = getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden") continue;
      if (!el.getClientRects().length) continue;
      const cls = (el.className || "").toString();
      const ownBg = parseColor(cs.backgroundColor);
      if (ownBg && ownBg.a > 0.6) {
        const L = lum(ownBg);
        const sat = (Math.max(ownBg.r, ownBg.g, ownBg.b) - Math.min(ownBg.r, ownBg.g, ownBg.b)) / 255;
        if (L > 0.72 && sat < 0.18 && !SKIP.test(cls) &&
            el.offsetWidth > 34 && el.offsetHeight > 12 &&
            (!cs.backgroundImage || cs.backgroundImage === "none")) {
          markAndSet(el, "background-color", tag === "BUTTON" || cls.indexOf("button") !== -1 ? panel : (L > 0.9 ? surface : panel));
        }
      }
      let hasText = false;
      for (let c = el.firstChild; c; c = c.nextSibling) {
        if (c.nodeType === 3 && c.textContent.trim().length > 1) { hasText = true; break; }
      }
      if (hasText) {
        const fg = parseColor(cs.color);
        if (fg && fg.a > 0.4) {
          const fgSat = (Math.max(fg.r, fg.g, fg.b) - Math.min(fg.r, fg.g, fg.b)) / 255;
          if (fgSat < 0.15) {
            const bg = effBg(el);
            if (contrast(fg, bg) < 3.0) markAndSet(el, "color", lum(bg) > 0.5 ? darkFg : lightFg);
          }
        }
      }
    }
  }

  /* ---------- load / migrate ---------- */
  function apply(raw) {
    const res = ENGINE.normalizeSettings(raw);
    settings = res.settings;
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
  }
  function save() {
    try { chrome.storage.local.set({ sfccThemer: settings }); } catch (e) {}
  }
  function load() {
    try {
      chrome.storage.local.get("sfccThemer", (res) => apply(res && res.sfccThemer));
    } catch (e) { apply(null); }
  }

  try {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === "local" && changes.sfccThemer) {
        clearAutoFix();
        settings = ENGINE.normalizeSettings(changes.sfccThemer.newValue).settings;
        render();
      }
    });
  } catch (e) {}

  try { matchMedia("(prefers-color-scheme: dark)").addEventListener("change", render); } catch (e) {}

  const obs = new MutationObserver(() => {
    if (!isActive()) return;
    const el = document.getElementById(STYLE_ID);
    if (!el || el.parentNode.lastChild !== el) render();
    else { const c = domainCfg(); if (c && c.autoContrast) scheduleAutoFix(); }
  });
  function startObserver() {
    if (document.documentElement) obs.observe(document.documentElement, { childList: true, subtree: false });
    if (document.body) obs.observe(document.body, { childList: true, subtree: true });
  }

  load();
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => { render(); startObserver(); });
  } else {
    render(); startObserver();
  }
})();
