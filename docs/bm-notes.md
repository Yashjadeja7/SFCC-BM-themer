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
- A `*_search` without `select` gives only the ID and a link for each hit. `select: "(**)"` gives everything. Seen (26.10)
- `libraries/<id>/content_search` and the list `sites/<site>/promotions` don't exist (404
  `ResourcePathNotFoundException`), and the list `sites/<site>/campaigns` was a 403 for somebody whose
  `campaign_search` worked. Seen (26.10)
- `*_search` for promotions, campaigns, coupons, customer groups, source code
  groups, slots, stores and A/B tests (per site), products, categories and jobs.
  A `text_query` finds parts of words. `job_search` can only query `id`.
- What runs when (Docs, the Data API's own description; the reading is Seen, 26.10):
  `sites/<id>/campaign_search` has `start_date`, `end_date`, `coupons`,
  `customer_groups`, `source_code_groups`, but can't sort by a date.
  `promotion_campaign_assignment_search` and
  `slot_configuration_campaign_assignment_search` have their own `schedule`, `enabled`
  and `rank`; `coupons_based`, `customer_groups_based` and `source_code_based` set
  to false mean that the campaign's are ignored. `promotion_search` has
  `promotion_class` and `exclusivity`: `no` goes with any promotion, `class` with none
  of its class, `global` with no other.
- What you may do with a record: `OPTIONS` on its address gives an `Allow` header; BM's own
  screens ask that too (`L.allows`). A campaign, a promotion and a coupon: GET, PUT, PATCH,
  DELETE; a promotion in a campaign (`campaigns/<c>/promotions/<p>`): PUT, PATCH, DELETE.
  Seen (26.10), for a user with rights to them; none of it was tried
- Languages (the list is Seen, 26.10; the texts Docs): `sites/<id>/locale_info/locales`. A localized
  text comes as one object with every language that has a value,
  `{"default": …, "de": …}`; HTML texts as `{"source": …, "markup": …}`.
- `system_object_definitions/<Type>/attribute_definitions?count=1000`, and
  `…/SitePreferences/attribute_groups?expand=definition` for every preference
  with its group in one call (about half a second).
  A preference can be in several groups, and a BM may have one group that
  holds nearly all of them. Seen (26.10)
- `bm/v1/sites/<site>/content_assets?q=` and `…/pages?search_term=`. An empty `search_term` is a
  400 (`StringConstraintViolationException`); leave it out to get every page. Seen (26.10)
- Not allowed for BM's client: price books, inventory lists, the metadata API.
  There is no search for content (404 on `content_search`), libraries or custom
  object definitions.

- `job_execution_search` lists every run of every job: `status` (`OK`, `ERROR`),
  `start_time`, `duration`, `exit_status.code`, `log_file_path`
  (`/Sites/LOGS/jobs/<job>/Job-<job>-<id>.log`) and the steps. It takes about
  70 ms for each run it returns, whatever fields you select, so ask for 25 at a
  time, several at once. `term_query` works on `job_id`, `status` and
  `start_time` (`greater`); a `range_filter` in a `bool_query` gets a 400. Many
  runs have no log file (`is_log_file_existing: false`). One run with its steps:
  `jobs/<job>/executions/<id>`, 0.3 s. Seen (26.10)
- `product_search` with `expand: ["images"]` and `image_groups.(**)` in `select`
  gives every image of 200 products in 0.4 s, with `view_type`, `abs_url` and
  `dis_base_url`. `catalog_id` and `online_flag` can be queried; the site's
  catalog is `site_catalog_id` in `sites/<site>`. Seen (26.10)
  Only `online_flag` `true` was seen; *Product images* asks for `false` too, to find
  other users of a file. Unverified
- With two app servers, one can start refusing a token the other still takes
  (`InvalidAccessTokenException` on every second call). A new token works. Seen

### Site preferences

- BM keeps a value for each type of instance: `sandbox`, `development`, `staging` or `production`
  in the address. A sandbox without a value of its own gives development's (Docs). `current` works
  for one site, and is a 400 (`IllegalEnumerationValueException`) for all sites. The badge
  in BM's header says which one it is: `cc-Development` among its classes. Seen (26.10)
- One preference on every site: `GET site_preferences/preference_groups/<group>/<instance>/preferences/c_<id>`.
  `site_values` has only the sites with a value of their own, and is missing when there are none.
  Text is a string, a number a number, yes/no a boolean, one of a list its value, several texts
  an array. With `select`, ask for `site_values.(**)`: `site_values` alone is a 500 for every
  preference that has a value on some site. `mask_passwords=true` hides passwords, not keys that
  somebody keeps in a plain text preference. A whole group: `POST …/<instance>/preference_search`.
  Seen (26.10); HTML and images weren't seen with a value
- Its kind, default and the values to choose from:
  `system_object_definitions/SitePreferences/attribute_definitions/c_<id>?expand=value`
  (`value_type`, `default_value.value`, `value_definitions`, `mandatory`). In `attribute_groups` the
  IDs come without `c_`, and `visible` was false for all of them. Seen (26.10)
- Changing it on several sites in one go: `OPTIONS` says that `PATCH` is allowed on the address of
  the one preference (Seen, 26.10), but the public description doesn't have it. The search sends
  `{"site_values": {"RefArch": true}}`, only the sites that change, `null` for back to the default.
  Unverified: the body, `null`, and whether the other sites are left alone. It reads all of them
  again afterwards, so it notices
- One site at a time: `PATCH sites/<site>/site_preferences/preference_groups/<group>/<instance>` with
  `{"c_<id>": …}`. Docs; allowed too (Seen, 26.10)
- BM's own screen for it: route `preference#edit_across_sites!id!c_<id>!instance_type!<instance>!group_id!<group>`.
  Seen (26.10)

### Categories and what's in them

From the Data API's own description (`data-api.json` in Salesforce's npm package
`@salesforce/b2c-tooling-sdk` 2.20.0). Docs; the reading was Seen (26.10), and
whether BM's client may write here is Unverified. *Category map* depends on it.

- `category_search` queries `id`, `name`, `description`, `creation_date`, `online`
  and `catalog_id`, and gives `parent_category_id` and `position` (a number with
  decimals, may be missing). SFRA's "show in menu" is the custom `c_showInMenu`:
  selecting it on a BM without SFRA may be an error, so be ready to ask without.
- `GET|PUT|PATCH|DELETE catalogs/<catalog>/categories/<id>`; `?levels=1` gives its
  subcategories. Whether a new `position` moves the others along isn't said, so we
  number all siblings 1, 2, 3 in that order, which is right either way.
- Its products: `POST …/categories/<id>/category_product_assignment_search`
  (`product_id`, `position`), and `PUT|PATCH|DELETE …/categories/<id>/products/<product>`.
  Here `position` is a rank: setting it moves the others along, `null` takes it away.
- `product_search` with `expand: ["categories"]` gives `assigned_categories` and
  `primary_category_id`. Only products that are in the category themselves are found
  with `category_id`, not those of its subcategories.
- A product taken out of its primary category probably loses that mark, also when
  it's added again. Unverified
- Some changes want an `If-Match` with the `ETag` of what you read:
  409 `IfMatchRequiredException`, 412 `InvalidIfMatchException`. `L.send` does that.
- A `PATCH` on a locked catalog or category: `ResourceLockedException`. Docs

## Content libraries and Page Designer

Page Designer's pages and components are content assets, but BM's list of content
assets doesn't show them. No BM screen or report says where a page, picture or
asset is used, or which pages are left over. Docs

An export of the library (*Merchant Tools, Content, Import & Export*) has it all.
From `library.xsd` in the same package (Docs); `test/pages.test.js` on the branch
`parked/pages` has the shape:

- Everything is a `<content content-id="…">`. `<type>` tells which kind: `page.…`,
  `component.…`, `fragment.…` (a content block), none for a content asset.
- `<content-links>` say what's inside, with a region (the last part of the link's
  `type`) and a `<position>`. A component is in one place only, a content block can
  be in many. Pages have no links to them.
- `<data xml:lang>` is a component's settings as JSON. Images are
  `{"image":{"path":"/images/a.jpg"}}`; links in text `$url('Page-Show','cid','about-us')$`.
- `<config>` is JSON too: `visibility` is a list of rules with `schedule`
  (`valid_from`, `valid_to`), `customer_group_ids`, `locale_ids` and
  `campaign_qualifier`.
- `<content-object-assignments>` are the categories or products a page is for,
  `<aspect-type>` a page that BM fills in for each category or product.
- `library-id` is missing for a site's own (private) library. Its static files are
  then probably at `/on/demandware.static/-/Sites-<site>-Library/default/…`. Unverified
- `GET libraries/<library>/content/<id>` has `creation_date` and `last_modified`.
  Whether it answers for pages, and to BM's client, is Unverified.
- Who made a page isn't in the export or the API. Docs

## Folders (WebDAV)

`/on/demandware.servlet/webdav/Sites/<folder>/` opens with the BM session. Seen (26.10)

- Readable folders depend on the user: `Impex`, `Logs`, `Temp`, `Catalogs`,
  `Cartridges`, `Static`, `Realmdata`, `Securitylogs` answered, `Libraries` and
  the root gave a 403.
- `PROPFIND` works with `Depth: 1` and `Depth: infinity`: hundreds of files in
  Impex in one answer of 0.3 s. Creation and change times are the same.
- `Range` works (206), so a log can be read from where you left off. A suffix
  range longer than the file (`bytes=-65536`) gets a 416, not the file: use the
  size from the list.
- Signed out it answers 401 with `WWW-Authenticate: BASIC`. A page's `fetch`
  then makes Chrome show its password box, also with `window: null` (Chrome
  159). So ask first whether you're signed in: the token address
  (`/dw/oauth2/access_token`) answers a signed-out session with a plain 400, in
  0.25 s. Seen (26.10)
- A request from an extension's service worker (`Origin: chrome-extension://…`)
  gets a 403, for `GET` and `PROPFIND`, before BM looks at who you are. From
  the page it works. Seen (26.10)
- `Catalogs/` can answer 207 and list nothing but itself. Seen (26.10)
- `PUT` from a BM page with the user's session creates or replaces a file, as WebDAV
  clients do. Files relies on it, tried only against a made-up server so far: Unverified.
  Whether BM limits the size of one `PUT`: Unverified

The code, as *Code* reads it. Docs, tried only against a made-up BM so far: Unverified on a real one

- `Cartridges/<version>/<cartridge>/cartridge/…`, `PROPFIND` with `Depth: infinity` for a whole version in one
  answer. How long that takes with several thousand files: Unverified.
- `code_versions` (Data API): `id`, `active`, `activation_time`, `last_modification_time`, `compatibility_mode`.
- `sites/<id>?select=(cartridges)` gives the cartridge path. As text with `:` between the names.
  Whether BM's own client may read these two for every user: Unverified. The tool goes on without them: the folder names are the
  versions, and the path can be pasted.
- Which file runs: the first cartridge on the path that has it, for `*/cartridge/…`, templates and controllers.
  `module.superModule` is the same file further down. `modules` holds what `require("server")` finds. Docs
- How the `.properties` files of several cartridges are put together: Unverified. We show the first one that has the key.

Log files are `<level>-<server>-appserver-<yyyymmdd>.log`, one for each app
server and day: `error`, `warn`, `info` (BM's own), `customerror`, `customwarn`,
`custominfo` (the site's code), `jobs`, `syslog`, `api`, and `quota` with what BM counted against its limits. A logger with a file name
prefix writes `custom-<prefix>-…`, services write `service-<name>-…`, with all
levels in one file. Job logs are in `Logs/jobs/<job>/`. Entries: Seen (26.10)

- `[yyyy-mm-dd hh:mm:ss.SSS GMT] LEVEL ` and then either
  `<thread>|<n>|Sites-<site>-Site|<Controller-Action>|PipelineCall|<session> <category> [] message`,
  for a job `CustomJobThread|<n>|<job>|<step>` or `SystemJobThread|…`, or
  BM's own `<thread> <java class> <Sites-…-Site or -> <type or -> … - message`.
- Below an error in `error-…` come blocks: *System Information*, *Request
  Information* (`URI:`, `Remote Address:`, …), *Request Parameters* (what the
  shopper typed), *Stack trace*, with the real reason in the last `Caused by:`.
- The thread and these blocks hold session IDs and personal data.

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

## Product images

A product's page (`BMCatalog-EditProduct?sku=<id>`, 1.1 MB, 0.7 s, opens without
a `csrf_token`) holds the settings of BM's image manager in a script, as escaped
strings. All its addresses are `ViewImageManager-…` with the product's UUID and a
token. Seen (26.10) unless noted:

- `imageSpecURL` (`-ProductImageSpecificationJSON`), GET: the product's image
  list. `children[]` has one `nodeType: "master"` with `views[]` (view types:
  `id`, `children[]` of `{path, alt, title, nodeType: "image"}`), and in its own
  `children[]` the variation values that have images of their own. Paths have
  no slash in front: `images/large/a.jpg`.
- `updateImageSpecURL` (`-UpdateProductImageSpecificationJSON`), POST: the whole
  tree back, as JSON in the form field `imageMatrixFormJSON`. The answer has
  `result.imageStatistic` when it worked. `error` when it didn't: from BM's
  script, not seen. The `id`s of the tree and its master are new on each read.
- Both answer like a script, not JSON: `{success: true}`. `JSON.parse` fails, so
  don't take that for a failure: look at the file or the list again.
- Neither needs the product's lock.
- `uploadUrl` (`-UploadFilesJSON`), multipart POST: `path` (the folder, from the
  root on: `default/images/large`) and the file, up to 100 MB. A file of the
  same name is replaced without asking. For a second or two after that BM's
  servers don't agree: one can still give the old file, or the new one cut off
  at the old one's length. Ask again before you believe it.
- `folderURL` (`-BrowseJSON`), GET: the root folder, `[{id: "default",
  attributes: {hasWritePermission}}]`.
- `writePermission` can be `true` while the page says that you haven't locked the
  product.
- `internalPreviewPath` is where the files are:
  `/on/demandware.static/-/Sites-<catalog>/default/v<hex>//<path>`. When the
  catalog's images are on another server there's an `externalPreviewPath` instead.
- The files can be read by a page's script (also into a canvas). A missing one
  is a 404.
- They're cached for 30 days, by the browser and by the CDN in front of BM, for
  each address. `v<hex>` is the same in the API's `abs_url` and
  `dis_base_url`, and stays the same when a file is replaced: these addresses
  keep giving the old picture. A `?v=<number>` gets the new file, but the scaled
  copies (`/dw/image/v2/…`) still come from the old one. Another `v<40 hex
  digits>` in the path gets the new one of both, as BM ignores what it says. The
  first scaled copy takes 1.5 s, then it's cached.
- `last-modified` is when the file was uploaded, but only past the cache. Even a
  `HEAD` to such an address makes the CDN get the whole file from BM: fine for
  the pictures on the screen, too much for a whole catalog.

## Metadata: object types, attributes, groups

- An import replaces each definition that's in the file, whole: a group with one
  attribute in the file has one attribute afterwards. What isn't in the file
  stays, unless the import's delete option is ticked. Docs
- BM's own export (*Site Development, Import & Export*, `ViewCustomizationImpex-Start`)
  only knows all system types and all custom types. It writes to
  `Impex/src/customization/`. Seen (26.10)
- The API's `system_object_definitions` lists custom types too, but without their
  ID; `custom_object_definitions` is a 404, also for one type. The IDs are on
  `ViewSystemObjectTypeList-Start` and `ViewCustomObjectTypeList-Start`
  (`a.table_detail_link` with `ObjectTypeDefinitionUUID`). With the ID,
  `custom_object_definitions/<ID>/attribute_definitions` and `/attribute_groups`
  do work. Seen (26.10)
- `…/attribute_definitions?count=1000&select=(**)` has everything BM exports,
  with `last_modified`, except a list's values: those only come when you ask for
  one attribute, with `?expand=value`. No values at all: the field is missing. Seen (26.10)
- Reading the attributes of all types takes a request for each: 96 of them took 11 seconds.
  `system_object_definitions?select=(total,data.(object_type,attribute_definition_count))`
  has the counts of all types in one answer, and they were right for all. Custom types are in
  there too, all under one `object_type`, so only their counts together say something. A type's
  `last_modified` is no help: in 31 of 64 types an attribute was changed later than that. So
  *Export* keeps the list and reads a type again when its count changes, when one of its
  screens was open (`ViewObjectType…`, `ViewSystemObjectType-Edit`,
  `ViewCustomObjectType-Edit`), or after half an hour. Seen (26.10)
- `…/attribute_groups?expand=definition&select=(**)`: members in BM's order.
  `internal: true` is one of BM's own groups. The answer also has groups that BM
  neither shows nor exports, even several with the same ID. The real ones are on
  `ViewObjectTypeScopeList-Start?PageSize=All&ObjectTypeDefinitionUUID=…`, in the
  export's order. Seen (26.10)
- A custom type's key, staging, scope and retention are only on its page,
  `ViewCustomObjectType-Edit` (fields `ObjectTypeForm_…`; 1000 days are written
  "1,000"). Seen (26.10)
- `labs/export-lib.js` writes the same XML as BM's export: compared over 96 types
  and 25,000 lines, everything but BM's system attributes. The one difference:
  a few labels that BM translates itself come with more languages. Seen (26.10)

## Orders and their export

- The Orders list (`ViewOrders-…`, `ViewOrderList_52-…`): a row has
  `input[name=SelectedOrderUUID]`, the number in `a.table_detail_link`; the count is in
  `td.pagecursortxt`. The boxes belong to BM's *Cancel Orders* and *Delete Orders*
  buttons, at the bottom right, in the same form: nothing of ours may float there.
  Sending that form with `PageSize=All` gives all rows and leaves the open page as
  it was. Seen (26.10)
- The export wizard starts at `ViewOrderImpex_52-Status` (menu entry
  `orders_export`): `OrderExport`, then *Select Orders* and *Configure Export*, which
  post to `ViewOrderExport_52-Dispatch`. The search by number
  (`orderNoSearch`, `OrderSearchForm2_OrderNoSearchTerm`) takes a list, separated
  by comma, semicolon, colon, space or line break, and only finds whole numbers.
  Tried with 160. Its rows (`input[name=SelectedObjectUUID]`) have the same UUIDs as
  the Orders list. Seen (26.10)
- *Configure Export* has "Export Selected Orders" chosen
  (`ExportSearchResult=false`) and the box that sets the export status to EXPORTED
  and updates the inventory (`OrderExportForm_UpdateExportStatus`) empty. The file
  goes to `Impex/src/order/` under the name you gave, with `.xml` in it, and was
  finished within 2 s for one order. The order's history gets no entry. Tried with one
  order, not with hundreds. Seen (26.10)
- Opening an order's page changes the order: one that's *New* becomes *Open*, with
  "Order status changed to OPEN" in its history under your name. The lists don't do
  that. Seen (26.10). Reading the page with a `fetch` probably does it too: Unverified
- The export leaves out orders with the status Created or Failed. Docs
- An exported file can be deleted from `Impex/src/order/` with a WebDAV `DELETE` from
  a BM page, with the user's own sign-in (204). *Export* doesn't do that. Seen (26.10)
- These classic forms have no `csrf_token` field. BM's script puts it in
  (`new CSRFInjector('csrf_token', '…')`). In a page read with `DOMParser` the fields
  of such a form aren't its `elements`: the form is empty, they come after it. Seen (26.10)

## Products and their export

- In `product_search`, `online_flag`, `searchable`, `valid_from` and `valid_to` are objects that can differ by site
  (`{"default": true, "default@RefArch": false}`); `valid_from` can have only a site's value. `available` is a plain
  `true` or `false`. `expand` takes `images`, `categories`, `prices` and `availability`; the last two added nothing here,
  `inventory` is a 400. Seen (26.10)
- A variation has no `assigned_categories` there, and nothing says which product it belongs to.
  `products/<id>?expand=all` has `master.master_id`. Seen (26.10)
- Products mostly belong to a master catalog; a site's catalog only has them in its
  categories. `product_search` gives the owner as `owning_catalog_id`, which can't be
  queried. A `catalog_id` query with the site's catalog finds masters, but not their
  variations, and can be sorted by `last_modified`. Seen (26.10)
- `assigned_categories` names the categories of every catalog, each with its `catalog_id`. With several sites on one
  master catalog, a product without one in this site's catalog is usually sold by another site. Seen (26.10)
- `online_flag` can differ by site: `{ default: true, "default@RefArch": false }`. Seen (26.10)
- `type` can have several flags: `master`, `variant`, `item`, `set`, `bundle`, and
  `bundled` or `part_of_product_set` next to them. It can't be queried. Seen (26.10)
- `products/<id>/variations` lists a master's variations.
  `products/<id>?expand=sets,bundles` gives `set_products` and `bundled_products`. Seen (26.10)
- The catalog export starts at `ViewCatalogImpex_52-Status` (menu entry
  `prod-cat_impex`): `CatalogExport`, then *Select Catalog* and *Export Specific
  Products* (`UpdateCatalog`), which post to `ViewCatalogExport_52-Dispatch`. The search
  *By ID* (`findIDList`, `WFSimpleSearch_IDList`) takes one ID on each line and only
  finds products the catalog owns. A catalog that owns none has no search there.
  `PageSize=All` shows all rows. Tried with 199. Seen (26.10)
- *Export Selected Products* (`ExportSelected`) writes exactly the ticked products, a
  master without its variations, to `Impex/src/catalog/` under the name you gave. One
  product was ready within seconds. Tried with one and with a product and its variation, not
  with hundreds. Seen (26.10)
- The XML names more images than the API gives, such as swatches. `path` starts at the
  catalog's `static/default/`, after `base-path` in the header. The file is at
  `/on/demandware.static/-/Sites-<catalog>/default/v<40 hex>/<path>`. Seen (26.10)
- A site import ZIP has `catalogs/<catalog>/catalog.xml` and `catalogs/<catalog>/static/`.
  File names with umlauts and the like make it fail. An upload can be 500 MB. Docs.
- BM's own archives have a folder on top with the ZIP's name, and images under
  `catalogs/<catalog>/static/default/`. So do ours, and *Site Import & Export* took one: a
  product, its variation, 2 images and 2 categories, back into the BM it came from, in a second.
  Afterwards only the product's `last_modified` was different. BM said *Success (8 warnings)*:
  its own export writes `store-…-flag` fields that its import calls deprecated. The log is on
  `ViewSiteImpex-Monitor`, linked in the list under *Status*. Not tried: another BM. Seen (26.10)
- `product_search` with `expand: ["categories"]` gives `assigned_categories` and
  `primary_categories` (`catalog_id`, `category_id`) for all sites' catalogs. Variations
  have none of their own. Seen (26.10)
- *Export Specific Products* adds the category assignments of the catalog it exports. Docs.
  For a master catalog that's none of a site's: *Categories* writes those itself, as
  `<category-assignment category-id product-id>` in `catalogs/<site catalog>/catalog.xml`,
  after the products and before any `recommendation` (`catalog.xsd`). We leave out
  `position`: the API doesn't give it, and a merge keeps what isn't in the file. Docs. What an import does with
  a category that isn't there: Unverified
- Except for price books, an import keeps what isn't in the file, in every mode. It does replace
  lists, such as a product's images. Docs
- The price book and inventory exports only take whole lists, not chosen products. The API
  has no `pricebooks` (404) and refused `inventory_lists` (403). Seen (26.10)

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
- Product List has an *Export*: the search results, a whole catalog or up to 1000 ticked
  products, one job for each catalog. *Import & Export* has *Export Specific Products*.
  The XML only points to the image files; they aren't in it. Docs
- Salesforce's Preferences API can set one custom site preference on several sites in one
  call (`updateSitePreference`, a value for each site). A password can't be set to `****`.
  Docs. BM's own API: see *Site preferences* above
- Merchant Agent (AI assistant in BM) generally available from June 2026. Docs
- Commerce Cloud is marketed as *Agentforce Commerce*; the product is still
  B2C Commerce. Docs
- Developer tooling: B2C CLI, Agent Skills and an MCP server
  (`@salesforce/b2c-dx-mcp`) with a safety mode. Docs

## Browser facts that matter here

- BM's start page (`ViewApplication-BM`) sends no `Content-Security-Policy`, as a header or in the page, so it doesn't
  refuse a frame of ours. Seen (26.10), on that page only
- `showDirectoryPicker` (saving code to a folder) needs a click and a secure page. In a content script, and on BM's pages:
  Unverified. Without it only the ZIP is offered.
- Chrome's built-in model (Prompt API, Gemini Nano) needs roughly 22 GB of
  free disk and 16 GB RAM or a capable GPU; availability varies by version.
  Unverified (single source)
- `@view-transition { navigation: auto }` gives cross-document fades in
  Chrome 126+.

## Open questions

- Does a catalog import in the mode *Merge* keep the languages of a text that aren't
  in the file?
- Does the locale fallback work the same for every attribute? It can be switched off
  for a locale, and search refinements have none (Docs).
- Whether every BM XHR counts as activity for the idle logout, and WebDAV
  requests too.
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
