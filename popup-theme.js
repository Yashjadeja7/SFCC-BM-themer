/* SFCC BM Companion — popup, Theme: light or dark, the themes, the theme editor,
   text that's hard to read, and sharing themes. */
(function () {
  "use strict";
  const P = window.SFCCPOPUP, ENGINE = window.SFCCTHEMER;
  if (!P) return;
  const { $, h, icon, show, toast, msg, plural, viaKeyboard, cfg, save } = P;
  const { PRESETS, PARTS, clone, partOf, withPart, adapted, sameLook, themeFields } = ENGINE;

  /* ---------- which themes there are ---------- */
  const isOwn = (id) => P.settings.customThemes.some((t) => t.id === id);
  // Your own first: you made them because the built-in ones weren't it.
  function themes() {
    return P.settings.customThemes.concat(PRESETS.filter((p) => P.settings.hiddenThemes.indexOf(p.id) < 0));
  }
  const byId = (id) => (id ? themes().find((t) => t.id === id) : null);
  function idOf(theme) { const hit = themes().find((t) => sameLook(t, theme)); return hit ? hit.id : null; }
  function title(c) {
    const t = byId(c.presetId);
    return c.original ? "BM's own" : t ? t.name : "Your own look";
  }
  function nameFor(c) {
    return c.original ? "BM's own look" : title(c) + (c.theme.mode === "light" ? "" : c.theme.mode === "dark" ? ", dark" : ", light or dark");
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

  // A round sample: the header on top, below it the main colour and the page.
  function disc(t) {
    const el = h("span", { class: "disc", "aria-hidden": "true" });
    const flat = (key, at) => { const c = partOf(t, key).color; return "linear-gradient(" + c + "," + c + ") " + at + " no-repeat"; };
    el.style.background = [flat("header", "0 0/100% 50%"), flat("button", "0 100%/50% 50%"), partOf(t, "content").color].join(",");
    return el;
  }

  // The popup takes its colours from the BM in this tab, and its light or dark,
  // so it belongs to the page it sits on and you see which BM you're in.
  function look() {
    const c = P.settings.enabled && cfg();
    if (!c || c.original) return null;
    const dark = ENGINE.resolveDark(c.theme.mode);
    return { mode: dark ? "dark" : "light", vars: ENGINE.popupColors(c.theme, dark) };
  }
  function dress() {
    const now = look();
    P.paint(now);
    if (JSON.stringify(P.ui.look || null) !== JSON.stringify(now)) { P.ui.look = now; P.saveUI(); }
  }

  /* ---------- the theme in use, and the others ---------- */
  function drawCurrent() {
    const c = cfg(), t = byId(c.presetId), own = t && isOwn(t.id), box = $("current");
    const had = box.contains(document.activeElement) ? document.activeElement.dataset.key : "";
    const say = !t ? "Change this look" : own ? "Change " + t.name : "Make your own from " + t.name;
    const change = h("button", { type: "button", class: "round tonal", title: say, "aria-label": say, "data-key": "edit" }, [icon("i-edit")]);
    change.addEventListener("click", () => startEdit(t));
    // It keeps its place when there's nothing to delete, so that a second click
    // on the bin doesn't land on the pencil.
    const del = h("button", { type: "button", class: "round danger", "data-key": "delete" }, [icon("i-trash")]);
    if (t) { del.title = "Delete " + t.name; del.setAttribute("aria-label", del.title); } else del.style.visibility = "hidden";
    del.addEventListener("click", (e) => remove(t.id, viaKeyboard(e)));
    box.replaceChildren(picture(c.theme), h("div", { class: "row-text" }, [h("span", { class: "current-name", text: title(c) }), h("span", { class: "row-sub", text: !t ? "Not saved as a theme" : own ? "Made by you" : "" }), h("div", { class: "current-acts" }, [change, del])]));
    if (had) P.focusKey(had);
  }
  const tiles = () => [...$("themeGrid").querySelectorAll(".theme")];
  // The grid is one Tab stop: arrow keys move between the themes.
  function setRoving(target) { tiles().forEach((b) => { b.tabIndex = b === target ? 0 : -1; }); }
  function drawThemes() {
    const c = cfg(), grid = $("themeGrid");
    if (!c) { grid.replaceChildren(); $("current").replaceChildren(); return; }
    drawCurrent();
    const had = grid.contains(document.activeElement) ? document.activeElement.dataset.key : "";
    grid.replaceChildren(...themes().map((t) => {
      const b = h("button", { type: "button", class: "theme", "data-key": "theme:" + t.id, "aria-pressed": t.id === c.presetId ? "true" : "false", "aria-keyshortcuts": "Delete", title: t.name },
        [disc(Object.assign({}, t, { mode: c.theme.mode })), h("span", { class: "theme-name", text: t.name })]);
      b.addEventListener("click", () => use(t));
      return b;
    }));
    const add = h("button", { type: "button", class: "theme", "data-key": "new", title: "Make a new theme" }, [h("span", { class: "disc add" }, [icon("i-plus")]), h("span", { class: "theme-name", text: "New" })]);
    add.addEventListener("click", () => startEdit());
    grid.append(add);
    if (had) P.focusKey(had);
    const all = tiles();
    setRoving(all.find((b) => b === document.activeElement) || all.find((b) => b.getAttribute("aria-pressed") === "true") || all[0]);
    const n = P.settings.hiddenThemes.length;
    show("restoreRow", n > 0);
    $("restoreText").textContent = plural(n, "built-in theme", "built-in themes") + " deleted";
  }
  function onTileKeys(e) {
    const all = tiles(), i = all.indexOf(document.activeElement);
    if (i < 0) return;
    if (e.key === "Delete") { e.preventDefault(); remove(all[i].dataset.key.replace("theme:", ""), true); return; }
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
    c.presetId = t.id; c.back = "";
    changed();
  }
  function changed() {
    const c = cfg();
    if (c) P.settings.seedTheme = clone(c.theme);
    save(); render(); P.renderDomainList();
  }

  // Deleting applies immediately, with Undo. A Business Manager that uses the
  // theme keeps its look. Undo gives it its name back too, if it still looks so.
  function remove(id, kb) {
    const s = P.settings, t = byId(id); if (!t) return;
    const at = s.customThemes.findIndex((x) => x.id === id), i = themes().indexOf(t);
    const users = Object.keys(s.domains).filter((host) => s.domains[host].presetId === id);
    if (at >= 0) s.customThemes.splice(at, 1); else s.hiddenThemes = s.hiddenThemes.concat(id);
    users.forEach((host) => { s.domains[host].presetId = null; });
    save(); render(); P.renderDomainList();
    const near = tiles()[Math.min(i, tiles().length - 1)];
    if (kb && near) { setRoving(near); near.focus(); }
    toast("Deleted “" + t.name + "”", (kb2) => {
      const s = P.settings;
      if (at < 0) s.hiddenThemes = s.hiddenThemes.filter((x) => x !== id);
      else if (!isOwn(id)) s.customThemes.splice(Math.min(at, s.customThemes.length), 0, t);
      users.forEach((host) => { const d = s.domains[host]; if (d && !d.presetId && sameLook(d.theme, t)) d.presetId = id; });
      save(); render(); P.renderDomainList();
      if (kb2) P.focusKey("theme:" + id);
    }, kb);
  }
  function restoreAll() {
    const s = P.settings, was = s.hiddenThemes;
    s.hiddenThemes = [];
    Object.keys(s.domains).forEach((host) => { const d = s.domains[host]; if (!d.presetId && !d.original) d.presetId = idOf(d.theme); });
    save(); render(); P.renderDomainList();
    P.focusKey("theme:" + was[0]);
  }

  /* ---------- theme editor ----------
     Press a part of the small BM, then a colour. Changes show on the BM page at
     once, so the page is the preview; pointing at a part outlines it there.
     There's nothing to save: the first change makes the theme, every other one
     goes into it, also when the popup closes. Undo is offered on the way out. */
  let edit = null;   // { id ("" until the first change), name, mode, before }
  let ed = null;     // the editor's elements
  const uniqueName = (name, exceptId) => {
    const used = P.settings.customThemes.filter((t) => t.id !== exceptId).concat(PRESETS).map((t) => t.name.toLowerCase());
    let out = name, i = 2;
    while (used.indexOf(out.toLowerCase()) >= 0) out = name.slice(0, 21) + " " + i++;
    return out;
  };
  // Every theme of your own, and what each Business Manager looks like.
  function snapshot() {
    const s = P.settings, looks = {};
    Object.keys(s.domains).forEach((host) => { looks[host] = clone({ theme: s.domains[host].theme, presetId: s.domains[host].presetId }); });
    return { themes: clone(s.customThemes), seed: clone(s.seedTheme), looks };
  }
  function putBack(was) {
    const s = P.settings;
    s.customThemes = was.themes; s.seedTheme = was.seed;
    Object.keys(was.looks).forEach((host) => { if (s.domains[host]) Object.assign(s.domains[host], was.looks[host]); });
    P.saveNow(); P.renderAll();
  }

  // from: the theme to start with. One of your own: change it. Otherwise a new
  // one, from what BM looks like now.
  function startEdit(from) {
    const c = cfg(); if (!c) return;
    const own = from && isOwn(from.id);
    edit = { id: own ? from.id : "", name: own ? from.name : uniqueName(from ? "My " + from.name : "My theme"), mode: c.theme.mode, before: snapshot(), changed: false };
    P.openPage("edit");
  }
  // After each change: into your themes, and onto every BM that uses it.
  function keep() {
    const c = cfg(), s = P.settings;
    const t = ENGINE.normalizeCustom(Object.assign(themeFields(c.theme), { id: edit.id || undefined, name: uniqueName(edit.name, edit.id), mode: "light" }));
    const at = s.customThemes.findIndex((x) => x.id === t.id);
    if (at >= 0) s.customThemes[at] = t; else s.customThemes.push(t);
    edit.id = c.presetId = t.id; edit.changed = true;
    Object.keys(s.domains).forEach((host) => {
      const d = s.domains[host];
      if (d !== c && d.presetId === t.id) d.theme = Object.assign(themeFields(t), { mode: d.theme.mode });
    });
    s.seedTheme = Object.assign(clone(c.theme), { mode: edit.mode });
    save();
  }
  // The editor's sun and moon only show the other mode. This goes back to yours.
  function ownMode() {
    const c = cfg();
    if (!edit || !c || c.theme.mode === edit.mode) return;
    c.theme.mode = edit.mode; P.saveNow();
  }
  // The settings were changed somewhere else meanwhile, see popup.js. was, now:
  // what was stored before and after that.
  function outside(was, now) {
    if (!edit) return;
    if (!cfg() || !P.settings.enabled) { P.closePage(); return; }
    const a = was.domains[P.host], b = now.domains[P.host];
    if (a && b && a.theme.mode !== b.theme.mode) edit.mode = b.theme.mode;
    drawChooser(); drawEditor();
  }
  function endEdit() {
    const was = edit;
    ownMode(); point(null);
    edit = null; ed = null;
    const t = was && was.changed && byId(was.id);
    if (t) toast("Saved “" + t.name + "”", () => putBack(was.before));
  }

  let pointed = null, clearTimer = null;
  // Outline a part, on the small BM and on the page.
  function point(key) {
    clearTimeout(clearTimer);
    if (key === pointed) return;
    pointed = key;
    if (ed) ed.spots.forEach((el) => el.classList.toggle("hot", el.dataset.part === key));
    P.sendToPage({ sfccThemer: 1, type: "part", key: key || "" });
  }
  // The pointer passes gaps between parts: don't flicker.
  const unpoint = () => { clearTimeout(clearTimer); clearTimer = setTimeout(() => point(null), 120); };

  let part = "accent";   // the one being coloured
  const partInfo = (key) => PARTS.find((p) => p.key === key);
  let second = false;      // the header's second colour is the one being chosen
  function setPart(color) {
    const c = cfg(), now = partOf(c.theme, part);
    if (color && part === "header" && now.to) c.theme = second ? withPart(c.theme, part, now.color, color) : withPart(c.theme, part, color, now.to);
    else c.theme = withPart(c.theme, part, color);
    keep(); drawEditor();
  }

  // Colours to start from: strong ones for the header, buttons and links, quiet
  // ones for what lies behind text.
  const STRONG = [["Navy", "#12395b"], ["Blue", "#0b5fc0"], ["Sky", "#0e7fb0"], ["Teal", "#0f766e"], ["Green", "#1f7a3d"], ["Yellow", "#f0b429"], ["Orange", "#c2540a"],
    ["Red", "#b3202e"], ["Pink", "#a52c72"], ["Violet", "#574bbd"], ["Brown", "#7a4a2b"], ["Grey", "#5b6570"], ["Black", "#17191c"], ["White", "#ffffff"]];
  const LIGHT = [["White", "#ffffff"], ["Light grey", "#f3f4f6"], ["Grey", "#e4e6e9"], ["Light blue", "#eaf1fa"], ["Light teal", "#e8f3f2"], ["Light green", "#ebf4ec"], ["Cream", "#fbf6e6"],
    ["Peach", "#fbefe6"], ["Rose", "#fbecec"], ["Pink", "#f8ecf3"], ["Lilac", "#f0eefa"], ["Navy", "#12395b"], ["Dark grey", "#33383f"], ["Black", "#17191c"]];
  const DARK = [["Black", "#000000"], ["Near black", "#121417"], ["Dark grey", "#1c1f23"], ["Grey", "#2a2e33"], ["Dark blue", "#111a24"], ["Navy", "#16263a"], ["Dark teal", "#11201f"],
    ["Dark green", "#14201a"], ["Dark olive", "#1f1d12"], ["Dark brown", "#231a14"], ["Dark red", "#241517"], ["Dark pink", "#23151d"], ["Dark violet", "#1b1828"], ["Slate", "#2a2f3a"]];
  const HEX = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i;

  /* Any colour: how strong and how bright it is in the square, which one on the
     bar. Our own, in the popup: the browser's picker is a window on top of it that
     takes the next click, so that Back seemed to do nothing. */
  function toHsv(hex) {
    const n = parseInt(hex.slice(1), 16), r = (n >> 16) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255, max = Math.max(r, g, b), d = max - Math.min(r, g, b);
    const h = !d ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return { h: h * 60, s: max ? d / max : 0, v: max };
  }
  function fromHsv(c) {
    const f = (n) => { const k = (n + c.h / 60) % 6; return Math.round(255 * (c.v - c.v * c.s * Math.max(0, Math.min(k, 4 - k, 1)))).toString(16).padStart(2, "0"); };
    return "#" + f(5) + f(3) + f(1);
  }
  function picker(label) {
    let c = { h: 210, s: 1, v: 1 }, down = false;
    const knob = h("i"), area = h("div", { class: "pick-area", tabindex: "0", role: "slider", "aria-label": label + ": strength and brightness", "aria-valuemin": "0", "aria-valuemax": "100", "data-key": "pick" }, [knob]);
    const hue = h("input", { type: "range", class: "hue", min: "0", max: "359", step: "1", "aria-label": label + ": colour", "data-key": "hue" });
    const draw = () => {
      area.style.setProperty("--hue", c.h); knob.style.left = c.s * 100 + "%"; knob.style.top = (1 - c.v) * 100 + "%"; knob.style.background = fromHsv(c);
      area.setAttribute("aria-valuenow", String(Math.round(c.s * 100))); area.setAttribute("aria-valuetext", "Strength " + Math.round(c.s * 100) + "%, brightness " + Math.round(c.v * 100) + "%");
      hue.value = String(Math.round(c.h));
    };
    const set = () => { draw(); setPart(fromHsv(c)); };
    const at = (e) => { const r = area.getBoundingClientRect(), in1 = (n) => Math.max(0, Math.min(1, n)); c.s = in1((e.clientX - r.left) / r.width); c.v = 1 - in1((e.clientY - r.top) / r.height); set(); };
    area.addEventListener("pointerdown", (e) => { if (e.button) return; e.stopPropagation(); down = true; area.setPointerCapture(e.pointerId); at(e); });
    area.addEventListener("pointermove", (e) => { if (down) at(e); });
    ["pointerup", "pointercancel", "lostpointercapture"].forEach((t) => area.addEventListener(t, () => { down = false; }));
    area.addEventListener("keydown", (e) => {
      const d = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
      if (!d) return;
      e.preventDefault();
      const n = e.shiftKey ? 0.1 : 0.02, in1 = (x) => Math.max(0, Math.min(1, x));
      c.s = in1(c.s + d[0] * n); c.v = in1(c.v + d[1] * n); set();
    });
    hue.addEventListener("input", () => { c.h = +hue.value; if (c.s < 0.05) c.s = 0.6; if (c.v < 0.1) c.v = 0.6; set(); });
    const el = h("div", { class: "picker" }, [area, hue]);
    // Greys have no hue of their own: the bar stays where it was.
    el.sync = (hex) => { if (fromHsv(c) === hex.toLowerCase()) return; const n = toHsv(hex); c = { h: n.s && n.v ? n.h : c.h, s: n.s, v: n.v }; draw(); };
    draw();
    return el;
  }

  // The colours for the part that's selected.
  let pickOpen = false;
  function chooser() {
    const p = partInfo(part), t0 = cfg().theme, strong = /^(accent|header|button)$/.test(part);
    const now = (t) => { const v = partOf(t, part); return { color: second && v.to ? v.to : v.color, own: v.own }; };
    const sub = h("span", { class: "row-sub" });
    const auto = part !== "accent" && part !== "content" ? h("button", { type: "button", class: "btn small", text: "Automatic", title: "Let the theme choose", "data-key": "auto" }) : null;
    if (auto) auto.addEventListener("click", () => { second = false; setPart(null); });
    const dots = (strong ? STRONG : ENGINE.resolveDark(t0.mode) ? DARK : LIGHT).map(([name, color]) => {
      const b = h("button", { type: "button", class: "dot", title: name, "aria-label": name, "data-key": "dot:" + color }, [icon("i-check")]);
      b.style.background = color; b.style.color = ENGINE.readable(color);
      b.addEventListener("click", () => setPart(color));
      b.sync = (v) => b.setAttribute("aria-pressed", v.own && v.color.toLowerCase() === color ? "true" : "false");
      return b;
    });
    const any = picker(p.label);
    const more = h("button", { type: "button", class: "more", "aria-expanded": pickOpen ? "true" : "false", "data-key": "more" }, [h("i", { class: "dot now" }), h("span", { text: "Any colour" }), icon("i-down")]);
    more.addEventListener("click", () => {
      pickOpen = !pickOpen; more.setAttribute("aria-expanded", pickOpen ? "true" : "false"); any.classList.toggle("hidden", !pickOpen);
      if (pickOpen) any.scrollIntoView({ block: "nearest", behavior: "smooth" });
    });
    any.classList.toggle("hidden", !pickOpen);
    const hex = h("input", { type: "text", class: "text-input hex", maxlength: "7", spellcheck: "false", autocomplete: "off", "aria-label": p.label + ": colour code", "data-key": "hex" });
    hex.addEventListener("input", () => {
      const v = hex.value.trim(), ok = HEX.test(v);
      hex.classList.toggle("bad", !!v && !ok && v.length >= 7);
      if (ok) setPart(v.replace(/^#?(.*)$/, (m, x) => "#" + (x.length === 3 ? x.replace(/./g, "$&$&") : x)).toLowerCase());
    });
    hex.addEventListener("blur", () => drawEditor());

    let fade = null;
    if (part === "header") {
      const which = [["First colour", false], ["Second colour", true]].map(([name, two]) => {
        const b = h("button", { type: "button", class: "dot end", title: name, "aria-label": name, "data-key": "end:" + two });
        b.addEventListener("click", () => { second = two; drawEditor(); });
        b.two = two; return b;
      });
      const sw = h("input", { type: "checkbox", role: "switch", id: "edFade" });
      sw.addEventListener("change", () => {
        const c = cfg(), v = partOf(c.theme, "header"), accent = c.theme.accent, base = v.own ? v.color : accent;
        second = sw.checked;
        c.theme = withPart(c.theme, "header", base, sw.checked ? ENGINE.mixHex(base, accent === base ? "#000000" : accent, 0.6) : "");
        keep(); drawEditor();
      });
      const angle = slider("Direction", "edAngle", 360, 5, "°", "gradAngle"), ends = h("div", { class: "ends", role: "group", "aria-label": "Which colour to choose" }, which);
      fade = h("div", { class: "fade" }, [h("div", { class: "line" }, [h("label", { class: "grow", for: "edFade", text: "Fade into a second colour" }), ends,
        h("span", { class: "switch" }, [sw, h("span", { class: "slider", "aria-hidden": "true" })])]), angle]);
      fade.sync = (t) => {
        const v = partOf(t, "header");
        sw.checked = !!v.to;
        which.forEach((b) => { b.style.background = b.two ? v.to || v.color : v.color; b.setAttribute("aria-pressed", b.two === second ? "true" : "false"); });
        ends.classList.toggle("hidden", !v.to); angle.classList.toggle("hidden", !v.to);
        angle.sync(t);
      };
    }
    const el = h("div", { class: "card chooser", role: "group", "aria-label": p.label }, [
      h("div", { class: "line" }, [h("div", { class: "row-text" }, [h("span", { class: "row-title", text: p.label }), sub]), auto]),
      h("div", { class: "dots" }, dots), h("div", { class: "line" }, [more, hex]), any, fade]);
    el.sync = (t) => {
      if (second && !partOf(t, part).to) second = false;
      const v = now(t), dark = ENGINE.resolveDark(t.mode);
      dots.forEach((d) => d.sync(v));
      more.firstChild.style.background = v.color; any.sync(v.color);
      if (document.activeElement !== hex) { hex.value = v.color; hex.classList.remove("bad"); }
      if (auto) auto.setAttribute("aria-pressed", v.own ? "false" : "true");
      sub.textContent = v.own && adapted(t, part) ? (dark ? "Made for dark mode from your light colour" : "Made for light mode from your dark colour") : p.sub;
      if (fade) fade.sync(t);
    };
    return el;
  }
  function slider(label, id, max, step, unit, key) {
    const input = h("input", { type: "range", id: id, min: "0", max: String(max), step: String(step) }), out = h("output", { class: "val", for: id });
    input.addEventListener("input", () => { cfg().theme[key] = parseInt(input.value, 10); keep(); drawEditor(); });
    const row = h("div", { class: "line" }, [h("label", { for: id, text: label }), input, out]);
    row.sync = (t) => { input.value = t[key]; input.style.setProperty("--p", 100 * t[key] / max + "%"); out.textContent = t[key] + unit; };
    return row;
  }

  // A small BM. Each part is a button.
  function map() {
    const spot = (key, cls, label) => {
      const p = partInfo(key), b = h("button", { type: "button", class: cls, title: p.label, "aria-label": p.label + ": " + p.sub, "data-part": key, "data-key": "part:" + key, text: label });
      b.addEventListener("mouseenter", () => point(key));
      b.addEventListener("mouseleave", unpoint);
      b.addEventListener("focus", () => { if (b.matches(":focus-visible")) point(key); });
      b.addEventListener("blur", unpoint);
      b.addEventListener("click", () => { part = key; second = false; drawChooser(); drawEditor(); });
      return b;
    };
    const el = h("div", { class: "map", role: "group", "aria-label": "Parts of BM" }, [
      spot("header", "m-header", "Header"), spot("rail", "m-rail", "Rail"), spot("menu", "m-menu", "Menu"),
      h("div", { class: "m-page" }, [spot("content", "m-content", "Page"), spot("card", "m-card", "Card"), spot("accent", "m-accent", "Main colour"), spot("button", "m-button", "Button")])]);
    el.sync = (t) => {
      const T = ENGINE.themeTokens(t), card = partOf(t, "card").color;
      el.style.setProperty("--m-line", T.tok.border);
      el.querySelectorAll("button").forEach((b) => {
        const v = partOf(t, b.dataset.part);
        b.setAttribute("aria-pressed", b.dataset.part === part ? "true" : "false");
        if (b.dataset.part === "accent") { b.style.color = ENGINE.ensureContrast(T.link, [card], 4.5); return; }
        b.style.background = headerCSS(v);
        b.style.color = v.to ? ENGINE.readableOnGradient(v.color, v.to) : ENGINE.readable(v.color);
      });
      const r = Math.round(t.radius * 0.8) + "px";
      el.querySelector(".m-card").style.borderRadius = r;
      el.querySelector(".m-button").style.borderRadius = r;
    };
    return el;
  }

  function drawChooser() {
    const next = chooser();
    ed.chooser.replaceWith(next);
    ed.chooser = next;
  }
  function drawEditor() {
    if (!ed || !cfg()) return;
    const t = cfg().theme, dark = ENGINE.resolveDark(t.mode);
    dress();
    [ed.map, ed.chooser, ed.corners].forEach((x) => x.sync(t));
    const say = dark ? "Show it in light mode" : "Show it in dark mode";
    ed.mode.title = say; ed.mode.setAttribute("aria-label", say);
    ed.mode.replaceChildren(icon(dark ? "i-sun" : "i-moon"));
  }
  P.pages.edit = {
    title: () => (edit && edit.id ? "Edit theme" : "New theme"),
    closed: endEdit,
    draw({ body, slot, foot }) {
      part = "accent"; second = pickOpen = false;
      const m = map(), corners = slider("Corners", "edRadius", 20, 1, "px", "radius"), first = h("div");
      // Only for themes that already have it: BM looks calmer without.
      const wash = cfg().theme.pageWash ? h("label", { class: "line" }, [h("span", { class: "grow", text: "Tint across the page" }),
        h("span", { class: "switch" }, [h("input", { type: "checkbox", role: "switch", checked: "" }), h("span", { class: "slider", "aria-hidden": "true" })])]) : null;
      if (wash) wash.querySelector("input").addEventListener("change", (e) => { cfg().theme.pageWash = e.target.checked; keep(); });
      body.append(h("p", { class: "hint", text: "Press a part, then a colour. It saves itself." }), m, first, h("div", { class: "card" }, [corners, wash]));

      const mode = h("button", { type: "button", class: "round", "data-key": "edMode" });
      mode.addEventListener("click", () => { const c = cfg(); c.theme.mode = ENGINE.resolveDark(c.theme.mode) ? "light" : "dark"; save(); drawChooser(); drawEditor(); });
      const del = h("button", { type: "button", class: "round danger", title: "Delete this theme", "aria-label": "Delete this theme" }, [icon("i-trash")]);
      del.addEventListener("click", (e) => {
        const id = edit.id;
        ownMode(); edit.changed = false;
        P.closePage();
        if (id) remove(id, viaKeyboard(e));
      });
      slot.append(mode, del);

      const name = h("input", { type: "text", class: "text-input", id: "edName", maxlength: "24", "aria-label": "Theme name", placeholder: "Theme name", "data-key": "edName" });
      name.value = edit.name;
      name.addEventListener("input", () => { const v = name.value.trim(); if (v) { edit.name = v; keep(); } });
      name.addEventListener("blur", () => { if (edit) name.value = edit.name; });
      name.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); P.closePage(); } });
      const done = h("button", { type: "button", class: "btn primary", text: "Done" });
      done.addEventListener("click", () => P.closePage());
      foot.append(name, done);
      ed = { map: m, chooser: first, corners, mode, spots: [...m.querySelectorAll("[data-part]")] };
      pointed = null;
      drawChooser(); drawEditor();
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

  /* ---------- light or dark ---------- */
  const MODES = [["light", "Light", "i-sun", ""], ["dark", "Dark", "i-moon", "Dark mode on and off: " + window.SFCCLABS.keyText("dark")], ["auto", "Auto", "i-auto", "Follow your system setting"]];
  function modeButtons(el) {
    el.replaceChildren(...MODES.map(([id, name, pic, title]) => {
      const b = h("button", { type: "button", "data-mode": id, "data-key": "mode:" + id, "aria-pressed": "false" }, [icon(pic), h("span", { text: name })]);
      if (title) b.title = title;
      b.addEventListener("click", () => look_((c) => { c.theme.mode = id; }));
      return b;
    }));
  }
  function markModes() {
    const c = cfg(); if (!c) return;
    $("useTheme").checked = !c.original;
    document.querySelectorAll("[data-modes] > button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.mode === c.theme.mode ? "true" : "false"));
  }
  // What the first page's switch shows and does. The shortcut does the same.
  const system = () => matchMedia("(prefers-color-scheme: dark)").matches;
  const dark = () => { const c = cfg(); return { on: !c.original && ENGINE.resolveDark(c.theme.mode), auto: !c.original && c.theme.mode === "auto" }; };
  const flipDark = () => look_((c) => ENGINE.flipDark(c, system()), true);

  /* ---------- the page ---------- */
  P.pages.fix = { title: () => "Hard to read", panel: "panel-fix" };
  P.pages.share = { title: () => "Share themes", panel: "panel-share" };
  function render() {
    const c = cfg();
    document.body.classList.toggle("is-original", !!(c && c.original));
    dress(); drawThemes(); renderFixes();
    if (!c) return;
    markModes();
    show("ownHint", !!c.original);
    $("autoContrast").checked = !!c.autoContrast;
    $("autoContrastTag").textContent = ENGINE.resolveDark(c.theme.mode) ? "Repairs what a dark theme leaves unreadable" : "Works in dark mode only";
  }
  // A look you chose yourself is what counts from now on, not the one before it.
  function look_(change, keep) {
    const c = cfg(); if (!c) return;
    if (!keep) c.back = "";
    change(c);
    changed(); P.tools.render();
  }
  function wire() {
    modeButtons($("pane-theme").querySelector("[data-modes]"));
    // Off: no theme, BM as Salesforce made it. The theme is kept for when it's on again.
    $("useTheme").addEventListener("change", (e) => look_((c) => { c.original = !e.target.checked; }));
    $("themeGrid").addEventListener("keydown", onTileKeys);
    $("fixBtn").addEventListener("click", () => P.openPage("fix"));
    $("shareBtn").addEventListener("click", () => P.openPage("share"));
    $("restoreBtn").addEventListener("click", restoreAll);
    $("autoContrast").addEventListener("change", (e) => { const c = cfg(); if (c) { c.autoContrast = e.target.checked; save(); } });

    $("exportBtn").addEventListener("click", () => {
      const n = P.settings.customThemes.length;
      if (!n) { msg("shareMsg", "You have no themes of your own yet.", false); return; }
      P.writeClipboard(ENGINE.exportConfig(P.settings)).then((ok) => msg("shareMsg",
        ok ? "Copied " + plural(n, "theme", "themes") + "." : "Couldn't copy to the clipboard.", ok));
    });
    $("importBtn").addEventListener("click", () => {
      const res = ENGINE.importConfig(P.settings, $("importText").value.trim());
      if (!res.ok) { msg("shareMsg", res.error, false); return; }
      $("importText").value = "";
      save(); render();
      msg("shareMsg", "Added " + plural(res.added, "theme", "themes") + ".", true);
    });

    $("scanBtn").addEventListener("click", runScan);
    $("pickBtn").addEventListener("click", startPick);
    $("fixesUndo").addEventListener("click", undoLastFix);
    $("fixesClear").addEventListener("click", (e) => clearFixes(viaKeyboard(e)));
    window.addEventListener("pagehide", () => { ownMode(); if (pointed) point(null); });
    matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => { render(); drawEditor(); P.tools.render(); });
  }

  P.theme = { load, wire, render, picture, nameFor, idOf, dark, flipDark, outside };
})();
