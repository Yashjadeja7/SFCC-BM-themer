# Rule pack

`rules.json` is the list of fixes the extension can download, so a new or
changed Business Manager screen can be fixed for everyone without a new release:
colours (`rules`) and the places our tools look for (`parts`).

- Users turn it on in the popup under **Settings → Rule updates**.
  It is off by default.
- When on, the popup downloads
  `https://raw.githubusercontent.com/Yashjadeja7/SFCC-BM-themer/main/rules/rules.json`
  at most once a day (or on **Check now**). Nothing is sent with the request.
- Publishing a change to this file on `main` is the release.

## Format

```json
{
  "sfccThemerRules": 1,
  "version": "2026-12-03",
  "rules": [
    { "s": "ccbm td.table_detail > span", "p": "fg", "v": "text", "m": "dark" }
  ],
  "parts": {
    "prefs.row": "tr.dw-row"
  }
}
```

### `parts`: when BM moves something a tool needs

The tools find things in BM's pages with the CSS selectors listed as `BM_PARTS`
in [`labs/lib.js`](../labs/lib.js). `parts` replaces one by its name. Unknown
names are ignored and selectors are checked like `s` below. A selector someone
typed in their own popup (**Settings → When BM changes**) wins over this file.
Those marked `press` in `BM_PARTS` (`app.new`) are buttons a tool presses: this file
can't change them, only a new version or the user can.

Leave `parts` out when nothing is broken, and put the same selector in
`BM_PARTS` for the next release. Versions before 3.0.0 ignore `parts`.

### `rules`: colours

| Field | Meaning |
|---|---|
| `s` | CSS selector, max 300 characters. No `{ } ; @ \ < !`, comments or `url(`; brackets and quotes must balance. Invalid rules are dropped. |
| `p` | What to recolour: `fg` (text colour), `bg` (background colour) or `bd` (border colour). |
| `v` | A colour **name** from the user's theme (below). Raw colours are not allowed. |
| `m` | `dark`, `light` or `both` (default `both`). |

Colour names resolve against the user's current theme:

| Name | Dark mode | Light mode |
|---|---|---|
| `text` | main text | main text |
| `muted` | secondary text | secondary text |
| `page` | page background | page tint |
| `card` | card / panel | white |
| `raised` | hover / raised surface | slightly darker tint |
| `inset` | input / inset surface | white |
| `border` | theme border | light grey border |
| `link` | readable accent | readable accent |
| `none` | transparent | transparent |
| `ink` | near-black `#181818` | near-black `#181818` |
| `paper` | white | white |

## Why data, not CSS

The extension writes each declaration itself (`:is(<s>):not(#sfcc-fix){<property>:<colour>!important}`),
so a rule can only recolour what its selector matches. It can't load a URL,
set any other property, or break out of its block, even if this file were
tampered with.

## Adding a rule

1. On the broken BM screen, open the popup → **Theme** → **Fix a page that's hard to read** → **Scan page** → **Report**.
   The report lists the spots plus suggested rules in this format. It contains
   no host name, site id or query string.
2. Paste the report into a GitHub issue, or add the suggested rules here in a PR.
3. Check the rule on a real BM in both modes before merging. Prefer selectors
   scoped under `ccbm` and built from stable BM class names.
4. Bump `version` (date) so users can see the pack changed.

Max 500 rules; the file must stay under 200 KB.
