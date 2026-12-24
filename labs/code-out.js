/* Tools › Code: taking the code along, for an editor or for an AI agent that reads
   files. Two ways, both from the reader's own click: into a folder on this
   computer, or as one ZIP file.

   Into the same folder again, only what changed is written, and what's gone from
   BM goes there too, so that git shows the difference. What was written is in the
   file .sfcc-code.json next to it. Files that aren't in that list are never
   touched. */
(function () {
  "use strict";
  const L = window.SFCCLABS;
  if (!L || !L.source || !L.review || L.codeOut) return;
  const R = L.review, LIST = ".sfcc-code.json", said = (text) => Object.assign(new Error(text), { said: text });
  // o: { version, live, at, site, path, files, carts, built, text(cart, rel), step(done, of), signal }
  function pick(o) {
    const out = []; o.carts.forEach((c) => Object.keys(o.files[c] || {}).forEach((r) => { const m = o.files[c][r]; if (o.built ? !/(^|\/)node_modules\//.test(r) : L.source.keep.worth(r, m[0])) out.push({ cart: c, rel: r, size: m[0], at: m[1] }); }));
    return out;
  }
  const guide = (o, more) => R.guide({ version: o.version, live: o.live, at: o.at, site: o.site, path: o.path, older: more || [], left: Object.keys(o.files).filter((c) => !o.carts.includes(c) && !(more || []).includes(c)).concat(o.built ? [] : ["pictures and built files (cartridge/static)"]) });
  // Text as it was already read; anything else as it is.
  async function bytes(o, x) {
    if (L.source.keep.worth(x.rel, x.size)) { const t = await o.text(x.cart, x.rel); if (!t.includes("\ufffd")) return new TextEncoder().encode(t); }
    return new Uint8Array(await (await L.dav.blob("Cartridges/" + o.version + "/" + x.cart + "/" + x.rel, o.signal)).arrayBuffer());
  }
  // -> { lost: couldn't be read, failed: couldn't be written }, by their names.
  async function each(o, list, fn) {
    const next = list.values(), lost = [], failed = []; let done = 0, bad = null;
    await Promise.all([1, 2, 3, 4].map(async () => {
      for (const x of next) {
        if (bad || o.signal && o.signal.aborted) return; const p = x.cart + "/" + x.rel; let b = null;
        try { b = await bytes(o, x); } catch (e) { if (e.status && e.status !== 401) lost.push(p); else bad = bad || e; }
        // One name that Windows doesn't take is no reason to stop; a full disk is.
        if (b) try { await fn(x, b); } catch (e) { failed.push(p); if (e.name === "QuotaExceededError") bad = bad || said("There's no room left on the disk."); else if (failed.length > 10) bad = bad || said("The browser couldn't write to this folder: " + p + " and others."); }
        done++; if (o.step) o.step(done, list.length);
      }
    }));
    if (bad) throw bad; if (o.signal && o.signal.aborted) throw said("Stopped."); return { lost, failed };
  }

  async function zip(o) {
    const list = pick(o), out = []; if (!list.length) throw said("There's nothing to save.");
    const { lost } = await each(o, list, (x, b) => { out.push({ name: "cartridges/" + x.cart + "/" + x.rel, bytes: b }); });
    out.sort((a, b) => a.name < b.name ? -1 : 1); out.unshift({ name: "ABOUT.md", bytes: new TextEncoder().encode(guide(o)) });
    return { blob: new Blob(L.images.zip(out), { type: "application/zip" }), n: out.length - 1, lost };
  }

  const canFolder = () => typeof window.showDirectoryPicker === "function";
  const read = async (dir, name) => { try { return await (await (await dir.getFileHandle(name)).getFile()).text(); } catch (e) { return null; } };
  const listIn = async (dir) => { try { const j = JSON.parse(await read(dir, LIST)); return j && j.files && typeof j.files === "object" ? j.files : null; } catch (e) { return null; } };
  const empty = async (dir) => { for await (const k of dir.keys()) if (k) return false; return true; };
  const write = async (dir, path, data) => { const p = path.split("/"), name = p.pop(); let d = dir; for (const x of p) d = await d.getDirectoryHandle(x, { create: true }); const w = await (await d.getFileHandle(name, { create: true })).createWritable(); await w.write(data); await w.close(); };
  const remove = async (dir, path) => { const p = path.split("/"), name = p.pop(); let d = dir; try { for (const x of p) d = await d.getDirectoryHandle(x); await d.removeEntry(name); } catch (e) {} };
  /* Asks for a folder and writes the files there. A folder with something else in
     it gets a folder of ours inside. -> { name, written, kept, gone, lost } */
  async function folder(o) {
    let dir; try { dir = await window.showDirectoryPicker({ id: "sfcc-code", mode: "readwrite" }); } catch (e) { if (e.name === "AbortError") return null; throw said("The browser didn't let us write there."); }
    let had = await listIn(dir), name = dir.name;
    if (!had && !await empty(dir)) { dir = await dir.getDirectoryHandle("sfcc-code", { create: true }); name += "/sfcc-code"; had = await listIn(dir); if (!had && !await empty(dir)) throw said("The folder “" + name + "” has other files in it. Choose an empty one."); }
    had = had || {}; const list = pick(o), files = {}, todo = []; if (!list.length) throw said("There's nothing to save.");
    list.forEach((x) => { const p = x.cart + "/" + x.rel, h = had[p]; if (h && h[0] === x.size && h[1] === x.at) files[p] = h; else todo.push(x); });
    // What BM still has, but wasn't chosen this time, stays as it is. Only what's gone from BM goes here too.
    const now = new Set(list.map((x) => x.cart + "/" + x.rel)), other = Object.keys(had).filter((p) => !now.has(p)), there = (p) => { const i = p.indexOf("/"), c = o.files[p.slice(0, i)]; return !!c && Object.prototype.hasOwnProperty.call(c, p.slice(i + 1)); }, stay = other.filter(there), gone = other.filter((p) => !there(p)), more = [...new Set(stay.map((p) => p.split("/")[0]))].filter((c) => !o.carts.includes(c));
    // The list is there before the first file, so that a copy that's stopped goes on from there next time. [-1, 0]: not as BM has it now.
    const left = (rest) => { const l = Object.assign({}, files); stay.concat(rest || []).forEach((p) => { l[p] = had[p]; }); todo.forEach((x) => { const p = x.cart + "/" + x.rel; if (!l[p]) l[p] = [-1, 0]; }); return write(dir, LIST, JSON.stringify({ version: o.version, files: l })); }, cant = () => { throw said("The browser couldn't write to this folder."); };
    await left(gone).catch(cant); let r; try { r = await each(o, todo, async (x, b) => { const p = x.cart + "/" + x.rel; await write(dir, "cartridges/" + p, b); files[p] = [x.size, x.at]; }); } catch (e) { await left(gone).catch(() => {}); throw e; }
    for (const p of gone) if (!/(^|\/)\.\.(\/|$)/.test(p)) await remove(dir, "cartridges/" + p);
    await write(dir, "ABOUT.md", guide(o, more)).catch(cant); await left().catch(cant);
    return { name, written: todo.length - r.lost.length - r.failed.length, kept: list.length - todo.length, gone: gone.length, older: more, lost: r.lost, failed: r.failed };
  }
  L.codeOut = { pick, zip, folder, canFolder };
})();
