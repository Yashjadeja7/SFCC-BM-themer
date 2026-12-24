/* SFCC BM Companion — popup: the first page, the page with all tools, and "When BM
   changes". It all comes from EXPERIMENTS and KEYS in labs/lib.js: a new tool is
   one entry there and one in TOOLS here. */
(function () {
  "use strict";
  const P = window.SFCCPOPUP, L = window.SFCCLABS, ENGINE = window.SFCCTHEMER;
  if (!P || !L) return;
  const { $, h, show } = P;

  let labsState = {};
  try {
    chrome.storage.local.get("sfccThemerLabs", (r) => { labsState = (r && r.sfccThemerLabs) || {}; render(); });
    chrome.storage.onChanged.addListener((ch, area) => {
      if (area === "local" && ch.sfccThemerLabs) { labsState = ch.sfccThemerLabs.newValue || {}; render(); }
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
  /* ---------- the tools' options ---------- */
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
      const x = h("button", { type: "button", class: "round small danger", title: "Remove " + name, "aria-label": "Remove " + name }, [P.icon("i-x")]);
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
        if (!ok) P.toast(P.NO_PAGE);
        setTimeout(() => { if (read.isConnected) render(); }, ok ? 6000 : 0);
      });
    });

    // By hand, for BM users who can't open the time zone settings.
    const nm = h("input", { type: "text", class: "text-input", maxlength: "60", placeholder: "Site ID", "aria-label": "Site ID, or empty for the instance", spellcheck: "false" });
    const tz = zoneSelect("", "Time zone", "Time zone…");
    const add = h("button", { type: "button", class: "round small tonal", title: "Add", "aria-label": "Add time zone" }, [P.icon("i-plus")]);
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
      h("div", { class: "hint", text: "Leave the site empty for the instance's zone." })]);
    fold.open = zonesOpen;
    fold.addEventListener("toggle", () => { zonesOpen = fold.open; });
    return [
      h("div", { class: "lab-opt" }, [h("span", { class: "lab-opt-label", text: "Time zones on this BM" }), list, h("div", {}, [read])]), fold];
  }

  // What gets blurred: a chip for each kind.
  const rulesNow = () => L.normalizePrivacy(labsState.privacyRules);
  const setRules = (r) => { setState({ privacyRules: r }); render(); };
  function privacyChips() {
    const rules = rulesNow();
    return h("div", { class: "chips", role: "group", "aria-label": "What gets blurred" }, L.PRIVACY_GROUPS.map((g) => {
      const on = rules.off.indexOf(g.id) < 0;
      const b = h("button", { type: "button", class: "pill", "aria-pressed": on ? "true" : "false", title: g.eg, "data-key": "pv:" + g.id }, [P.icon(on ? "i-check" : "i-plus"), h("span", { text: g.name })]);
      b.addEventListener("click", () => setRules(Object.assign(rules, { off: on ? rules.off.concat(g.id) : rules.off.filter((x) => x !== g.id) })));
      return b;
    }));
  }
  function privacyOptions() {
    const rules = rulesNow();
    const chips = (key, title) => !rules[key].length ? null : h("div", { class: "lab-opt" }, [
      h("span", { class: "lab-opt-label", text: title }),
      h("div", { class: "chips" }, rules[key].map((l) => {
        const b = h("button", { type: "button", class: "pill", title: "Remove", "aria-label": "Remove " + l }, [h("span", { text: l }), P.icon("i-x")]);
        b.addEventListener("click", () => setRules(Object.assign(rules, { [key]: rules[key].filter((x) => x !== l) })));
        return b;
      }))]);
    // The tool can be on without blurring anything: this starts and stops it.
    const now = !!labsState.privacy, go = h("button", { type: "button", class: "btn small", text: now ? "Stop blurring for now" : "Blur now", "data-key": "blur" });
    go.addEventListener("click", () => { setState({ privacy: !now, peekUntil: 0 }); render(); });
    return [h("div", {}, [go]), privacyChips(), chips("add", "Also blurred"), chips("skip", "Never blurred"),
      h("p", { class: "hint", text: "To add or remove a field, press Choose on the page and click it." })];
  }

  function searchOptions() {
    const clear = h("button", { type: "button", class: "btn small", id: "labSearchClear", text: "Forget what I searched for", title: "The items you opened, which letters you typed for them, and your own words. They're only on this computer." });
    // The items you opened, what you typed for them, and in memory: the last
    // search and what was found.
    clear.addEventListener("click", () => { try {
      chrome.storage.session.get(null, (r) => { const keys = Object.keys(r || {}).filter((k) => k.startsWith("sfcc")); if (keys.length) chrome.storage.session.remove(keys); });
      chrome.storage.local.remove(["sfccThemerRecent", "sfccThemerTyped", "sfccThemerWords"], () => P.toast("Forgotten. Your favourites stay."));
    } catch (e) {} });
    return [h("div", {}, [clear])];
  }

  // Open a tool on the BM page and get out of its way. One that's off is
  // switched on first; the page needs a moment to start it.
  let opening = false;
  async function openTool(id, mine) {
    if (opening) return;
    opening = true;
    const off = !isOn(id);
    if (off) toggle(id, true);
    let r = null;
    for (let i = 0; i < (off ? 12 : 1) && !(r && r.ok); i++) {
      if (off) await new Promise((ok) => setTimeout(ok, 100));
      r = await P.sendToPage(Object.assign({ sfccLabs: 1, id: id, type: "open" }, mine ? { tool: mine } : {}));
    }
    opening = false;
    if (r && r.ok) { P.leave(); return; }
    if (off) toggle(id, false);
    P.toast(P.NO_PAGE);
  }

  // about: what it's for. keys: more shortcuts, next to the one in KEYS. home, open: it
  // opens on the page, from a tile with this name on the first page, and what that does.
  // more(c): its options, shown while it's on. icon, hint: how the list shows it.
  const TOOLS = {
    search: {
      about: "Finds screens, site preferences, promotions, coupons, products and more. Type “new promotion” to start one. It learns which letters you type for what, on this computer only. Its settings are next to what you type: there it can learn your own words too, and let you change site preferences without opening them. Ctrl+K takes the place of BM's app launcher.",
      keys: [["Tab", "Search one kind, like attributes"], ["→", "See what a result is connected to"], ["Ctrl D", "Keep a result as a favourite"], ["Shift Delete", "Forget a result"]],
      open: "Open the search", more: searchOptions, icon: "i-scan", hint: "Go anywhere, find anything"
    },
    fields: {
      about: "A search box at the top of long forms: products, categories, content, customers, site preferences, Page Designer components. Tick the fields you need and save them under a name, like a ticket number. Other fields are only hidden from view.",
      icon: "i-field", hint: "In long forms"
    },
    logs: {
      about: "The errors from all log files in one list, new ones first, with what each usually means, the lines of code it names, and what began after the last release. The API quotas that are nearly used up. Each job with its last run, its log, and the files that changed while it ran. And BM's folders: look into a file, download it, or drop new ones in.",
      open: "Open the logs", icon: "i-logs", hint: "Errors, jobs and files", home: "Logs"
    },
    code: {
      about: "The code on this BM, to read like in an editor: folders, tabs, colours, a search through all files, and jumping to where something is made. Give it a page's address to see which code answers it. Compare it with another version or another BM, tick off what you've reviewed and leave notes. It can keep copies on this computer, so you can see what was changed later, and save the code to a folder for an editor or an AI. It changes nothing in BM.",
      open: "Open the code", icon: "i-layers", hint: "Read, compare and review it", home: "Code"
    },
    images: {
      about: "All online products of the site you're on, as pictures. Find the ones with no image or a missing file, and download images of one product or all. Open a product to crop, replace, add or reorder its images, or drop new ones for many products into the image pool. Nothing changes in BM until you press Save there.",
      open: "Open product images", icon: "i-image", hint: "Find and replace", home: "Images"
    },
    tree: {
      about: "A catalog's categories as a map. Press one to see its products, press a product to see every category it's in. Drag categories and products to where they belong, paste a list of IDs, and find what's empty, hidden or in no category at all. Nothing changes in BM until you press Save there, and Undo puts it back.",
      open: "Open the category map", icon: "i-tree", hint: "Categories and products", home: "Category map"
    },
    plan: {
      about: "Campaigns, promotions and content slots on one calendar: what runs now, what ends soon, and when nothing runs at all. Press a promotion to see why it isn't shown, who gets it, and which others it can't be combined with. Press a day to see only what runs then. It changes nothing.",
      open: "Open the calendar", icon: "i-plan", hint: "What runs when", home: "Campaigns"
    },
    export: {
      about: "Metadata: tick attributes or whole object types and download them as one XML file, with the groups they're in, or see what another BM doesn't have. Products: tick products and download their data and images as one ZIP that another BM can import. Orders: the Orders list has a button that exports the whole list, the orders you ticked, or the one you have open. The orders stay as they are.",
      open: "Open the export", icon: "i-export", hint: "Metadata, products, orders", home: "Export"
    },
    clocks: { about: "Click the instance name in BM's header for every time zone. Paste any time there, even a whole line of a log, to see when that was for you and for the site. Date fields and lists have your time under them.", open: "Open the time zones", more: clockOptions, icon: "i-clock", hint: "Dates in your time", home: "Time zones" },
    preview: { about: "Text boxes that hold HTML, such as a content asset's body, get a Preview button. It uses the site's own stylesheet and images. Text boxes with JSON are checked too.", icon: "i-code", hint: "HTML as shoppers see it" },
    privacy: { about: "Blurs customer data on the page while you share your screen or take a screenshot.", more: privacyOptions, icon: "i-hide", hint: "Hide customer data" },
    own: {
      about: "A tool is one JavaScript file. Write one, have Claude or another AI write it with our guide, or take one that others made. You see what it wants to read before you add it. It can't change anything in BM, it never sees customers or orders, and it can't send anything anywhere.",
      open: "Open your own tools", icon: "i-own", hint: "Made by you, others or an AI", home: "Your own tools"
    }
  };
  const keyText = L.keyText, keyOf = (id) => L.KEYS[id] ? keyText(id) : "";

  /* ---------- the page with all tools ----------
     Only for switching them on and off, and their options. Opening one is what the
     first page is for. */
  const isOn = (id) => !!(P.settings.labs && P.settings.labs[id]);
  function toggle(id, on) {
    // Whoever switches this on is about to share their screen: blur at once.
    if (id === "privacy" && on) setState({ privacy: true, peekUntil: 0 });
    P.settings.labs = Object.assign({}, P.settings.labs, { [id]: on });
    P.save(); render();
  }
  function switchFor(x, describedBy) {
    const sw = h("input", { type: "checkbox", role: "switch", "aria-label": x.name, "data-key": "switch:" + x.id });
    if (describedBy) sw.setAttribute("aria-describedby", describedBy);
    sw.checked = isOn(x.id);
    sw.addEventListener("change", () => toggle(x.id, sw.checked));
    return h("label", { class: "switch" }, [sw, h("span", { class: "slider", "aria-hidden": "true" })]);
  }
  // The blur can be paused while its tool is on. The list has to say so.
  const subOf = (x) => x.id !== "privacy" || !isOn(x.id) ? TOOLS[x.id].hint : labsState.privacy ? "Blurring now" : "Ready, not blurring";
  const chip = (id) => h("span", { class: "chip" }, [P.icon(id)]);
  let opened = "";      // the tool that's unfolded
  function unfolded(x) {
    const t = TOOLS[x.id], c = P.cfg(), on = isOn(x.id), out = [h("p", { class: "hint", text: t.about })];
    if (t.keys) out.push(h("dl", { class: "keys" }, [].concat(...t.keys.map(([k, what]) => [h("dt", {}, [h("kbd", { text: keyText(k) })]), h("dd", { text: what })]))));
    return out.concat(on && c && t.more ? t.more(c) : []).filter(Boolean);
  }
  function toolRow(x) {
    const id = "tool-sub-" + x.id, is = opened === x.id, on = isOn(x.id), key = keyOf(x.id);
    const go = h("button", { type: "button", class: "row-main", "aria-expanded": is ? "true" : "false", "data-key": "tool:" + x.id }, [chip(TOOLS[x.id].icon),
      h("span", { class: "row-text" }, [h("span", { class: "row-title", text: x.name }), h("span", { class: "row-sub", id: id, text: subOf(x) })]),
      key ? h("kbd", { text: key, title: "On a BM page" }) : null]);
    go.addEventListener("click", () => { opened = is ? "" : x.id; drawTools(); });
    return h("div", { class: "row has-main" + (on ? "" : " off") + (is ? " open" : "") }, [go, switchFor(x, id), is ? h("div", { class: "row-more" }, unfolded(x)) : null]);
  }
  function drawTools() {
    const list = $("toolList"), had = list.contains(document.activeElement) ? document.activeElement.dataset.key : "", none = !L.EXPERIMENTS.some((x) => isOn(x.id));
    show("noTools", none);
    $("fan").replaceChildren(...L.EXPERIMENTS.slice(0, 7).map((x) => chip(TOOLS[x.id].icon)));
    list.replaceChildren(...L.EXPERIMENTS.map(toolRow));
    if (had) P.focusKey(had);
  }

  /* ---------- the first page ----------
     Like a phone's quick settings: the search, a tile for every tool that's on and
     opens on the page, in the same order as in the list, and the switches people use. */
  function tile(o) {
    const b = h("button", { type: "button", class: "tile" + (o.big ? " big" : "") + (o.ghost ? " ghost" : ""), title: o.title, "data-key": "tile:" + o.id }, [P.icon(o.icon),
      h("span", { class: "tile-text" }, [h("span", { class: "tile-name", text: o.name }), o.news ? h("span", { class: "news", text: o.news }) : null, h("span", { class: "tile-sub", text: o.sub })])]);
    b.addEventListener("click", o.press);
    return b;
  }
  function searchPill() {
    const off = !isOn("search");
    const b = h("button", { type: "button", id: "searchBtn", class: "search" + (off ? " ghost" : ""), "data-key": "search", title: off ? "Switch the search on and open it" : "Open the search" },
      [P.icon("i-scan"), h("span", { text: off ? "Search is off" : "Search Business Manager" }), off ? h("span", { class: "plus" }, [P.icon("i-plus")]) : h("kbd", { text: keyOf("search") })]);
    b.addEventListener("click", () => openTool("search"));
    return b;
  }
  function drawHome() {
    const box = $("shade"), had = box.contains(document.activeElement) ? document.activeElement.dataset.key : "";
    const listed = L.EXPERIMENTS.filter((x) => TOOLS[x.id].home && isOn(x.id)), roomFor = () => Math.max(0, (isOn("logs") ? 9 : 10) - listed.length);
    const tiles = listed.map((x) => {
      const t = TOOLS[x.id], errors = x.id === "logs" && newErrors;
      return tile({ id: x.id, name: t.home, icon: t.icon, big: x.id === "logs", news: errors ? P.plural(errors, "new error", "new errors") : "", sub: x.id === "own" && mine.length > roomFor() ? "All " + mine.length + " of them" : keyOf(x.id), title: t.open, press: () => openTool(x.id) });
    });
    // The tools you added yourself: a tile each, the newest first, as many as fit without
    // scrolling. The others are behind Your own tools, which says how many there are.
    if (isOn("own")) tiles.push(...mine.slice(0, roomFor()).map((x) => tile({ id: "own:" + x.id, name: x.name, icon: "i-own", sub: "Your own tool", title: x.about, press: () => openTool("own", x.id) })));
    if (!tiles.length) tiles.push(tile({ id: "none", name: "Add tools", icon: "i-plus", ghost: true, sub: "Logs, images, export and more", title: "Choose which tools you want", press: () => P.goTab("tools") }));
    const line = (id, pic, text, note, title, on, change) => {
      const sw = h("input", { type: "checkbox", role: "switch", id, "data-key": id });
      sw.checked = on;
      sw.addEventListener("change", () => change(sw.checked));
      return h("label", { class: "plain", for: id, title }, [P.icon(pic), h("span", { class: "grow" }, [text, note ? h("span", { class: "aside", text: note }) : null]), h("span", { class: "switch" }, [sw, h("span", { class: "slider", "aria-hidden": "true" })])]);
    };
    const dark = P.theme.dark();
    box.replaceChildren(searchPill(), h("div", { class: "tiles" + (tiles.length > 7 ? " many" : "") }, tiles),
      line("dark", "i-moon", "Dark mode", dark.auto ? "Follows your computer" : keyText("dark"), "Themes and more are under Theme", dark.on, P.theme.flipDark),
      line("smooth", "i-fade", "Smooth page changes", "", "Fade between BM's screens instead of a white flash", P.settings.smoothNav !== false, (on) => { P.settings.smoothNav = on; P.save(); }));
    if (had) P.focusKey(had);
  }
  // The tools that were added in Your own tools (labs/own.js).
  const OWN = "sfccThemerOwn";
  let mine = [];
  function readMine() {
    try { chrome.storage.local.get(OWN, (r) => { mine = Object.values(L.own.stored(r && r[OWN])).sort((a, b) => b.at - a.at).map((x) => x.tool); render(); }); } catch (e) {}
  }
  // What the Logs tool counted on the last BM page (labs/logs.js).
  let newErrors = 0;
  function readNews() {
    const key = "sfccLogsNew|" + P.host;
    try { chrome.storage.session.get(key, (r) => { const n = r && r[key] && r[key].n || 0; if (n !== newErrors) { newErrors = n; render(); } }); } catch (e) {}
  }
  function render() {
    if (!P.settings) return;
    drawTools();
    if (P.cfg()) drawHome();
  }

  /* ---------- When BM changes ----------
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
    if (!list) return;
    const usePack = P.settings && P.settings.rulePack;
    list.replaceChildren(...L.BM_PARTS.map((p) => {
      const base = (usePack && L.packPart(p, packParts)) || p.s, mine = parts[p.id];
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
      const reset = mine ? h("button", { type: "button", class: "round small", title: "Back to the original", "aria-label": "Reset " + p.name }, [P.icon("i-undo")]) : null;
      if (reset) reset.addEventListener("click", () => { const next = Object.assign({}, parts); delete next[p.id]; saveParts(next); });
      const el = h("div", { class: "card part" + (mine ? " mine" : "") }, [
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
    show("subFoot", !!Object.keys(parts).length);
    try {
      chrome.tabs.sendMessage(P.tabId, { sfccLabs: 1, id: "parts" }, { frameId: 0 }, (r) => {
        void chrome.runtime.lastError;
        if (r && r.ok) for (const el of list.children) el.show(r.found[el.dataset.part]);
      });
    } catch (e) {}
  }
  P.pages.parts = {
    title: () => "When BM changes",
    draw({ body, foot }) {
      body.append(h("p", { class: "hint", text: "Our tools look for these things in BM's pages. If a Salesforce release moves one, a tool stops working. Open that screen, then type the new CSS selector here. No need to wait for us." }),
        h("div", { class: "parts", id: "partsList" }));
      const share = h("button", { type: "button", class: "btn primary", text: "Share my changes", title: "Opens a GitHub issue with your changes filled in. No host, site or page text." });
      share.addEventListener("click", () => {
        const text = "BM moved something, and this fixes it for me (SFCC BM Companion " + P.appVersion() + "):\n\n```json\n" +
          JSON.stringify({ parts }, null, 2) + "\n```\n\nWhat stopped working, and on which screen:\n";
        chrome.tabs.create({ url: P.NEW_ISSUE_URL + "?title=" + encodeURIComponent("BM changed: new selectors") + "&body=" + encodeURIComponent(text) });
      });
      const reset = h("button", { type: "button", class: "btn", text: "Reset all" });
      reset.addEventListener("click", () => {
        const was = parts;
        saveParts({});
        P.toast("Back to the originals", () => saveParts(was));
      });
      foot.append(share, reset);
      readParts();
    }
  };

  function wire() {
    if (P.host) readNews();
    readMine();
    $("partsBtn").addEventListener("click", () => P.openPage("parts"));
    $("usualBtn").addEventListener("click", () => {
      P.settings.labs = Object.assign({}, P.settings.labs, { search: true, fields: true, logs: true });
      P.save(); render();
    });
  }

  P.tools = { render, wire };
})();
