/* SFCC BM Companion — popup: storage, the three tabs, the page that opens from
   a list, and Settings. The Theme tab and the theme editor are in
   popup-theme.js, the Tools tab in popup-labs.js. */
(function () {
  "use strict";
  const ENGINE = window.SFCCTHEMER;
  const $ = (id) => document.getElementById(id);
  const clone = ENGINE.clone;
  const BM_RE = /(^|\.)(commercecloud\.salesforce\.com|demandware\.net)$/i;
  const SVGNS = "http://www.w3.org/2000/svg";
  // Popup-only state (last tab, a theme being edited). Kept in localStorage so
  // it never touches the settings object in chrome.storage.
  const UI_KEY = "sfccThemer.popupUI";
  let ui = {};
  try { ui = JSON.parse(localStorage.getItem(UI_KEY) || "{}") || {}; } catch (e) { ui = {}; }
  // The colours of the last BM, so the popup doesn't open white and then turn dark.
  function paint(look) {
    const el = document.documentElement;
    el.dataset.mode = (look && look.mode) || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    el.toggleAttribute("data-themed", !!(look && look.vars));
    for (const k of ["--bar", "--on-bar", "--on-bar-mut", "--bar-line", "--knob", "--accent", "--accent-soft", "--fill", "--fill-hover", "--on-fill"]) {
      if (look && look.vars && look.vars[k]) el.style.setProperty(k, look.vars[k]); else el.style.removeProperty(k);
    }
  }
  paint(ui.look);
  function saveUI() { try { localStorage.setItem(UI_KEY, JSON.stringify(ui)); } catch (e) {} }

  // popup.html?tab=<id>: opened in a tab of its own, for the BM in that tab.
  const forced = parseInt(new URLSearchParams(location.search).get("tab"), 10) || 0;
  const TABS = ["tools", "theme", "settings"];
  let settings = null;
  let currentHost = null;   // BM host of the active tab (or null)
  let tabId = null;
  let activeTab = TABS.indexOf(ui.tab) >= 0 ? ui.tab : "tools";

  /* ---------- storage ---------- */
  function get() {
    return new Promise((res) => {
      try {
        chrome.storage.local.get("sfccThemer", (r) => res(ENGINE.normalizeSettings(r && r.sfccThemer).settings));
      } catch (e) { res(clone(ENGINE.DEFAULT_SETTINGS)); }
    });
  }
  // Colour pickers and sliders fire "input" many times a second; every write
  // makes each BM frame rebuild its CSS, so coalesce writes into one per frame-ish.
  let saveTimer = null;
  function save() {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      saveTimer = null;
      try { chrome.storage.local.set({ sfccThemer: settings }); } catch (e) {}
    }, 60);
  }
  window.addEventListener("pagehide", () => {
    if (saveTimer) { clearTimeout(saveTimer); try { chrome.storage.local.set({ sfccThemer: settings }); } catch (e) {} }
  });

  // Small DOM helper so user-supplied strings (theme names, hosts) are never
  // parsed as HTML.
  function h(tag, props, kids) {
    const el = document.createElement(tag);
    if (props) for (const k in props) {
      if (k === "class") el.className = props[k];
      else if (k === "text") el.textContent = props[k];
      else if (k === "style") el.style.cssText = props[k];
      else el.setAttribute(k, props[k]);
    }
    (kids || []).forEach((c) => c && el.appendChild(typeof c === "string" ? document.createTextNode(c) : c));
    return el;
  }
  function icon(id) {
    const s = document.createElementNS(SVGNS, "svg");
    s.setAttribute("aria-hidden", "true");
    const u = document.createElementNS(SVGNS, "use");
    u.setAttribute("href", "#" + id);
    s.appendChild(u);
    return s;
  }

  // A click that came from Enter/Space (or .click()) rather than a pointer.
  // Used to move focus somewhere sensible when the clicked element disappears.
  const viaKeyboard = (e) => !!e && e.detail === 0;

  function cfg() { return currentHost ? settings.domains[currentHost] : null; }
  const plural = (n, one, many) => n + " " + (n === 1 ? one : many);

  /* ---------- the page in the active tab ---------- */
  const NO_PAGE = "Couldn't reach the page. Reload it and try again.";
  function sendToPage(m) {
    return new Promise((res) => {
      if (tabId == null) { res(null); return; }
      try {
        chrome.tabs.sendMessage(tabId, m, { frameId: 0 }, (resp) => {
          if (chrome.runtime.lastError || !resp) res(null); else res(resp);
        });
      } catch (e) { res(null); }
    });
  }
  // Something opened on the BM page: get out of its way.
  function leave() {
    if (!forced) { window.close(); return; }
    try { chrome.tabs.update(tabId, { active: true }, () => void chrome.runtime.lastError); } catch (e) {}
  }

  /* ---------- toast (undo) ---------- */
  let toastTimer = null;
  function hideToast() {
    clearTimeout(toastTimer); toastTimer = null;
    const t = $("toast");
    t.classList.remove("show"); t.replaceChildren();
  }
  function armToast(ms) { clearTimeout(toastTimer); toastTimer = setTimeout(hideToast, ms); }
  // undo(kb) is called with whether Undo was pressed from the keyboard.
  function toast(text, undo, focusUndo) {
    const t = $("toast");
    const kids = [h("span", { class: "toast-msg", text: text })];
    let btn = null;
    if (undo) {
      btn = h("button", { type: "button", class: "toast-undo", text: "Undo" });
      btn.addEventListener("click", (e) => { const kb = viaKeyboard(e); hideToast(); undo(kb); });
      kids.push(btn);
    }
    t.replaceChildren(...kids);
    t.classList.add("show");
    armToast(undo ? 8000 : 3000);
    if (btn && focusUndo) btn.focus();
  }

  /* ---------- tabs and pages ---------- */
  function show(id, cond) { $(id).classList.toggle("hidden", !cond); }

  // A page that opens from a list and covers the tabs: one tool, the theme
  // editor. pages[name] = { title(arg), draw({ body, slot, foot }, arg), back(), closed() }
  const pages = {};
  let page = null;     // { name, arg, opener }
  function openPage(name, arg) {
    const a = document.activeElement;
    // `up`: the page it was opened from, for Back
    page = { name: name, arg: arg, opener: a && a.dataset ? a.dataset.key : "", up: page };
    renderState(); drawPage();
    window.scrollTo(0, 0);
    if (!$("sub").contains(document.activeElement)) $("subBack").focus({ focusVisible: false });
  }
  function drawPage() {
    if (!page) return;
    const p = pages[page.name], focused = document.activeElement && document.activeElement.dataset.key;
    $("subTitle").textContent = p.title(page.arg);
    [$("subBody"), $("subSlot"), $("subFoot")].forEach((el) => el.replaceChildren());
    p.draw({ body: $("subBody"), slot: $("subSlot"), foot: $("subFoot") }, page.arg);
    show("subFoot", $("subFoot").childElementCount > 0);
    if (focused) focusKey(focused);
  }
  function focusKey(key) {
    const el = key && [...document.querySelectorAll("[data-key]")].find((x) => x.dataset.key === key);
    if (el) el.focus();
  }
  function closePage() {
    if (!page) return;
    const was = page;
    page = null;
    if (pages[was.name].closed) pages[was.name].closed();
    renderAll();
    focusKey(was.opener);
  }
  function goBack() {
    const p = page && pages[page.name];
    if (p && p.back) { p.back(); return; }
    if (!page || !page.up) { closePage(); return; }
    const was = page;
    if (p.closed) p.closed();
    page = was.up;
    renderAll();
    window.scrollTo(0, 0);
    focusKey(was.opener);
  }

  function renderState() {
    const on = settings.enabled, added = !!cfg(), tabbed = on && added;
    show("home", !page);
    show("sub", !!page);
    show("stateOff", !on);
    show("stateNoBm", on && !currentHost);
    show("stateNew", on && !!currentHost && !added);
    show("tabs", tabbed);
    show("panel-tools", tabbed && activeTab === "tools");
    show("panel-theme", tabbed && activeTab === "theme");
    // Without a Business Manager in the tab, the list of them is still useful.
    show("panel-settings", on && (!tabbed || activeTab === "settings"));
    $("panel-settings").setAttribute("role", tabbed ? "tabpanel" : "region");
    $("panel-settings").setAttribute("aria-labelledby", tabbed ? "tab-settings" : "domainsLabel");
    tabButtons().forEach((b) => {
      const sel = b.dataset.tab === activeTab;
      b.setAttribute("aria-selected", sel ? "true" : "false");
      b.tabIndex = sel ? 0 : -1;
    });
    $("masterToggle").checked = on;
    document.body.classList.toggle("is-off", !on);
    document.body.classList.toggle("is-original", !!(cfg() && cfg().original));
  }
  const tabButtons = () => [...$("tabs").querySelectorAll("[role=tab]")];
  function setTab(name, focus) {
    activeTab = name; ui.tab = name; saveUI();
    renderState();
    window.scrollTo(0, 0);
    if (focus) $("tab-" + name).focus();
  }
  function onTabKeys(e) {
    const tabs = tabButtons(), i = tabs.indexOf(document.activeElement);
    const j = { ArrowRight: (i + 1) % tabs.length, ArrowLeft: (i - 1 + tabs.length) % tabs.length, Home: 0, End: tabs.length - 1 }[e.key];
    if (i < 0 || j == null) return;
    e.preventDefault();
    setTab(tabs[j].dataset.tab, true);
  }

  /* ---------- Business Managers ---------- */
  function addDomain(host, original) {
    if (!host || settings.domains[host]) return;
    const theme = ENGINE.normalizeTheme(settings.seedTheme);
    settings.domains[host] = {
      theme: theme,
      autoContrast: false, label: "", presetId: P.theme.idOf(theme),
      original: !!original, env: "auto", tz: { instance: "", sites: [] }
    };
    // "keep BM's look" still gets the smooth page changes
    if (original) settings.smoothNav = true;
    save(); renderAll();
  }
  // Removal applies immediately (so the BM reverts live) with an Undo toast
  // instead of a confirm dialog. Undo restores the exact profile and list order.
  function removeDomain(host, kb) {
    const prev = settings.domains[host]; if (!prev) return;
    const order = Object.keys(settings.domains);
    delete settings.domains[host];
    save(); renderAll();
    toast("Removed " + host, (kb2) => {
      if (settings.domains[host]) return;
      const next = {};
      order.forEach((k) => { if (k === host) next[k] = prev; else if (settings.domains[k]) next[k] = settings.domains[k]; });
      for (const k in settings.domains) if (!(k in next)) next[k] = settings.domains[k];
      settings.domains = next;
      save(); renderAll();
      if (kb2) focusKey("remove:" + host);
    }, kb);
  }
  function renderDomainList() {
    const hosts = Object.keys(settings.domains).sort((a, b) => (b === currentHost) - (a === currentHost));
    const rows = hosts.map((host) => {
      const d = settings.domains[host], here = host === currentHost;
      const x = h("button", { type: "button", class: "icon-btn danger", "data-key": "remove:" + host, title: "Remove " + host, "aria-label": "Remove " + host }, [icon("i-x")]);
      x.addEventListener("click", (e) => removeDomain(host, viaKeyboard(e)));
      return h("div", { class: "domain-row" + (here ? " current" : "") }, [
        P.theme.picture(d.original ? null : d.theme),
        h("div", { class: "dr-main" }, [
          h("div", { class: "dr-host", title: host, text: host }),
          h("div", { class: "dr-theme", text: [here ? "This tab" : "", P.theme.nameFor(d)].filter(Boolean).join(" · ") })
        ]),
        x
      ]);
    });
    $("domainList").replaceChildren(...(rows.length ? rows : [h("p", { class: "domain-empty", text: "None yet." })]));
  }

  /* ---------- messages ---------- */
  const msgTimers = {};
  function msg(id, text, ok) {
    const m = $(id); m.textContent = text; m.className = "form-msg " + (ok ? "ok" : "err");
    clearTimeout(msgTimers[id]);
    if (text) msgTimers[id] = setTimeout(() => { if (m.textContent === text) { m.textContent = ""; m.className = "form-msg"; } }, 5000);
  }
  // Clipboard write with a textarea fallback; resolves to whether it worked.
  function writeClipboard(text) {
    const fallback = () => {
      const ta = document.createElement("textarea");
      ta.value = text; document.body.appendChild(ta); ta.select();
      let ok = false; try { ok = document.execCommand("copy"); } catch (e) {}
      ta.remove();
      return ok;
    };
    try { return navigator.clipboard.writeText(text).then(() => true, fallback); }
    catch (e) { return Promise.resolve(fallback()); }
  }

  /* ---------- rule updates (opt-in) ---------- */
  // Plain GET of a public JSON file; nothing is sent. Rules are validated by
  // ENGINE.normalizePack (selector + property + named theme colour only).
  const PACK_URL = "https://raw.githubusercontent.com/Yashjadeja7/SFCC-BM-themer/main/rules/rules.json";
  // One-time "support the project" page (Buy Me a Coffee). Empty = link hidden.
  const NEW_ISSUE_URL = "https://github.com/Yashjadeja7/SFCC-BM-themer/issues/new";
  const SUPPORT_URL = "";
  const PACK_MAX_AGE = 24 * 60 * 60 * 1000;
  let packInfo = null;
  function loadPack() {
    return new Promise((res) => {
      try { chrome.storage.local.get("sfccThemerPack", (r) => { packInfo = ENGINE.normalizePack(r && r.sfccThemerPack); res(); }); }
      catch (e) { res(); }
    });
  }
  function ago(ts) {
    const m = Math.round((Date.now() - ts) / 60000);
    if (m < 1) return "just now";
    if (m < 60) return m + " min ago";
    if (m < 48 * 60) return Math.round(m / 60) + " h ago";
    return Math.round(m / 1440) + " days ago";
  }
  function renderPack(err) {
    $("packToggle").checked = !!settings.rulePack;
    $("packCheck").classList.toggle("hidden", !settings.rulePack);
    const s = $("packStatus");
    s.title = packInfo && packInfo.version ? "Rule pack " + packInfo.version : "";
    if (err) s.textContent = err;
    else if (!settings.rulePack) s.textContent = "Shared fixes for new BM screens";
    else if (!packInfo || !packInfo.fetchedAt) s.textContent = "Not checked yet";
    else if (packInfo.missing) s.textContent = "Nothing published yet · " + ago(packInfo.fetchedAt);
    else s.textContent = plural(packInfo.rules.length, "rule", "rules") + " · checked " + ago(packInfo.fetchedAt);
  }
  function appVersion() {
    try { return chrome.runtime.getManifest().version; } catch (e) { return ""; }
  }
  let packBusy = false;
  async function checkPack() {
    if (packBusy) return;
    packBusy = true;
    $("packStatus").textContent = "Checking…"; $("packCheck").disabled = true;
    let next = null, err = "";
    try {
      const resp = await fetch(PACK_URL, { cache: "no-store", credentials: "omit", referrerPolicy: "no-referrer" });
      if (resp.status === 404) next = { sfccThemerRules: 1, version: "", rules: [], missing: true };
      else if (!resp.ok) err = "Download failed (HTTP " + resp.status + ")";
      else {
        const text = await resp.text();
        if (text.length > 200000) err = "File too large; ignored";
        else {
          let data = null; try { data = JSON.parse(text); } catch (e) {}
          next = data && data.sfccThemerRules === 1 ? data : null;
          if (!next) err = "Not a rule pack; ignored";
        }
      }
    } catch (e) { err = "Couldn't download. Check your connection."; }
    packBusy = false; $("packCheck").disabled = false;
    if (next) {
      packInfo = ENGINE.normalizePack(Object.assign({}, next, { fetchedAt: Date.now() }));
      try { chrome.storage.local.set({ sfccThemerPack: packInfo }); } catch (e) {}
    }
    renderPack(next ? "" : err);
  }
  function packStale() { return !packInfo || !packInfo.fetchedAt || Date.now() - packInfo.fetchedAt > PACK_MAX_AGE; }

  /* ---------- wire ---------- */
  function wire() {
    const v = appVersion();
    $("aboutVersion").textContent = v ? "Version " + v : "";
    if (/^https:\/\//.test(SUPPORT_URL)) { $("supportLink").href = SUPPORT_URL; show("supportLink", true); }
    show("openPageBtn", !forced && tabId != null);
    $("openPageBtn").addEventListener("click", () => {
      chrome.tabs.create({ url: chrome.runtime.getURL("popup.html") + "?tab=" + tabId });
      window.close();
    });

    $("masterToggle").addEventListener("change", (e) => { settings.enabled = e.target.checked; save(); renderAll(); });
    $("turnOnBtn").addEventListener("click", (e) => {
      settings.enabled = true; save(); renderAll();
      if (viaKeyboard(e)) $("masterToggle").focus();
    });
    [["addThemedBtn", false], ["addPlainBtn", true]].forEach(([id, plain]) => $(id).addEventListener("click", (e) => {
      setTab(plain ? "tools" : "theme");
      addDomain(currentHost, plain);
      if (viaKeyboard(e)) $("tab-" + activeTab).focus();
    }));

    $("tabs").addEventListener("keydown", onTabKeys);
    tabButtons().forEach((b) => b.addEventListener("click", () => setTab(b.dataset.tab)));
    $("subBack").addEventListener("click", goBack);

    $("addDomainBtn").addEventListener("click", () => {
      const host = $("addDomainInput").value.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/[/?#].*$/, "").replace(/:\d+$/, "");
      if (!host) { msg("domainMsg", "Type a Business Manager's host first.", false); return; }
      if (!/^[a-z0-9.-]+$/.test(host) || !BM_RE.test(host)) { msg("domainMsg", "Not a Commerce Cloud or demandware.net host.", false); return; }
      if (settings.domains[host]) { msg("domainMsg", host + " is already in the list.", false); return; }
      $("addDomainInput").value = ""; addDomain(host); msg("domainMsg", "Added " + host, true);
    });
    $("addDomainInput").addEventListener("keydown", (e) => { if (e.key === "Enter") $("addDomainBtn").click(); });

    $("packToggle").addEventListener("change", (e) => {
      settings.rulePack = e.target.checked; save(); renderPack();
      if (settings.rulePack && packStale()) checkPack();
    });
    $("packCheck").addEventListener("click", checkPack);

    // Keep the toast up while the pointer or focus is on it.
    const t = $("toast");
    t.addEventListener("mouseenter", () => clearTimeout(toastTimer));
    t.addEventListener("focusin", () => clearTimeout(toastTimer));
    t.addEventListener("mouseleave", () => { if (t.classList.contains("show") && !t.contains(document.activeElement)) armToast(3000); });
    t.addEventListener("focusout", (e) => { if (t.classList.contains("show") && !t.contains(e.relatedTarget)) armToast(3000); });
  }

  /* ---------- boot ---------- */
  function renderAll() {
    renderState();
    renderDomainList(); renderPack();
    P.theme.render();
    P.tools.render();
    drawPage();
  }
  async function boot() {
    document.documentElement.classList.toggle("page", !!forced);
    settings = await get();
    await Promise.all([P.theme.load(), loadPack()]);
    const start = async () => {
      // Before the first drawing, so nothing moves under the pointer. A page
      // that doesn't answer isn't waited for.
      await P.tools.load();
      $("hostLabel").textContent = currentHost || "No Business Manager in this tab";
      if (currentHost) $("hostLabel").title = currentHost;
      wire(); P.theme.wire(); P.tools.wire();
      renderAll();
      P.theme.resume();
      // From here on changes may move; what was already so doesn't.
      requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.add("ready")));
      if (settings.rulePack && packStale()) checkPack();
    };
    const findTab = (cb) => forced > 0 ? chrome.tabs.get(forced, (t) => { void chrome.runtime.lastError; cb(t ? [t] : []); })
      : chrome.tabs.query({ active: true, currentWindow: true }, cb);
    try {
      findTab((tabs) => {
        const tab = tabs && tabs[0];
        try {
          const host = new URL(tab.url).hostname;
          if (BM_RE.test(host)) { currentHost = host; tabId = tab.id; }
        } catch (e) {}
        start();
      });
    } catch (e) { start(); }
  }

  // For popup-theme.js (P.theme) and popup-labs.js (P.tools).
  const P = window.SFCCPOPUP = {
    get settings() { return settings; }, get host() { return currentHost; }, get tabId() { return tabId; },
    ui, saveUI, paint, $, cfg, save, h, icon, show, toast, msg, plural, viaKeyboard, writeClipboard, sendToPage, NO_PAGE, leave,
    pages, openPage, closePage, drawPage, focusKey, get page() { return page; },
    appVersion, NEW_ISSUE_URL, renderDomainList, renderAll
  };
  document.addEventListener("DOMContentLoaded", boot);   // once the other two files have run
})();
