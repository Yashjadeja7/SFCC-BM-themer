/* Tools › Search everything: → on a site preference shows its value on every
   site, to change it for one, a few or all of them. Off until it's switched on
   in the search's settings (`searchPrefs`). labs/search.js shows it; what a
   value means and what a save sends is in prefs-lib.js.

   Nothing changes in BM before you press Save. Save first reads the values
   again and stops when somebody else changed one meanwhile, sends only the
   sites that change (one request, `commit` below, the only place that writes),
   then reads again and says what BM really has. Undo is the same the other way
   round. Which instance is meant has to be certain, or nothing can be changed.

   Nothing is stored. Passwords are never shown or changed. */
(function () {
  "use strict";
  const L = window.SFCCLABS;
  if (!L || !L.prefs || !L.api || L.prefEditor) return;
  const P = L.prefs, DATA = "data/v99_9/", enc = encodeURIComponent;
  const h = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const button = (text, cls, fn) => { const b = h("button", cls, text); b.type = "button"; b.addEventListener("click", fn); return b; };
  const sitesOf = (n) => n + (n === 1 ? " site" : " sites");

  // Goes after the search's own styles.
  L.prefStyle = `
    .sp-ed { overflow-y: auto; overscroll-behavior: contain; padding: 14px 18px 16px; border-top: 1px solid var(--hair); outline: none; scrollbar-width: thin; scrollbar-color: var(--rim) transparent; }
    .sp-ed p { margin: 0 0 4px; font-size: 12.5px; line-height: 18px; color: var(--mut); overflow-wrap: anywhere; } .sp-ed p.bad { color: var(--warn); }
    .sp-v { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.5fr) 128px; align-items: center; column-gap: 14px; min-height: 42px; }
    .sp-v:first-of-type { margin-top: 8px; }
    .sp-v.all { min-height: 50px; margin-bottom: 4px; border-bottom: 1px solid var(--hair); font-weight: 600; }
    .sp-v > .n { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .sp-v > .n small { margin-left: 6px; font-size: 12px; font-weight: 400; color: var(--mut); }
    .sp-v :is(select, input, textarea) { width: 100%; box-sizing: border-box; min-height: 32px; padding: 5px 9px; border: 1px solid var(--mut); border-radius: 8px; background: var(--bg); color: var(--fg); font: inherit; font-weight: 400; }
    .sp-v textarea { display: block; margin: 4px 0; min-height: 52px; max-height: 180px; resize: vertical; field-sizing: content; }
    .sp-v :is(select, input, textarea):focus-visible { outline: 2px solid var(--acc); outline-offset: 1px; }
    .sp-v :is(input, textarea)::placeholder { color: var(--mut); opacity: 1; }
    .sp-v [aria-invalid=true] { border-color: var(--bad); }
    .sp-v.new:not(.all) :is(select, input, textarea) { border-color: var(--acc); box-shadow: 0 0 0 1px var(--acc); }
    .sp-v > .v { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 400; } .sp-v > .v.none { color: var(--mut); }
    .sp-v > .b { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; border: 0; padding: 4px 0; background: none; color: var(--mut); font: inherit; font-size: 12.5px; font-weight: 400; text-align: left; cursor: pointer; } .sp-v > .b:hover { color: var(--fg); text-decoration: underline; }
    .sp-ed.hush .sp-v :is(input, textarea):not(:placeholder-shown), .sp-ed.hush .sp-v .v:not(.none) { -webkit-text-security: disc; }
    .sp-show { border: 0; padding: 0; background: none; color: var(--acc); font: inherit; font-weight: 600; cursor: pointer; } .sp-show:hover { text-decoration: underline; }
    .sp-act { min-height: 52px; } .sp-act > span { white-space: normal; } .sp-act > div { display: flex; gap: 8px; flex: none; } .sp-act .btn { border-radius: 9px; font-size: 13px; }
    .sp-chev { display: flex; flex: none; border: 0; border-radius: 9px; margin-left: -8px; padding: 6px; background: none; color: var(--mut); cursor: pointer; } .sp-chev:hover { background: var(--sel); color: var(--fg); } .sp-chev svg { width: 20px; height: 20px; }
    .sp-top h2.long { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    @media (max-width: 620px) { .sp-v { grid-template-columns: minmax(0, 1fr) minmax(0, 1.4fr); } .sp-v > .b { grid-column: 2; } }
  `;

  // host: { ctx, body, foot, sites(): BM's own list, site() }.
  // -> { open(it), close(), dirty(), busy(), save(), warn() }
  L.prefEditor = function (host) {
    const body = host.body, foot = host.foot;
    let it = null, inst = "", def = null, sites = [], ids = [], was = {}, now = {}, wrong = {}, undo = null, saving = "", say = null, may = true, hush = false, rows = {}, all = null, stop = null;
    const path = () => DATA + "site_preferences/preference_groups/" + enc(it.g) + "/" + inst + "/preferences/c_" + enc(it.id);
    const why = (e, doing) => e.status === 401 ? "BM says you're signed out." : e.status === 403 ? "BM doesn't let you " + doing + " this preference." : e.said ? "BM says: " + e.said : "BM didn't answer as expected" + (e.status ? " (" + e.status + ")" : "") + ".";
    // Masked, so a password never gets here either. site_values needs its own (**):
    // without it BM answers 500 for every preference that has a value.
    const values = async (signal) => { const j = await L.api(path() + "?mask_passwords=true&select=" + enc("(value_type,site_values.(**))"), null, signal); return j && j.site_values && typeof j.site_values === "object" ? j.site_values : {}; };
    const change = () => P.changes(was, now, ids);
    const dirty = () => !!def && (Object.keys(change()).length > 0 || Object.keys(wrong).length > 0);
    const nameOf = (id) => (sites.find((s) => s.id === id) || {}).name || id;
    const names = (l) => l.length > 3 ? nameOf(l[0]) + ", " + nameOf(l[1]) + " and " + (l.length - 2) + " more" : l.map(nameOf).join(l.length === 2 ? " and " : ", ");

    async function open(item) {
      close(); it = item;
      const ac = stop = new AbortController(), mine = () => stop === ac;
      const badge = document.querySelector(L.part("header.instance"));
      inst = P.instance(location.hostname, badge && badge.className, host.production());
      body.replaceChildren(h("p", "", "Reading its values…")); draw(); body.focus();
      if (!inst) { body.replaceChildren(h("p", "bad", "BM doesn't say clearly which instance this is, so its values can't be shown here. Open it in BM instead.")); return; }
      try {
        const [d, v, own] = await Promise.all([
          L.api(DATA + "system_object_definitions/SitePreferences/attribute_definitions/c_" + enc(it.id) + "?expand=value&select=" + enc("(**)"), null, ac.signal),
          values(ac.signal),
          host.sites().length ? host.sites() : L.api(DATA + "sites?count=200&select=" + enc("(total,data.(id,display_name))"), null, ac.signal).then((j) => j.data || [])
        ]);
        // Whether you may change it: BM's own screen asks the same.
        const allow = await L.allows(path(), ac.signal).catch(() => null);
        if (!mine()) return;
        def = P.define(d); was = v; now = Object.assign({}, v); sites = P.order(own, host.site()); may = !allow || allow.includes("PATCH");
        hush = P.secret(def, it.id);
        ids = may && def.how ? sites.map((s) => s.id).filter((id) => P.fits(def, P.get(v, id))) : [];
        build();
      } catch (e) { if (mine() && e.name !== "AbortError") { body.replaceChildren(h("p", "bad", why(e, "see"))); draw(); } }
    }
    function close() { if (stop) stop.abort(); stop = null; def = null; it = null; undo = null; say = null; saving = ""; wrong = {}; rows = {}; all = null; ids = []; body.replaceChildren(); }

    /* ---------- the fields ---------- */
    // A field for this type. set: undefined when the sites differ.
    function field(label, changed) {
      let el;
      if (def.how === "yesno" || def.how === "list") {
        el = h("select");
        const add = (v, name) => { const o = h("option", "", name); o.value = v; el.append(o); return o; };
        add("", P.fallback(def));
        if (def.how === "yesno") { add("true", "Yes"); add("false", "No"); } else def.options.forEach((o) => add(String(o.v), o.name));
        el.set = (v) => {
          const t = v === undefined ? "?" : P.show(def, v);
          el.querySelectorAll("[data-x]").forEach((o) => o.remove());
          if (v === undefined) { const o = add("?", "Not the same everywhere"); o.disabled = true; o.dataset.x = "1"; } else if (![...el.options].some((o) => o.value === t)) add(t, t + " (not in the list)").dataset.x = "1";
          el.value = t;
        };
        el.addEventListener("change", () => changed(el.value));
      } else {
        el = h(def.how === "text" || def.how === "lines" ? "textarea" : "input");
        if (def.how === "number") el.inputMode = /int$/.test(def.type) ? "numeric" : "decimal";
        el.spellcheck = false; el.autocomplete = "off";
        const none = def.how === "lines" ? (def.preset ? P.fallback(def) : "One on each line") : P.fallback(def);
        el.set = (v) => { const t = v === undefined ? "" : P.show(def, v); if (el.value !== t) el.value = t; el.placeholder = v === undefined ? "Not the same everywhere" : none; };
        el.addEventListener("input", () => changed(el.value));
      }
      el.setAttribute("aria-label", label);
      return el;
    }
    function build() {
      const facts = [it.id, it.s && it.s.split(" · ")[0], def.name, def.must ? "can't be empty" : ""].filter(Boolean).join(" · ");
      const top = [h("p", "", facts)];
      if (def.about) top.push(h("p", "", def.about));
      if (hush) {
        const p = h("p", "", "This looks like a key or a password. "), b = button("Show it", "sp-show", () => { hush = !hush; b.textContent = hush ? "Show it" : "Cover it"; body.classList.toggle("hush", hush); touched(""); });
        p.append(b); top.push(p);
      }
      body.classList.toggle("hush", hush);
      if (inst === "production") top.push(h("p", "bad", "This is Production."));
      if (def.type === "password") { body.replaceChildren(...top, h("p", "bad", "Passwords are only shown and changed in BM itself.")); draw(); return; }
      if (!def.how) top.push(h("p", "bad", "This kind of value can only be changed in BM itself.")); else if (!may) top.push(h("p", "bad", "You can look, but BM doesn't let you change it."));
      rows = {}; all = null;
      const list = [];
      if (ids.length > 1) {
        const f = field("All sites", (t) => { const p = P.parse(def, t); f.setAttribute("aria-invalid", String(!!p.bad)); if (p.bad) wrong.all = p.bad; else wrong = {}; if (!p.bad) ids.forEach((id) => { now[id] = p.v; rows[id].f.set(p.v); }); touched("all"); });
        all = h("div", "sp-v all"); all.f = f; all.append(h("span", "n", "All " + sitesOf(ids.length)), f, h("span")); list.push(all);
      }
      sites.forEach((s) => {
        const r = rows[s.id] = h("div", "sp-v"), n = h("span", "n", s.name);
        if (s.here && sites.length > 1) n.append(h("small", "", "this site"));
        if (ids.includes(s.id)) {
          r.f = field(s.name, (t) => { const p = P.parse(def, t); delete wrong.all; if (p.bad) wrong[s.id] = p.bad; else { delete wrong[s.id]; now[s.id] = p.v; } touched(s.id); });
          r.b = button("", "b", () => { now[s.id] = P.get(was, s.id); delete wrong[s.id]; r.f.set(now[s.id]); r.f.focus(); touched(""); });
          r.f.set(P.get(now, s.id));
          r.append(n, r.f, r.b);
        } else {
          const v = P.say(def, P.get(was, s.id)), t = h("span", v ? "v" : "v none", v || P.fallback(def)); if (!hush) t.title = t.textContent;
          r.append(n, t, h("span"));
          if (def.how && may) { r.title = "This value can only be changed in BM itself."; }
        }
        list.push(r);
      });
      body.replaceChildren(...top, ...list);
      touched("");
      const first = ids.length ? rows[ids.includes(host.site()) ? host.site() : ids[0]].f : null;
      if (first) first.focus();
    }
    // Something was typed (from: which field), or read: bring the rest in line.
    function touched(from) {
      if (from || dirty()) { say = null; undo = null; }
      const c = change();
      ids.forEach((id) => {
        const r = rows[id], on = id in c, old = P.say(def, P.get(was, id));
        r.classList.toggle("new", on); r.b.hidden = !on && !wrong[id];
        r.b.textContent = "Back to " + (hush && old ? "what it was" : old || "default"); r.b.title = r.b.textContent;
        r.f.setAttribute("aria-invalid", String(!!wrong[id])); r.f.disabled = !!saving;
      });
      if (all) { const v = P.common(now, ids); if (from !== "all") all.f.set(v.differ ? undefined : v.v); if (!wrong.all) all.f.setAttribute("aria-invalid", "false"); all.f.disabled = !!saving; }
      draw();
    }
    // The line at the bottom, and its buttons.
    function draw() {
      const n = def ? Object.keys(change()).length : 0, bad = Object.values(wrong)[0], act = h("div"), t = h("span", "");
      t.setAttribute("role", "status");
      t.textContent = saving || bad || (say ? say.t : n ? "Nothing is saved yet." : ""); t.className = !saving && (bad || say && say.bad) ? "bad" : "";
      if (undo && !saving && !n) act.append(button("Undo", "btn", () => commit(undo, true)));
      if ((n || bad) && !saving) {
        act.append(button("Discard", "btn", () => { now = Object.assign({}, was); wrong = {}; say = null; ids.forEach((id) => rows[id].f.set(P.get(now, id))); touched(""); body.focus(); }));
        const go = button(n ? "Save to " + sitesOf(n) + (inst === "production" ? " on Production" : "") : "Save", "btn primary", () => save()); go.disabled = !n || !!bad; go.title = /Mac/.test(navigator.platform) ? "⌘ Enter" : "Ctrl+Enter"; act.append(go);
      }
      foot.replaceChildren(t, act);
    }

    /* ---------- saving: the only place that writes ---------- */
    const save = () => { const c = change(); if (Object.keys(c).length && !Object.keys(wrong).length && !saving) commit(c, false); };
    // What BM has now. Sites with a change that isn't saved keep it.
    function adopt(fresh) { const c = change(); was = fresh; now = Object.assign({}, fresh, c); ids.forEach((id) => rows[id].f.set(P.get(now, id))); }
    async function commit(c, isUndo) {
      const mine = it, many = Object.keys(c);
      let sent = false, before = was;
      saving = "Checking…"; say = null; touched("");
      try {
        before = await values();
        const theirs = P.clashes(was, before, c);
        if (it !== mine) return;
        if (theirs.length) {
          adopt(before); if (isUndo) undo = null;
          say = { bad: true, t: names(theirs) + (theirs.length === 1 ? " was" : " were") + " changed by someone else meanwhile. " + (isUndo ? "Nothing was put back." : "Look again before you save.") };
        } else {
          saving = isUndo ? "Putting it back…" : "Saving…"; touched("");
          sent = true;
          await L.send("PATCH", path(), { site_values: c });
          const after = await values(), r = P.check(before, c, after);
          if (it !== mine) return;
          was = after; now = Object.assign({}, after); ids.forEach((id) => rows[id].f.set(P.get(now, id)));
          // Also what BM changed by itself goes back with Undo.
          undo = isUndo ? null : P.back(before, Object.assign({}, c, ...r.moved.map((id) => ({ [id]: null }))));
          say = r.moved.length ? { bad: true, t: "Saved, but " + names(r.moved) + " changed too. Undo puts all of it back." }
            : r.missed.length ? { bad: true, t: "BM didn't take it for " + names(r.missed) + "." }
              : { t: isUndo ? "It's as it was on " + sitesOf(many.length) + "." : "Saved on " + (many.length === 1 ? nameOf(many[0]) : sitesOf(many.length)) + "." };
        }
      } catch (e) {
        // Did it arrive after all? Ask, so that what's shown is what BM has.
        const fresh = sent ? await values().catch(() => null) : was, there = sent && !!fresh && !P.check(was, c, fresh).missed.length;
        if (it !== mine) return;
        if (sent && fresh) adopt(fresh);
        if (there) { undo = isUndo ? null : P.back(before, c); say = { t: isUndo ? "It was put back, though BM's answer didn't arrive." : "Saved, though BM's answer didn't arrive." }; }
        else say = { bad: true, t: why(e, "change") + (!fresh ? " It may or may not be saved: look in BM." : isUndo ? " Nothing was put back." : " Nothing was saved.") };
      }
      saving = "";
      const keep = say, back = undo; touched(""); say = keep; undo = back; draw();
      body.focus();
    }

    return {
      open, close, dirty, save,
      busy: () => !!saving,
      // Leaving with changes: said once, then it may.
      warn(again) { say = { bad: true, t: "These changes aren't saved. Press Escape " + (again ? "again " : "") + "to drop them." }; draw(); }
    };
  };
})();
