/* SFCC BM Companion — popup, Tools tab: switch tools on and off, and set
   their options (time zones, what to blur). Also Fix > "When BM changes". */
(function () {
  "use strict";
  const P = window.SFCCPOPUP, L = window.SFCCLABS, ENGINE = window.SFCCTHEMER;
  if (!P || !L) return;
  const $ = (id) => document.getElementById(id);
  const h = P.h;

  let labsState = {};
  try {
    chrome.storage.local.get("sfccThemerLabs", (r) => { labsState = (r && r.sfccThemerLabs) || {}; render(); });
    chrome.storage.onChanged.addListener((ch, area) => {
      if (area === "local" && ch.sfccThemerLabs) { labsState = ch.sfccThemerLabs.newValue || {}; renderPrivacy(); }
      if (area === "local" && ch.sfccThemer) takeZones(ch.sfccThemer.newValue);
    });
  } catch (e) {}
  function setState(patch) {
    labsState = Object.assign({}, labsState, patch);
    try { chrome.storage.local.set({ sfccThemerLabs: labsState }); } catch (e) {}
  }

  let zones = null;
  function zoneSelect(value, label, emptyText) {
    zones = zones || L.allZones();
    const sel = h("select", { class: "lab-select", "aria-label": label });
    if (emptyText) sel.appendChild(h("option", { value: "", text: emptyText }));
    const now = Date.now();
    zones.forEach((z) => {
      const o = h("option", { value: z, text: z.replace(/_/g, " ") + "  (" + L.offsetText(L.offsetMin(z, now)) + ")" });
      if (z === value) o.selected = true;
      sel.appendChild(o);
    });
    if (value && zones.indexOf(value) < 0) sel.insertBefore(h("option", { value: value, text: value, selected: "" }), sel.firstChild);
    return sel;
  }
  /* ---------- per experiment options ---------- */
  const askPage = (msg, cb) => {
    try { chrome.tabs.sendMessage(P.tabId, Object.assign({ sfccLabs: 1 }, msg), { frameId: 0 }, (r) => { void chrome.runtime.lastError; cb(!!(r && r.ok)); }); } catch (e) { cb(false); }
  };

  // Clocks reads the zones from BM while the popup is open: keep them, or the
  // popup's next save would put the old ones back.
  function takeZones(raw) {
    const c = P.cfg(), d = raw && ENGINE.normalizeSettings(raw).settings.domains[P.host];
    if (!c || !d || JSON.stringify(d.tz) === JSON.stringify(c.tz)) return;
    c.tz = d.tz;
    render();
  }
  let zonesOpen = false;
  function clockOptions(c) {
    const list = h("div", { class: "lab-sites" });
    const row = (name, tz, onRemove) => {
      const x = h("button", { type: "button", class: "icon-btn danger", title: "Remove " + name, "aria-label": "Remove " + name }, [P.icon("i-x")]);
      x.addEventListener("click", () => { onRemove(); P.save(); render(); });
      return h("div", { class: "lab-site" }, [
        h("span", { class: "lab-site-name", text: name }),
        h("span", { class: "lab-site-tz", text: L.zoneName(tz) + " · " + L.offsetText(L.offsetMin(tz, Date.now())) }), x]);
    };
    if (c.tz.instance) list.appendChild(row("Instance", c.tz.instance, () => { c.tz.instance = ""; }));
    c.tz.sites.forEach((s, i) => list.appendChild(row(s.name, s.tz, () => { c.tz.sites.splice(i, 1); })));

    const read = h("button", { type: "button", class: "btn", id: "labReadZones", text: c.tz.at ? "Read them again" : "Read them from BM" });
    read.addEventListener("click", () => {
      read.disabled = true; read.textContent = "Reading…";
      askPage({ id: "clocks", type: "read" }, (ok) => {
        if (!ok) P.toast("Couldn't reach the page. Reload it and try again.");
        setTimeout(() => { if (read.isConnected) render(); }, ok ? 6000 : 0);
      });
    });

    // By hand, for BM users who can't open the time zone settings.
    const nm = h("input", { type: "text", class: "text-input", maxlength: "60", placeholder: "Site ID", "aria-label": "Site ID, or empty for the instance", spellcheck: "false" });
    const tz = zoneSelect("", "Time zone", "Time zone…");
    const add = h("button", { type: "button", class: "icon-btn boxed", title: "Add", "aria-label": "Add time zone" }, [P.icon("i-plus")]);
    const msg = h("div", { class: "form-msg", role: "status" });
    add.addEventListener("click", () => {
      const n = nm.value.trim();
      if (!tz.value) { msg.textContent = "Pick a time zone."; msg.className = "form-msg err"; return; }
      if (!n) c.tz.instance = tz.value;
      else {
        c.tz.sites = c.tz.sites.filter((s) => (s.id || s.name).toLowerCase() !== n.toLowerCase());
        c.tz.sites.push({ id: n, name: n, tz: tz.value });
      }
      P.save(); render();
    });
    const fold = h("details", { class: "lab-more" }, [h("summary", { text: "Set one by hand" }),
      h("div", { class: "lab-add" }, [nm, tz, add]), msg,
      h("div", { class: "lab-hint", text: "Leave the site empty for the instance's zone." })]);
    fold.open = zonesOpen;
    fold.addEventListener("toggle", () => { zonesOpen = fold.open; });
    return [
      h("div", { class: "lab-hint", text: "Click the instance name in BM's header for every zone and a converter. Date fields and lists have your time under them." }),
      h("div", { class: "lab-opt" }, [h("span", { class: "lab-opt-label", text: "Time zones on this BM" }), list, h("div", {}, [read])]), fold];
  }

  function tabOptions() {
    const copy = h("button", { type: "button", class: "btn", id: "labCopyLink", text: "Copy a link to this screen" });
    copy.addEventListener("click", () => {
      chrome.tabs.get(P.tabId, (t) => {
        void chrome.runtime.lastError;
        const link = t && t.url ? L.cleanLink(t.url) : "";
        if (!link) { P.toast("Couldn't read this tab's address."); return; }
        navigator.clipboard.writeText(link).then(() => P.toast("Link copied, without the security token"), () => P.toast("Couldn't copy the link."));
      });
    });
    return [h("div", {}, [copy]), h("div", { class: "lab-hint", text: "BM puts a security token in every address. This leaves it out, so the link is safe to share." })];
  }

  let privacySwitch = null;
  function privacyOptions() {
    const rules = L.normalizePrivacy(labsState.privacyRules);
    const setRules = (r) => { setState({ privacyRules: r }); render(); };
    const sw = h("input", { type: "checkbox", role: "switch", id: "labPrivacyNow" });
    sw.checked = !!labsState.privacy;
    sw.addEventListener("change", () => setState({ privacy: sw.checked }));
    privacySwitch = sw;
    const groups = L.PRIVACY_GROUPS.map((g) => {
      const id = "lab-pv-" + g.id, box = h("input", { type: "checkbox", id: id });
      box.checked = rules.off.indexOf(g.id) < 0;
      box.addEventListener("change", () => setRules(Object.assign(rules, { off: box.checked ? rules.off.filter((x) => x !== g.id) : rules.off.concat(g.id) })));
      return h("label", { class: "lab-check", for: id }, [box, h("span", {}, [h("span", { text: g.name }), h("small", { text: g.eg })])]);
    });
    const chips = (key, title) => !rules[key].length ? null : h("div", { class: "lab-opt" }, [
      h("span", { class: "lab-opt-label", text: title }),
      h("div", { class: "lab-chips" }, rules[key].map((l) => {
        const b = h("button", { type: "button", class: "lab-chip", title: "Remove", "aria-label": "Remove " + l }, [h("span", { text: l }), P.icon("i-x")]);
        b.addEventListener("click", () => setRules(Object.assign(rules, { [key]: rules[key].filter((x) => x !== l) })));
        return b;
      }))]);
    return [h("div", { class: "lab-opt lab-inline" }, [
      h("label", { class: "lab-opt-label", for: "labPrivacyNow", text: "Blur now, on every BM" }),
      h("label", { class: "switch small" }, [sw, h("span", { class: "slider", "aria-hidden": "true" })])
    ]), h("div", { class: "lab-checks" }, groups), chips("add", "Also blurred"), chips("skip", "Never blurred"),
    h("div", { class: "lab-hint", text: "To add or remove something, press Choose on the page and click it. Alt+Shift+B turns the blur on or off." })];
  }
  function renderPrivacy() { if (privacySwitch) privacySwitch.checked = !!labsState.privacy; }

  function searchOptions() {
    const go = h("button", { type: "button", class: "btn", id: "labSearchOpen", text: "Open search" });
    go.addEventListener("click", () => askPage({ id: "search", type: "open" }, (ok) => { if (ok) window.close(); else P.toast("Couldn't reach the page. Reload it and try again."); }));
    const clear = h("button", { type: "button", class: "btn", id: "labSearchClear", text: "Forget recent items" });
    // The items you opened, and in memory: the last search and what was found.
    clear.addEventListener("click", () => { try {
      chrome.storage.session.get(null, (r) => { const keys = Object.keys(r || {}).filter((k) => k.startsWith("sfccSearch")); if (keys.length) chrome.storage.session.remove(keys); });
      chrome.storage.local.remove("sfccThemerRecent", () => P.toast("Recent items forgotten"));
    } catch (e) {} });
    return [h("div", { class: "lab-hint", text: "Press Ctrl+K (Cmd+K on a Mac) on any BM screen. Finds screens, site preferences, promotions, coupons, products and more. Type \"new promotion\" to start one. Type \"pref:\" or press Tab to search one kind. Ctrl+D keeps a result as a favourite. It takes this shortcut over from BM's app launcher." }),
      h("div", { class: "lab-chips" }, [go, clear])];
  }

  // A tool that opens on the page: what it's for, and a button.
  const openable = (id, text, label) => () => {
    const go = h("button", { type: "button", class: "btn", text: label });
    go.addEventListener("click", () => askPage({ id, type: "open" }, (ok) => { if (ok) window.close(); else P.toast("Couldn't reach the page. Reload it and try again."); }));
    return [h("div", { class: "lab-hint", text }), h("div", { class: "lab-chips" }, [go])];
  };

  const OPTIONS = {
    search: searchOptions,
    logs: openable("logs", "Press Ctrl+J (Cmd+J on a Mac) on any BM screen. Errors from all log files in one list, new ones first. Each job with its last run, its log and the Impex files that changed while it ran. It only reads.", "Open logs"),
    images: openable("images", "All online products of the site you're on, as pictures. Find the ones with no image or a missing file. Download the images of one product or of all of them. Open a product to crop, replace, add or reorder its images, or drop new ones for many products into the image pool. Nothing changes in BM until you press Save there.", "Open product images"),
    export: openable("export", "Metadata: tick attributes or whole object types and download them as one XML file, with the attribute groups they're in. Orders: on Merchant Tools, Ordering, Orders there's a button that exports the whole list, the orders you ticked or the one you have open. The orders stay as they are.", "Open metadata export"),
    clocks: clockOptions,
    tabs: tabOptions,
    fields: () => [h("div", { class: "lab-hint", text: "A search box at the top of long forms: products, categories, content, customers, site preferences, Page Designer components. Tick the fields you need, then Save them under a name, like a ticket number. Other fields are only hidden from view. Alt+Shift+F jumps to the box." })],
    privacy: privacyOptions,
    preview: () => [h("div", { class: "lab-hint", text: "Look for the Preview button on text boxes that hold HTML, such as a content asset's body. It uses the site's own stylesheet and images. Text boxes with JSON are checked too." })]
  };

  /* ---------- the list ---------- */
  function render() {
    const s = P.settings, list = $("labsList");
    if (!s || !list) return;
    const c = P.cfg();
    const n = Object.keys(s.labs || {}).filter((k) => s.labs[k]).length;
    $("labsCount").textContent = String(n);
    $("labsCount").classList.toggle("hidden", !n);
    const focusedId = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.lab : null;
    list.replaceChildren();
    privacySwitch = null;
    L.EXPERIMENTS.forEach((x) => {
      const on = !!(s.labs && s.labs[x.id]);
      const id = "lab-on-" + x.id;
      const sw = h("input", { type: "checkbox", id: id, role: "switch", "data-lab": x.id, "aria-describedby": id + "-sub" });
      sw.checked = on;
      sw.addEventListener("change", () => {
        s.labs = Object.assign({}, s.labs);
        s.labs[x.id] = sw.checked;
        P.save(); render();
      });
      const row = h("div", { class: "lab" + (on ? " on" : "") }, [
        h("div", { class: "list-row" }, [
          h("div", { class: "lr-main" }, [
            h("label", { for: id, class: "lr-title", text: x.name }),
            h("span", { class: "lr-sub", id: id + "-sub", text: x.sub, title: x.sub })
          ]),
          h("label", { class: "switch small" }, [sw, h("span", { class: "slider", "aria-hidden": "true" })])
        ])
      ]);
      if (on && c && OPTIONS[x.id]) row.appendChild(h("div", { class: "lab-opts" }, OPTIONS[x.id](c).filter(Boolean)));
      list.appendChild(row);
    });
    if (focusedId) { const b = list.querySelector('[data-lab="' + focusedId + '"]'); if (b) b.focus(); }
  }

  /* ---------- Fix > When BM changes ----------
     The places in BM's pages our tools depend on (lib.js, BM_PARTS): how many
     are on the open screen, and a selector of your own for each. */
  const PARTS = "sfccThemerParts";
  let parts = {}, packParts = {};
  function readParts() {
    try {
      chrome.storage.local.get([PARTS, "sfccThemerPack"], (r) => {
        parts = ENGINE.normalizeParts(r && r[PARTS]);
        const p = ENGINE.normalizePack(r && r.sfccThemerPack);
        packParts = p ? p.parts : {};
        drawParts();
      });
    } catch (e) {}
  }
  function saveParts(next) {
    parts = ENGINE.normalizeParts(next);
    try { chrome.storage.local.set({ [PARTS]: parts }, () => setTimeout(drawParts, 150)); } catch (e) {}
  }
  function drawParts() {
    const list = $("partsList");
    if (!list || !$("partsWrap").open) return;
    const usePack = P.settings && P.settings.rulePack;
    list.replaceChildren(...L.BM_PARTS.map((p) => {
      const base = (usePack && packParts[p.id]) || p.s, mine = parts[p.id];
      const found = h("span", { class: "part-n", role: "status" });
      const input = h("input", { type: "text", class: "text-input", spellcheck: "false", autocomplete: "off", "aria-label": "Selector for " + p.name });
      input.value = mine || base;
      const msg = h("div", { class: "form-msg", role: "status" });
      const keep = () => {
        const v = input.value.trim();
        if (v === (mine || base)) return;
        const next = Object.assign({}, parts);
        if (!v || v === base) delete next[p.id];
        else {
          let ok = !!ENGINE.safeSelector(v);
          if (ok) try { document.createDocumentFragment().querySelector(v); } catch (e) { ok = false; }
          if (!ok) { msg.textContent = "Not a CSS selector we can use."; msg.className = "form-msg err"; return; }
          next[p.id] = v;
        }
        saveParts(next);
      };
      input.addEventListener("change", keep);
      const reset = mine ? h("button", { type: "button", class: "icon-btn", title: "Back to the original", "aria-label": "Reset " + p.name }, [P.icon("i-undo")]) : null;
      if (reset) reset.addEventListener("click", () => { const next = Object.assign({}, parts); delete next[p.id]; saveParts(next); });
      const el = h("div", { class: "part" + (mine ? " mine" : "") }, [
        h("div", { class: "part-head" }, [h("span", { class: "part-name", text: p.name }), found]),
        h("div", { class: "part-edit" }, [input, reset].filter(Boolean)), msg]);
      el.show = (n) => {
        // Only what every screen has can be called missing.
        const gone = !n && p.on === "any screen";
        found.textContent = n > 0 ? n + " here" : gone ? "Not found" : "None here";
        found.title = n > 0 ? "" : "Look for it on " + p.on;
        found.className = "part-n" + (n > 0 ? " ok" : gone ? " err" : "");
      };
      el.dataset.part = p.id;
      return el;
    }));
    $("partsReset").classList.toggle("hidden", !Object.keys(parts).length);
    $("partsReport").classList.toggle("hidden", !Object.keys(parts).length);
    try {
      chrome.tabs.sendMessage(P.tabId, { sfccLabs: 1, id: "parts" }, { frameId: 0 }, (r) => {
        void chrome.runtime.lastError;
        if (r && r.ok) for (const el of list.children) el.show(r.found[el.dataset.part]);
      });
    } catch (e) {}
  }
  function wireParts() {
    $("partsWrap").addEventListener("toggle", () => { if ($("partsWrap").open) readParts(); });
    $("partsReset").addEventListener("click", () => {
      const was = parts;
      saveParts({});
      P.toast("Back to the originals", () => saveParts(was));
    });
    $("partsReport").addEventListener("click", () => {
      const body = "BM moved something, and this fixes it for me (SFCC BM Companion " + P.appVersion() + "):\n\n```json\n" +
        JSON.stringify({ parts }, null, 2) + "\n```\n\nWhat stopped working, and on which screen:\n";
      chrome.tabs.create({ url: P.NEW_ISSUE_URL + "?title=" + encodeURIComponent("BM changed: new selectors") + "&body=" + encodeURIComponent(body) });
    });
  }
  wireParts();

  window.SFCCPOPUP_LABS = { render };
})();
