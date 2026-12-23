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
    accent: "#7c3aed",
    mode: "light",
    headerGradient: true,
    gradFrom: "#7c3aed",
    gradTo: "#db2777",
    gradAngle: 100,
    surfaceTint: "#f7f5ff",
    darkSurface: "#1b1a24",
    radius: 8,
    pageWash: false,
    // Optional per-region colour overrides. Each: {on, color}. When on, that
    // region is painted with the chosen colour (text auto-contrasts), winning
    // over the preset/accent/dark logic.
    sections: {
      header:  { on: false, color: "#5b21b6" },
      rail:    { on: false, color: "#241a2e" },
      menu:    { on: false, color: "#f3effc" },
      content: { on: false, color: "#faf7ff" },
      card:    { on: false, color: "#ffffff" },
      button:  { on: false, color: "#7c3aed" }
    }
  };

  // Section definitions (order + labels) the popup uses to build its controls.
  const SECTION_DEFS = [
    { key: "header",  label: "Header bar" },
    { key: "rail",    label: "Icon rail (left)" },
    { key: "menu",    label: "Module menu" },
    { key: "content", label: "Content background" },
    { key: "card",    label: "Cards & panels" },
    { key: "button",  label: "Primary buttons" }
  ];

  // Fun presets. Each fully defines a theme.
  const PRESETS = [
    { id: "grape",     name: "Grape Soda",   accent: "#7c3aed", mode: "light", headerGradient: true, gradFrom: "#7c3aed", gradTo: "#db2777", surfaceTint: "#f7f5ff", darkSurface: "#1b1a24", radius: 8,  pageWash: false },
    { id: "sunset",    name: "Sunset",       accent: "#f97316", mode: "light", headerGradient: true, gradFrom: "#c2410c", gradTo: "#be185d", surfaceTint: "#fff0e3", darkSurface: "#241a17", radius: 10, pageWash: true  },
    { id: "ocean",     name: "Ocean",        accent: "#0e7490", mode: "light", headerGradient: true, gradFrom: "#0e7490", gradTo: "#2563eb", surfaceTint: "#e7f6f9", darkSurface: "#16232a", radius: 8,  pageWash: false },
    { id: "forest",    name: "Forest",       accent: "#047857", mode: "light", headerGradient: true, gradFrom: "#047857", gradTo: "#4d7c0f", surfaceTint: "#e8f7ee", darkSurface: "#16211c", radius: 8,  pageWash: false },
    { id: "candy",     name: "Cotton Candy", accent: "#db2777", mode: "light", headerGradient: true, gradFrom: "#f9a8d4", gradTo: "#c4b5fd", surfaceTint: "#fff5fb", darkSurface: "#251a22", radius: 14, pageWash: true  },
    { id: "mango",     name: "Mango",        accent: "#d97706", mode: "light", headerGradient: true, gradFrom: "#f59e0b", gradTo: "#ef4444", surfaceTint: "#fff2d9", darkSurface: "#241d14", radius: 8,  pageWash: false },
    { id: "midnight",  name: "Midnight",     accent: "#585bef", mode: "dark",  headerGradient: true, gradFrom: "#312e81", gradTo: "#4338ca", surfaceTint: "#f4f4ff", darkSurface: "#15151f", radius: 8,  pageWash: false },
    { id: "cyberpunk", name: "Cyberpunk",    accent: "#d41b87", mode: "dark",  headerGradient: true, gradFrom: "#7f1d97", gradTo: "#0e7490", surfaceTint: "#fdf0f8", darkSurface: "#12111a", radius: 6,  pageWash: false },
    { id: "matrix",    name: "Matrix",       accent: "#22c55e", mode: "dark",  headerGradient: true, gradFrom: "#064e3b", gradTo: "#065f46", surfaceTint: "#effaf1", darkSurface: "#0f140f", radius: 4,  pageWash: false },
    { id: "dracula",   name: "Dracula",      accent: "#bd93f9", mode: "dark",  headerGradient: true, gradFrom: "#44475a", gradTo: "#6272a4", surfaceTint: "#f6f4fe", darkSurface: "#282a36", radius: 8,  pageWash: false },
    { id: "slate",     name: "Slate Dark",   accent: "#38bdf8", mode: "dark",  headerGradient: false, gradFrom: "#1e293b", gradTo: "#334155", surfaceTint: "#eef6fc", darkSurface: "#1a1f29", radius: 8, pageWash: false },
    { id: "coffee",    name: "Coffee",       accent: "#b45309", mode: "dark",  headerGradient: true, gradFrom: "#3b2417", gradTo: "#5c3a1e", surfaceTint: "#fbf5ee", darkSurface: "#20180f", radius: 8,  pageWash: false },
    { id: "salesforce",name: "SF Classic",   accent: "#0176d3", mode: "light", headerGradient: false, gradFrom: "#0176d3", gradTo: "#032d60", surfaceTint: "#f3f3f2", darkSurface: "#16191d", radius: 4, pageWash: false },
    { id: "graphite",  name: "Graphite",     accent: "#506580", mode: "light", headerGradient: true, gradFrom: "#26272b", gradTo: "#3b3e45", surfaceTint: "#f3f4f6", darkSurface: "#1c1d20", radius: 6,  pageWash: false },
    { id: "nord",      name: "Nord",         accent: "#81a1c1", mode: "dark",  headerGradient: true, gradFrom: "#3b4252", gradTo: "#4c566a", surfaceTint: "#eceff4", darkSurface: "#2e3440", radius: 8,  pageWash: false },
    { id: "solarized", name: "Solarized",    accent: "#b58900", mode: "light", headerGradient: true, gradFrom: "#073642", gradTo: "#0b4f5e", surfaceTint: "#fdf6e3", darkSurface: "#002b36", radius: 6,  pageWash: false },
    { id: "spruce",    name: "Spruce",       accent: "#2f7570", mode: "light", headerGradient: true, gradFrom: "#24524f", gradTo: "#356d68", surfaceTint: "#eef5f3", darkSurface: "#18201f", radius: 8,  pageWash: false },
    { id: "plum",      name: "Plum",         accent: "#94508a", mode: "dark",  headerGradient: true, gradFrom: "#3e1f3b", gradTo: "#5e2d57", surfaceTint: "#faf3f8", darkSurface: "#1e171d", radius: 10, pageWash: false },
    { id: "terracotta",name: "Terracotta",   accent: "#b0503a", mode: "light", headerGradient: true, gradFrom: "#8e4030", gradTo: "#a3563f", surfaceTint: "#fbf2ec", darkSurface: "#221a17", radius: 10, pageWash: false },
    { id: "black",     name: "AMOLED Black",   accent: "#60a5fa", mode: "dark", headerGradient: true, gradFrom: "#000000", gradTo: "#16181d", surfaceTint: "#f4f5f7", darkSurface: "#000000", radius: 6,  pageWash: false },
  ];

  // v2 model: theming is opt-in PER DOMAIN. Only hosts the user adds get themed,
  // each with its own theme profile. Custom themes (incl. custom gradients) are a
  // shared library the user can apply to any domain and share with teammates.
  const DEFAULT_SETTINGS = {
    version: 2,
    enabled: true,                         // master switch
    domains: {},                           // host -> { theme, autoContrast, label, presetId, original, tz, css }
    customThemes: [],                      // [{ id, name, ...theme fields }]
    seedTheme: Object.assign({}, DEFAULT_THEME), // starting look for a newly added domain
    rulePack: false,                       // opt-in: download the project's rule pack
    smoothNav: true,                       // fade between BM pages + loading bar
    labs: { search: true, fields: true }   // tool id -> on (Tools tab); see LAB_DEFAULT_ON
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
  // and drop anything malformed.
  function normalizeTheme(t) {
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
      sections: {}
    };
    const ts = t.sections && typeof t.sections === "object" ? t.sections : {};
    for (const k in d.sections) {
      const s = ts[k] && typeof ts[k] === "object" ? ts[k] : {};
      out.sections[k] = { on: !!s.on, color: safeHex(s.color, d.sections[k].color) };
    }
    return out;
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
        seedTheme: normalizeTheme(s.seedTheme),
        rulePack: !!s.rulePack,
        smoothNav: s.smoothNav !== false,
        labs: normalizeLabs(s.labs)
      };
      const d = s.domains || {};
      for (const host in d) {
        if (!d[host] || !/^[a-z0-9.-]{1,253}$/i.test(host)) continue;
        out.domains[host] = {
          theme: normalizeTheme(d[host].theme),
          autoContrast: !!d[host].autoContrast,
          label: cleanText(d[host].label, 40),
          presetId: d[host].presetId || null,
          original: !!d[host].original,    // keep BM's own look: smooth page changes only
          tz: normalizeZones(d[host].tz),  // Labs: Clocks
          css: normalizeCssPaths(d[host].css)   // Labs: Quick preview, site id -> stylesheet path
        };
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

  /* ---------- Labs settings ---------- */
  const LAB_IDS = ["search", "clocks", "tabs", "fields", "preview", "privacy", "logs", "images", "export"];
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
      pageWash: t.pageWash, sections: clone(t.sections || DEFAULT_THEME.sections)
    };
  }

  // A CSS gradient string for preview swatches.
  function gradientCSS(t) {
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
    catch (e) { return { ok: false, error: "That doesn't look like valid themer config.", added: 0 }; }
    if (!data || !data.sfccThemer || !Array.isArray(data.customThemes))
      return { ok: false, error: "Not an SFCC BM Companion config.", added: 0 };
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
        ccbm .slds-card :is(h1,h2,h3,h4,h5,label,legend,p,strong,dt,dd,td,th){color:${on}${B};}`;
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
    PRESETS,
    SECTION_DEFS,
    makeScale, shade, readable, resolveDark,
    luminance, contrast, ensureContrast, mixHex, readableOnGradient, themeTokens,
    RULE_TOKENS, safeSelector, normalizeRule, normalizeRules, normalizeFixes, normalizePack, normalizeParts, buildRulesCSS, buildNavCSS,
    buildModernCSS, buildClassicCSS, buildSectionCSS,
    clone, newId, normalizeTheme, normalizeSettings, normalizeCustom,
    themeFields, gradientCSS, exportConfig, importConfig,
    LAB_IDS, normalizeLabs, normalizeZones, validZone, validCssPath
  };
})(typeof window !== "undefined" ? window : this);
