// Themes: the built-in set, the user's own, and the parts the editor changes.
"use strict";
const test = require("node:test");
const assert = require("node:assert");
global.window = global.window || global;
require("../shared.js");
const E = window.SFCCTHEMER;
const HOST = "abcd-001.demandware.net";
const settings = (patch) => E.normalizeSettings(Object.assign({ version: 2 }, patch)).settings;

test("every built-in theme is readable in light and in dark", () => {
  for (const p of E.PRESETS) for (const mode of ["light", "dark"]) {
    const t = E.normalizeTheme(Object.assign({}, p, { mode })), T = E.themeTokens(t), k = T.tok, at = p.name + ", " + mode + ": ";
    for (const bg of ["page", "card", "raised"]) {
      assert.ok(E.contrast(k.text, k[bg]) >= 7, at + "text on " + bg);
      assert.ok(E.contrast(k.muted, k[bg]) >= 4, at + "faint text on " + bg);
    }
    for (const bg of ["page", "card"]) assert.ok(E.contrast(k.link, k[bg]) >= 4.5, at + "links on " + bg);
    assert.ok(E.contrast(E.readable(t.accent), t.accent) >= 4.5, at + "buttons");
    if (t.headerGradient) assert.ok(E.contrast(E.readableOnGradient(t.gradFrom, t.gradTo), t.gradFrom) >= 4.5, at + "header");
  }
});

test("built-in themes: own id and name, no id an old theme had, nothing lost in storage", () => {
  const ids = E.PRESETS.map((p) => p.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(new Set(E.PRESETS.map((p) => p.name)).size, ids.length);
  for (const p of E.PRESETS) {
    assert.ok(!(p.id in E.OLD_PRESETS), p.id + " would take over the look of the old theme");
    assert.ok(E.sameLook(p, E.normalizeTheme(p)), p.name);
  }
});

test("a BM on a theme we no longer ship keeps its look and its name", () => {
  const theme = E.normalizeTheme({ accent: "#7c3aed", gradFrom: "#7c3aed", gradTo: "#db2777", surfaceTint: "#f7f5ff" });
  const s = settings({ domains: { [HOST]: { theme, presetId: "grape" }, "b.demandware.net": { theme, presetId: "grape" } } });
  assert.deepEqual(s.customThemes.map((t) => [t.id, t.name]), [["grape", "Grape Soda"]]);
  assert.ok(E.sameLook(s.customThemes[0], theme));
  assert.deepEqual(s.domains[HOST].theme, theme);
  assert.deepEqual(E.normalizeSettings(s).settings, s, "once, not at every start");
  // deleted since: it stays deleted
  s.customThemes = []; s.domains[HOST].presetId = s.domains["b.demandware.net"].presetId = null;
  assert.equal(E.normalizeSettings(s).settings.customThemes.length, 0);
  for (const id of ["ink", "constructor", 5, null]) assert.equal(settings({ domains: { [HOST]: { theme, presetId: id } } }).customThemes.length, 0);
});

test("built-in themes can be deleted; only known ones are remembered", () => {
  assert.deepEqual(settings({}).hiddenThemes, []);
  assert.deepEqual(settings({ hiddenThemes: ["pine", "ink", "pine", "nope", 3] }).hiddenThemes, ["ink", "pine"]);
  assert.deepEqual(settings({ hiddenThemes: "ink" }).hiddenThemes, []);
});

test("light or dark doesn't make it another theme", () => {
  const p = E.PRESETS[1];
  assert.ok(E.sameLook(p, Object.assign({}, p, { mode: "dark" })));
  assert.ok(!E.sameLook(p, Object.assign({}, p, { accent: "#123456" })));
  assert.ok(!E.sameLook(p, E.withPart(p, "menu", "#123456")));
  assert.ok(E.sameLook(p, E.withPart(E.withPart(p, "menu", "#123456"), "menu", null)), "changed and put back");
  assert.ok(E.sameLook(E.DEFAULT_SETTINGS.seedTheme, E.PRESETS.find((x) => x.id === "harbor")), "a new BM starts on a theme from the list");
});

test("parts: what's shown, and changing one leaves the others alone", () => {
  const t = E.normalizeTheme(E.PRESETS.find((p) => p.id === "harbor"));
  const look = (x) => Object.fromEntries(E.PARTS.map((p) => [p.key, E.partOf(x, p.key).color]));
  for (const mode of ["light", "dark"]) for (const p of E.PARTS) {
    const before = Object.assign({}, t, { mode }), after = E.withPart(before, p.key, "#336699");
    assert.deepEqual(E.partOf(after, p.key), { color: "#336699", to: "", own: true }, mode + " " + p.key);
    if (p.key === "accent" || p.key === "content") continue;          // others follow these two
    assert.deepEqual(look(after), Object.assign(look(before), { [p.key]: "#336699" }), mode + " " + p.key);
    const back = E.withPart(after, p.key, null);
    assert.equal(E.partOf(back, p.key).own, false, p.key + " follows the theme again");
  }
});

test("the page has a colour for light and one for dark", () => {
  const t = E.normalizeTheme(E.PRESETS[2]);
  const light = E.withPart(t, "content", "#fafafa"), dark = E.withPart(Object.assign({}, light, { mode: "dark" }), "content", "#101010");
  assert.equal(dark.surfaceTint, "#fafafa");
  assert.equal(dark.darkSurface, "#101010");
  // an old theme's page colour, the same in both, gives way to the new one
  const old = E.normalizeTheme({ sections: { content: { on: true, color: "#ffeeee" } } });
  assert.equal(E.partOf(old, "content").color, "#ffeeee");
  assert.equal(E.partOf(E.withPart(old, "content", "#ffffff"), "content").color, "#ffffff");
});

test("a theme made in light mode fits dark mode, and the other way round", () => {
  const base = E.normalizeTheme(E.PRESETS[2]), LIGHT = ["#ffffff", "#fbf6e6", "#eaf1fa", "#e4e6e9", "#ffd1dc"], DEEP = ["#000000", "#16263a", "#241517", "#2a2e33"];
  const inMode = (t, mode) => Object.assign({}, t, { mode });
  for (const key of ["content", "card", "rail", "menu"]) {
    for (const c of LIGHT) {
      const t = E.withPart(inMode(base, "light"), key, c), night = E.partOf(inMode(t, "dark"), key);
      assert.equal(E.partOf(t, key).color, c);
      assert.ok(E.contrast("#ffffff", night.color) >= 8, key + " " + c + " in dark: " + night.color);
      assert.ok(E.adapted(inMode(t, "dark"), key) && !E.adapted(t, key));
    }
    for (const c of DEEP) {
      const t = E.withPart(inMode(base, "dark"), key, c), day = E.partOf(inMode(t, "light"), key);
      assert.equal(E.partOf(t, key).color, c);
      assert.ok(E.contrast("#181818", day.color) >= 11, key + " " + c + " in light: " + day.color);
    }
  }
  // cards still stand out from the page
  const both = E.withPart(E.withPart(base, "content", "#fbf6e6"), "card", "#ffffff");
  assert.ok(E.contrast(E.partOf(inMode(both, "dark"), "content").color, E.partOf(inMode(both, "dark"), "card").color) > 1.08);
  // a dark menu on a light page is a choice: it stays dark in dark mode
  assert.equal(E.partOf(inMode(E.withPart(base, "menu", "#12395b"), "dark"), "menu").color, "#12395b");
  // the header: strong colours work in both modes, a white one doesn't
  assert.equal(E.partOf(inMode(E.withPart(base, "header", "#f0b429"), "dark"), "header").color, "#f0b429");
  assert.ok(E.contrast("#ffffff", E.partOf(inMode(E.withPart(base, "header", "#ffffff"), "dark"), "header").color) > 10);
  assert.ok(E.contrast("#1c1f23", E.partOf(inMode(E.withPart(base, "button", "#17191c"), "dark"), "button").color) > 8, "a black button on a dark card");
});

test("a colour chosen in the other mode stays, the rest follows", () => {
  const t = E.normalizeTheme(E.PRESETS[2]), mode = (x, m) => Object.assign({}, x, { mode: m });
  let x = E.withPart(mode(t, "light"), "card", "#fbf6e6");
  const first = E.partOf(mode(x, "dark"), "card").color;
  x = E.withPart(x, "card", "#eaf1fa");
  assert.notEqual(E.partOf(mode(x, "dark"), "card").color, first, "not chosen: it follows");
  x = E.withPart(mode(x, "dark"), "card", "#241517");
  assert.equal(E.partOf(mode(x, "light"), "card").color, "#eaf1fa");
  x = E.withPart(mode(x, "light"), "card", "#ffffff");
  assert.equal(E.partOf(mode(x, "dark"), "card").color, "#241517", "chosen: it stays");
  x = E.withPart(x, "card", null);
  for (const m of ["light", "dark"]) assert.equal(E.partOf(mode(x, m), "card").own, false, "automatic again, in both");
  assert.deepEqual(E.normalizeTheme(x), x, "nothing lost in storage");
  assert.ok(E.sameLook(E.normalizeCustom(JSON.parse(JSON.stringify(x))), x));
});

test("older themes have one colour for both modes: the other one is made for them", () => {
  const sections = { card: { on: true, color: "#ffffff" }, menu: { on: true, color: "#ffffff" } };
  const light = E.normalizeTheme({ mode: "dark", sections }, "light");
  assert.ok(E.contrast("#ffffff", E.partOf(light, "card").color) > 9);
  assert.equal(E.partOf(Object.assign({}, light, { mode: "light" }), "card").color, "#ffffff");
  // made in dark mode, now shown in light, on a BM that uses it
  const night = { id: "n1", name: "Night", mode: "dark", sections: { card: { on: true, color: "#1b2836" } } };
  const s = settings({ customThemes: [night], domains: { [HOST]: { presetId: "n1", theme: Object.assign({}, night, { mode: "light" }) } } });
  const t = s.domains[HOST].theme;
  assert.ok(E.contrast("#181818", E.partOf(t, "card").color) > 12, "light in light mode");
  assert.equal(E.partOf(Object.assign({}, t, { mode: "dark" }), "card").color, "#1b2836");
  assert.ok(E.sameLook(t, s.customThemes[0]));
  assert.deepEqual(E.normalizeSettings(s).settings, s, "once, not at every start");
});

test("header: one colour, two, or none", () => {
  const t = E.normalizeTheme(E.PRESETS[2]);
  const two = E.withPart(t, "header", "#112233", "#445566");
  assert.deepEqual(E.partOf(two, "header"), { color: "#112233", to: "#445566", own: true });
  assert.equal(E.partOf(E.withPart(two, "header", "#112233"), "header").to, "");
  assert.equal(E.withPart(two, "header", null).headerGradient, false);
  const old = E.normalizeTheme({ sections: { header: { on: true, color: "#aa0000" } } });
  assert.equal(E.partOf(old, "header").color, "#aa0000");
  assert.equal(E.partOf(E.withPart(old, "header", "#00aa00"), "header").color, "#00aa00");
  assert.equal(E.partOf(E.withPart(t, "header", "red;}"), "header").own, false, "not a colour: none");
});

test("share code: your own themes, and nothing else", () => {
  const s = settings({ domains: { [HOST]: { theme: {} } }, customThemes: [Object.assign({ id: "a", name: "Night shift" }, E.withPart(E.PRESETS[3], "menu", "#123456"))] });
  const code = E.exportConfig(s);
  assert.ok(!code.includes(HOST));
  const to = settings({ customThemes: [{ name: "Night shift" }] });
  assert.deepEqual(E.importConfig(to, code), { ok: true, added: 1 });
  assert.equal(to.customThemes[1].name, "Night shift 2");
  assert.ok(E.sameLook(to.customThemes[1], s.customThemes[0]));
  assert.equal(E.importConfig(to, "hello").ok, false);
});

test("the popup is readable in the colours of any theme", () => {
  const own = ["#ffffff", "#000000", "#ffff00", "#00ff66", "#ff00aa", "#808080", "#377adc"].map((accent) => ({ name: accent, accent }));
  for (const p of E.PRESETS.concat(own)) for (const dark of [false, true]) {
    const v = E.popupColors(E.normalizeTheme(p), dark), fg = dark ? "#eceef0" : "#14171c";
    const least = (a, b, n) => assert.ok(E.contrast(a, b) >= n, p.name + (dark ? ", dark: " : ", light: ") + a + " on " + b + " is under " + n);
    for (const bg of ["--bg", "--card"]) {
      least(fg, v[bg], 7);
      for (const k of ["--mut", "--accent"]) least(v[k], v[bg], 4.49);
      for (const k of ["--fill", "--line-strong"]) least(v[k], v[bg], 2.99);
    }
    least(fg, v["--card-hover"], 7); least(fg, v["--accent-soft"], 4.5);
    least(v["--accent"], v["--accent-soft"], 3);
    least(v["--on-fill"], v["--fill"], 4.5); least(v["--on-fill"], v["--fill-hover"], 4.5);
  }
});

test("settings changed in two places at once: both changes stay", () => {
  const look = (mode) => ({ theme: { mode } }), own = (id, name) => ({ id, name, accent: "#336699" });
  const base = settings({ domains: { [HOST]: look("light"), "gone.demandware.net": look("light") }, customThemes: [own("c-a", "One")], labs: {} });
  const merge = (mine, theirs) => {
    const m = E.clone(base), t = E.clone(base); mine(m); theirs(t);
    return E.normalizeSettings(E.mergeSettings(base, m, t)).settings;
  };
  let s = merge((x) => { x.domains[HOST].theme.accent = "#aa0000"; x.customThemes[0].name = "Mine"; },
    (x) => { x.domains["new.demandware.net"] = E.clone(x.domains[HOST]); delete x.domains["gone.demandware.net"]; x.labs.logs = true; x.domains[HOST].theme.mode = "dark"; x.customThemes.push(E.normalizeCustom(own("c-b", "Two"))); });
  assert.deepEqual(Object.keys(s.domains), [HOST, "new.demandware.net"]);
  assert.equal(s.labs.logs, true);
  assert.deepEqual([s.domains[HOST].theme.accent, s.domains[HOST].theme.mode], ["#aa0000", "dark"]);
  assert.deepEqual(s.customThemes.map((t) => t.name), ["Mine", "Two"]);
  s = merge((x) => { x.enabled = false; x.domains["gone.demandware.net"].label = "Mine"; }, (x) => { delete x.domains["gone.demandware.net"]; });
  assert.equal(s.enabled, false);
  assert.deepEqual(Object.keys(s.domains), [HOST], "what's removed there doesn't come back");
  assert.equal(merge((x) => { x.domains[HOST].theme.accent = "#aa0000"; }, (x) => { x.domains[HOST].theme.accent = "#00aa00"; }).domains[HOST].theme.accent, "#aa0000", "the same thing in both: ours");
  assert.deepEqual(merge(() => {}, () => {}), base);
});

test("switching dark mode twice always gives back what was there", () => {
  const at = (c, systemDark) => (c.original ? "own " : "") + c.theme.mode;
  for (const systemDark of [true, false]) for (const [name, start] of [["own light", { original: true, theme: { mode: "light" } }], ["own dark", { original: true, theme: { mode: "dark" } }], ["own auto", { original: true, theme: { mode: "auto" } }], ["auto", { theme: { mode: "auto" } }], ["light", { theme: { mode: "light" } }], ["dark", { theme: { mode: "dark" } }]]) {
    const c = settings({ domains: { [HOST]: start } }).domains[HOST], dark = () => !c.original && (c.theme.mode === "dark" || c.theme.mode === "auto" && systemDark), was = dark();
    E.flipDark(c, systemDark); assert.equal(dark(), !was, name + " once, system " + systemDark);
    const kept = E.normalizeSettings({ version: 2, domains: { [HOST]: JSON.parse(JSON.stringify(c)) } }).settings.domains[HOST];
    assert.equal(kept.back, c.back, "it's stored");
    E.flipDark(c, systemDark); assert.equal(at(c), name, name + " twice, system " + systemDark);
  }
  // The computer went from dark to light meanwhile: the switch still does what it says.
  const c = settings({ domains: { [HOST]: { theme: { mode: "auto" } } } }).domains[HOST];
  E.flipDark(c, true); assert.equal(c.theme.mode, "light");
  E.flipDark(c, false); assert.equal(c.theme.mode, "dark");
  E.flipDark(c, false); assert.equal(c.theme.mode, "auto");
});
