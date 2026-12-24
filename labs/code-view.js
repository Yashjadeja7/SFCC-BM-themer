/* Tools › Code: the part of the window that shows code. Rows of text with colours
   and line numbers, one version or two (one below the other or side by side).

     const v = L.codeView({ rows, wrap, words, link, press, hover, gutter, under })
     v.el                 put this into the page
     v.to(line, how)      go to a line
     v.seek(re)           mark what fits, everywhere -> how many; v.hit(n) goes to one
     v.same(word)         mark a word wherever it is
     v.redraw()           after something changed that rows are drawn from

   Rows, all optional but one of the first three:
     { n, s, p, c }                a line: number, text, its colours (labs/syntax-lib.js), class
     { a, b, is, s, p, c, m }      a line of a comparison: both numbers, "+", "-" or " "
     { l, r }                      side by side: two of { n, s, p, c, m } or null
     { skip, open }                lines left out, and what brings them back
   m: () => [[from, to], …], the words of the line that changed.

   A long file is drawn as far as it's looked at: in pieces of 50 lines, each when
   it comes near. What's drawn stays, so text can be selected across them. */
(function () {
  "use strict";
  const L = window.SFCCLABS;
  if (!L || !L.syntax || L.codeView) return;
  const S = L.syntax, FAR = 3000, MARKS = 200, HIGH = 19, PIECE = 50, WORD = /[A-Za-z_$][\w$]*|[^A-Za-z_$]+/g;
  const h = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  function codeView(o) {
    let rows = o.rows || [], pieces = [], near = new Set(), hits = [], hitOf = new Map(), now = -1, seeker = null, same = "", at = 0;
    const el = h("div", "cv" + (o.wrap ? " wraps" : "")), body = h("div", "cv-body"), sheet = h("div", "cv-sheet"), rule = h("div", "cv-rule");
    body.tabIndex = 0; body.setAttribute("role", "region"); body.setAttribute("aria-label", o.name || "Code"); body.append(sheet); el.append(body, rule); rule.setAttribute("aria-hidden", "true");
    const watch = new IntersectionObserver((l) => l.forEach((x) => { const p = x.target.piece; if (x.isIntersecting) { near.add(p); fill(p); } else near.delete(p); }), { root: body, rootMargin: "700px 0px" });

    /* ---------- drawing ---------- */
    const marksOf = (row, i, side, x) => {
      const out = x.m ? x.m().map(([a, b]) => [a, b, "ch"]) : [];
      if (same && !seeker && x.s) { const re = new RegExp("(?<![\\w$])" + S.esc(same) + "(?![\\w$])", "g"); let m; while (out.length < MARKS && (m = re.exec(x.s)) && m.index < FAR) out.push([m.index, m.index + same.length, "sm"]); }
      (hitOf.get(i + side) || []).forEach((n) => { if (n === now || out.length < MARKS) out.push([hits[n].at, hits[n].at + hits[n].len, n === now ? "hit on" : "hit"]); });
      return out;
    };
    function text(x, marks) {
      const t = h("span", "cv-t"); let pos = 0;
      const put = (to, s, from) => {
        // The pieces of s between where marks begin and end.
        const cuts = new Set([0, s.length]); marks.forEach(([a, b]) => { if (a > from && a < from + s.length) cuts.add(a - from); if (b > from && b < from + s.length) cuts.add(b - from); });
        const l = [...cuts].sort((a, b) => a - b); for (let i = 0; i + 1 < l.length; i++) { const bit = s.slice(l[i], l[i + 1]), m = marks.filter(([a, b]) => a <= from + l[i] && b >= from + l[i + 1]).map((y) => y[2]); to.append(m.length ? h("mark", m.join(" "), bit) : bit); }
      };
      (x.p || [["", x.s]]).forEach(([kind, s]) => {
        const link = kind === "s" && o.link && s.length < 300 ? o.link(s.replace(/^["'`]|["'`]$/g, "")) : null;
        if (link || kind && kind !== "f") { const e = h("span", (kind ? "k-" + kind : "") + (link ? " lk" + (link.missing ? " gone" : "") : "")); if (link) e.at = pos; put(e, s, pos); t.append(e); pos += s.length; return; }
        // Far out in a line of a minified file words aren't worth a piece each.
        if (!o.words || pos >= FAR) { if (kind) { const e = h("span", "k-" + kind); put(e, s, pos); t.append(e); } else put(t, s, pos); pos += s.length; return; }
        for (const w of s.match(WORD) || []) { if (/^[A-Za-z_$]/.test(w)) { const e = h("span", "w" + (kind ? " k-" + kind : "")); e.at = pos; put(e, w, pos); t.append(e); } else put(t, w, pos); pos += w.length; }
      });
      if (!x.s) t.append("\u200b");
      return t;
    }
    const number = (n, x) => { const i = h("i", "cv-n" + (o.gutter && n ? " can" : ""), n || ""); if (o.gutter && n) i.title = "Write a note on this line"; return i; };
    function lineOf(row, i) {
      if (row.skip) { const b = h("button", "cv-skip", (row.open ? "Show " : "") + row.skip.toLocaleString("en") + (row.skip === 1 ? " line" : " lines") + " that stayed the same"); b.type = "button"; if (row.open) b.addEventListener("click", row.open); else b.disabled = true; return b; }
      const d = h("div", "cv-l"); d.row = i;
      if (row.l !== undefined) { d.classList.add("two"); [["l", row.l], ["r", row.r]].forEach(([side, x]) => { const half = h("div", "cv-h" + (x ? x.c ? " " + x.c : "" : " none")); half.side = side; if (x) half.append(number(x.n), text(x, marksOf(row, i, side, x))); d.append(half); }); return d; }
      if (row.c) d.className += " " + row.c; if (row.n && row.n === at) d.classList.add("at");
      if (row.is) d.append(number(row.a), number(row.b), h("i", "cv-s", row.is === "-" ? "−" : row.is === "+" ? "+" : "")); else d.append(number(row.n));
      d.append(text(row, marksOf(row, i, "", row))); return d;
    }
    function fill(p, again) {
      if (p.full && !again) return; p.full = true; const f = document.createDocumentFragment();
      for (let i = p.from; i < p.to; i++) { f.append(lineOf(rows[i], i)); if (o.under) (o.under(rows[i]) || []).forEach((x) => f.append(x)); }
      p.el.replaceChildren(f); p.el.style.height = "";
    }
    function build() {
      watch.disconnect(); near.clear(); pieces = []; const f = document.createDocumentFragment();
      for (let i = 0; i < rows.length; i += PIECE) { const p = { from: i, to: Math.min(rows.length, i + PIECE), el: h("div", "cv-p"), full: false }; p.el.piece = p; p.el.style.height = (p.to - i) * HIGH + "px"; pieces.push(p); f.append(p.el); }
      sheet.style.setProperty("--n", String(rows.reduce((n, r) => Math.max(n, r.n || 0, r.a || 0, r.b || 0, r.l ? r.l.n : 0, r.r ? r.r.n : 0), 0)).length + "ch");
      body.classList.toggle("long", rows.length > 60); sheet.replaceChildren(f); if (pieces[0]) fill(pieces[0]); pieces.forEach((p) => watch.observe(p.el)); ruler();
    }
    // What's near is drawn again now, the rest when it comes near.
    function redraw() { pieces.forEach((p) => { if (!p.full) return; if (near.has(p)) fill(p, true); else { p.el.style.height = p.el.offsetHeight + "px"; p.full = false; p.el.replaceChildren(); } }); }
    // Where in the file something is, at the right edge.
    function ruler() {
      const out = [], put = (i, n, cls) => { const e = h("u", cls); e.style.top = i / rows.length * 100 + "%"; e.style.height = "max(3px," + n / rows.length * 100 + "%)"; out.push(e); };
      let i = 0; const kind = (r) => r.c || r.l && r.l.c || r.r && r.r.c || ""; while (i < rows.length) { const c = kind(rows[i]); let j = i + 1; while (j < rows.length && kind(rows[j]) === c) j++; if (/^(in|out)$/.test(c)) put(i, j - i, c); i = j; }
      hits.slice(0, 600).forEach((x) => put(x.row, 1, "hit")); rule.replaceChildren(...out.slice(0, 1500)); rule.hidden = !out.length;
    }

    /* ---------- going somewhere ---------- */
    const rowOf = (line, side) => { const f = side === "a" ? (r) => r.a || r.l && r.l.n : (r) => r.n || r.b || r.r && r.r.n; let best = -1; for (let i = 0; i < rows.length; i++) { const n = f(rows[i]); if (n && n <= line) best = i; if (n >= line) break; } return best; };
    function show(i, place) {
      const p = pieces[Math.floor(i / PIECE)]; if (!p) return null; fill(p); const e = [...p.el.children].find((x) => x.row === i || x.row === undefined && x.classList.contains("cv-skip") && rows[i] && rows[i].skip); if (!e) return null;
      const b = body.getBoundingClientRect(), r = e.getBoundingClientRect(), pad = place === "top" ? 6 : (b.height - r.height) / 2;
      if (place !== "near" || r.top < b.top + 30 || r.bottom > b.bottom - 30) body.scrollTop += r.top - b.top - pad;
      return e;
    }
    function to(line, how) { how = how || {}; const i = rowOf(line, how.side); if (i < 0) return; at = how.mark === false ? at : line; pieces.forEach((p) => p.el.querySelectorAll(".at").forEach((x) => x.classList.remove("at"))); const e = show(i, how.place); if (e && how.mark !== false) e.classList.add("at"); }
    // The line that was gone to, while it can be seen; or the first line on the screen.
    function here() { if (at) { const b = body.getBoundingClientRect(), e = body.querySelector(".at"), r = e && e.getBoundingClientRect(); if (r && r.height && r.top >= b.top && r.bottom <= b.bottom) return at; } return top(); }
    // The first line on the screen.
    function top() { const b = body.getBoundingClientRect(); for (const p of pieces) { const r = p.el.getBoundingClientRect(); if (r.bottom <= b.top + 1) continue; if (!p.full) { const x = rows[Math.min(p.to - 1, p.from + Math.max(0, Math.floor((b.top - r.top) / HIGH)))]; return x.n || x.b || 0; } for (const e of p.el.children) if (e.row !== undefined && e.getBoundingClientRect().bottom > b.top + 1) { const x = rows[e.row]; return x.n || x.b || x.a || x.r && x.r.n || x.l && x.l.n || 0; } } return 0; }
    // The next or the last place that changed.
    function step(by) {
      const is = (r) => !!r && /^(in|out)$/.test(r.c || r.l && r.l.c || r.r && r.r.c || ""), starts = rows.map((r, i) => is(r) && !is(rows[i - 1]) ? i : -1).filter((i) => i >= 0); if (!starts.length) return;
      const next = by > 0 ? starts.find((i) => i > stepAt) : starts.slice().reverse().find((i) => i < stepAt); stepAt = next === undefined ? by > 0 ? starts[0] : starts[starts.length - 1] : next; show(stepAt);
    }
    let stepAt = -1;

    /* ---------- finding ---------- */
    function seek(re) {
      seeker = re || null; hits = []; hitOf = new Map(); now = -1;
      if (re) rows.some((r, i) => (r.l !== undefined ? [["l", r.l], ["r", r.r]] : r.skip ? [] : [["", r]]).some(([side, x]) => { if (!x || !x.s) return false; S.hits(x.s, re, 200).forEach((y) => { const k = i + side; if (!hitOf.has(k)) hitOf.set(k, []); hitOf.get(k).push(hits.length); hits.push({ row: i, at: y.at, len: y.len }); }); return hits.length > 5000; }));
      redraw(); ruler(); return hits.length;
    }
    function hit(n) { if (!hits.length) return 0; now = (n + hits.length) % hits.length; redraw(); const e = show(hits[now].row, "near"), m = e && e.querySelector("mark.on"); if (m && !o.wrap) { const b = body.getBoundingClientRect(), r = m.getBoundingClientRect(); if (r.right > b.right - 30 || r.left < b.left + 70) body.scrollLeft += r.left - b.left - b.width / 2; } return now + 1; }
    // The first one from this line on.
    const from = (line) => { const i = hits.findIndex((x) => { const r = rows[x.row]; return (r.n || r.b || r.r && r.r.n || 0) >= line; }); return i < 0 ? 0 : i; };

    /* ---------- the mouse ---------- */
    const wordOf = (e) => e.target.closest && e.target.closest(".w, .lk"), infoOf = (t) => {
      const d = t && t.closest(".cv-l"); if (!d) return null; const half = t.closest(".cv-h"), r = rows[d.row], x = half ? r[half.side] : r; if (!x) return null;
      const s = t.textContent, w = t.classList.contains("lk") ? null : S.wordAt(x.s, t.at); return { el: t, link: w ? "" : s.replace(/^["'`]|["'`]$/g, ""), word: w ? w.word : "", of: w ? w.of : "", line: x.n || x.b || x.a || 0, side: half ? half.side : r.is === "-" ? "l" : "r" };
    };
    let timer = 0, over = null;
    body.addEventListener("mousemove", (e) => { const t = wordOf(e); if (t === over) return; over = t; clearTimeout(timer); if (t && o.hover && !e.buttons) timer = setTimeout(() => { const i = t.isConnected && infoOf(t); if (i) o.hover(i); }, 380); });
    body.addEventListener("mouseleave", () => { clearTimeout(timer); over = null; });
    body.addEventListener("click", (e) => {
      const n = e.target.closest && e.target.closest(".cv-n.can"); if (n && o.gutter) { const d = n.closest(".cv-l"), half = n.closest(".cv-h"), r = rows[d.row], x = half ? r[half.side] : r; o.gutter({ line: x.n || x.b || 0, s: x.s, old: half ? half.side === "l" : r.is === "-", row: r }); return; }
      const sel = body.getRootNode().getSelection ? body.getRootNode().getSelection() : getSelection(); if (sel && !sel.isCollapsed && e.detail < 2) return;
      clearTimeout(timer); const i = infoOf(wordOf(e)); if (o.press) o.press(i, e);
    });
    if (o.scroll) { let f = 0; body.addEventListener("scroll", () => { if (!f) f = requestAnimationFrame(() => { f = 0; o.scroll(); }); }, { passive: true }); }
    rule.addEventListener("click", (e) => { const r = rule.getBoundingClientRect(); show(Math.min(rows.length - 1, Math.floor((e.clientY - r.top) / r.height * rows.length))); });
    // Everything selected: also what isn't drawn yet.
    let everything = false; const copy = (e) => { if (!everything || !e.clipboardData) return; e.preventDefault(); e.clipboardData.setData("text/plain", rows.map((r) => r.l !== undefined ? (r.r || r.l).s : r.s || "").join("\n")); };
    body.addEventListener("copy", copy); body.addEventListener("mousedown", () => { everything = false; });
    function all() { everything = true; getSelection().selectAllChildren(sheet); }

    build();
    return {
      el, body, to, top, here, step, seek, hit, from, redraw, all,
      set(next) { rows = next; if (seeker) seek(seeker); build(); },
      same(word) { if (word === same) return; same = word; redraw(); },
      get rows() { return rows; }, get line() { return at; },
      gone() { watch.disconnect(); clearTimeout(timer); }
    };
  }

  /* ---------- a comparison as rows ----------
     d: from L.code.diff. a, b: the two texts' lines in colours. two: side by side.
     shown: a Set of places where the reader wanted to see what stayed the same. */
  function compared(d, a, b, two, shown, again) {
    const twin = S.pairs(d), keep = new Uint8Array(d.length), out = [], words = new Map();
    d.forEach((x, i) => { if (x.is !== " ") for (let j = Math.max(0, i - 3); j <= Math.min(d.length - 1, i + 3); j++) keep[j] = 1; });
    const inside = (i) => { const j = twin.get(i); if (j === undefined) return []; const k = Math.min(i, j); if (!words.has(k)) words.set(k, S.inside(d[k].s, d[Math.max(i, j)].s)); const w = words.get(k); return w ? w[i === k ? 0 : 1] : []; };
    const side = (i, old) => { const x = d[i]; return { n: old ? x.a : x.b, s: x.s, p: old ? a[x.a - 1] : b[x.b - 1], c: x.is === "-" ? "out" : x.is === "+" ? "in" : "", m: x.is === " " ? null : () => inside(i) }; };
    for (let i = 0; i < d.length;) {
      if (!keep[i] && !shown.has(i)) { let j = i; while (j < d.length && !keep[j]) j++; if (j - i > 2) { const at = i; out.push({ skip: j - i, open: () => { shown.add(at); again(at); } }); i = j; continue; } while (i < j) add(i++); continue; }
      if (!keep[i]) { while (i < d.length && !keep[i]) add(i++); continue; }
      if (two && d[i].is !== " ") { const gone = [], come = []; while (i < d.length && d[i].is === "-") gone.push(i++); while (i < d.length && d[i].is === "+") come.push(i++); for (let k = 0; k < Math.max(gone.length, come.length); k++) out.push({ l: k < gone.length ? side(gone[k], true) : null, r: k < come.length ? side(come[k], false) : null }); continue; }
      add(i++);
    }
    function add(i) { const x = d[i]; if (two) { out.push({ l: side(i, true), r: side(i, false) }); return; } const y = side(i, x.is === "-"); out.push({ a: x.a, b: x.b, is: x.is, s: x.s, p: y.p, c: y.c, m: y.m }); }
    return out;
  }

  codeView.compared = compared;
  codeView.css = `
    .cv { position: relative; flex: 1; min-height: 0; min-width: 0; display: flex; background: var(--bg); }
    .cv-body { flex: 1; min-width: 0; overflow: auto; overscroll-behavior: contain; scrollbar-width: thin; outline: none; font: 13px/${HIGH}px Consolas, ui-monospace, Menlo, "DejaVu Sans Mono", monospace; tab-size: 4; padding: 6px 0 12px; box-sizing: border-box; } .cv-body.long { padding-bottom: 40vh; }
    .cv-body:focus-visible { box-shadow: inset 0 0 0 2px var(--acc); }
    .cv-sheet { width: max-content; min-width: 100%; } .cv.wraps .cv-sheet { width: auto; }
    .cv-l { display: flex; min-height: ${HIGH}px; } .cv-n { position: sticky; left: 0; z-index: 1; flex: none; box-sizing: content-box; width: var(--n); min-width: 3ch; padding: 0 14px 0 16px; text-align: right; font-style: normal; color: var(--mut); background: var(--bg); user-select: none; }
    .cv-n + .cv-n { padding-left: 0; left: calc(max(var(--n), 3ch) + 30px); } .cv-s { flex: none; width: 14px; font-style: normal; user-select: none; color: var(--mut); }
    .cv-n.can { cursor: pointer; } .cv-n.can:hover { color: var(--acc); text-decoration: underline; }
    .cv-t { white-space: pre; padding-right: 28px; } .cv.wraps .cv-t { white-space: pre-wrap; overflow-wrap: anywhere; flex: 1; min-width: 0; }
    .cv-l.two { display: grid; grid-template-columns: 1fr 1fr; } .cv-h { display: flex; min-width: 0; } .cv-h + .cv-h { border-left: 1px solid var(--line); } .cv-h.none { background: var(--bg0); }
    .cv-l.at { background: var(--tint); box-shadow: inset 3px 0 0 var(--acc); } .cv-l.at > .cv-n { background: transparent; color: var(--fg); }
    .cv .out { background: color-mix(in srgb, var(--bad) 13%, var(--bg)); } .cv .in { background: color-mix(in srgb, var(--ok) 15%, var(--bg)); } .cv .out > .cv-n, .cv .in > .cv-n { background: inherit; }
    .cv mark { color: inherit; background: none; border-radius: 2px; } .cv mark.ch { background: color-mix(in srgb, var(--ok) 38%, transparent); } .cv .out mark.ch { background: color-mix(in srgb, var(--bad) 34%, transparent); }
    .cv mark.sm { background: var(--tint); } .cv mark.hit { background: color-mix(in srgb, #e0a100 42%, transparent); } .cv mark.on { outline: 2px solid #e0a100; }
    .cv .cv-skip { display: block; width: 100%; border: 0; background: var(--bg0); color: var(--mut); text-align: left; padding: 4px 16px; margin: 3px 0; font: 12px/18px system-ui, "Segoe UI", sans-serif; cursor: pointer; position: sticky; left: 0; } .cv-skip:not(:disabled):hover { color: var(--acc); }
    .cv .k-k { color: var(--s-k); } .cv .k-v { color: var(--s-v); } .cv .k-s { color: var(--s-s); } .cv .k-n { color: var(--s-n); } .cv .k-c { color: var(--s-c); font-style: italic; } .cv .k-f { color: var(--s-f); } .cv .k-t { color: var(--s-t); } .cv .k-a { color: var(--s-a); } .cv .k-r { color: var(--s-r); }
    .cv .lk { cursor: pointer; text-decoration: underline; text-decoration-color: color-mix(in srgb, currentColor 45%, transparent); text-underline-offset: 3px; } .cv .lk:hover { text-decoration-color: currentColor; } .cv .lk.gone { text-decoration: underline wavy var(--bad); }
    .cv-rule { position: relative; flex: none; width: 10px; background: var(--bg); border-left: 1px solid var(--line); cursor: pointer; } .cv-rule[hidden] { display: none; } .cv-rule u { position: absolute; left: 2px; right: 1px; border-radius: 1px; } .cv-rule .in { background: var(--ok); } .cv-rule .out { background: var(--bad); } .cv-rule .hit { background: #e0a100; }
  `;
  L.codeView = codeView;
})();
