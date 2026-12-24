/* Tools › Code: understanding and reviewing code. The folder tree, what a file is
   for in plain words, which code answers a page, what's worth a second look,
   patches, and the texts that go to a colleague or an AI. The part without a page.
   No side effects; tested by test/review.test.js. Exposes window.SFCCLABS.review.
   Needs code-lib.js and syntax-lib.js. */
(function (root) {
  "use strict";
  const L = root.SFCCLABS = root.SFCCLABS || {};
  if (L.review || !L.code || !L.syntax) return;
  const C = L.code, S = L.syntax;
  const ABC = new Intl.Collator("en", { numeric: true, sensitivity: "base" });
  const many = (n, one, more) => n + " " + (n === 1 ? one : more || one + "s");

  /* ---------- the folder tree ---------- */
  // One cartridge's files -> { dirs: [{ name, path, dirs, files }], files: [rel] }.
  // A folder with nothing but one folder in it is one line with that: "cartridge/scripts".
  function tree(rels) {
    const top = { name: "", path: "", by: new Map(), files: [] };
    rels.forEach((rel) => { const p = rel.split("/"); p.pop(); let at = top; p.forEach((d) => { if (!at.by.has(d)) at.by.set(d, { name: d, path: (at.path ? at.path + "/" : "") + d, by: new Map(), files: [] }); at = at.by.get(d); }); at.files.push(rel); });
    const done = (n, first) => {
      let x = n; while (!first && !x.files.length && x.by.size === 1) { const c = [...x.by.values()][0]; x = { name: x.name + "/" + c.name, path: c.path, by: c.by, files: c.files }; }
      return { name: x.name, path: x.path, files: x.files.sort((a, b) => ABC.compare(a, b)), dirs: [...x.by.values()].map((c) => done(c)).sort((a, b) => ABC.compare(a.name, b.name)) };
    };
    return done(top, true);
  }

  /* ---------- what a file is for ---------- */
  // [which files, what it is]. $1: what the pattern found. The first one counts.
  const WHAT = [
    [/^cartridge\/controllers\/(.+)\.js$/, "A controller: it answers the addresses that begin with $1- and decides what the page shows."],
    [/^cartridge\/templates\/resources\/(.+)\.properties$/, "Texts of the site, by key. BM takes the file for the shopper's language."],
    [/^cartridge\/templates\/([^/]+)\/.+\.isml$/, "A template: the HTML of a page or of a part of one, with values filled in by BM."],
    [/^cartridge\/models\//, "A model: it takes what BM has, such as a basket, and picks out what a page needs of it."],
    [/^cartridge\/forms\/([^/]+)\//, "A form: its fields, and what counts as a valid entry."],
    [/^cartridge\/experience\/components\//, "A component that editors can place in Page Designer."], [/^cartridge\/experience\/pages\//, "A page type for Page Designer."], [/^cartridge\/experience\//, "Part of what Page Designer offers."],
    [/^cartridge\/static\//, "Goes to the shopper's browser as it is: scripts, styles and pictures. It's usually built from cartridge/client."],
    [/^cartridge\/client\//, "What the scripts and styles for the browser are built from. BM doesn't run it: the built files are in cartridge/static."],
    [/^cartridge\/scripts\/hooks\/|(?:^|\/)hooks?\/.+\.js$/, "A hook's script: BM or another cartridge calls it at a certain moment, as hooks.json says."],
    [/(?:^|\/)hooks\.json$/, "Says which script is called at which moment."], [/^steptypes\.json$/, "The job steps this cartridge brings, as BM offers them when somebody edits a job."], [/^package\.json$/, "About the cartridge itself. For BM only two lines matter: where its hooks and its caches are described."], [/(?:^|\/)caches\.json$/, "The caches this cartridge uses, and how long they keep things."],
    [/^cartridge\/[^/]+\.properties$/, "Tells BM about the cartridge, such as how to read its scripts."],
    [/^cartridge\/scripts\/(?:.+\/)?middleware\//, "Middleware: small steps that run before a page is made, such as checking who's signed in."],
    [/^cartridge\/scripts\/(?:.+\/)?(?:jobs?|steps)\//, "A job step: it runs in the background, not while a shopper waits."],
    [/^cartridge\/scripts\/(?:.+\/)?services?\//, "Talks to another system through BM's services."],
    [/^cartridge\/scripts\/(?:.+\/)?helpers?\/|[Hh]elpers?\.js$/, "A helper: functions that other files use."],
    [/^cartridge\/pipelines\//, "A pipeline, the way pages were made before controllers."], [/^cartridge\/rest-apis\//, "Part of a custom API, for apps and other systems."],
    [/^cartridge\/scripts\/.+\.(?:js|ds)$/, "A script that other files use."], [/^cartridge\/extensions\//, "Adds something to Business Manager itself."], [/^test\//, "Tests. BM doesn't run them."]
  ];
  function whatIs(rel, cart) {
    if (cart === "modules") return "Part of the toolbox that all cartridges share.";
    for (const [re, says] of WHAT) { const m = re.exec(rel); if (m) return says.replace("$1", m[1] || ""); }
    return "";
  }

  /* ---------- which code answers a page ---------- */
  // "Cart-Show", or an address of the site with it -> { controller, route }, or null.
  function pageOf(text) {
    let s = String(text || "").trim(); if (!s || s.length > 3000) return null;
    s = s.split(/[?#]/)[0].replace(/\/+$/, ""); const last = s.split("/").pop(), m = /^([A-Za-z_][\w]*)-([A-Za-z_][\w]*)$/.exec(last); if (!m) return null;
    return s === last || /\/on\/demandware\.store\/|\/s\/|^https?:/.test(s) ? { controller: m[1], route: m[2] } : null;
  }
  const MIDDLE = [[/middleware\.https$/, "only over a secure connection"], [/middleware\.include$/, "only as part of another page"], [/csrf\w*\.generateToken$/i, "makes a security token for the form"], [/csrf\w*\.validate\w*$/i, "checks the form's security token"], [/userLoggedIn\.validateLoggedIn\w*$/, "only for signed-in shoppers"], [/consentTracking\.consent$/, "looks whether the shopper agreed to tracking"], [/cache\.apply(\w+)$/, "lets BM keep the page for a while"], [/(?:pageMetaData|computedPageMetaData)/, "fills in the title and description for search engines"]];
  // The same in controllers from before SFRA: guard.ensure(["get", "https"], show).
  const GUARDS = { https: "only over a secure connection", include: "only as part of another page", csrf: "checks the form's security token", loggedIn: "only for signed-in shoppers" };
  function guarded(text, lines, i) {
    const s = lines.slice(i, i + 5).join("\n"), a = s.slice(s.indexOf("(") + 1).split(/\)\s*;/)[0], fn = /,\s*([\w$]+)\s*$/.exec(a), line = fn && S.define(text, fn[1], "js", true) || i + 1, item = S.outline(text, "js").find((x) => x.line === line), end = item ? item.end : i + 1, body = lines.slice(line - 1, end).join("\n");
    return { how: "old", line, to: end, steps: [...a.matchAll(/["'](\w+)["']/g)].map((m) => [m[1], GUARDS[m[1]] || ""]), render: [...new Set([...body.matchAll(/\brender(?:Template)?\(\s*(["'])([\w/.-]+)\1/g)].map((m) => m[2]))], data: [], json: /\brenderJSON\(/.test(body), goes: /\bresponse\.redirect\(/.test(body) };
  }
  // A route as one file has it: [{ how, line, steps: [[name, what it does]], render: [names] }].
  function routeIn(text, name) {
    const lines = S.linesOf(text), off = S.commented(lines), out = [];
    lines.forEach((l, i) => {
      const old = off[i] ? null : S.GUARD.exec(l); if (old && old[1] === name) { out.push(guarded(text, lines, i)); return; }
      const m = /\bserver\./.test(l) ? S.route(lines, i, off) : null; if (!m || m.name !== name) return;
      // The names between the route's and its function are what runs before it.
      const shut = S.closes(lines, i), end = shut < 0 ? lines.length - 1 : shut; let head = m.rest, n = m.at; while (!/\bfunction\b|=>/.test(head) && n < end) head += "\n" + lines[++n];
      const own = /\bfunction\b|=>/.exec(head); head = own ? head.slice(0, own.index).replace(/\(?[\w\s,()]*$/, (x) => /,/.test(x) && /\($/.test(x) ? "" : x) : head;
      const steps = (head.match(/[\w$]+(?:\.[\w$]+)+/g) || []).map((x) => [x, (MIDDLE.find(([re]) => re.test(x)) || [0, ""])[1]]);
      const body = lines.slice(n, end + 1).join("\n"), render = [...new Set([...body.matchAll(/\bres\.render\(\s*(["'])([\w/.-]+)\1/g)].map((x) => x[2]))], data = [...new Set([...body.matchAll(/\bviewData\.([\w$]+)\s*=(?!=)/g)].map((x) => x[1]))];
      out.push({ how: m.how, line: i + 1, to: end + 1, steps, render, data, json: /\bres\.json\(/.test(body), goes: (/\bres\.redirect\(/.test(body)) });
    });
    return out;
  }
  // files: [{ cart, text }], the first one on the path first. -> { runs: [...] in the
  // order they run, never: [...] what's there but isn't reached, cut: the cartridge
  // whose file doesn't build on the next one, or "" }.
  function chain(files, name) {
    const before = [], after = [], never = []; let base = null, cut = "", over = false;
    files.forEach(({ cart, text }) => {
      const here = routeIn(text, name).map((x) => Object.assign(x, { cart })), stop = !/\bmodule\.superModule\b/.test(text);
      here.forEach((x) => { if (cut || over) never.push(x); });
      if (!cut && !over) {
        // A file's own additions run around everything below it.
        before.push(...here.filter((x) => x.how === "prepend").reverse()); after.unshift(...here.filter((x) => x.how === "append"));
        const own = here.filter((x) => /^(get|post|use|replace|old)$/.test(x.how)); if (own.length) { base = own[own.length - 1]; over = true; never.push(...own.slice(0, -1)); }
      }
      if (stop && !cut) cut = cart;
    });
    const last = files.length && files[files.length - 1].cart; return { runs: before.concat(base || [], after), base, never, cut: cut === last ? "" : cut };
  }

  /* ---------- what's worth a second look ----------
     [which files, pattern or test, how much (2: likely wrong, 1: look), what, why].
     Only what's right nearly always: a list that cries wolf isn't read. */
  const SERVER = /^(?!cartridge\/(?:static|client)\/|test\/).+\.(?:js|ds)$/, PAGE = /^cartridge\/(?:controllers|models)\//, HTML = /\.isml$/;
  const WAIT = /\b(?:OrderMgr\.(?:queryOrders|searchOrders|processOrders)|CustomerMgr\.(?:queryProfiles|searchProfiles|processProfiles)|ProductMgr\.query(?:AllSiteProducts|ProductsInCatalog)\w*|CatalogMgr\.query\w+|SystemObjectMgr\.query\w+)\s*\(/;
  const RULES = [
    [SERVER, /\bdebugger\b/, 2, "Left over from testing", "This stops the script in a debugger. It doesn't belong in what goes live."],
    [SERVER, /\b(?:pass(?:word|wd)?|secret|client_?secret|api_?key|access_?key|private_?key|token)\b["']?\s*[:=]\s*(["'])(?=[^"']*\d)[^\s"']{10,}\1/i, 2, "A password or key in the code?", "Whoever can read the code has it, and it stays in every old version. BM has places for it: the service's credentials, or a site preference of the kind Password."],
    [SERVER, /(?<![\w$.])eval\s*\(|\bnew Function\s*\(/, 2, "Runs text as code", "If any of that text comes from outside, somebody else decides what runs here."],
    [/^cartridge\/controllers\//, /\bOrderMgr\.getOrder\(\s*(?:[^,()]|\([^()]*\))+\)/, 2, "An order by its number alone", "Order numbers can be guessed. Without the order's token as a second value, a shopper could see somebody else's order."],
    [SERVER, /\b(?:Logger|log|logger)\b[^\n]*\b(?:password|cvv|cardNumber|creditCardNumber|securityCode)\b(?!["'])/i, 2, "Something secret in the log?", "Passwords and card numbers must never be in a log file."],
    [PAGE, WAIT, 1, "Goes through many records while a shopper waits", "It gets slower with every new order or product. It belongs in a job, or in the product search."],
    [SERVER, /\bnew HTTPClient\s*\(|\bdw\.net\.HTTPClient\s*\(/, 1, "Calls another system by itself", "Without BM's services there's no time limit that can be changed in BM, no switch, and it doesn't show in the service status."],
    [SERVER, /catch\s*\(\s*\w*\s*\)\s*\{\s*\}/, 1, "An error disappears here", "When something goes wrong nobody will know. At least write it to the log."],
    [HTML, /<isprint\b[^>]*\bencoding\s*=\s*["']off["']/i, 1, "Put into the page as it is", "If a shopper can decide what's in this value, they can put code into the page. Fine for content that only editors write."],
    [HTML, /\b(?:src|href|action)\s*=\s*["']http:\/\/(?!www\.w3\.org)/i, 1, "An address without https", "Browsers don't load it on a secure page."]
  ];
  // These need the whole file. -> [line] or [].
  const WHOLE = [
    [SERVER, 2, "A list of records that's never closed", "BM keeps it open until the request ends. In a job, that adds up until BM stops it: call close() on it when you're done.", (t, find) => /\.close\s*\(/.test(t) || !/\bhasNext\s*\(/.test(t) ? [] : find(/\b(?:OrderMgr|CustomerMgr|CustomObjectMgr|SystemObjectMgr|ProductMgr)\.(?:query|search|getAll)\w*\s*\(/)],
    [SERVER, 2, "A transaction that's begun, but not ended here", "What was changed isn't saved, and the records stay locked until BM gives up.", (t, find) => /\bTransaction\.(?:commit|rollback)\s*\(/.test(t) ? [] : find(/\bTransaction\.begin\s*\(/)],
    [/^cartridge\/controllers\//, 1, "A form that isn't checked for forged requests", "Another website could make a shopper's browser send it. csrfProtection.validateRequest does the check.", (t, find) => find(/\bserver\.post\(\s*(?:$|\/\/|["'][\w-]+["'])/).filter((n) => { const l = S.linesOf(t).slice(n - 1, n + 11).join("\n"), f = /\bfunction\b|=>/.exec(l); return !/csrf|middleware\.include/i.test(f ? l.slice(0, f.index) : l); })]
  ];
  // only: a Set of line numbers, when just those matter (what's new in a version).
  // -> [{ line, level, what, why }], the first in the file first.
  function look(rel, text, only) {
    if (/\.min\.|(^|\/)(?:vendor|node_modules|lib)\//.test(rel)) return [];
    if (/\.json$/.test(rel)) { try { JSON.parse(String(text).replace(/^\ufeff/, "")); return []; } catch (e) { return [{ line: 1, level: 2, what: "This isn't valid JSON", why: "BM can't read it, so nothing in it counts." }]; } }
    const lines = S.linesOf(text), off = /\.(js|ds)$/.test(rel) ? S.commented(lines) : [], out = [], add = (line, level, what, why) => { if (!only || only.has(line)) out.push({ line, level, what, why }); };
    const find = (re) => lines.map((l, i) => !off[i] && l.length < 2000 && re.test(l) ? i + 1 : 0).filter(Boolean);
    RULES.forEach(([where, re, level, what, why]) => { if (where.test(rel)) find(re).forEach((n) => add(n, level, what, why)); });
    WHOLE.forEach(([where, level, what, why, fn]) => { if (where.test(rel)) fn(String(text), find).forEach((n) => add(n, level, what, why)); });
    return out.sort((a, b) => a.line - b.line || b.level - a.level).slice(0, 200);
  }

  /* ---------- what changed, as text ---------- */
  const stat = (d) => d.reduce((s, x) => { if (x.is === "+") s.plus++; else if (x.is === "-") s.minus++; return s; }, { plus: 0, minus: 0 });
  /* One file as a patch that git takes. one, two: the texts as they are, with their
     line ends. is: "changed", "added" or "gone". d: their diff, when it's known; when
     they're too different, everything old goes out and everything new comes in.
     "" when only the line ends differ. New lines get the line ends of the old file. */
  function patch(path, one, two, is, d) {
    const cut = (s) => { const l = String(s || "").split("\n"), open = l[l.length - 1] !== ""; if (!open) l.pop(); return { l, open, cr: l.filter((x) => x.endsWith("\r")).length * 2 > l.length }; }, A = cut(is === "added" ? "" : one), B = cut(is === "gone" ? "" : two), rows = [];
    if (d === undefined) d = C.diff(is === "added" ? "" : one, is === "gone" ? "" : two);
    if (!d || /\r(?!\n)/.test(one) || /\r(?!\n)/.test(two)) d = A.l.map((s, i) => ({ is: "-", a: i + 1 })).concat(B.l.map((s, i) => ({ is: "+", b: i + 1 })));
    const old = (x, sign) => rows.push({ is: sign, s: A.l[x.a - 1], end: A.open && x.a === A.l.length }), fresh = (x) => { const s = B.l[x.b - 1]; rows.push({ is: "+", s: is !== "changed" || A.cr === B.cr ? s : s.replace(/\r$/, "") + (A.cr ? "\r" : ""), end: B.open && x.b === B.l.length }); };
    // A line that stays, but only one of the two files ends right after it.
    d.forEach((x) => { if (x.is === "-") old(x, "-"); else if (x.is === "+") fresh(x); else if ((A.open && x.a === A.l.length) !== (B.open && x.b === B.l.length)) { old(x, "-"); fresh(x); } else old(x, " "); });
    let part = null, a = 1, b = 1; const parts = [];
    C.around(rows, 3).forEach((x) => { if (x.skip) { part = null; a += x.skip; b += x.skip; return; } if (!part) parts.push(part = { a, b, an: 0, bn: 0, l: [] }); if (x.is !== "+") { a++; part.an++; } if (x.is !== "-") { b++; part.bn++; } part.l.push(x.is + x.s); if (x.end) part.l.push("\\ No newline at end of file"); });
    if (!parts.length && is === "changed") return "";
    const out = ["diff --git a/" + path + " b/" + path]; if (is === "added") out.push("new file mode 100644"); if (is === "gone") out.push("deleted file mode 100644");
    if (parts.length) out.push("--- " + (is === "added" ? "/dev/null" : "a/" + path), "+++ " + (is === "gone" ? "/dev/null" : "b/" + path));
    parts.forEach((p) => out.push("@@ -" + (p.an ? p.a : 0) + "," + p.an + " +" + (p.bn ? p.b : 0) + "," + p.bn + " @@", ...p.l));
    return out.join("\n") + "\n";
  }
  const whole = (text, is) => { const l = S.linesOf(text); if (l[l.length - 1] === "") l.pop(); return l.map((s, i) => ({ is, a: is === "+" ? 0 : i + 1, b: is === "-" ? 0 : i + 1, s })); };

  // A short fingerprint, to see whether a text is still the one that was reviewed.
  function print(s) { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } a = Math.imul(a ^ a >>> 16, 2246822507) ^ Math.imul(b ^ b >>> 13, 3266489909); b = Math.imul(b ^ b >>> 16, 2246822507) ^ Math.imul(a ^ a >>> 13, 3266489909); return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36); }
  // A note stays with its line when lines come or go above it: the same text nearest
  // to where it was, else 0.
  function follow(note, text) {
    const l = S.linesOf(text), at = note.line - 1; if (!note.s) return at < l.length ? note.line : 0; if ((l[at] || "").trim() === note.s) return note.line;
    let best = 0; l.forEach((s, i) => { if (s.trim() === note.s && (!best || Math.abs(i - at) < Math.abs(best - 1 - at))) best = i + 1; }); return best;
  }
  // The review, for a chat or a ticket. files: [{ path, is, stat, seen, notes: [{ line, s, text }], look }].
  function report(o) {
    const n = o.files.length, seen = o.files.filter((f) => f.seen).length, noted = o.files.filter((f) => f.notes && f.notes.length), out = ["Changes from " + o.from + " to " + o.to, many(n, "file") + ", " + seen + " reviewed", ""];
    noted.forEach((f) => { out.push(f.path); f.notes.forEach((x) => out.push("  " + (x.line ? "Line " + x.line + ": " : "") + x.text, ...(x.s ? ["    > " + x.s.slice(0, 160)] : []))); out.push(""); });
    if (!noted.length) out.push("No notes.", "");
    const names = { changed: "Changed", added: "New", gone: "Gone" }; Object.keys(names).forEach((k) => { const l = o.files.filter((f) => f.is === k); if (l.length) out.push(names[k] + ":", ...l.map((f) => "  " + f.path + (!f.stat ? "" : f.is === "changed" && !f.stat.plus && !f.stat.minus ? " (only its line ends)" : " (+" + f.stat.plus + " -" + f.stat.minus + ")")), ""); });
    return out.join("\n").trim() + "\n";
  }

  /* ---------- where something comes from ---------- */
  const below = (o, cart, rel) => { const i = o.path.loose ? -1 : o.path.indexOf(cart), c = i < 0 ? null : o.path.slice(i + 1).find((x) => o.files[x] && Object.prototype.hasOwnProperty.call(o.files[x], rel)); return c ? { cart: c, rel } : null; };
  const builds = (text, name) => new RegExp("\\b(?:var|let|const)\\s+" + S.esc(name) + "\\s*=\\s*module\\.superModule\\b").test(text);
  /* Where a word in a file is made. o: { files, path, cart, rel, text, word, of, line },
     of: what's before its dot; line: where it's used; read(cart, rel) -> text.
     -> { cart, rel, line, sure }, { api, member } for BM's own, or null. */
  async function whereIs(o) {
    const top = (to, line) => ({ cart: to.cart, rel: to.rel, line: line || 1, sure: !!line }), api = (id, member) => ({ api: id.replace(/\//g, "."), member: member || "" });
    // A file may hand on what the same file further down the path has.
    const inside = async (to, name) => { const first = to; for (let n = 0; n < 6 && to && !to.missing; n++) { const t = await o.read(to.cart, to.rel), line = S.define(t, name, "js", true); if (line) return top(to, line); if (!/\bmodule\.superModule\b/.test(t)) break; to = below(o, to.cart, to.rel); } return first && !first.missing ? top(first) : null; };
    const lead = (r, name) => { if (/^dw(\/|\.)/.test(r.id)) return api(r.id, name); const to = C.lead(o.files, o.path, r.id, o.cart, o.rel); return !to || to.missing ? null : name ? inside(to, name) : top(to, 1); };
    if (o.of && o.of !== "this") {
      const r = S.required(o.text, o.of); if (r) return lead(r, o.word);
      if (o.of === "module" && o.word === "superModule") { const to = below(o, o.cart, o.rel); return to && top(to, 1); }
      return builds(o.text, o.of) || o.of === "superModule" ? inside(below(o, o.cart, o.rel), o.word) : null;
    }
    const r = o.of ? null : S.required(o.text, o.word); if (r) return lead(r, r.name);
    if (!o.of && builds(o.text, o.word)) { const to = below(o, o.cart, o.rel); return to && top(to, 1); }
    const line = S.define(o.text, o.word, S.langOf(o.rel), false, o.line); return line ? top(o, line) : null;
  }
  // Strings that lead somewhere, besides what C.uses finds: a page's address, or a
  // text of the site. -> Map: string -> { page: { controller, route } } or { key, bundle }.
  function strings(files, path, text) {
    const out = new Map(); let m; const url = /\bURLUtils\.\w+\(\s*(["'])([A-Za-z_]\w*)-([A-Za-z_]\w*)\1/g, msg = /\bResource\.msgf?\(\s*(["'])([^"']+)\1\s*,\s*(["'])([\w/-]+)\3/g;
    while ((m = url.exec(text))) { const rel = "cartridge/controllers/" + m[2] + ".js"; if (path.some((c) => files[c] && files[c][rel])) out.set(m[2] + "-" + m[3], { page: { controller: m[2], route: m[3] } }); }
    while ((m = msg.exec(text))) out.set(m[2], { key: m[2], bundle: m[4] });
    return out;
  }
  // A text of the site by its key: which files could have it, the site's own first.
  const bundles = (files, path, name) => path.flatMap((c) => Object.keys(files[c] || {}).filter((r) => r === "cartridge/templates/resources/" + name + ".properties").map((rel) => ({ cart: c, rel })));
  function property(text, key) { const l = S.linesOf(text), i = l.findIndex((s) => { const m = /^\s*([^#!=:\s][^=:\s]*)\s*[=:]\s*(.*)$/.exec(s); return !!m && m[1] === key; }); return i < 0 ? null : { line: i + 1, value: l[i].replace(/^\s*[^=:]+[=:]\s*/, "") }; }

  /* ---------- BM's own classes, in a few words ---------- */
  const API = { "campaign.PromotionMgr": "the promotions, and which ones fit a basket", "campaign.CouponMgr": "the coupons", "campaign.CampaignMgr": "the campaigns", "campaign.GiftCertificateMgr": "the gift certificates", "catalog.ProductMgr": "the products", "catalog.CatalogMgr": "the catalogs and categories", "catalog.ProductSearchModel": "the search for products, as shoppers use it", "catalog.ProductInventoryMgr": "how much is in stock", "catalog.PriceBookMgr": "the price books", "catalog.StoreMgr": "the stores", "content.ContentMgr": "the content assets", "content.ContentSearchModel": "the search for content", "content.MediaFile": "a picture or another file of the catalog", "content.MarkupText": "text with HTML in it, as editors write it", "crypto.MessageDigest": "fingerprints of data", "crypto.Mac": "signatures with a secret key", "crypto.SecureRandom": "random values that can't be guessed", "crypto.Cipher": "encryption", "customer.CustomerMgr": "the customers", "customer.ProductListMgr": "wish lists and other product lists", "customer.Customer": "a shopper, signed in or not", "customer.Profile": "a signed-in customer's data", "experience.PageMgr": "the pages made in Page Designer", "extensions.payments.SalesforcePaymentsMgr": "Salesforce Payments", "io.File": "a file in BM's folders", "io.FileReader": "reading a file", "io.FileWriter": "writing a file", "io.XMLStreamReader": "reading XML bit by bit", "io.XMLStreamWriter": "writing XML bit by bit", "io.CSVStreamReader": "reading a CSV file", "io.CSVStreamWriter": "writing a CSV file", "net.HTTPClient": "calls to another system, without BM's services", "net.FTPClient": "files on an FTP server", "net.SFTPClient": "files on an SFTP server", "net.Mail": "sending an email", "object.CustomObjectMgr": "the custom objects", "object.SystemObjectMgr": "searching BM's own kinds of records", "order.BasketMgr": "the shopper's basket", "order.OrderMgr": "the orders: making, finding and changing them", "order.PaymentMgr": "the payment methods and who handles them", "order.PaymentInstrument": "how something is paid, such as a card", "order.ShippingMgr": "the shipping methods and their costs", "order.TaxMgr": "the taxes", "order.Order": "an order", "svc.LocalServiceRegistry": "BM's services: calls to other systems with limits set in BM", "svc.ServiceRegistry": "BM's services: calls to other systems with limits set in BM", "system.HookMgr": "calling hooks", "system.Logger": "the log files", "system.Site": "the site and its site preferences", "system.Status": "how a job step or a hook ended", "system.Transaction": "saving changes to records, all of them or none", "system.CacheMgr": "the caches that cartridges make for themselves", "system.Session": "the shopper's visit", "system.StatusItem": "one part of how something ended", "template.ISML": "making a page from a template", "util.StringUtils": "help with text, such as formatting", "util.Template": "making text from a template, for example for an email", "util.Calendar": "dates and times", "util.ArrayList": "a list", "util.HashMap": "a list of values by name", "util.Locale": "a language and country", "util.UUIDUtils": "new unique IDs", "util.Collection": "a list", "util.SortedMap": "a sorted list of values by name", "util.SeekableIterator": "a list of records that has to be closed when you're done", "value.Money": "an amount with its currency", "web.Resource": "the site's texts, by key", "web.URLUtils": "addresses of the site's pages", "web.CSRFProtection": "the token that keeps out forged forms", "web.Cookie": "a cookie", "web.FormElement": "a form" };
  const apiOf = (id) => { const name = String(id).replace(/\//g, ".").replace(/^dw\./, ""); return { name: "dw." + name, says: API[name] || "", url: /^[\w.]+$/.test(name) ? "https://developer.salesforce.com/docs/commerce/b2c-commerce/references/b2c-script-api/dw." + name + ".html" : "" }; };

  /* ---------- for an AI ---------- */
  const fence = (s) => { let f = "```"; while (String(s).includes(f)) f += "`"; return f; };
  const block = (path, text) => { const f = fence(text), k = S.langOf(path); return path + "\n" + f + ({ html: "html", props: "properties" }[k] || k) + "\n" + String(text).replace(/^\ufeff/, "").replace(/\r\n/g, "\n").replace(/\n$/, "") + "\n" + f; };
  const place = (o) => ["This is code of a Salesforce B2C Commerce storefront (SFCC)" + (o.version ? ", code version " + o.version : "") + "."].concat(o.path && o.path.length ? ["The site looks for a file in its cartridges in this order, and the first one that has it counts: " + o.path.join(", ") + ". A file calls the next one with module.superModule."] : []);
  // One or more files to ask about. o: { version, path, files: [{ path, text, runs }], ask }.
  function forAI(o) {
    const out = place(o); const f = o.files[0], more = f && f.others ? f.others.filter((c) => c !== f.path.split("/")[0]) : []; if (more.length) out.push(f.path + " is also in: " + more.join(", ") + ".");
    return out.join("\n") + "\n\n" + (o.ask ? o.ask + "\n\n" : "") + o.files.map((f) => block(f.path, f.text)).join("\n\n") + "\n";
  }
  // What stands next to the files when they're saved to a folder.
  function guide(o) {
    return ["# About this folder", "", "A copy of the code in a Salesforce B2C Commerce Business Manager (BM), made with SFCC BM Companion.", "", "- Code version: " + o.version + (o.live ? " (active)" : ""), "- Copied: " + new Date(o.at).toISOString().slice(0, 16).replace("T", " ") + " UTC", ...(o.path.length ? ["- Site: " + o.site, "- Cartridge path, the first one that has a file counts: " + o.path.join(":")] : []), ...(o.older && o.older.length ? ["- From an earlier copy, so maybe not as BM has them now: " + o.older.join(", ")] : []), ...(o.left && o.left.length ? ["- Not copied: " + o.left.join(", ")] : []), "",
      "## How to read it", "", "- `cartridges/<cartridge>/cartridge/controllers/Cart.js` answers the addresses that begin with `Cart-`. `server.append`, `prepend` and `replace` change a route of the same file further down the path.", "- `require('*/cartridge/…')` goes through the cartridges in the order of the path, `~/` stays in the same one, and `module.superModule` is the same file in the next one.", "- `res.render('cart/cart')` is `templates/default/cart/cart.isml`, again the first one on the path.", "- `require('dw/…')` is BM's own script API; its code isn't here.", "", "## Good to know", "", "- Nothing you change here gets into BM. Work in your repository, and use this to see what's really there.", "- Copying again into the same folder only brings what changed, so `git diff` shows the difference between two copies.", ""].join("\n");
  }

  /* The notes and ticks as they're stored, { host: { notes, seen } }, after one change:
     { note } new or changed, { drop: id }, { tick: { pair, path, sig } } (sig: "" takes it
     away). Only that one thing, because another tab may have written something meanwhile. */
  const PAIRS = 15;
  function change(all, host, what) {
    const out = Object.assign({}, all), x = out[host] || {}, seen = Object.assign({}, x.seen && typeof x.seen === "object" ? x.seen : {}); let notes = Array.isArray(x.notes) ? x.notes : [];
    if (what.note) notes = notes.some((n) => n.id === what.note.id) ? notes.map((n) => n.id === what.note.id ? what.note : n) : notes.concat(what.note);
    if (what.drop) notes = notes.filter((n) => n.id !== what.drop);
    // The comparison that was looked at last stands last; only the last few are kept.
    if (what.tick) { const t = what.tick, l = Object.assign({}, seen[t.pair]); delete seen[t.pair]; if (t.sig) l[t.path] = t.sig; else delete l[t.path]; if (Object.keys(l).length) seen[t.pair] = l; const k = Object.keys(seen); k.slice(0, Math.max(0, k.length - PAIRS)).forEach((p) => delete seen[p]); }
    if (notes.length || Object.keys(seen).length) out[host] = { notes, seen }; else delete out[host]; return out;
  }

  L.review = { change, whereIs, strings, bundles, property, API, apiOf, tree, whatIs, pageOf, routeIn, chain, RULES, WHOLE, look, stat, patch, whole, print, follow, report, forAI, guide };
})(typeof window !== "undefined" ? window : globalThis);
