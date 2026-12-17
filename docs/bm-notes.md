# How Business Manager works: field notes

What this project has learned about Salesforce B2C Commerce Business Manager
(BM): behaviour the extension depends on, and facts gathered while designing
features. Keep it current: when a BM release changes something, or a bug
teaches us something, write it here. If the extension depends on it, add it to
the [BM simulator](../dev/README.md) and a test as well.

How sure we are:

- **Seen**: observed on real instances, or the extension's code depends on it
  and works.
- **Docs**: Salesforce documentation says so (via search summaries; the help
  site can't be fetched from our build environment).
- **Unverified**: believed, but not confirmed. Check before relying on it.

---

## Hosts and environments

| Kind | Host shape | |
| --- | --- | --- |
| Production | starts with `production-`, ends in `.demandware.net` (the middle varies: pod, realm, customer) | Seen |
| Staging | starts with `staging-` | Seen |
| Development | starts with `development-` | Seen |
| On-demand sandbox | `<realm>-<NNN>.dx.commercecloud.salesforce.com` (4-letter realm, 3-digit id) | Seen |
| Older sandboxes | `<realm>-<NNN>.sandbox.<pod>.dx.commercecloud.salesforce.com` | Unverified |

- Production, staging and development form the *primary instance group*
  (PIG); sandboxes are separate. Code and data move staging → production by
  **replication**, which *replaces* rather than merges. Docs
- Customers can put BM behind their own host names (vanity domains). The
  extension then can't guess the environment from the host, which is why every
  BM can be labelled by hand. Unverified how common this is.
- On-demand sandboxes stop on a schedule by default (weekdays at 19:00 UTC); a
  stopped sandbox doesn't answer at all. Docs

## URLs

- BM screens: `/on/demandware.store/Sites-Site/default/<Pipeline>-<Action>`,
  e.g. `ViewApplication-DisplayWelcomePage`. Seen
- BM links carry `csrf_token=…`; it expires after about an hour, so an old
  bookmarked or shared link can fail. Never store or send these URLs whole: the
  extension only keeps the pipeline name. Docs (expiry), Seen (token)
- Storefront pages live **on the same host** on sandboxes and PIG instances:
  `/s/<SiteID>/…` and `/on/demandware.store/Sites-<SiteID>-Site/<locale>/…`.
  BM itself is `Sites-Site` (no site id). The extension must leave storefront
  pages alone (fixed in this branch; before, they got BM's dark mode). Seen
- Page Designer shows the storefront page in an iframe (the canvas) inside BM.
  Seen
- Static files: `/on/demandware.static/…`. Seen
- OCAPI / SCAPI under `/s/-/dw/…` and `/dw/…`. Docs

## The two UIs

Since 26.5 the new UI (internally "Cosmos", SLDS based) is the default; a user
can go back via *My Profile → Preferences → Preferred UI Style*. Many screens
are still the old pages inside the new shell. Docs (default), Seen (mix)

New UI landmarks the extension uses (see `shared.js` `buildModernCSS`,
`buildSectionCSS`):

| Part | Selector | |
| --- | --- | --- |
| App root | `ccbm` | Seen |
| First frame | `<ccbm class="is-loading">` is hidden until BM's navigation module loads, so a page starts blank | Seen |
| Header bar | `.ldsbm-bg-surface-container-3:has(.slds-global-header__item)`, `.slds-global-header` | Seen |
| Icon rail (left) | `.cc-utility-bar`, items `.cc-utility-bar__action`, active `…_active`, flyout `.cc-utility-bar__flyout` | Seen |
| Module menu | `.uda-leftside`, items `.slds-tree__item` | Seen |
| Content | `.ldsbm-content`, `.slds-brand-band` | Seen |
| Script apps | `#bm-root`, filled after load; `.dw-loading-message` and `.dw-progress` while loading | Seen |

Classic landmarks: `table.top_bar`, `td.menu`, `#bm_content_column`,
`h1.overview_title`, `table.infobox`, `td.table_header`, `td.table_detail`,
`td.fielditem2`. Seen (approximately; the simulator copies the shape, not the
exact markup)

The footer shows the release, matched by `/\b(\d{2}\.\d{1,2})\s*\|\s*Mode\b/`
in `content.js` `bmRelease()`. The exact wording around it is Unverified.

## Navigation quirks

- Some menu links (Customer Groups, …) answer with an empty page that only
  redirects: `<meta http-equiv="refresh" content="0; url=…">`. Chrome takes
  about half a second to follow it. Seen (see `content.js`, 2.4.1)
- Script-app screens (`ViewApplication-BM`) show nothing, then a frame with a
  loading mask, then the rows, often after the page's load event. Seen
- The "Demandware With Ease" extension sets `body{opacity:0}` until its
  toolbar loads and marks `<body data-dwithease-toolbar>`. Seen

## Sessions

- BM logs you out after **15 minutes** without a request (PCI DSS). Not
  configurable. Unsaved form input is lost. Docs
- The extension must never keep a session alive artificially: that would
  defeat a security control.

## Time zones

The source of many mistakes: BM shows wall-clock times without saying which
zone they are in.

| What | Zone | |
| --- | --- | --- |
| Promotions, campaigns, slots, Page Designer visibility | **Site** time zone ("all times correspond to the time zone of your site") | Docs |
| Site time zone | Set per site in *Administration → Sites → Manage Sites → (site) → Settings*; new sites default to UTC | Docs |
| Jobs and scheduled processes | **Instance** time zone | Docs |
| Instance time zone | *Administration → Global Preferences*; default UTC | Docs |
| Log files | Day boundaries in GMT | Docs |
| Reports & Dashboards | Realm time zone, default GMT, changed in *Manage Realm* | Docs |
| Storefront Preview date picker (PWA Kit) | Your computer's zone, converted to UTC | Docs |
| OCAPI dates | GMT / UTC | Docs |
| Price book and slot dates | Unverified |

Daylight-saving changes create a missing hour (spring) and a repeated hour
(autumn) in zones that observe them; a campaign set to start at 02:30 on the
spring-forward day doesn't have a real start time.

## Content

Content assets and slots take HTML with *content link functions*, resolved
when the storefront renders: `$url('Pipeline', 'param', 'value')$`,
`$httpUrl(…)$`, `$httpsUrl(…)$`, `$staticlink$`, `$include('Pipeline', …)$`.
A preview outside the storefront can't resolve them. Docs

## Operations

- *Administration → Operations → Change History* lists who changed what;
  entries can take up to 15 minutes to appear. Docs
- Risky buttons, each with BM's own `confirm()` at most: Delete, Start
  (replication), Run Now (jobs), Activate (code versions), Invalidate / Clear
  caches. On production these deserve a second look.

## 2026 changes

- Unified header search and workspaces (August), Utility Bar (September),
  collapsible left navigation (October). Docs
- Product List search accepts up to 1000 product IDs. Docs
- Merchant Agent (AI assistant in BM) generally available from June 2026. Docs
- Commerce Cloud is marketed as *Agentforce Commerce*; the product is still
  B2C Commerce. Docs
- Developer tooling: B2C CLI, Agent Skills and an MCP server
  (`@salesforce/b2c-dx-mcp`) with a safety mode. Docs

## Browser facts that matter here

- Chrome's built-in model (Prompt API, Gemini Nano) needs roughly 22 GB of
  free disk and 16 GB RAM or a capable GPU; availability varies by version.
  Unverified (single source)
- `@view-transition { navigation: auto }` gives cross-document fades in
  Chrome 126+.

## Open questions

- The exact pipeline names of Global Preferences and the site settings page
  (the simulator uses made-up ones).
- Whether every BM XHR counts as activity for the idle logout.
- What the header shows for a sandbox vs production instance type.

## Learned while building Labs

- Chromium reports some zones by their old IANA names (`Asia/Calcutta`,
  not `Asia/Kolkata`). Show the current city name. Seen (in tests)
- A campaign start inside a spring-forward gap (02:30 on the last Sunday of
  March in Berlin) has no real instant. How BM stores it is Unverified.
- A sandboxed `srcdoc` frame with a `<meta>` Content-Security-Policy still
  fetched an `<img>`: Chrome's preload scanner can request it before the
  meta applies. Quick preview therefore strips resource URLs itself and
  keeps the CSP only as a second line. Seen (in tests)
