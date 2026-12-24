/* SFCC BM Companion — shared engine (color utils, presets, CSS generator).
   Loaded by both the content script and the popup. Attaches to a global. */
(function (root) {
  "use strict";

  /* ---------- color helpers ---------- */
  function clamp(n, a, b) { return Math.min(b, Math.max(a, n)); }

  function hexToRgb(hex) {
    hex = String(hex || "").replace("#", "").trim();
    if (hex.length === 3) hex = hex.split("").map(c => c + c).join("");
    if (hex.length !== 6) hex = "0176d3";
    return {
      r: parseInt(hex.slice(0, 2), 16),
      g: parseInt(hex.slice(2, 4), 16),
      b: parseInt(hex.slice(4, 6), 16)
    };
  }

  function rgbToHex(r, g, b) {
    const h = n => clamp(Math.round(n), 0, 255).toString(16).padStart(2, "0");
    return "#" + h(r) + h(g) + h(b);
  }

  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    let h = 0, s = 0; const l = (max + min) / 2;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      switch (max) {
        case r: h = (g - b) / d + (g < b ? 6 : 0); break;
        case g: h = (b - r) / d + 2; break;
        default: h = (r - g) / d + 4;
      }
      h /= 6;
    }
    return { h: h * 360, s: s * 100, l: l * 100 };
  }

  function hslToHex(h, s, l) {
    h = ((h % 360) + 360) % 360; s = clamp(s, 0, 100) / 100; l = clamp(l, 0, 100) / 100;
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const x = c * (1 - Math.abs((h / 60) % 2 - 1));
    const m = l - c / 2;
    let r = 0, g = 0, b = 0;
    if (h < 60) { r = c; g = x; }
    else if (h < 120) { r = x; g = c; }
    else if (h < 180) { g = c; b = x; }
    else if (h < 240) { g = x; b = c; }
    else if (h < 300) { r = x; b = c; }
    else { r = c; b = x; }
    return rgbToHex((r + m) * 255, (g + m) * 255, (b + m) * 255);
  }

  function toHsl(hex) { const c = hexToRgb(hex); return rgbToHsl(c.r, c.g, c.b); }

  // Build an SLDS-style lightness scale (10=darkest .. 95=lightest) from an accent.
  function makeScale(hex) {
    const { h, s } = toHsl(hex);
    const sat = clamp(s, 35, 95);
    const map = { 10: 14, 15: 19, 20: 24, 30: 33, 40: 42, 50: 50, 60: 60, 65: 66, 70: 72, 80: 82, 90: 90, 95: 95 };
    const out = {};
    for (const k in map) out[k] = hslToHex(h, sat, map[k]);
    return out;
  }

  // Shift lightness by delta percentage points.
  function shade(hex, delta) {
    const { h, s, l } = toHsl(hex);
    return hslToHex(h, s, clamp(l + delta, 0, 100));
  }

  // WCAG relative luminance + contrast ratio.
  function luminance(hex) {
    const c = hexToRgb(hex);
    const f = v => (v /= 255) <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
  }
  function contrast(a, b) {
    const x = luminance(a), y = luminance(b);
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  }

  // Readable text color (white or near-black) for a given background: whichever
  // actually has the higher contrast ratio (a fixed lightness cut-off picked
  // white on mid-tone orange/teal/green, at under 3:1).
  function readable(hex) {
    return contrast("#ffffff", hex) >= contrast("#181818", hex) ? "#ffffff" : "#181818";
  }

  // Nudge fg's lightness (away from the backgrounds) until it reaches `ratio`
  // against every background in `bgs`. Used for accent-as-text (links, focus).
  function ensureContrast(fg, bgs, ratio) {
    bgs = [].concat(bgs);
    const ok = c => bgs.every(b => contrast(c, b) >= ratio);
    if (ok(fg)) return fg;
    const dir = luminance(bgs[0]) > 0.18 ? -1 : 1;
    for (let d = dir; Math.abs(d) <= 100; d += dir) {
      const c = shade(fg, d);
      if (ok(c)) return c;
    }
    return dir < 0 ? "#000000" : "#ffffff";
  }

  function mixHex(a, b, t) {
    const x = hexToRgb(a), y = hexToRgb(b);
    return rgbToHex(x.r + (y.r - x.r) * t, x.g + (y.g - x.g) * t, x.b + (y.b - x.b) * t);
  }

  // The colour for the other mode, for a part that was coloured in one of them:
  // the same hue, as deep as light or dark mode needs it there. Strong colours
  // for the header and buttons work in both, so they stay. `page`: the page's
  // colour in that mode, which a grey takes its tint from.
  const DEPTH = { content: [10, 96], card: [16, 98], rail: [8, 93], menu: [11, 96] };   // lightness in dark, in light
  function adapt(hex, key, dark, page) {
    const c = toHsl(hex), grey = c.s < 8, at = DEPTH[key];
    if (key === "button") return dark && c.l < 30 ? hslToHex(c.h, c.s, c.s < 15 ? 88 : 62) : !dark && c.l > 88 ? hslToHex(c.h, c.s, 18) : hex;
    if (key === "header") return dark && c.l > 78 ? hslToHex(c.h, Math.min(c.s, 30), 13) : hex;
    if (dark ? c.l <= 35 : c.l >= 85) return hex;
    const tint = grey && key !== "content" ? toHsl(page) : c;
    return dark ? hslToHex(tint.h, Math.min(tint.s, 28 + (100 - c.l) * 0.5), at[0] + (100 - c.l) * 0.14)
      : hslToHex(tint.h, Math.min(tint.s, 60), at[1] - c.l * 0.1);
  }

  // Text colour for a two-stop gradient: judged on the worst point along it,
  // not just the two ends.
  function readableOnGradient(from, to) {
    const stops = [0, 0.25, 0.5, 0.75, 1].map(t => mixHex(from, to, t));
    const worst = c => Math.min.apply(null, stops.map(s => contrast(c, s)));
    return worst("#ffffff") >= worst("#151515") ? "#ffffff" : "#151515";
  }

  /* ---------- defaults & presets ---------- */
  // A theme: accent, mode(light|dark|auto), header gradient on/off + two stops,
  // light surface tint, dark base surface, corner radius, page background wash.
  const DEFAULT_THEME = {
    accent: "#1a6aa6",
    mode: "light",
    headerGradient: true,
    gradFrom: "#12395b",
    gradTo: "#12395b",
    gradAngle: 100,
    surfaceTint: "#f0f4f8",
    darkSurface: "#111a23",
    radius: 6,
    pageWash: false,
    // Optional per-region colour overrides. Each: {on, color}. When on, that
    // region is painted with the chosen colour (text auto-contrasts), winning
    // over the preset/accent/dark logic.
    sections: {
      header:  { on: false, color: "#12395b" },
      rail:    { on: false, color: "#ffffff" },
      menu:    { on: false, color: "#ffffff" },
      content: { on: false, color: "#f0f4f8" },
      card:    { on: false, color: "#ffffff" },
      button:  { on: false, color: "#1a6aa6" }
    },
    // The fields above are for light mode (only the page has its own field for
    // dark). These are the parts' colours in dark mode, where they have one.
    // picked: in which mode a part was coloured by hand, 1 light, 2 dark, 3 both.
    // The other one follows (adapt).
    night: {},
    picked: {}
  };

  // The parts of BM a theme colours, in the order the theme editor lists them.
  // `at`: where the part is in BM's pages, to outline it while it's being edited.
  // Every part but the main colour and the page can be left to follow the theme.
  const HEADER_AT = ".ldsbm-bg-surface-container-3:has(.slds-global-header__item),.slds-global-header,table.top_bar";
  const PARTS = [
    { key: "accent",  label: "Main colour", sub: "Links and what's selected",      at: "ccbm .slds-button_brand,ccbm .dw-button.dw-primary,.ldsbm-content a,.ldsbm-content .slds-is-active" },
    { key: "header",  label: "Header",      sub: "The bar at the top",              at: HEADER_AT },
    { key: "content", label: "Page",        sub: "Behind everything",               at: ".ldsbm-content,.slds-brand-band,#bm_content_column" },
    { key: "card",    label: "Cards",       sub: "Panels, forms and tables",        at: "ccbm .slds-card,ccbm .slds-box,ccbm .slds-tile" },
    { key: "rail",    label: "Icon rail",   sub: "The strip on the far left",       at: "ccbm .cc-utility-bar" },
    { key: "menu",    label: "Menu",        sub: "The list next to the icon rail",  at: "ccbm .uda-leftside" },
    { key: "button",  label: "Buttons",     sub: "Save, New, Apply",                at: "ccbm .slds-button_brand,ccbm .dw-button.dw-primary" }
  ];

  // Built-in themes. Each one is made for light and for dark: `surfaceTint` is
  // the page in light mode, `darkSurface` in dark mode. The mode is the user's
  // own setting; picking a theme leaves it alone. test/themes.test.js checks
  // that text, links and buttons are readable in both.
  const flat = (id, name, header, accent, light, dark, radius) => ({
    id: id, name: name, accent: accent, mode: "light", headerGradient: !!header,
    gradFrom: header || accent, gradTo: header || accent, gradAngle: 100,
    surfaceTint: light, darkSurface: dark, radius: radius == null ? 6 : radius, pageWash: false
  });
  const PRESETS = [
    flat("classic",     "Classic",   null,      "#0b5fc0", "#f3f4f6", "#17191d", 4),
    flat("ink",         "Ink",       "#1a1d23", "#2563c9", "#f4f5f6", "#141619"),
    flat("harbor",      "Harbor",    "#12395b", "#1a6aa6", "#f0f4f8", "#111a23"),
    flat("lagoon",      "Lagoon",    "#0d525c", "#20707d", "#eff5f5", "#11191b"),
    flat("pine",        "Pine",      "#1a4634", "#1f7550", "#f2f5f3", "#131916"),
    flat("saffron",     "Saffron",   "#f0b429", "#8f5b00", "#f9f8f4", "#1a1917"),
    flat("ember",       "Ember",     "#b23f17", "#b8441a", "#f9f6f4", "#1b1817"),
    flat("cherry",      "Cherry",    "#8c1c2b", "#b8283a", "#f9f5f5", "#1b1718"),
    flat("berry",       "Berry",     "#6f1f4c", "#a52c72", "#f8f5f7", "#1a171a"),
    flat("iris",        "Iris",      "#393272", "#574bbd", "#f4f4f9", "#161521"),
    flat("nord-2",      "Nord",      "#3b4252", "#4c6f9c", "#eceff4", "#2a2f3a"),
    flat("solarized-2", "Solarized", "#073642", "#1f78b8", "#fdf6e3", "#00262f")
  ];
  // The themes up to 3.1. A BM that still uses one keeps its look: the theme
  // moves to the user's own themes under this name (normalizeSettings).
  const OLD_PRESETS = {
    grape: "Grape Soda", sunset: "Sunset", ocean: "Ocean", forest: "Forest", candy: "Cotton Candy", mango: "Mango",
    midnight: "Midnight", cyberpunk: "Cyberpunk", matrix: "Matrix", dracula: "Dracula", slate: "Slate Dark", coffee: "Coffee",
    salesforce: "SF Classic", graphite: "Graphite", nord: "Nord (old)", solarized: "Solarized (old)", spruce: "Spruce", plum: "Plum",
    terracotta: "Terracotta", black: "AMOLED Black"
  };

  // v2 model: theming is opt-in PER DOMAIN. Only hosts the user adds get themed,
  // each with its own theme profile. Custom themes (incl. custom gradients) are a
  // shared library the user can apply to any domain and share with teammates.
  const DEFAULT_SETTINGS = {
    version: 2,
    enabled: true,                         // master switch
    domains: {},                           // host -> { theme, autoContrast, label, presetId, original, back, tz, css }
    customThemes: [],                      // [{ id, name, ...theme fields }]
    hiddenThemes: [],                      // ids of built-in themes the user deleted
    seedTheme: Object.assign({}, DEFAULT_THEME), // starting look for a newly added domain
    rulePack: false,                       // opt-in: download the project's rule pack
    smoothNav: true,                       // fade between BM pages + loading bar
    labs: { search: true, fields: true }   // tool id -> on; see LAB_DEFAULT_ON
  };

  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  function newId() {
    if (globalThis.crypto && typeof crypto.randomUUID === "function") return "t" + crypto.randomUUID().slice(0, 13);
    return "t" + (newId._n = (newId._n || 0) + 1) + "_" + Date.now().toString(36);
  }

  // Theme values end up inside generated CSS and the popup's markup, and themes
  // can be imported from a teammate's share code — so every field is validated:
  // colours must be #rrggbb, enums must be known, numbers are clamped.
  const HEX_RE = /^#[0-9a-f]{6}$/i;
  function safeHex(v, fallback) {
    if (typeof v !== "string") return fallback;
    v = v.trim();
    if (/^#[0-9a-f]{3}$/i.test(v)) v = "#" + v.slice(1).split("").map(c => c + c).join("");
    return HEX_RE.test(v) ? v.toLowerCase() : fallback;
  }
  function safeNum(v, lo, hi, fallback) {
    const n = Number(v);
    return Number.isFinite(n) ? clamp(Math.round(n), lo, hi) : fallback;
  }

  // Fill any missing theme fields from DEFAULT_THEME (incl. nested sections)
  // and drop anything malformed. madeIn: the mode the theme was made
  // in. An older one has a single colour for both modes, and it was for that one.
  function normalizeTheme(t, madeIn) {
    const d = DEFAULT_THEME;
    t = t && typeof t === "object" ? t : {};
    const out = {
      accent: safeHex(t.accent, d.accent),
      mode: ["light", "dark", "auto"].indexOf(t.mode) >= 0 ? t.mode : d.mode,
      headerGradient: t.headerGradient == null ? d.headerGradient : !!t.headerGradient,
      gradFrom: safeHex(t.gradFrom, d.gradFrom),
      gradTo: safeHex(t.gradTo, d.gradTo),
      gradAngle: safeNum(t.gradAngle, 0, 360, d.gradAngle),
      surfaceTint: safeHex(t.surfaceTint, d.surfaceTint),
      darkSurface: safeHex(t.darkSurface, d.darkSurface),
      radius: safeNum(t.radius, 0, 20, d.radius),
      pageWash: !!t.pageWash,
      sections: {}, night: {}, picked: {}
    };
    const ts = t.sections && typeof t.sections === "object" ? t.sections : {};
    const old = !t.night || typeof t.night !== "object", tn = old ? {} : t.night, wasDark = (madeIn || t.mode) === "dark";
    for (const k in d.sections) {
      const s = ts[k] && typeof ts[k] === "object" ? ts[k] : {};
      const sec = out.sections[k] = { on: !!s.on, color: safeHex(s.color, d.sections[k].color) };
      if (!sec.on) continue;
      out.night[k] = safeHex(tn[k], null) || adapt(sec.color, k, true, out.darkSurface);
      if (old && wasDark && DEPTH[k]) sec.color = adapt(sec.color, k, false, out.surfaceTint);
    }
    if (out.headerGradient) for (const k of ["gradFrom", "gradTo"]) out.night[k] = safeHex(tn[k], null) || adapt(out[k], "header", true);
    for (const p of PARTS) { const n = t.picked && t.picked[p.key]; if (n === 1 || n === 2 || n === 3) out.picked[p.key] = n; }
    return out;
  }
  // A theme with the colours of its current mode in the fields for light mode,
  // so that whoever draws with it needn't know there are two.
  function inMode(t) {
    const n = t.night;
    if (!n || !resolveDark(t.mode)) return t;
    const out = Object.assign({}, t, { gradFrom: n.gradFrom || t.gradFrom, gradTo: n.gradTo || t.gradTo, sections: {} });
    for (const k in t.sections) out.sections[k] = { on: t.sections[k].on, color: n[k] || t.sections[k].color };
    return out;
  }

  function has(o, k) { return typeof k === "string" && Object.prototype.hasOwnProperty.call(o, k); }
  function normalizeHidden(list) {
    return PRESETS.map((p) => p.id).filter((id) => Array.isArray(list) && list.indexOf(id) >= 0);
  }

  // The settings were changed somewhere else while we changed them too. base: what
  // both started from. What only one side changed is taken over. Where both did,
  // ours counts, but what one of them deleted is gone. Lists of things with an ID
  // (your own themes) are merged one by one, any other list is one value.
  function mergeSettings(base, mine, theirs) {
    const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
    const flat = (v) => JSON.stringify(v, (k, x) => isObj(x) ? Object.fromEntries(Object.keys(x).sort().map((y) => [y, x[y]])) : x);
    const byId = (v) => Array.isArray(v) && v.every((x) => isObj(x) && typeof x.id === "string") ? Object.fromEntries(v.map((x) => [x.id, x])) : null;
    const merge = (b, m, t) => {
      const was = flat(b);
      if (flat(m) === was) return t;
      if (flat(t) === was) return m;
      if (isObj(m) && isObj(t)) {
        const out = {}, old = isObj(b) ? b : {};
        new Set([...Object.keys(t), ...Object.keys(m)]).forEach((k) => {
          if (has(m, k) && has(t, k)) out[k] = merge(old[k], m[k], t[k]);
          else if (!has(old, k)) out[k] = has(m, k) ? m[k] : t[k];
        });
        return out;
      }
      const a = byId(m), c = byId(t);
      return a && c ? Object.values(merge(byId(b) || {}, a, c)) : m;
    };
    return clone(merge(base, mine, theirs));
  }

  // Bring any stored settings (v1 or v2, partial) to the current v2 shape.
  // Returns { settings, migratedFromV1 } — the caller (content script) uses the
  // flag to auto-add the current host once, preserving the user's old look.
  function normalizeSettings(s) {
    if (!s || typeof s !== "object") return { settings: clone(DEFAULT_SETTINGS), migratedFromV1: false };
    if (s.version === 2) {
      const out = {
        version: 2,
        enabled: s.enabled !== false,
        domains: {},
        customThemes: Array.isArray(s.customThemes) ? s.customThemes.map(normalizeCustom) : [],
        hiddenThemes: normalizeHidden(s.hiddenThemes),
        seedTheme: normalizeTheme(s.seedTheme),
        rulePack: !!s.rulePack,
        smoothNav: s.smoothNav !== false,
        labs: normalizeLabs(s.labs)
      };
      const d = s.domains || {};
      for (const host in d) {
        if (!d[host] || !/^[a-z0-9.-]{1,253}$/i.test(host)) continue;
        const own = Array.isArray(s.customThemes) && s.customThemes.find((t) => t && t.id && t.id === d[host].presetId);
        out.domains[host] = {
          theme: normalizeTheme(d[host].theme, own && own.mode),
          autoContrast: !!d[host].autoContrast,
          label: cleanText(d[host].label, 40),
          presetId: d[host].presetId || null,
          original: !!d[host].original,    // keep BM's own look: smooth page changes only
          back: ["own light", "own dark", "own auto", "auto"].indexOf(d[host].back) >= 0 ? d[host].back : "",   // what switching dark mode goes back to
          tz: normalizeZones(d[host].tz),  // Labs: Clocks
          css: normalizeCssPaths(d[host].css)   // Labs: Quick preview, site id -> stylesheet path
        };
        // On a theme that's no longer built in: it becomes one of the user's own.
        const c = out.domains[host], old = has(OLD_PRESETS, c.presetId) && OLD_PRESETS[c.presetId];
        if (old && !out.customThemes.some((t) => t.id === c.presetId)) {
          out.customThemes.push(normalizeCustom(Object.assign(themeFields(c.theme), { id: c.presetId, name: old })));
        }
      }
      return { settings: out, migratedFromV1: false };
    }
    // ---- migrate from v1 ({enabled, theme, activePreset, autoContrast}) ----
    const seed = normalizeTheme(s.theme);
    const out = clone(DEFAULT_SETTINGS);
    out.enabled = s.enabled !== false;
    out.seedTheme = seed;
    out._seedAutoContrast = !!s.autoContrast;
    out._seedPreset = s.activePreset || null;
    return { settings: out, migratedFromV1: true };
  }

  // Dark mode on or off, for the switch and the shortcut. Off again gives back what
  // was there before: BM's own look (with the theme as it was kept), or following the computer.
  function flipDark(d, systemDark) {
    const mode = d.theme.mode, dark = !d.original && (mode === "dark" || mode === "auto" && systemDark), want = !dark;
    if (d.original || mode === "auto") {
      d.back = (d.original ? "own " : "") + mode;
      d.original = false; d.theme.mode = want ? "dark" : "light";
    } else if (/^own /.test(d.back) && !want) { d.original = true; d.theme.mode = d.back.slice(4); d.back = ""; }
    else if (d.back === "auto" && want === systemDark) { d.theme.mode = "auto"; d.back = ""; }
    else d.theme.mode = want ? "dark" : "light";
  }

  /* ---------- Labs settings ---------- */
  const LAB_IDS = ["search", "clocks", "fields", "preview", "privacy", "logs", "code", "images", "tree", "plan", "export", "own"];
  const LAB_DEFAULT_ON = ["search", "fields"];       // on until switched off
  function normalizeLabs(l) {
    const out = {};
    l = l && typeof l === "object" ? l : {};
    LAB_IDS.forEach((id) => {
      if (LAB_DEFAULT_ON.indexOf(id) >= 0) out[id] = l[id] !== false;
      else if (l[id] === true) out[id] = true;
    });
    return out;
  }
  function cleanText(v, max) {
    return typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, max) : "";
  }
  function validZone(tz) {
    if (typeof tz !== "string" || !/^[A-Za-z0-9_+\/-]{1,64}$/.test(tz)) return false;
    try { new Intl.DateTimeFormat("en-US", { timeZone: tz }); return true; } catch (e) { return false; }
  }
  // { instance: "US/Central" | "", sites: [{ id, name, tz }], at } (at most 100
  // sites). id is the site's ID as BM's URLs spell it; "" when typed by hand.
  function normalizeZones(z) {
    const out = { instance: "", sites: [], at: 0 };
    if (!z || typeof z !== "object") return out;
    if (validZone(z.instance)) out.instance = z.instance;
    if (typeof z.at === "number" && z.at > 0) out.at = z.at;
    const seen = {};
    (Array.isArray(z.sites) ? z.sites : []).forEach((x) => {
      const name = cleanText(x && x.name, 60), id = cleanText(x && x.id, 60);
      const key = (id || name).toLowerCase();
      if (!name || seen[key] || !validZone(x.tz) || out.sites.length >= 100) return;
      seen[key] = 1;
      out.sites.push({ id: id, name: name, tz: x.tz });
    });
    return out;
  }
  // A path below a site's static folder, e.g. "css/global.css". Never a URL.
  function validCssPath(p) {
    return typeof p === "string" && /^[\w.-]+(\/[\w.-]+)*\.css$/.test(p) && p.length <= 120 && p.indexOf("..") < 0;
  }
  function normalizeCssPaths(c) {
    const out = {};
    if (!c || typeof c !== "object") return out;
    Object.keys(c).slice(0, 100).forEach((site) => {
      if (/^[\w.-]{1,60}$/.test(site) && site !== "__proto__" && validCssPath(c[site])) out[site] = c[site];
    });
    return out;
  }

  function normalizeCustom(c) {
    c = c && typeof c === "object" ? c : {};
    const t = normalizeTheme(c);
    t.id = typeof c.id === "string" && /^[\w-]{1,40}$/.test(c.id) ? c.id : newId();
    t.name = (typeof c.name === "string" ? c.name.replace(/[\u0000-\u001f]/g, "").trim().slice(0, 24) : "") || "Custom";
    return t;
  }

  // Pull just the theme fields out of a theme/preset/custom object.
  function themeFields(t) {
    return {
      accent: t.accent, mode: t.mode, headerGradient: t.headerGradient,
      gradFrom: t.gradFrom, gradTo: t.gradTo, gradAngle: t.gradAngle == null ? 100 : t.gradAngle,
      surfaceTint: t.surfaceTint, darkSurface: t.darkSurface, radius: t.radius,
      pageWash: t.pageWash, sections: clone(t.sections || DEFAULT_THEME.sections),
      night: t.night ? clone(t.night) : undefined, picked: clone(t.picked || {})
    };
  }

  // Two themes with the same colours and corners. Light, dark or auto is the
  // user's own setting, so it doesn't make a theme another one; nor does the
  // colour a part had before it went back to following the theme.
  function sameLook(a, b) {
    const key = (t) => {
      const f = Object.assign(themeFields(normalizeTheme(t)), { mode: "", picked: null });
      for (const k in f.sections) f.sections[k] = f.sections[k].on ? f.sections[k].color : "";
      return JSON.stringify(f);
    };
    return key(a) === key(b);
  }

  // What a part of BM (PARTS) looks like under a theme, in its current mode:
  // { color, to, own }. `to`: the header's second colour, if it has one.
  // own: false when the part just follows the theme.
  function partOf(t, key) {
    t = inMode(t);
    const T = themeTokens(t), s = t.sections && t.sections[key];
    if (key === "accent") return { color: t.accent, to: "", own: true };
    if (s && s.on) return { color: s.color, to: "", own: true };
    if (key === "header" && t.headerGradient) return { color: t.gradFrom, to: t.gradTo === t.gradFrom ? "" : t.gradTo, own: true };
    if (key === "content") return { color: T.tok.page, to: "", own: true };
    const color = key === "button" ? t.accent : key === "card" ? T.tok.card
      : !T.dark ? "#ffffff" : key === "menu" ? T.bg : T.bg0;
    return { color: color, to: "", own: false };
  }
  // A copy of the theme with one part changed, in its current mode. The other
  // mode follows, unless it was given a colour of its own. No colour: follow the
  // theme again, in both.
  function withPart(t, key, color, to) {
    const out = normalizeTheme(t), dark = resolveDark(out.mode), s = out.sections[key], n = out.night;
    color = color ? safeHex(color, null) : null;
    if (key === "accent") { if (color) out.accent = color; return out; }
    if (key === "content" && !color) return out;
    const had = key === "header" ? out.headerGradient : key === "content" || s.on;
    const picked = ((had && out.picked[key]) || 0) | (dark ? 2 : 1), both = picked === 3;
    if (color) out.picked[key] = picked; else delete out.picked[key];
    if (key === "header") {
      s.on = false; delete n.header;
      out.headerGradient = !!color;
      if (!color) { delete n.gradFrom; delete n.gradTo; return out; }
      [["gradFrom", color], ["gradTo", safeHex(to, color)]].forEach(([k, c]) => {
        if (dark) n[k] = c; else out[k] = c;
        if (!both) { if (dark) out[k] = adapt(c, key, false); else n[k] = adapt(c, key, true); }
      });
      return out;
    }
    if (key === "content") {
      s.on = false; delete n.content;
      out[dark ? "darkSurface" : "surfaceTint"] = color;
      if (!both) out[dark ? "surfaceTint" : "darkSurface"] = adapt(color, key, !dark);
      return out;
    }
    s.on = !!color;
    if (!color) { delete n[key]; return out; }
    if (dark) n[key] = color; else s.color = color;
    if (!both) { if (dark) s.color = adapt(color, key, false, out.surfaceTint); else n[key] = adapt(color, key, true, out.darkSurface); }
    return out;
  }
  // Whether a part was given a colour in the current mode, or has the one that
  // was made for it from the other mode.
  const adapted = (t, key) => !!t.picked && t.picked[key] === (resolveDark(t.mode) ? 1 : 2);

  // A CSS gradient string for preview swatches.
  function gradientCSS(t) {
    t = inMode(t);
    if (!t.headerGradient) return t.accent;
    return `linear-gradient(${t.gradAngle == null ? 100 : t.gradAngle}deg, ${t.gradFrom}, ${t.gradTo})`;
  }

  // ---- share (export / import) : themes only, no domains ----
  function exportConfig(settings) {
    return JSON.stringify({
      sfccThemer: true, kind: "themes", v: 2,
      customThemes: (settings.customThemes || []).map(themeFieldsNamed)
    });
  }
  function themeFieldsNamed(t) { const f = themeFields(t); f.id = t.id; f.name = t.name; return f; }

  // Merge an imported config's themes into settings.customThemes (de-duped by name).
  function importConfig(settings, json) {
    let data;
    try { data = typeof json === "string" ? JSON.parse(json) : json; }
    catch (e) { return { ok: false, error: "That isn't a theme code.", added: 0 }; }
    if (!data || !data.sfccThemer || !Array.isArray(data.customThemes))
      return { ok: false, error: "That isn't a theme code from SFCC BM Companion.", added: 0 };
    const have = new Set((settings.customThemes || []).map(t => (t.name || "").toLowerCase()));
    let added = 0;
    data.customThemes.slice(0, 50).forEach(c => {
      const t = normalizeCustom(c);
      let name = t.name, i = 2;
      while (have.has(name.toLowerCase())) { name = t.name + " " + i++; }
      t.name = name; t.id = newId(); have.add(name.toLowerCase());
      settings.customThemes.push(t); added++;
    });
    return { ok: true, added: added };
  }

  /* ---------- CSS generation ---------- */
  // The popup's own colours, taken from a theme the way Android takes them from
  // the wallpaper: a calm background, cards on it, and one strong colour. Every
  // pair that carries text or an icon is brought up to a readable contrast.
  function popupColors(t, dark) {
    const main = partOf(t, "button").color, fg = dark ? "#eceef0" : "#14171c";
    const bg = mixHex(dark ? "#111215" : "#eff1f4", main, 0.06), card = mixHex(dark ? "#25272b" : "#ffffff", main, dark ? 0.08 : 0.015);
    const both = [bg, card], accent = ensureContrast(main, both, 4.5), fill = ensureContrast(main, both, 3);
    const on = contrast("#ffffff", fill) >= 4.5 ? "#ffffff" : "#000000";   // one of the two always is
    return {
      "--bg": bg, "--card": card, "--card-hover": mixHex(card, fg, 0.07),
      "--mut": ensureContrast(mixHex(fg, bg, 0.35), both, 4.6), "--line-strong": ensureContrast(mixHex(fg, bg, 0.5), both, 3.2),
      "--accent": accent, "--accent-soft": mixHex(card, accent, dark ? 0.2 : 0.12),
      "--fill": fill, "--fill-hover": mixHex(fill, on === "#ffffff" ? "#000000" : "#ffffff", 0.12), "--on-fill": on
    };
  }

  function resolveDark(mode) {
    if (mode === "dark") return true;
    if (mode === "light") return false;
    return typeof matchMedia === "function" && matchMedia("(prefers-color-scheme: dark)").matches;
  }

  // Dropdowns, popovers and flyouts live INSIDE the header bar / icon rail /
  // module menu but sit on their own panel colour. Region text colours must not
  // leak into them (white text on a white favourites dropdown, etc.).
  // .action-search .dropdown = the "Demandware With Ease" extension's smart-search
  // results panel, injected into the header bar.
  const NOT_POP = ":not(.slds-dropdown *):not(.slds-popover *):not(.slds-listbox *):not(.cc-utility-bar__flyout *)" +
    ":not(.action-search .dropdown *)";
  function inBar(bar, parts) { return parts.map(p => `${bar} ${p}${NOT_POP}`).join(","); }

  // Search box inside a coloured header bar. In dark mode inputs get a dark
  // fill, so the text must be light (dark text there was ~1.1:1).
  function barInputs(bar, dark, bg) {
    const B = "!important";
    return `${bar} input,${bar} .slds-combobox__input,${bar} .slds-input,${bar} textarea,${bar} select{` +
      (dark ? `background-color:${shade(bg, -3)}${B};color:#e8e8ea${B};` : `color:#181818${B};`) +
      `fill:initial${B};}`;
  }

  // The colours a theme resolves to (for the current light/dark mode). Shared by
  // the generated CSS and by page fixes / rule packs, which refer to these by
  // name instead of carrying their own colours.
  function themeTokens(t) {
    const dark = resolveDark(t.mode);
    const a = t.accent;
    const sc = makeScale(a);
    const bg = t.darkSurface || "#1b1a24";
    const bg0 = shade(bg, -3);   // inputs / rail (darker)
    const bg2 = shade(bg, 5);    // cards / panels (lighter)
    const bg3 = shade(bg, 9);    // hover / raised
    const border = shade(bg, 17);
    const tint = t.surfaceTint || "#ffffff";
    // selected/highlight fill: a little accent mixed into the card colour
    const cont1 = dark ? mixHex(a, bg2, 0.78) : sc[95];
    // Accent used as TEXT (links, outline buttons, focus) must stay readable on
    // the surfaces it sits on; nudge it lighter/darker until it is.
    const textBgs = dark ? [bg2, bg3, cont1] : ["#ffffff", tint];
    const link = ensureContrast(dark ? sc[70] : a, textBgs, 4.5);
    const linkHover = ensureContrast(dark ? sc[80] : shade(link, -10), textBgs, 4.5);
    const focus = ensureContrast(a, textBgs.slice(0, 2), 3);
    const tok = dark
      ? { text: "#e8e8ea", muted: "#a9a9b2", page: bg, card: bg2, raised: bg3, inset: bg0, border: border }
      : { text: "#181818", muted: "#5c5c5c", page: tint, card: "#ffffff", raised: shade(tint, -4), inset: "#ffffff", border: "#d8d8d8" };
    Object.assign(tok, { link: link, none: "transparent", ink: "#181818", paper: "#ffffff" });
    return { dark, sc, bg, bg0, bg2, bg3, border, cont1, link, linkHover, focus, tok };
  }

  /* ---------- page fixes & rule packs ---------- */
  // A rule is DATA, never raw CSS:
  //   { s: selector, p: "fg" | "bg" | "bd", v: <token name>, m: "dark" | "light" | "both" }
  // The extension writes the declaration itself from the theme tokens above, so
  // a rule (a saved fix, or one downloaded in a rule pack) can only recolour
  // what its selector matches: it can't load URLs, set other properties, or
  // break out of its block.
  const RULE_PROPS = { fg: "color", bg: "background-color", bd: "border-color" };
  const RULE_TOKENS = ["text", "muted", "page", "card", "raised", "inset", "border", "link", "none", "ink", "paper"];
  const RULE_MODES = ["dark", "light", "both"];

  function safeSelector(s) {
    if (typeof s !== "string") return null;
    s = s.trim();
    if (!s || s.length > 300) return null;
    // no block/statement syntax, comments, escapes, control chars or url()
    if (/[{};@\\<!\u0000-\u001f]|\/\*|url\s*\(/i.test(s)) return null;
    // brackets, parens and quotes must balance, so a selector can't swallow
    // the CSS that follows it
    const stack = []; let q = null;
    for (const ch of s) {
      if (q) { if (ch === q) q = null; continue; }
      if (ch === '"' || ch === "'") q = ch;
      else if (ch === "(" || ch === "[") stack.push(ch === "(" ? ")" : "]");
      else if (ch === ")" || ch === "]") { if (stack.pop() !== ch) return null; }
    }
    return q || stack.length ? null : s;
  }
  function normalizeRule(r) {
    if (!r || typeof r !== "object") return null;
    const s = safeSelector(r.s);
    if (!s || !Object.prototype.hasOwnProperty.call(RULE_PROPS, r.p) || RULE_TOKENS.indexOf(r.v) < 0) return null;
    return { s: s, p: r.p, v: r.v, m: RULE_MODES.indexOf(r.m) >= 0 ? r.m : "both" };
  }
  function ruleKey(r) { return r.s + "|" + r.p + "|" + r.m; }
  // Valid rules only, one per selector+property+mode (the later one wins).
  function normalizeRules(list, max) {
    const map = new Map();
    (Array.isArray(list) ? list : []).forEach((r) => {
      const n = normalizeRule(r);
      if (!n) return;
      map.delete(ruleKey(n));
      map.set(ruleKey(n), n);
    });
    const out = [...map.values()];
    return out.slice(Math.max(0, out.length - (max || 300)));
  }
  // { host: [rules] } saved by the page-check tools.
  function normalizeFixes(obj) {
    const out = {};
    if (!obj || typeof obj !== "object") return out;
    for (const host in obj) {
      if (!/^[a-z0-9.-]{1,253}$/i.test(host)) continue;
      const list = normalizeRules(obj[host], 300);
      if (list.length) out[host] = list;
    }
    return out;
  }
  // A downloaded rule pack: { sfccThemerRules: 1, version, rules: [...] }.
  // Where BM keeps the things our tools need (labs/lib.js, BM_PARTS), corrected
  // by the user or by the rule pack: { name: selector }. Selectors only.
  function normalizeParts(p) {
    const out = {};
    if (!p || typeof p !== "object") return out;
    Object.keys(p).slice(0, 60).forEach((k) => {
      const s = /^[a-z]+(\.[a-z]+)?$/i.test(k) && !(k in {}) ? safeSelector(p[k]) : null;
      if (s) out[k] = s;
    });
    return out;
  }
  function normalizePack(p) {
    if (!p || typeof p !== "object" || p.sfccThemerRules !== 1) return null;
    return {
      sfccThemerRules: 1,
      version: typeof p.version === "string" ? p.version.replace(/[^\w.:-]/g, "").slice(0, 32) : "",
      rules: normalizeRules(p.rules, 500),
      parts: normalizeParts(p.parts),
      fetchedAt: Number.isFinite(p.fetchedAt) ? p.fetchedAt : 0,
      missing: !!p.missing   // checked, but nothing is published yet
    };
  }
  // Rules -> CSS for the current mode. Each rule is its own block, wrapped in
  // :is() (a selector the browser can't parse only disables itself) plus an
  // id-level bump (:not(#sfcc-fix)) so a fix wins over the theme's own rules.
  function buildRulesCSS(rules, t) {
    if (!rules || !rules.length) return "";
    const T = themeTokens(t), mode = T.dark ? "dark" : "light";
    let css = "";
    rules.forEach((r0) => {
      const r = normalizeRule(r0);
      if (!r || (r.m !== "both" && r.m !== mode)) return;
      css += `:is(${r.s}):not(#sfcc-fix){${RULE_PROPS[r.p]}:${T.tok[r.v]}!important;}\n`;
    });
    return css;
  }

  // Smooth page changes. BM reloads the whole page on every click, so:
  //  - @view-transition lets Chrome cross-fade from the old page to the new one
  //    (both pages opt in, since this CSS is on every themed page). Old and new
  //    share one duration and easing: the UA blends them with plus-lighter, so
  //    their opacities always add up to 1 and the page never shows through;
  //  - BM's first frame is empty (<ccbm class="is-loading"> stays hidden until
  //    its navigation module loads), so the fade starts PAUSED on the old page;
  //    the content script sets html[data-sfcc-nav=go] once BM shows the new page
  //    (or after a hard timeout), and only then does the cross-fade run;
  //  - #sfcc-themer-progress is a thin bar the content script shows at the top
  //    while BM prepares the next page.
  // Reduced-motion users get an instant swap, still held until the page shows.
  // Every transition rule is !important: BM 26.x ships its own
  // `::view-transition-old(root),::view-transition-new(root){animation:none}`
  // (slds-ldsbm.css), and our early boot <style> sits before BM's stylesheets,
  // so BM's rule won whenever the new page painted before our settings loaded.
  // No animation = no hold = a blank page while BM is still loading.
  // plain: BM keeps its own (light) look, so the bar only has to show on it.
  function buildNavCSS(t, plain) {
    t = inMode(t);
    const T = themeTokens(t);
    const s = t.sections && t.sections.header;
    const bar = plain ? ensureContrast(t.accent, ["#ffffff"], 3)
      : s && s.on ? readable(s.color)
      : t.headerGradient ? readableOnGradient(t.gradFrom, t.gradTo)
      : (T.dark ? T.link : ensureContrast(t.accent, ["#ffffff"], 3));
    const VT = "::view-transition-group(root),::view-transition-old(root),::view-transition-new(root)";
    const GO = VT.split(",").map((p) => "html[data-sfcc-nav=go]" + p).join(",");
    return `
@view-transition{navigation:auto;}
::view-transition-group(root){animation-duration:.24s!important;}
::view-transition-old(root){animation:.24s ease-in-out both sfcc-nav-out!important;}
::view-transition-new(root){animation:.24s ease-in-out both sfcc-nav-in!important;}
${VT}{animation-play-state:paused!important;}
${GO}{animation-play-state:running!important;}
@keyframes sfcc-nav-out{to{opacity:0;}}
@keyframes sfcc-nav-in{from{opacity:0;}}
#sfcc-themer-progress{position:fixed;top:0;left:0;right:0;height:3px;z-index:2147483646;pointer-events:none;
  background:${bar};box-shadow:0 0 6px ${bar};transform-origin:0 50%;transform:scaleX(0);opacity:.9;
  animation:sfcc-nav-bar 10s cubic-bezier(.08,.8,.2,1) forwards;}
#sfcc-themer-progress.done{animation:none;transform:scaleX(1);opacity:0;transition:opacity .3s;}
@keyframes sfcc-nav-bar{0%{transform:scaleX(0);}8%{transform:scaleX(.3);}100%{transform:scaleX(.94);}}
@media (prefers-reduced-motion:reduce){
  ::view-transition-group(root){animation:none!important;}
  ::view-transition-old(root),::view-transition-new(root){animation-duration:.01s!important;}
  #sfcc-themer-progress{animation:none;transform:scaleX(.6);}
}
`;
  }

  // Build CSS for the modern LDS Business Manager (ccbm / slds-*).
  function buildModernCSS(t) {
    t = inMode(t);
    const T = themeTokens(t);
    const dark = T.dark;
    const a = t.accent;
    const sc = T.sc;
    const scope = "html, :root, ccbm, .ldsbm, body";
    const B = "!important";
    let css = "";

    const bg = T.bg, bg2 = T.bg2, bg3 = T.bg3, cont1 = T.cont1;
    const linkColor = T.link, linkHover = T.linkHover, focusRing = T.focus;
    // Brand button: text picked by contrast; hover moves AWAY from the text colour
    // (an absolute scale step made some hovers lighter or invisible).
    const btnFg = readable(a);
    let btnHover = shade(a, -7);
    if (contrast(btnFg, btnHover) < 4.5) btnHover = shade(a, 7);

    // ---- accent tokens ----
    css += `${scope}{
      --palette-blue-10:${sc[10]}${B};--palette-blue-15:${sc[15]}${B};--palette-blue-20:${sc[20]}${B};
      --palette-blue-30:${sc[30]}${B};--palette-blue-40:${sc[40]}${B};--palette-blue-50:${a}${B};
      --palette-blue-60:${sc[60]}${B};--palette-blue-65:${sc[65]}${B};--palette-blue-70:${sc[70]}${B};
      --palette-blue-80:${sc[80]}${B};--palette-blue-90:${sc[90]}${B};--palette-blue-95:${sc[95]}${B};
      --slds-g-color-brand-base-10:${sc[10]}${B};--slds-g-color-brand-base-15:${sc[15]}${B};
      --slds-g-color-brand-base-20:${sc[20]}${B};--slds-g-color-brand-base-30:${sc[30]}${B};
      --slds-g-color-brand-base-40:${sc[40]}${B};--slds-g-color-brand-base-50:${a}${B};
      --slds-g-color-brand-base-60:${sc[60]}${B};--slds-g-color-brand-base-70:${sc[70]}${B};
      --slds-g-color-brand-base-80:${sc[80]}${B};--slds-g-color-brand-base-90:${sc[90]}${B};
      --slds-g-color-brand-base-95:${sc[95]}${B};
      --slds-g-color-brand-base-45:${sc[40]}${B};--slds-g-color-brand-base-55:${sc[60]}${B};
      --slds-g-color-brand-base-65:${sc[65]}${B};
      --slds-g-color-accent-1:${linkColor}${B};--slds-g-color-accent-2:${dark ? sc[65] : sc[40]}${B};
      --slds-g-color-accent-3:${dark ? sc[60] : sc[30]}${B};
      --slds-g-color-accent-container-1:${cont1}${B};
      --slds-g-color-accent-container-2:${dark ? mixHex(a, bg2, 0.86) : sc[90]}${B};
      --slds-g-color-accent-container-3:${dark ? sc[80] : sc[30]}${B};
      --slds-g-color-on-accent-3:${readable(dark ? sc[80] : sc[30])}${B};
      --slds-g-color-border-accent-1:${dark ? sc[60] : a}${B};
      --slds-g-color-border-accent-2:${dark ? sc[70] : sc[40]}${B};
      --slds-g-color-border-accent-3:${dark ? sc[80] : sc[30]}${B};
      --slds-g-link-color:${linkColor}${B};
      --slds-g-link-color-hover:${linkHover}${B};
      --slds-g-color-border-brand-1:${a}${B};
      --sds-c-button-brand-color-background:${a}${B};
    }`;

    // ---- element-level accent fallbacks ----
    css += `
      ccbm a:not([class*="slds-button"]), .ldsbm a:not([class*="slds-button"]){color:${linkColor}${B};}
      ccbm a:hover:not([class*="slds-button"]){color:${linkHover}${B};}
      /* "Demandware With Ease" smart search: its results panel sits inside the
         header bar, so a light header text colour would be inherited onto its
         white panel */
      ccbm .action-search .dropdown,ccbm .action-search .dw-search-option{color:#181818${B};}
      ccbm .slds-button_brand,ccbm .slds-button--brand,ccbm button.slds-button_brand{
        background-color:${a}${B};border-color:${a}${B};color:${btnFg}${B};}
      ccbm .slds-button_brand:hover,ccbm .slds-button--brand:hover{
        background-color:${btnHover}${B};border-color:${btnHover}${B};color:${btnFg}${B};}
      ccbm .slds-button_outline-brand{color:${linkColor}${B};border-color:${focusRing}${B};}
      ccbm .slds-checkbox [type=checkbox]:checked+.slds-checkbox_faux,
      ccbm .slds-checkbox__label .slds-checkbox_faux{border-color:${a}${B};}
      ccbm .slds-checkbox [type=checkbox]:checked+.slds-checkbox_faux{background-color:${a}${B};}
      ccbm .slds-radio [type=radio]:checked+.slds-radio_faux{border-color:${a}${B};}
      ccbm .slds-is-active,ccbm .slds-is-selected:not(tr),ccbm .slds-tabs_default__item.slds-is-active a{
        color:${linkColor}${B};border-color:${a}${B};}
      ccbm .slds-tabs_default__item.slds-is-active{box-shadow:inset 0 -2px 0 ${a}${B};}
      ccbm :focus{outline-color:${focusRing}${B};}
      ccbm .slds-spinner__dot-a,ccbm .slds-spinner__dot-b{background-color:${a}${B};}
      ccbm progress::-webkit-progress-value{background-color:${a}${B};}
    `;

    // Header icon buttons (favourites star, its dropdown, help, etc.) ship with
    // their own white background. On a coloured/dark header that makes them look
    // like blank white blobs — force them transparent so the icon shows.
    css += `.ldsbm-bg-surface-container-3:has(.slds-global-header__item) .slds-button_icon,
      .ldsbm-bg-surface-container-3:has(.slds-global-header__item) button.slds-button_icon,
      .ldsbm-bg-surface-container-3:has(.slds-global-header__item) .slds-button_icon-border-filled{
        background-color:transparent${B};border-color:transparent${B};box-shadow:none${B};}`;


    // ---- corner radius ----
    if (t.radius != null) {
      const r = t.radius + "px";
      // badges/pills keep SLDS's pill shape; buttons inside a button group keep
      // their square inner edges
      css += `ccbm .slds-button:not(:is(.slds-button-group,.slds-button-group-list) .slds-button),
        ccbm .slds-card,ccbm .slds-box,ccbm .slds-input,ccbm .slds-select,
        ccbm .slds-combobox__input,ccbm .slds-modal__container,
        ccbm .slds-dropdown,ccbm .slds-popover,ccbm .slds-textarea{border-radius:${r}${B};}`;
    }

    // ---- header gradient ----
    if (t.headerGradient) {
      const g = `linear-gradient(${t.gradAngle == null ? 100 : t.gradAngle}deg, ${t.gradFrom} 0%, ${t.gradTo} 100%)`;
      // Readable text/icon color over the gradient (worst point along it).
      const onGrad = readableOnGradient(t.gradFrom, t.gradTo);
      // The visible top bar is the surface-container-3 wrapper that HOLDS the
      // global header items. Paint the gradient there; keep inner header layers
      // transparent so it shows through once (no double-paint).
      const bar = `.ldsbm-bg-surface-container-3:has(.slds-global-header__item)`;
      css += `
        ${bar}{background:${g}${B};box-shadow:0 1px 8px rgba(0,0,0,.22)${B};}
        .slds-global-header,.slds-global-header__container,ccbm .slds-global-header{
          background:${g}${B};border-bottom:none${B};}
        ${bar},${inBar(bar, ["a", "button:not(.slds-button_brand)", ".slds-icon", "svg", ".slds-text-title", "h1"])}{
          color:${onGrad}${B};fill:${onGrad}${B};}
        ${bar} .slds-icon-waffle span,${bar} .slds-icon-waffle__lines{background-color:${onGrad}${B};}
        ${barInputs(bar, dark, bg)}
      `;
    }

    // ---- page wash (subtle gradient behind content) ----
    if (t.pageWash) {
      css += `ccbm .slds-brand-band,ccbm .ldsbm-content,ccbm [class*="brand-band"]{
        background-image:linear-gradient(160deg, ${t.gradFrom}14 0%, ${t.gradTo}14 100%)${B};}`;
    }

    // Pin light mode explicitly: if BM ever opts into `color-scheme: light dark`,
    // its light-dark() token pairs would otherwise flip under a light theme.
    if (!dark) css += `${scope}{color-scheme:light${B};}`;

    // ---- light surface tint ----
    if (!dark && t.surfaceTint) {
      css += `${scope}{
        --ldsbm-shade-background-color:${t.surfaceTint}${B};
        --ldsbm-primary-background-color:#ffffff${B};
        --slds-g-color-surface-2:${t.surfaceTint}${B};
        --slds-g-color-surface-3:${t.surfaceTint}${B};
      }
      ccbm .slds-brand-band:not([style*="linear-gradient"]),ccbm .ldsbm-content{background-color:${t.surfaceTint}${B};}`;
    }

    // ---- DARK MODE ----
    if (dark) {
      // bg (page), bg2 (cards), bg3 (hover) are declared at the top
      const bg0 = T.bg0;   // inputs / rail (darker)
      const border = T.border;
      const fg = "#e8e8ea";
      const fgMut = "#a9a9b2";
      // form fields need a visible edge (~3:1 against their fill)
      const inputBorder = mixHex(fgMut, bg2, 0.5);
      css += `${scope}{color-scheme:dark${B};
        --ldsbm-primary-background-color:${bg}${B};
        --ldsbm-global-header-background-color:${bg0}${B};
        --ldsbm-shade-background-color:${bg0}${B};
        /* BM 26.x: surface-1 / container-1 = cards (#fff in light), surface-2 /
           container-2 = page (#f3f3f3), surface-3 / container-3 = raised */
        --slds-g-color-surface-1:${bg2}${B};--slds-g-color-surface-2:${bg}${B};--slds-g-color-surface-3:${bg3}${B};
        --slds-g-color-surface-container-1:${bg2}${B};--slds-g-color-surface-container-2:${bg}${B};
        --slds-g-color-surface-container-3:${bg3}${B};
        --slds-g-color-on-surface-1:${fg}${B};--slds-g-color-on-surface-2:${fgMut}${B};
        --slds-g-color-on-surface-3:${fgMut}${B};
        --slds-g-color-border-1:${border}${B};--slds-g-color-border-2:${border}${B};
        --neutral-base-100:${bg}${B};--neutral-base-95:${bg2}${B};--neutral-base-90:${border}${B};
        --palette-neutral-100:${bg}${B};--palette-neutral-95:${bg2}${B};--palette-neutral-90:${border}${B};
        /* SLDS 2 ships light-dark() pairs for these. color-scheme:dark would resolve
           them to Salesforce's own near-black (#000/#020202/#181818) instead of the
           theme's dark base — pin them to the theme surfaces. */
        --slds-g-color-neutral-base-100:${bg2}${B};--slds-g-color-neutral-base-95:${bg}${B};
        --slds-g-color-neutral-base-90:${bg3}${B};--slds-g-color-neutral-base-80:${border}${B};
        --slds-g-color-palette-neutral-100:${bg2}${B};--slds-g-color-palette-neutral-95:${bg}${B};
        --slds-g-color-palette-neutral-90:${bg3}${B};--slds-g-color-palette-neutral-80:${border}${B};
        --slds-g-color-brand-base-100:${bg2}${B};
        --p-slds-grid-bg:${bg2}${B};
        --sds-c-button-neutral-color-border:${border}${B};
        --sds-c-card-color-border:${border}${B};
        /* hover/active surfaces SLDS leaves light (#f3f3f3 listbox options, #cde8fe
           focused menu items, #fafaf9 neutral buttons) — under light text they read
           as white-on-white */
        --sds-c-button-neutral-color-background-hover:${bg3}${B};
        --slds-c-listbox-item-color-background-hover:${bg3}${B};
        --slds-s-menu-item-color-background-hover:${bg3}${B};
        --slds-s-menu-item-color-background-active:${bg3}${B};
      }
      html,body,ccbm,.ldsbm{background-color:${bg}${B};color:${fg}${B};}
      ccbm .slds-brand-band,ccbm .ldsbm-content,ccbm main,ccbm [role=main]{background-color:${bg}${B};}
      ccbm .slds-card,ccbm article.slds-card,ccbm .slds-box,ccbm .slds-tile,ccbm .slds-modal__container,
      ccbm .slds-modal__content,ccbm .slds-popover,ccbm .slds-dropdown,ccbm .slds-panel,ccbm .slds-docked-composer{
        background-color:${bg2}${B};color:${fg}${B};border-color:${border}${B};}
      /* same hierarchy as stock light SLDS: card/page/modal headers share the card
         colour, table headers and modal footers sit one step down (page colour) */
      ccbm .slds-card__header{background-color:transparent${B};color:${fg}${B};border-color:${border}${B};}
      ccbm .slds-modal__header,ccbm .slds-page-header{background-color:${bg2}${B};color:${fg}${B};border-color:${border}${B};}
      ccbm .slds-modal__footer{background-color:${bg}${B};color:${fg}${B};border-color:${border}${B};}
      ccbm input,ccbm textarea,ccbm select,ccbm .slds-input,ccbm .slds-select,ccbm .slds-textarea,
      ccbm .slds-combobox__input,ccbm .slds-input__field{
        background-color:${bg0}${B};color:${fg}${B};border-color:${inputBorder}${B};}
      ccbm ::placeholder{color:${fgMut}${B};}
      ccbm table,ccbm .slds-table{background-color:${bg2}${B};color:${fg}${B};}
      ccbm .slds-table thead th,ccbm .slds-table th,ccbm thead{background-color:${bg}${B};color:${fgMut}${B};border-color:${border}${B};}
      ccbm .slds-table td,ccbm .slds-table tr,ccbm td,ccbm tr{border-color:${border}${B};}
      /* hover/stripes only on rows that hold data, not legacy layout rows that wrap
         a whole nested table */
      ccbm .slds-table tbody tr:hover,ccbm tr:hover:not(:has(table)){background-color:${bg3}${B};}
      ccbm .slds-table_striped tbody tr:nth-of-type(even):not(:hover),ccbm tr:nth-of-type(even):not(:hover,:has(table)){background-color:${shade(bg2, 2)}${B};}
      ccbm h1,ccbm h2,ccbm h3,ccbm h4,ccbm h5,ccbm label,ccbm legend,ccbm .slds-form-element__label,
      ccbm .slds-text-heading_large,ccbm .slds-text-heading_medium,ccbm .slds-text-heading_small,
      ccbm .slds-page-header__title{color:${fg}${B};}
      ccbm .slds-text-color_weak,ccbm .slds-text-color_default,ccbm .slds-text-body_small,
      ccbm .slds-form-element__help,ccbm small{color:${fgMut}${B};}
      ccbm hr,ccbm .slds-has-divider_bottom,ccbm .slds-border_bottom,ccbm .slds-border_top{border-color:${border}${B};}
      ccbm .slds-scrollable,ccbm .slds-scrollable_y{scrollbar-color:${shade(bg,20)} ${bg};}
      ccbm code,ccbm pre,ccbm .slds-code{background-color:${bg0}${B};color:${linkColor}${B};border-color:${border}${B};}
      ccbm .slds-badge{background-color:${bg3}${B};color:${fg}${B};}
      ccbm .cc-utility-bar{background-color:${bg0}${B};}
      ${inBar("ccbm .cc-utility-bar", ["a", ".cc-utility-bar__action", ".slds-icon", "svg"])}{color:${fgMut}${B};fill:${fgMut}${B};}
      ccbm .cc-utility-bar__action_active{background-color:${bg3}${B};color:${fg}${B};}
      ccbm .uda-leftside{background-color:${bg}${B};}
      ccbm .uda-leftside a,ccbm .uda-leftside span,ccbm .uda-leftside label,ccbm .uda-leftside .slds-tree__item{color:${fg}${B};}
      ccbm .uda-leftside a:hover{background-color:${bg2}${B};}
      ccbm .slds-button_neutral,ccbm .slds-button--neutral,ccbm .slds-button_icon-border,ccbm .action-element{
        background-color:${bg2}${B};border-color:${border}${B};color:${fg}${B};}
      ccbm .slds-button_neutral:disabled,ccbm .slds-button--neutral:disabled,ccbm .slds-button[disabled],
      ccbm .slds-button.slds-is-disabled,ccbm .action-element:disabled{color:${mixHex(fgMut, bg2, 0.45)}${B};background-color:${bg2}${B};}
      ccbm .slds-button_neutral:hover:not(:disabled),ccbm .slds-button--neutral:hover:not(:disabled){background-color:${bg3}${B};}
      /* legacy "cosmos" BM chrome (older screens: jobs, import/export, etc.) */
      ccbm .bm-screen-header,ccbm .dwScreenHeader,ccbm .dw-screen-header{background-color:${bg0}${B};border-color:${border}${B};}
      ccbm .screenTitle,ccbm .bm-screen-header .screenTitle,ccbm .dwScreenTitle,ccbm .screen-title{color:${fg}${B};}
      ccbm .dw-nc-button-link,ccbm .filter-button,ccbm .dw-nc-panel-title,ccbm .dwTableHeader,
      ccbm .dw-table-header,ccbm .table-header,ccbm .e_table_header,ccbm .dwSectionHeader,
      ccbm .section-header,ccbm .group-header,ccbm .dwform-label,ccbm .dw-nc-label{color:${fg}${B};}
      ccbm .dwform,ccbm .dw-nc-panel,ccbm .dwTable,ccbm .infobox,ccbm .dw-nc-table{background-color:${bg2}${B};color:${fg}${B};}
      ccbm .slds-section__title,ccbm .slds-section__title-action,ccbm .slds-section__content,
      ccbm fieldset > legend,ccbm .slds-text-title_caps,ccbm .slds-text-title{color:${fg}${B};}
      ccbm .slds-section__title,ccbm .slds-section__title-action{background-color:transparent${B};}
      /* legacy BM form/detail tables (My Profile, Site Prefs, job detail, attributes …):
         the light section-header bands and white tables/buttons that recur everywhere */
      ccbm .table_header,ccbm td.table_header,ccbm th.table_header,ccbm .tableheader,
      ccbm th.tableheader,ccbm .tabledata_title,ccbm .list_title{
        background-color:${bg}${B};color:${fg}${B};}
      /* page title + description (doubled class beats SFCC's own !important colour) */
      ccbm .table_title.table_title{background-color:transparent${B};color:${fg}${B};}
      ccbm .table_title.table_title *{color:${fg}${B};}
      ccbm .table_title_description.table_title_description,
      ccbm .table_title_description.table_title_description *{color:${fgMut}${B};}
      ccbm table.aldi,ccbm .aldi,ccbm [class*="table_detail"],ccbm .tabledata,ccbm .w.e.s,ccbm .mriched{
        background-color:${bg2}${B};color:${fg}${B};}
      ccbm td,ccbm .tabledata_odd,ccbm .tabledata_even,ccbm .rowodd,ccbm .roweven{color:${fg}${B};}
      ccbm .tabledata_even,ccbm .roweven{background-color:${shade(bg2, 2)}${B};}
      /* tiny monochrome UI glyphs in legacy action columns (sort arrows, view/status
         icons) are dark PNGs — invert so they stay visible on dark cells. Scoped to
         centre-aligned action cells to avoid touching product thumbnails. */
      ccbm td[class*="table_detail"][class*="center"] img,ccbm td[class*="table_header"][class*="center"] img,
      ccbm .sortingButtons img,ccbm .dw-nc-sorting img{filter:invert(0.85) brightness(1.25)${B};}
      ccbm .button,ccbm input.button,ccbm button.button,ccbm .buttonstyle,ccbm input[type=button],
      ccbm input[type=submit]{background-color:${bg2}${B};color:${fg}${B};border-color:${border}${B};}
      ccbm .button:hover,ccbm input.button:hover,ccbm button.button:hover{background-color:${bg3}${B};}
      /* legacy border helpers (.n/.e/.s/.w = north/east/south/west), info boxes,
         tab strips, pagers: SFCC hard-codes #ccc/#dadada borders on these */
      ccbm .n,ccbm .e,ccbm .s,ccbm .w,ccbm .infobox,ccbm .infobox_locale,ccbm .confirm_box,
      ccbm [class*="table_tabs"],ccbm .dwClassic :is(.table_tabs_en_background,.table_tabs_dis_background,.bm-tab,.bm-tab-space),
      ccbm .pagecursorbtn,ccbm .ldsbm-right-sidebar,
      ccbm .bm-context-fields .fields,ccbm .dw-quickview,
      ccbm .dw-grid-container,ccbm .dw-grid-container :is(table,thead,tr,th,td){border-color:${border}${B};}
      /* legacy tab strip (order detail, product, customer …): SFCC paints the hovered
         tab #eee and the active label #00629b, both unreadable on dark */
      ccbm .dwClassic :is(.bm-tab > a,.table_tabs_dis):hover{background-color:${bg3}${B};color:${linkHover}${B};}
      ccbm .dwClassic :is(.bm-tab-active,.table_tabs_en_background),
      ccbm .dwClassic :is(.bm-tab-active,.table_tabs_en_background) a{color:${fg}${B};}
      ccbm .dwClassic :is(.bm-tab-active,.table_tabs_en_background){background-color:transparent${B};}
      ccbm .dwClassic :is(.table_tabs_en_background2,.table_tabs_dis_background2){background-color:${bg3}${B};color:${fg}${B};}
      ccbm .cc-utility-bar__action_active:hover{color:${fg}${B};}
      /* "Demandware With Ease" smart search (Alt+S): white results panel → dark */
      ccbm .action-search .dropdown{background-color:${bg2}${B};border-color:${border}${B};color:${fg}${B};
        box-shadow:0 10px 28px rgba(0,0,0,.45)${B};}
      ccbm .action-search .dropdown :is(.search-results-container,.site-prefs-results-container) a,
      ccbm .action-search .dropdown .custom-preference-link{color:${fg}${B};}
      ccbm .action-search .dropdown sup,ccbm .action-search .additional-search--item--hint{color:${fgMut}${B};}
      ccbm .action-search .dropdown :is(.bm-section-label,.bm-menu-head a,.custom-preference-group,
        .custom-preference-group .custom-preference-link),ccbm .action-search .additional-search--item--label{color:${linkColor}${B};}
      ccbm .action-search .additional-search{background-color:${bg2}${B};border-color:${border}${B};}
      ccbm .action-search .additional-search--item:is(.selected,:hover){background-color:${bg3}${B};}
      ccbm .action-search .dropdown .link-header .bm-nav-icon{fill:${fgMut}${B};}
      ccbm .action-search .dw-search-option{background-color:${bg3}${B};color:${fg}${B};}
      ccbm .action-search .dropdown ::-webkit-scrollbar,ccbm .action-search .dropdown ::-webkit-scrollbar-track{background-color:${bg2}${B};}
      ccbm .action-search .dropdown ::-webkit-scrollbar-thumb{background-color:${shade(bg2, 20)}${B};border-color:${bg2}${B};}
      /* inline white spacer borders / white cell backgrounds in legacy markup */
      ccbm [style*="solid white" i],ccbm [style*="solid #fff" i]{border-color:transparent${B};}
      ccbm [bgcolor="#ffffff" i],ccbm [bgcolor="#fff" i],ccbm [bgcolor="white" i]{background-color:${bg2}${B};}
      /* "dw" component grids (Campaigns, Site Preferences, Jobs …): header labels
         and the white row/pager buttons */
      ccbm .dw-grid-header,ccbm .dw-grid-header .dw-grid-column-inner,ccbm .dw-grid-header a{color:${fgMut}${B};}
      ccbm .dw-button:not(.dw-primary){background-color:${bg2}${B};border-color:${border}${B};color:${fg}${B};}
      ccbm .dw-button:not(.dw-primary):hover:not(:disabled){background-color:${bg3}${B};}
      ccbm .dw-button.dw-primary{border-color:${a}${B};}
      ccbm .dw-grid .dw-head,ccbm .dw-quickview-trigger-click .dw-quickview{background-color:${bg2}${B};color:${fg}${B};}
      ccbm .dw-quickview .dw-label{color:${fg}${B};}
      ccbm .dw-search .dw-add-filter .dw-quickview{background-color:transparent${B};}
      ccbm .dw-button:disabled,ccbm .dw-button[disabled]{color:${fgMut}${B};opacity:.6;}
      /* hard-coded status colours that are too dark on a dark surface */
      ccbm .enabled-no,ccbm .job-invalid,ccbm .ldsbm-color-error,ccbm .slds-text-color_error{color:#fe8a7c${B};}
      ccbm .ldsbm-color-warning{color:#fcc003${B};}
      ccbm .switch_link{color:${linkHover}${B};}
      /* BM tints the content frame per instance type (light green on Development);
         that light frame would surround every dark card */
      ccbm .ldsbm-content--with-sidebar{background-color:${bg}${B};}
      ccbm .dwClassic .library-breadcrumb,ccbm #bm-breadcrumb{color:${fgMut}${B};}
      /* overview screens (Orders, …): SFCC forces #181818 !important on the title */
      ccbm .dwClassic .overview_title.overview_title{color:${fg}${B};}
      ccbm .overview_title_description,ccbm .overview_title_description :not(a){color:${fgMut}${B};}
      /* their tiles stand on a white block */
      ccbm .slds-region{background-color:transparent${B};}
      ccbm .dwClassic .switch_link:is(:link,:visited){background-color:${bg3}${B};}
      /* legacy pager ("Show 50 | 100", page numbers) */
      ccbm .dwClassic button.pagecursorbtn,ccbm button.pagecursorbtn{background-color:${bg2}${B};border-color:${border}${B};}
      ccbm .dwClassic button.pagecursorbtn:hover:not(:disabled){background-color:${bg3}${B};}
      ccbm .dwClassic .pagecursoritem b{border-color:${border}${B};}
      /* Ext JS 3 panels, grids and trees (Content Slots, …): white panels with
         light gradient images. Menus and lists open directly in <body>. */
      ccbm :is(.x-panel-body,.x-grid3,.x-tab-panel-body,.x-window-body){background-color:${bg2}${B};color:${fg}${B};border-color:${border}${B};}
      ccbm :is(.x-panel-header,.x-toolbar,.x-panel-footer,.x-grid3-header,.x-tree-headers,.x-tab-panel-header),
      ccbm .x-grid3-header :is(.x-grid3-hd-row,.x-grid3-hd-row td){background:${bg3} none${B};color:${fg}${B};border-color:${border}${B};}
      ccbm :is(.x-panel-header-text,.x-grid3-hd-inner,.x-tree-hd-text){color:${fg}${B};}
      ccbm .x-grid3-row{background:transparent none${B};border-color:${border}${B};}
      ccbm .x-panel.x-tree{background-color:${bg2}${B};}ccbm :is(.x-tree-node-el,.x-tree-hd){border-color:${border}${B};}
      ccbm :is(.x-grid3-row-over,.x-tree-node-over){background:${bg3} none${B};}
      ccbm :is(.x-grid3-row-selected,.x-tree-selected){background:${cont1} none${B};}
      ccbm :is(.x-grid3-cell-inner,.x-tree-node a span,.x-tree-node-el){color:${fg}${B};}
      ccbm :is(.x-grid-empty,.x-toolbar .xtb-text){color:${fgMut}${B};}
      /* (.x-btn repeated to outrank BM's own three-class !important rules) */
      ccbm .x-btn.x-btn.x-btn :is(.x-btn-left,.x-btn-center,.x-btn-right){background:${bg2} none${B};color:${fg}${B};}
      ccbm .x-btn.x-btn.x-btn .x-btn-center button{color:${fg}${B};}
      ccbm .x-form-text.x-form-field{background:${bg0} none${B};color:${fg}${B};border-color:${inputBorder}${B};}
      body > :is(.x-menu,.x-combo-list,.x-window,.x-tip){background:${bg2} none${B};color:${fg}${B};border-color:${border}${B};}
      body > :is(.x-menu,.x-combo-list) :is(.x-menu-list,.x-menu-item,.x-combo-list-inner,.x-combo-list-item){background:transparent none${B};color:${fg}${B};border-color:transparent${B};}
      body > .x-menu .x-menu-item-active,body > .x-combo-list .x-combo-selected{background:${bg3} none${B};}
      /* Page Designer (Angular): component names in the editor's Page Structure */
      .page-structure-tree .component-wrapper{background-color:transparent${B};}
      /* app-screen grids whose header cells have a fill of their own (site preferences) */
      ccbm .dw-grid table th{background-color:transparent${B};}
      /* …and BM draws a light line above and below the row under the mouse. The
         row's own hover colour says it already. */
      ccbm .dw-grid table tbody tr:is(:hover,:focus) > :is(td,th){box-shadow:none${B};}
      /* Page Designer (Angular) list screen */
      ccbm .list-screen__content{background-color:${bg}${B};}
      ccbm .results-v2__grid-container{border-color:${border}${B};}
      /* status banners: dark text only where the banner stays light (warning
         yellow, legacy info-box). SLDS toasts keep their own white text, and the
         "light" scoped notification becomes a raised dark panel. */
      ccbm .slds-theme_warning :is(h2,h3,p,span,a,strong),
      ccbm .info-box :is(h1,h2,h3,h4,p,span){color:#0a1f26${B};}
      ccbm .slds-scoped-notification_light{background-color:${bg3}${B};color:${fg}${B};}
      ccbm .slds-scoped-notification_light :is(h1,h2,h3,h4,h5,p,span,strong){color:${fg}${B};}
      `;
      if (!t.headerGradient) {
        // The real top bar is the surface-container-3 wrapper (no .slds-global-header
        // element exists). Force it dark and make its icons/text/logo light.
        const bar = ".ldsbm-bg-surface-container-3:has(.slds-global-header__item)";
        css += `
          ${bar}{background-color:${bg0}${B};border-bottom:1px solid ${border}${B};box-shadow:none${B};}
          ${bar},${inBar(bar, ["a", "button:not(.slds-button_brand)", ".slds-icon", "svg", ".slds-text-title", "span"])}{
            color:${fg}${B};fill:${fg}${B};}
          ${bar} .slds-listbox__option-text{color:${fg}${B};}
          ${bar} .slds-icon-waffle span,${bar} .slds-icon-waffle__lines{background-color:${fg}${B};}
          ${bar} input,${bar} .slds-combobox__input,${bar} .slds-input{color:${fg}${B};background-color:${bg}${B};border-color:${inputBorder}${B};}
          .slds-global-header,ccbm .slds-global-header{background-color:${bg0}${B};}`;
      }
    }

    // ---- per-section custom colours (appended last so they win) ----
    css += buildSectionCSS(t);

    return css;
  }

  // Individual region colour overrides. Each enabled section forces its colour
  // and an auto-contrasting text/icon colour.
  function buildSectionCSS(t) {
    t = inMode(t);
    const s = t.sections;
    if (!s) return "";
    const B = "!important";
    const bar = ".ldsbm-bg-surface-container-3:has(.slds-global-header__item)";
    let css = "";

    if (s.header && s.header.on) {
      const c = s.header.color, on = readable(c);
      css += `
        ${bar}{background:${c}${B};box-shadow:0 1px 8px rgba(0,0,0,.18)${B};}
        .slds-global-header,.slds-global-header__container,ccbm .slds-global-header{
          background:transparent${B};background-color:transparent${B};border-bottom:none${B};}
        ${bar},${inBar(bar, ["a", "button:not(.slds-button_brand)", ".slds-icon", "svg", ".slds-text-title", "h1"])}{
          color:${on}${B};fill:${on}${B};}
        ${bar} .slds-icon-waffle span,${bar} .slds-icon-waffle__lines{background-color:${on}${B};}
        ${barInputs(bar, resolveDark(t.mode), t.darkSurface || "#1b1a24")}`;
    }

    if (s.rail && s.rail.on) {
      const c = s.rail.color, on = readable(c);
      const activeBg = shade(c, on === "#ffffff" ? 9 : -9);
      css += `
        ccbm .cc-utility-bar{background-color:${c}${B};}
        ${inBar("ccbm .cc-utility-bar", ["a", ".cc-utility-bar__action", "span", ".slds-icon", "svg"])}{
          color:${on}${B};fill:${on}${B};}
        ccbm .cc-utility-bar__action_active{background-color:${activeBg}${B};color:${on}${B};}`;
    }

    if (s.menu && s.menu.on) {
      const c = s.menu.color, on = readable(c);
      const hoverBg = shade(c, on === "#ffffff" ? 7 : -7);
      css += `
        ccbm .uda-leftside{background-color:${c}${B};}
        ${inBar("ccbm .uda-leftside", ["a", "span", "label", ".slds-tree__item", ".slds-text-heading_label"])}{color:${on}${B};}
        ${inBar("ccbm .uda-leftside", [".slds-icon", "svg"])}{fill:${on}${B};}
        ${inBar("ccbm .uda-leftside", ["a:hover"])}{background-color:${hoverBg}${B};}`;
    }

    if (s.content && s.content.on) {
      const c = s.content.color, on = readable(c);
      css += `
        ccbm .slds-brand-band,ccbm .ldsbm-content,ccbm [class*="brand-band"]{
          background-color:${c}${B};background-image:none${B};}`;
      if (on === "#ffffff") {
        css += `ccbm .slds-brand-band,ccbm .ldsbm-content{color:${on}${B};}`;
      }
    }

    if (s.card && s.card.on) {
      const c = s.card.color, on = readable(c);
      const bord = shade(c, on === "#ffffff" ? 14 : -12);
      css += `
        ccbm .slds-card,ccbm article.slds-card,ccbm .slds-box,ccbm .slds-tile,
        ccbm .slds-modal__content,ccbm .slds-modal__header,ccbm .slds-modal__footer{
          background-color:${c}${B};color:${on}${B};border-color:${bord}${B};}
        ccbm .slds-card :is(h1,h2,h3,h4,h5,label,legend,p,strong,dt,dd,td,th){color:${on}${B};}
        ccbm .slds-card a:not(.slds-button){color:${ensureContrast(themeTokens(t).link, c, 4.5)}${B};}
        ccbm .slds-card .slds-text-color_weak{color:${ensureContrast(mixHex(on, c, 0.3), c, 4.5)}${B};}`;
    }

    if (s.button && s.button.on) {
      const c = s.button.color, on = readable(c);
      let hov = shade(c, -8);
      if (contrast(on, hov) < 4.5) hov = shade(c, 8);
      css += `
        ccbm .slds-button_brand,ccbm .slds-button--brand,ccbm button.slds-button_brand{
          background-color:${c}${B};border-color:${c}${B};color:${on}${B};}
        ccbm .slds-button_brand:hover,ccbm .slds-button--brand:hover{
          background-color:${hov}${B};border-color:${hov}${B};color:${on}${B};}`;
    }

    return css;
  }

  // Classic (legacy gray) Business Manager screens — table-based, no ccbm/slds.
  function buildClassicCSS(t) {
    t = inMode(t);
    const dark = resolveDark(t.mode);
    const a = t.accent;
    const sc = makeScale(a);
    const B = "!important";
    let css = "";
    const bg = t.darkSurface || "#1b1a24";
    const link = ensureContrast(dark ? sc[70] : a, dark ? [bg, shade(bg, 5)] : ["#ffffff", t.surfaceTint || "#ffffff"], 4.5);
    // Accent for links & primary buttons on classic screens.
    css += `
      a{color:${link}${B};}
      input[type=button],input[type=submit],button{border-color:${a}${B};}
      .button,.buttonstyle{background-color:${a}${B};color:${readable(a)}${B};border-color:${a}${B};}
    `;
    if (t.headerGradient) {
      css += `.menubar,.tophead,#header,td.menu,.pt_menu{
        background-image:linear-gradient(${t.gradAngle == null ? 100 : t.gradAngle}deg, ${t.gradFrom}, ${t.gradTo})${B};}`;
    }
    if (dark) {
      const bg0 = shade(bg, -3), bg2 = shade(bg, 5), border = shade(bg, 17), fg = "#e8e8ea", fgMut = "#a9a9b2";
      css += `html,body{background:${bg}${B};color:${fg}${B};}
        table,td,tr,th,div,fieldset{background-color:transparent${B};color:${fg}${B};border-color:${border}${B};}
        body>table,.table,.list,table.w{background-color:${bg2}${B};}
        th,.tableheader,.header,thead td{background-color:${bg0}${B};color:${fgMut}${B};}
        input,textarea,select{background-color:${bg0}${B};color:${fg}${B};border-color:${border}${B};}
        h1,h2,h3,h4,b,strong,label{color:${fg}${B};}`;
    } else if (t.surfaceTint) {
      css += `body{background-color:${t.surfaceTint}${B};}`;
    }
    return css;
  }

  // Storefront pages share the BM host on sandboxes and development / staging
  // instances: /s/<SiteID>/... and /on/demandware.store/Sites-<SiteID>-Site/...
  // (BM itself is Sites-Site). Page Designer shows one in its canvas frame.
  function isStorefrontPath(p) {
    p = String(p || "");
    return /^\/s\/[^/]+(\/|$)/.test(p) || /^\/on\/demandware\.store\/Sites-[^/]+-Site(\/|$)/i.test(p);
  }

  root.SFCCTHEMER = {
    isStorefrontPath,
    DEFAULT_SETTINGS,
    DEFAULT_THEME,
    PRESETS, OLD_PRESETS,
    PARTS,
    makeScale, shade, readable, resolveDark,
    luminance, contrast, ensureContrast, mixHex, readableOnGradient, themeTokens,
    RULE_TOKENS, safeSelector, normalizeRule, normalizeRules, normalizeFixes, normalizePack, normalizeParts, buildRulesCSS, buildNavCSS,
    buildModernCSS, buildClassicCSS, buildSectionCSS,
    clone, newId, normalizeTheme, normalizeSettings, mergeSettings, normalizeCustom, flipDark,
    themeFields, sameLook, partOf, withPart, adapted, inMode, popupColors, gradientCSS, exportConfig, importConfig,
    LAB_IDS, normalizeLabs, normalizeZones, validZone, validCssPath
  };
})(typeof window !== "undefined" ? window : this);
