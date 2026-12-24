/* Product images: the part without a page. Turns BM's product records into
   what a contact sheet needs, and works on a product's image list the way BM's
   own image manager stores it. No side effects; tested by test/images.test.js.
   Exposes window.SFCCLABS.images. */
(function (root) {
  "use strict";
  const L = root.SFCCLABS = root.SFCCLABS || {};
  if (L.images) return;

  const text = (v) => String((v && typeof v === "object" ? v.default || Object.values(v).find((x) => typeof x === "string") : v) || "").replace(/\s+/g, " ").trim().slice(0, 200);
  const web = (u) => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x : null; } catch (e) { return null; } };

  /* ---------- the sheet ---------- */
  // The name under which the file belongs in the catalog: "images/large/a.jpg".
  const pathOf = (url) => { const s = url.replace(/[?#].*$/, "").replace(/^.*\/on\/demandware\.static\/.*?\/default\/(?:(?:dw[0-9a-f]{8}|v[0-9a-f]{8,})\/+)?/, ""); try { return decodeURIComponent(s); } catch (e) { return s; } };

  // The same file at an address of its own. BM ignores the version in it, but the
  // caches in front of it go by the address: for up to 30 days they give what they
  // have, also the scaled copies, however often the file is replaced. n: a number,
  // such as when it was changed.
  const dated = (url, n) => url.replace(/(\/on\/demandware\.static\/.*?\/default\/)(?:(?:dw[0-9a-f]{8}|v[0-9a-f]{8,})\/+)?/, (m, to) => to + "v" + n.toString(16).padStart(40, "0") + "/");

  // One image of BM's API. file: as it was uploaded, from this BM when it's
  // kept here. small: BM's scaled copy.
  function shot(i, view, origin) {
    const abs = i && web(i.abs_url), dis = i && web(i.dis_base_url);
    if (!abs) return null;
    const here = !!origin && abs.pathname.startsWith("/on/demandware.static/"), file = here ? origin + abs.pathname : abs.href;
    return { view, file, here, path: pathOf(file), small: dis ? dis.href + (dis.search ? "&" : "?") + "sw=320&q=80" : file };
  }
  // -> { id, name, n, views: { large: 3, … }, shots, file, small, path }, or
  // null for a variant: it shows its master's images unless it has its own.
  // n: the most images in one view type. shots: every file once for each view.
  function product(h, origin) {
    if (!h || !h.id || h.type && h.type.variant) return null;
    const views = {}, shots = [];
    (h.image_groups || []).forEach((g) => {
      const list = (g.images || []).filter((i) => i && (i.abs_url || i.path));
      if (!list.length || !g.view_type) return;
      views[g.view_type] = Math.max(views[g.view_type] || 0, list.length);
      list.forEach((i) => { const s = shot(i, g.view_type, origin); if (s && !shots.some((x) => x.view === s.view && x.path === s.path)) shots.push(s); });
    });
    const first = shots[0] || shot(h.image, "", origin);
    return { id: String(h.id), name: text(h.name) || String(h.id), views, shots, n: Math.max(first ? 1 : 0, ...Object.values(views)),
      file: first ? first.file : "", path: first ? first.path : "", small: first ? first.small : "" };
  }

  // Which files were there not long ago: { <address>: when }, without what's old.
  const recent = (kept, now) => Object.fromEntries(Object.entries(kept || {}).filter(([, at]) => typeof at === "number" && at <= now && now - at < 30 * 60e3));

  const viewTypes = (list) => [...new Set(list.flatMap((p) => Object.keys(p.views)))].sort();
  // what: "none" no image, "gone" an image whose file isn't there, "one" a
  // single image, "all". view: only look at this view type.
  function pick(list, what, view, gone, q) {
    const words = String(q || "").toLowerCase().split(/\s+/).filter(Boolean);
    return list.filter((p) => {
      const n = view ? p.views[view] || 0 : p.n;
      if (what === "none" ? n : what === "gone" ? !gone.has(p.id) : what === "one" ? n !== 1 : false) return false;
      if (!words.length) return true;
      const t = (p.id + " " + p.name).toLowerCase();
      return words.every((w) => t.includes(w));
    });
  }
  // How many other products here show the same file.
  const usedBy = (list, path, id) => list.filter((p) => p.id !== id && p.shots.some((s) => s.path === path)).length;
  // Where this view type's files usually are, for a product that has none yet.
  function usualFolder(list, view) {
    const n = new Map();
    list.forEach((p) => p.shots.forEach((s) => { if (s.here && s.view === view) { const d = folderOf(s.path); n.set(d, (n.get(d) || 0) + 1); } }));
    return [...n].sort((a, b) => b[1] - a[1]).map((x) => x[0])[0] || "";
  }

  // The view type that most products have images in.
  function usualView(list) {
    const n = new Map(); list.forEach((p) => Object.keys(p.views).forEach((v) => n.set(v, (n.get(v) || 0) + 1)));
    return [...n].sort((a, b) => b[1] - a[1]).map((x) => x[0])[0] || "";
  }
  // Which product a file is for. Its folder's name says so, as in our own ZIPs,
  // or the longest product ID that stands in its name as words of its own:
  // "7010001_front.jpg". An ID of one or two signs has to be the whole name, and
  // IDs that only differ in their signs (A-1, A_1) are left to the user.
  const wordsOf = (s) => String(s).toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  function matcher(list) {
    const by = new Map(); let most = 1;
    list.forEach((p) => { const w = wordsOf(p.id), k = w.join(" "); if (!k) return; by.set(k, by.has(k) ? null : p); most = Math.max(most, w.length); });
    return (path) => {
      const dirs = String(path).split("/"), name = wordsOf(dirs.pop().replace(/\.\w+$/, ""));
      for (const d of dirs.reverse()) { const p = by.get(wordsOf(d).join(" ")); if (p) return p; }
      let best = "";
      for (let n = Math.min(most, name.length); n; n--) for (let i = 0; i + n <= name.length; i++) { const k = name.slice(i, i + n).join(" "); if (k.length > best.length && by.get(k) && (k.length > 2 || n === name.length)) best = k; }
      return best ? by.get(best) : null;
    };
  }

  /* ---------- BM's image manager ---------- */
  // A string as it stands in a script: 'https:\/\/bm\x2eexample\/…'
  const plain = (s) => s.replace(/\\(?:x([0-9a-f]{2})|u([0-9a-f]{4})|([\s\S]))/gi, (m, x, u, c) => x || u ? String.fromCharCode(parseInt(x || u, 16)) : c === "n" ? "\n" : c === "t" ? "\t" : c === "r" ? "\r" : c);
  // BM answers like a script, not like JSON: { success: true, result: … }.
  // -> the object, or null.
  function answer(t) {
    t = String(t);
    try { return JSON.parse(t); } catch (e) {}
    const str = (s) => JSON.stringify(plain(s.slice(1, -1)));
    try { return JSON.parse(t.replace(/"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|[A-Za-z_$][\w$]*(?=\s*:)/g, (m) => /^["']/.test(m) ? str(m) : JSON.stringify(m))); } catch (e) { return null; }
  }
  // BM's product page says where its image manager reads and saves. The
  // addresses carry a security token: use them, never keep them.
  function manager(html, origin) {
    const get = (key) => { const m = new RegExp("\\b" + key + "[\"']?\\s*[:=]\\s*([\"'])((?:\\\\[\\s\\S]|(?!\\1)[^\\\\\\n])*)\\1").exec(html); return m ? plain(m[2]) : ""; };
    const here = (key, screen) => { try { const u = new URL(get(key), origin); return u.origin === origin && u.pathname.endsWith("/ViewImageManager-" + screen) ? u.href : ""; } catch (e) { return ""; } };
    const m = { spec: here("imageSpecURL", "ProductImageSpecificationJSON"), save: here("updateImageSpecURL", "UpdateProductImageSpecificationJSON"), upload: here("uploadUrl", "UploadFilesJSON"), folders: here("folderURL", "BrowseJSON"),
      base: "", write: /\bwritePermission["']?\s*[:=]\s*["']?true\b/.test(html) };
    // No such path: the catalog's images are kept on another server.
    try { const u = new URL(get("internalPreviewPath"), origin); if (u.origin === origin && u.pathname.startsWith("/on/demandware.static/")) m.base = u.origin + u.pathname; } catch (e) {}
    return m.spec ? m : null;
  }
  // The levels that have images of their own: the product, then its variation
  // values ("Red"). -> [{ name, views: [{ id, text, children: [image] }] }]
  function levels(spec) {
    const out = [];
    (function walk(list, names) {
      (list || []).forEach((n) => {
        if (!n || typeof n !== "object") return;
        const here = n.nodeType === "master" ? names : names.concat(text(n.text) || String(n.valueId || n.id || ""));
        if (Array.isArray(n.views)) out.push({ name: here.join(" / "), views: n.views.map((v) => { if (v && !Array.isArray(v.children)) v.children = []; return v; }) });
        walk(n.children, here);
      });
    })(spec && spec.children, []);
    return out;
  }
  // Only what we know how to send back.
  const isSpec = (s) => !!s && typeof s === "object" && Array.isArray(s.children) && levels(s).length > 0 && levels(s).every((l) => l.views.every((v) => v && v.id && v.children.every((i) => i && typeof i.path === "string")));
  const image = (path) => ({ path, alt: {}, title: {}, nodeType: "image" });
  const layout = (spec) => levels(spec).map((l) => [l.name, l.views.map((v) => [v.id, v.children.map((i) => [i.path, i.alt || {}, i.title || {}])])]);
  const sameLayout = (a, b) => JSON.stringify(layout(a)) === JSON.stringify(layout(b));

  /* ---------- files ---------- */
  function folderOf(path) { return path.split("/").slice(0, -1).join("/"); }
  const nameOf = (path) => path.split("/").pop();
  const join = (folder, name) => (folder ? folder + "/" : "") + name;
  const TYPES = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif" };
  const typeOf = (name) => ({ jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif" })[String((/\.(\w+)$/.exec(name) || [])[1]).toLowerCase()] || "";
  // A name that survives a URL: no spaces, accents or signs. The ending says
  // what the file is.
  function fileName(name, type) {
    const dot = name.lastIndexOf("."), stem = (dot > 0 ? name.slice(0, dot) : name).normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^\w.-]+/g, "_").replace(/^[_.-]+|[_.-]+$/g, "").slice(0, 100) || "image";
    const was = dot > 0 ? name.slice(dot + 1).toLowerCase().replace(/[^\w]/g, "") : "";
    return stem + "." + (TYPES[type] && typeOf(name) !== type ? TYPES[type] : was || "jpg");
  }
  // "a.jpg" -> "a-2.jpg", as long as taken(name) says so.
  async function freeName(name, taken) {
    const dot = name.lastIndexOf("."), stem = name.slice(0, dot).replace(/-\d{1,2}$/, ""), end = name.slice(dot);
    let out = name;
    for (let n = 2; n < 100 && await taken(out); n++) out = stem + "-" + n + end;
    return out;
  }
  const size = (n) => n < 1000 ? n + " B" : n < 1e6 ? Math.round(n / 1000) + " KB" : (n / 1e6).toFixed(n < 1e7 ? 1 : 0) + " MB";

  /* ---------- editing ---------- */
  // The part of a picture that isn't background: the colour of its corners, or
  // nothing at all. data: RGBA. -> { x, y, w, h }, the whole when it's all one.
  function trimBox(data, w, h, slack) {
    const max = slack || 12, bg = [[0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1]].map(([x, y]) => { const i = (y * w + x) * 4; return [data[i], data[i + 1], data[i + 2], data[i + 3]]; });
    const isBg = (i) => bg.some((b) => data[i + 3] < 8 && b[3] < 8 || Math.abs(data[i] - b[0]) <= max && Math.abs(data[i + 1] - b[1]) <= max && Math.abs(data[i + 2] - b[2]) <= max && Math.abs(data[i + 3] - b[3]) <= max);
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!isBg((y * w + x) * 4)) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    return x1 < 0 ? { x: 0, y: 0, w, h } : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
  }
  // What comes out: the cut-out, on a square if asked, with a margin (0.05 is
  // 5 % of the longest side, all round), no longer than max.
  function outcome(cut, square, max, margin) {
    const m = margin || 0, side = Math.max(cut.w, cut.h), pad = 2 * side * m / (1 - 2 * m), W = (square ? side : cut.w) + pad, H = (square ? side : cut.h) + pad, k = max && Math.max(W, H) > max ? max / Math.max(W, H) : 1;
    const px = (v) => Math.max(1, Math.round(v * k)), w = px(W), h = px(H), dw = px(cut.w), dh = px(cut.h);
    return { w, h, dx: Math.round((w - dw) / 2), dy: Math.round((h - dh) / 2), dw, dh };
  }
  // Drag a side, a corner ("nw", "e") or the whole ("move") of a cut-out by
  // dx, dy; ratio 0 is free. It stays inside W × H.
  function dragCut(c, how, dx, dy, W, H, ratio) {
    const min = Math.min(16, W, H), lim = (v, a, b) => Math.max(a, Math.min(b, v));
    if (how === "move") return { x: lim(c.x + dx, 0, W - c.w), y: lim(c.y + dy, 0, H - c.h), w: c.w, h: c.h };
    const left = how.includes("w"), up = how.includes("n");
    let l = c.x, t = c.y, r = c.x + c.w, b = c.y + c.h;
    if (left) l = lim(l + dx, 0, r - min);
    if (how.includes("e")) r = lim(r + dx, l + min, W);
    if (up) t = lim(t + dy, 0, b - min);
    if (how.includes("s")) b = lim(b + dy, t + min, H);
    if (ratio) {
      let w = r - l, h = b - t;
      if (how === "n" || how === "s") w = h * ratio; else h = w / ratio;
      const k = Math.min(1, (left ? r : W - l) / w, (up ? b : H - t) / h); w *= k; h *= k;
      if (left) l = r - w; else r = l + w;
      if (up) t = b - h; else b = t + h;
    }
    return { x: l, y: t, w: r - l, h: b - t };
  }
  // The largest cut-out of this shape inside another one, in its middle.
  function shapeCut(c, ratio) {
    if (!ratio) return c;
    const w = Math.min(c.w, c.h * ratio), h = w / ratio;
    return { x: c.x + (c.w - w) / 2, y: c.y + (c.h - h) / 2, w, h };
  }

  /* ---------- a ZIP, uncompressed: pictures already are ---------- */
  let table = null;
  function crc32(bytes) {
    if (!table) table = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) c = table[(c ^ bytes[i]) & 255] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }
  // files: [{ name, bytes }], or [{ name, blob, crc }] so that a large one doesn't
  // have to stay in memory -> parts for a Blob.
  function zip(files, when) {
    const d = when || new Date(), time = d.getHours() << 11 | d.getMinutes() << 5 | d.getSeconds() >> 1, date = (d.getFullYear() - 1980) << 9 | (d.getMonth() + 1) << 5 | d.getDate();
    const enc = new TextEncoder(), parts = [], dir = []; let at = 0, dirSize = 0;
    const bytes = (list) => { const b = new DataView(new ArrayBuffer(list.reduce((n, x) => n + x[0], 0))); let o = 0; list.forEach(([n, v]) => { if (n === 2) b.setUint16(o, v, true); else b.setUint32(o, v, true); o += n; }); return new Uint8Array(b.buffer); };
    files.forEach((f) => {
      const name = enc.encode(f.name), n = f.blob ? f.blob.size : f.bytes.length;
      const same = [[2, 20], [2, 0x800], [2, 0], [2, time], [2, date], [4, f.blob ? f.crc : crc32(f.bytes)], [4, n], [4, n], [2, name.length], [2, 0]];
      dir.push(bytes([[4, 0x02014b50], [2, 20], ...same, [2, 0], [2, 0], [2, 0], [4, 0], [4, at]]), name); dirSize += 46 + name.length;
      parts.push(bytes([[4, 0x04034b50], ...same]), name, f.blob || f.bytes); at += 30 + name.length + n;
    });
    return [...parts, ...dir, bytes([[4, 0x06054b50], [2, 0], [2, 0], [2, files.length], [2, files.length], [4, dirSize], [4, at], [2, 0]])];
  }

  /* The list of products, small enough to keep in the browser's memory. Their
     addresses are nearly all the same but for the path: each kind of address is
     written once, and a shot says which kind it is and its path. */
  function pack(list) {
    const kinds = [], known = new Map();
    const around = (url, path) => { const i = path ? url.indexOf(path) : -1; return i < 0 ? null : [url.slice(0, i), url.slice(i + path.length)]; };
    const one = (view, here, path, file, small) => {
      const a = around(file, path), b = around(small, path);
      if (!a || !b) return [view, here, path, file, small];
      const k = JSON.stringify([view, here, ...a, ...b]);
      if (!known.has(k)) { known.set(k, kinds.length); kinds.push([view, here, ...a, ...b]); }
      return [known.get(k), path];
    };
    return { kinds, rows: list.map((p) => [p.id, p.name, p.n, p.views, p.shots.map((s) => one(s.view, s.here, s.path, s.file, s.small)), p.shots.length || !p.file ? 0 : one("", false, p.path, p.file, p.small)]) };
  }
  function unpack(o) {
    const one = (x) => { if (x.length > 2) return { view: x[0], here: x[1], path: x[2], file: x[3], small: x[4] }; const k = o.kinds[x[0]]; return { view: k[0], here: k[1], path: x[1], file: k[2] + x[1] + k[3], small: k[4] + x[1] + k[5] }; };
    return o.rows.map(([id, name, n, views, shots, alone]) => { const l = shots.map(one), f = l[0] || (alone ? one(alone) : { file: "", path: "", small: "" }); return { id, name, views, shots: l, n, file: f.file, path: f.path, small: f.small }; });
  }

  L.images = { pack, unpack, answer, dated, product, recent, viewTypes, pick, usedBy, usualFolder, usualView, matcher, manager, levels, isSpec, image, sameLayout, folderOf, nameOf, join, typeOf, fileName, freeName, size, trimBox, outcome, dragCut, shapeCut, crc32, zip };
})(typeof window !== "undefined" ? window : globalThis);
