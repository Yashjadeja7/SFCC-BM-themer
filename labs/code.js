/* Tools › Code: the site's code, to read, search and review, like in an editor.
   BM itself only has a list of versions and a line of text with the cartridges.

     Files     the folders of every cartridge, in the order of the site's path, and
               the files in tabs: colours, what's in the file, what it uses, where
               a name comes from, and which cartridge's file runs.
     Search    in all files at once, or who uses a file.
     Page      which code answers a page, such as Cart-Show, step by step.
     Changes   another version, an earlier copy or another BM: what's different, to
               go through with ticks and notes.
     Check     cartridges that are missing, hooks and job steps whose script isn't
               there, controllers that lose routes, and mistakes in the code itself.

   Opened with Alt+Shift+S, from the popup, the search or an error in the Logs. It
   changes nothing in BM. Reading is in labs/source.js, the rows of code in
   labs/code-view.js, saving to a folder in labs/code-out.js, and the thinking in
   labs/code-lib.js, syntax-lib.js and review-lib.js. Notes and ticks are kept in
   chrome.storage.local ("sfccCodeReview"). */
(function () {
  "use strict";
  const L = window.SFCCLABS, E = window.SFCCTHEMER;
  if (!L || !L.register || !L.source || !L.codeView || !L.review) return;
  const C = L.code, S = L.syntax, R = L.review, Src = L.source, NOTES = "sfccCodeReview", MANY = 120, PICTURE = /\.(png|jpe?g|gif|webp|avif|ico|woff2?|ttf|eot|otf|mp4|pdf|zip|jar|swf|gz)$/i;
  const h = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const many = (n, one, more) => n.toLocaleString("en") + " " + (n === 1 ? one : more || one + "s");
  const said = (text) => Object.assign(new Error(text), { said: text });
  const ICONS = { lens: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14z|M20 20l-4-4", x: "M6 6l12 12|M18 6L6 18", back: "M15 5l-7 7 7 7", next: "M9 5l7 7-7 7", down: "M5 9l7 7 7-7", up: "M5 15l7-7 7 7", files: "M4 5h6l2 2.5h8V19H4z", search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14z|M20 20l-4-4", page: "M5 4h14v16H5z|M5 9h14|M9 13h6|M9 16h4", changes: "M12 4v8|M8 8h8|M8 18h8", check: "M5 12.5l4.5 4.5L19 7", panel: "M4 5h16v14H4z|M15 5v14", split: "M4 5h16v14H4z|M12 5v14", wrap: "M4 6h16|M4 12h13a3 3 0 0 1 0 6h-4|M15 15l-3 3 3 3|M4 18h4", again: "M20 11a8 8 0 1 0-2 6|M20 5v6h-6", save: "M12 4v11|M7.5 11l4.5 4.5L16.5 11|M5 20h14", note: "M5 5h14v10H10l-5 4z" };
  const icon = (name) => { const NS = "http://www.w3.org/2000/svg", s = document.createElementNS(NS, "svg"); s.setAttribute("class", "i"); s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true"); ICONS[name].split("|").forEach((d) => { const p = document.createElementNS(NS, "path"); p.setAttribute("d", d); s.append(p); }); return s; };
  const button = (t, fn, cls, tip) => { const b = h("button", "btn" + (cls ? " " + cls : ""), t); b.type = "button"; if (tip) { b.title = tip; if (!t) b.setAttribute("aria-label", tip); } b.addEventListener("click", () => fn(b)); return b; };
  const tool = (name, tip, fn, on) => { const b = button("", fn, "only flat", tip); b.append(icon(name)); if (on !== undefined) b.setAttribute("aria-pressed", String(!!on)); return b; };
  const link = (t, fn, cls) => { const b = h("button", "cd-link" + (cls ? " " + cls : ""), t); b.type = "button"; b.addEventListener("click", fn); return b; };
  const para = (cls, ...parts) => { const p = h("p", cls); p.append(...parts.filter((x) => x != null && x !== "")); return p; };
  const field = (tip, more) => { const i = Object.assign(h("input"), { type: "text", spellcheck: false, autocomplete: "off", maxLength: 300 }, more); i.setAttribute("aria-label", tip); return i; };

  // Colours of the code: [light, dark], made readable on the theme's background.
  const INKS = { k: ["#7a3e9d", "#c792ea"], v: ["#a2470f", "#f0a070"], s: ["#1c6e3d", "#9ccc8f"], n: ["#8f5600", "#e5b567"], c: ["#66707a", "#8a939d"], f: ["#0b5cad", "#7fb4ee"], t: ["#97304f", "#ef9a9a"], a: ["#6f5200", "#d9c27a"], r: ["#b3261e", "#f39c91"] };
  const BADGE = { js: "JS", html: "<>", json: "{}", css: "#", props: "T" };

  const STYLE = `
    .cd { position: absolute; inset: 0; pointer-events: auto; background: var(--bg0); color: var(--fg); display: grid; grid-template: auto minmax(0, 1fr) auto / minmax(0, 1fr); font-size: 13px; line-height: 18px; --ok: #1a7f37; } .dark .cd { --ok: #57b26b; }
    .cd [hidden] { display: none !important; }
    .cd svg.i { width: 17px; height: 17px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; flex: none; }
    .cd button, .cd textarea { font: inherit; }
    .cd .btn { display: inline-flex; align-items: center; gap: 6px; height: 32px; box-sizing: border-box; padding: 0 11px; border-radius: 7px; white-space: nowrap; }
    .cd .btn.only { width: 30px; height: 30px; padding: 0; justify-content: center; } .cd .btn.small { height: 28px; padding: 0 9px; }
    .cd .flat { border-color: transparent; background: transparent; } .cd .flat:hover:not(:disabled) { background: var(--bg2); } .cd .flat[aria-pressed=true] { background: var(--tint); color: var(--fg); }
    .cd-link { border: 0; background: none; padding: 0; color: var(--acc); cursor: pointer; text-align: left; overflow-wrap: anywhere; } .cd-link:hover { text-decoration: underline; } .cd-link.bad { color: var(--bad); }
    .cd-mono { font: 12.5px/18px Consolas, ui-monospace, Menlo, "DejaVu Sans Mono", monospace; }

    .cd-top { display: flex; align-items: center; gap: 10px; min-height: 52px; padding: 0 12px 0 20px; background: var(--bg); border-bottom: 1px solid var(--line); }
    .cd-top h2 { margin: 0; font-size: 18px; line-height: 24px; font-weight: 600; letter-spacing: -.01em; white-space: nowrap; }
    .cd-top select { height: 32px; border-radius: 8px; max-width: 260px; }
    .cd-go { position: relative; flex: 0 1 440px; min-width: 120px; margin: 0 auto; } .cd-go > svg { position: absolute; left: 10px; top: 8px; color: var(--mut); }
    .cd-go > input { width: 100%; box-sizing: border-box; height: 33px; padding: 0 60px 0 35px; border-radius: 8px; background: var(--bg0); text-overflow: ellipsis; } .cd-go > kbd { position: absolute; right: 10px; top: 8px; font: 11px/17px system-ui, "Segoe UI", sans-serif; color: var(--mut); }
    .cd-hits { position: absolute; top: 37px; left: -40px; right: -40px; z-index: 30; max-height: min(460px, 70vh); overflow: auto; background: var(--bg); border: 1px solid var(--line); border-radius: 10px; box-shadow: var(--shadow); padding: 5px; }
    .cd-hits button { display: flex; gap: 10px; align-items: baseline; width: 100%; border: 0; background: none; color: inherit; text-align: left; padding: 6px 9px; border-radius: 6px; cursor: pointer; } .cd-hits button.on, .cd-hits button:hover { background: var(--tint); }
    .cd-hits b { font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .cd-hits small { font-size: 12px; color: var(--mut); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; flex: 1; text-align: right; } .cd-hits p { margin: 0; padding: 7px 9px; color: var(--mut); }
    .cd-say { color: var(--mut); min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .cd-say.bad { color: var(--warn); }

    .cd-mid { display: grid; min-height: 0; grid-template-columns: 62px var(--side, 330px) 5px minmax(0, 1fr); }
    .cd-rail { display: flex; flex-direction: column; background: var(--bg); border-right: 1px solid var(--line); padding-top: 6px; }
    .cd-rail button { display: flex; flex-direction: column; align-items: center; gap: 3px; border: 0; background: none; color: var(--mut); padding: 9px 0 8px; font-size: 11px; line-height: 14px; cursor: pointer; position: relative; } .cd-rail svg.i { width: 20px; height: 20px; }
    .cd-rail button:hover { color: var(--fg); } .cd-rail button[aria-pressed=true] { color: var(--fg); background: var(--tint); } .cd-rail button:focus-visible { outline-offset: -2px; } .cd-rail i { position: absolute; top: 5px; right: 9px; min-width: 15px; padding: 0 3px; box-sizing: border-box; border-radius: 8px; background: var(--bad); color: var(--bg); font: 600 10px/15px system-ui, sans-serif; text-align: center; } .cd-rail i.new { background: var(--acc); color: var(--on); }
    .cd-side { display: flex; flex-direction: column; min-width: 0; min-height: 0; } .cd-list { flex: 1; min-height: 0; overflow: auto; overscroll-behavior: contain; scrollbar-width: thin; outline: none; padding-bottom: 20px; }
    .cd-grip { cursor: col-resize; border-right: 1px solid var(--line); touch-action: none; } .cd-grip:hover, .cd-grip:focus-visible { background: var(--acc); outline: none; }
    .cd-head { flex: none; padding: 12px 14px 10px; display: grid; gap: 8px; border-bottom: 1px solid var(--line); } .cd-head h3 { margin: 0; font-size: 13.5px; line-height: 19px; font-weight: 600; } .cd-head p { margin: 0; color: var(--mut); }
    .cd-head select, .cd-head input[type=text] { width: 100%; box-sizing: border-box; height: 32px; border-radius: 7px; } .cd-line { display: flex; align-items: center; gap: 6px; min-width: 0; } .cd-line > .grow { flex: 1; min-width: 0; }
    .cd-chips { display: flex; flex-wrap: wrap; gap: 2px; margin: 0 -7px; } .cd-chips button { border: 0; background: none; color: var(--mut); padding: 3px 8px; border-radius: 6px; cursor: pointer; } .cd-chips button:hover { color: var(--fg); background: var(--bg2); } .cd-chips button[aria-pressed=true] { color: var(--fg); background: var(--bg2); font-weight: 600; } .cd-chips b { font-weight: 400; margin-left: 4px; font-variant-numeric: tabular-nums; }
    .cd-opt { min-width: 28px; height: 28px; padding: 0 5px; border: 1px solid transparent; border-radius: 6px; background: none; color: var(--mut); cursor: pointer; } .cd-opt:hover { background: var(--bg2); } .cd-opt[aria-pressed=true] { color: var(--fg); background: var(--tint); border-color: var(--acc); }
    .cd-tick { display: inline-flex; align-items: center; gap: 7px; cursor: pointer; } .cd input[type=checkbox] { margin: 0; accent-color: var(--acc); flex: none; }
    .cd-bar { height: 4px; border-radius: 2px; background: var(--line); overflow: hidden; } .cd-bar > i { display: block; height: 100%; background: var(--acc); transition: width .2s; } .cd-bar.ok > i { background: var(--ok); }

    .cd-r { display: flex; align-items: center; gap: 6px; width: 100%; box-sizing: border-box; min-height: 25px; border: 0; background: none; color: inherit; text-align: left; padding: 2px 12px 2px calc(12px + var(--d, 0) * 13px); cursor: pointer; white-space: nowrap; }
    .cd-r:hover { background: var(--bg2); } .cd-r[aria-current=true] { background: var(--tint); } .cd-r:focus-visible { outline: 2px solid var(--acc); outline-offset: -2px; }
    .cd-r svg.i { width: 13px; height: 13px; color: var(--mut); transition: transform .12s; } .cd-r[aria-expanded=true] > svg.i { transform: rotate(90deg); }
    .cd-r b { font-weight: 400; overflow: hidden; text-overflow: ellipsis; } .cd-r.root b { font-weight: 600; } .cd-r small { font-size: 11.5px; color: var(--mut); overflow: hidden; text-overflow: ellipsis; margin-left: auto; padding-left: 8px; flex: 0 1 auto; } .cd-r .no { color: var(--mut); font-variant-numeric: tabular-nums; }
    .cd-r > u { flex: none; width: 19px; text-align: center; text-decoration: none; font: 600 10.5px/16px Consolas, ui-monospace, monospace; } .cd-r.dim b { color: var(--mut); }
    .cd-r.tall { flex-wrap: wrap; padding-top: 5px; padding-bottom: 6px; row-gap: 0; } .cd-r .sub { flex-basis: 100%; font-size: 12px; line-height: 17px; color: var(--mut); overflow: hidden; text-overflow: ellipsis; }
    .cd-sect { padding: 12px 14px 4px; color: var(--mut); font-size: 12px; font-weight: 600; overflow-wrap: anywhere; } .cd-sect.line { border-top: 1px solid var(--line); margin-top: 8px; }
    .cd-none { color: var(--mut); padding: 16px 14px; max-width: 64ch; } .cd-none h3 { margin: 0 0 6px; color: var(--fg); font-size: 15px; line-height: 21px; font-weight: 600; } .cd-none p { margin: 0 0 10px; }
    .cd-hit { display: block; width: 100%; border: 0; background: none; color: inherit; text-align: left; padding: 1px 12px 1px 32px; cursor: pointer; overflow: hidden; text-overflow: ellipsis; white-space: pre; } .cd-hit:hover { background: var(--bg2); } .cd-hit i { font-style: normal; color: var(--mut); margin-right: 9px; } .cd-hit mark { color: inherit; background: color-mix(in srgb, #e0a100 42%, transparent); border-radius: 2px; }
    .cd-n { font-variant-numeric: tabular-nums; } .cd-n .p { color: var(--ok); } .cd-n .m { color: var(--bad); margin-left: 5px; } .cd-dot { flex: none; width: 7px; height: 7px; border-radius: 50%; background: var(--warn); }

    .cd-main { display: flex; flex-direction: column; min-width: 0; min-height: 0; background: var(--bg); }
    .cd-tabs { flex: none; display: flex; min-height: 34px; background: var(--bg0); border-bottom: 1px solid var(--line); overflow: auto hidden; scrollbar-width: none; }
    .cd-tab { display: flex; align-items: center; flex: none; max-width: 240px; border-right: 1px solid var(--line); border-top: 2px solid transparent; color: var(--mut); } .cd-tab.on { background: var(--bg); color: var(--fg); border-top-color: var(--acc); margin-bottom: -1px; }
    .cd-tab > button:first-child { border: 0; background: none; color: inherit; padding: 6px 2px 7px 12px; cursor: pointer; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .cd-tab.soft > button:first-child { font-style: italic; } .cd-tab .x { padding: 3px; margin: 0 5px 0 3px; display: flex; } .cd-tab .x svg.i { width: 12px; height: 12px; }
    .cd-bread { flex: none; display: flex; align-items: center; gap: 4px; min-height: 38px; padding: 0 8px 0 14px; border-bottom: 1px solid var(--line); } .cd-crumb { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--mut); } .cd-crumb b { color: var(--fg); font-weight: 600; } .cd-crumb em { font-style: normal; color: var(--fg); } .cd-crumb .cd-link { color: inherit; }
    .cd-lay { flex: none; display: flex; flex-wrap: wrap; align-items: center; gap: 0 16px; padding: 0 14px; border-bottom: 1px solid var(--line); } .cd-lay button { border: 0; border-bottom: 2px solid transparent; background: none; color: var(--mut); padding: 6px 0 6px; cursor: pointer; } .cd-lay button:hover { color: var(--fg); } .cd-lay button[aria-pressed=true] { color: var(--fg); font-weight: 600; border-bottom-color: var(--acc); } .cd-lay small { font-size: 12px; font-weight: 400; margin-left: 5px; color: var(--ok); } .cd-lay .cd-link { margin-left: auto; color: var(--acc); }
    .cd-info { flex: none; padding: 7px 14px 8px; border-bottom: 1px solid var(--line); color: var(--mut); max-height: 26%; overflow: auto; scrollbar-width: thin; } .cd-info p { margin: 0; } .cd-info p + p { margin-top: 2px; } .cd-info .bad { color: var(--bad); }
    .cd-page { flex: 1; min-height: 0; display: flex; position: relative; } .cd-find { position: absolute; top: 8px; right: 28px; font: 13px/18px system-ui, "Segoe UI", sans-serif; z-index: 5; display: flex; align-items: center; gap: 3px; padding: 5px 6px; background: var(--bg); border: 1px solid var(--line); border-radius: 9px; box-shadow: var(--shadow); } .cd-find input { width: 210px; height: 28px; box-sizing: border-box; } .cd-find span { min-width: 62px; text-align: center; color: var(--mut); font-size: 12px; }
    .cd-about { flex: none; width: 270px; border-left: 1px solid var(--line); overflow: auto; scrollbar-width: thin; padding-bottom: 24px; background: var(--bg); } .cd-about .cd-sect { padding-top: 14px; } .cd-about p { margin: 0; padding: 2px 14px; overflow-wrap: anywhere; } .cd-about .cd-r { padding-left: calc(14px + var(--d, 0) * 12px); }
    .cd-home { flex: 1; overflow: auto; padding: 34px max(40px, calc(100% - 720px)) 40px 40px; } .cd-home h3 { margin: 0 0 4px; font-size: 20px; line-height: 27px; font-weight: 600; letter-spacing: -.01em; } .cd-home > p { margin: 0 0 22px; color: var(--mut); max-width: 62ch; }
    .cd-home > .cd-news { margin: -8px 0 20px; padding: 9px 13px; border-left: 3px solid var(--acc); background: var(--bg0); color: var(--fg); } .cd-home h4 { margin: 24px 0 4px; font-size: 13px; line-height: 18px; font-weight: 600; } .cd-home .cd-r { padding-left: 6px; border-radius: 6px; } .cd-ways { border-top: 1px solid var(--line); } .cd-ways button { display: flex; align-items: center; gap: 13px; width: 100%; border: 0; border-bottom: 1px solid var(--line); background: none; color: inherit; text-align: left; padding: 11px 6px; cursor: pointer; } .cd-ways button:hover { background: var(--bg2); } .cd-ways svg.i { width: 20px; height: 20px; color: var(--acc); } .cd-ways b { display: block; font-weight: 600; } .cd-ways span span { color: var(--mut); }
    .cd-keys { display: grid; grid-template-columns: max-content 1fr; gap: 4px 16px; margin: 6px 0 0; color: var(--mut); } .cd-keys kbd { font: 12px/18px system-ui, "Segoe UI", sans-serif; color: var(--fg); }

    .cd-under { position: sticky; left: 0; box-sizing: border-box; width: min(720px, 100%); margin: 4px 0 6px; padding: 7px 12px 8px 14px; border-left: 3px solid var(--acc); background: var(--bg0); font: 13px/18px system-ui, "Segoe UI", sans-serif; white-space: normal; } .cd-under.look { border-left-color: var(--warn); } .cd-under p { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; } .cd-under b { font-weight: 600; } .cd-under.look p + p { color: var(--mut); } .cd-under .cd-line { margin-top: 5px; gap: 14px; }
    .cd-under textarea { width: 100%; box-sizing: border-box; min-height: 62px; resize: vertical; padding: 7px 9px; color: var(--fg); background: var(--bg); border: 1px solid var(--line); border-radius: 7px; }
    .cd-card { position: absolute; z-index: 40; max-width: 460px; min-width: 200px; box-sizing: border-box; padding: 9px 13px 10px; background: var(--bg); border: 1px solid var(--line); border-radius: 9px; box-shadow: var(--shadow); } .cd-card h4 { margin: 0; font-size: 13px; line-height: 18px; font-weight: 600; overflow-wrap: anywhere; } .cd-card p { margin: 3px 0 0; overflow-wrap: anywhere; } .cd-card .mut { color: var(--mut); } .cd-card pre { margin: 6px 0 0; max-height: 116px; overflow: auto; scrollbar-width: thin; white-space: pre-wrap; } .cd-card .cd-line { margin-top: 7px; gap: 14px; }
    .cd-menu { position: absolute; z-index: 40; right: 0; top: 36px; width: 330px; padding: 5px; background: var(--bg); border: 1px solid var(--line); border-radius: 10px; box-shadow: var(--shadow); } .cd-menu button { display: block; width: 100%; border: 0; background: none; color: inherit; text-align: left; padding: 7px 10px 8px; border-radius: 6px; cursor: pointer; } .cd-menu button:hover:not(:disabled), .cd-menu button:focus-visible { background: var(--tint); } .cd-menu button:disabled { opacity: .5; cursor: default; } .cd-menu b { display: block; font-weight: 500; } .cd-menu small { display: block; font-size: 12px; line-height: 17px; color: var(--mut); }
    .cd-ask { position: absolute; inset: 0; z-index: 50; display: grid; place-items: center; background: rgba(0,0,0,.4); } .cd-ask > div { width: min(480px, calc(100% - 40px)); box-sizing: border-box; padding: 20px 22px 18px; background: var(--bg); border-radius: 12px; box-shadow: var(--shadow); display: grid; gap: 12px; } .cd-ask h3 { margin: 0; font-size: 16px; line-height: 22px; } .cd-ask p { margin: 0; color: var(--mut); } .cd-ask .bad { color: var(--bad); } .cd-ask .cd-line { gap: 8px; } .cd-ask .end { justify-content: flex-end; }

    .cd-foot { display: flex; align-items: center; gap: 2px; min-height: 28px; padding: 0 14px 0 20px; background: var(--bg); border-top: 1px solid var(--line); color: var(--mut); font-size: 12px; overflow: auto hidden; scrollbar-width: none; } .cd-foot > span { white-space: nowrap; margin-right: 6px; } .cd-foot > .end { margin: 0 0 0 auto; padding-left: 20px; } .cd-foot svg.i { width: 11px; height: 11px; opacity: .7; }
    .cd-foot button:not(.cd-link) { border: 0; background: none; color: var(--fg); padding: 2px 6px; border-radius: 5px; cursor: pointer; white-space: nowrap; } .cd-foot button:not(.cd-link):hover { background: var(--bg2); } .cd-foot button.gone { color: var(--bad); text-decoration: line-through; } .cd-foot input { width: min(480px, 40vw); height: 23px; box-sizing: border-box; margin-right: 8px; }

    .cd-step { display: grid; grid-template-columns: 24px minmax(0, 1fr); padding: 0 14px 0 10px; } .cd-step > i { position: relative; display: grid; justify-items: center; font: 600 11px/20px system-ui, sans-serif; } .cd-step > i::before { content: attr(data-n); width: 20px; height: 20px; border-radius: 50%; text-align: center; background: var(--bg2); color: var(--fg); z-index: 1; } .cd-step.main > i::before { background: var(--acc); color: var(--on); } .cd-step:not(.last) > i::after { content: ""; position: absolute; top: 10px; bottom: -2px; width: 1px; background: var(--line); }
    .cd-step > div { padding: 0 0 14px 7px; min-width: 0; } .cd-step p { margin: 1px 0 0; color: var(--mut); overflow-wrap: anywhere; } .cd-step b { font-weight: 600; } .cd-step.off b { color: var(--mut); }
    .cd-f { padding: 9px 14px 10px; border-top: 1px solid var(--line); } .cd-f h4 { margin: 0; font-size: 13px; line-height: 18px; font-weight: 600; overflow-wrap: anywhere; } .cd-f.bad h4 { color: var(--bad); } .cd-f.warn h4 { color: var(--warn); } .cd-f p { margin: 2px 0 0; overflow-wrap: anywhere; color: var(--mut); } .cd-f ul { margin: 4px 0 0; padding: 0; list-style: none; } .cd-f li { padding: 1px 0; }
    @media (max-width: 1000px) { .cd-go > kbd, .cd-top .cd-say { display: none; } .cd-about { position: absolute; right: 0; top: 0; bottom: 0; z-index: 4; box-shadow: var(--shadow); } }
    @media (max-width: 760px) { .cd-mid { grid-template: auto 42% minmax(0, 1fr) / minmax(0, 1fr); } .cd-rail { flex-direction: row; border-right: 0; border-bottom: 1px solid var(--line); padding: 0; } .cd-rail button { flex: 1; } .cd-grip { display: none; } .cd-side { border-bottom: 1px solid var(--line); } .cd-top { flex-wrap: wrap; padding: 8px 12px; } .cd-go { order: 5; flex: 1 0 100%; } .cd-hits { left: 0; right: 0; } }
    @media (prefers-reduced-motion: reduce) { .cd * { transition: none !important; } }
  ` + L.codeView.css;

  L.register({
    id: "code",
    frames: "top",
    start(ctx) {
      const VIEWS = [["files", "Files"], ["search", "Search"], ["page", "Page"], ["changes", "Changes"], ["check", "Check"]];
      let box = null, style = null, els = {}, back = null, frame = 0, me = 0, site = "", word = "", wordTimer = 0;
      let vers = null, version = "", files = null, path = [], all = [], byRel = new Map(), readAt = 0, reading = false, problem = "", typing = false;
      let view = "files", tabs = [], cur = null, now = null, trail = [], ahead = [], recent = [], only = "all", shown = 300; const opened = new Set();
      let P = Object.assign({}, ctx.state && ctx.state.code), notes = [], seen = {}, writing = null;
      const F = { open: false, q: "", cased: false, word: false, re: false, n: 0, of: 0 };
      const Q = { q: "", cased: false, word: false, re: false, scope: "path", built: false, uses: null, list: [], n: 0, more: false, bad: "", ask: null, ctl: null, done: 0, of: 0, lost: 0, did: false };
      const G = { q: "", p: null, res: null, names: null, bad: "", busy: false };
      const X = { other: "", others: [], side: null, cmp: null, items: null, bad: "", built: false, busy: false, done: 0, todo: 0, copies: [] };
      const K = { ctl: null, done: 0, of: 0, ask: 0, at: 0, id: "", bad: "", bytes: 0, n: 0, news: null };
      const H = { list: null, n: null, busy: false, bad: "", code: null, ctl: null, done: 0, of: 0, ask: 0 };
      // In a narrow window "About this file" would lie over the code: there it opens only when it's asked for.
      const slim = matchMedia("(max-width: 1000px)"), aboutOn = () => slim.matches ? aboutOver : P.about !== false; let aboutOver = false; slim.addEventListener("change", () => { if (box) paint(); }, { signal: ctx.signal });
      const pref = (patch) => { P = Object.assign({}, P, patch); ctx.setState({ code: P }); }, keeping = () => !!(P.keep && P.keep[ctx.host]);
      const nameOf = (host) => { const d = ctx.settings && ctx.settings.domains && ctx.settings.domains[host]; return d && d.label || host.split(".")[0]; };
      const why = (e, what) => e.said || (e.status === 401 ? "BM says you're signed out." : e.status === 403 || e.status === 404 ? "BM doesn't let you read " + what + "." : "Couldn't read " + what + ".");
      const ago = (t) => L.relText(t, Date.now()), when = (t) => new Date(t).toLocaleString("en-GB", { day: "numeric", month: "short", year: new Date(t).getFullYear() === new Date().getFullYear() ? undefined : "numeric", hour: "2-digit", minute: "2-digit" });
      const label = (v) => v.id + (v.active ? ", active" : ""), chosen = () => vers && vers.list.find((v) => v.id === version);
      const meta = (c, rel, of) => { const x = (of || files || {})[c]; return x && x[rel] || null; };
      const paint = () => { if (!frame) frame = requestAnimationFrame(() => { frame = 0; draw(); }); };
      const flash = (t) => { word = t; clearTimeout(wordTimer); wordTimer = setTimeout(() => { word = ""; paint(); }, 4500); paint(); };
      const clip = async (t, what, late) => { try { await navigator.clipboard.writeText(t); flash(what || "Copied"); } catch (e) { flash(late || "The browser didn't let us copy"); } };

      /* ---------- reading ---------- */
      async function read(id, again) {
        const mine = ++me; [Q.ctl, K.ctl, H.ctl].forEach((c) => c && c.abort()); Q.ctl = H.ctl = null; calm(); reading = true; problem = ""; paint();
        try {
          if (!vers || again) vers = await Src.versions(again); if (mine !== me || !box) return;
          if (!vers.list.length) throw said("There's no code version on this BM.");
          const was = version; version = id || version || vers.list[0].id; if (!vers.list.some((v) => v.id === version)) version = vers.list[0].id;
          if (was !== version) { files = null; paint(); }
          els.version.replaceChildren(...vers.list.map((v) => { const o = h("option", "", label(v)); o.value = v.id; return o; })); els.version.value = version; els.version.hidden = false;
          const [f, p] = await Promise.all([Src.filesOf(version, again), Src.pathOf(site)]); if (mine !== me || !box) return;
          files = f.files; readAt = f.at; warmth = null; usePath(p);
          if (vers.sure && version === vers.list[0].id) Src.share(version, f);
          tabs = tabs.filter((t) => t.kind === "file" && meta(t.cart, t.rel)); if (cur && !tabs.includes(cur)) cur = tabs[tabs.length - 1] || null; if (cur && !cur.line && now && now.view && now.t === cur) cur.top = now.view.body.scrollTop;
          Object.assign(K, { ctl: null, ask: 0, bad: "" }); if (keeping()) copyNow();
        } catch (e) { if (mine !== me || !box) return; problem = why(e, "the code"); }
        reading = false; paint(); if (files) enter();
      }
      // What was being looked at belongs to another list of files now: it stops, and nothing waits for it.
      const calm = () => { Object.assign(X, { run: null, busy: false, weighing: false, inside: 0, insideAsk: 0, todo: 0 }); Object.assign(H, { run: null, busy: false }); Object.assign(G, { run: null, busy: false }); };
      // Without the site's path: all cartridges, and nobody can say which one runs.
      const carts = () => path.length ? path : C.anywhere(files || {}), within = () => path.length ? "No cartridge on the path has" : "No cartridge has", having = (rel) => { const x = byRel.get(rel); return x ? path.length ? x.on : x.off : []; };
      function usePath(l) {
        if (Q.ctl) { Q.ctl.abort(); Q.ctl = null; } if (H.ctl) { H.ctl.abort(); H.ctl = null; } calm(); path = l; all = C.sorted(C.layers(files, path)); byRel = new Map(all.map((x) => [x.rel, x])); if (!opened.size && path[0]) opened.add(path[0] + "|").add(path[0] + "|cartridge");
        Object.assign(Q, { list: [], n: 0, did: false, ask: null, uses: null }); Object.assign(G, { res: null, names: null, bad: "" }); Object.assign(X, { side: null, cmp: null, items: null, bad: "" }); Object.assign(H, { list: null, bad: "", code: null, ask: 0 });
      }
      function enter() { if (!files) return; if (view === "changes" && !X.side && !X.busy) readOther(); if (view === "check") check(); if (view === "page" && G.p && G.p.controller && !G.res && !G.names && !G.busy && !G.bad) follow(G.p); }
      // The newest copy on this computer, so that BM isn't asked for what's there.
      let warmth = null; const warm = () => warmth = warmth || (keeping() ? Src.keep.last(version).then((l) => l && l.files, () => null) : Promise.resolve(null));
      const kept = (w, c, rel, m) => { const x = w && w[c] && w[c][rel]; return x && x[2] && x[0] === m[0] && x[1] === m[1] ? x[2] : ""; };
      async function textOf(c, rel) {
        const m = meta(c, rel), v = version; if (!m) throw said("This file isn't there any more.");
        if (!Src.hasText(v, c, rel, m[0], m[1])) { const id = kept(await warm(), c, rel, m); if (id) { const [t] = await Src.keep.read([id]).catch(() => [null]); if (typeof t === "string") return Src.putText(v, c, rel, m[0], m[1], t); } }
        return Src.textOf(v, c, rel, m[0], m[1]);
      }
      // Many files, one after the other: first what's here already, then from BM.
      const cold = async (list) => { const w = await warm(); return list.filter((x) => { const m = meta(x.cart, x.rel); return m && !Src.hasText(version, x.cart, x.rel, m[0], m[1]) && !kept(w, x.cart, x.rel, m); }); };
      async function readAll(list, each, signal, step) {
        const w = await warm(), v = version, lost = [], far = []; let group = [], done = 0, last = performance.now();
        const breathe = async () => { if (performance.now() - last > 30) { step(done); await new Promise((go) => setTimeout(go)); last = performance.now(); } };
        const drain = async () => { const g = group; group = []; if (!g.length) return; const t = await Src.keep.read(g.map((y) => y.id)).catch(() => []); for (let i = 0; i < g.length; i++) { const { x, m } = g[i]; if (typeof t[i] !== "string") { far.push(x); continue; } Src.putText(v, x.cart, x.rel, m[0], m[1], t[i]); each(x, t[i]); done++; await breathe(); if (signal.aborted) return; } };
        for (const x of list) { if (signal.aborted) return lost; const m = meta(x.cart, x.rel), id = kept(w, x.cart, x.rel, m); if (Src.hasText(v, x.cart, x.rel, m[0], m[1])) { each(x, await Src.textOf(v, x.cart, x.rel, m[0], m[1])); done++; await breathe(); } else if (id) { group.push({ x, m, id }); if (group.length >= 60) await drain(); } else far.push(x); }
        await drain(); const next = far.values();
        await Promise.all([1, 2, 3, 4, 5].map(async () => { for (const x of next) { if (signal.aborted) return; const m = meta(x.cart, x.rel); try { const t = await Src.textOf(v, x.cart, x.rel, m[0], m[1]); if (signal.aborted) return; each(x, t); } catch (e) { if (e.status === 401) throw e; lost.push(x); } step(++done); } }));
        return lost;
      }
      // What people wrote: no pictures, nothing that's built.
      const scopeOf = (scope, built) => { const carts = scope === "path" ? path.concat("modules") : scope === "all" ? Object.keys(files) : [scope], out = []; carts.forEach((cart) => Object.keys(files[cart] || {}).forEach((rel) => { if (S.isText(rel) && files[cart][rel][0] <= Src.BIG && !/\.min\.|(^|\/)node_modules\//.test(rel) && (built || !/^cartridge\/(static|client)\/|^test\//.test(rel))) out.push({ cart, rel }); })); return out; };
      const weight = (list) => list.reduce((n, x) => n + meta(x.cart, x.rel)[0], 0);

      /* ---------- notes and ticks ---------- */
      const take = (x) => { x = x || {}; notes = Array.isArray(x.notes) ? x.notes : []; seen = x.seen && typeof x.seen === "object" ? x.seen : {}; };
      const loadNotes = () => new Promise((ok) => { try { chrome.storage.local.get(NOTES, (r) => { void chrome.runtime.lastError; take(r && r[NOTES] && r[NOTES][ctx.host]); ok(); }); } catch (e) { ok(); } });
      // One change goes into what's stored right now, one after the other: another tab writes there too.
      let turn = Promise.resolve();
      const change = (what) => { const host = ctx.host, bad = () => flash("The note couldn't be saved"); take(R.change({ [host]: { notes, seen } }, host, what)[host]); turn = turn.then(() => new Promise((ok) => { try { chrome.storage.local.get(NOTES, (r) => { if (chrome.runtime.lastError) { bad(); ok(); return; } chrome.storage.local.set({ [NOTES]: R.change(r && r[NOTES], host, what) }, () => { if (chrome.runtime.lastError) bad(); ok(); }); }); } catch (e) { bad(); ok(); } })); };
      const heard = (ch, area) => { if (area !== "local" || !ch[NOTES] || !box) return; const was = JSON.stringify(notes); take(ch[NOTES].newValue && ch[NOTES].newValue[ctx.host]); if (JSON.stringify(notes) !== was && now && now.view && now.map) { now.map.fresh(); now.view.redraw(); } paint(); };
      try { chrome.storage.onChanged.addListener(heard); } catch (e) {} const deaf = () => { try { chrome.storage.onChanged.removeListener(heard); } catch (e) {} };
      const placed = (p, text) => { const m = new Map(); notes.filter((n) => n.path === p).forEach((n) => { const l = R.follow(n, text) || 0; if (!m.has(l)) m.set(l, []); m.get(l).push(n); }); return m; };
      function noteBox(n, again) {
        const d = h("div", "cd-under"), l = h("div", "cd-line"); d.append(h("p", "", n.text)); l.append(link("Change", () => { writing = Object.assign({}, n); again(); }), link("Delete", () => { change({ drop: n.id }); again(); paint(); }), h("span", "mut", ago(n.at))); d.append(l); return d;
      }
      function writeBox(again) {
        const d = h("div", "cd-under"), t = h("textarea"), l = h("div", "cd-line"); t.value = writing.text; t.maxLength = 2000; t.placeholder = "Your note. It stays in this browser."; t.setAttribute("aria-label", "Note on line " + writing.line);
        const done = () => { const x = writing, text = t.value.trim(); writing = null; if (text) { change({ note: { id: x.id || Date.now().toString(36) + Math.random().toString(36).slice(2, 5), path: x.path, line: x.line, s: x.s, text, at: Date.now(), version } }); } again(); paint(); };
        t.addEventListener("input", () => { writing.text = t.value; }); t.addEventListener("keydown", (e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); done(); } else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); writing = null; again(); } });
        l.append(button("Save", done, "small primary"), button("Cancel", () => { writing = null; again(); }, "small flat")); d.append(t, l); setTimeout(() => { if (t.isConnected) t.focus(); }); return d;
      }
      // What stands below a line: notes, the note being written, what's worth a look.
      const below = (p, map, looks) => (row) => {
        const x = row.l !== undefined ? row.r : row, n = x && (row.is === "-" ? 0 : x.n || x.b); if (!n) return null; const out = [], again = () => { map.fresh(); if (now && now.view) now.view.redraw(); paint(); };
        (looks && looks.get(n) || []).forEach((y) => { const d = h("div", "cd-under look"); d.append(para("", h("b", "", y.what)), h("p", "", y.why)); out.push(d); });
        (map.get(n) || []).forEach((y) => { if (!writing || writing.id !== y.id) out.push(noteBox(y, again)); }); if (writing && writing.path === p && writing.line === n) out.push(writeBox(again)); return out;
      };
      const noteMap = (p, text) => { let m = placed(p, text); return { get: (n) => m.get(n), fresh: () => { m = placed(p, text); } }; };
      const startNote = (p) => (x) => { if (x.old || !x.line) return; writing = { path: p, line: x.line, s: String(x.s || "").trim().slice(0, 200), text: "", id: "" }; now.view.redraw(); };

      /* ---------- tabs, and back and forth ---------- */
      const place = () => cur ? { t: cur, line: now && now.view && now.t === cur ? now.view.top() : cur.line || 0 } : null;
      function go(t, line, how) {
        how = how || {}; const from = place(); if (from && !how.quiet && (from.t.id !== t.id || line)) { trail.push(from); if (trail.length > 80) trail.shift(); ahead = []; }
        const had = tabs.find((x) => x.id === t.id); hush();
        if (had) { if (had !== t && t.kind === "diff") Object.assign(had, t); t = had; if (!how.soft) t.soft = false; }
        else { t.soft = !!how.soft; const i = tabs.findIndex((x) => x.soft); if (t.soft && i >= 0) tabs[i] = t; else tabs.splice(cur && tabs.includes(cur) ? tabs.indexOf(cur) + 1 : tabs.length, 0, t); if (tabs.length > 24) tabs.splice(tabs.findIndex((x) => x !== t), 1); }
        t.line = line || 0; t.how = how.place || ""; t.find = how.find || null; t.fresh = true; if (t !== cur && !t.find) F.open = false; if (line || how.find) t.top = 0; cur = t; if (t.kind === "file") { recent = [t.cart + "/" + t.rel].concat(recent.filter((x) => x !== t.cart + "/" + t.rel)).slice(0, 12); reveal(t); } keepDesk(); paint();
      }
      const openFile = (cart, rel, line, how) => go({ id: "f|" + cart + "|" + rel, kind: "file", cart, rel }, line, how);
      function travel(by) { const a = by < 0 ? trail : ahead, b = by < 0 ? ahead : trail, x = a.pop(), from = place(); if (!x) return; if (from) b.push(from); go(x.t, x.line, { quiet: true, place: "top" }); }
      function shut(t) { const i = tabs.indexOf(t); if (i < 0) return; tabs.splice(i, 1); if (cur === t) { cur = tabs[Math.min(i, tabs.length - 1)] || null; if (cur) cur.fresh = true; } keepDesk(); paint(); }
      const reveal = (t) => { opened.add(t.cart + "|"); const p = t.rel.split("/"); for (let i = 1; i < p.length; i++) opened.add(t.cart + "|" + p.slice(0, i).join("/")); toSee = t.cart + "/" + t.rel; }; let toSee = "";
      // What was open, until the browser closes: BM loads a new page for most clicks.
      const keepDesk = () => L.mem.set(Src.memory("desk"), { view, tabs: tabs.filter((t) => t.kind === "file").slice(-12).map((t) => [t.cart, t.rel, !!t.soft]), cur: cur && cur.kind === "file" ? cur.cart + "/" + cur.rel : "", recent });
      async function lastDesk() { const d = await L.mem.get(Src.memory("desk")); if (!d || !Array.isArray(d.tabs) || tabs.length) return; if (VIEWS.some((x) => x[0] === d.view)) view = d.view; recent = Array.isArray(d.recent) ? d.recent : []; tabs = d.tabs.map(([cart, rel, soft]) => ({ id: "f|" + cart + "|" + rel, kind: "file", cart, rel, soft })); cur = tabs.find((t) => t.cart + "/" + t.rel === d.cur) || null; if (cur) reveal(cur); }

      /* ---------- searching in all files ---------- */
      async function search(force) {
        if (Q.ctl) Q.ctl.abort(); const ctl = Q.ctl = new AbortController(), s = Q.uses ? {} : S.seek(Q.q, Q), to = Q.uses;
        Object.assign(Q, { list: [], n: 0, more: false, ask: null, done: 0, of: 0, lost: 0, did: false, cut: false, bad: s.bad || "" }); if (!files || !to && !s.re) { Q.ctl = null; paint(); return; }
        if (!scopes().some((x) => x[0] === Q.scope)) Q.scope = path.length ? "path" : "all";
        const l = scopeOf(Q.scope, Q.built).filter((x) => !to || /\.(js|ds|isml|json)$/.test(x.rel)), far = await cold(l), all_ = carts(); if (Q.ctl !== ctl || !box) return;
        const wait = far.length > MANY && !force, list = wait ? l.filter((x) => !far.includes(x)) : l; if (wait) Q.ask = { n: far.length, bytes: weight(far) };
        Q.of = list.length; paint(); let count = 0;
        const each = (x, t) => {
          if (count > 5000) { Q.more = true; ctl.abort(); return; }
          const hits = to ? C.uses(files, all_, x.cart, x.rel, t).filter((u) => u.to.rel === to.rel && (u.to.cart === to.cart || all_.loose && !/^[~.]/.test(u.name) && !u.name.startsWith(u.to.cart + "/"))).map((u) => { const line = u.line || S.linesOf(t).findIndex((y) => y.includes("module.superModule")) + 1, y = S.linesOf(t)[line - 1] || ""; return { line, at: Math.max(0, y.indexOf(u.name)), len: u.name.length, s: y }; }) : S.hits(t, s.re, 200);
          if (hits.length) { count += hits.length; Q.list.push({ cart: x.cart, rel: x.rel, hits }); Q.n = count; paint(); }
        };
        try { Q.lost = (await readAll(list, each, ctl.signal, (n) => { if (Q.ctl === ctl) { Q.done = n; paint(); } })).length; } catch (e) { Q.bad = why(e, "the code"); }
        if (Q.ctl !== ctl) return; Q.ctl = null; Q.did = true; Q.cut = ctl.signal.aborted && !Q.more; const at = (x) => { const i = path.indexOf(x.cart); return i < 0 ? 999 : i; }; Q.list.sort((a, b) => at(a) - at(b) || (a.cart + "/" + a.rel < b.cart + "/" + b.rel ? -1 : 1)); paint();
      }
      const scopes = () => (path.length ? [["path", "The site's cartridges"]] : []).concat([["all", "All cartridges"]], path.concat(Object.keys(files || {}).filter((c) => !path.includes(c)).sort()).filter((c) => files && files[c]).map((c) => [c, "Only " + c]));
      const whoUses = (cart, rel) => { Q.uses = { cart, rel }; Q.scope = path.length ? "path" : "all"; toView("search"); search(); };
      const everywhere = (w) => { Object.assign(Q, { uses: null, q: w, word: true, cased: true, re: false }); toView("search"); search(); };

      /* ---------- which code answers a page ---------- */
      async function follow(p) {
        const run = {}; Object.assign(G, { run, p, res: null, names: null, bad: "", busy: true, q: p.controller + (p.route ? "-" + p.route : "") }); paint();
        try {
          const want = ("cartridge/controllers/" + p.controller + ".js").toLowerCase(), x = all.find((y) => y.rel.toLowerCase() === want && y.on.length) || all.find((y) => y.rel.toLowerCase() === want);
          if (!x) throw said((path.length ? "No cartridge on the path of " + site : "No cartridge") + " has a controller named " + p.controller + "." + (path.length ? "" : " Without the site's path this list is all there is to look in."));
          const on = x.on.length ? x.on : x.off, texts = await Promise.all(on.map(async (cart) => ({ cart, text: await textOf(cart, x.rel) }))), names = [...new Set(texts.flatMap((t) => C.routes(t.text).names))];
          texts.forEach((t) => S.outline(t.text, "js").forEach((o) => { if (o.kind === "route" && !names.includes(o.name)) names.push(o.name); })); names.sort();
          if (G.run !== run) return; const name = C.parts(x.rel)[0].replace(/\.js$/, ""); G.names = { controller: name, list: names }; if (!p.route) { G.busy = false; paint(); return; }
          const route = names.find((n) => n.toLowerCase() === p.route.toLowerCase()); if (!route) throw said(name + " has no route named " + p.route + ".");
          G.q = name + "-" + route; // Only the path says which cartridge comes first.
          const ch = path.length ? R.chain(texts, route) : { runs: [], base: null, never: [], cut: "", any: texts.flatMap((t) => R.routeIn(t.text, route).map((r) => Object.assign(r, { cart: t.cart }))) }, shows = [];
          for (const t of [...new Set((ch.any || ch.runs).flatMap((r) => r.render))]) { const to = C.template(files, carts(), t); if (to.missing) { shows.push({ name: t, missing: true }); continue; } const s = await textOf(to.cart, to.rel).catch(() => ""); shows.push({ name: t, to, on: having(to.rel), parts: S.outline(s, "html").filter((y) => y.kind === "part") }); }
          if (G.run !== run) return; G.res = { rel: x.rel, name: name + "-" + route, ch, shows, texts, on: x.on.length > 0 || !path.length };
        } catch (e) { if (G.run !== run) return; G.bad = why(e, "this controller"); }
        G.busy = false; paint();
      }
      async function pageForAI() { const r = G.res, out = r.texts.map((t) => ({ path: t.cart + "/" + r.rel, text: t.text })); for (const s of r.shows) if (s.to) out.push({ path: s.to.cart + "/" + s.to.rel, text: await textOf(s.to.cart, s.to.rel).catch(() => "") }); clip(R.forAI({ version, path, ask: "This is the code behind the page " + r.name + ", first the controller in each cartridge, then its templates. Explain in plain words what happens when a shopper opens it, step by step, and which cartridge does what.", files: out }), "Copied " + many(out.length, "file") + " for an AI"); }

      /* ---------- comparing ---------- */
      const pair = () => X.other + ">" + version;
      async function readOther(pick) {
        const mine = me, run = {}; if (pick) X.other = pick; Object.assign(X, { run, busy: true, side: null, cmp: null, items: null, bad: "", done: 0, todo: 0, weighing: false, inside: 0, insideAsk: 0 }); paint();
        if (!await listOthers(mine) || X.run !== run) return; if (!X.others.some((o) => o.k === X.other)) X.other = X.others.length ? X.others[0].k : ""; if (!X.other) { X.busy = false; paint(); return; }
        const o = X.others.find((x) => x.k === X.other), at = X.other;
        try {
          const id = at.slice(2), f = o.x ? await Src.filesThere(o.x) : o.c ? await Src.keep.files(id) : await Src.filesOf(id); if (X.run !== run || !box) return; if (!f) throw said("This copy isn't there any more.");
          X.side = { name: o.c ? o.t : o.x ? o.t : id, files: f.files, at: f.at, text: o.x ? null : o.c ? async (c, rel) => { const m = meta(c, rel, f.files); if (!m || !m[2]) throw said("The copy only has this file's name and size."); const [t] = await Src.keep.read([m[2]]); if (typeof t !== "string") throw said("The copy of this file is gone."); return t; } : (c, rel) => { const m = meta(c, rel, f.files); return Src.textOf(id, c, rel, m[0], m[1]); } };
          X.cmp = C.compare(f.files, files); listItems(); weigh();
        } catch (e) { if (X.run !== run || !box) return; X.bad = why(e, "that version"); }
        X.busy = false; paint();
      }
      // What there is to compare with: this BM's versions, copies, other BMs.
      async function listOthers(mine) {
        const [kept, there] = await Promise.all([Src.keep.all().catch(() => ({ copies: [], bytes: 0 })), Src.elsewhere()]); if (mine !== me || !box) return false;
        X.copies = kept.copies; K.bytes = kept.bytes; K.n = kept.copies.filter((c) => c.host === ctx.host).length;
        X.others = vers.list.filter((v) => v.id !== version).map((v) => ({ k: "v:" + v.id, t: label(v), g: "On this BM" }))
          .concat(kept.copies.filter((c) => c.host === ctx.host && c.id !== K.id).map((c) => ({ k: "c:" + c.id, t: c.version + ", as it was " + when(c.at), g: "Copies on this computer", c })), kept.copies.filter((c) => c.host !== ctx.host && ctx.settings.domains[c.host]).map((c) => ({ k: "c:" + c.id, t: nameOf(c.host) + ": " + c.version + ", " + when(c.at), g: "Copies of another BM", c })),
            there.filter((x) => !kept.copies.some((c) => c.host === x.host && c.version === x.version)).map((x) => ({ k: "h:" + x.host, t: nameOf(x.host) + ": " + x.version + " (names and sizes)", g: "Another BM", x }))); return true;
      }
      const isBuilt = (rel) => /^cartridge\/static\//.test(rel);
      function listItems() { const at = (c) => { const i = path.indexOf(c); return i < 0 ? 999 : i; }, had = new Map((X.items || []).map((x) => [x.path, x])); X.items = ["changed", "added", "gone"].flatMap((is) => X.cmp[is].map((x) => had.get(x.cart + "/" + x.rel) || { cart: x.cart, rel: x.rel, is, path: x.cart + "/" + x.rel, side: X.side, pair: pair(), stat: null, sig: "", looks: [] })).sort((a, b) => at(a.cart) - at(b.cart) || (a.path < b.path ? -1 : 1)); }
      const inList = () => (X.items || []).filter((x) => X.built || !isBuilt(x.rel));
      // Which version a file is compared with is written on it: a tab stays open when another one is chosen.
      const sideOf = (x) => x.side || X.side, readable = (x) => !!(sideOf(x) && sideOf(x).text) && S.isText(x.rel) && [meta(x.cart, x.rel), meta(x.cart, x.rel, sideOf(x).files)].every((m) => !m || m[0] <= Src.BIG);
      const bothOf = async (x) => { const side = sideOf(x); return Promise.all([x.is === "added" ? "" : side.text(x.cart, x.rel), x.is === "gone" ? "" : textOf(x.cart, x.rel)]); };
      const diffOf = (x, a, b) => x.is === "added" ? R.whole(b, "+") : x.is === "gone" ? R.whole(a, "-") : C.diff(a, b);
      async function sum(x) { if (x.sig) return; const [a, b] = await bothOf(x), d = diffOf(x, a, b); x.stat = d ? R.stat(d) : { lot: true }; x.patch = R.patch(x.path, a, b, x.is, d); x.sig = R.print(a) + "." + R.print(b); x.looks = x.is === "gone" ? [] : R.look(x.rel, b, d ? new Set(d.filter((y) => y.is === "+").map((y) => y.b)) : null); }
      async function weigh(force) {
        const side = X.side, todo = inList().filter((x) => readable(x) && !x.sig && !x.bad); X.todo = todo.length; if (todo.length > MANY && !force) { paint(); return false; }
        const run = {}; Object.assign(X, { done: 0, weighing: run }); const next = todo.values(), off = () => X.side !== side || X.weighing !== run || !box; paint();
        await Promise.all([1, 2, 3, 4].map(async () => { for (const x of next) { if (off()) return; try { await sum(x); } catch (e) { x.bad = why(e, "this file"); } X.done++; paint(); } }));
        if (off()) return false; X.weighing = false; X.todo = 0; paint(); return true;
      }
      function stopWeigh() { X.weighing = false; X.todo = inList().filter((x) => readable(x) && !x.sig && !x.bad).length; paint(); }
      // Files of the same size can still differ. Only reading them tells.
      const alike = () => X.cmp ? X.cmp.same.filter((x) => readable(x) && (X.built || !isBuilt(x.rel))) : [];
      async function lookInside(force) {
        const side = X.side, todo = alike(), next = todo.values(), found = [], done = new Set(), run = {}; if (todo.length > MANY && !force) { X.insideAsk = todo.length; paint(); return; } Object.assign(X, { inside: 1, insideAsk: 0, looking: run }); paint();
        await Promise.all([1, 2, 3, 4].map(async () => { for (const x of next) { if (X.side !== side || X.looking !== run || !box) return; try { const [a, b] = await bothOf(Object.assign({ is: "changed" }, x)); if (S.linesOf(a).join("\n") !== S.linesOf(b).join("\n")) found.push(x); done.add(x); } catch (e) {} X.inside++; paint(); } }));
        if (X.side !== side || !box) return; X.cmp.changed.push(...found); X.cmp.same = X.cmp.same.filter((x) => !done.has(x)); X.inside = 0; if (X.looking === run && done.size < todo.length) flash(many(todo.length - done.size, "file") + " couldn't be read"); listItems(); weigh(); paint();
      }
      const isSeen = (x) => !!x.sig && !!seen[x.pair] && seen[x.pair][x.path] === x.sig;
      const tick = (x, on) => { change({ tick: { pair: x.pair, path: x.path, sig: on ? x.sig : "" } }); paint(); };
      const openItem = (x, how) => go({ id: "d|" + x.pair + "|" + x.path, kind: "diff", cart: x.cart, rel: x.rel, item: x, from: x.side.name, to: version, get: x.side.text && readable(x) ? () => bothOf(x) : null, is: x.is }, 0, how);
      const nextItem = (by) => { const l = inList(), i = l.indexOf(cur && cur.item), n = l[i + by]; if (n) openItem(n, { soft: true, quiet: true }); };
      // Without the numbers of lines when that would ask BM for too much.
      async function reviewText() { if (!X.weighing) await weigh(); if (!X.side || !X.items) return; clip(R.report({ from: X.side.name, to: version, files: inList().map((x) => ({ path: x.path, is: x.is, stat: x.stat && !x.stat.lot ? x.stat : null, seen: isSeen(x), notes: notes.filter((n) => n.path === x.path) })) }), "Copied the review"); }
      async function patchText() {
        const n = inList().filter((x) => readable(x) && !x.sig && !x.bad).length; if (n > MANY && !confirm(many(n, "file") + " have to be read from BM first, once for each version. That can take a few minutes. Read them?")) return;
        const t = Date.now(); if (!await weigh(true) || !X.side || !X.items) return; const l = inList(), out = l.filter((x) => x.patch), left = l.filter((x) => !x.patch);
        // After a long wait the browser may want another click before it copies.
        if (!out.length) flash("There's nothing in these files that a patch can hold"); else clip((left.length ? "Not in this patch, because only their line ends differ, they aren't text or they couldn't be read:\n" + left.map((x) => "  " + x.path).join("\n") + "\n\n" : "") + out.map((x) => x.patch).join(""), "Copied the changes of " + many(out.length, "file") + " as a patch" + (left.length ? ", without " + many(left.length, "other") : ""), Date.now() - t > 3000 ? "Everything is read. Press it once more to copy" : "");
      }

      /* ---------- copies on this computer ---------- */
      async function copyNow(force) {
        if (!keeping() || !files || K.ctl) return; const mine = me, last = await Src.keep.last(version).catch(() => null); if (mine !== me || !box || K.ctl) return;
        let n = 0; for (const c in files) for (const r in files[c]) { const m = files[c][r]; if (Src.keep.worth(r, m[0]) && !kept(last && last.files, c, r, m)) n++; }
        K.ask = 0; if (n > 300 && !force) { K.ask = n; paint(); return; }
        const ctl = K.ctl = new AbortController(), v = chosen(); Object.assign(K, { done: 0, of: n, bad: "" }); paint();
        try { const r = await Src.keep.copy({ version, live: v && v.at || 0, at: readAt, files, signal: ctl.signal, step: (d, of) => { K.done = d; K.of = of; paint(); } }); K.id = r.id; K.at = Date.now(); if (r.was && r.was.n) K.news = r.was; warmth = null; if (mine === me) { await listOthers(mine); if (view === "changes" && !X.busy && (!X.items || !X.others.some((o) => o.k === X.other))) readOther(); } } catch (e) { if (!ctl.signal.aborted) K.bad = why(e, "all files, so there's no new copy"); }
        if (K.ctl === ctl) K.ctl = null; paint();
      }
      function keep(on) { pref({ keep: Object.assign({}, P.keep, { [ctx.host]: on }) }); warmth = null; if (on) copyNow(true); else if (K.ctl) { K.ctl.abort(); K.ctl = null; } paint(); }

      /* ---------- checking ---------- */
      // -> [{ tone: "bad" | "warn" | "", t, p, at: [{ cart, rel, line, t }] }]
      async function check() {
        if (H.list || H.busy || !files) return;
        if (!path.length) { H.bad = site && site !== "Site" ? "BM didn't say which cartridges " + site + " uses, so there's nothing to check against. Paste the path at the bottom of this window: it's under Administration, Sites, Manage Sites, the site, Settings." : "Choose a site first, in the picker above BM's menu."; paint(); return; }
        const run = {}; Object.assign(H, { run, busy: true, bad: "" }); paint();
        const out = [], lost = [], t = C.troubles(files, path), r = C.toRead(files, path), at = (x, line) => ({ cart: x.cart, rel: x.rel, line, t: x.cart + "/" + x.rel });
        const get = (c, rel) => textOf(c, rel).then((s) => s.replace(/^\ufeff/, "")).catch(() => { lost.push(c + "/" + rel); return null; }), n = { hooks: 0, steps: 0, controllers: r.controllers.length };
        t.missing.forEach((c) => out.push({ tone: "bad", t: c + " is on the site's path, but not in this version", p: "BM skips it, so none of its files run. Upload it, or take it off the path under Administration, Sites, Manage Sites." }));
        t.letters.forEach((l) => out.push({ tone: "warn", t: "The same name, but not for BM: " + [...new Set(l.map((x) => C.parts(x.rel)[0]))].join(" and "), p: "The paths differ in upper and lower case, so none of these replaces another.", at: l.map((x) => at(x)) }));
        const scripts = async (list, name, kind) => Promise.all(list.map(async (x) => {
          if (x.to.missing) { out.push({ tone: "bad", t: "The " + kind + " " + name(x) + " has no script", p: "It names “" + x.script + "”, and that file isn't there.", at: [x.from] }); return; }
          const s = x.fn ? await get(x.to.cart, x.to.rel) : null;
          if (s !== null && !C.offers(s, x.fn)) out.push({ tone: "bad", t: "The " + kind + " " + name(x) + " calls a function that isn't there", p: "The script has no “" + x.fn + "”.", at: [at(x.to), x.from] });
        }));
        const notJson = (x) => out.push({ tone: "bad", t: x.rel.split("/").pop() + " of " + x.cart + " can't be read", p: "It isn't valid JSON, so BM ignores what's in it.", at: [at(x)] }), byHook = new Map();
        await Promise.all(r.config.map(async (x) => {
          const s = await get(x.cart, x.rel); if (s === null) return;
          if (x.rel === "steptypes.json") { const l = C.steps(files, path, x.cart, s); if (!l) return notJson(x); n.steps += l.length; return scripts(l.map((y) => Object.assign(y, { from: at(x) })), (y) => y.step || y.script, "job step"); }
          try { JSON.parse(s); } catch (e) { return notJson(x); }
          const f = C.hooksFile(files, x.cart, s); if (!f) return;
          if (f.missing) { out.push({ tone: "bad", t: "None of the hooks of " + x.cart + " run", p: "Its package.json names " + f.rel + ", and that file isn't there.", at: [at(x)] }); return; }
          const j = await get(f.cart, f.rel); if (j === null) return; const l = C.hooks(files, path, f.cart, f.rel, j); if (!l) return notJson(f);
          n.hooks += l.length; l.forEach((y) => { if (y.fn) byHook.set(y.hook, (byHook.get(y.hook) || new Set()).add(x.cart)); });
          return scripts(l.map((y) => Object.assign(y, { from: at(f) })), (y) => y.hook, "hook");
        }));
        // A controller that doesn't build on the one below it takes its routes away.
        await Promise.all(r.controllers.slice(0, 60).map(async (x) => {
          const l = await Promise.all(x.on.map(async (c) => { const s = await get(c, x.rel); return s === null ? null : Object.assign(C.routes(s), { cart: c }); })), stop = l.findIndex((y) => y && !y.extends); if (stop < 0 || stop === l.length - 1 || l.includes(null)) return;
          const has = new Set(l.slice(0, stop + 1).flatMap((y) => y.names)), gone = [...new Set(l.slice(stop + 1).flatMap((y) => y.names))].filter((y) => !has.has(y)); if (!gone.length) return; const name = C.parts(x.rel)[0].replace(/\.js$/, "");
          out.push({ tone: "warn", t: "The controller " + name + " of " + l[stop].cart + " takes away " + (gone.length === 1 ? "a route" : gone.length + " routes"), p: "It doesn't build on the one below it (server.extend(module.superModule)), so " + gone.slice(0, 8).map((y) => name + "-" + y).join(", ") + (gone.length > 8 ? " and " + (gone.length - 8) + " more" : "") + " can't be found.", at: l.slice(stop).map((y) => at({ cart: y.cart, rel: x.rel })) });
        }));
        if (H.run !== run || !box) return;
        const twice = [...byHook].filter(([, c]) => c.size > 1);
        if (twice.length) out.push({ tone: "", t: many(twice.length, "hook is", "hooks are") + " in more than one cartridge", p: "In the order of the path: " + twice.slice(0, 6).map(([k, c]) => k + " (" + [...c].sort((a, b) => path.indexOf(a) - path.indexOf(b)).join(", ") + ")").join("; ") + (twice.length > 6 ? " and " + (twice.length - 6) + " more" : "") + "." });
        if (t.spare.length) out.push({ tone: "", t: many(t.spare.length, "cartridge isn't", "cartridges aren't") + " on the path of " + site, p: t.spare.join(", ") + ". Another site, a job or BM itself may use " + (t.spare.length === 1 ? "it." : "them.") });
        if (lost.length) out.push({ tone: "warn", t: many(lost.length, "file") + " couldn't be read", p: "So this check isn't complete: " + lost.slice(0, 5).join(", ") + (lost.length > 5 ? " and " + (lost.length - 5) + " more" : "") + "." });
        const rank = { bad: 0, warn: 1, "": 2 }; out.sort((a, b) => rank[a.tone] - rank[b.tone]); H.list = out; H.n = n; H.busy = false; paint();
      }
      // The same rules as in a review, on everything the site uses.
      async function checkCode(force) {
        if (H.ctl) return; const list = scopeOf("path", false).filter((x) => x.cart !== "modules" && /\.(js|ds|isml|json)$/.test(x.rel)), far = await cold(list); if (far.length > MANY && !force) { H.ask = far.length; H.bytes = weight(far); paint(); return; }
        const ctl = H.ctl = new AbortController(), by = new Map(); Object.assign(H, { ask: 0, done: 0, of: list.length, code: null }); paint();
        try { H.lost = (await readAll(list, (x, t) => R.look(x.rel, t).forEach((y) => { if (!by.has(y.what)) by.set(y.what, { what: y.what, why: y.why, level: y.level, at: [] }); by.get(y.what).at.push({ cart: x.cart, rel: x.rel, line: y.line, t: x.cart + "/" + x.rel + ":" + y.line }); }), ctl.signal, (n) => { if (H.ctl === ctl) { H.done = n; paint(); } })).length; if (!ctl.signal.aborted) H.code = [...by.values()].sort((a, b) => b.level - a.level || a.at.length - b.at.length); } catch (e) { if (!ctl.signal.aborted) flash(why(e, "the code")); }
        if (H.ctl === ctl) H.ctl = null; paint();
      }

      /* ---------- drawing ---------- */
      let sideKey = "", headKey = "", tabKey = "", mainKey = "";
      const toView = (k) => { if (view !== k) shown = 300; view = k; enter(); keepDesk(); paint(); if (k === "search") setTimeout(() => { const i = els.head && els.head.querySelector("input[type=text]"); if (i && view === "search") { i.focus(); i.select(); } }); };
      function draw() {
        if (!box) return; const root = box.getRootNode(), inside = box.contains(root.activeElement), v = chosen(), late = files && C.newest(files);
        const say = word || (files && problem) || (problem ? "" : reading ? files ? "Reading again…" : "Reading the list of files…" : !files ? "" : !vers.sure ? "BM doesn't say which version is active" : (v && v.active && v.at ? "Went live " + ago(v.at) : v && !v.active ? "Not the active version" : "") + (late ? (v && (v.active && v.at || !v.active) ? ". " : "") + "Last upload " + ago(late.at) : ""));
        els.say.textContent = say; els.say.className = "cd-say" + (!word && (problem || vers && !vers.sure || v && vers.sure && !v.active) ? " bad" : ""); els.say.title = late && !word && !problem ? "Newest file: " + late.cart + "/" + late.rel + ", " + when(late.at) + ". Read " + ago(readAt) + "." : say;
        els.again.disabled = reading || !vers; els.take.disabled = !files; els.go.disabled = !files;
        els.rail.forEach((b) => { const k = b.dataset.k, bad = k === "check" && H.list ? H.list.filter((x) => x.tone === "bad").length : 0; b.setAttribute("aria-pressed", String(k === view)); const i = b.querySelector("i"), n = k === "changes" && K.news ? K.news.n : 0; if (i) i.remove(); if (bad || n) b.append(h("i", n ? "new" : "", (bad || n) > 99 ? "99+" : bad || n)); });
        side(); tabBar(); main(); foot();
        if (inside && !root.activeElement) els.list.focus({ preventScroll: true });
      }
      const none = (t, p, ...more) => { const d = h("div", "cd-none"); if (t) d.append(h("h3", "", t)); if (p) d.append(h("p", "", p)); d.append(...more); return d; };
      const chips = (list, on, fn) => { const d = h("div", "cd-chips"); list.forEach(([k, name, n]) => { if (n === 0 && k !== on) return; const b = h("button", "", name); b.type = "button"; b.setAttribute("aria-pressed", String(k === on)); if (n !== undefined) b.append(h("b", "", n.toLocaleString("en"))); b.addEventListener("click", () => fn(k)); d.append(b); }); return d; };
      const bar = (part, ok) => { const b = h("div", "cd-bar" + (ok ? " ok" : "")), i = h("i"); i.style.width = Math.round(Math.min(1, part || 0) * 100) + "%"; b.append(i); return b; };
      const rowOf = (key, depth, fn, cls) => { const b = h("button", "cd-r" + (cls ? " " + cls : "")); b.type = "button"; b.dataset.f = key; if (depth) b.style.setProperty("--d", depth); b.addEventListener("click", fn); return b; };
      const badge = (rel) => { const l = S.langOf(rel), u = h("u", "", /\.ds$/.test(rel) ? "DS" : BADGE[l] || "·"); u.style.color = { js: "var(--s-a)", html: "var(--s-t)", json: "var(--s-v)", css: "var(--s-f)", props: "var(--s-s)" }[l] || "var(--mut)"; return u; };
      const stands = (x, cart) => !x || !path.length || C.single(x.rel) ? "" : !x.on.includes(cart) ? "" : x.on.length < 2 ? "" : x.on[0] === cart ? "before " + x.on[1] : "after " + x.on[0];
      function fileRow(cart, rel, depth, more) {
        more = more || {}; const x = byRel.get(rel), s = stands(x, cart), b = rowOf(cart + "/" + rel, depth, () => openFile(cart, rel, 0, { soft: true }), (more.sub ? "tall " : "") + (s.startsWith("after") ? "dim" : ""));
        b.append(badge(rel), h("b", "", rel.split("/").pop())); const r = more.right !== undefined ? more.right : s; if (r) b.append(h("small", "", r)); if (more.sub) b.append(h("span", "sub", more.sub));
        b.title = cart + "/" + rel + (s.startsWith("before") ? "\nThis one runs: " + cart + " comes before " + x.on.slice(1).join(", ") + " on the path." : s ? "\nThe one in " + x.on[0] + " runs. This one only when it's called from there." : ""); b.addEventListener("dblclick", () => openFile(cart, rel)); return b;
      }

      // The panel at the left: a head that stays while somebody types, and a list.
      function side() {
        const p = PANELS[view], hk = view + "|" + !!files + "|" + (files && p.head ? p.headKey ? p.headKey() : "" : ""), lk = JSON.stringify([view, !!files, readAt, version, problem, reading && !files, shown, p.key ? p.key() : ""]);
        if (hk !== headKey) { const f = els.head.contains(els.head.getRootNode().activeElement); headKey = hk; els.head.replaceChildren(...(files && p.head ? p.head() : [])); els.head.hidden = !els.head.childNodes.length; if (f) { const e = els.head.querySelector("select, input, button"); if (e) e.focus(); } }
        if (lk !== sideKey) {
          const same = JSON.parse(sideKey || "[0]")[0] === view, top = els.list.scrollTop, on = els.list.getRootNode().activeElement, f = on && els.list.contains(on) && on.dataset ? on.dataset.f : ""; sideKey = lk;
          els.list.replaceChildren(...(files ? p.list() : [problem ? none("The code can't be shown", problem + (/doesn't let/.test(problem) ? " It needs access to the folder Cartridges over WebDAV, which an administrator can give your role." : ""), button("Try again", () => read(version, true))) : none("", "Reading the list of files. A big version takes a few seconds…")]));
          els.list.scrollTop = same ? top : 0; if (f) { const e = [...els.list.querySelectorAll("[data-f]")].find((x) => x.dataset.f === f); if (e) e.focus({ preventScroll: true }); }
        }
        const id = !cur ? "" : view === "changes" ? cur.item ? cur.item.path : "" : cur.cart + "/" + cur.rel; els.list.querySelectorAll(".cd-r[data-f]").forEach((r) => { const is = r.dataset.f === id; if (is !== (r.getAttribute("aria-current") === "true")) r.setAttribute("aria-current", String(is)); });
        if (toSee && view === "files") { const e = [...els.list.querySelectorAll("[data-f]")].find((x) => x.dataset.f === toSee); if (e) { const a = els.list.getBoundingClientRect(), b = e.getBoundingClientRect(); if (b.top < a.top || b.bottom > a.bottom) els.list.scrollTop += b.top - a.top - a.height / 3; } toSee = ""; }
      }
      const moreOf = (n, fn) => { const d = h("div", "cd-none"); d.append(many(n, "more", "more") + ". ", link("Show them", fn || (() => { shown += 500; paint(); }))); return d; };
      const PANELS = {
        files: {
          headKey: () => [only, path.length, all.length].join(),
          head: () => [chips([["all", "Folders"], ["over", "In several cartridges", path.length ? all.filter((x) => x.on.length > 1 && !C.single(x.rel)).length : 0], ["new", "Newest"]], only, (k) => { only = k; shown = 300; paint(); })],
          key: () => [only, path, only === "all" ? [...opened] : ""],
          list() {
            if (only === "over") { const l = all.filter((x) => x.on.length > 1 && !C.single(x.rel)); return [none("", "Files that more than one cartridge has. The first one on the path runs; the others only when it calls them.")].concat(l.slice(0, shown).map((x) => fileRow(x.on[0], x.rel, 0, { right: C.parts(x.rel)[1], sub: x.on.join("  ›  ") })), l.length > shown ? [moreOf(l.length - shown)] : []); }
            if (only === "new") { const l = []; for (const c in files) for (const r in files[c]) l.push([c, r, files[c][r][1]]); l.sort((a, b) => b[2] - a[2]); let day = ""; return l.slice(0, shown).flatMap(([c, r, at]) => { const d = when(at), f = fileRow(c, r, 0, { right: C.parts(r)[1], sub: c }); if (d === day) return [f]; day = d; return [h("div", "cd-sect", "Uploaded " + d + ", " + ago(at)), f]; }).concat(l.length > shown ? [moreOf(l.length - shown)] : []); }
            const out = [], off = Object.keys(files).filter((c) => !path.includes(c)).sort((a, b) => a.localeCompare(b)), twist = (b, key, on) => { b.setAttribute("aria-expanded", String(on)); b.prepend(icon("next")); };
            const folder = (cart, n, depth) => { n.dirs.forEach((d) => { const key = cart + "|" + d.path, on = opened.has(key), b = rowOf(key, depth, () => { if (on) opened.delete(key); else opened.add(key); paint(); }); b.append(h("b", "", d.name)); twist(b, key, on); out.push(b); if (on) folder(cart, d, depth + 1); }); n.files.forEach((r) => out.push(fileRow(cart, r, depth))); };
            const cartridge = (c, no) => { const there = !!files[c], key = c + "|", on = there && opened.has(key), b = rowOf(key, 0, () => { if (!there) return; if (on) opened.delete(key); else opened.add(key).add(c + "|cartridge"); paint(); }, "root"), n = there ? Object.keys(files[c]).length : 0; if (no) b.append(h("span", "no", no)); b.append(h("b", "", c), h("small", "", there ? n.toLocaleString("en") : "not in this version")); if (there) twist(b, key, on); b.title = c + (no ? "\nNumber " + no + " on the path of " + site + "." : ""); out.push(b); if (on) folder(c, R.tree(Object.keys(files[c])), 1); };
            path.forEach((c, i) => cartridge(c, i + 1)); if (path.length && off.length) out.push(h("div", "cd-sect line", "Not on the path of " + site)); off.forEach((c) => cartridge(c, 0)); return out;
          }
        },
        search: {
          headKey: () => [Q.uses ? Q.uses.cart + Q.uses.rel : "", Q.scope, Q.built, Q.cased, Q.word, Q.re, path.length, Q.uses ? "" : Q.set || 0].join("|"),
          head() {
            const out = []; if (Q.uses) out.push(h("h3", "", "Who uses " + Q.uses.rel.split("/").pop()), para("", Q.uses.cart + ". ", link("Look for a text instead", () => { Q.uses = null; Object.assign(Q, { list: [], n: 0, did: false, ask: null }); paint(); toView("search"); })));
            else {
              const i = field("Look for this in all files", { placeholder: "Look for a text in all files", value: Q.q }), l = h("div", "cd-line"); i.classList.add("grow"); i.addEventListener("input", () => { Q.q = i.value; Object.assign(Q, { did: false, bad: "" }); }); i.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); search(); } });
              const opt = (k, t, tip) => { const b = h("button", "cd-opt", t); b.type = "button"; b.title = tip; b.setAttribute("aria-label", tip); b.setAttribute("aria-pressed", String(Q[k])); b.addEventListener("click", () => { Q[k] = !Q[k]; if (Q.q) search(); paint(); }); return b; };
              l.append(i, opt("cased", "Aa", "Upper and lower case count"), opt("word", "“ ”", "Whole words only"), opt("re", ".*", "A pattern (regular expression)")); out.push(l);
            }
            const s = h("select"), l = h("div", "cd-line"), t = h("label", "cd-tick"), c = h("input"); s.classList.add("grow"); s.setAttribute("aria-label", "Where to look"); scopes().forEach(([k, name]) => { const o = h("option", "", name); o.value = k; s.append(o); }); s.value = Q.scope; s.addEventListener("change", () => { Q.scope = s.value; if (Q.q || Q.uses) search(); paint(); });
            c.type = "checkbox"; c.checked = Q.built; c.addEventListener("change", () => { Q.built = c.checked; if (Q.q || Q.uses) search(); paint(); }); t.append(c, "Browser files too"); t.title = "Scripts and styles for the shopper's browser (client and static), and tests"; l.append(s, t); out.push(l); return out;
          },
          key: () => [Q.n, Q.list.length, Q.ask, !!Q.ctl, Q.done, Q.of, Q.did, Q.bad, Q.lost, Q.more, Q.cut],
          list() {
            if (Q.bad) return [none("", Q.bad)]; const out = [];
            if (Q.ctl) { const d = none("", "Looked through " + Q.done.toLocaleString("en") + " of " + many(Q.of, "file") + ". ", bar(Q.done / Q.of)), s = link("Stop", () => { Q.ctl.abort(); }); d.append(s); s.style.marginTop = "8px"; out.push(d); }
            else if (Q.ask) out.push(none("", many(Q.ask.n, "file") + (Q.did && Q.of ? " of them weren't" : " weren't") + " read yet (" + L.logs.size(Q.ask.bytes) + "). BM hands them out one by one, which can take a few minutes the first time. After that a search takes a moment" + (keeping() ? "." : ", until you leave this page. With copies on this computer (under Changes) it stays that way."), button("Read them and search", () => search(true), "primary")));
            else if (!Q.did) return [none("", Q.q ? "Press Enter to search." : "A function's name, a site preference, a text from a page or a log: every place in the code that has it.")];
            if (Q.did && !(Q.ask && !Q.n && !Q.of)) out.push(none("", (Q.cut ? "Stopped after " + Q.done.toLocaleString("en") + " of " + many(Q.of, "file") + ". " : "") + (Q.n ? many(Q.n, "place") + (Q.more ? ", and there are more" : "") + " in " + many(Q.list.length, "file") : Q.cut ? "Nothing in those" : Q.ask ? "Nothing in the " + many(Q.of, "file") + " that are here already" : Q.uses ? "Nothing uses this file by its name. BM may still call it, for example as a controller, a hook or a job step" : "Nothing found") + "." + (Q.lost ? " " + many(Q.lost, "file") + " couldn't be read." : "")));
            let n = 0; const word = Q.uses ? null : { q: Q.q, cased: Q.cased, word: Q.word, re: Q.re };
            for (const x of Q.list) { if (n > shown * 2) { out.push(moreOf(Q.n - n)); break; } const f = fileRow(x.cart, x.rel, 0, { right: String(x.hits.length), sub: x.cart + "/" + C.parts(x.rel)[1] }); f.classList.remove("dim"); f.addEventListener("click", () => openFile(x.cart, x.rel, x.hits[0].line, { soft: true, find: word, quiet: true })); out.push(f); x.hits.slice(0, 40).forEach((y) => { n++; const b = h("button", "cd-hit cd-mono"), from = Math.max(0, Math.min(y.at - 24, /\S/.exec(y.s) ? Math.max(/\S/.exec(y.s).index, y.at - 24) : 0)), a = y.s.slice(from, y.at); b.type = "button"; b.append(h("i", "", y.line), (from ? "…" : "") + a.replace(/^\s+/, ""), h("mark", "", y.s.slice(y.at, y.at + y.len)), y.s.slice(y.at + y.len, y.at + y.len + 120)); b.title = y.s.trim().slice(0, 400); b.addEventListener("click", () => openFile(x.cart, x.rel, y.line, { soft: true, find: word })); out.push(b); }); if (x.hits.length > 40) out.push(none("", "and " + (x.hits.length - 40) + " more in this file.")); }
            return out;
          }
        },
        page: {
          headKey: () => G.q + "|" + (G.set || 0),
          head() { const i = field("A page of the site", { placeholder: "Cart-Show, or a page's address", value: G.q, maxLength: 3000 }), l = h("div", "cd-line"), use = () => { const p = R.pageOf(i.value) || (/^[A-Za-z_]\w*-?$/.test(i.value.trim()) ? { controller: i.value.trim().replace(/-$/, ""), route: "" } : null); if (p) follow(p); else if (!i.value.trim()) { Object.assign(G, { p: null, res: null, names: null, bad: "", q: "" }); paint(); } else { G.res = G.names = null; G.p = {}; G.bad = "This doesn't say which page it is. In the address, look for a part like Cart-Show. Addresses with words, like /mens/shirts, don't have it: BM looks those up."; paint(); } }; i.classList.add("grow"); i.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); use(); } }); l.append(i, button("Show", use, "small")); return [l]; },
          key: () => [G.q, G.bad, G.busy, !!G.res, G.names && G.names.list.length, !!G.p],
          list() {
            if (G.busy) return [none("", "Reading the controllers…")]; const out = [], step = (n, cls, name, ...more) => { const d = h("div", "cd-step" + (cls ? " " + cls : "")), i = h("i"), t = h("div"); i.dataset.n = n; t.append(name, ...more.filter(Boolean)); d.append(i, t); return d; };
            if (G.bad) out.push(none("", G.bad)); const r = G.res;
            if (r) {
              const HOW = { get: "Answers the page", post: "Answers what's sent to it", use: "Answers it", replace: "Takes the place of all below it", old: "Answers the page", prepend: "Runs before", append: "Runs after" }, c = r.ch;
              out.push(h("div", "cd-sect", r.name + (c.any ? ", in every cartridge that has it" : ", in the order it runs"))); if (c.any) out.push(none("", "BM didn't give the cartridge path of " + (site && site !== "Site" ? site : "a site") + ", so nobody can say here which of these runs, or in which order."));
              (c.any || c.runs).forEach((x, i, l) => out.push(step(c.any ? "·" : i + 1, (x === c.base ? "main " : "") + (c.any || i === l.length - 1 && !r.shows.length ? "last" : ""), h("b", "", HOW[x.how]), para("", link(x.cart, () => openFile(x.cart, r.rel, x.line, { soft: true })), ", line " + x.line), ...x.steps.filter((s) => s[1]).map((s) => h("p", "", s[1][0].toUpperCase() + s[1].slice(1))), x.data.length ? h("p", "", "Hands on " + x.data.slice(0, 8).join(", ")) : "", x.json ? h("p", "", "Answers with data (JSON), not a page") : "", x.goes ? h("p", "", "May send the shopper to another page") : "")));
              r.shows.forEach((x, i) => { const n = c.any ? "·" : c.runs.length + i + 1, last = c.any || i === r.shows.length - 1 ? "last" : ""; if (x.missing) { out.push(step(n, last, h("b", "", "Shows " + x.name), h("p", "", within() + " this template."))); return; } const inc = x.parts.filter((y) => y.sub === "asked for separately").map((y) => y.name), deco = x.parts.find((y) => y.sub === "the page around it"); out.push(step(n, last, h("b", "", "Shows " + x.name), para("", link(x.to.cart, () => openFile(x.to.cart, x.to.rel, 0, { soft: true })), x.on.length > 1 ? c.any ? ", also in " + x.on.filter((y) => y !== x.to.cart).join(", ") : ", before " + x.on.slice(1).join(", ") : ""), deco ? h("p", "", "Inside " + deco.name) : "", ...inc.slice(0, 6).map((y) => { const p = R.pageOf(y); return para("", "Brings in ", p ? link(y, () => follow(p)) : y); }))); });
              if (!(c.any || c.runs).length) out.push(none("", (path.length ? "Nothing on the path" : "Nothing here") + " answers this page.")); if (c.cut) out.push(none("", c.cut + " doesn't build on the cartridges below it, so what they do for this page doesn't run."));
              if (c.never.length) { out.push(h("div", "cd-sect line", "There, but never reached")); c.never.forEach((x) => out.push(step("–", "off last", h("b", "", x.cart), para("", link((x.how === "old" ? "exports" : x.how) + ", line " + x.line, () => openFile(x.cart, r.rel, x.line, { soft: true })))))); }
              if (!r.on) out.push(none("", "Its cartridge isn't on the path of " + (site || "the site") + ", so shoppers don't get this.")); const d = none("", ""); d.append(button("Copy all of it for an AI", pageForAI)); out.push(d);
            }
            if (G.names && !G.names.list.length && !G.bad) out.push(none("", "No page was found in the controller " + G.names.controller + "."));
            if (G.names && G.names.list.some((n) => !r || r.name !== G.names.controller + "-" + n)) { out.push(h("div", "cd-sect" + (r ? " line" : ""), r ? "The other pages of " + G.names.controller : "Pages of " + G.names.controller)); G.names.list.forEach((n) => { if (r && r.name === G.names.controller + "-" + n) return; const b = rowOf("route:" + n, 0, () => follow({ controller: G.names.controller, route: n })); b.append(h("b", "", G.names.controller + "-" + n)); out.push(b); }); }
            if (!G.p) { out.push(none("", "See which code makes a page: what runs, in which order, in which cartridge, and which template it ends in. Every page of the site has a name such as Cart-Show, which is also in its address."), h("div", "cd-sect", "Controllers")); const by = new Map(); all.forEach((x) => { const m = /^cartridge\/controllers\/([^/]+)\.js$/.exec(x.rel); if (m && (x.on.length || !path.length) && !by.has(m[1])) by.set(m[1], x); }); [...by].forEach(([n, x]) => { const b = rowOf("ctrl:" + n, 0, () => follow({ controller: n, route: "" })); b.append(h("b", "", n), h("small", "", x.on.length > 1 ? x.on.length + " cartridges" : "")); out.push(b); }); }
            else out.push(none("", "", link("All controllers", () => { Object.assign(G, { p: null, res: null, names: null, bad: "", q: "" }); paint(); }))); return out;
          }
        },
        changes: {
          headKey: () => JSON.stringify([X.others.map((o) => o.k + o.t), X.other, version, X.built, X.items && inList().map((x) => +isSeen(x)).join(""), X.items && X.items.length, !!X.weighing]),
          head() {
            if (!X.others.length) return []; const s = h("select"), groups = new Map(), l = inList(), done = l.filter(isSeen).length; s.setAttribute("aria-label", "Compare with"); X.others.forEach((o) => { if (!groups.has(o.g)) { const g = h("optgroup"); g.label = o.g; groups.set(o.g, g); s.append(g); } const x = h("option", "", o.t); x.value = o.k; groups.get(o.g).append(x); }); s.value = X.other; s.addEventListener("change", () => readOther(s.value));
            const out = [h("h3", "", "What's different in " + version + " from"), s], hidden = (X.items || []).filter((x) => isBuilt(x.rel)).length;
            if (X.items && l.length) { out.push(h("p", "", X.side && X.side.text ? done === l.length ? "All " + many(l.length, "file") + " reviewed" : done + " of " + many(l.length, "file") + " reviewed" : many(l.length, "file") + ", compared by name and size")); if (X.side && X.side.text) { out.push(bar(done / l.length, true)); const b = h("div", "cd-line"); b.append(button("Copy the review", reviewText, "small", "The files, your ticks and your notes as text, for a ticket or a chat"), button("Copy as patch", patchText, "small", "All changes the way git and most AI tools read them")); out.push(b); } }
            if (hidden) { const t = h("label", "cd-tick"), c = h("input"); c.type = "checkbox"; c.checked = X.built; c.addEventListener("change", () => { X.built = c.checked; weigh(); paint(); }); t.append(c, "Also " + many(hidden, "built file") + " (static)"); out.push(t); } return out;
          },
          key: () => [X.other, X.bad, X.busy, X.done, X.todo, !!X.weighing, X.inside, X.insideAsk, X.cmp && X.cmp.same.length, X.built, X.items && inList().map((x) => [x.sig, x.bad, isSeen(x)]), X.others.length, notes.length, keeping(), !!K.ctl, K.done, K.of, K.ask, K.at, K.bad, K.n, K.bytes],
          list() {
            const out = [];
            if (X.bad) out.push(none("", X.bad)); else if (X.busy) out.push(none("", "Reading the other list of files…")); else if (!X.others.length) out.push(none("Nothing to compare with yet", "This BM has only this code version, and there's no earlier copy. Switch on copies below to see from now on what changes. To compare with another BM, open Code there once in this browser."));
            if (X.items) {
              const l = inList(); if (X.weighing) out.push(none("", "Reading the changed files, " + X.done + " of " + X.todo + "… ", link("Stop", stopWeigh))); else if (X.todo) out.push(none("", "To see what changed inside them, " + many(X.todo, "file") + " have to be read twice, once for each version.", button("Read them", () => weigh(true), "small")));
              const same = alike().length; if (same) { const d = none("", ""); d.append(many(same, "more file was", "more files were") + " uploaded anew with the same size, and probably didn't change. "); if (X.inside) d.append("Looking inside, " + X.inside.toLocaleString("en") + " of " + same.toLocaleString("en") + "… ", link("Stop", () => { X.looking = null; })); else if (X.insideAsk) d.append("To be sure, all of them have to be read twice, once for each version, which can take a few minutes. ", button("Read them", () => lookInside(true), "small")); else d.append(link("Look inside to be sure", () => lookInside())); out.push(d); }
              if (!l.length) out.push(none("", "No difference found.")); let last = ""; const WORDS = { added: "new", gone: "gone" };
              l.slice(0, shown).forEach((x) => { if (x.cart !== last) out.push(h("div", "cd-sect", last = x.cart)); const b = rowOf(x.path, 0, () => openItem(x, { soft: true }), "tall"), c = h("input"), n = notes.filter((y) => y.path === x.path).length; c.type = "checkbox"; c.checked = isSeen(x); c.disabled = !x.sig; c.title = "Reviewed"; c.setAttribute("aria-label", "Reviewed: " + x.path); c.addEventListener("click", (e) => { e.stopPropagation(); tick(x, c.checked); }); b.append(c, h("b", "", x.rel.split("/").pop())); const s = h("small", "cd-n"); if (WORDS[x.is]) s.append(WORDS[x.is] + " "); if (x.stat) { if (x.stat.lot) s.append("rewritten"); else if (!x.stat.plus && !x.stat.minus) s.append(WORDS[x.is] ? "empty" : "line ends"); else s.append(x.stat.plus ? h("span", "p", "+" + x.stat.plus) : "", x.stat.minus ? h("span", "m", "−" + x.stat.minus) : ""); } b.append(s); if (x.looks.length) { const d = h("span", "cd-dot"); d.title = many(x.looks.length, "thing") + " worth a look"; b.append(d); } b.append(h("span", "sub", [C.parts(x.rel)[1] || "In the cartridge itself", n ? many(n, "note") : "", x.bad || ""].filter(Boolean).join(", "))); out.push(b); });
              if (l.length > shown) out.push(moreOf(l.length - shown));
            }
            out.push(copies()); return out;
          }
        },
        check: {
          key: () => [H.list && H.list.length, H.busy, H.bad, H.ask, !!H.ctl, H.done, H.of, H.code && H.code.length],
          list() {
            if (H.bad) return [none("This can't be checked", H.bad)]; if (!H.list) return [none("", "Reading hooks, job steps and controllers…")];
            const out = [], bad = H.list.filter((x) => x.tone).length, n = H.n, item = (tone, t, p, at) => { const f = h("div", "cd-f" + (tone ? " " + tone : "")); f.append(h("h4", "", t), h("p", "", p)); if (at && at.length) { const u = h("ul"); at.slice(0, 12).forEach((y) => { const li = h("li"); li.append(link(y.t, () => openFile(y.cart, y.rel, y.line, { soft: true }))); u.append(li); }); if (at.length > 12) u.append(h("li", "", "and " + (at.length - 12) + " more")); f.append(u); } return f; };
            out.push(none(bad ? many(bad, "thing") + " to look at" : "Nothing wrong found", "Looked at " + many(path.length, "cartridge") + " on the path of " + site + ", " + many(n.hooks, "hook") + ", " + many(n.steps, "job step") + " and " + many(n.controllers, "controller") + " that more than one cartridge has.")); H.list.forEach((x) => out.push(item(x.tone, x.t, x.p, x.at)));
            const more = none("Mistakes in the code itself", ""); more.classList.add("cd-f"); if (H.ctl) more.append(h("p", "", "Reading " + H.done.toLocaleString("en") + " of " + many(H.of, "file") + "…"), bar(H.done / H.of), link("Stop", () => { H.ctl.abort(); H.ctl = null; paint(); })); else if (H.code) more.append(h("p", "", (H.code.length ? "These are worth a look. Not every one is a mistake." : "None of the usual ones found.") + (H.lost ? " " + many(H.lost, "file") + " couldn't be read." : ""))); else more.append(h("p", "", "Such as keys in the code, orders that can be looked up by their number alone, lists that are never closed." + (H.ask ? " " + many(H.ask, "file") + " (" + L.logs.size(H.bytes) + ") have to be read from BM first, which can take a few minutes." : "")), button(H.ask ? "Read them and look" : "Look for them", () => checkCode(!!H.ask))); out.push(more);
            (H.code || []).forEach((x) => out.push(item(x.level > 1 ? "bad" : "warn", x.what + (x.at.length > 1 ? ", in " + x.at.length + " places" : ""), x.why, x.at))); return out;
          }
        }
      };
      function copies() {
        const d = none("", ""); d.classList.add("cd-f"); const t = h("label", "cd-tick"), c = h("input"); c.type = "checkbox"; c.checked = keeping(); c.addEventListener("change", () => keep(c.checked)); t.append(c, h("b", "", "Keep copies on this computer")); d.append(t);
        if (!keeping()) d.append(h("p", "", "BM forgets what a file looked like once it's uploaded again. With this on, the code is copied into this browser each time you open this window and something has changed. Then you see here what changed and when, and searching takes a moment.")); else if (K.ctl) d.append(h("p", "", "Copying " + K.done.toLocaleString("en") + " of " + many(K.of, "file") + "…"), bar(K.of ? K.done / K.of : 1), link("Stop", () => { K.ctl.abort(); })); else if (K.ask) d.append(h("p", "", many(K.ask, "file is", "files are") + " new since the last copy."), button("Copy them", () => copyNow(true), "small")); else d.append(h("p", "", K.bad || (K.at ? "Up to date. " : "") + (K.n ? many(K.n, "copy", "copies") + ", " + L.logs.size(K.bytes) + " with those of other BMs." : "")));
        if (K.n && !K.ctl) d.append(link("Delete the copies of this BM", async () => { try { await Src.keep.drop({ host: ctx.host }); K.id = ""; K.at = 0; warmth = null; if (keeping()) pref({ keep: Object.assign({}, P.keep, { [ctx.host]: false }) }); flash("Deleted. Copies are off."); readOther(); } catch (e) { flash("The copies couldn't be deleted"); } }, "bad")); return d;
      }

      function tabBar() {
        const k = JSON.stringify([tabs.map((t) => [t.id, t.soft]), cur && cur.id]); if (k === tabKey) return; tabKey = k; els.tabs.hidden = !tabs.length; const names = tabs.map((t) => t.rel.split("/").pop());
        els.tabs.replaceChildren(...tabs.map((t, i) => { const d = h("div", "cd-tab" + (t === cur ? " on" : "") + (t.soft ? " soft" : "")), twin = names.filter((n) => n === names[i]).length > 1, b = h("button", "", names[i] + (t.kind === "diff" ? " ±" : twin ? ", " + t.cart : "")), x = button("", () => shut(t), "flat x", "Close " + names[i]); x.classList.remove("btn"); x.style.border = "0"; x.style.background = "none"; x.style.color = "inherit"; x.style.cursor = "pointer"; b.type = "button"; b.title = t.cart + "/" + t.rel + (t.kind === "diff" ? "\n" + t.from + " and " + t.to : ""); b.setAttribute("aria-pressed", String(t === cur)); b.addEventListener("click", () => { if (t !== cur) go(t, 0, { soft: t.soft }); }); b.addEventListener("dblclick", () => { t.soft = false; tabKey = ""; paint(); }); d.addEventListener("auxclick", (e) => { if (e.button === 1) { e.preventDefault(); shut(t); } }); x.append(icon("x")); d.append(b, x); return d; }));
        const on = els.tabs.querySelector(".on"); if (on) { const a = els.tabs.getBoundingClientRect(), b = on.getBoundingClientRect(); if (b.left < a.left || b.right > a.right) els.tabs.scrollLeft += b.left - a.left - 40; }
      }

      /* ---------- the file, or what's different in it ---------- */
      function main() {
        const t = cur, k = JSON.stringify([!!files, problem && !files, t && t.id, version, readAt, t && t.kind === "diff" ? !!P.two : !!P.wrap, aboutOn(), t && t.extra, !t && [recent.length, readAt, reading, path.length, K.news && K.news.id]]);
        if (k === mainKey) { if (t && t.fresh && now && now.view) settle(t); return; }
        if (now) { if (now.view) { if (now.t && !now.t.fresh || now.t !== t) now.t.top = now.view.body.scrollTop; now.view.gone(); } now = null; } mainKey = k; hush(); els.body.replaceChildren(); if (!files) return;
        if (!t) els.body.append(home()); else if (t.kind === "diff") showDiff(t); else showFile(t);
      }
      function settle(t) { t.fresh = false; const v = now.view; if (t.find) { Object.assign(F, t.find, { open: true }); t.find = null; finder(true, t.line); } else if (F.open) finder(false); if (t.line && !(F.open && F.n)) v.to(t.line, { place: t.how, mark: t.how !== "top" }); else if (t.top && !t.line) v.body.scrollTop = t.top; crumb(); }
      function home() {
        const d = h("div", "cd-home"), ways = h("div", "cd-ways"), way = (i, t, p, fn) => { const b = h("button"), s = h("span"); b.type = "button"; s.append(h("b", "", t), h("span", "", p)); b.append(icon(i), s); b.addEventListener("click", fn); ways.append(b); }; let n = 0; for (const c in files) n += Object.keys(files[c]).length;
        d.append(h("h3", "", "The code of " + (site && site !== "Site" ? site : "this BM")), h("p", "", many(n, "file") + " in " + many(Object.keys(files).length, "cartridge") + ", version " + version + ". You can only read here: nothing in this window changes anything in BM.")); if (K.news) { const p = K.news; d.append(para("cd-news", h("b", "", many(p.n, "file") + (p.n === 1 ? " has" : " have") + " changed"), " since your copy of " + when(p.at) + ". ", link("See what changed", () => { X.other = "c:" + p.id; view = "changes"; readOther("c:" + p.id); keepDesk(); paint(); }))); } d.append(ways);
        way("page", "See what makes a page", "From a name like Cart-Show, or a page's address, to the code behind it", () => toView("page")); way("changes", "See what changed", "Against another version, an earlier copy or another BM", () => toView("changes")); way("search", "Look for a text in all files", "A function, a site preference, a sentence from the site", () => toView("search")); way("check", "Check this version", "Missing cartridges, hooks without a script, risky code", () => toView("check"));
        const l = recent.map((p) => [p.slice(0, p.indexOf("/")), p.slice(p.indexOf("/") + 1)]).filter(([c, r]) => meta(c, r)); if (l.length) { d.append(h("h4", "", "Read last")); l.slice(0, 6).forEach(([c, r]) => d.append(fileRow(c, r, 0, { right: c }))); }
        const keys = h("div", "cd-keys"); [["Ctrl P", "Go to a file or a page. With @ to a function in the file, with : to a line"], ["Ctrl F", "Find in this file"], ["Ctrl Shift F", "Find in all files"], ["Ctrl click", "Go to where something is made"], ["Alt ← →", "Back and forward"], ["Alt W", "Close the tab"]].forEach(([k, t]) => keys.append(h("kbd", "", k), h("span", "", t))); d.append(h("h4", "", "Keys"), keys); return d;
      }
      const crumbs = (t) => { const c = h("div", "cd-crumb"), [name, dir] = C.parts(t.rel); c.append(link(t.cart, () => { opened.add(t.cart + "|"); only = "all"; reveal(t); toView("files"); }), " / " + (dir ? dir.split("/").join(" / ") + " / " : ""), h("b", "", name), h("em", "")); c.title = t.cart + "/" + t.rel; return c; };
      // The function that's on the screen now, behind the file's name.
      function crumb() { if (!now || !now.view || !now.outline || !now.crumb) return; const at = S.around(now.outline, now.view.here()), s = at ? "  ›  " + at.name : "", e = now.crumb.querySelector("em"); if (e.textContent === s) return; e.textContent = s; now.page.querySelectorAll(".cd-about [data-f^=line]").forEach((r) => r.setAttribute("aria-current", String(!!at && r.dataset.f === "line" + at.line))); }

      function showFile(t) {
        const mine = now = { t, view: null }, live = () => box && now === mine, m = meta(t.cart, t.rel), x = byRel.get(t.rel), lang = S.langOf(t.rel), name = t.rel.split("/").pop(), i = x ? x.on.indexOf(t.cart) : -1, next = x && i >= 0 ? x.on[i + 1] : "", over = x && x.on.length > 1 && !C.single(t.rel);
        const bread = h("div", "cd-bread"), info = h("div", "cd-info"), page = h("div", "cd-page"), about = h("aside", "cd-about"); mine.crumb = crumbs(t); mine.page = page; about.setAttribute("aria-label", "About this file"); about.hidden = !aboutOn();
        bread.append(tool("back", "Back (Alt+Left)", () => travel(-1)), tool("next", "Forward (Alt+Right)", () => travel(1)), mine.crumb, tool("lens", "Find in this file (Ctrl+F)", () => openFind()), tool("wrap", "Break long lines", () => { pref({ wrap: !P.wrap }); paint(); }, P.wrap), tool("panel", "About this file", () => { if (slim.matches) aboutOver = !aboutOver; else pref({ about: P.about === false }); paint(); }, aboutOn())); bread.children[0].disabled = !trail.length; bread.children[1].disabled = !ahead.length; els.body.append(bread);
        if (x && x.on.length + x.off.length > 1) { const lay = h("div", "cd-lay"); x.on.concat(x.off).forEach((c) => { const b = h("button", "", c), at = x.on.indexOf(c); b.type = "button"; b.setAttribute("aria-pressed", String(c === t.cart)); if (path.length && at < 0) b.append(Object.assign(h("small", "", "not on the path"), { style: "color:var(--mut)" })); else if (!at && over) b.append(h("small", "", "runs")); b.addEventListener("click", () => openFile(c, t.rel, 0, { soft: t.soft })); lay.append(b); }); if (next && !PICTURE.test(t.rel)) lay.append(link("Compare with " + next, () => go({ id: "d|layer|" + t.cart + "|" + next + "|" + t.rel, kind: "diff", cart: t.cart, rel: t.rel, from: next, to: t.cart, get: () => Promise.all([textOf(next, t.rel), textOf(t.cart, t.rel)]), is: "changed" }))); els.body.append(lay); }
        const what = R.whatIs(t.rel, t.cart); if (what) info.append(h("p", "", what)); if (what) els.body.append(info); els.body.append(page); const say = (s) => page.replaceChildren(none("", s)); t.fresh = true;
        if (PICTURE.test(t.rel)) { say("This isn't a text file. It has " + L.logs.size(m[0]) + "."); return; } say("Reading…");
        textOf(t.cart, t.rel).then((text) => {
          if (!live()) return; const lines = S.linesOf(text); if (lines.length > 1 && !lines[lines.length - 1]) lines.pop(); const ink = S.paint(lines, lang), look = carts();
          mine.text = text; mine.lang = lang; mine.outline = S.outline(text, lang); mine.uses = /\.(js|ds|isml)$/.test(t.rel) ? C.uses(files, look, t.cart, t.rel, text) : []; mine.links = new Map(); if (mine.uses.length || /\.(js|ds|isml)$/.test(t.rel)) R.strings(files, look, text).forEach((v, k) => mine.links.set(k, v)); mine.uses.forEach((u) => { if (u.line) mine.links.set(u.name, u); });
          const sup = mine.uses.find((y) => y.name === "module.superModule"), gone = mine.uses.filter((y) => y.to.missing);
          if (over && i >= 0 && !/\.properties$/.test(t.rel)) info.append(!i && sup && !sup.to.missing ? para("", "This one runs, and builds on the one in ", link(sup.to.cart, () => openFile(sup.to.cart, t.rel, 0, { soft: true })), ".") : !i ? h("p", "", "Only this one runs. What " + x.on.slice(1).join(", ") + " " + (x.on.length > 2 ? "have" : "has") + " here isn't used.") : para("", link(x.on[0], () => openFile(x.on[0], t.rel, 0, { soft: true })), " comes first on the path. This one runs only if that one calls it (module.superModule)."));
          gone.forEach((y) => info.append(para("bad", y.name === "module.superModule" ? "It calls module.superModule, but no cartridge further down the path has this file." : "“" + y.name + "” leads nowhere: " + (/^[~.]/.test(y.name) ? "that file isn't there. " : "n" + within().slice(1) + " it. "), y.line ? link("Line " + y.line, () => mine.view.to(y.line)) : ""))); if (info.childNodes.length && !info.isConnected) els.body.insertBefore(info, page);
          const p = t.cart + "/" + t.rel, map = noteMap(p, text); mine.map = map;
          mine.view = L.codeView({ name: "Code of " + name, rows: lines.map((s, n) => ({ n: n + 1, s, p: ink[n] })), wrap: !!P.wrap, words: lang === "js" || lang === "html", link: (s) => { const u = mine.links.get(s); return u ? { missing: !!(u.to && u.to.missing) } : null; }, press, hover, gutter: startNote(p), under: below(p, map), scroll: () => { crumb(); hush(); } });
          fillAbout(mine, about, m, x); page.replaceChildren(mine.view.el, about); settle(t);
        }, (e) => { if (live()) say(why(e, "this file")); });
      }

      function fillAbout(mine, el, m, x) {
        const t = mine.t, sect = (s) => el.append(h("div", "cd-sect", s)), KIND = { route: "", fn: "", class: "class", part: "", key: "" }, lost = notes.filter((n) => n.path === t.cart + "/" + t.rel && !R.follow(n, mine.text)), looks = R.look(t.rel, mine.text);
        el.replaceChildren(); el.append(h("div", "cd-sect", "About this file"), h("p", "", many(mine.view.rows.length, "line") + ", " + L.logs.size(m[0])), h("p", "", "Uploaded " + ago(m[1])));
        const a = h("p"); a.append(link("Copy for an AI", () => clip(R.forAI({ version, path, ask: "Explain in plain words what this code does, and what to watch out for when changing it.", files: [{ path: t.cart + "/" + t.rel, text: mine.text, others: having(t.rel) }] }), "Copied for an AI, with where it is and what runs")), h("br"), link("Copy its path", () => clip(t.cart + "/" + t.rel, "Copied the path")), ...(/\.(js|ds|isml|json)$/.test(t.rel) ? [h("br"), link("Who uses it", () => whoUses(t.cart, t.rel))] : [])); el.append(a);
        if (looks.length) { sect("Worth a look"); looks.slice(0, 12).forEach((y) => { const b = rowOf("look" + y.line, 0, () => mine.view.to(y.line)); b.append(h("span", "cd-dot"), h("b", "", y.what), h("small", "", y.line)); b.title = y.why; el.append(b); }); }
        if (mine.outline.length) { sect(mine.lang === "html" ? "Parts of the page" : "In this file"); mine.outline.slice(0, 400).forEach((y) => { const b = rowOf("line" + y.line, y.depth, () => { mine.view.to(y.line); }); b.append(h("b", "", y.name), h("small", "", y.sub || KIND[y.kind])); b.title = y.name + (y.sub ? ", " + y.sub : "") + ", line " + y.line; el.append(b); }); }
        const u = mine.uses.filter((y) => !y.to.missing); if (u.length) { sect("It uses"); u.forEach((y) => { const b = rowOf("use" + y.name, 0, () => openFile(y.to.cart, y.to.rel, 0, { soft: true })); b.append(badge(y.to.rel), h("b", "", y.to.rel.split("/").pop()), h("small", "", y.to.cart)); b.title = y.to.cart + "/" + y.to.rel; el.append(b); }); }
        sect("Its history"); const past = h("div"); past.append(para("", link("Look at the other versions", () => history(mine, past)))); el.append(past); if (mine.t.past) history(mine, past);
        if (lost.length) { sect("Notes on lines that are gone"); lost.forEach((n) => el.append(noteBox(n, () => fillAbout(mine, el, m, x)))); }
      }
      // One file through the versions BM still has, and the copies on this computer.
      async function history(mine, el) {
        const t = mine.t, m = meta(t.cart, t.rel), list = []; t.past = true; el.replaceChildren(h("p", "", "Looking…"));
        const vs = vers.list.slice(0, 15), st = await Promise.all(vs.map((v) => v.id === version ? m : Src.statOf(v.id, t.cart, t.rel).catch(() => undefined))), old = await Src.keep.past(t.cart, t.rel).catch(() => []); if (now !== mine) return;
        vs.forEach((v, i) => { const s = st[i]; list.push({ t: v.id, at: s ? s[1] : v.changed, m: s, now: v.id === version, get: s ? () => Src.textOf(v.id, t.cart, t.rel, s[0], s[1]) : null }); });
        // Of the copies only those where the file looked different from the next one.
        let last = {}; old.forEach((c) => { const id = c.m && c.m[2] || "", k = c.version; if (last[k] === undefined && k === version && c.m && c.m[0] === m[0] && c.m[1] === m[1]) { last[k] = id; return; } if (last[k] === id) return; last[k] = id; if (id) list.push({ t: c.version + ", copy", at: c.m[1], m: c.m, get: async () => { const [s] = await Src.keep.read([id]); if (typeof s !== "string") throw said("The copy of this file is gone."); return s; } }); });
        list.sort((a, b) => (b.now ? 1 : 0) - (a.now ? 1 : 0) || b.at - a.at); el.replaceChildren(...list.map((y) => { const b = rowOf("past" + y.t + y.at, 0, () => { if (y.now || !y.get) return; go({ id: "d|past|" + y.t + y.at + "|" + t.cart + "/" + t.rel, kind: "diff", cart: t.cart, rel: t.rel, from: y.t + (/copy$/.test(y.t) ? " of " + when(y.at) : ""), to: version, get: () => Promise.all([y.get(), textOf(t.cart, t.rel)]), is: "changed" }); }, "tall"); b.append(h("b", "", y.t), h("small", "", y.now ? "this one" : y.m === undefined ? "can't be read" : !y.m ? "not there" : y.m[0] === m[0] ? "same size" : L.logs.size(y.m[0])), h("span", "sub", y.m ? "Uploaded " + when(y.at) : "")); return b; }));
        if (list.length < 2) el.append(h("p", "", keeping() ? "Nothing older is known." : "BM has no other version. With copies on this computer (under Changes) there will be a history from now on."));
      }

      function showDiff(t) {
        const mine = now = { t, view: null }, live = () => box && now === mine, x = t.item, lang = S.langOf(t.rel), bread = h("div", "cd-bread"), info = h("div", "cd-info"), page = h("div", "cd-page"), p = t.cart + "/" + t.rel, open_ = new Set(); mine.crumb = crumbs(t); mine.page = page;
        bread.append(tool("back", "Back (Alt+Left)", () => travel(-1)), tool("next", "Forward (Alt+Right)", () => travel(1)), mine.crumb); bread.children[0].disabled = !trail.length; bread.children[1].disabled = !ahead.length;
        const up = tool("up", "Last change (Shift+F7)", () => mine.view && mine.view.step(-1)), down = tool("down", "Next change (F7)", () => mine.view && mine.view.step(1)); bread.append(up, down, tool("lens", "Find (Ctrl+F)", () => openFind()), tool("split", "Side by side", () => { pref({ two: !P.two }); paint(); }, P.two));
        const line = h("div", "cd-line"), words = h("span", "grow", t.is === "added" ? "New in " + t.to + ", not in " + t.from : t.is === "gone" ? "Only in " + t.from + ", gone from " + t.to : t.from + "  →  " + t.to); line.append(words); info.append(line);
        if (x) { const l = h("label", "cd-tick"), c = h("input"); c.type = "checkbox"; c.checked = isSeen(x); c.disabled = !x.sig; c.addEventListener("change", () => tick(x, c.checked)); mine.box = c; l.append(c, "Reviewed"); line.append(l, button("Next file", () => nextItem(1), "small", "The next one in the list (Alt+Down)")); } if (t.is !== "gone" && meta(t.cart, t.rel)) line.append(button("Open the file", () => openFile(t.cart, t.rel, mine.view ? mine.view.top() : 0, { place: "top" }), "small flat"));
        els.body.append(bread, info, page); const say = (...s) => page.replaceChildren(none("", ...s)); t.fresh = true;
        if (PICTURE.test(t.rel) || !t.get) { const a = x && meta(x.cart, x.rel, x.side.files), b = x && meta(x.cart, x.rel); say((PICTURE.test(t.rel) || !S.isText(t.rel) ? "This isn't a text file. " : x && !x.side.text ? "Only names and sizes are known of the other BM. With copies on this computer switched on there, the text can be compared too. " : "") + [a && L.logs.size(a[0]) + " in " + t.from, b && L.logs.size(b[0]) + " in " + t.to].filter(Boolean).join(", ") + "."); return; } say("Reading…");
        t.get().then(([a, b]) => {
          if (!live()) return; if (x && !x.sig) sum(x).then(() => { if (live()) mine.box.disabled = !x.sig; paint(); }, () => {}); const d = diffOf({ is: t.is }, a, b); if (!d) { say("These two have so little in common that comparing them line by line doesn't help. Open them one by one."); return; } if (!d.some((y) => y.is !== " ")) { say("Both are the same" + (a === b ? "." : a[0] === "\ufeff" !== (b[0] === "\ufeff") ? ", except for an invisible mark at the beginning (BOM)." : ", except for how their lines end.")); return; }
          const s = R.stat(d), A = S.paint(S.linesOf(a), lang), B = S.paint(S.linesOf(b), lang), n = h("span", "cd-n"); n.append(h("span", "p", "+" + s.plus), h("span", "m", "−" + s.minus)); line.insertBefore(n, line.children[1] || null); line.append(button("Copy as patch", () => clip(R.patch(p, a, b, t.is, d), "Copied as a patch"), "small flat"));
          const looks = new Map(); if (t.is !== "gone") R.look(t.rel, b, new Set(d.filter((y) => y.is === "+").map((y) => y.b))).forEach((y) => { if (!looks.has(y.line)) looks.set(y.line, []); looks.get(y.line).push(y); }); if (looks.size) info.append(para("", many(looks.size, "changed line is", "changed lines are") + " worth a look: ", ...[...looks].flatMap(([l, y], i) => [i ? ", " : "", link(y[0].what.toLowerCase().replace(/\?$/, ""), () => mine.view.to(l))]), "."));
          const two = !!P.two && t.is === "changed", rows = () => L.codeView.compared(d, A, B, two, open_, () => { const top = mine.view.body.scrollTop; mine.view.set(rows()); mine.view.body.scrollTop = top; }), map = noteMap(p, b); mine.text = b; mine.lang = lang; mine.map = map; mine.outline = t.is === "gone" ? [] : S.outline(b, lang);
          mine.view = L.codeView({ name: "What changed in " + p, rows: rows(), wrap: two, words: lang === "js", press: (i, e) => press(i && Object.assign(i, { diff: true }), e), gutter: startNote(p), under: below(p, map, looks), scroll: () => { crumb(); hush(); } }); page.replaceChildren(mine.view.el); settle(t);
        }, (e) => { if (live()) say(why(e, "this file")); });
      }

      /* ---------- finding in the file ---------- */
      function openFind(q) { if (!now || !now.view) return; if (typeof q === "string" && q) F.q = q; F.open = true; finder(true); const i = now.page.querySelector(".cd-find input"); if (i) { i.focus(); i.select(); } }
      function finder(jump, line) {
        const v = now.view; let d = v.el.querySelector(".cd-find"); if (!F.open) { if (d) d.remove(); v.seek(null); return; }
        const s = S.seek(F.q, F), seekNow = (go_) => { const r = S.seek(F.q, F); F.of = r.re ? v.seek(r.re) : v.seek(null); F.n = F.of && go_ ? v.hit(v.from(line || v.top())) : 0; count(r); }, count = (r) => { d.querySelector("span").textContent = r && r.bad ? "Not complete" : !F.q ? "" : F.of ? F.n ? F.n + " of " + F.of.toLocaleString("en") : many(F.of, "place") : "Nothing"; }, step = (by) => { if (!F.of) return; F.n = v.hit((F.n ? F.n - 1 : v.from(v.top()) - by) + by); count(); };
        if (!d) {
          d = h("div", "cd-find"); d.setAttribute("role", "search"); const i = field("Find in this file", { placeholder: "Find in this file" }); i.addEventListener("input", () => { F.q = i.value; line = 0; seekNow(true); });
          i.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); step(e.shiftKey ? -1 : 1); } else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); F.open = false; finder(); v.body.focus({ preventScroll: true }); } });
          const opt = (k, t, tip) => { const b = h("button", "cd-opt", t); b.type = "button"; b.title = tip; b.setAttribute("aria-label", tip); b.dataset.o = k; b.addEventListener("click", () => { F[k] = !F[k]; b.setAttribute("aria-pressed", String(F[k])); seekNow(true); }); return b; };
          d.append(i, opt("cased", "Aa", "Upper and lower case count"), opt("word", "“ ”", "Whole words only"), opt("re", ".*", "A pattern (regular expression)"), h("span"), tool("up", "The one before (Shift+Enter)", () => step(-1)), tool("down", "The next one (Enter)", () => step(1)), tool("x", "Close", () => { F.open = false; finder(); })); v.el.append(d);
        }
        d.querySelector("input").value = F.q; d.querySelectorAll("[data-o]").forEach((b) => b.setAttribute("aria-pressed", String(F[b.dataset.o]))); if (s.re || !F.q) seekNow(jump); else count(s);
      }

      /* ---------- what's under the mouse ---------- */
      const whereNow = (i) => R.whereIs({ files, path: carts(), cart: now.t.cart, rel: now.t.rel, text: now.text, word: i.word, of: i.of, line: i.line, read: textOf });
      const goTo = (w) => { if (w && w.cart) openFile(w.cart, w.rel, w.line > 1 || w.cart + w.rel === now.t.cart + now.t.rel ? w.line : 0); };
      async function press(i, e) {
        hush(); if (!i || !now) return;
        if (i.link) { const u = now.links && now.links.get(i.link); if (!u) return; if (u.to) { if (!u.to.missing) openFile(u.to.cart, u.to.rel); } else if (u.page) { toView("page"); follow(u.page); } else if (u.key) { const x = await sentence(u); if (x[0]) openFile(x[0].cart, x[0].rel, x[0].line); } return; }
        if (!i.word) return; if (e.ctrlKey || e.metaKey) { if (i.side === "l") return; const mine = now, w = await whereNow(i).catch(() => null); if (mine !== now) return; if (w && w.cart) goTo(w); else flash(w && w.api ? w.api + " is BM's own" : "Couldn't find where “" + i.word + "” is made"); return; }
        now.view.same(i.word);
      }
      const sentence = async (u) => { const out = []; for (const b of R.bundles(files, carts(), u.bundle)) { const t = await textOf(b.cart, b.rel).catch(() => ""), p = R.property(t, u.key); if (p) out.push(Object.assign(p, b)); } return out; };
      let card = null; const hush = () => { if (card) { card.remove(); card = null; } };
      async function hover(i) {
        const mine = now, at = i.el, parts = [], acts = h("div", "cd-line"), act = (t, fn) => acts.append(link(t, () => { hush(); fn(); })); if (!mine || !mine.links || i.side === "l" || i.diff) return;
        if (i.link) {
          const u = mine.links.get(i.link); if (!u) return;
          if (u.to) { if (u.to.missing) parts.push(h("h4", "", "This leads nowhere"), h("p", "mut", within() + " “" + i.link + "”.")); else { const w = R.whatIs(u.to.rel, u.to.cart), on = having(u.to.rel); parts.push(h("h4", "", u.to.cart + "/" + u.to.rel)); if (w) parts.push(h("p", "mut", w)); if (on.length > 1 && !C.single(u.to.rel)) parts.push(h("p", "mut", "Also in " + on.filter((c) => c !== u.to.cart).join(", ") + ".")); act("Open it", () => openFile(u.to.cart, u.to.rel)); } }
          else if (u.page) { parts.push(h("h4", "", "The page " + i.link)); act("See what answers it", () => { toView("page"); follow(u.page); }); }
          else { const l = await sentence(u); if (mine !== now || !at.isConnected) return; if (!l.length) parts.push(h("h4", "", "A text of the site"), h("p", "mut", within() + " “" + u.key + "” in " + u.bundle + ".properties, so the shopper sees the key or the text given here.")); else { parts.push(h("h4", "", "“" + l[0].value + "”"), h("p", "mut", "A text of the site, from " + u.bundle + ".properties in " + l[0].cart + ". Other languages can have their own.")); act("Open the file", () => openFile(l[0].cart, l[0].rel, l[0].line)); } }
        } else {
          const w = await whereNow(i).catch(() => null); if (mine !== now || !at.isConnected || !w) return;
          if (w.api) { const a = R.apiOf(w.api.replace(/^dw\./, "")); parts.push(h("h4", "", a.name + (w.member ? "." + w.member : "")), h("p", "mut", "BM's own" + (a.says ? ": " + a.says : "") + ".")); if (a.url) { const y = h("a", "cd-link", "Salesforce's documentation"); y.href = a.url; y.target = "_blank"; y.rel = "noopener noreferrer"; acts.append(y); } }
          else {
            const self = w.cart === mine.t.cart && w.rel === mine.t.rel; if (self && w.line === i.line) { parts.push(h("h4", "", i.word)); const n = S.hits(mine.text, S.seek(i.word, { cased: true, word: true }).re).length; parts.push(h("p", "mut", n > 1 ? "Used " + many(n - 1, "more time") + " in this file." : "Not used again in this file.")); act("Look in all files", () => everywhere(i.word)); }
            else { const text = await textOf(w.cart, w.rel).catch(() => ""); if (mine !== now || !at.isConnected) return; const a = w.sure && w.line > 0 ? S.about(text, w.line) : null, l = (S.linesOf(text)[w.line - 1] || "").trim(); parts.push(h("h4", "", i.word), h("p", "mut", (self ? "In this file" : w.cart + "/" + w.rel) + (w.sure ? ", line " + w.line : ""))); if (a && a.says) parts.push(h("p", "", a.says)); if (a && a.params.length) parts.push(h("p", "mut", "Takes " + a.params.map((y) => y[0] + (y[2] ? " (" + y[2] + ")" : "")).join(", ") + ".")); if (a && a.returns) parts.push(h("p", "mut", "Gives back " + a.returns)); if (w.sure && w.line > 1 && l) parts.push(h("pre", "cd-mono", l.slice(0, 300))); act("Go there", () => goTo(w)); act("Look in all files", () => everywhere(i.word)); }
          }
        }
        hush(); if (!parts.length) return; card = h("div", "cd-card"); card.append(...parts); if (acts.childNodes.length) card.append(acts); now.page.append(card);
        const a = now.page.getBoundingClientRect(), b = at.getBoundingClientRect(), c = card.getBoundingClientRect(), low = b.bottom + c.height + 8 < a.bottom; card.style.left = Math.max(8, Math.min(b.left - a.left, a.width - c.width - 14)) + "px"; card.style.top = Math.max(4, low ? b.bottom - a.top + 3 : b.top - a.top - c.height - 3) + "px";
        // It stays while the mouse is on it or on its way there.
        let out = 0; const self = card, near = (e) => { const t = e.composedPath()[0]; if (self !== card) { box && box.removeEventListener("mousemove", near); return; } if (self.contains(t) || t === at) { clearTimeout(out); out = 0; } else if (!out) out = setTimeout(() => { if (card === self) hush(); }, 260); }; box.addEventListener("mousemove", near);
      }

      /* ---------- the field at the top ---------- */
      let quick = null, picked = 0;
      function options(q) {
        const s = q.trim(), out = [], file = (cart, rel, line) => ({ b: rel.split("/").pop(), s: cart + (C.parts(rel)[1] ? "/" + C.parts(rel)[1] : ""), rel, go: () => openFile(cart, rel, line || 0) });
        if (/^:\d*$/.test(s)) return now && now.view && s.length > 1 ? [{ b: "Line " + s.slice(1), s: now.t.rel.split("/").pop(), go: () => now.view.to(+s.slice(1)) }] : [];
        if (s[0] === "@") { const w = s.slice(1).toLowerCase(); return ((now && now.outline) || []).filter((x) => x.name.toLowerCase().includes(w)).slice(0, 60).map((x) => ({ b: x.name, s: "line " + x.line, go: () => now.view.to(x.line) })); }
        if (!s) return recent.map((p) => [p.slice(0, p.indexOf("/")), p.slice(p.indexOf("/") + 1)]).filter(([c, r]) => meta(c, r)).map(([c, r]) => file(c, r));
        const p = R.pageOf(s); if (p) out.push({ b: p.controller + "-" + p.route, s: "which code answers this page", icon: "page", go: () => { toView("page"); follow(p); } });
        const exact = /^([\w.-]+)\/(.+?)(?::(\d+))?$/.exec(s); if (exact && meta(exact[1], exact[2])) out.push(file(exact[1], exact[2], +exact[3])); const n = /:(\d+)$/.exec(s);
        if (!/^https?:/.test(s)) C.find(all, s).slice(0, 40).forEach((x) => { const words = s.toLowerCase(), carts = x.on.concat(x.off), c = carts.find((y) => words.includes(y.toLowerCase())) || carts[0]; if (!exact || c + "/" + x.rel !== exact[1] + "/" + exact[2]) out.push(file(c, x.rel, n ? +n[1] : 0)); });
        if (s.length > 1 && !p) out.push({ b: "Look for “" + (s.length > 40 ? s.slice(0, 40) + "…" : s) + "” inside all files", s: "", icon: "search", go: () => { Object.assign(Q, { uses: null, q: s, word: false, re: false, set: (Q.set || 0) + 1 }); toView("search"); search(); } }); return out;
      }
      function drawQuick() {
        const q = els.go.value, l = options(q); if (quick) quick.remove(); quick = h("div", "cd-hits"); quick.setAttribute("role", "listbox"); picked = Math.min(picked, Math.max(0, l.length - 1)); quick.items = l;
        l.forEach((x, i) => { const b = h("button", i === picked ? "on" : ""); b.type = "button"; b.tabIndex = -1; b.setAttribute("role", "option"); b.append(x.icon ? icon(x.icon) : x.rel ? h("span", "cd-mono", BADGE[S.langOf(x.rel)] || "·") : "", h("b", "", x.b), h("small", "", x.s)); b.addEventListener("mousedown", (e) => { e.preventDefault(); choose(i); }); quick.append(b); });
        if (!l.length) quick.append(h("p", "", q[0] === "@" ? "No function like this in the file that's open." : q[0] === ":" ? "Type the number of a line." : q.trim() ? "Nothing found." : "A file, a page like Cart-Show or its address. @ finds a function in the file, : a line.")); els.goBox.append(quick); const on = quick.querySelector(".on"); if (on) on.scrollIntoView({ block: "nearest" });
      }
      const closeQuick = () => { if (quick) { quick.remove(); quick = null; } picked = 0; };
      const choose = (i) => { const x = quick && quick.items[i]; if (!x) return; closeQuick(); els.go.value = ""; els.go.blur(); x.go(); const f = now && now.view; if (f) f.body.focus({ preventScroll: true }); };

      /* ---------- taking the code along ---------- */
      function menu() {
        const had = els.takeBox.querySelector(".cd-menu"); if (had) { had.remove(); return; } const m = h("div", "cd-menu"), item = (t, p, fn, off) => { const b = h("button"); b.type = "button"; b.disabled = !!off; b.append(h("b", "", t), h("small", "", p)); b.addEventListener("click", () => { m.remove(); fn(); }); m.append(b); }, f = now && now.t.kind === "file" && now.text !== undefined ? now.t : null;
        item("Copy this file for an AI", f ? f.rel.split("/").pop() + ", with where it is and which cartridge runs" : "Open a file first", () => { clip(R.forAI({ version, path, ask: "Explain in plain words what this code does, and what to watch out for when changing it.", files: [{ path: f.cart + "/" + f.rel, text: now.text, others: having(f.rel) }] }), "Copied for an AI"); }, !f);
        item("Copy it with the files it uses", f ? "So the AI can follow what's called" : "Open a file first", async () => { const out = [{ path: f.cart + "/" + f.rel, text: now.text, others: having(f.rel) }]; let n = now.text.length; for (const u of now.uses) { if (u.to.missing || out.some((x) => x.path === u.to.cart + "/" + u.to.rel)) continue; const t = await textOf(u.to.cart, u.to.rel).catch(() => ""); if (!t || n + t.length > 2e5) continue; n += t.length; out.push({ path: u.to.cart + "/" + u.to.rel, text: t }); } clip(R.forAI({ version, path, ask: "Explain in plain words what the first file does, and what to watch out for when changing it. The others are what it uses.", files: out }), "Copied " + many(out.length, "file") + " for an AI"); }, !f || !now.uses || !now.uses.length);
        item("Save the code to your computer…", "All files in a folder, for VS Code or an AI agent. Saving again only brings what changed.", takeAll); els.takeBox.append(m); const b = m.querySelector("button:not(:disabled)"); if (b) b.focus();
      }
      let taking = null;
      function takeAll() {
        const a = h("div", "cd-ask"), d = h("div"), l1 = h("div"), sel = h("select"), t = h("label", "cd-tick"), c = h("input"), info = h("p"), end = h("div", "cd-line end"), prog = h("div"), bad = h("p", "bad"); const quit = () => { if (taking) taking.abort(); taking = null; a.remove(); els.list.focus({ preventScroll: true }); };
        a.setAttribute("role", "dialog"); a.setAttribute("aria-label", "Save the code to your computer"); a.quit = quit; c.type = "checkbox"; t.append(c, "Also pictures and built files for the browser (static)"); sel.setAttribute("aria-label", "Which cartridges"); [[path.length ? "path" : "", "The cartridges on the path of " + site], ["all", "All cartridges"]].filter((x) => x[0]).forEach(([k, n]) => { const o = h("option", "", n); o.value = k; sel.append(o); }); l1.append(sel); sel.className = "btn"; bad.hidden = prog.hidden = true;
        const v = version, o = () => ({ version: v, live: !!(chosen() || {}).active, at: readAt, site, path, files, carts: (sel.value === "path" ? path.concat("modules") : Object.keys(files)).filter((x) => files[x]), built: c.checked, text: textOf, signal: taking && taking.signal, step: (n, of) => { prog.replaceChildren(h("p", "", n.toLocaleString("en") + " of " + many(of, "file") + "…"), bar(n / of)); } });
        const count = () => { const l = L.codeOut.pick(o()); info.textContent = many(l.length, "file") + ", " + L.logs.size(l.reduce((n, x) => n + x.size, 0)) + ". Nothing is changed in BM. A file ABOUT.md explains to people and AI agents how the cartridges belong together."; }; sel.addEventListener("change", count); c.addEventListener("change", count); count();
        const run = async (fn) => { taking = new AbortController(); const mine = taking; [...end.children, sel, c].forEach((b) => { if (b !== stop) b.disabled = true; }); bad.hidden = true; prog.hidden = false; prog.replaceChildren(h("p", "", "Starting…")); let done = ""; try { done = await fn(o()); } catch (e) { if (!mine.signal.aborted) { bad.textContent = why(e, "all files"); bad.hidden = false; } } if (!a.isConnected) return; taking = null; [...end.children, sel, c].forEach((b) => { b.disabled = false; }); prog.hidden = !done; if (done) { prog.replaceChildren(h("p", "", done)); stop.textContent = "Close"; } };
        const names = (l, what) => l && l.length ? " " + many(l.length, "file") + " couldn't be " + what + ": " + l.slice(0, 3).join(", ") + (l.length > 3 ? "…" : "") : "", lost = (r) => names(r.lost, "read") + names(r.failed, "written") + (r.older && r.older.length ? " What an earlier copy has of " + r.older.slice(0, 5).join(", ") + (r.older.length > 5 ? " and others" : "") + " stayed as it was." : ""), stop = button("Cancel", quit, "flat");
        const zip = button("Download as ZIP", () => run(async (x) => { const r = await L.codeOut.zip(x), u = URL.createObjectURL(r.blob), k = h("a"); k.href = u; k.download = "code-" + v.replace(/[^\w.-]+/g, "_") + ".zip"; d.append(k); k.click(); k.remove(); setTimeout(() => URL.revokeObjectURL(u), 60e3); return many(r.n, "file") + " are in the ZIP." + lost(r); }), ""); end.append(stop, zip);
        if (L.codeOut.canFolder()) end.append(button("Choose a folder", () => run(async (x) => { const r = await L.codeOut.folder(x); return r ? "In the folder “" + r.name + "”: " + many(r.written, "file") + " written" + (r.kept ? ", " + r.kept.toLocaleString("en") + " were already the same" : "") + (r.gone ? ", " + r.gone.toLocaleString("en") + " gone from BM removed" : "") + "." + lost(r) : ""; }), "primary")); else zip.classList.add("primary");
        d.append(h("h3", "", "Save the code to your computer"), l1, t, info, prog, bad, end); a.append(d); a.addEventListener("mousedown", (e) => { if (e.target === a && !taking) quit(); }); box.append(a); end.lastChild.focus();
      }

      /* ---------- the line at the bottom: the site's path ---------- */
      let footKey = "";
      function foot() {
        const t = now && now.view && cur, k = JSON.stringify([path, !!files, site, typing, t && t.id, notes.length, view, !!K.ctl && [K.done, K.of]]); if (k === footKey) return; footKey = k; els.foot.replaceChildren();
        if (files && path.length) { els.foot.append(h("span", "", "Path of " + site)); path.forEach((c, i) => { if (i) els.foot.append(icon("next")); const b = h("button", files[c] ? "" : "gone", c); b.type = "button"; b.title = files[c] ? (i ? "BM looks here after " + path[i - 1] : "BM looks here first") + "." : "Not in this code version"; b.addEventListener("click", () => { if (!files[c]) return; opened.add(c + "|"); only = "all"; toView("files"); toSee = c + "|"; paint(); }); els.foot.append(b); }); }
        else if (files) askPath(); const say = K.ctl ? "Copying " + K.done.toLocaleString("en") + " of " + many(K.of, "file") : t && t.kind === "file" ? "Click a line's number to write a note" : ""; if (say) els.foot.append(h("span", "end", say));
      }
      function askPath() {
        if (!site || site === "Site") { els.foot.append(h("span", "", "Choose a site in the picker above BM's menu to see which file runs")); return; }
        if (!typing) { els.foot.append(h("span", "", "BM didn't give the cartridge path of " + site + "."), link("Paste it", () => { typing = true; foot(); const i = els.foot.querySelector("input"); if (i) i.focus(); })); return; }
        const i = field("Cartridge path of " + site, { maxLength: 4000, placeholder: "app_custom:app_storefront_base" }), use = () => { const l = C.order(i.value); typing = false; if (l.length) { Src.setPath(site, l); usePath(l); enter(); mainKey = ""; } paint(); };
        i.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); use(); } else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); typing = false; paint(); } }); els.foot.append(i, link("Use", use));
      }

      /* ---------- opening and closing ---------- */
      function inks() { if (!box) return; const dark = !!ctx.dark, bg = getComputedStyle(box).getPropertyValue("--bg").trim(); Object.entries(INKS).forEach(([k, l]) => { let c = l[dark ? 1 : 0]; if (/^#[\da-f]{6}$/i.test(bg)) try { c = E.ensureContrast(c, [bg], 4.5); } catch (e) {} box.style.setProperty("--s-" + k, c); }); }
      function build() {
        style = style || ctx.ui.css(STYLE); box = h("div", "cd"); box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", "Code"); els = {}; sideKey = headKey = tabKey = mainKey = footKey = "";
        const top = h("div", "cd-top"), mid = h("div", "cd-mid"), rail = h("nav", "cd-rail"), sideBox = h("div", "cd-side"), grip = h("div", "cd-grip"), mainBox = h("section", "cd-main");
        els.version = h("select"); els.version.hidden = true; els.version.setAttribute("aria-label", "Code version"); els.version.addEventListener("change", () => { trail = []; ahead = []; opened.clear(); read(els.version.value); });
        els.goBox = h("div", "cd-go"); els.go = field("Go to a file or a page", { placeholder: "Go to a file, or a page like Cart-Show", maxLength: 3000 }); els.goBox.append(icon("lens"), els.go, h("kbd", "", "Ctrl P"));
        els.go.addEventListener("input", () => { picked = 0; drawQuick(); }); els.go.addEventListener("focus", drawQuick); els.go.addEventListener("blur", closeQuick);
        els.go.addEventListener("keydown", (e) => { if (/^Arrow(Up|Down)$/.test(e.key)) { e.preventDefault(); e.stopPropagation(); if (!quick) { drawQuick(); return; } const n = quick.items.length; if (n) { picked = (picked + (e.key === "ArrowDown" ? 1 : -1) + n) % n; drawQuick(); } } else if (e.key === "Enter") { e.preventDefault(); if (!quick) drawQuick(); choose(picked); } else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); if (els.go.value) { els.go.value = ""; drawQuick(); } else { els.go.blur(); els.list.focus({ preventScroll: true }); } } });
        els.say = h("span", "cd-say"); els.say.setAttribute("role", "status"); els.again = tool("again", "Read the list of files again", () => read(version, true)); els.takeBox = h("div"); els.takeBox.style.position = "relative"; els.take = button("Copy or save", menu, "flat"); els.take.append(icon("down")); els.takeBox.append(els.take);
        top.append(L.title("code", "Code"), els.version, els.say, els.goBox, els.takeBox, els.again, tool("x", "Close", close));
        els.rail = VIEWS.map(([k, t]) => { const b = h("button"); b.type = "button"; b.dataset.k = k; b.append(icon(k), h("span", "", t)); b.addEventListener("click", () => toView(k)); return b; }); rail.append(...els.rail); rail.setAttribute("aria-label", "What to see");
        els.head = h("div", "cd-head"); els.list = h("div", "cd-list"); els.list.tabIndex = -1; sideBox.append(els.head, els.list); els.tabs = h("div", "cd-tabs"); els.body = h("div"); els.body.style.display = "contents"; mainBox.append(els.tabs, els.body); els.foot = h("div", "cd-foot");
        const wide = (n) => { P.side = Math.max(220, Math.min(640, Math.round(n))); mid.style.setProperty("--side", P.side + "px"); }; wide(P.side || 330); grip.tabIndex = 0; grip.setAttribute("role", "separator"); grip.setAttribute("aria-orientation", "vertical"); grip.setAttribute("aria-label", "Width of the list"); grip.addEventListener("pointerdown", (e) => { e.preventDefault(); grip.setPointerCapture(e.pointerId); const from = e.clientX - P.side, move = (y) => wide(y.clientX - from); grip.addEventListener("pointermove", move); grip.addEventListener("pointerup", () => { grip.removeEventListener("pointermove", move); pref({ side: P.side }); }, { once: true }); });
        grip.addEventListener("keydown", (e) => { if (/^Arrow(Left|Right)$/.test(e.key)) { e.preventDefault(); wide(P.side + (e.key === "ArrowRight" ? 20 : -20)); pref({ side: P.side }); } });
        mid.append(rail, sideBox, grip, mainBox); box.append(top, mid, els.foot); ["keydown", "keyup", "keypress"].forEach((t) => box.addEventListener(t, (e) => { if (t === "keydown") key(e); e.stopPropagation(); }));
        box.addEventListener("mousedown", (e) => { const m = els.takeBox.querySelector(".cd-menu"); if (m && !els.takeBox.contains(e.target)) m.remove(); if (card && !card.contains(e.target)) hush(); }); ctx.ui.layer.append(box); inks();
      }
      function key(e) {
        if (e.isComposing) return; const mod = e.ctrlKey || e.metaKey, typing_ = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName), stop = () => e.preventDefault(), a = box.querySelector(".cd-ask"), m = els.takeBox.querySelector(".cd-menu");
        if (a) { if (e.key === "Escape") { stop(); a.quit(); } else if (e.key === "Tab") ring(e, a); return; }
        if (mod && e.shiftKey && e.code === "KeyF") { stop(); const s = String(getSelection()).trim(); if (s && s.length < 200 && !s.includes("\n")) Object.assign(Q, { q: s, uses: null, set: (Q.set || 0) + 1 }); toView("search"); return; }
        if (mod && !e.altKey && !e.shiftKey && e.code === "KeyF") { stop(); if (now && now.view) { const s = String(getSelection()).trim(); openFind(s && s.length < 200 && !s.includes("\n") ? s : ""); } else toView("search"); return; }
        if (mod && !e.altKey && !e.shiftKey && e.code === "KeyP") { stop(); els.go.value = ""; els.go.focus(); drawQuick(); return; } if (mod && !e.altKey && !e.shiftKey && e.code === "KeyG") { stop(); els.go.value = ":"; els.go.focus(); drawQuick(); return; }
        if (mod && !e.altKey && !e.shiftKey && e.code === "KeyA" && now && now.view && e.target === now.view.body) { stop(); now.view.all(); return; }
        if (e.altKey && !mod && !e.shiftKey && /^Arrow(Left|Right)$/.test(e.key) && !typing_) { stop(); travel(e.key === "ArrowLeft" ? -1 : 1); return; } if (e.altKey && !mod && /^Arrow(Up|Down)$/.test(e.key) && cur && cur.item && !typing_) { stop(); nextItem(e.key === "ArrowDown" ? 1 : -1); return; }
        if (e.altKey && !mod && !e.shiftKey && e.code === "KeyW") { stop(); if (cur) shut(cur); return; } if (e.key === "F7" && now && now.view) { stop(); now.view.step(e.shiftKey ? -1 : 1); return; }
        if (e.key === "Escape") { stop(); if (m) { m.remove(); els.take.focus(); } else if (card) hush(); else if (F.open && now && now.view) { F.open = false; finder(); now.view.body.focus({ preventScroll: true }); } else close(); return; }
        if (m && /^Arrow(Up|Down)$/.test(e.key)) { stop(); const l = [...m.querySelectorAll("button:not(:disabled)")], i = l.indexOf(e.target); (l[i + (e.key === "ArrowDown" ? 1 : -1)] || l[0]).focus(); return; }
        const rows = [...els.list.querySelectorAll(".cd-r, .cd-hit")], on = rows.indexOf(e.target);
        if (on >= 0 && !mod && !e.altKey) { const r = rows[on], open_ = r.getAttribute("aria-expanded"); if (/^Arrow(Up|Down)$/.test(e.key)) { stop(); const n = rows[on + (e.key === "ArrowDown" ? 1 : -1)]; if (n) n.focus(); return; } if (e.key === "ArrowRight" && open_ === "false" || e.key === "ArrowLeft" && open_ === "true") { stop(); r.click(); return; } if (e.key === "ArrowLeft") { const d = +r.style.getPropertyValue("--d") || 0; for (let i = on - 1; i >= 0; i--) if ((+rows[i].style.getPropertyValue("--d") || 0) < d) { stop(); rows[i].focus(); return; } } }
        if (e.target === els.list && e.key === "ArrowDown" && rows[0]) { stop(); rows[0].focus(); return; } if (e.key === "Tab") ring(e, box);
      }
      const ring = (e, el) => { const f = [...el.querySelectorAll("button, select, input, textarea, a[href], [tabindex='0']")].filter((y) => !y.disabled && y.tabIndex >= 0 && y.getClientRects().length); if (f.length && e.target === f[e.shiftKey ? 0 : f.length - 1]) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); } };
      // Somebody switched the tool off while a note was being written: its text waits until Code is opened again.
      const putAway = () => { if (box && writing && writing.text.trim()) L.mem.set(Src.memory("draft"), writing); writing = null; close(); };
      async function unfinished(go_) {
        const d = await L.mem.get(Src.memory("draft")), i = d && d.path ? d.path.indexOf("/") : -1; if (i < 0 || !box || !files || !meta(d.path.slice(0, i), d.path.slice(i + 1))) return;
        L.mem.drop(Src.memory("draft")); writing = d; if (go_) { openFile(d.path.slice(0, i), d.path.slice(i + 1), d.line); flash("The note you didn't finish is still here"); }
      }
      // at: "app_x/cartridge/scripts/a.js:12", "Cart-Show", or words to look for.
      async function open(at) {
        const m = typeof at === "string" && /^([\w.-]+)\/(cartridge\/.+?)(?::(\d+))?$/.exec(at);
        if (!box) { site = L.siteId() || ""; back = document.activeElement; build(); ctx.ui.dock.style.visibility = "hidden"; els.list.focus({ preventScroll: true }); await Promise.all([loadNotes(), lastDesk()]); if (!box) return; if (m || at) view = "files"; await read(); if (!box) return; await unfinished(!at); if (!box) return; }
        if (!files || !at) { paint(); return; }
        if (m) { if (meta(m[1], m[2])) openFile(m[1], m[2], +m[3] || 0); else { flash("This file isn't in " + version); els.go.value = C.parts(m[2])[0]; els.go.focus(); drawQuick(); } return; }
        const p = R.pageOf(at); if (p) { toView("page"); follow(p); return; } const l = C.find(all, at); if (l.length && C.parts(l[0].rel)[0].toLowerCase() === at.split("/").pop().toLowerCase()) { openFile(l[0].on[0] || l[0].off[0], l[0].rel); return; } els.go.value = at; els.go.focus(); drawQuick();
      }
      function close() {
        if (!box) return; if (writing && writing.text.trim() && !confirm("You're still writing a note. Close without saving it?")) return;
        me++; keepDesk(); [Q.ctl, K.ctl, H.ctl, taking].forEach((c) => c && c.abort()); Q.ctl = K.ctl = H.ctl = taking = null; hush(); closeQuick(); if (now && now.view) now.view.gone(); if (frame) cancelAnimationFrame(frame); frame = 0; clearTimeout(wordTimer); word = ""; writing = null; now = null; box.remove(); box = null; els = {};
        vers = files = cur = null; all = []; path = []; byRel = new Map(); warmth = null; version = problem = ""; tabs = []; trail = []; ahead = []; reading = typing = false; view = "files"; only = "all"; opened.clear(); F.open = false; calm(); usePathOff(); ctx.ui.dock.style.visibility = "";
        if (back && back.isConnected && back.focus) try { back.focus({ preventScroll: true }); } catch (e) {}
      }
      const usePathOff = () => { Object.assign(Q, { list: [], n: 0, did: false, ask: null, uses: null }); Object.assign(G, { p: null, res: null, names: null, bad: "", q: "" }); Object.assign(X, { side: null, cmp: null, items: null, bad: "", others: [], other: "" }); Object.assign(H, { list: null, bad: "", code: null, ask: 0 }); Object.assign(K, { at: 0, id: "", ask: 0, bad: "", news: null }); };
      L.tools.code = { open: (id) => open(id === "code" ? "" : id), items: [{ id: "code", t: "Code", s: L.keyText("code"), w: "cartridge path code version compare diff file source controller template override hooks steptypes deployment active live upload review changes history search editor vs code" }] };
      ctx.signal.addEventListener("abort", putAway);
      return {
        update(c) { ctx = c; inks(); },
        busy: () => !!(box && (writing && writing.text.trim() || taking)),
        stop() { putAway(); deaf(); if (style) style.remove(); delete L.tools.code; },
        ask(msg) { if (msg.type === "toggle" && box) { close(); return { ok: true }; } if (msg.type === "open" || msg.type === "toggle") { open(); return { ok: true }; } return { ok: false }; }
      };
    }
  });
})();
