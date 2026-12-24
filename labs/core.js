/* SFCC BM Companion — Labs runtime. Starts and stops the tools
   (labs/*.js) on Business Managers the user has added, never on storefront
   pages. They are switched in the popup.

   Each experiment registers { id, frames: "top" | "all", start(ctx), off() }
   and start returns { update(ctx), stop(), busy() } (all optional; busy: the
   user would lose something if it stopped now); off() runs when
   the experiment isn't wanted here (also before it ever started). ctx gives:
     host, isTop, settings, dcfg (this BM's settings), dark,
     place                     { app, site, screen } from BM's path
     siteName()                the site BM's picker shows, else the site's ID
     state / setState(patch)   runtime state in chrome.storage "sfccThemerLabs"
     signal                    aborted when the experiment stops
     ui                        shared on-page UI in a closed shadow root:
                               ui.dock (bottom corner chips),
                               ui.layer (panels / dialogs), ui.css(text)
     saveDomain(fn)            change this BM's stored settings: fn(domain)
     pageCSS(id, text)         a <style> in the page itself (removed on stop)
     ready(fn)                 run once the DOM is parsed */
(function () {
  "use strict";
  const E = window.SFCCTHEMER, L = window.SFCCLABS;
  if (!E || !L || !L.lib || L.register) return;
  if (E.isStorefrontPath(location.pathname)) return;
  const RT = chrome.runtime;
  const alive = () => { try { return !!RT.id; } catch (e) { return false; } };

  const host = location.hostname;
  const isTop = window.top === window;
  const mods = [];
  const running = {};     // id -> { api, ac }
  let settings = null, state = {};

  L.register = function (m) {
    if (!m || !m.id || mods.some((x) => x.id === m.id)) return;
    mods.push(m);
    if (settings) sync();
  };

  /* ---------- shared on-page UI ---------- */
  let ui = null;
  const UI_CSS = `
    :host { all: initial; }
    .wrap { position: fixed; inset: 0; pointer-events: none; z-index: 2147483600;
      font: 12.5px/1.4 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; color: var(--fg); }
    .wrap { --bg: #ffffff; --bg2: #f3f4f6; --fg: #1d2127; --mut: #5c6570; --line: #d9dde2; --acc: #0b6bcb; --bad: #b3261e; --warn: #8a5300;
      --bg0: #f3f4f6; --on: #ffffff; --tint: rgba(11,107,203,.14);
      --shadow: 0 2px 6px rgba(16,24,40,.12), 0 8px 24px rgba(16,24,40,.12); }
    .wrap.dark { color-scheme: dark; --bg: #24262b; --bg2: #2e3136; --fg: #e7e9ec; --mut: #a4abb4; --line: #3d4148; --acc: #6aaef0; --bad: #f6a19a; --warn: #f0c070;
      --bg0: #1a1c20; --on: #0d1b2a; --tint: rgba(106,174,240,.2);
      --shadow: 0 2px 6px rgba(0,0,0,.35), 0 8px 24px rgba(0,0,0,.35); }
    .dock { position: absolute; right: var(--dock-right, 12px); left: var(--dock-left, auto); bottom: 12px; display: flex; flex-direction: row-reverse; align-items: flex-end; gap: 6px; }
    h2.sw { position: relative; }
    h2.sw > .swb.swb { display: inline-flex; align-items: center; gap: 5px; margin: 0 -7px; padding: 2px 7px; border: 0; border-radius: 6px; background: none; color: inherit; font: inherit; letter-spacing: inherit; white-space: nowrap; cursor: pointer; }
    h2.sw > .swb.swb:hover, h2.sw > .swb.swb[aria-expanded=true] { background: var(--bg2); }
    h2.sw > .swb.swb svg { width: 12px; height: 12px; fill: none; stroke: var(--mut); stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
    h2.sw > .swm { position: absolute; left: -7px; top: calc(100% + 6px); z-index: 60; display: flex; flex-direction: column; min-width: 236px; padding: 5px; background: var(--bg); border: 1px solid var(--line); border-radius: 9px; box-shadow: var(--shadow); font: 13px/18px system-ui, "Segoe UI", sans-serif; letter-spacing: 0; }
    h2.sw > .swm button.swi { display: flex; align-items: center; justify-content: space-between; gap: 22px; width: 100%; margin: 0; padding: 7px 9px; border: 0; border-radius: 6px; background: none; color: var(--fg); font: inherit; text-align: left; white-space: nowrap; cursor: pointer; }
    h2.sw > .swm button.swi:hover, h2.sw > .swm button.swi:focus-visible { background: var(--bg2); }
    h2.sw > .swm small { color: var(--mut); font-size: 11.5px; }
    h2.sw > .swm p { max-width: 240px; margin: 0; padding: 7px 9px; color: var(--warn); font-weight: 400; }
    .layer { position: absolute; inset: 0; } .layer > * { isolation: isolate; }
    .chip { pointer-events: auto; display: inline-flex; align-items: center; gap: 6px; height: 28px; padding: 0 10px;
      background: var(--bg); color: var(--fg); border: 1px solid var(--line); border-radius: 14px; box-shadow: var(--shadow);
      font: inherit; cursor: pointer; white-space: nowrap; }
    .chip:hover { background: var(--bg2); }
    .chip:focus-visible, button:focus-visible, select:focus-visible, input:focus-visible { outline: 2px solid var(--acc); outline-offset: 1px; }
    .chip .k { color: var(--mut); }
    .panel { pointer-events: auto; position: absolute; right: var(--dock-right, 12px); left: var(--dock-left, auto); bottom: 48px; width: 340px; max-height: calc(100vh - 72px); overflow: auto;
      background: var(--bg); color: var(--fg); border: 1px solid var(--line); border-radius: 10px; box-shadow: var(--shadow); padding: 12px; }
    .panel h2 { font-size: 13px; margin: 0 0 8px; display: flex; align-items: center; justify-content: space-between; }
    .x { border: 0; background: transparent; color: var(--mut); font: inherit; font-size: 16px; line-height: 1; cursor: pointer; padding: 2px 6px; border-radius: 4px; }
    .x:hover { background: var(--bg2); color: var(--fg); }
    .btn { font: inherit; padding: 5px 10px; border-radius: 6px; border: 1px solid var(--line); background: var(--bg); color: var(--fg); cursor: pointer; }
    .btn:hover { background: var(--bg2); }
    .btn.primary { background: var(--acc); border-color: var(--acc); color: var(--on); font-weight: 600; }
    .btn:disabled { opacity: .5; cursor: default; }
    .btn.primary:hover { filter: brightness(1.08); background: var(--acc); }
    .mut { color: var(--mut); }
    select, input { font: inherit; color: var(--fg); background: var(--bg); border: 1px solid var(--line); border-radius: 6px; padding: 4px 6px; }
  `;
  // Page Designer's editor has Save in the bottom right corner.
  const DOCK_CSS = "html:has(editor-screen) sfcc-labs-ui{--dock-right:auto;--dock-left:72px}";
  function getUI() {
    if (ui && ui.host.isConnected) return ui;
    const hostEl = ui ? ui.host : document.createElement("sfcc-labs-ui");
    if (!ui) {
      hostEl.setAttribute("aria-live", "off");
      const sr = hostEl.attachShadow({ mode: "closed" });
      const style = document.createElement("style");
      style.textContent = UI_CSS;
      const wrap = document.createElement("div");
      wrap.className = "wrap";
      const layer = document.createElement("div"); layer.className = "layer";
      const dock = document.createElement("div"); dock.className = "dock";
      wrap.append(layer, dock);
      sr.append(style, wrap);
      ui = {
        host: hostEl, root: sr, wrap, layer, dock,
        css(text) { const s = document.createElement("style"); s.textContent = text; sr.appendChild(s); return s; }
      };
    }
    (document.documentElement || document).appendChild(hostEl);
    pageCSS("sfcc-labs-dock", DOCK_CSS);
    return ui;
  }
  function isDark() {
    const d = settings && settings.domains[host];
    if (!d || d.original) return matchMedia("(prefers-color-scheme: dark)").matches;
    const m = d.theme && d.theme.mode;
    return m === "dark" || (m === "auto" && matchMedia("(prefers-color-scheme: dark)").matches);
  }

  // The tools wear the theme's colours, like the BM around them. Without a
  // theme ("original") the ones in UI_CSS stay.
  const COLORS = ["--bg0", "--bg", "--bg2", "--fg", "--mut", "--line", "--acc", "--on", "--tint", "--bad", "--warn"];
  function paint(u) {
    const dark = isDark(), d = settings && settings.domains[host], v = {};
    u.wrap.classList.toggle("dark", dark);
    if (d && !d.original && d.theme) {
      const T = E.themeTokens(d.theme), t = T.tok, on = [t.card, t.raised], n = parseInt(T.link.slice(1), 16);
      Object.assign(v, { "--bg0": t.page, "--bg": t.card, "--bg2": t.raised, "--fg": t.text, "--mut": E.ensureContrast(t.muted, on, 4.5), "--line": t.border, "--acc": T.link, "--on": E.readable(T.link),
        "--tint": "rgba(" + [n >> 16, n >> 8 & 255, n & 255] + "," + (dark ? ".2" : ".13") + ")", "--bad": E.ensureContrast(dark ? "#f6a19a" : "#b3261e", on, 4.5), "--warn": E.ensureContrast(dark ? "#f0c070" : "#8a5300", on, 4.5) });
    }
    COLORS.forEach((k) => { if (v[k]) u.wrap.style.setProperty(k, v[k]); else u.wrap.style.removeProperty(k); });
    return u;
  }

  // The picker above BM's menu ("Site / RefArch"). It isn't there while the
  // menu is collapsed or on classic screens: then the ID from the path has to do.
  function siteName() {
    const id = L.bmPath(location.pathname).site;
    const d = settings && settings.domains[host];
    const known = id && d && d.tz.sites.find((s) => s.id.toLowerCase() === id.toLowerCase());
    if (known) return known.name;
    const pick = document.querySelector(L.part("menu.site"));
    const lines = pick ? (pick.innerText || "").split("\n").map((x) => x.trim()).filter(Boolean) : [];
    return (lines.length === 2 && lines[1].length <= 60 ? lines[1] : "") || id;
  }

  function pageCSS(id, text) {
    let s = document.getElementById(id);
    if (!s) { s = document.createElement("style"); s.id = id; (document.head || document.documentElement).appendChild(s); }
    if (s.textContent !== text) s.textContent = text;
    return s;
  }

  /* ---------- lifecycle ---------- */
  function wanted(m) {
    if (m.frames === "top" && !isTop) return false;
    if (!settings || !settings.enabled || !settings.domains[host]) return false;
    return !!(settings.labs && settings.labs[m.id]);
  }
  function makeCtx(m, signal) {
    const dcfg = settings.domains[host];
    return {
      host, isTop, settings, dcfg, dark: isDark(), state, place: L.bmPath(location.pathname), siteName,
      setState: (patch) => setState(patch), signal,
      saveDomain: (fn) => saveDomain(fn),
      get ui() { return paint(getUI()); },
      pageCSS: (id, text) => { const s = pageCSS(id, text); signal.addEventListener("abort", () => s.remove(), { once: true }); return s; },
      ready: (fn) => { if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => { if (!signal.aborted) fn(); }, { once: true, signal }); else fn(); }
    };
  }
  function sync() {
    if (!alive()) { stopAll(); return; }
    for (const m of mods) {
      const on = wanted(m), r = running[m.id];
      if (on && !r) {
        const ac = new AbortController();
        let api = null;
        try { api = m.start(makeCtx(m, ac.signal)) || {}; } catch (e) { console.warn("[SFCC BM Companion] " + m.id, e); }
        running[m.id] = { api: api || {}, ac };
      } else if (!on && r) {
        stop(m.id);
        if (m.off) try { m.off(); } catch (e) {}
      } else if (!on && m.off) {
        try { m.off(); } catch (e) {}     // e.g. drop an early boot style
      } else if (on && r && r.api.update) {
        try { r.api.update(makeCtx(m, r.ac.signal)); } catch (e) { console.warn("[SFCC BM Companion] " + m.id, e); }
      }
    }
    if (ui) {
      paint(ui);
      const empty = !ui.dock.childElementCount && !ui.layer.childElementCount;
      if (empty && !Object.keys(running).length) ui.host.remove();
    }
  }
  function stop(id) {
    const r = running[id]; if (!r) return;
    delete running[id];
    try { r.ac.abort(); } catch (e) {}
    try { if (r.api.stop) r.api.stop(); } catch (e) {}
  }
  function stopAll() { Object.keys(running).forEach(stop); if (ui) ui.host.remove(); }

  // After a reload or an update, background.js puts the new copy into pages that
  // stayed open. The old one is still there, with its keys and panels: the new
  // one says so, and it goes. A tool with unsaved work stays until it's closed.
  const NEW = "sfcc-labs-new";
  document.dispatchEvent(new Event(NEW));
  document.addEventListener(NEW, () => {
    if (alive()) return;
    Object.keys(running).forEach((id) => { const b = running[id].api.busy; if (!b || !b()) stop(id); });
    if (ui && !Object.keys(running).length) ui.host.remove();
  });

  // Read-modify-write this BM's settings (e.g. the time zones Clocks found).
  function saveDomain(fn) {
    try {
      chrome.storage.local.get("sfccThemer", (r) => {
        const s = E.normalizeSettings(r && r.sfccThemer).settings;
        if (!s.domains[host]) return;
        fn(s.domains[host]);
        chrome.storage.local.set({ sfccThemer: s });
      });
    } catch (e) {}
  }
  function setState(patch) {
    state = Object.assign({}, state, patch);
    try { chrome.storage.local.set({ sfccThemerLabs: state }); } catch (e) {}
  }

  /* ---------- shortcuts (KEYS in lib.js) ----------
     Only while the tool is on: otherwise the key belongs to the page. */
  const hasKey = (id) => !!settings && settings.enabled && !!settings.domains[host] && (id === "dark" || !!(settings.labs && settings.labs[id]));
  function press(id) {
    if (!hasKey(id)) return;
    if (id === "dark") { flipDark(); return; }
    const r = running[id];
    if (r && r.api.ask) r.api.ask({ type: "toggle" });
  }
  /* The name in a window's top bar. It leads to the other tools that are on, without
     closing this one first. With unsaved work it stays open underneath. */
  L.title = function (id, name) {
    const h = document.createElement("h2"), others = L.EXPERIMENTS.filter((x) => x.id !== id && x.id !== "search" && L.tools && L.tools[x.id] && running[x.id] && running[x.id].api.ask);
    if (!others.length) { h.textContent = name; return h; }
    const b = document.createElement("button"); let m = null;
    h.className = "sw"; b.type = "button"; b.className = "swb"; b.title = "Go to another tool"; b.setAttribute("aria-haspopup", "menu"); b.setAttribute("aria-expanded", "false");
    b.append(name); b.insertAdjacentHTML("beforeend", '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9l7 7 7-7"/></svg>'); h.append(b);
    const shut = () => { if (m) m.remove(); m = null; b.setAttribute("aria-expanded", "false"); };
    const show = (note) => {
      shut(); m = document.createElement("div"); m.className = "swm"; m.setAttribute("role", "menu"); m.setAttribute("aria-label", "Other tools");
      if (note) { const p = document.createElement("p"); p.textContent = note; m.append(p); }
      others.forEach((x) => { const i = document.createElement("button"), k = document.createElement("small"); i.type = "button"; i.className = "swi"; i.setAttribute("role", "menuitem"); k.textContent = L.KEYS[x.id] ? L.keyText(x.id) : ""; i.append(x.name, k); i.addEventListener("click", () => go(x.id)); m.append(i); });
      h.append(m); b.setAttribute("aria-expanded", "true"); m.querySelector(".swi").focus({ preventScroll: true });
    };
    const go = (to) => {
      const me = running[id], it = running[to], box = h.closest("[role=dialog]"); if (!it) { shut(); return; }
      let stay = false; try { stay = !!(me && me.api.busy && me.api.busy()); } catch (e) {}
      shut(); if (me && !stay) me.api.ask({ type: "toggle" });
      it.api.ask({ type: "open" });
      // Both have unsaved work, and the other one is underneath.
      if (stay && box && ui && [...ui.layer.children].filter((x) => x.getClientRects().length).pop() === box) show("It's open under this window. Save or discard what you have here first.");
    };
    b.addEventListener("click", () => { if (m) shut(); else show(); });
    h.addEventListener("keydown", (e) => {
      if (!m) { if (e.key === "ArrowDown") { e.preventDefault(); e.stopPropagation(); show(); } return; }
      const l = [...m.querySelectorAll(".swi")], i = l.indexOf(e.target);
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); shut(); b.focus(); }
      else if (/^Arrow(Up|Down)$/.test(e.key)) { e.preventDefault(); e.stopPropagation(); l[(i + (e.key === "ArrowDown" ? 1 : -1) + l.length) % l.length].focus(); }
      else if (e.key === "Tab") shut();
    });
    h.addEventListener("focusout", (e) => { if (m && !h.contains(e.relatedTarget)) shut(); });
    return h;
  };
  const flipDark = () => saveDomain((x) => E.flipDark(x, matchMedia("(prefers-color-scheme: dark)").matches));
  window.addEventListener("keydown", (e) => {
    const id = L.keyFor(e);
    if (!id || !alive() || !hasKey(id)) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (isTop) press(id); else try { RT.sendMessage({ sfccKey: id }, () => void RT.lastError); } catch (x) {}    // a frame of BM: the page does it
  }, true);

  // Corrected places in BM's pages: the user's own first, then the rule pack's.
  let mine = {}, pack = {};
  const useParts = () => L.setParts(mine, settings && settings.rulePack ? pack : {});
  const packParts = (p) => { const n = E.normalizePack(p); return n ? n.parts : {}; };

  // The tools look those places up when they start, so start them again. One with
  // unsaved work first gets to finish it.
  let again = new Set(), waiting = 0;
  function restart(later) {
    clearTimeout(waiting); waiting = 0;
    if (!alive()) return;
    const n = again.size;
    again.forEach((id) => {
      const r = running[id], busy = r && r.api.busy;
      if (busy && busy()) return;
      again.delete(id); stop(id);
    });
    if (!later || again.size < n) sync();
    if (again.size) waiting = setTimeout(restart, 2000, true);
  }

  function load() {
    try {
      chrome.storage.local.get(["sfccThemer", "sfccThemerLabs", "sfccThemerParts", "sfccThemerPack"], (r) => {
        settings = E.normalizeSettings(r && r.sfccThemer).settings;
        mine = E.normalizeParts(r && r.sfccThemerParts); pack = packParts(r && r.sfccThemerPack);
        useParts();
        state = (r && r.sfccThemerLabs && typeof r.sfccThemerLabs === "object") ? r.sfccThemerLabs : {};
        sync();
      });
    } catch (e) {}
  }
  try {
    chrome.storage.onChanged.addListener((ch, area) => {
      if (area !== "local") return;
      if (!alive()) { stopAll(); return; }
      if (ch.sfccThemer) settings = E.normalizeSettings(ch.sfccThemer.newValue).settings;
      if (ch.sfccThemerLabs) state = ch.sfccThemerLabs.newValue || {};
      if (ch.sfccThemerParts) mine = E.normalizeParts(ch.sfccThemerParts.newValue);
      if (ch.sfccThemerPack) pack = packParts(ch.sfccThemerPack.newValue);
      if (useParts()) { again = new Set(Object.keys(running)); restart(); }
      else if (ch.sfccThemer || ch.sfccThemerLabs) sync();
    });
  } catch (e) {}
  // Answer the popup: which experiments run here, and what the page found.
  try {
    chrome.runtime.onMessage.addListener((msg, sender, reply) => {
      if (!msg || msg.sfccLabs !== 1 || sender.id !== RT.id) return;
      if (msg.id === "parts") {          // the popup: what's on this screen?
        if (!isTop) return;
        const count = (s) => { try { return document.querySelectorAll(s).length; } catch (e) { return -1; } };
        reply({ ok: true, found: Object.fromEntries(L.BM_PARTS.map((p) => [p.id, count(msg.try && msg.try[p.id] || L.part(p.id))])) });
        return;
      }
      if (msg.key) { if (isTop) press(msg.key); return; }
      const m = mods.find((x) => x.id === msg.id);
      const r = running[msg.id];
      if (!m || !r || !r.api.ask) { if (isTop) reply({ ok: false }); return; }
      const out = r.api.ask(msg);
      if (out && typeof out.then === "function") { out.then(reply, () => reply({ ok: false })); return true; }
      reply(out || { ok: false });
    });
  } catch (e) {}
  load();
})();
