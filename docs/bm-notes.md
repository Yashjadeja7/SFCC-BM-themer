# How Business Manager works: field notes

What this project has learned about Salesforce B2C Commerce Business Manager
(BM): behaviour the extension depends on, and facts gathered while designing
features. Keep it current: when a BM release changes something, or a bug
teaches us something, write it here. If the extension's logic depends on it,
add its exact shape to `test/lib.test.js` as well. This repository is public:
no customer names, hosts, realm IDs or data.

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
- The application and the site are in the path, percent-encoded:
  `Sites-Site/default;app=__bm_merchant;site=RefArch/ViewBM-Home` (`__bm_admin`
  for Administration, which keeps the `site=` of the last site). Seen (26.10)
- `SelectedMenuItem=marketing_campaigns` names the menu entry; detail screens
  don't carry it. `<bm-navbar>` (open shadow root) marks the current entry as
  `a.ccbm-nav-link.selected`, on detail screens too. Seen
- Script-app screens (`ViewApplication-BM`) need the menu link's own address; a
  hand-made one ends in `#/?empty`. Seen
- The way round that: `ViewApplication-BM?SelectedMenuItem=<entry>&screen=<route>`.
  BM redirects to the route and adds a fresh token itself. The route is
  `app#screen!key!value`, e.g. `coupons#couponeditor!mode!edit!id!SUMMER20`. In a
  value, `/ & # !` get a `/` in front and the value is percent-encoded; then the
  whole route is encoded once more (checked with a space and a `%`). Seen (26.10)
- BM's site picker uses the same screen with `SelectedSiteID=<id>`. Seen in its
  code; following such a link ourselves is Unverified
- Every page has the whole menu as JSON, only what this user may open:
  `script#bm-navigation-entries` (`id` is the `SelectedMenuItem`; `url` carries a
  token). `#bmApplicationStateJSON` has the site, the sites this user may
  choose, the site's and the instance's time zone and the release. Seen
- Ctrl+K opens BM's app launcher. Seen
- BM's site picker keeps you on the same screen. Seen
- View screens open without `csrf_token` (campaign, content asset). Seen
- BM links carry `csrf_token=…`; it expires after about an hour, so an old
  bookmarked or shared link can fail. Never store or send these URLs whole: the
  extension only keeps the pipeline name. Docs (expiry), Seen (token)
- Storefront pages live **on the same host** on sandboxes and PIG instances:
  `/s/<SiteID>/…` and `/on/demandware.store/Sites-<SiteID>-Site/<locale>/…`.
  BM itself is `Sites-Site` (no site id). The extension must leave storefront
  pages alone (fixed in this branch; before, they got BM's dark mode). Seen
- Page Designer shows the storefront page in an iframe (the canvas) inside BM.
  Seen
- The canvas uses the storefront's own host name when the site has one
  (`dev.example.com`), so the extension doesn't run in it at all. Seen
- Static files: `/on/demandware.static/…`. Seen. They are served from BM's
  host too, without a version in the path, even when the storefront itself is
  protected:
  - a site's files: `/on/demandware.static/Sites-<site>-Site/-/default/css/global.css`
  - a content library's: `/on/demandware.static/-/Library-Sites-<library>/default/images/…`
- OCAPI / SCAPI under `/s/-/dw/…` and `/dw/…`. Docs

## BM's own API

BM's Lightning screens read through OCAPI Data (`/s/-/dw/data/v99_9/…`) and a
private one (`/s/-/dw/bm/v1/…`), about 0.3 s a call. Seen (26.10)

- Sign-in: `POST /dw/oauth2/access_token` with BM's client ID and the grant type
  `urn:demandware:params:oauth:grant-type:client-id:dwsid:dwsecuretoken`; the
  session cookies do the rest. The client ID is in
  `…/lwccomponents/ecom-request-decorator.js`. Ask once and share the token: a
  burst of sign-ins can get a 429.
- It isn't documented for extensions and can change with any release, so a tool
  that uses it must still be useful when it fails.
- `*_search` for promotions, campaigns, coupons, customer groups, source code
  groups, slots, stores and A/B tests (per site), products, categories and jobs.
  A `text_query` finds parts of words. `job_search` can only query `id`.
- `system_object_definitions/<Type>/attribute_definitions?count=1000`, and
  `…/SitePreferences/attribute_groups?expand=definition` for every preference
  with its group in one call (about half a second).
  A preference can be in several groups, and a BM may have one group that
  holds nearly all of them. Seen (26.10)
- `bm/v1/sites/<site>/content_assets?q=` and `…/pages?search_term=`.
- Not allowed for BM's client: price books, inventory lists, the metadata API.
  There is no search for content (404 on `content_search`), libraries or custom
  object definitions.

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
`td.fielditem2`. Seen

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
| Site time zone | *Administration → Sites → Manage Sites → (site) → General*: `select[name=ChannelForm_SiteTimeZone]` on `ViewChannel-Edit` | Seen |
| Jobs and scheduled processes | **Instance** time zone | Docs |
| Instance time zone | *Administration → Global Preferences → Instance Time Zone*: `select[name=FormUpdateInstanceTimeZone_InstanceTimeZone]` on `ViewInstanceTimeZone-Show`; the list only has the chosen region's zones | Seen |
| Header badge `.cc-instance`: `Development - abcd (CST GMT-06:00)` | Believed to be the instance's. The BM we checked had the same zone for the instance and all sites | Unverified |
| Orders | Written with the date: `12/17/26 4:05:09 am US/Central` | Seen |
| Log files | Day boundaries in GMT | Docs |
| Reports & Dashboards | Realm time zone, default GMT, changed in *Manage Realm* | Docs |
| Storefront Preview date picker (PWA Kit) | Your computer's zone, converted to UTC | Docs |
| OCAPI dates | GMT / UTC | Docs |
| Price book and slot dates | | Unverified |

How dates are written (US English, 26.10). Seen:

- `Ends on 1/30/2027 6:00:00 pm`, `10/31/2026 7:00:00 pm to 11/30/2026 6:00:00 pm`,
  `Continuously`: campaign and promotion lists (`div.active` / `div.inactive`
  in a `td.dw-grid-column`). A campaign that ended three weeks ago was still
  `active` and "Enabled: Yes" in the campaign list.
- `10/31/2026 7:00 pm - 11/30/2026 6:00 pm`: a campaign's experiences.
- Lists of content assets and pages show a day only (`2/3/26`).
- `12/22/2026 2:30:15 am`: jobs and job history.
- Wording for a schedule with only a start ("Starts on …") is Unverified, and
  so are other languages.

A campaign imported as "until 1 December 00:00 UTC" shows as 30 November
6:00 pm on a site six hours behind UTC. That's why Clocks points out midnight UTC.

Daylight-saving changes create a missing hour (spring) and a repeated hour
(autumn) in zones that observe them; a campaign set to start at 02:30 on the
spring-forward day doesn't have a real start time.

## Content

Content assets and slots take HTML with *content link functions*, resolved
when the storefront renders: `$url('Pipeline', 'param', 'value')$`,
`$httpUrl(…)$`, `$httpsUrl(…)$`, `$staticlink$`, `$include('Pipeline', …)$`.
A preview outside the storefront can't resolve them. Docs

Sites also put the address of an image in with a pipeline of their own:
`<img src="$include('DIS-GetURL','context','content','src','images/a.jpg','scaleWidth','1200')$">`.
The file is in a content library, not always the site's own. Seen

A content asset's fields are `disabled` until you press *Lock*. Seen

## Screens' own names

`document.title` is `Development • <site> • Business Manager` on nearly every
screen, and sometimes names the wrong one (Page Designer says "Home"). The
heading is in `.screenTitle` (app screens), `h2.slds-card__header-link` (new
detail screens), `td.table_title` (classic, with "<site> - " in front) or
`h1`. Seen

## Labels and values

- Classic details: `td.infobox_title` "Phone:" then `td.infobox_item`. Phone
  numbers have no separators, so they look like any other number. Seen
- Classic lists: `td` / `th.table_header`, then `td.table_detail`. Long emails
  are cut short, so they don't look like emails. Seen
- New date fields: `lightning-datepicker` and `lightning-timepicker` (with a
  `lightning-base-combobox`), each in nested open shadow roots. Their calendar
  and time list open over the form, up or down, so nothing may float near
  them. Seen
- The custom preferences grid draws its rows short and lets them grow for a
  second or more after. Whatever was scrolled into view is pushed out again, so
  keep it in place until the page is still. It scrolls inside `dw-scroller`, not
  the window. Seen (26.10)
- Classic edit forms are one long table: rows with a label cell and a value
  cell, group headings in a single `td.table_header`. A product can have
  hundreds of fields, a content asset a few dozen. Site-specific fields start with a list
  to pick the site. A group of attributes can be a table of its own inside a
  row of the outer one. Seen
- Classic forms' inputs have hashed names (`Meta9687…`), but the label has the
  attribute's ID in `data-dw-tooltip="Product.manufacturerSKU"` (nearly all
  fields of a product; also content assets, categories, customers, orders).
  The same attribute can be on a form more than once. Seen
- Inputs are disabled until the object is locked, and Chrome sends no clicks
  from a disabled input. Seen
- Custom site preferences have their ID in a class: each `tr.dw-row` has an element
  with the class `bm-attribute-id-<ID>`. BM's own search there only takes an
  ID. Seen
- Every attribute and group of an object type is on plain BM pages, under
  Administration > Site Development > System Object Types
  (`ViewObjectTypeScopeList-Start` takes `PageSize=All`). Site preferences
  themselves load through BM's API (above). Seen
- Page Designer's editor is Angular in the light DOM: `editor-screen`, the
  tree in `.page-structure-tree`, a component's settings in
  `.component-settings__inner-fieldset` with one `.slds-form-element__row` per
  attribute. Its Apply button is in the bottom right corner. Seen
- A label can sit alone in its own nested table, with the value in the cell
  beside that table (an order's billing address). Seen
- Content Slots is still Ext JS 3 (`.x-panel`, `.x-grid3`, `.x-tree`), with
  white backgrounds of its own. Its menus open directly in `<body>`. Seen

## Creating things

How each empty form opens, and its ID and name fields. Seen (26.10):

| New… | Opens with | ID field | Name field |
| --- | --- | --- | --- |
| Promotion | `BMPromotion-Create` | `PromotionID` | `Promotion.name` * |
| Campaign | `Campaign-newCampaign?localeID=default&pipelineName=new` | `CampaignId` | |
| Coupon | New on the list: a dialog | `coupon_id` | |
| Customer group | New on the list: a dialog | `id` | |
| Content asset | `button[name=new]` on the list | `Content.ID` * | `Content.name` * |
| Product | `ViewProduct_52-New` | `Product.ID` * | `Product.name` * |
| Price book | `button[name=new]` on the list | `PriceBookForm_PriceBookID` | `PriceBookForm_Name` |
| Inventory list | `ViewInventoryList-New` | `Form_ID` | |
| A/B test | `ViewAbTest-GetCreateView` | `ABTestId` | |
| Source code group | `ViewSourceCodeGroup_52-New` | `NewSourceCodeGroupId` | |
| Store | route `Store#Storeeditor!mode!new` | `id` | `name` |
| Shipping method | `button[name=new]` on the list | `ShippingMethodID` | `ShippingMethod.displayName` * |
| URL redirect | `button[name=new]` on the list | `RedirectForm_Uri` (the source) | |
| Customer | `ViewCustomer-New` | | |

\* The field's own name is a hash; find it by `data-dw-tooltip`. The label is in
a nested table, the field in the next cell of the outer row.

- The routes `coupons#couponeditor!mode!new` and
  `CustomerGroup#CustomerGroupEditor!mode!new` do open a form, but its ID field
  is disabled, so nothing can be created there. Opening isn't proof that a form
  works: check that its required fields can be typed in.
- After `button[name=new]` the form is on `<same pipeline>-Dispatch`.
- A script app's New is `.screenActions button.slds-button_brand`; *Find* has
  the same class but isn't in `.screenActions`.
- Setting `value` and sending bubbling, composed `input` and `change` events
  works in classic forms, AngularJS script apps (`ng-model`) and Lightning
  inputs. The last sit in two nested open shadow roots.

## Ways to find a thing's page

| Thing | Address |
| --- | --- |
| Promotion | `BMPromotion-Edit?PromotionID=` |
| Campaign | `Campaign-Start?CampaignID=` |
| Product | `BMCatalog-EditProduct?sku=` |
| Category | `VisualMerchandising-BrowseCategory?category=…&catalog=…` |
| Catalog | `VisualMerchandising-BrowseCatalog?catalog=` |
| Content asset | `ViewLibraryContent_52-Start?ContentID=` |
| Source code group | `ViewSourceCodeGroup_52-Edit?SourceCodeGroupId=` |
| Page Designer page | `ViewLdsBusinessManagerScreen-PageDesigner?SelectedMenuItem=content_pages&CurrentMenuItemId=content#/edit/page/<id>` |
| Coupon | route `coupons#couponeditor!mode!edit!id!<id>` |
| Customer group | route `CustomerGroup#CustomerGroupEditor!mode!edit!id!<id>` |
| Store | route `Store#Storeeditor!mode!edit!id!<id>` |
| Preference group | route `preference#site_preference_group_attributes!id!<group>` |
| Job (Administration) | route `job#editor!id!<id>!config!<configuration_name>!domain!<configuration_target_domain>` |

None needs a `csrf_token`. An attribute has no address by name: open
`ViewSystemObjectTypeList-Start`, follow the type's `ObjectTypeDefinitionUUID`
to `ViewObjectTypeAttributeList-Init`, fill `AttrDefSearchForm_SearchTerm` and
press `find`. Seen (26.10)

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

- Whether every BM XHR counts as activity for the idle logout.
- What Salesforce's terms say about an extension using BM's API with the user's
  own session. Not checked.
- What the header badge shows when a site and the instance have different zones.

## Learned while building the tools

- Don't name a constant `CSS`: it hides the browser's `CSS.escape`, and the
  error only shows when that line runs.
- `el.hidden = true` does nothing when a rule sets the element's `display`; add
  `[hidden] { display: none }`.
- `chrome.storage.session` is closed to content scripts until the background
  calls `setAccessLevel`, again after each browser start.
- An answer that lists everything containing "sum" also has everything
  containing "summer", so the next letter needs no new request.
- "Demandware With Ease" puts the cursor in its own search box when a page
  loads. Take the shortcut in the capture phase on `window`.

- Chromium reports some zones by their old IANA names (`Asia/Calcutta`,
  not `Asia/Kolkata`). Show the current city name. Seen (in tests)
- A campaign start inside a spring-forward gap (02:30 on the last Sunday of
  March in Berlin) has no real instant. How BM stores it is Unverified.
- A sandboxed `srcdoc` frame with a `<meta>` Content-Security-Policy still
  fetched an `<img>`: Chrome's preload scanner can request it before the
  meta applies. Quick preview therefore strips resource URLs itself and
  keeps the CSP only as a second line. Seen (in tests)
