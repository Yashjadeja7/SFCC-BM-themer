/* SFCC BM Themer — popup (v2). Per-domain profiles, custom themes (incl. custom
   gradients), domain management, and share (export/import). */
(function () {
  "use strict";
  const ENGINE = window.SFCCTHEMER;
  const $ = (id) => document.getElementById(id);
  const clone = ENGINE.clone;
  const BM_RE = /(^|\.)(commercecloud\.salesforce\.com|demandware\.net)$/i;

  let settings = null;
  let currentHost = null;   // BM host of the active tab (or null)

  /* ---------- storage ---------- */
  function get() {
    return new Promise((res) => {
      try {
        chrome.storage.local.get("sfccThemer", (r) => res(ENGINE.normalizeSettings(r && r.sfccThemer).settings));
      } catch (e) { res(clone(ENGINE.DEFAULT_SETTINGS)); }
    });
  }
  function save() { try { chrome.storage.local.set({ sfccThemer: settings }); } catch (e) {} }

  function cfg() { return currentHost ? settings.domains[currentHost] : null; }
  function isAdded() { return !!cfg(); }

  /* ---------- theme label ---------- */
  function themeLabel(c) {
    if (!c) return "";
    if (c.presetId) {
      const b = ENGINE.PRESETS.find((p) => p.id === c.presetId);
      if (b) return b.name;
      const cu = settings.customThemes.find((t) => t.id === c.presetId);
      if (cu) return cu.name;
    }
    return "Custom";
  }

  /* ---------- domain gate ---------- */
  function renderDomainStatus() {
    const box = $("domainStatus");
    box.innerHTML = "";
    if (!currentHost) {
      box.innerHTML = `<div class="gate-note">Open a Business Manager tab to add and theme it. You can still manage saved domains and themes below.</div>`;
      $("editor").classList.add("hidden");
      return;
    }
    if (!isAdded()) {
      const btn = document.createElement("button");
      btn.className = "add-cta";
      btn.textContent = "＋ Add this Business Manager";
      btn.addEventListener("click", () => addDomain(currentHost));
      box.appendChild(btn);
      const note = document.createElement("div");
      note.className = "gate-note";
      note.textContent = "The themer only styles BM domains you add — so your other environments stay untouched.";
      box.appendChild(note);
      $("editor").classList.add("hidden");
      return;
    }
    // active
    const chip = document.createElement("div");
    chip.className = "active-chip";
    chip.innerHTML = `<div class="ac-left"><span class="ac-dot"></span><span class="ac-host">${currentHost}</span></div>` +
      `<button class="ac-remove">Remove</button>`;
    chip.querySelector(".ac-remove").addEventListener("click", () => removeDomain(currentHost));
    box.appendChild(chip);
    $("editor").classList.toggle("hidden", !settings.enabled);
  }

  function addDomain(host) {
    if (!host || settings.domains[host]) return;
    settings.domains[host] = {
      theme: ENGINE.normalizeTheme(settings.seedTheme),
      autoContrast: false, label: "", presetId: null
    };
    save(); renderAll();
  }
  function removeDomain(host) {
    delete settings.domains[host];
    save(); renderAll();
  }

  /* ---------- presets + custom themes ---------- */
  function buildPresets() {
    const grid = $("presetGrid");
    grid.innerHTML = "";
    const c = cfg();
    const mk = (item, isCustom) => {
      const el = document.createElement("div");
      el.className = "preset" + (isCustom ? " custom" : "") + (c && c.presetId === item.id ? " active" : "");
      el.dataset.id = item.id;
      el.innerHTML = `<div class="swatch" style="background:${ENGINE.gradientCSS(item)}"></div><div class="pname">${item.name}</div>`;
      el.addEventListener("click", () => applyPreset(item));
      if (isCustom) {
        const del = document.createElement("div");
        del.className = "del"; del.textContent = "✕"; del.title = "Delete theme";
        del.addEventListener("click", (e) => { e.stopPropagation(); deleteCustom(item.id); });
        el.appendChild(del);
      }
      grid.appendChild(el);
    };
    ENGINE.PRESETS.forEach((p) => mk(p, false));
    settings.customThemes.forEach((t) => mk(t, true));
  }

  function applyPreset(item) {
    const c = cfg(); if (!c) return;
    c.theme = ENGINE.themeFields(item);
    c.presetId = item.id;
    settings.seedTheme = clone(c.theme);
    save(); buildSections(); syncControls(); buildPresets(); renderDomainList();
  }

  function deleteCustom(id) {
    settings.customThemes = settings.customThemes.filter((t) => t.id !== id);
    for (const h in settings.domains) if (settings.domains[h].presetId === id) settings.domains[h].presetId = null;
    save(); buildPresets(); renderDomainList();
  }

  function startSaveTheme() {
    const btn = $("saveThemeBtn");
    if (document.getElementById("saveThemeRow")) return;
    const row = document.createElement("div");
    row.id = "saveThemeRow"; row.className = "add-row"; row.style.marginTop = "8px";
    row.innerHTML = `<input type="text" id="saveThemeName" placeholder="name this theme…" maxlength="24">` +
      `<button class="chip-btn" id="saveThemeGo">Save</button>`;
    btn.after(row);
    const input = $("saveThemeName");
    input.focus();
    const go = () => {
      const name = input.value.trim() || "My theme";
      const c = cfg(); if (!c) return;
      const t = ENGINE.normalizeCustom(Object.assign(ENGINE.themeFields(c.theme), { name: name }));
      settings.customThemes.push(t);
      c.presetId = t.id;
      save(); row.remove(); buildPresets(); renderDomainList();
    };
    $("saveThemeGo").addEventListener("click", go);
    input.addEventListener("keydown", (e) => { if (e.key === "Enter") go(); if (e.key === "Escape") row.remove(); });
  }

  /* ---------- section controls ---------- */
  function buildSections() {
    const grid = $("sectionGrid"); grid.innerHTML = "";
    const c = cfg(); if (!c) return;
    ENGINE.SECTION_DEFS.forEach((def) => {
      const sec = c.theme.sections[def.key];
      const row = document.createElement("div");
      row.className = "sec-row" + (sec.on ? "" : " off");
      row.innerHTML =
        `<label class="switch small"><input type="checkbox" class="sec-on" ${sec.on ? "checked" : ""}><span class="slider"></span></label>` +
        `<span class="sec-name">${def.label}</span>` +
        `<input type="color" class="sec-color" value="${sec.color}" ${sec.on ? "" : "disabled"}>`;
      const onEl = row.querySelector(".sec-on"), colEl = row.querySelector(".sec-color");
      onEl.addEventListener("change", () => {
        sec.on = onEl.checked; c.presetId = null;
        row.classList.toggle("off", !onEl.checked); colEl.disabled = !onEl.checked;
        seedAndSave();
      });
      colEl.addEventListener("input", () => {
        sec.color = colEl.value; sec.on = true; onEl.checked = true; colEl.disabled = false;
        row.classList.remove("off"); c.presetId = null; seedAndSave();
      });
      grid.appendChild(row);
    });
  }

  /* ---------- editing ---------- */
  function seedAndSave() {
    const c = cfg(); if (c) settings.seedTheme = clone(c.theme);
    save(); buildPresets(); renderDomainList();
  }
  function setTheme(key, val) {
    const c = cfg(); if (!c) return;
    c.theme[key] = val; c.presetId = null;
    seedAndSave(); syncControls();
  }

  function syncControls() {
    const c = cfg();
    $("masterToggle").checked = settings.enabled;
    if (!c) return;
    const t = c.theme;
    [...$("modeSeg").children].forEach((b) => b.classList.toggle("active", b.dataset.mode === t.mode));
    $("accent").value = t.accent;
    $("headerGradient").checked = !!t.headerGradient;
    $("gradFrom").value = t.gradFrom;
    $("gradTo").value = t.gradTo;
    $("gradAngle").value = t.gradAngle == null ? 100 : t.gradAngle;
    $("gradAngleVal").textContent = (t.gradAngle == null ? 100 : t.gradAngle) + "°";
    $("gradPreview").style.background = ENGINE.gradientCSS(t);
    $("surfaceTint").value = t.surfaceTint;
    $("darkSurface").value = t.darkSurface;
    $("pageWash").checked = !!t.pageWash;
    $("radius").value = t.radius;
    $("radiusVal").textContent = t.radius + "px";
    $("autoContrast").checked = !!c.autoContrast;

    const dark = t.mode === "dark" || (t.mode === "auto" && matchMedia("(prefers-color-scheme: dark)").matches);
    $("gradRow").classList.toggle("hidden", !t.headerGradient);
    $("tintRow").classList.toggle("hidden", dark);
    $("darkRow").classList.toggle("hidden", !dark);
    [...$("presetGrid").children].forEach((el) => el.classList.toggle("active", el.dataset.id === c.presetId));
  }

  /* ---------- manage: domain list ---------- */
  function renderDomainList() {
    const list = $("domainList");
    list.innerHTML = "";
    const hosts = Object.keys(settings.domains);
    if (!hosts.length) { list.innerHTML = `<div class="domain-empty">No domains added yet.</div>`; return; }
    hosts.forEach((h) => {
      const row = document.createElement("div");
      row.className = "domain-row" + (h === currentHost ? " current" : "");
      row.innerHTML = `<div style="min-width:0;"><div class="dr-host">${h}${h === currentHost ? " • this tab" : ""}</div>` +
        `<div class="dr-theme">${themeLabel(settings.domains[h])}${settings.domains[h].autoContrast ? " · auto-contrast" : ""}</div></div>` +
        `<button class="dr-x" title="Remove">✕</button>`;
      row.querySelector(".dr-x").addEventListener("click", () => removeDomain(h));
      list.appendChild(row);
    });
  }

  /* ---------- share ---------- */
  function msg(text, ok) {
    const m = $("shareMsg"); m.textContent = text; m.className = "share-msg " + (ok ? "ok" : "err");
    if (text) setTimeout(() => { if (m.textContent === text) { m.textContent = ""; m.className = "share-msg"; } }, 4000);
  }
  function copyText(text) {
    try {
      navigator.clipboard.writeText(text).then(() => msg("Copied " + settings.customThemes.length + " theme(s) to clipboard.", true),
        () => fallbackCopy(text));
    } catch (e) { fallbackCopy(text); }
  }
  function fallbackCopy(text) {
    const ta = document.createElement("textarea");
    ta.value = text; document.body.appendChild(ta); ta.select();
    let ok = false; try { ok = document.execCommand("copy"); } catch (e) {}
    ta.remove();
    msg(ok ? "Copied to clipboard." : "Couldn't copy — use Paste to import elsewhere.", ok);
  }

  /* ---------- wire ---------- */
  function wire() {
    $("masterToggle").addEventListener("change", (e) => { settings.enabled = e.target.checked; save(); renderAll(); });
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
    $("saveThemeBtn").addEventListener("click", startSaveTheme);

    $("addDomainBtn").addEventListener("click", () => {
      const v = $("addDomainInput").value.trim().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
      if (!v) return;
      if (!BM_RE.test(v)) { msg("That host isn't a Commerce Cloud / demandware domain.", false); return; }
      $("addDomainInput").value = ""; addDomain(v); msg("Added " + v, true);
    });
    $("addDomainInput").addEventListener("keydown", (e) => { if (e.key === "Enter") $("addDomainBtn").click(); });

    $("exportBtn").addEventListener("click", () => {
      if (!settings.customThemes.length) { msg("Save a theme first, then export.", false); return; }
      copyText(ENGINE.exportConfig(settings));
    });
    $("importToggleBtn").addEventListener("click", () => $("importArea").classList.toggle("hidden"));
    $("importBtn").addEventListener("click", () => {
      const res = ENGINE.importConfig(settings, $("importText").value.trim());
      if (!res.ok) { msg(res.error, false); return; }
      $("importText").value = ""; $("importArea").classList.add("hidden");
      save(); buildPresets();
      msg("Imported " + res.added + " theme(s).", true);
    });
  }

  /* ---------- boot ---------- */
  function renderAll() {
    renderDomainStatus();
    buildPresets(); buildSections(); syncControls(); renderDomainList();
  }
  async function boot() {
    settings = await get();
    try {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        const url = tabs && tabs[0] && tabs[0].url;
        if (url) { try { const h = new URL(url).hostname; if (BM_RE.test(h)) currentHost = h; } catch (e) {} }
        $("hostLabel").textContent = currentHost || "not on a Business Manager tab";
        wire(); renderAll();
      });
    } catch (e) { wire(); renderAll(); }
  }
  boot();
})();
