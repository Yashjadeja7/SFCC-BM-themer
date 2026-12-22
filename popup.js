/* SFCC BM Companion — popup (v2). Per-domain profiles, custom themes (incl. custom
   gradients), page check + saved fixes, domain management, and share. */
(function () {
  "use strict";
  const ENGINE = window.SFCCTHEMER;
  const $ = (id) => document.getElementById(id);
  const clone = ENGINE.clone;
  const BM_RE = /(^|\.)(commercecloud\.salesforce\.com|demandware\.net)$/i;
  const SVGNS = "http://www.w3.org/2000/svg";
  // Popup-only UI state (open folds, last tab). Kept in localStorage so it never
  // touches the settings object in chrome.storage.
  const UI_KEY = "sfccThemer.popupUI";
  let ui = {};
  try { ui = JSON.parse(localStorage.getItem(UI_KEY) || "{}") || {}; } catch (e) { ui = {}; }
  function saveUI() { try { localStorage.setItem(UI_KEY, JSON.stringify(ui)); } catch (e) {} }

  let settings = null;
  let currentHost = null;   // BM host of the active tab (or null)
  let activeTab = ["look", "fix", "manage", "labs"].indexOf(ui.tab) >= 0 ? ui.tab : "look";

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
  function isAdded() { return !!cfg(); }

  /* ---------- theme label ---------- */
  // Name of the preset / saved theme a domain is on, or null for a custom look.
  function presetName(c) {
    if (!c || !c.presetId) return null;
    const b = ENGINE.PRESETS.find((p) => p.id === c.presetId);
    if (b) return b.name;
    const cu = settings.customThemes.find((t) => t.id === c.presetId);
    return cu ? cu.name : null;
  }
  function themeLabel(c) { return c ? (c.original ? "BM's own look" : presetName(c) || "Custom") : ""; }
  // Roughly how stock BM looks, for the preview of a domain that isn't restyled.
  const STOCK_LOOK = ENGINE.normalizeTheme({ accent: "#0176d3", mode: "light", headerGradient: false, surfaceTint: "#f3f3f3", radius: 4 });
  function isDark(t) { return t.mode === "dark" || (t.mode === "auto" && matchMedia("(prefers-color-scheme: dark)").matches); }
  const MODE_WORD = { light: "Light", dark: "Dark", auto: "Auto" };

  /* ---------- theme pictures (preview + tiles) ---------- */
  // Approximates what the theme does to BM: header bar, icon rail, module menu,
  // page, card, link and primary button, incl. custom section colours.
  function headerPaint(t, T) {
    const s = t.sections && t.sections.header;
    if (s && s.on) return { bg: s.color, fg: ENGINE.readable(s.color), line: "transparent" };
    if (t.headerGradient) return { bg: ENGINE.gradientCSS(t), fg: ENGINE.readableOnGradient(t.gradFrom, t.gradTo), line: "transparent" };
    return T.dark ? { bg: T.bg0, fg: "#e8e8ea", line: T.border } : { bg: "#ffffff", fg: "#5c5c5c", line: "#d8d8d8" };
  }
  function paintMock(t) {
    const T = ENGINE.themeTokens(t), k = T.tok, s = t.sections || {};
    const sec = (n) => (s[n] && s[n].on ? s[n].color : null);
    const hd = headerPaint(t, T);
    const rail = sec("rail") || (T.dark ? T.bg0 : "#ffffff");
    const menu = sec("menu") || k.card;
    const page = sec("content") || k.page;
    const card = sec("card") || k.card;
    const btn = sec("button") || t.accent;
    const cardText = sec("card") ? ENGINE.readable(card) : k.text;
    const v = {
      "--m-hdr": hd.bg, "--m-hdr-fg": hd.fg, "--m-hdr-line": hd.line,
      "--m-rail": rail, "--m-rail-fg": ENGINE.readable(rail),
      "--m-menu": menu, "--m-page": page, "--m-card": card, "--m-border": k.border,
      "--m-text": cardText, "--m-muted": sec("card") ? cardText : k.muted,
      "--m-link": k.link, "--m-btn": btn, "--m-btn-fg": ENGINE.readable(btn),
      "--m-r": Math.round((t.radius || 0) * 0.6) + "px",
      "--m-wash": t.pageWash ? "linear-gradient(135deg," + ENGINE.mixHex(t.accent, page, 0.86) + "," + page + " 70%)" : "none"
    };
    const m = $("mock");
    for (const p in v) m.style.setProperty(p, v[p]);
  }
  function surfaceFor(t) {
    if (t.mode === "dark") return t.darkSurface;
    if (t.mode === "auto") return "linear-gradient(90deg," + t.surfaceTint + " 50%," + t.darkSurface + " 50%)";
    return t.surfaceTint;
  }
  function cardFor(t) { return t.mode === "dark" ? ENGINE.shade(t.darkSurface, 5) : "#ffffff"; }
  function tileHeader(t) {
    if (t.headerGradient) return ENGINE.gradientCSS(t);
    return t.mode === "dark" ? ENGINE.shade(t.darkSurface, -3) : "#ffffff";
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

  /* ---------- layout state ---------- */
  function show(id, cond) { $(id).classList.toggle("hidden", !cond); }
  function renderState() {
    const on = settings.enabled, added = isAdded(), tabbed = on && added;
    show("stateOff", !on);
    show("stateNoBm", on && !currentHost);
    show("hero", on && !!currentHost);
    show("heroActive", on && added);
    show("heroAdd", on && !!currentHost && !added);
    show("tabs", tabbed);
    show("panel-look", tabbed && activeTab === "look");
    show("panel-fix", tabbed && activeTab === "fix");
    show("panel-labs", tabbed && activeTab === "labs");
    show("panel-manage", !tabbed || activeTab === "manage");
    $("panel-manage").classList.toggle("solo", !tabbed);
    // Shown on its own (no tab bar), the panel is labelled by its own heading.
    $("panel-manage").setAttribute("role", tabbed ? "tabpanel" : "region");
    $("panel-manage").setAttribute("aria-labelledby", tabbed ? "tab-manage" : "domainsLabel");
    [...$("tabs").querySelectorAll("[role=tab]")].forEach((b) => {
      const sel = b.dataset.tab === activeTab;
      b.setAttribute("aria-selected", sel ? "true" : "false");
      b.tabIndex = sel ? 0 : -1;
    });
    $("masterToggle").checked = on;
    document.body.classList.toggle("is-off", !on);
  }
  function setTab(name, focus) {
    activeTab = name; ui.tab = name; saveUI();
    renderState();
    if (focus) $("tab-" + name).focus();
  }
  function onTabKeys(e) {
    const tabs = [...$("tabs").querySelectorAll("[role=tab]")];
    const i = tabs.indexOf(document.activeElement);
    if (i < 0) return;
    let j = null;
    if (e.key === "ArrowRight") j = (i + 1) % tabs.length;
    else if (e.key === "ArrowLeft") j = (i - 1 + tabs.length) % tabs.length;
    else if (e.key === "Home") j = 0;
    else if (e.key === "End") j = tabs.length - 1;
    if (j == null) return;
    e.preventDefault();
    setTab(tabs[j].dataset.tab, true);
  }

  function renderHero() {
    const c = cfg();
    const t = c ? (c.original ? STOCK_LOOK : c.theme) : settings.seedTheme;
    if (t) paintMock(t);
    if (!c) return;
    if (c.original) {
      $("themeName").textContent = "BM's own look";
      $("themeName").title = "";
      $("themeMode").textContent = settings.smoothNav !== false ? "Smooth pages" : "";
      $("themeName").parentElement.classList.remove("is-custom");
      return;
    }
    const name = presetName(c);
    $("themeName").textContent = name || "Custom look";
    $("themeName").title = name ? "" : "Edited by hand. Save it to reuse it.";
    $("themeMode").textContent = MODE_WORD[c.theme.mode] || "";
    $("themeName").parentElement.classList.toggle("is-custom", !name);
  }

  // The id of a preset / saved theme whose look is exactly `theme`, else null —
  // so a new domain seeded from the last-applied preset shows that preset's name.
  function matchingThemeId(theme) {
    const key = (t) => JSON.stringify(ENGINE.themeFields(ENGINE.normalizeTheme(t)));
    const k = key(theme);
    const hit = ENGINE.PRESETS.concat(settings.customThemes).find((p) => key(p) === k);
    return hit ? hit.id : null;
  }

  function addDomain(host, original) {
    if (!host || settings.domains[host]) return;
    const theme = ENGINE.normalizeTheme(settings.seedTheme);
    settings.domains[host] = {
      theme: theme,
      autoContrast: false, label: "", presetId: matchingThemeId(theme),
      original: !!original, env: "auto", tz: { instance: "", sites: [] }
    };
    // "only smooth page changes" needs them on
    if (original) settings.smoothNav = true;
    save(); renderAll();
  }
  // Removal applies immediately (so the BM reverts live) with an Undo toast
  // instead of a confirm dialog. Undo restores the exact profile and list order.
  function removeDomain(host, kb, from) {
    const prev = settings.domains[host]; if (!prev) return;
    const order = Object.keys(settings.domains);
    delete settings.domains[host];
    save(); renderAll();
    toast("Stopped theming " + host, (kb2) => {
      if (settings.domains[host]) return;
      const next = {};
      order.forEach((k) => { if (k === host) next[k] = prev; else if (settings.domains[k]) next[k] = settings.domains[k]; });
      for (const k in settings.domains) if (!(k in next)) next[k] = settings.domains[k];
      settings.domains = next;
      save(); renderAll();
      if (kb2) {
        if (from === "status" && host === currentHost && settings.enabled) $("removeCurrentBtn").focus();
        else { const x = [...$("domainList").querySelectorAll("button[data-host]")].find((b) => b.dataset.host === host); if (x) x.focus(); }
      }
    }, kb);
  }

  /* ---------- presets + custom themes ---------- */
  function presetButtons() { return [...$("presetGrid").querySelectorAll(".preset")]; }
  function focusPreset(id) {
    const b = presetButtons().find((x) => x.dataset.id === id);
    if (b) { setRoving(b); b.focus(); }
  }
  // Roving tabindex: the grid is one Tab stop; arrow keys move between tiles.
  function setRoving(target) { presetButtons().forEach((b) => { b.tabIndex = b === target ? 0 : -1; }); }
  function markActivePreset() {
    const c = cfg(), id = c ? c.presetId : null;
    let active = null;
    const btns = presetButtons();
    btns.forEach((b) => { const on = b.dataset.id === id; b.setAttribute("aria-pressed", on ? "true" : "false"); if (on) active = b; });
    const focused = btns.find((b) => b === document.activeElement);
    setRoving(focused || active || btns[0]);
    peek(null);
  }
  // The heading shows the theme under the pointer / focus, else the current one.
  function peek(name) {
    const c = cfg();
    $("presetPeek").textContent = name || (c ? (presetName(c) || "Custom look") : "");
  }

  function buildPresets() {
    const grid = $("presetGrid");
    const focusedCell = document.activeElement && grid.contains(document.activeElement) ? document.activeElement.closest(".preset-cell") : null;
    const focusId = focusedCell ? focusedCell.dataset.id : null;
    const addWasFocused = document.activeElement && document.activeElement.id === "saveThemeBtn";
    const formOpen = !$("saveThemeRow").classList.contains("hidden");
    grid.replaceChildren();
    const mk = (item, isCustom) => {
      const hdr = h("span", { class: "pt-hdr" });
      hdr.style.background = tileHeader(item);
      const card = h("span", { class: "pt-card" });
      card.style.background = cardFor(item);
      const acc = h("span", { class: "pt-acc" });
      acc.style.background = item.accent;
      const body = h("span", { class: "pt-body" }, [card, acc]);
      body.style.background = surfaceFor(item);
      const check = h("span", { class: "pt-check" }, [icon("i-check")]);
      const label = item.name + " · " + (MODE_WORD[item.mode] || "Light") + (isCustom ? " · saved theme" : "");
      const btn = h("button", {
        type: "button", class: "preset", "data-id": item.id, "aria-pressed": "false",
        title: label, "aria-label": label
      }, [hdr, body, check]);
      btn.addEventListener("click", () => applyPreset(item));
      btn.addEventListener("mouseenter", () => peek(item.name));
      btn.addEventListener("focus", () => peek(item.name));
      btn.addEventListener("mouseleave", () => peek(null));
      btn.addEventListener("blur", () => peek(null));
      const cell = h("div", { class: "preset-cell" + (isCustom ? " custom" : ""), "data-id": item.id }, [btn]);
      if (isCustom) {
        btn.setAttribute("aria-keyshortcuts", "Delete");
        const del = h("button", { type: "button", class: "preset-del", title: "Delete theme", "aria-label": "Delete theme " + item.name }, [icon("i-x")]);
        del.addEventListener("click", (e) => deleteCustom(item.id, viaKeyboard(e)));
        cell.appendChild(del);
      }
      grid.appendChild(cell);
    };
    ENGINE.PRESETS.forEach((p) => mk(p, false));
    settings.customThemes.forEach((t) => mk(t, true));
    const add = h("button", {
      type: "button", class: "preset-add", id: "saveThemeBtn", title: "Save current look as a theme",
      "aria-label": "Save current look as a theme", "aria-expanded": formOpen ? "true" : "false", "aria-controls": "saveThemeRow"
    }, [icon("i-plus")]);
    add.addEventListener("click", () => { if ($("saveThemeRow").classList.contains("hidden")) openSaveForm(); else closeSaveForm(true); });
    grid.appendChild(h("div", { class: "preset-cell" }, [add]));
    markActivePreset();
    if (focusId) focusPreset(focusId);
    else if (addWasFocused) add.focus();
  }

  function onPresetKeys(e) {
    const btns = presetButtons();
    const i = btns.indexOf(document.activeElement);
    if (i < 0) return;
    if (e.key === "Delete" || e.key === "Backspace") {
      const cell = btns[i].closest(".preset-cell");
      if (cell && cell.classList.contains("custom")) { e.preventDefault(); deleteCustom(cell.dataset.id, true); }
      return;
    }
    const cols = getComputedStyle($("presetGrid")).gridTemplateColumns.split(" ").length || 4;
    const moves = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols };
    let j;
    if (e.key in moves) j = i + moves[e.key];
    else if (e.key === "Home") j = 0;
    else if (e.key === "End") j = btns.length - 1;
    else return;
    e.preventDefault();
    j = Math.max(0, Math.min(btns.length - 1, j));
    setRoving(btns[j]); btns[j].focus();
  }

  function applyPreset(item) {
    const c = cfg(); if (!c) return;
    c.theme = ENGINE.themeFields(item);
    c.presetId = item.id;
    settings.seedTheme = clone(c.theme);
    save(); buildSections(); syncControls(); renderDomainList();
  }

  // Deleting applies immediately with an Undo toast. Undo puts the theme back
  // at its old position and re-links domains that were using it (if their look
  // hasn't been edited since).
  function deleteCustom(id, kb) {
    const idx = settings.customThemes.findIndex((t) => t.id === id);
    if (idx < 0) return;
    const theme = settings.customThemes[idx];
    const users = Object.keys(settings.domains).filter((host) => settings.domains[host].presetId === id);
    settings.customThemes.splice(idx, 1);
    users.forEach((host) => { settings.domains[host].presetId = null; });
    save(); buildPresets(); refreshChrome(); renderDomainList();
    if (kb) { const b = presetButtons()[Math.min(idx + ENGINE.PRESETS.length, presetButtons().length - 1)]; if (b) { setRoving(b); b.focus(); } }
    toast("Deleted “" + theme.name + "”", (kb2) => {
      if (settings.customThemes.some((t) => t.id === id)) return;
      settings.customThemes.splice(Math.min(idx, settings.customThemes.length), 0, theme);
      const same = JSON.stringify(ENGINE.themeFields(theme));
      users.forEach((host) => {
        const d = settings.domains[host];
        if (d && !d.presetId && JSON.stringify(ENGINE.themeFields(d.theme)) === same) d.presetId = id;
      });
      save(); buildPresets(); refreshChrome(); renderDomainList();
      if (kb2) focusPreset(id);
    }, kb);
  }

  function openSaveForm() {
    $("saveThemeRow").classList.remove("hidden");
    $("saveThemeBtn").setAttribute("aria-expanded", "true");
    $("saveThemeName").value = "";
    $("saveThemeName").focus();
  }
  function closeSaveForm(refocus) {
    $("saveThemeRow").classList.add("hidden");
    $("saveThemeBtn").setAttribute("aria-expanded", "false");
    if (refocus) $("saveThemeBtn").focus();
  }
  function commitSaveTheme(kb) {
    const c = cfg(); if (!c) return;
    const name = $("saveThemeName").value.trim() || "My theme";
    const t = ENGINE.normalizeCustom(Object.assign(ENGINE.themeFields(c.theme), { name: name }));
    settings.customThemes.push(t);
    c.presetId = t.id;
    save(); closeSaveForm(false); buildPresets(); refreshChrome(); renderDomainList();
    toast("Saved “" + t.name + "”");
    if (kb) focusPreset(t.id);
  }

  /* ---------- section controls ---------- */
  const SHORT_SECTION = { header: "Header", rail: "Icon rail", menu: "Menu", content: "Page", card: "Cards", button: "Buttons" };
  function buildSections() {
    const grid = $("sectionGrid"); grid.replaceChildren();
    const c = cfg(); if (!c) return;
    ENGINE.SECTION_DEFS.forEach((def) => {
      const sec = c.theme.sections[def.key];
      const id = "sec-" + def.key;
      const onEl = h("input", { type: "checkbox", id: id, role: "switch", "aria-label": def.label });
      onEl.checked = !!sec.on;
      const colEl = h("input", { type: "color", "aria-label": def.label + " colour", title: "Pick a colour (turns this on)" });
      colEl.value = sec.color;
      const row = h("div", { class: "sec-row" + (sec.on ? "" : " off"), title: def.label }, [
        h("label", { class: "switch small" }, [onEl, h("span", { class: "slider", "aria-hidden": "true" })]),
        h("label", { class: "sec-name", for: id, text: SHORT_SECTION[def.key] || def.label }),
        colEl
      ]);
      onEl.addEventListener("change", () => {
        sec.on = onEl.checked; c.presetId = null;
        row.classList.toggle("off", !onEl.checked);
        seedAndSave();
      });
      colEl.addEventListener("input", () => {
        sec.color = colEl.value; sec.on = true; onEl.checked = true;
        row.classList.remove("off"); c.presetId = null; seedAndSave();
      });
      grid.appendChild(row);
    });
  }

  /* ---------- editing ---------- */
  function seedAndSave() {
    const c = cfg(); if (c) settings.seedTheme = clone(c.theme);
    save(); refreshChrome(); renderDomainList();
  }
  function setTheme(key, val) {
    const c = cfg(); if (!c) return;
    c.theme[key] = val; c.presetId = null;
    seedAndSave(); syncControls();
  }

  // Everything that mirrors the current theme but isn't a form control.
  function refreshChrome() {
    markActivePreset();
    renderHero();
    renderBadges();
  }

  function syncControls() {
    $("masterToggle").checked = settings.enabled;
    const c = cfg();
    if (c) {
      const t = c.theme;
      [...$("modeSeg").children].forEach((b) => b.setAttribute("aria-pressed", b.dataset.mode === t.mode ? "true" : "false"));
      $("accent").value = t.accent;
      $("headerGradient").checked = !!t.headerGradient;
      $("gradFrom").value = t.gradFrom;
      $("gradTo").value = t.gradTo;
      const ang = t.gradAngle == null ? 100 : t.gradAngle;
      $("gradAngle").value = ang;
      $("gradAngleVal").textContent = ang + "°";
      $("gradPreview").style.background = ENGINE.gradientCSS(Object.assign({}, t, { headerGradient: true }));
      $("surfaceTint").value = t.surfaceTint;
      $("darkSurface").value = t.darkSurface;
      $("pageWash").checked = !!t.pageWash;
      $("radius").value = t.radius;
      $("radiusVal").textContent = t.radius + "px";
      $("autoContrast").checked = !!c.autoContrast;
      $("smoothNav").checked = settings.smoothNav !== false;
      $("restyle").checked = !c.original;
      $("restyleSub").textContent = c.original ? "Off: BM keeps its own look" : "Colours and dark mode";
      $("originalNote").textContent = !c.original ? ""
        : settings.smoothNav !== false ? "This Business Manager keeps its own look. It only gets the fade between pages and the loading bar."
        : "This Business Manager keeps its own look, and Smooth page changes are off in the Fix tab, so nothing is added.";
      show("originalNote", !!c.original);

      const dark = isDark(t);
      $("gradRow").classList.toggle("hidden", !t.headerGradient);
      $("tintRow").classList.toggle("hidden", dark);
      $("darkRow").classList.toggle("hidden", !dark);
      $("autoContrastTag").textContent = dark ? "Repairs leftover unreadable spots" : "Dark mode only";

      // Folded "Customize" shows the accent and header at a glance.
      const a = h("i"); a.style.background = t.accent;
      const g = h("i", { class: "bar" }); g.style.background = ENGINE.gradientCSS(t);
      $("customPeek").replaceChildren(a, g);
    }
    document.body.classList.toggle("is-original", !!(c && c.original));
    refreshChrome();
  }

  function renderBadges() {
    const c = cfg();
    const n = c ? ENGINE.SECTION_DEFS.filter((d) => c.theme.sections[d.key] && c.theme.sections[d.key].on).length : 0;
    $("sectionsCount").textContent = String(n);
    $("sectionsCount").classList.toggle("hidden", !n);
    $("domainCount").textContent = String(Object.keys(settings.domains).length);
    const f = currentHost ? (fixesAll[currentHost] || []).length : 0;
    $("fixCount").textContent = String(f);
    $("fixCount").classList.toggle("hidden", !f);
  }

  /* ---------- manage: domain list ---------- */
  function renderDomainList() {
    const list = $("domainList");
    list.replaceChildren();
    const hosts = Object.keys(settings.domains);
    if (!hosts.length) {
      list.appendChild(h("div", { class: "domain-empty", text: "No Business Managers added yet." }));
      return;
    }
    hosts.forEach((host) => {
      const d = settings.domains[host];
      const here = host === currentHost;
      const t = d.original ? STOCK_LOOK : d.theme || {};
      const x = h("button", { type: "button", class: "icon-btn danger", "data-host": host, title: "Stop theming " + host, "aria-label": "Remove " + host }, [icon("i-x")]);
      x.addEventListener("click", (e) => removeDomain(host, viaKeyboard(e), "list"));
      const swH = h("i"); swH.style.background = tileHeader(t);
      const swB = h("b"); swB.style.background = surfaceFor(t);
      const meta = [themeLabel(d), d.original ? "" : MODE_WORD[t.mode] || ""];
      if (d.autoContrast) meta.push("auto-fix");
      if (here) meta.push("this tab");
      list.appendChild(h("div", { class: "domain-row" + (here ? " current" : "") }, [
        h("span", { class: "dr-sw", "aria-hidden": "true" }, [swH, swB]),
        h("div", { class: "dr-main" }, [
          h("div", { class: "dr-host", title: host, text: host }),
          h("div", { class: "dr-theme", text: meta.filter(Boolean).join(" · ") })
        ]),
        x
      ]));
    });
  }

  /* ---------- messages + share ---------- */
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

  /* ---------- page check (talks to the content script in the active tab) ---------- */
  let tabId = null;
  let fixesAll = {};       // { host: [rules] } saved page fixes
  function sendToPage(m) {
    return new Promise((res) => {
      if (tabId == null) { res(null); return; }
      try {
        chrome.tabs.sendMessage(tabId, Object.assign({ sfccThemer: 1 }, m), { frameId: 0 }, (resp) => {
          if (chrome.runtime.lastError || !resp) res(null); else res(resp);
        });
      } catch (e) { res(null); }
    });
  }
  const NO_PAGE = "Couldn't reach the page. Reload it and try again.";
  const INACTIVE = "This page isn't being themed right now.";
  const plural = (n, one, many) => n + " " + (n === 1 ? one : many);

  async function runScan() {
    const btn = $("scanBtn");
    btn.disabled = true; $("scanLabel").textContent = "Scanning…";
    const r = await sendToPage({ type: "scan" });
    btn.disabled = false; $("scanLabel").textContent = "Scan again";
    renderScan(r);
  }
  function resultMsg(kind, iconId, text) {
    return h("div", { class: "result-msg " + kind }, [icon(iconId), h("span", { text: text })]);
  }
  function stat(n, label, bad) {
    return h("div", { class: "stat" + (bad ? " bad" : "") }, [h("b", { text: String(n) }), h("span", { text: label })]);
  }
  function renderScan(r) {
    $("scanResult").classList.remove("hidden");
    const head = $("scanHead"), list = $("scanList"), acts = $("scanActions");
    head.replaceChildren(); list.replaceChildren(); acts.replaceChildren();
    if (!r || !r.ok) {
      head.appendChild(resultMsg("err", "i-warn", r && r.error === "inactive" ? INACTIVE : NO_PAGE));
      return;
    }
    if (!r.issues && !r.autoFixed) {
      head.appendChild(resultMsg("ok", "i-ok", "Everything on this screen is readable."));
      return;
    }
    head.appendChild(stat(r.issues, "hard to read", r.issues > 0));
    if (r.autoFixed) head.appendChild(stat(r.autoFixed, "auto-fixed"));
    r.sample.slice(0, 5).forEach((s) => {
      list.appendChild(h("li", null, [
        h("span", { class: "ratio", text: s.kind === "bg" ? "light bg" : s.ratio + ":1" }),
        s.sel ? h("span", { class: "where", title: s.sel, text: s.sel })
              : h("span", { class: "where none", text: "No stable selector · use Pick" })
      ]));
    });
    if (r.issues > 5) list.appendChild(h("li", { class: "more", text: "+" + (r.issues - 5) + " more" }));
    if (r.issues) acts.appendChild(actBtn("i-eye", "Show", "Outline them on the page", async () => {
      const x = await sendToPage({ type: "highlight" });
      if (!x) toast(NO_PAGE);
    }));
    if (r.rules.length) acts.appendChild(actBtn("i-check", "Save all", "Save " + plural(r.rules.length, "fix", "fixes") + " for this domain", saveScanFixes));
    acts.appendChild(actBtn("i-copy", "Report", "Copy a report to paste into a GitHub issue", async () => {
      const ok = await writeClipboard(reportText(r));
      toast(ok ? "Report copied" : "Couldn't copy the report");
    }));
  }
  function actBtn(iconId, label, title, fn) {
    const b = h("button", { type: "button", class: "act", title: title }, [icon(iconId), h("span", { text: label })]);
    b.addEventListener("click", fn);
    return b;
  }
  async function saveScanFixes() {
    const prev = (fixesAll[currentHost] || []).slice();
    const r = await sendToPage({ type: "fixAll" });
    if (!r || !r.ok) { toast(NO_PAGE); return; }
    await loadFixes(); renderFixes();
    toast("Saved " + plural(r.saved, "fix", "fixes"), () => setHostFixes(prev));
    runScan();
  }
  function appVersion() {
    try { return chrome.runtime.getManifest().version; } catch (e) { return ""; }
  }
  // Plain-text report for a GitHub issue. Only the screen's pipeline name is
  // included: no host, site id or query string.
  function reportText(r) {
    const c = cfg();
    const lines = [
      "SFCC BM Companion " + appVersion() + " — page check",
      "BM release: " + (r.release || "unknown"),
      "Screen: " + r.screen,
      "Theme: " + themeLabel(c) + " (" + r.mode + ")",
      "Hard to read: " + r.issues + (r.autoFixed ? " · repaired by auto-fix: " + r.autoFixed : ""),
      ""
    ];
    r.sample.forEach((s) => lines.push("- " + (s.kind === "bg" ? "light background " + s.bg : "text " + s.ratio + ":1  " + s.fg + " on " + s.bg) + "  " + (s.sel || "(no stable selector)")));
    if (r.rules.length) {
      lines.push("", "Suggested rules (rules/rules.json format):");
      r.rules.slice(0, 40).forEach((x) => lines.push(JSON.stringify(x)));
    }
    return lines.join("\n");
  }
  async function startPick() {
    const r = await sendToPage({ type: "pick" });
    if (r && r.ok) window.close();
    else toast(r && r.error === "inactive" ? INACTIVE : NO_PAGE);
  }

  /* ---------- saved fixes ---------- */
  function loadFixes() {
    return new Promise((res) => {
      try { chrome.storage.local.get("sfccThemerFixes", (r) => { fixesAll = ENGINE.normalizeFixes(r && r.sfccThemerFixes); res(); }); }
      catch (e) { res(); }
    });
  }
  // Read-modify-write so another domain's fixes (or a picker save) aren't lost.
  function setHostFixes(list) {
    return new Promise((res) => {
      try {
        chrome.storage.local.get("sfccThemerFixes", (r) => {
          const all = ENGINE.normalizeFixes(r && r.sfccThemerFixes);
          const next = ENGINE.normalizeRules(list, 300);
          if (next.length) all[currentHost] = next; else delete all[currentHost];
          chrome.storage.local.set({ sfccThemerFixes: all }, () => { fixesAll = all; renderFixes(); res(); });
        });
      } catch (e) { res(); }
    });
  }
  function renderFixes() {
    const n = currentHost ? (fixesAll[currentHost] || []).length : 0;
    $("fixesRow").classList.toggle("hidden", !n);
    $("fixesText").textContent = plural(n, "saved fix", "saved fixes") + " on this domain";
    renderBadges();
  }
  function undoLastFix() {
    const prev = (fixesAll[currentHost] || []).slice();
    if (!prev.length) return;
    setHostFixes(prev.slice(0, -1)).then(() => toast("Removed the last fix", () => setHostFixes(prev)));
  }
  function clearFixes(kb) {
    const prev = (fixesAll[currentHost] || []).slice();
    if (!prev.length) return;
    setHostFixes([]).then(() => toast("Cleared " + plural(prev.length, "fix", "fixes"), () => setHostFixes(prev), kb));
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
  function toggleImport(open) {
    $("importArea").classList.toggle("hidden", !open);
    $("importToggleBtn").setAttribute("aria-expanded", open ? "true" : "false");
    if (open) $("importText").focus();
  }

  /* ---------- folds ---------- */
  function restoreFolds() {
    ["customizeWrap", "sectionsWrap", "partsWrap"].forEach((id) => {
      if (ui[id]) $(id).open = true;
      $(id).addEventListener("toggle", () => { ui[id] = $(id).open; saveUI(); });
    });
  }

  /* ---------- wire ---------- */
  function wireAbout() {
    const v = appVersion();
    $("aboutVersion").textContent = v ? "v" + v : "";
    if (/^https:\/\//.test(SUPPORT_URL)) {
      $("supportLink").href = SUPPORT_URL;
      $("supportLink").classList.remove("hidden");
    }
  }
  function wire() {
    wireAbout();
    $("masterToggle").addEventListener("change", (e) => { settings.enabled = e.target.checked; save(); renderAll(); });
    $("turnOnBtn").addEventListener("click", (e) => {
      settings.enabled = true; save(); renderAll();
      if (viaKeyboard(e)) $("masterToggle").focus();
    });
    $("addCurrentBtn").addEventListener("click", (e) => {
      addDomain(currentHost);
      if (viaKeyboard(e)) $("tab-" + activeTab).focus();
    });
    $("addSmoothBtn").addEventListener("click", (e) => {
      addDomain(currentHost, true);
      if (viaKeyboard(e)) $("tab-" + activeTab).focus();
    });
    $("restyle").addEventListener("change", (e) => {
      const c = cfg(); if (!c) return;
      c.original = !e.target.checked;
      if (c.original) settings.smoothNav = true;
      save(); syncControls(); renderDomainList();
    });
    $("removeCurrentBtn").addEventListener("click", (e) => removeDomain(currentHost, viaKeyboard(e), "status"));

    $("tabs").addEventListener("keydown", onTabKeys);
    [...$("tabs").querySelectorAll("[role=tab]")].forEach((b) => b.addEventListener("click", () => setTab(b.dataset.tab)));

    [...$("modeSeg").children].forEach((b) => b.addEventListener("click", () => setTheme("mode", b.dataset.mode)));
    $("accent").addEventListener("input", (e) => setTheme("accent", e.target.value));
    $("headerGradient").addEventListener("change", (e) => setTheme("headerGradient", e.target.checked));
    $("gradFrom").addEventListener("input", (e) => setTheme("gradFrom", e.target.value));
    $("gradTo").addEventListener("input", (e) => setTheme("gradTo", e.target.value));
    $("gradAngle").addEventListener("input", (e) => {
      $("gradAngleVal").textContent = e.target.value + "°";
      setTheme("gradAngle", parseInt(e.target.value, 10));
    });
    $("surfaceTint").addEventListener("input", (e) => setTheme("surfaceTint", e.target.value));
    $("darkSurface").addEventListener("input", (e) => setTheme("darkSurface", e.target.value));
    $("pageWash").addEventListener("change", (e) => setTheme("pageWash", e.target.checked));
    $("radius").addEventListener("input", (e) => { $("radiusVal").textContent = e.target.value + "px"; setTheme("radius", parseInt(e.target.value, 10)); });
    $("autoContrast").addEventListener("change", (e) => { const c = cfg(); if (c) { c.autoContrast = e.target.checked; save(); renderDomainList(); } });
    $("smoothNav").addEventListener("change", (e) => { settings.smoothNav = e.target.checked; save(); syncControls(); });

    $("presetGrid").addEventListener("keydown", onPresetKeys);
    $("saveThemeGo").addEventListener("click", (e) => commitSaveTheme(viaKeyboard(e)));
    $("saveThemeCancel").addEventListener("click", () => closeSaveForm(true));
    $("saveThemeName").addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); commitSaveTheme(true); }
      else if (e.key === "Escape") { e.preventDefault(); closeSaveForm(true); }
    });

    $("addDomainBtn").addEventListener("click", () => {
      const v = $("addDomainInput").value.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/[/?#].*$/, "").replace(/:\d+$/, "");
      if (!v) { msg("domainMsg", "Type a Business Manager host first.", false); return; }
      if (!/^[a-z0-9.-]+$/.test(v) || !BM_RE.test(v)) { msg("domainMsg", "Not a Commerce Cloud / demandware host.", false); return; }
      if (settings.domains[v]) { msg("domainMsg", v + " is already added.", false); return; }
      $("addDomainInput").value = ""; addDomain(v); msg("domainMsg", "Added " + v, true);
    });
    $("addDomainInput").addEventListener("keydown", (e) => { if (e.key === "Enter") $("addDomainBtn").click(); });

    $("exportBtn").addEventListener("click", () => {
      if (!settings.customThemes.length) { msg("shareMsg", "Save a theme first (the + tile under Themes).", false); return; }
      const n = settings.customThemes.length;
      writeClipboard(ENGINE.exportConfig(settings)).then((ok) => msg("shareMsg",
        ok ? "Copied " + plural(n, "theme", "themes") + " as a code." : "Couldn't copy to the clipboard.", ok));
    });
    $("importToggleBtn").addEventListener("click", () => toggleImport($("importArea").classList.contains("hidden")));
    $("importBtn").addEventListener("click", () => {
      const res = ENGINE.importConfig(settings, $("importText").value.trim());
      if (!res.ok) { msg("shareMsg", res.error, false); return; }
      $("importText").value = ""; toggleImport(false);
      save(); buildPresets(); refreshChrome();
      msg("shareMsg", "Imported " + plural(res.added, "theme", "themes") + ".", true);
      $("importToggleBtn").focus();
    });

    $("scanBtn").addEventListener("click", runScan);
    $("pickBtn").addEventListener("click", startPick);
    $("fixesUndo").addEventListener("click", undoLastFix);
    $("fixesClear").addEventListener("click", (e) => clearFixes(viaKeyboard(e)));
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
    buildPresets(); buildSections(); syncControls(); renderDomainList();
    renderFixes(); renderPack(); renderHero();
    if (window.SFCCPOPUP_LABS) window.SFCCPOPUP_LABS.render();
  }
  async function boot() {
    settings = await get();
    await Promise.all([loadFixes(), loadPack()]);
    const start = () => {
      $("hostLabel").textContent = currentHost || "No Business Manager in this tab";
      if (currentHost) $("hostLabel").title = currentHost;
      wire(); restoreFolds(); renderAll();
      if (settings.rulePack && packStale()) checkPack();
    };
    // popup.html?tab=<id> shows the popup for that tab (used when the popup is
    // opened as a page, for testing); normally the active tab.
    const forced = parseInt(new URLSearchParams(location.search).get("tab"), 10);
    const findTab = (cb) => forced > 0 ? chrome.tabs.get(forced, (t) => { void chrome.runtime.lastError; cb(t ? [t] : []); })
      : chrome.tabs.query({ active: true, currentWindow: true }, cb);
    try {
      findTab((tabs) => {
        const tab = tabs && tabs[0];
        const url = tab && tab.url;
        if (url) {
          try {
            const host = new URL(url).hostname;
            if (BM_RE.test(host)) { currentHost = host; tabId = tab.id; }
          } catch (e) {}
        }
        start();
      });
    } catch (e) { start(); }
  }
  // For popup-labs.js (the Tools tab lives in its own file).
  window.SFCCPOPUP = {
    get settings() { return settings; }, get host() { return currentHost; }, get tabId() { return tabId; },
    cfg, save, h, icon, toast, viaKeyboard, appVersion, NEW_ISSUE_URL, renderDomainList, renderAll
  };
  boot();
})();
