/* Tools › Find a field: BM's forms list every attribute of an object, one below
   the other (a product can have 250, most of them empty). This adds a small
   search at the top of them: type part of a field's name, ID or value and only
   those fields stay, or show only the ones that are filled in.

   Tick fields in the list, click them on the page, or press Enter to keep the
   search itself; several work at once. They stay for every screen of that kind
   (every product), and can be saved under a name, say for a ticket.

   It knows three kinds of form: the classic ones (tables of label | value),
   custom site preferences, and a component's settings in Page Designer.

   Fields are only hidden from view (data-sfcc-ff); the form keeps all of them,
   so BM saves exactly what it would have saved. */
(function () {
  "use strict";
  const L = window.SFCCLABS;
  if (!L || !L.register) return;

  const HIDE = "data-sfcc-ff", ROOM = "data-sfcc-ffroom", PICK = "data-sfcc-ffpick";
  const pageCSS = (room, color) => `[${HIDE}]{display:none!important}[${ROOM}]{padding-top:${room}px!important}` +
    `[${PICK}]{cursor:pointer!important}[${PICK}] *{cursor:pointer!important}` +
    // Clicks don't come through on a locked form's fields or in a text editor's frame.
    `[${PICK}] :is(input,select,textarea,button,iframe,a){pointer-events:none!important}` +
    `[${PICK}]:hover{outline:2px dashed ${color}!important;outline-offset:-2px!important}[${PICK}="on"],[${PICK}="on"]:hover{outline:2px solid ${color}!important;outline-offset:-2px!important}`;
  const CSS = `
    /* A small pill until it's used; then it grows to the left. */
    .ff { position: absolute; cursor: default; height: auto; padding: 4px; gap: 2px; flex-direction: column; align-items: stretch; box-sizing: border-box; white-space: normal; border-radius: 21px; font-size: 13px; line-height: 18px; transition: width .16s ease-out, border-color .12s; }
    .ff:hover { background: var(--bg); }
    .ff [hidden], .ff.idle .ff-filled { display: none; }
    .ff.idle { cursor: text; }
    .ff.idle:hover, .ff.on { border-color: var(--acc); }
    .ff:focus-within { outline: 2px solid var(--acc); outline-offset: 0; }
    .ff svg { width: 17px; height: 17px; flex: none; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
    .ff button { border: 0; border-radius: 15px; height: 30px; padding: 0 12px; background: transparent; color: var(--fg); font: inherit; cursor: pointer; white-space: nowrap; }
    .ff button:hover { background: var(--bg2); }
    .ff .ff-filled { background: var(--bg2); }
    .ff button[aria-pressed=true], .ff .ff-main { background: var(--acc); color: var(--on); }
    .ff .ff-main:hover, .ff button[aria-pressed=true]:hover { filter: brightness(1.08); }
    .ff .ff-link { padding: 0 9px; color: var(--acc); font-weight: 500; }
    .ff-row { display: flex; align-items: center; gap: 8px; min-height: 32px; }
    .ff-row > svg { margin-left: 9px; color: var(--mut); }
    .ff-row > input { flex: 1; min-width: 40px; height: 32px; padding: 0; border: 0; outline: 0; background: transparent; }
    .ff-n { color: var(--mut); font-size: 12px; font-variant-numeric: tabular-nums; white-space: nowrap; }
    .ff.idle .ff-n { padding-right: 11px; }
    .ff-bar { display: flex; flex-wrap: wrap; align-items: center; gap: 5px; max-height: 108px; overflow: auto; padding: 2px 2px 3px 6px; scrollbar-width: thin; }
    .ff-bar b { font-weight: 600; padding: 0 3px; }
    .ff-bar .ff-end { margin-left: auto; display: flex; }
    .ff-tag { display: inline-flex; align-items: center; max-width: 100%; height: 28px; background: var(--tint); border-radius: 14px; padding-left: 12px; }
    .ff-tag span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .ff .ff-tag button { display: grid; place-items: center; flex: none; width: 24px; height: 24px; margin: 0 2px; padding: 0; color: var(--mut); }
    .ff .ff-tag button:hover { color: var(--fg); }
    .ff-tag svg, .ff-del svg { width: 12px; height: 12px; stroke-width: 2.2; }
    .ff-bar.off .ff-tag { opacity: .55; }
    .ff .ff-join { height: 24px; padding: 0 7px; color: var(--acc); }
    .ff-bar .ff-row { flex: 1; gap: 4px; }
    .ff-bar .ff-row > input { height: 30px; border: 1px solid var(--line); border-radius: 15px; padding: 0 12px; background: var(--bg); }
    .ff-bar .ff-row > input:focus { border-color: var(--acc); }

    .ff-drop { position: absolute; top: calc(100% + 8px); left: 0; right: 0; box-sizing: border-box; background: var(--bg); border: 1px solid var(--line); border-radius: 20px; box-shadow: var(--shadow); padding: 7px; max-height: min(440px, 62vh); overflow: auto; overscroll-behavior: contain; scrollbar-width: thin; }
    .ff-drop h3 { margin: 9px 11px 4px; font-size: 12px; font-weight: 600; color: var(--mut); }
    .ff-drop p { margin: 8px 11px 7px; color: var(--mut); font-size: 12px; line-height: 17px; }
    .ff-foot { display: flex; align-items: flex-start; justify-content: space-between; gap: 18px; } .ff-foot span:last-child { flex: none; }
    .ff-opt { display: grid; grid-template-columns: 20px minmax(0, 1fr) auto; align-items: center; gap: 12px; min-height: 44px; box-sizing: border-box; padding: 5px 11px; border-radius: 13px; cursor: pointer; }
    .ff-opt.at, .ff-opt:hover { background: var(--bg2); }
    .ff-opt > svg { justify-self: center; color: var(--mut); }
    .ff-opt > div { min-width: 0; } .ff-opt > div > * { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .ff-opt small { font-size: 12px; line-height: 16px; color: var(--mut); }
    .ff-opt .ff-v { max-width: 150px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--mut); font-size: 12px; text-align: right; }
    .ff-opt mark { background: transparent; color: var(--acc); font-weight: 600; }
    .ff-opt.now { font-weight: 600; } .ff-opt.now small { font-weight: 400; }
    .ff .ff-del { width: 28px; height: 28px; margin-right: -5px; padding: 0; color: var(--mut); }
    .ff-tick { width: 18px; height: 18px; box-sizing: border-box; border: 1.6px solid var(--mut); border-radius: 50%; display: grid; place-items: center; }
    .ff-tick svg { width: 11px; height: 11px; stroke-width: 3; visibility: hidden; }
    [aria-selected=true] > .ff-tick { background: var(--acc); border-color: var(--acc); color: var(--on); }
    [aria-selected=true] > .ff-tick svg { visibility: visible; }
    @media (prefers-reduced-motion: reduce) { .ff { transition: none; } }
  `;
  const svg = (d) => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>';
  const ICON = svg("M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4"), TARGET = svg("M5 4l6.2 15 2.4-6.3L20 10.3z"), SAVED = svg("M7 4h10v16l-5-4-5 4z"), ALL = svg("M5 7h14M5 12h14M5 17h14"), TICK = svg("M5 12.5l4.5 4.5L19 7.5"), CROSS = svg("M6 6l12 12M18 6L6 18");
  const FIELD = "input:not([type=hidden]):not([type=submit]):not([type=button]):not([type=image]), select, textarea, [contenteditable=true]";
  const BUTTON = "button, input[type=submit], input[type=button]";
  const text = (e) => (e ? e.textContent || "" : "").replace(/\s+/g, " ").trim();

  // Site-specific fields have a list to pick the site and a "use the default"
  // checkbox around the value itself.
  const SITE = /_SSAContext$|SSADefault(_Checkbox)?$/;

  // What someone would call this field's value; "" when it's empty.
  function valueOf(cell) {
    const fields = Array.from(cell.querySelectorAll(FIELD)).filter((f) => !f.closest("[role=toolbar]") && !SITE.test(f.name || ""));
    if (!fields.length) return text(cell);
    return fields.map((f) => {
      if (f.type === "checkbox" || f.type === "radio") return f.checked ? "on" : "";
      if (f.type === "password") return f.value ? "\u2022" : "";      // filled in, but not searchable
      if (f.localName === "select") return Array.from(f.selectedOptions, text).filter((t) => t && !/^(-.*-|none|undefined)$/i.test(t)).join(" ");
      return f.value === undefined ? text(f) : f.value.trim();
    }).filter(Boolean).join(" ");
  }

  /* ---------- the kinds of form ----------
     Each returns { kind, min, items: [{ el, name, title, label, value }], parts: [{ els, items }] }:
     the fields, and what only makes sense while one of its fields shows (a
     group's heading, the row a nested table sits in). Forms with fewer fields
     than min fit on a screen and don't get a search. name says which field it
     is (its ID, if BM gives it), title is what BM calls it; label is what a search looks through. */

  // Classic screens: rows of label cell | value cell. A group of attributes can
  // be a table of its own inside a row of the outer one.
  const isField = (r) => r.cells.length === 2 && !r.cells[0].querySelector(FIELD) && /^.{1,120}:\s*\*?$/.test(text(r.cells[0]));
  const isGroup = (r) => r.cells.length === 1 && r.cells[0].matches(L.part("form.group"));
  // BM writes "Product.manufacturerSKU" next to the name of most attributes.
  function attributeId(cell) {
    const e = cell.querySelector(L.part("form.id"));
    return e ? (e.getAttribute("data-dw-tooltip") || "").split(".").slice(1).join(".") : "";
  }
  function classic() {
    const parts = [];
    const walk = (table) => {
      const all = [], groups = [];
      let group = null;
      const add = (list) => { all.push(...list); if (group) group.items.push(...list); };
      for (const r of table.rows) {
        if (isField(r)) { const name = L.fieldName(text(r.cells[0])), id = attributeId(r.cells[0]); add([{ el: r, name: id || name, title: name, label: name + " " + id, value: () => valueOf(r.cells[1]) }]); continue; }
        const inner = Array.from(r.querySelectorAll("table")).filter((t) => t.parentElement.closest("table") === table).flatMap(walk);
        if (inner.length) { parts.push({ els: [r], items: inner }); add(inner); }
        else if (isGroup(r)) groups.push(group = { els: [r], items: [] });
        else if (group && !r.querySelector(BUTTON)) group.els.push(r);      // Apply and Reset stay
      }
      // A heading with nothing under it only gets in the way of a search.
      if (all.length) groups.forEach((g) => { if (g.items.length || !g.els.slice(1).some(text)) parts.push(g); });
      return all;
    };
    const items = Array.from(document.querySelectorAll("table")).filter((t) => !t.parentElement.closest("table")).flatMap(walk);
    // An attribute in more than one group can be edited in one of them only; the
    // others say "Maintained in attribute group '...'". Those aren't fields.
    const edits = (x) => !!x.el.cells[1].querySelector(FIELD), real = new Set(items.filter(edits).map((x) => x.name));
    items.forEach((x) => { x.pointer = real.has(x.name) && !edits(x); });
    // "ViewProduct_52-Edit" and "ViewProduct_52-Dispatch" are both a product.
    const kind = L.bmPath(location.pathname).screen.replace(/-.*$/, "").replace(/_\d+$/, "").replace(/\W/g, "") || "form";
    return { kind, min: 12, items, parts };
  }

  // Custom site preferences: the only form with the real attribute IDs in it.
  // The cell reads "Enable Gift Wrap (giftWrapEnabled)(common.attribute.type...)".
  const title = (r, id) => L.fieldName(text(r.cells[0]).split("(" + id + ")")[0]);
  function preferences() {
    const items = Array.from(document.querySelectorAll(L.part("prefs.row"))).map((r) => {
      const f = r.querySelector(L.part("prefs.id")), id = f && (/bm-attribute-id-(\S+)/.exec(f.className) || [])[1];
      return id && r.cells.length > 1 ? { el: r, name: id, title: title(r, id), label: title(r, id) + " " + id, value: () => valueOf(r.cells[1]) } : null;
    }).filter(Boolean);
    return { kind: "preferences", min: 8, items, parts: [] };
  }

  // Page Designer: the settings of the component you've selected.
  function component() {
    const items = [], parts = [];
    document.querySelectorAll(L.part("designer.group")).forEach((set) => {
      const ROW = L.part("designer.row");
      const own = Array.from(set.querySelectorAll(ROW)).filter((r) => !r.querySelector(ROW)).map((r) => {
        const l = r.querySelector(L.part("designer.label"));
        // An image shows its path as text; other fields have an input.
        return l && text(l) ? { el: r, name: L.fieldName(text(l)), title: L.fieldName(text(l)), label: text(l), value: () => valueOf(r.querySelector("figcaption") || r) } : null;
      }).filter(Boolean);
      if (own.length) { items.push(...own); parts.push({ els: [set], items: own }); }
    });
    return { kind: "component", min: 5, items, parts };      // tall ones: rich text, images
  }

  L.register({
    id: "fields",
    frames: "top",
    start(ctx) {
      const signal = ctx.signal;
      const h = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt) e.textContent = txt; if (tag === "button") e.type = "button"; return e; };
      const button = (cls, txt, fn, title) => { const b = h("button", cls, txt); if (title) { b.title = title; if (!txt) b.setAttribute("aria-label", title); } b.addEventListener("click", fn); return b; };
      const cross = (cls, fn, title) => { const b = button(cls, "", fn, title); b.innerHTML = CROSS; return b; };
      const WIDE = 420, SMALL = 196;
      let form = null, chip = null, input = null, count = null, filled = null, bar = null, drop = null, style = null, page = null;
      let mt = 0, screen = "", placed = "", box = null, picking = false, naming = false, room = 44, at = 0;
      let saved = L.normalizeFieldSets(ctx.state.fields);
      const here = {};          // searches that are only for this page, see keep()

      function findForm() {
        return [preferences, component, classic].map((f) => f()).find((f) => f.items.length >= f.min) || null;
      }

      /* ---------- the searches in use ---------- */
      const NONE = { terms: [], all: false, pause: false, name: "" };
      const now = () => (form && (here[form.kind] || saved.now[form.kind])) || NONE;
      // On a customer or an order, a search that isn't a field's name can be
      // someone's name or email. That one is for this page only, never stored.
      const storable = (k) => k.x || !/customer|order/i.test(form.kind) || form.items.some((x) => L.matchField(x.label, "", k.t));
      function store(next) { saved = L.normalizeFieldSets(next); ctx.setState({ fields: saved }); }
      function keep(change) {
        const n = Object.assign({}, now(), change), k = form.kind;
        if (!n.terms.length) { n.name = ""; naming = false; }
        if (n.terms.every(storable)) delete here[k]; else here[k] = n;
        store({ sets: saved.sets, now: Object.assign({}, saved.now, { [k]: Object.assign({}, n, { terms: n.terms.filter(storable) }) }) });
        refresh();
      }
      const same = (a, b) => !a.x === !b.x && a.t.toLowerCase() === b.t.toLowerCase();
      const has = (k) => now().terms.some((o) => same(o, k));
      const add = (k) => keep({ terms: has(k) ? now().terms : now().terms.concat(k), pause: false });
      const take = (k) => keep({ terms: now().terms.filter((o) => !same(o, k)) });
      const toggle = (k) => (has(k) ? take(k) : add(k));
      const fieldOf = (k) => k.x && form.items.find((x) => !x.pointer && x.name.toLowerCase() === k.t.toLowerCase());
      // Another preference group or component has other fields: what was picked
      // there is kept, but doesn't hide anything here.
      const isHere = (k) => !k.x || !!fieldOf(k);
      function refresh() { render(); apply(); place(); }

      function apply() {
        const q = input ? input.value.trim() : "", only = !!filled && filled.getAttribute("aria-pressed") === "true", n = now();
        const typed = q ? [{ t: q }] : [], kept = picking || n.pause ? [] : n.terms.filter(isHere), terms = kept.concat(typed);
        const active = !!form && (!!terms.length || only), hide = new Set();
        let first = null, shown = 0;
        if (active) {
          const on = new Set();
          form.items.forEach((x) => {
            if (x.pointer) { hide.add(x.el); return; }
            const v = x.value();
            // A field BM or the browser complains about always stays in view.
            const wrong = x.el.querySelector(":invalid") || Array.from(x.el.querySelectorAll('[class*="error"]')).some(text);
            if (wrong || ((!only || v) && (!terms.length || L.matchTerms(x, v, terms, n.all)))) {
              on.add(x); shown++;
              if (!first && (!q || L.matchField(x.label, v, q))) first = x.el;
            } else hide.add(x.el);
          });
          form.parts.forEach((p) => { if (!p.items.some((x) => on.has(x))) p.els.forEach((e) => hide.add(e)); });
        }
        document.querySelectorAll("[" + HIDE + "]").forEach((e) => { if (!hide.has(e)) e.removeAttribute(HIDE); });
        hide.forEach((e) => { if (!e.hasAttribute(HIDE)) e.setAttribute(HIDE, ""); });
        const total = form ? form.items.filter((x) => !x.pointer).length : 0;
        if (count && form) count.textContent = active ? shown + " of " + total : total + " fields";
        if (chip) chip.classList.toggle("on", active);
        markPicks();
        return first;
      }
      const search = () => {
        const first = apply();
        if (!first) return;
        const r = first.getBoundingClientRect();
        // A value can be taller than the window (a tax breakdown): show its start.
        const tall = r.height > innerHeight / 2;
        if (r.top < 120 || (tall ? r.top > innerHeight / 2 : r.bottom > innerHeight - 60)) first.scrollIntoView({ block: tall ? "start" : "center" });
      };

      /* ---------- picking fields on the page ---------- */
      function markPicks() {
        const on = new Map();
        if (picking && form) form.items.forEach((x) => on.set(x.el, now().terms.some((k) => k.x && same(k, { t: x.name, x: true })) ? "on" : ""));
        document.querySelectorAll("[" + PICK + "]").forEach((e) => { if (!on.has(e)) e.removeAttribute(PICK); });
        on.forEach((v, e) => { if (e.getAttribute(PICK) !== v) e.setAttribute(PICK, v); });
      }
      function pick(on) {
        if (picking === on) return;
        picking = on;
        if (input) input.value = "";
        closeDrop();
        if (on && now().pause) keep({ pause: false }); else refresh();
      }
      ["pointerdown", "mousedown", "mouseup", "click"].forEach((type) => document.addEventListener(type, (e) => {
        if (type === "pointerdown" && drop && e.target !== ctx.ui.host) closeDrop();
        if (!picking || !form) return;
        const x = form.items.find((i) => i.el.contains(e.target));
        if (!x) return;
        e.preventDefault(); e.stopImmediatePropagation();       // choosing a field doesn't change it
        if (type === "click") toggle({ t: x.name, x: true });
      }, { capture: true, signal }));
      document.addEventListener("keydown", (e) => {
        if (picking && e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); pick(false); }
        else if (input && e.altKey && e.shiftKey && !e.ctrlKey && !e.metaKey && e.code === "KeyF") { e.preventDefault(); e.stopImmediatePropagation(); input.focus(); input.select(); openDrop(); }
      }, { capture: true, signal });

      /* ---------- the bar: what's in use ---------- */
      const sets = () => saved.sets.filter((s) => s.on === form.kind);
      const current = () => { const n = now(); return n.name ? sets().find((s) => s.name.toLowerCase() === n.name.toLowerCase()) : null; };
      const unchanged = (s) => { const n = now(); return s.all === n.all && s.terms.length === n.terms.length && s.terms.every((k) => n.terms.some((o) => same(o, k))); };
      function tag(k) {
        const t = h("span", "ff-tag"), f = fieldOf(k), name = h("span", "", f ? f.title : "\u201c" + k.t + "\u201d");
        name.title = k.x ? "The field " + k.t : "Every field with \u201c" + k.t + "\u201d in its name, ID or value";
        t.append(name, cross("", () => take(k), "Remove " + (f ? f.title : k.t)));
        return t;
      }
      function render() {
        if (!chip || !form) return;
        const n = now(), used = current(), shown = n.terms.filter(isHere), away = n.terms.length - shown.length;
        input.placeholder = picking ? "Click the fields you need" : n.terms.length ? "Add a field or a search" : "Find a field";
        bar.hidden = !n.terms.length && !picking;
        bar.className = "ff-bar" + (n.pause ? " off" : "");
        const typing = naming && bar.querySelector("input");
        if (typing) return;                     // don't redraw under someone's typing
        bar.replaceChildren();
        if (naming) { bar.append(nameRow(used)); return; }
        if (used) bar.append(h("b", "", used.name + (unchanged(used) ? "" : " (edited)")));
        const texts = shown.filter((k) => !k.x);
        texts.forEach((k, i) => {
          if (i) bar.append(button("ff-join", n.all ? "and" : "or", () => keep({ all: !n.all }),
            n.all ? "Fields that match all of these searches. Click for any of them." : "Fields that match any of these searches. Click for all of them."));
          bar.append(tag(k));
        });
        shown.filter((k) => k.x).forEach((k) => bar.append(tag(k)));
        if (away) bar.append(h("span", "ff-n", (shown.length ? "+ " : "") + away + " not on this screen"));
        const end = h("span", "ff-end");
        if (picking) end.append(button("ff-main", "Done", () => pick(false)));
        else {
          if (!used || !unchanged(used)) end.append(button("ff-link", "Save", () => { naming = true; closeDrop(); render(); place(); const i = bar.querySelector("input"); i.focus(); i.select(); }, "Save these under a name, to get them back with one click"));
          if (shown.length) end.append(button("ff-link", n.pause ? "Show only these" : "Show all", () => keep({ pause: !n.pause }), n.pause ? "Hide the other fields again" : "Show every field, and keep these for later"));
        }
        bar.append(end);
      }
      function nameRow(used) {
        const row = h("div", "ff-row"), name = h("input"), done = () => { naming = false; bar.replaceChildren(); refresh(); };
        name.type = "text"; name.maxLength = 40; name.placeholder = "Name, like a ticket number"; name.setAttribute("aria-label", "Name for these fields");
        name.value = used ? used.name : "";
        const save = () => {
          const n = now(), nm = name.value.replace(/\s+/g, " ").trim(), terms = n.terms.filter(storable);
          if (!nm) { name.focus(); return; }
          if (!terms.length) { name.value = ""; name.placeholder = "Not saved: could be customer data"; return; }
          const set = { name: nm, on: form.kind, terms, all: n.all };
          store({ now: saved.now, sets: saved.sets.filter((s) => !(s.on === set.on && s.name.toLowerCase() === nm.toLowerCase())).concat(set) });
          naming = false; bar.replaceChildren();
          keep({ name: nm });
        };
        name.addEventListener("keydown", (e) => {
          if (e.key === "Enter") { e.preventDefault(); save(); }
          if (e.key === "Escape") { e.stopPropagation(); done(); input.focus(); closeDrop(); }
        });
        row.append(name, button("ff-main", "Save", save), button("", "Cancel", done));
        return row;
      }

      /* ---------- the list under the box ---------- */
      let opts = [];
      function closeDrop() { if (drop) drop.remove(); drop = null; opts = []; if (input) { input.setAttribute("aria-expanded", "false"); input.removeAttribute("aria-activedescendant"); } }
      function mark(text, q) {
        const e = h("span"), i = q ? text.toLowerCase().indexOf(q.toLowerCase()) : -1;
        if (i < 0) e.textContent = text;
        else { const m = h("mark", "", text.slice(i, i + q.length)); e.append(text.slice(0, i), m, text.slice(i + q.length)); }
        return e;
      }
      function openDrop() {
        if (!chip || !form || picking) { closeDrop(); return; }
        const scroll = drop ? drop.scrollTop : 0;
        if (drop) drop.remove();
        drop = h("div", "ff-drop"); drop.id = "ff-drop"; drop.setAttribute("role", "listbox"); drop.setAttribute("aria-label", "Fields");
        opts = [];
        const q = input.value.replace(/\s+/g, " ").trim(), n = now();
        // Blurred on the page means not shown here either.
        const hush = !!(ctx.settings.labs.privacy && ctx.state.privacy);
        const two = (a, b) => { const e = h("div"); e.append(a, b); return e; }, small = (t) => h("small", "", t);
        const option = (kids, run, selected) => {
          const o = h("div", "ff-opt"), i = opts.length;
          o.id = "ff-o" + i; o.setAttribute("role", "option"); o.append(...kids);
          if (selected !== undefined) o.setAttribute("aria-selected", String(selected));
          o.addEventListener("pointermove", () => { if (at !== i) { at = i; point(false); } });
          o.addEventListener("click", run);
          opts.push({ el: o, run }); drop.append(o);
          return o;
        };
        const pic = (code) => { const s = h("span"); s.innerHTML = code; return s.firstChild; }, tickBox = () => { const s = h("span", "ff-tick"); s.innerHTML = TICK; return s; };
        if (q) {
          const seen = new Set(), byName = [], byValue = [];
          form.items.forEach((x) => {
            const id = x.name.toLowerCase();
            if (x.pointer || seen.has(id)) return;
            const v = x.value();
            if (L.matchField(x.label, "", q)) { seen.add(id); byName.push([x, v]); }
            else if (L.matchField("", v, q)) { seen.add(id); byValue.push([x, v, true]); }
          });
          const all = byName.concat(byValue);
          if (!all.length) { drop.append(h("p", "", "No field here has \u201c" + q + "\u201d in its name, ID or value.")); }
          else {
            option([pic(ALL), two(h("span", "", "Every field with \u201c" + q + "\u201d"), small("On every screen like this one")), h("span", "ff-v", all.length === 1 ? "1 field" : all.length + " fields")], () => { input.value = ""; at = 0; add({ t: q }); openDrop(); });
            drop.append(h("h3", "", "Or tick the ones you need"));
            all.slice(0, 60).forEach(([x, v, byIt]) => {
              const k = { t: x.name, x: true };
              // Its value on the right, from where the search is found in it.
              const val = hush ? "" : (byIt ? v.replace(/\s+/g, " ").slice(Math.max(0, v.toLowerCase().indexOf(q.toLowerCase()) - 8)) : v === "on" ? "On" : v.replace(/\s+/g, " ")).slice(0, 60);
              const right = mark(val, byIt ? q : ""), id = h("small"); right.className = "ff-v"; if (val) right.title = "Its value";
              id.append(mark(x.name, byIt ? "" : q));
              option([tickBox(), x.name === x.title ? two(mark(x.title, byIt ? "" : q), "") : two(mark(x.title, byIt ? "" : q), id), right], () => { toggle(k); openDrop(); }, has(k)).title = x.title;
            });
            if (all.length > 60) drop.append(h("p", "", (all.length - 60) + " more. Type more letters to narrow it down."));
          }
        } else {
          const list = sets(), used = current();
          if (list.length) drop.append(h("h3", "", "Saved"));
          list.forEach((s) => {
            const o = option([pic(SAVED), two(h("span", "", s.name), small(s.terms.map((k) => (fieldOf(k) || { title: k.t }).title).join(", ")))],
              () => { closeDrop(); keep({ terms: s.terms, all: s.all, pause: false, name: s.name }); });
            o.classList.toggle("now", s === used);
            const x = cross("ff-del", (e) => {
              e.stopPropagation();
              store({ now: saved.now, sets: saved.sets.filter((y) => !(y.on === s.on && y.name === s.name)) });
              refresh(); openDrop();
            }, "Delete " + s.name);
            o.append(x);
          });
          option([pic(TARGET), two(h("span", "", "Pick on the page"), small("Click the fields you need"))], () => pick(true));
          if (n.terms.length) option([pic(CROSS), two(h("span", "", "Clear"), small("Show every field again"))], () => { closeDrop(); keep({ terms: [], all: false, pause: false }); });
          const foot = h("p", "ff-foot"); foot.append(h("span", "", list.length ? "Or type a name, an ID or a value." : "Or type a name, an ID or a value. What you choose stays for the next screen like this one."), h("span", "", L.keyText("fields")));
          drop.append(foot);
        }
        drop.addEventListener("pointerdown", (e) => e.preventDefault());     // the box keeps the focus
        chip.append(drop); drop.scrollTop = scroll;
        input.setAttribute("aria-expanded", "true");
        at = Math.min(at, opts.length - 1);
        point(false);
      }
      function point(scroll) {
        // Without a query nothing is chosen until the arrow keys are used.
        opts.forEach((o, i) => o.el.classList.toggle("at", i === at));
        if (opts[at]) { input.setAttribute("aria-activedescendant", opts[at].el.id); if (scroll) opts[at].el.scrollIntoView({ block: "nearest" }); }
        else input.removeAttribute("aria-activedescendant");
      }

      // At the top right of the part of the page that scrolls, so it stays in
      // reach on a long form. It moves left past BM's own buttons there; when
      // there's no room (Page Designer's narrow panel) the form starts lower.
      function scroller(el) {
        // Once found it stays, also when a search leaves too little to scroll.
        if (box && box.isConnected && box.contains(el)) return box;
        const root = document.scrollingElement || document.documentElement, all = [];
        for (let s = el.parentElement; s && s !== document.body && s !== root; s = s.parentElement) {
          if (/auto|scroll/.test(getComputedStyle(s).overflowY) && s.clientHeight > 200) all.push(s);
        }
        return (box = all.find((s) => s.scrollHeight > s.clientHeight + 4) || all[0] || root);
      }
      function place() {
        if (!chip || !form) return;
        const s = scroller(form.items[0].el), root = document.scrollingElement || document.documentElement;
        const whole = s === root, r = whole ? { left: 0, top: 0 } : s.getBoundingClientRect();
        // The place is the one the wide box needs, so it doesn't jump when it grows.
        const w = Math.min(WIDE, s.clientWidth - 24), idle = calm() && w === WIDE;
        chip.classList.toggle("idle", idle); chip.style.width = (idle ? SMALL : w) + "px";
        const tall = chip.offsetHeight, y = Math.max(0, r.top) + 8, end = r.left + s.clientLeft + s.clientWidth - 12;
        const key = [r.left, y, end, w, tall, form.items.length, innerWidth].map(Math.round).join();
        if (key === placed && chip.style.top) return;
        placed = key;
        let x = end - w;
        if (!s.hasAttribute(ROOM)) {
          // More tags than fit on one line lie over the page, as the list
          // does: moving aside for them would make the page jump.
          const space = Math.min(tall, 66);
          const taken = Array.from(s.querySelectorAll("a, button, input, select, textarea, img, h1, h2, h3, label, legend"), (e) => e.getBoundingClientRect())
            .filter((b) => b.width && b.bottom + s.scrollTop > y - 4 && b.top + s.scrollTop < y + space);
          for (let hit; (hit = taken.find((b) => b.right > x - 6 && b.left < x + w + 6));) x = hit.left - 8 - w;
          if (x < r.left + 160) { x = end - w; s.setAttribute(ROOM, ""); }
        }
        if (room !== tall + 16) { room = tall + 16; paint(); }
        chip.style.top = y + "px"; chip.style.right = chip.offsetParent.clientWidth - Math.max(r.left + 4, x) - w + "px";
      }
      // Nothing chosen, nothing typed, and nobody's in it.
      const calm = () => !now().terms.length && !picking && !input.value && filled.getAttribute("aria-pressed") !== "true" && !chip.contains(ctx.ui.root.activeElement);
      function paint() { const css = pageCSS(room, ctx.dark ? "#6aaef0" : "#0b6bcb"); if (!page) page = ctx.pageCSS("sfcc-labs-ff", css); else page.textContent = css; }
      function remove() {
        if (chip) chip.remove();
        chip = input = count = filled = bar = drop = null; opts = []; placed = ""; box = null; picking = naming = false;
        document.querySelectorAll("[" + ROOM + "]").forEach((e) => e.removeAttribute(ROOM));
      }

      function build() {
        const u = ctx.ui;
        if (!style) style = u.css(CSS);
        paint();
        chip = h("div", "chip ff"); chip.setAttribute("role", "search");
        const row = h("div", "ff-row"); row.innerHTML = ICON;
        input = h("input"); input.type = "text"; input.autocomplete = "off"; input.spellcheck = false;
        input.setAttribute("role", "combobox"); input.setAttribute("aria-controls", "ff-drop"); input.setAttribute("aria-expanded", "false"); input.setAttribute("aria-label", "Find a field on this screen");
        count = h("span", "ff-n"); count.setAttribute("role", "status");
        filled = button("ff-filled", "Filled in", () => { filled.setAttribute("aria-pressed", String(filled.getAttribute("aria-pressed") !== "true")); search(); }, "Show only the fields that have a value");
        filled.setAttribute("aria-pressed", "false");
        bar = h("div", "ff-bar");
        const open = () => { at = input.value.trim() ? 0 : -1; openDrop(); };
        input.addEventListener("input", () => { search(); open(); });
        input.addEventListener("focus", open);
        input.addEventListener("click", () => { if (!drop) open(); });
        input.addEventListener("keydown", (e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            if (!drop) { open(); return; }
            at = e.key === "ArrowDown" ? Math.min(at + 1, opts.length - 1) : Math.max(at - 1, 0);
            point(true);
          } else if (e.key === "Enter") { e.preventDefault(); if (opts[at]) opts[at].run(); }
          else if (e.key === "Backspace" && !input.value && now().terms.length) take(now().terms[now().terms.length - 1]);
        });
        chip.addEventListener("focusin", place);
        chip.addEventListener("focusout", (e) => { if (!chip || !e.relatedTarget || !chip.contains(e.relatedTarget)) { closeDrop(); setTimeout(place, 0); } });
        chip.addEventListener("pointerdown", (e) => { if (chip.classList.contains("idle") && e.target !== input) { e.preventDefault(); input.focus(); } });
        chip.addEventListener("keydown", (e) => {
          e.stopPropagation();          // BM and other extensions have one-key shortcuts
          if (e.key !== "Escape") return;
          // One step back at a time: the typed text, the list, the box itself.
          if (input.value) { input.value = ""; at = -1; apply(); openDrop(); return; }
          if (drop) { closeDrop(); return; }
          input.blur();
        });
        row.append(input, count, filled);
        chip.append(row, bar);
        u.layer.appendChild(chip);
      }
      function draw() {
        form = findForm();
        const url = location.pathname + location.search + location.hash;
        if (url !== screen) {            // app screens change without a new page
          screen = url; picking = naming = false;
          Object.keys(here).forEach((k) => delete here[k]);
          if (input) { input.value = ""; filled.setAttribute("aria-pressed", "false"); bar.replaceChildren(); closeDrop(); }
        }
        if (!form) { remove(); apply(); return; }
        if (!chip) build();
        refresh();
      }
      addEventListener("resize", place, { signal });
      ctx.ready(() => {
        draw();
        const mo = new MutationObserver(() => { if (!mt) mt = setTimeout(() => { mt = 0; draw(); }, 300); });
        mo.observe(document.body, { childList: true, subtree: true });
        signal.addEventListener("abort", () => mo.disconnect(), { once: true });
      });
      return {
        update(c) {
          ctx = c;
          const next = L.normalizeFieldSets(c.state.fields);
          if (JSON.stringify(next) === JSON.stringify(saved)) return;
          saved = next; if (form) refresh();      // changed in another tab
        },
        stop() {
          clearTimeout(mt); picking = false;
          document.querySelectorAll("[" + HIDE + "]").forEach((e) => e.removeAttribute(HIDE));
          document.querySelectorAll("[" + PICK + "]").forEach((e) => e.removeAttribute(PICK));
          remove(); if (style) style.remove();
        }
      };
    }
  });
})();
