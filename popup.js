/* SFCC BM Companion — popup: storage, the pages you swipe through, those that
   open on top of them, and Settings. Themes and the theme editor are in
   popup-theme.js, the first page and the tools in popup-labs.js. */
(function () {
  "use strict";
  const ENGINE = window.SFCCTHEMER;
  const $ = (id) => document.getElementById(id);
  const clone = ENGINE.clone;
  const BM_RE = /(^|\.)(commercecloud\.salesforce\.com|demandware\.net)$/i;
  const SVGNS = "http://www.w3.org/2000/svg";
  // Popup-only state (the last colours). Kept in localStorage so
  // it never touches the settings object in chrome.storage.
  const UI_KEY = "sfccThemer.popupUI";
  let ui = {};
  try { ui = JSON.parse(localStorage.getItem(UI_KEY) || "{}") || {}; } catch (e) { ui = {}; }
  delete ui.edit; delete ui.plain;      // from versions with a Save button
  // The colours of the last BM, so the popup doesn't open white and then turn dark.
  function paint(look) {
    const el = document.documentElement;
    el.dataset.mode = (look && look.mode) || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    for (const k of ["--bg", "--card", "--card-hover", "--mut", "--line-strong", "--accent", "--accent-soft", "--fill", "--fill-hover", "--on-fill"]) {
      if (look && look.vars && look.vars[k]) el.style.setProperty(k, look.vars[k]); else el.style.removeProperty(k);
    }
  }
  paint(ui.look);
  function saveUI() { try { localStorage.setItem(UI_KEY, JSON.stringify(ui)); } catch (e) {} }

  // popup.html?tab=<id>: opened in a tab of its own, for the BM in that tab.
  const forced = parseInt(new URLSearchParams(location.search).get("tab"), 10) || 0;
  let settings = null;
  let currentHost = null;   // BM host of the active tab (or null)
  let tabId = null;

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
  let stored = null;        // what's in storage, as far as we know
  const sent = [];          // what we wrote and storage hasn't told us about yet
  const flat = (s) => JSON.stringify(ENGINE.normalizeSettings(clone(s)).settings, (k, v) => v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map((x) => [x, v[x]])) : v);
  function save() {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(saveNow, 60);
  }
  function saveNow() {
    clearTimeout(saveTimer); saveTimer = null;
    const now = flat(settings);
    // Storage only tells about what's different.
    if (now !== (sent.length ? sent[sent.length - 1] : flat(stored))) sent.push(now);
    try { chrome.storage.local.set({ sfccThemer: settings }); } catch (e) {}
  }
  window.addEventListener("pagehide", () => { if (saveTimer) saveNow(); });
  // Changed somewhere else: a shortcut on the page, or the popup while this one
  // is open in a tab. Take it over, together with what we're changing ourselves,
  // or our next save would put the old settings back.
  let started = false;
  try {
    chrome.storage.onChanged.addListener((ch, area) => {
      if (area !== "local" || !ch.sfccThemer || !ch.sfccThemer.newValue || !started) return;
      const was = stored, now = ENGINE.normalizeSettings(ch.sfccThemer.newValue).settings, own = sent.indexOf(flat(now)), before = flat(settings);
      stored = now;
      if (own >= 0) { sent.splice(0, own + 1); return; }
      if (flat(now) === flat(was)) return;
      settings = ENGINE.normalizeSettings(ENGINE.mergeSettings(was, ENGINE.normalizeSettings(clone(settings)).settings, now)).settings;
      if (sent.length || saveTimer) save();
      if (flat(settings) === before) return;
      // The theme editor stays as it is: you may be dragging or typing in it.
      if (page && page.name === "edit") P.theme.outside(was, now); else renderAll();
    });
  } catch (e) {}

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

  /* ---------- the pages you swipe through ---------- */
  function show(id, cond) { $(id).classList.toggle("hidden", !cond); }

  // Side by side in #pager: swipe, drag with the mouse, press a name above them,
  // or use the arrow keys on the names. With enough room (popup.html in a tab)
  // they simply stand next to each other.
  const TABS = [["home", "Home"], ["theme", "Theme"], ["tools", "Tools"], ["settings", "Settings"]];
  const wide = matchMedia("(min-width: 70rem)");
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  let tab = "home", names = [];     // the one in view, and those there are now
  let aim = 0, still = 0;           // since when we're on our way to `tab`
  const pane = (name) => $("pane-" + name);
  // Without a Business Manager in this tab there's nothing to colour.
  function usable(name) {
    return name === "home" || name === "settings" || (settings.enabled && (name === "tools" || !!cfg()));
  }
  function drawTabs() {
    const now = TABS.filter(([name]) => usable(name));
    if (now.length !== names.length) {
      names = now.map(([name]) => name);
      const had = $("tabs").contains(document.activeElement);
      $("tabs").replaceChildren(...now.map(([name, text]) => {
        const b = h("button", { type: "button", role: "tab", id: "tab-" + name, "aria-controls": "pane-" + name, text: text });
        b.addEventListener("click", () => goTab(name));
        return b;
      }));
      $("tabs").style.setProperty("--n", names.length);
      TABS.forEach(([name]) => show("pane-" + name, names.indexOf(name) >= 0));
      if (names.indexOf(tab) < 0) tab = "home";
      goTab(tab, true);
      if (had) $("tab-" + tab).focus();
    }
    markTab();
  }
  function markTab() {
    names.forEach((name) => {
      const on = name === tab, b = $("tab-" + name);
      b.setAttribute("aria-selected", on ? "true" : "false");
      b.tabIndex = on ? 0 : -1;
      pane(name).inert = !on && !wide.matches;       // the keyboard stays on the page you see
    });
  }
  function goTab(name, atOnce) {
    if (names.indexOf(name) < 0) return;
    tab = name; markTab();
    aim = atOnce ? 0 : Date.now();
    clearTimeout(still); if (aim) still = setTimeout(settle, 200);
    $("pager").scrollTo({ left: names.indexOf(name) * $("pager").clientWidth, behavior: atOnce || calm.matches ? "instant" : "smooth" });
    if (atOnce) follow();
  }
  // The page that came to rest is the one in view. On our way to one, wait for
  // it, but not for long: a browser that's busy may never finish the move, or
  // finish it late and end up a page too far. So look again after putting it right.
  function settle() {
    const box = $("pager"), w = box.clientWidth || 1;
    if (wide.matches) return;
    const to = names.indexOf(tab) * w, late = Date.now() - aim;
    if (aim && Math.abs(box.scrollLeft - to) > 2 && late < 4000) {
      if (late > 700) box.scrollTo({ left: to, behavior: "instant" });
      still = setTimeout(settle, 100);
      return;
    }
    if (aim && late > 700 && late < 1500) { still = setTimeout(settle, 1500 - late); return; }
    aim = 0;
    const name = names[Math.round(box.scrollLeft / w)];
    if (name && name !== tab) { tab = name; markTab(); }
  }
  // The mark under the names moves along with the finger.
  function follow() {
    const w = $("pager").clientWidth;
    if (w) $("tabs").style.setProperty("--at", $("pager").scrollLeft / w);
  }
  function wirePager() {
    const box = $("pager");
    let from = null;
    ["wheel", "touchstart", "pointerdown"].forEach((t) => box.addEventListener(t, () => { aim = 0; }, { passive: true }));
    box.addEventListener("scroll", () => { follow(); clearTimeout(still); still = setTimeout(settle, 90); }, { passive: true });
    wide.addEventListener("change", () => { markTab(); goTab(tab, true); });
    window.addEventListener("resize", () => goTab(tab, true));
    $("tabs").addEventListener("keydown", (e) => {
      const i = names.indexOf(tab), j = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: names.length - 1 }[e.key];
      if (j == null) return;
      e.preventDefault();
      goTab(names[Math.max(0, Math.min(names.length - 1, j))]); $("tab-" + tab).focus();
    });
    // A mouse can't swipe by itself: drag the page. Not where dragging means
    // something else, and a drag isn't a click.
    box.addEventListener("pointerdown", (e) => {
      if (e.pointerType !== "mouse" || e.button || wide.matches || e.target.closest("input, textarea, select")) return;
      from = { x: e.clientX, y: e.clientY, left: box.scrollLeft, at: names.indexOf(tab), on: false };
    });
    window.addEventListener("pointermove", (e) => {
      if (!from) return;
      const dx = e.clientX - from.x;
      if (!from.on) {
        if (Math.abs(dx) < 12 || Math.abs(dx) < 2 * Math.abs(e.clientY - from.y)) return;
        from.on = true; box.classList.add("drag");
      }
      box.scrollLeft = from.left - dx;
    });
    const drop = (e) => {
      const was = from; from = null;
      if (!was || !was.on) return;
      const dx = e.clientX - was.x, far = Math.min(80, box.clientWidth / 5);
      const to = names[Math.max(0, Math.min(names.length - 1, was.at + (dx < -far ? 1 : dx > far ? -1 : 0)))];
      goTab(to);
      setTimeout(() => box.classList.remove("drag"), 350);
      const eat = (x) => { x.stopPropagation(); x.preventDefault(); };
      window.addEventListener("click", eat, true);
      setTimeout(() => window.removeEventListener("click", eat, true), 30);     // only the one this drag ends with
    };
    window.addEventListener("pointerup", drop);
    window.addEventListener("pointercancel", (e) => { if (from && from.on) drop(e); from = null; });
  }

  /* ---------- pages that open on top of them ---------- */
  // pages[name] = { title(arg), panel, draw({ body, slot, foot }, arg), closed() }
  // panel: a section of popup.html it shows. draw: what it adds below that, next
  // to the title and at the bottom. A page opened from a page goes back to it.
  const pages = {};
  let page = null;     // { name, arg, opener, up }
  function openPage(name, arg) {
    const a = document.activeElement;
    page = { name: name, arg: arg, opener: a && a.dataset ? a.dataset.key : "", up: page };
    renderState(); drawPage();
    $("subScroll").scrollTop = 0;
    const sub = $("sub");
    sub.classList.remove("in"); void sub.offsetWidth; sub.classList.add("in");
    if (!sub.contains(document.activeElement)) $("subBack").focus({ focusVisible: false });
  }
  function drawPage() {
    if (!page) return;
    const p = pages[page.name], focused = document.activeElement && document.activeElement.dataset.key;
    $("subTitle").textContent = p.title(page.arg);
    document.querySelectorAll("#subScroll > .panel[id^=panel-]").forEach((el) => el.classList.toggle("hidden", el.id !== p.panel));
    [$("subBody"), $("subSlot"), $("subFoot")].forEach((el) => el.replaceChildren());
    if (p.draw) p.draw({ body: $("subBody"), slot: $("subSlot"), foot: $("subFoot") }, page.arg);
    show("subBody", $("subBody").childElementCount > 0);
    show("subFoot", $("subFoot").childElementCount > 0);
    if (focused) focusKey(focused);
  }
  function focusKey(key) {
    const el = key && [...document.querySelectorAll("[data-key]")].find((x) => x.dataset.key === key && x.getClientRects().length);
    if (el) el.focus();
  }
  // Going back always works: the page is gone before anything else happens.
  function closePage() {
    if (!page) return;
    const was = page;
    page = was.up;
    renderState();
    if (pages[was.name].closed) pages[was.name].closed();
    renderAll();
    focusKey(was.opener);
  }

  function renderState() {
    const on = settings.enabled, added = !!cfg();
    show("sub", !!page);
    $("app").inert = !!page;
    show("stateOff", !on);
    show("stateNoBm", on && !currentHost);
    show("openList", on && !currentHost && Object.keys(settings.domains).length > 0);
    show("stateNew", on && !!currentHost && !added);
    show("shade", on && added);
    $("masterToggle").checked = on;
    document.body.classList.toggle("is-off", !on);
    drawTabs();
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
      const x = h("button", { type: "button", class: "round small danger", "data-key": "remove:" + host, title: "Remove " + host, "aria-label": "Remove " + host }, [icon("i-x")]);
      x.addEventListener("click", (e) => removeDomain(host, viaKeyboard(e)));
      return h("div", { class: "bm" }, [
        P.theme.picture(d.original ? null : d.theme), x,
        h("span", { class: "row-title clip", title: host, text: window.SFCCLABS.envShort(host) || host.split(".")[0] }),
        h("span", { class: "row-sub clip", title: host, text: host }),
        h("span", { class: "row-sub clip" }, [here ? h("b", { class: "now", text: "Current" }) : null, P.theme.nameFor(d)])
      ]);
    });
    $("domainList").replaceChildren(...(rows.length ? rows : [h("p", { class: "hint", text: "None yet. Open one and click the icon, or type its address." })]));
    // On a page that isn't BM: the way to one.
    $("noBmText").textContent = hosts.length ? "Open one of yours:" : "Open one in this tab, then click the icon again.";
    $("openList").replaceChildren(...hosts.map((host) => {
      const b = h("button", { type: "button", class: "row", "data-key": "open:" + host }, [P.theme.picture(settings.domains[host].original ? null : settings.domains[host].theme), h("span", { class: "row-text" }, [h("span", { class: "row-title clip", text: host })])]);
      b.addEventListener("click", () => { chrome.tabs.create({ url: "https://" + host + "/on/demandware.store/Sites-Site" }); window.close(); });
      return b;
    }));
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
    wirePager();
    show("openPageBtn", !forced && tabId != null);
    $("openPageBtn").addEventListener("click", () => {
      chrome.tabs.create({ url: chrome.runtime.getURL("popup.html") + "?tab=" + tabId });
      window.close();
    });

    $("masterToggle").addEventListener("change", (e) => { settings.enabled = e.target.checked; save(); renderAll(); });
    $("turnOnBtn").addEventListener("click", (e) => {
      settings.enabled = true; save(); renderAll();
      if (viaKeyboard(e)) $("tab-home").focus();
    });
    [["addThemedBtn", false], ["addPlainBtn", true]].forEach(([id, plain]) => $(id).addEventListener("click", (e) => {
      addDomain(currentHost, plain);
      if (!plain) goTab("theme");
      if (viaKeyboard(e)) $("tab-" + tab).focus();
    }));

    $("subBack").addEventListener("click", closePage);
    window.addEventListener("keydown", (e) => { if (e.key === "Escape" && page) { e.preventDefault(); closePage(); } });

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
    settings = await get(); stored = clone(settings);
    await Promise.all([P.theme.load(), loadPack()]);
    const start = () => {
      if (currentHost) { $("hereLabel").textContent = window.SFCCLABS.envShort(currentHost) || currentHost.split(".")[0]; $("hereLabel").title = currentHost; }
      wire(); P.theme.wire(); P.tools.wire();
      renderAll(); started = true;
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
    ui, saveUI, paint, $, cfg, save, saveNow, h, icon, show, toast, msg, plural, viaKeyboard, writeClipboard, sendToPage, NO_PAGE, leave,
    pages, openPage, closePage, drawPage, focusKey, goTab, get page() { return page; },
    appVersion, NEW_ISSUE_URL, renderDomainList, renderAll
  };
  document.addEventListener("DOMContentLoaded", boot);   // once the other two files have run
})();
