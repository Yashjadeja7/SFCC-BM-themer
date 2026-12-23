/* SFCC BM Companion — popup, Theme tab: light or dark, the themes, the theme
   editor, text that's hard to read, and sharing themes. */
(function () {
  "use strict";
  const P = window.SFCCPOPUP, ENGINE = window.SFCCTHEMER;
  if (!P) return;
  const { $, h, icon, show, toast, msg, plural, viaKeyboard, cfg, save } = P;
  const { PRESETS, PARTS, clone, partOf, withPart, sameLook, themeFields } = ENGINE;

  /* ---------- which themes there are ---------- */
  const isOwn = (id) => P.settings.customThemes.some((t) => t.id === id);
  // Your own first: you made them because the built-in ones weren't it.
  function themes() {
    return P.settings.customThemes.concat(PRESETS.filter((p) => P.settings.hiddenThemes.indexOf(p.id) < 0));
  }
  const byId = (id) => (id ? themes().find((t) => t.id === id) : null);
  function idOf(theme) { const hit = themes().find((t) => sameLook(t, theme)); return hit ? hit.id : null; }
  function nameFor(c) {
    if (c.original) return "BM's own look";
    const t = byId(c.presetId);
    return (t ? t.name : "Your own look") + (c.theme.mode === "light" ? "" : c.theme.mode === "dark" ? ", dark" : ", light or dark");
  }

  /* ---------- pictures ---------- */
  const STOCK = ENGINE.normalizeTheme({ accent: "#0176d3", headerGradient: false, surfaceTint: "#f3f3f3" });
  const headerCSS = (p) => p.to ? "linear-gradient(90deg," + p.color + "," + p.to + ")" : p.color;
  // A small BM in the theme's colours, as it would look right now. No theme: BM's own.
  function picture(theme) {
    const t = theme || STOCK, bg = (v, c) => { const i = h("i", { class: c }); i.style.background = v; return i; };
    const card = partOf(t, "card").color, text = ENGINE.mixHex(card, ENGINE.readable(card), 0.35);
    const el = h("span", { class: "sw", "aria-hidden": "true" }, [
      bg(partOf(t, "menu").color, "sw-m"), bg(partOf(t, "rail").color, "sw-r"), bg(headerCSS(partOf(t, "header")), "sw-h"),
      bg(card, "sw-c"), bg(text, "sw-t"), bg(text, "sw-t two"), bg(partOf(t, "button").color, "sw-a")]);
    el.style.background = partOf(t, "content").color;
    return el;
  }

  /* ---------- the popup's own colours ----------
     It takes the header and main colour of the BM in this tab, and its light or
     dark, so it belongs to the page it sits on and you see which BM you're in.
     The background stays neutral: any theme has to stay readable on it. */
  function look() {
    const c = P.settings.enabled && cfg();
    if (!c || c.original) return null;
    const t = c.theme, dark = ENGINE.resolveDark(t.mode), bg = dark ? "#1a1c1f" : "#ffffff", bg2 = dark ? "#25282c" : "#f3f5f7";
    // As text and icons, and filled in like BM's own buttons.
    const main = partOf(t, "button").color, accent = ENGINE.ensureContrast(main, [bg, bg2], 4.5), fill = ENGINE.ensureContrast(main, [bg], 3), on = ENGINE.readable(fill);
    const vars = {
      "--accent": accent, "--fill": fill, "--on-fill": on,
      "--fill-hover": ENGINE.mixHex(fill, on === "#ffffff" ? "#000000" : "#ffffff", 0.14),
      "--accent-soft": ENGINE.mixHex(bg, accent, dark ? 0.24 : 0.12)
    };
    const head = partOf(t, "header");
    if (head.own || t.headerGradient) {
      const all = [head.color].concat(head.to || []), text = head.to ? ENGINE.readableOnGradient(head.color, head.to) : ENGINE.readable(head.color);
      vars["--bar"] = headerCSS(head); vars["--on-bar"] = text;
      vars["--on-bar-mut"] = ENGINE.ensureContrast(ENGINE.mixHex(text, head.color, 0.2), all, 4.5);
      vars["--bar-line"] = "transparent"; vars["--knob"] = head.color;
    }
    return { mode: dark ? "dark" : "light", vars: vars };
  }
  function dress() {
    const now = look();
    P.paint(now);
    if (JSON.stringify(P.ui.look || null) !== JSON.stringify(now)) { P.ui.look = now; P.saveUI(); }
  }

  /* ---------- the tiles ---------- */
  const tiles = () => [...$("themeGrid").querySelectorAll(".theme-go")];
  // The grid is one Tab stop: arrow keys move between tiles, Tab goes on to a
  // tile's own two buttons.
  function setRoving(target) {
    tiles().forEach((b) => {
      const on = b === target;
      b.tabIndex = on ? 0 : -1;
      b.parentElement.querySelectorAll(".icon-btn").forEach((x) => { x.tabIndex = on ? 0 : -1; });
    });
  }
  function drawThemes() {
    const c = cfg(), grid = $("themeGrid");
    if (!c) { grid.replaceChildren(); return; }
    const had = grid.contains(document.activeElement) ? document.activeElement.dataset.key : "";
    const list = themes();
    grid.replaceChildren(...list.map((t) => {
      const own = isOwn(t.id), on = t.id === c.presetId;
      const go = h("button", { type: "button", class: "theme-go", "data-key": "theme:" + t.id, "aria-pressed": on ? "true" : "false", "aria-keyshortcuts": "Delete" },
        [picture(Object.assign({}, t, { mode: c.theme.mode })), h("span", { class: "theme-name", text: t.name, title: t.name })]);
      go.addEventListener("click", () => use(t));
      const what = own ? "Edit " + t.name : "Make your own from " + t.name;
      const edit = h("button", { type: "button", class: "icon-btn", title: what, "aria-label": what, "data-key": "edit:" + t.id }, [icon("i-edit")]);
      edit.addEventListener("click", () => startEdit(t));
      const del = h("button", { type: "button", class: "icon-btn danger", title: "Delete " + t.name, "aria-label": "Delete " + t.name }, [icon("i-trash")]);
      del.addEventListener("click", (e) => remove(t.id, viaKeyboard(e), e));
      return h("div", { class: "theme" + (on ? " on" : "") }, [go, h("span", { class: "theme-acts" }, [edit, del])]);
    }));
    if (!list.length) grid.appendChild(h("p", { class: "themes-none", text: "No themes left. Make a new one, or bring the built-in ones back." }));
    if (had) P.focusKey(had);
    const all = tiles();
    setRoving(all.find((b) => b === document.activeElement) || all.find((b) => b.getAttribute("aria-pressed") === "true") || all[0]);
    show("unsaved", !byId(c.presetId));
    const n = P.settings.hiddenThemes.length;
    show("restoreRow", n > 0);
    $("restoreText").textContent = plural(n, "built-in theme", "built-in themes") + " deleted.";
  }
  function onTileKeys(e) {
    const all = tiles(), i = all.indexOf(document.activeElement);
    if (i < 0) return;
    if (e.key === "Delete") { e.preventDefault(); remove(all[i].dataset.key.slice(6), true); return; }
    const cols = getComputedStyle($("themeGrid")).gridTemplateColumns.split(" ").length || 2;
    const j = { ArrowRight: i + 1, ArrowLeft: i - 1, ArrowDown: i + cols, ArrowUp: i - cols, Home: 0, End: all.length - 1 }[e.key];
    if (j == null) return;
    e.preventDefault();
    const to = all[Math.max(0, Math.min(all.length - 1, j))];
    setRoving(to); to.focus();
  }

  // Colours come from the theme; light, dark or auto stays as you set it.
  function use(t) {
    const c = cfg(); if (!c) return;
    c.theme = Object.assign(themeFields(t), { mode: c.theme.mode });
    c.presetId = t.id;
    changed();
  }
  function changed() {
    const c = cfg();
    if (c) P.settings.seedTheme = clone(c.theme);
    save(); render(); P.renderDomainList();
  }

  // Deleting applies immediately, with Undo. A Business Manager that uses the
  // theme keeps its look. Undo gives it its name back too, if it still looks so.
  function remove(id, kb, click) {
    const s = P.settings, t = byId(id); if (!t) return;
    const at = s.customThemes.findIndex((x) => x.id === id), i = themes().indexOf(t);
    const users = Object.keys(s.domains).filter((host) => s.domains[host].presetId === id);
    if (at >= 0) s.customThemes.splice(at, 1); else s.hiddenThemes = s.hiddenThemes.concat(id);
    users.forEach((host) => { s.domains[host].presetId = null; });
    save(); render(); P.renderDomainList();
    const near = tiles()[Math.min(i, tiles().length - 1)];
    if (kb && near) { setRoving(near); near.focus(); }
    if (click) holdStill(click);
    toast("Deleted “" + t.name + "”", (kb2) => {
      if (at < 0) s.hiddenThemes = s.hiddenThemes.filter((x) => x !== id);
      else if (!isOwn(id)) s.customThemes.splice(Math.min(at, s.customThemes.length), 0, t);
      users.forEach((host) => { const d = s.domains[host]; if (d && !d.presetId && sameLook(d.theme, t)) d.presetId = id; });
      save(); render(); P.renderDomainList();
      if (kb2) P.focusKey("theme:" + id);
    }, kb);
  }
  // The next theme moves up under the pointer, its bin first. The list ignores
  // the mouse until it moves, so a second click can't delete that one too.
  function holdStill(click) {
    if (viaKeyboard(click)) return;
    const grid = $("themeGrid");
    grid.classList.add("still");
    const moved = (e) => {
      if (Math.hypot(e.clientX - click.clientX, e.clientY - click.clientY) < 4) return;
      grid.classList.remove("still");
      document.removeEventListener("pointermove", moved);
    };
    document.addEventListener("pointermove", moved);
  }
  function restoreAll() {
    const s = P.settings, was = s.hiddenThemes;
    s.hiddenThemes = [];
    Object.keys(s.domains).forEach((host) => { const d = s.domains[host]; if (!d.presetId && !d.original) d.presetId = idOf(d.theme); });
    save(); render(); P.renderDomainList();
    P.focusKey("theme:" + was[0]);
  }

  /* ---------- theme editor ----------
     Changes show on the BM page at once, so the page is the preview. The map
     is there to say which part is which: point at a part, on the map or in the
     list, and it's outlined on the page. Nothing is kept until Save; the popup
     closes when you click the page, so the draft waits in `ui.edit`. */
  let edit = null;   // { host, id (null = new), name, before: { theme, presetId }, start: theme }
  let ed = null;     // the editor's elements
  const uniqueName = (name, exceptId) => {
    const used = P.settings.customThemes.filter((t) => t.id !== exceptId).concat(PRESETS).map((t) => t.name.toLowerCase());
    let out = name, i = 2;
    while (used.indexOf(out.toLowerCase()) >= 0) out = name.slice(0, 21) + " " + i++;
    return out;
  };
  const keepDraft = () => { P.ui.edit = edit; P.saveUI(); };

  // from: a theme to start with (one of your own: edit it), or nothing: the current look.
  function startEdit(from) {
    const c = cfg(); if (!c) return;
    const own = from && isOwn(from.id);
    edit = {
      host: P.host, id: own ? from.id : null,
      name: own ? from.name : uniqueName(from ? "My " + from.name : "My theme"),
      before: { theme: clone(c.theme), presetId: c.presetId }
    };
    if (from) c.theme = Object.assign(themeFields(from), { mode: c.theme.mode });
    c.presetId = null;
    edit.start = clone(c.theme);
    keepDraft(); save();
    P.openPage("edit");
  }
  function resume() {
    const c = cfg();
    edit = P.ui.edit || null;
    if (!edit || edit.host !== P.host || !c || c.original || !P.settings.enabled || !edit.before || (edit.id && !isOwn(edit.id))) {
      edit = null;
      return;
    }
    P.openPage("edit");
  }
  function endEdit() { edit = null; keepDraft(); point(null); }

  function saveEdit() {
    const c = cfg(), s = P.settings;
    const name = uniqueName($("edName").value.trim() || edit.name, edit.id);
    const t = ENGINE.normalizeCustom(Object.assign(themeFields(c.theme), { id: edit.id, name: name }));
    const at = s.customThemes.findIndex((x) => x.id === edit.id);
    if (at >= 0) s.customThemes[at] = t; else s.customThemes.push(t);
    const mode = edit.before.theme.mode;
    c.theme.mode = mode; c.presetId = t.id;
    // the other Business Managers with this theme change along
    Object.keys(s.domains).forEach((host) => {
      const d = s.domains[host];
      if (d.presetId === t.id) d.theme = Object.assign(themeFields(t), { mode: d.theme.mode });
    });
    s.seedTheme = clone(c.theme);
    endEdit(); save(); P.closePage();
    P.focusKey("theme:" + t.id);
    toast("Saved “" + t.name + "”");
  }
  function dropEdit() {
    const c = cfg(), was = { edit: edit, theme: clone(c.theme) };
    const touched = !sameLook(c.theme, edit.start) || $("edName").value !== edit.name;
    was.edit.name = $("edName").value.trim() || edit.name;
    Object.assign(c, clone(edit.before));
    endEdit(); save(); P.closePage();
    if (touched) toast("Changes dropped", () => {
      edit = was.edit; c.theme = was.theme; c.presetId = null;
      keepDraft(); save(); P.openPage("edit");
    });
  }

  let pointed = null, clearTimer = null;
  // Outline a part: on the map, in the list, and on the BM page.
  function point(key) {
    clearTimeout(clearTimer);
    if (key === pointed) return;
    pointed = key;
    if (ed) {
      ed.spots.forEach((el) => el.classList.toggle("hot", el.dataset.part === key));
      ed.say.textContent = "Point at a part to see it on the page.";
    }
    const part = PARTS.find((p) => p.key === key);
    P.sendToPage({ sfccThemer: 1, type: "part", key: key || "" }).then((r) => {
      if (!ed || pointed !== key || !part) return;
      ed.say.textContent = part.label + (r && r.n ? ": outlined on the page." : r && r.ok ? ": not on this screen." : ": couldn't reach the page.");
    });
  }
  // The pointer passes gaps between rows: don't flicker.
  const unpoint = () => { clearTimeout(clearTimer); clearTimer = setTimeout(() => point(null), 120); };
  function pointable(el, key) {
    el.dataset.part = key;
    el.addEventListener("mouseenter", () => point(key));
    el.addEventListener("mouseleave", unpoint);
    el.addEventListener("focusin", () => point(key));
    return el;
  }

  function setPart(key, color, to) {
    const c = cfg();
    c.theme = withPart(c.theme, key, color, to);
    save(); drawEditor();
  }
  const HEX = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i;
  function partRow(p) {
    const pick = h("input", { type: "color", "aria-label": p.label + " colour", "data-key": "pick:" + p.key });
    const hex = h("input", { type: "text", class: "text-input hex", maxlength: "7", spellcheck: "false", autocomplete: "off", placeholder: "Auto", "aria-label": p.label + " colour code" });
    const two = p.key === "header" ? h("input", { type: "color", "aria-label": "Header, second colour", title: "Second colour" }) : null;
    const more = two && h("button", { type: "button", class: "icon-btn" });
    const free = p.key !== "accent" && p.key !== "content";
    const reset = free ? h("button", { type: "button", class: "icon-btn", title: "Follow the theme", "aria-label": p.label + ": follow the theme" }, [icon("i-undo")]) : h("span", { class: "gap" });
    const sub = h("span", { class: "row-sub", text: p.sub });
    pick.addEventListener("input", () => setPart(p.key, pick.value, two && !two.classList.contains("hidden") ? two.value : ""));
    hex.addEventListener("input", () => {
      const v = hex.value.trim(), ok = HEX.test(v);
      hex.classList.toggle("bad", !!v && !ok && v.length >= 7);
      if (ok) setPart(p.key, "#" + v.replace("#", ""), two && !two.classList.contains("hidden") ? two.value : "");
    });
    hex.addEventListener("blur", drawEditor);
    if (free) reset.addEventListener("click", () => { setPart(p.key, null); pick.focus(); });
    if (two) {
      two.addEventListener("input", () => setPart(p.key, partOf(cfg().theme, p.key).color, two.value));
      more.addEventListener("click", () => {
        const now = partOf(cfg().theme, p.key), on = !!now.to;
        const base = now.own ? now.color : cfg().theme.accent;
        setPart(p.key, base, on ? "" : ENGINE.mixHex(base, cfg().theme.accent === base ? "#000000" : cfg().theme.accent, 0.6));
        if (!on) two.focus();
      });
    }
    const row = pointable(h("div", { class: "part-row" }, [pick, h("span", { class: "row-text" }, [h("span", { class: "row-title", text: p.label }), sub]), two, more, hex, reset]), p.key);
    row.sync = (t) => {
      const v = partOf(t, p.key);
      pick.value = v.color;
      if (document.activeElement !== hex) { hex.value = v.own ? v.color : ""; hex.classList.remove("bad"); }
      if (free) { reset.style.visibility = v.own ? "" : "hidden"; }
      if (p.key === "button") sub.textContent = v.own ? p.sub : "Same as the main colour";
      if (p.key === "content") sub.textContent = ENGINE.resolveDark(t.mode) ? "Behind everything, in dark mode" : "Behind everything, in light mode";
      if (two) {
        if (v.to) two.value = v.to;
        two.classList.toggle("hidden", !v.to);
        const say = v.to ? "Header: one colour only" : "Header: add a second colour";
        more.title = say; more.setAttribute("aria-label", say);
        more.classList.toggle("worded", !v.to);
        more.replaceChildren(...(v.to ? [icon("i-x")] : [icon("i-plus"), "2nd colour"]));
      }
    };
    return row;
  }
  function slider(label, id, max, step, unit, key) {
    const input = h("input", { type: "range", id: id, min: "0", max: String(max), step: String(step) }), out = h("output", { class: "val", for: id });
    input.addEventListener("input", () => { cfg().theme[key] = parseInt(input.value, 10); save(); drawEditor(); });
    const row = h("div", { class: "part-row" }, [h("label", { class: "slide-name", for: id, text: label }), input, out]);
    row.sync = (t) => { input.value = t[key]; out.textContent = t[key] + unit; };
    return row;
  }

  // A small BM with every part named. For the mouse: the list has the same parts.
  function map() {
    const spot = (key, cls, label) => {
      const b = pointable(h("button", { type: "button", class: cls, tabindex: "-1", title: PARTS.find((p) => p.key === key).label, text: label }), key);
      b.addEventListener("click", () => {
        const pick = ed.root.querySelector('input[type=color][data-key="pick:' + key + '"]');
        pick.focus();
        try { pick.showPicker(); } catch (e) {}
      });
      return b;
    };
    const el = h("div", { class: "map", "aria-hidden": "true" }, [
      spot("header", "m-header", "Header"), spot("rail", "m-rail", "Rail"), spot("menu", "m-menu", "Menu"),
      h("div", { class: "m-page" }, [spot("content", "m-content", "Page"), spot("card", "m-card", "Card"), spot("accent", "m-accent", "Main colour"), spot("button", "m-button", "Button")])]);
    el.sync = (t) => {
      const T = ENGINE.themeTokens(t), card = partOf(t, "card").color;
      el.style.setProperty("--m-line", T.tok.border);
      el.querySelectorAll("button").forEach((b) => {
        const v = partOf(t, b.dataset.part);
        if (b.dataset.part === "accent") { b.style.color = ENGINE.ensureContrast(T.link, [card], 4.5); return; }
        b.style.background = headerCSS(v);
        b.style.color = v.to ? ENGINE.readableOnGradient(v.color, v.to) : ENGINE.readable(v.color);
      });
      const r = Math.round(t.radius * 0.6) + "px";
      el.querySelector(".m-card").style.borderRadius = r;
      el.querySelector(".m-button").style.borderRadius = r;
    };
    return el;
  }

  function drawEditor() {
    if (!ed || !cfg()) return;
    const t = cfg().theme;
    dress();
    ed.parts.forEach((x) => x.sync(t));
    ed.angle.classList.toggle("hidden", !partOf(t, "header").to);
    const dark = ENGINE.resolveDark(t.mode);
    ed.modes.forEach((b) => b.setAttribute("aria-pressed", (b.dataset.mode === "dark") === dark ? "true" : "false"));
  }
  P.pages.edit = {
    title: () => (edit && edit.id ? "Edit theme" : "New theme"),
    back: () => dropEdit(),
    closed: () => { ed = null; },
    draw({ body, slot, foot }) {
      const name = h("input", { type: "text", class: "text-input ed-name", id: "edName", maxlength: "24", "aria-label": "Theme name", placeholder: "Theme name", "data-key": "edName" });
      name.value = edit.name;
      name.addEventListener("input", () => { P.ui.edit = Object.assign({}, edit, { name: name.value.trim() || edit.name }); P.saveUI(); });
      const m = map(), rows = PARTS.map(partRow);
      const corners = slider("Corners", "edRadius", 20, 1, "px", "radius");
      const angle = slider("Header angle", "edAngle", 360, 5, "°", "gradAngle");
      // Only for themes that already have it: BM looks calmer without.
      const wash = cfg().theme.pageWash ? h("label", { class: "part-row" }, [h("span", { class: "row-text row-title", text: "Tint across the page" }),
        h("span", { class: "switch" }, [h("input", { type: "checkbox", role: "switch", checked: "" }), h("span", { class: "slider", "aria-hidden": "true" })])]) : null;
      if (wash) wash.querySelector("input").addEventListener("change", (e) => { cfg().theme.pageWash = e.target.checked; save(); });
      const say = h("p", { class: "map-say", text: "Point at a part to see it on the page." });
      rows.splice(2, 0, angle);
      body.append(name, m, say, ...rows, corners, ...(wash ? [wash] : []));

      const modes = [["light", "i-sun", "Show it in light mode"], ["dark", "i-moon", "Show it in dark mode"]].map(([mode, ic, title]) => {
        const b = h("button", { type: "button", "data-mode": mode, title: title, "aria-label": title }, [icon(ic)]);
        b.addEventListener("click", () => { cfg().theme.mode = mode; save(); drawEditor(); });
        return b;
      });
      slot.append(h("div", { class: "seg", role: "group", "aria-label": "Preview" }, modes));

      const ok = h("button", { type: "button", class: "btn primary", text: "Save theme" });
      ok.addEventListener("click", saveEdit);
      const no = h("button", { type: "button", class: "btn", text: "Cancel" });
      no.addEventListener("click", dropEdit);
      foot.append(ok, no);
      if (edit.id) {
        const del = h("button", { type: "button", class: "icon-btn danger", title: "Delete this theme", "aria-label": "Delete this theme" }, [icon("i-trash")]);
        del.addEventListener("click", (e) => {
          const id = edit.id, c = cfg();
          Object.assign(c, clone(edit.before));
          endEdit(); save(); P.closePage(); remove(id, viaKeyboard(e));
        });
        foot.append(h("span", { class: "grow" }), del);
      }
      ed = { root: body, parts: [m, ...rows, corners], angle, say, modes, spots: [...body.querySelectorAll("[data-part]")] };
      pointed = null;
      drawEditor();
    }
  };

  /* ---------- hard to read: check the page ---------- */
  let fixesAll = {};       // { host: [rules] } saved page fixes
  const send = (type) => P.sendToPage({ sfccThemer: 1, type: type });
  const INACTIVE = "This page doesn't have the theme right now.";

  async function runScan() {
    const btn = $("scanBtn");
    btn.disabled = true; $("scanLabel").textContent = "Scanning…";
    const r = await send("scan");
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
    show("scanResult", true);
    const head = $("scanHead"), list = $("scanList"), acts = $("scanActions");
    head.replaceChildren(); list.replaceChildren(); acts.replaceChildren();
    if (!r || !r.ok) {
      head.appendChild(resultMsg("err", "i-warn", r && r.error === "inactive" ? INACTIVE : P.NO_PAGE));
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
              : h("span", { class: "where none", text: "No stable selector: use Pick element" })
      ]));
    });
    if (r.issues > 5) list.appendChild(h("li", { class: "more", text: "+" + (r.issues - 5) + " more" }));
    if (r.issues) acts.appendChild(actBtn("i-eye", "Show", "Outline them on the page", async () => {
      if (!await send("highlight")) toast(P.NO_PAGE);
    }));
    if (r.rules.length) acts.appendChild(actBtn("i-check", "Save all", "Save " + plural(r.rules.length, "fix", "fixes") + " for this Business Manager", saveScanFixes));
    acts.appendChild(actBtn("i-copy", "Report", "Copy a report to paste into a GitHub issue", async () => {
      const ok = await P.writeClipboard(reportText(r));
      toast(ok ? "Report copied" : "Couldn't copy the report");
    }));
  }
  function actBtn(iconId, label, title, fn) {
    const b = h("button", { type: "button", class: "act", title: title }, [icon(iconId), h("span", { text: label })]);
    b.addEventListener("click", fn);
    return b;
  }
  async function saveScanFixes() {
    const prev = (fixesAll[P.host] || []).slice();
    const r = await send("fixAll");
    if (!r || !r.ok) { toast(P.NO_PAGE); return; }
    await load(); renderFixes();
    toast("Saved " + plural(r.saved, "fix", "fixes"), () => setHostFixes(prev));
    runScan();
  }
  // Plain-text report for a GitHub issue. Only the screen's pipeline name is
  // included: no host, site id or query string. Nor a theme's name: you made it up.
  function reportText(r) {
    const c = cfg(), builtIn = PRESETS.find((p) => p.id === c.presetId);
    const lines = [
      "SFCC BM Companion " + P.appVersion() + " — page check",
      "BM release: " + (r.release || "unknown"),
      "Screen: " + r.screen,
      "Theme: " + (builtIn ? builtIn.name : "own theme") + " (" + r.mode + ")",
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
    const r = await send("pick");
    if (r && r.ok) P.leave();
    else toast(r && r.error === "inactive" ? INACTIVE : P.NO_PAGE);
  }

  /* ---------- saved fixes ---------- */
  function load() {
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
          if (next.length) all[P.host] = next; else delete all[P.host];
          chrome.storage.local.set({ sfccThemerFixes: all }, () => { fixesAll = all; renderFixes(); res(); });
        });
      } catch (e) { res(); }
    });
  }
  function renderFixes() {
    const n = P.host ? (fixesAll[P.host] || []).length : 0;
    show("fixesRow", n > 0);
    $("fixesText").textContent = plural(n, "saved fix", "saved fixes") + " on this Business Manager";
  }
  function undoLastFix() {
    const prev = (fixesAll[P.host] || []).slice();
    if (!prev.length) return;
    setHostFixes(prev.slice(0, -1)).then(() => toast("Removed the last fix", () => setHostFixes(prev)));
  }
  function clearFixes(kb) {
    const prev = (fixesAll[P.host] || []).slice();
    if (!prev.length) return;
    setHostFixes([]).then(() => toast("Cleared " + plural(prev.length, "fix", "fixes"), () => setHostFixes(prev), kb));
  }

  /* ---------- the tab ---------- */
  function render() {
    const c = cfg();
    document.body.classList.toggle("is-original", !!(c && c.original));
    dress(); drawThemes(); renderFixes();
    if (!c) return;
    const dark = ENGINE.resolveDark(c.theme.mode);
    [...$("modeSeg").children].forEach((b) => b.setAttribute("aria-pressed", b.dataset.mode === (c.original ? "own" : c.theme.mode) ? "true" : "false"));
    show("ownHint", !!c.original);
    $("autoContrast").checked = !!c.autoContrast;
    $("autoContrastTag").textContent = dark ? "Repairs what a dark theme leaves unreadable" : "Works in dark mode only";
    $("smoothNav").checked = P.settings.smoothNav !== false;
  }
  // own: no theme, BM as Salesforce made it
  function setMode(mode) {
    const c = cfg(); if (!c) return;
    c.original = mode === "own";
    if (c.original) P.settings.smoothNav = true; else c.theme.mode = mode;
    changed(); P.tools.render();
  }
  // The Dark mode switch on the first tab. Off goes back to what it was.
  function setDark(on) {
    const c = cfg(); if (!c) return;
    const was = P.ui.plain === P.host;      // it had BM's own look before
    P.ui.plain = on && c.original ? P.host : "";
    P.saveUI();
    setMode(on ? "dark" : was ? "own" : "light");
  }
  const isDark = () => { const c = cfg(); return !!c && !c.original && ENGINE.resolveDark(c.theme.mode); };
  function toggleImport(open) {
    show("importArea", open);
    $("importToggleBtn").setAttribute("aria-expanded", open ? "true" : "false");
    if (open) $("importText").focus();
  }
  function wire() {
    [...$("modeSeg").children].forEach((b) => b.addEventListener("click", () => setMode(b.dataset.mode)));
    $("themeGrid").addEventListener("keydown", onTileKeys);
    $("newThemeBtn").addEventListener("click", () => startEdit());
    $("unsavedBtn").addEventListener("click", () => startEdit());
    $("restoreBtn").addEventListener("click", restoreAll);
    $("autoContrast").addEventListener("change", (e) => { const c = cfg(); if (c) { c.autoContrast = e.target.checked; save(); } });
    $("smoothNav").addEventListener("change", (e) => { P.settings.smoothNav = e.target.checked; save(); });

    $("exportBtn").addEventListener("click", () => {
      const n = P.settings.customThemes.length;
      if (!n) { msg("shareMsg", "You have no themes of your own yet.", false); return; }
      P.writeClipboard(ENGINE.exportConfig(P.settings)).then((ok) => msg("shareMsg",
        ok ? "Copied " + plural(n, "theme", "themes") + " as a code. Your Business Managers aren't in it." : "Couldn't copy to the clipboard.", ok));
    });
    $("importToggleBtn").addEventListener("click", () => toggleImport($("importArea").classList.contains("hidden")));
    $("importBtn").addEventListener("click", () => {
      const res = ENGINE.importConfig(P.settings, $("importText").value.trim());
      if (!res.ok) { msg("shareMsg", res.error, false); return; }
      $("importText").value = ""; toggleImport(false);
      save(); render();
      msg("shareMsg", "Added " + plural(res.added, "theme", "themes") + ".", true);
      $("importToggleBtn").focus();
    });

    $("scanBtn").addEventListener("click", runScan);
    $("pickBtn").addEventListener("click", startPick);
    $("fixesUndo").addEventListener("click", undoLastFix);
    $("fixesClear").addEventListener("click", (e) => clearFixes(viaKeyboard(e)));
    window.addEventListener("pagehide", () => { if (pointed) point(null); });
    matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => { render(); drawEditor(); P.tools.render(); });
  }

  P.theme = { load, wire, render, resume, picture, nameFor, idOf, setDark, isDark };
})();
