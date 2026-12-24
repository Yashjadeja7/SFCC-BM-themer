/* Tools › Code: reading code. Colours for each line, what's in a file (its
   functions, routes and parts), where a name is defined and what's written above
   it, searching, and which words of a line changed. The part without a page. No
   side effects; tested by test/syntax.test.js. Exposes window.SFCCLABS.syntax.

   It isn't a compiler: it goes line by line, and what it can't tell stays plain. */
(function (root) {
  "use strict";
  const L = root.SFCCLABS = root.SFCCLABS || {};
  if (L.syntax) return;

  const LANGS = [["js", /\.(js|ds|mjs|jsx|ts)$/i], ["html", /\.(isml|html?|xml|svg|wsdl|xsd)$/i], ["json", /\.(json|map)$/i], ["css", /\.(css|scss|less)$/i], ["props", /\.(properties|ya?ml|ini|env)$/i]];
  const langOf = (name) => (LANGS.find(([, re]) => re.test(name)) || [""])[0];
  const isText = (name) => !!langOf(name) || /\.(txt|md|csv|project|gitignore|npmignore|editorconfig|eslintrc|babelrc|hbs)$|(^|\/)(LICENSE|README|CHANGELOG)$/i.test(name);
  const linesOf = (text) => String(text).replace(/^\ufeff/, "").replace(/\r\n?/g, "\n").split("\n");

  /* ---------- colours ----------
     A line becomes [[kind, text], …]. Kinds: k word of the language, v fixed
     value, s text, n number, c comment, f function, t tag, a name of an
     attribute or key, r pattern, "" the rest. What a line leaves open (a comment,
     a tag) is handed to the next one as `mode`. For scripts that's a stack: "c" in
     a comment, "`" in a text with values, "$" in one of its values, "{" for each
     bracket open in there. */
  const WORDS = new Set("async await break case catch class const continue debugger default delete do else export extends finally for function if import in instanceof let new return super switch this throw try typeof var void while with yield".split(" "));
  const VALUES = new Set("true false null undefined NaN Infinity empty".split(" "));
  const LONG = 3000;                     // of a longer line (packed code) only the beginning gets colours
  const adder = (out) => (kind, text) => { if (!text) return; const p = out[out.length - 1]; if (p && p[0] === kind) p[1] += text; else out.push([kind, text]); };
  const JS = /(\/\/.*)|(\/\*[^]*?(?:\*\/|$))|("(?:[^"\\]|\\.)*"?|'(?:[^'\\]|\\.)*'?)|(`)|(0[xX][\da-fA-F]+|\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)|([A-Za-z_$][\w$]*)|(\/(?:[^\\/[\n]|\\.|\[(?:[^\]\\]|\\.)*\])+\/[a-z]*)|(\s+)|([^])/y;
  const TEXT = /(?:[^\\`$]|\\[^]?|\$(?!\{))+/y;
  function js(s, mode) {
    const out = [], put = adder(out); let i = 0, last = "", st = mode || "";
    while (i < s.length) {
      const top = st[st.length - 1];
      if (top === "c") { const e = s.indexOf("*/", i); if (e < 0) { put("c", s.slice(i)); return [out, st]; } put("c", s.slice(i, e + 2)); i = e + 2; st = st.slice(0, -1); continue; }
      if (top === "`") {
        TEXT.lastIndex = i; const m = TEXT.exec(s); if (m) { put("s", m[0]); i += m[0].length; if (i >= s.length) break; }
        if (s[i] === "`") { put("s", "`"); i++; st = st.slice(0, -1); last = ")"; } else { put("t", "${"); i += 2; st += "$"; last = "("; } continue;
      }
      JS.lastIndex = i; const m = JS.exec(s), t = m[0];
      // A slash is a pattern only where a value can begin; else it divides.
      if (m[7] && !(last === "" || /^[(,=:[!&|?{};+\-*%<>~^]$|^(return|typeof|case|in|of|delete|void|throw|new|else|do)$/.test(last))) { put("", "/"); i++; last = "/"; continue; }
      i += t.length;
      if (m[1]) put("c", t); else if (m[2]) { put("c", t); if (!/\*\/$/.test(t) || t.length < 4) return [out, st + "c"]; }
      else if (m[3]) put("s", t); else if (m[4]) { put("s", t); st += "`"; }
      else if (m[5]) put("n", t); else if (m[6]) { const dot = last === "."; put(!dot && WORDS.has(t) ? "k" : !dot && VALUES.has(t) ? "v" : /^\s*\(/.test(s.slice(i, i + 20)) ? "f" : "", t); }
      else if (m[7]) put("r", t); else if (top && t === "}") { put(top === "$" ? "t" : "", t); st = st.slice(0, -1); } else { put("", t); if (top && t === "{") st += "{"; }
      if (!m[8] && !m[1] && !m[2]) last = m[3] || m[5] || m[7] ? ")" : t;
    }
    return [out, st];
  }
  // The end of an attribute's value: what's in ${…} may have quotes of its own.
  function valueEnd(s, i, q) { for (let j = i; j < s.length; j++) { if (s.startsWith("${", j)) { const e = s.indexOf("}", j); if (e < 0) return s.length; j = e; } else if (s[j] === q) return j; } return s.length; }
  function withCode(s, put, kind, out) { let i = 0; const re = /\$\{([^}]*)\}?/g; let m; while ((m = re.exec(s))) { put(kind, s.slice(i, m.index)); put("t", "${"); js(m[1], "")[0].forEach(([k, t]) => put(k, t)); if (m[0].endsWith("}")) put("t", "}"); i = m.index + m[0].length; } put(kind, s.slice(i)); return out; }
  function html(s, mode) {
    const out = [], put = adder(out); let i = 0;
    while (i < s.length) {
      if (mode === "!" || mode === "!i") { const end = mode === "!" ? "-->" : "</iscomment>", e = s.indexOf(end, i); if (e < 0) { put("c", s.slice(i)); return [out, mode]; } put("c", s.slice(i, e + end.length)); i = e + end.length; mode = ""; continue; }
      if (mode.startsWith("js")) { const e = s.slice(i).search(/<\/(?:is)?script/i), [p, m] = js(e < 0 ? s.slice(i) : s.slice(i, i + e), mode.slice(2)); p.forEach(([k, t]) => put(k, t)); if (e < 0) return [out, "js" + m]; i += e; mode = ""; put("t", "</"); i += 2; mode = "<"; continue; }
      if (mode[0] === "<") {
        const end = /\/?>/y, name = /[\w:.-]+/y; end.lastIndex = name.lastIndex = i; let m;
        if ((m = end.exec(s))) { put("t", m[0]); i += m[0].length; mode = mode === "<js" && m[0] === ">" ? "js" : ""; continue; }
        if (s[i] === '"' || s[i] === "'") { const e = valueEnd(s, i + 1, s[i]); withCode(s.slice(i, e + 1), put, "s", out); i = e + 1; continue; }
        if (s.startsWith("${", i)) { const e = valueEnd(s, i + 2, "}"); withCode(s.slice(i, e + 1), put, "", out); i = e + 1; continue; }
        if ((m = name.exec(s))) { put(out.length && /<\/?$/.test(out[out.length - 1][1]) ? "t" : "a", m[0]); i += m[0].length; continue; }
        put("", s[i++]); continue;
      }
      const rest = s.slice(i), e = rest.search(/<(?=[!/?\w])|\$\{/);
      if (e < 0) { put("", rest); break; }
      put("", rest.slice(0, e)); i += e;
      if (s.startsWith("<!--", i)) { mode = "!"; continue; } if (s.startsWith("<iscomment", i)) { mode = "!i"; continue; }
      if (s.startsWith("${", i)) { const x = s.indexOf("}", i), to = x < 0 ? s.length : x + 1; withCode(s.slice(i, to), put, "", out); i = to; continue; }
      const t = /^<[/!?]?/.exec(s.slice(i))[0], own = /^<(?:is)?script\b(?![^>]*\/>)/i.test(s.slice(i)); put("t", t); i += t.length; mode = own ? "<js" : "<";
    }
    return [out, mode];
  }
  const SIMPLE = {
    json: /("(?:[^"\\]|\\.)*"(?=\s*:))|("(?:[^"\\]|\\.)*"?)|(-?\d[\d.eE+-]*)|(\b(?:true|false|null)\b)|([^])/y,
    css: /(\/\/.*)|(\/\*[^]*?(?:\*\/|$))|("[^"]*"?|'[^']*'?)|(@[\w-]+)|(\$[\w-]+|--[\w-]+|[\w-]+(?=\s*:(?![\w-]*\s*[{,])))|([.#][A-Za-z_][\w-]*)|(-?(?:\d+\.?\d*|\.\d+)(?:%|[a-z]+)?\b)|([\w-]+|\s+)|([^])/y
  };
  function simple(lang, s, mode) {
    const out = [], put = adder(out), re = SIMPLE[lang], kinds = lang === "json" ? ["a", "s", "n", "v", ""] : ["c", "c", "s", "k", "a", "f", "n", "", ""]; let i = 0;
    if (mode === "c") { const e = s.indexOf("*/"); if (e < 0) return [[["c", s]], "c"]; put("c", s.slice(0, e + 2)); i = e + 2; }
    while (i < s.length) { re.lastIndex = i; const m = re.exec(s), n = m.slice(1).findIndex((x) => x !== undefined); put(kinds[n], m[0]); i += m[0].length; if (lang === "css" && n === 1 && !/^\/\*[^]*\*\/$/.test(m[0])) return [out, "c"]; }
    return [out, ""];
  }
  function props(s) { if (/^\s*[#!]/.test(s)) return [["c", s]]; const m = /^(\s*(?:[^=:\s\\]|\\.)+\s*)([=:])(.*)$/.exec(s); return m ? [["a", m[1]], ["", m[2]], ["s", m[3]]].filter((x) => x[1]) : s ? [["", s]] : []; }
  // -> one list of parts for each line.
  function paint(lines, lang) {
    let mode = "";
    return lines.map((s) => {
      if (!lang || !s) return s ? [["", s]] : [];
      const head = s.length > LONG ? s.slice(0, LONG) : s; let r;
      if (lang === "props") r = [props(head), ""]; else r = lang === "js" ? js(head, mode) : lang === "html" ? html(head, mode) : simple(lang, head, mode);
      mode = s.length > LONG ? "" : r[1]; if (s.length > LONG) r[0].push(["", s.slice(LONG)]);
      return r[0];
    });
  }

  /* ---------- what's in a file ---------- */
  const NOT = new Set("if for while switch catch function return else do try with".split(" "));
  // A route: server.get("Show", …), also with its name on one of the next lines.
  // off: which lines are comments -> { how, name, rest: what's after the name, at: its line } or null.
  const ROUTE = /\bserver\.(get|post|use|append|prepend|replace)\(\s*(?:(["'])([\w-]+)\2\s*,?(.*)|\/\/.*|)$/;
  function route(lines, i, off) {
    const m = off[i] ? null : ROUTE.exec(lines[i]); if (!m) return null; if (m[3]) return { how: m[1], name: m[3], rest: m[4], at: i };
    for (let j = i + 1; j < lines.length && j < i + 6; j++) { if (off[j] || !lines[j].trim()) continue; const x = /^\s*(["'])([\w-]+)\1\s*,?(.*)$/.exec(lines[j]); return x ? { how: m[1], name: x[2], rest: x[3], at: j } : null; }
    return null;
  }
  // The line where the first bracket that opens in line i is closed again; -1: nowhere.
  function closes(lines, i) {
    let mode = "", deep = 0;
    for (let n = i; n < lines.length; n++) { const r = js(lines[n], mode); mode = r[1]; for (const [kind, t] of r[0]) if (!kind) for (const c of t) { if ("([{".includes(c)) deep++; else if (deep && ")]}".includes(c) && !--deep) return n; } }
    return -1;
  }
  // The way controllers were written before SFRA: exports.Show = guard.ensure(["get", "https"], show).
  const GUARD = /^\s*(?:module\.)?exports\.([\w$]+)\s*=\s*guard\.\w+\s*\(/;
  // -> [{ name, line, kind, sub, depth }]. kind: "fn", "route", "class", "part" or "key".
  function outline(text, lang) {
    const out = [], lines = linesOf(text), modes = lang === "js" ? commented(lines) : [];
    const add = (i, name, kind, sub) => out.push({ name, line: i + 1, kind, sub: sub || "", depth: Math.min(3, Math.floor((/^\s*/.exec(lines[i])[0].replace(/\t/g, "    ").length) / 4)) });
    let klass = -1;
    lines.forEach((l, i) => {
      if (l.length > 1000 || !l.trim()) return; let m;
      if (lang === "js") {
        if (modes[i]) return;
        if (/^\s*server\./.test(l) && (m = route(lines, i, modes))) add(i, m.name, "route", { get: "GET", post: "POST", use: "any", append: "added after", prepend: "added before", replace: "replaced" }[m.how]);
        else if ((m = GUARD.exec(l))) add(i, m[1], "route", "page");
        else if ((m = /^\s*(?:export\s+)?(?:default\s+)?class\s+([\w$]+)/.exec(l))) { add(i, m[1], "class"); klass = /^\s*/.exec(l)[0].length; }
        else if ((m = /^\s*(?:export\s+)?(?:default\s+)?(?:async\s+)?function\s*\*?\s*([\w$]+)\s*\(/.exec(l) || /^\s*(?:export\s+)?(?:var|let|const)\s+([\w$]+)\s*=\s*(?:async\s*)?(?:function\b|\([^)]*\)\s*=>|[\w$]+\s*=>)/.exec(l)
          || /^\s*(?:module\.)?exports\.([\w$]+)\s*=\s*(?:async\s*)?(?:function\b|\([^)]*\)\s*=>)/.exec(l) || /^\s*(?:[\w$]+\.)+([\w$]+)\s*=\s*(?:async\s*)?function\b/.exec(l) || /^\s*["']?([\w$-]+)["']?\s*:\s*(?:async\s*)?(?:function\b|\([^)]*\)\s*=>)/.exec(l))) add(i, m[1], "fn");
        else if (klass >= 0 && (m = /^(\s+)(?:static\s+|async\s+|get\s+|set\s+)*([\w$]+)\s*\([^)]*\)\s*\{/.exec(l)) && m[1].length > klass && !NOT.has(m[2])) add(i, m[2], "fn");
        if (klass >= 0 && /^\s*\}/.test(l) && /^\s*/.exec(l)[0].length <= klass) klass = -1;
      } else if (lang === "html") {
        const re = /<(isdecorate|isinclude|isslot|iscontentasset|iscomponent|ismodule)\b([^>]*)/g;
        while ((m = re.exec(l))) { const at = /\b(template|url|id|aid|pipeline|name)\s*=\s*(["'])(.*?)\2/.exec(m[2]); if (at) add(i, at[3].replace(/^\$\{\s*URLUtils\.\w+\(\s*['"]([\w-]+)['"][^}]*\}$/, "$1"), "part", { isdecorate: "the page around it", isinclude: at[1] === "url" ? "asked for separately" : "included", isslot: "content slot", iscontentasset: "content asset", iscomponent: "component", ismodule: "own tag" }[m[1]]); }
      } else if (lang === "json") { if ((m = /^(?: {2,4}|\t)"([^"]+)"\s*:/.exec(l))) { add(i, m[1], "key"); out[out.length - 1].depth = 0; } }
      else if (lang === "css") { if ((m = /^(\s{0,4})([^\s@/{}][^{}]*?)\s*\{/.exec(l))) add(i, m[2].slice(0, 80), "part"); }
    });
    // From where a function goes (with the comment above it) to where it ends, by how far it's moved in.
    if (lang === "js") out.forEach((x) => {
      const deep = (l) => /^\s*/.exec(l)[0].length, own = deep(lines[x.line - 1]); let i = x.line - 1, j = i - 1;
      while (j >= 0 && modes[j]) j--; x.from = j + 2; x.end = x.line;
      if (!/[{([]\s*(\/\/.*)?$/.test(lines[i])) return;
      for (i++; i < lines.length; i++) if (lines[i].trim() && !modes[i] && deep(lines[i]) <= own) { x.end = i + 1; return; } x.end = lines.length;
    });
    return out;
  }
  // What's at a line: the innermost one, or null.
  const around = (list, line) => list.reduce((at, x) => x.end && x.from <= line && line <= x.end && (!at || x.from >= at.from) ? x : at, null);
  // Which lines are nothing but a comment. Only lines that open or close something need a closer look.
  function commented(lines) {
    let mode = ""; return lines.map((l) => {
      const was = mode.endsWith("c"); if (l.length > LONG) { mode = ""; return was; } if (!l.trim()) return was; if (!mode && !/\/\*|`/.test(l)) return /^\s*\/\//.test(l);
      const r = js(l, mode); mode = r[1]; return r[0].every(([k, t]) => k === "c" || !t.trim());
    });
  }

  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  // The line where a name is made, or 0. fn: only a function or something that's
  // handed out. near: the line where the name is used: each function can have its own.
  function define(text, name, lang, fn, near) {
    if (!/^[\w$-]+$/.test(name)) return 0;
    const list = outline(text, lang || "js"), lines = linesOf(text), off = commented(lines), e = esc(name), fits = (re, l, i) => !off[i] && l.length < 1000 && re.test(l), find = (re) => lines.findIndex((l, i) => fits(re, l, i)) + 1;
    if (near && !fn && (lang || "js") === "js") {
      const made = new RegExp("\\b(?:var|let|const)\\s+(?:[\\w$]+\\s*,\\s*)*" + e + "\\b|\\b(?:var|let|const)\\s*\\{[^}]*\\b" + e + "\\b[^}]*\\}\\s*=|\\bfunction\\s+" + e + "\\s*\\(|\\bfunction\\b[^(]*\\([^)]*(?<![\\w$.])" + e + "(?![\\w$])[^)]*\\)|(?<![\\w$.])" + e + "\\s*=>|\\([^()]*(?<![\\w$.])" + e + "(?![\\w$])[^()]*\\)\\s*=>");
      // The function a line belongs to; a function's own name belongs to the one around it.
      const home = (n) => list.reduce((at, x) => x.kind !== "class" && x.end && x.line <= n && n <= x.end && !(x.line === n && x.name === name) && (!at || x.line >= at.line) ? x : at, null), far = (n) => n <= near ? near - n : 1e6 + n;
      const all = []; lines.forEach((l, i) => { if (l.includes(name) && fits(made, l, i)) { const at = home(i + 1); if (!at || at.line <= near && near <= at.end) all.push([at ? at.line : 0, i + 1]); } });
      if (all.length) return all.sort((a, b) => b[0] - a[0] || far(a[1]) - far(b[1]))[0][1];
    }
    const known = list.find((x) => x.name === name && x.kind !== "part"); if (known) return known.line;
    return find(new RegExp("^\\s*(?:module\\.)?exports\\." + e + "\\s*=(?!=)")) || find(new RegExp("^\\s*(?:this|[\\w$]+)\\." + e + "\\s*=(?!=)")) || (fn ? 0 : find(new RegExp("\\b(?:var|let|const)\\s+(?:[\\w$]+\\s*,\\s*)*" + e + "\\b")) || find(new RegExp("\\b(?:var|let|const)\\s*\\{[^}]*\\b" + e + "\\b[^}]*\\}\\s*="))) || find(new RegExp("^\\s*[\"']?" + e + "[\"']?\\s*:(?!:)")) || (fn ? 0 : find(new RegExp("function\\b[^(]*\\([^)]*\\b" + e + "\\b[^)]*\\)")));
  }
  // What a name stands for: var x = require("…") -> { id, name: "" }; { a } = require("…")
  // and x = require("…").a -> { id, name: "a" }. null when it isn't one.
  function required(text, name) {
    const e = esc(name); let m = new RegExp("(?<![\\w$.])" + e + "\\s*=\\s*require\\(\\s*([\"'])([^\"'+]+)\\1\\s*\\)(?:\\.([\\w$]+))?").exec(text);
    if (m) return { id: m[2], name: m[3] || "" };
    const word = new RegExp("(?<![\\w$])" + e + "(?![\\w$])"), re = /\{([^{}]*)\}\s*=\s*require\(\s*(["'])([^"'+]+)\2/g; while ((m = re.exec(text)) && !word.test(m[1])); if (!m) return null;
    const as = new RegExp("([\\w$]+)\\s*:\\s*" + e + "(?![\\w$])").exec(m[1]); return { id: m[3], name: as ? as[1] : name };
  }
  // The word at a place in a line, and what stands before its dot: "totals.getTotals".
  function wordAt(line, at) {
    const re = /[A-Za-z_$][\w$]*/g; let m; while ((m = re.exec(line))) if (m.index <= at && at <= m.index + m[0].length) { const b = /([\w$]+)\s*\.\s*$/.exec(line.slice(0, m.index)); return { word: m[0], from: m.index, of: b ? b[1] : "" }; }
    return null;
  }
  // The comment above a line, in parts: { says, params: [[name, kind, says]], returns }.
  function about(text, line) {
    const l = linesOf(text); let i = line - 2; while (i >= 0 && !l[i].trim()) i--; if (i < 0) return null;
    let from = i; if (/\*\/\s*$/.test(l[i])) { while (from > 0 && !/\/\*/.test(l[from])) from--; } else if (/^\s*\/\//.test(l[i])) { while (from > 0 && /^\s*\/\//.test(l[from - 1])) from--; } else return null;
    const s = l.slice(from, i + 1).map((x) => x.replace(/^\s*(?:\/\*\*?|\*\/|\*(?!\/)|\/\/+) ?/, "").replace(/\s*\*\/\s*$/, "")), out = { says: "", params: [], returns: "" }; let on = "says";
    s.forEach((x) => {
      const p = /^@param\s+(?:\{([^}]*)\}\s*)?\[?([\w$.]+)[^\s\]]*\]?\s*-?\s*(.*)$/.exec(x), r = /^@returns?\s+(?:\{([^}]*)\})?\s*-?\s*(.*)$/.exec(x);
      if (p) { out.params.push([p[2], p[1] || "", p[3]]); on = "param"; } else if (r) { out.returns = [r[1], r[2]].filter(Boolean).join(": "); on = "returns"; } else if (/^@/.test(x)) on = ""; else if (on === "says") out.says += (out.says && x ? " " : "") + x.trim(); else if (on === "param" && x.trim()) out.params[out.params.length - 1][2] += " " + x.trim();
    });
    out.says = out.says.trim().slice(0, 600); return out.says || out.params.length || out.returns ? out : null;
  }

  /* ---------- searching ---------- */
  // o: { cased, word, re } -> { re } or { bad: why }.
  function seek(q, o) {
    if (!q) return { bad: "" }; o = o || {};
    try { const s = o.re ? q : esc(q), re = new RegExp(o.word ? "(?<![\\w$])(?:" + s + ")(?![\\w$])" : s, o.cased ? "g" : "gi"); return re.test("") ? { bad: "This pattern fits everywhere." } : { re }; } catch (e) { return { bad: "This pattern isn't complete." }; }
  }
  // -> [{ line, at, len, s }], at most `most`; .more when there would be others.
  function hits(text, re, most) {
    const out = []; let n = 0; most = most || 1000;
    const all = linesOf(text); for (let i = 0; i < all.length; i++) { const l = all[i]; if (!l) continue; re.lastIndex = 0; let m; while ((m = re.exec(l))) { if (!m[0]) { re.lastIndex++; continue; } if (n++ >= most) { out.more = true; return out; } out.push({ line: i + 1, at: m.index, len: m[0].length, s: l }); } }
    return out;
  }

  /* ---------- what changed in a line ---------- */
  // Two versions of a line -> [[from, to], …] for each: the words that aren't in
  // the other one. null when they have hardly anything in common.
  function inside(a, b) {
    const cut = (s) => s.slice(0, 2000).match(/[\w$]+|\s+|[^\w\s$]/g) || [], A = cut(a), B = cut(b), n = A.length, m = B.length; if (!n || !m || n * m > 90000) return null;
    const t = new Uint16Array((n + 1) * (m + 1)), w = m + 1; for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) t[i * w + j] = A[i] === B[j] ? t[(i + 1) * w + j + 1] + 1 : Math.max(t[(i + 1) * w + j], t[i * w + j + 1]);
    const said = (l) => l.filter((x) => x.trim()).length, out = [[], []], add = (l, from, len) => { const p = l[l.length - 1]; if (p && p[1] === from) p[1] += len; else l.push([from, from + len]); }; let i = 0, j = 0, x = 0, y = 0, same = 0;
    while (i < n || j < m) { if (i < n && j < m && A[i] === B[j]) { if (A[i].trim()) same++; x += A[i++].length; y += B[j++].length; } else if (j >= m || i < n && t[(i + 1) * w + j] >= t[i * w + j + 1]) { add(out[0], x, A[i].length); x += A[i++].length; } else { add(out[1], y, B[j].length); y += B[j++].length; } }
    return same * 3 >= Math.max(said(A), said(B)) ? out : null;
  }
  // Which line that's gone belongs to which new one: Map: index in the diff -> index.
  function pairs(d) {
    const out = new Map(); for (let i = 0; i < d.length;) { if (d[i].is !== "-") { i++; continue; } let j = i; while (j < d.length && d[j].is === "-") j++; let k = j; while (k < d.length && d[k].is === "+") k++; for (let n = 0; n < Math.min(j - i, k - j); n++) { out.set(i + n, j + n); out.set(j + n, i + n); } i = k > j ? k : j; }
    return out;
  }

  L.syntax = { langOf, isText, linesOf, paint, outline, around, commented, route, closes, GUARD, define, required, wordAt, about, seek, hits, inside, pairs, esc };
})(typeof window !== "undefined" ? window : globalThis);
