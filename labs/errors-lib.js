/* Logs, jobs and files: what an error usually means and what to check, and BM's
   quota messages in words. The part without a page. No side effects; tested by
   test/errors.test.js. Exposes window.SFCCLABS.errors.

   An error that's missing here is one entry in ERRORS; a quota, one in QUOTAS.
   Say it as you'd say it to a colleague who has never seen it, and only what's
   true in general: the text is shown under "What this usually means". */
(function (root) {
  "use strict";
  const L = root.SFCCLABS = root.SFCCLABS || {};
  if (L.errors) return;

  /* ---------- errors ---------- */
  // [what's looked for, what it means, what to check, what helps].
  //   $1 $2     what the brackets of the pattern found.
  //   helps     { code: "$1" } a file to look for in Code, { meta: "$1" } an attribute,
  //             { jobs: true } what ran at the time, { quota: true } the quotas.
  // The first one that fits counts, so what's special stands above what's general.
  const PATH = "Is the cartridge on this site's path, and is it in the active code version?", CASE = "Are upper and lower case letters the same? BM's servers tell them apart.";
  const ERRORS = [
    [/Unknown dynamic property '?"?([\w.]+)'?"?(?: for (?:class )?([\w.]+))?/i, "The attribute “$1” doesn't exist on this BM, or it's spelled another way.",
      ["Is it in the object type's attribute list, with the same capital letters?", "It works on another BM? Then its definition was never brought here: export it there and import it here."], { meta: "$1" }],
    [/(?:outside (?:of )?a transaction|ORMTransaction|no transaction (?:is )?active|TransactionRequired)/i, "The code changed a record without a transaction around it.",
      ["Put the change into Transaction.wrap(function () { … }).", "In an OCAPI or SCAPI hook: “modify…Response” hooks may only change the answer. Records are changed in “before…” and “after…” hooks."]],
    [/HookCircuitBreaker/i, "BM has switched this hook off for a minute: more than half of its last 100 calls failed.",
      ["The real error is further back, in the same hook. Look at what the log has just before this began."]],
    [/custom-api-circuit-breaker/i, "BM has switched this custom API off for a while: too many of its calls failed.",
      ["The real error is further back, from the same API."]],
    [/CIRCUIT_BROKEN/, "BM stopped calling this service for a while, because too many calls failed.",
      ["Look for the errors just before this began: they say why the service failed.", "How many failures are allowed is in the service's profile, under Administration, Operations, Services."]],
    [/RATE_LIMITED/, "The site called this service more often than its profile allows.",
      ["Keep the answers for a while instead of asking each time.", "The limit is in the service's profile, under Administration, Operations, Services."]],
    [/SERVICE_UNAVAILABLE[^\n]*\bDISABLED\b|\bDISABLED\b[^\n]*SERVICE_UNAVAILABLE/, "The service is switched off in BM.", ["Administration, Operations, Services: open the service and look at “Enabled”."]],
    [/CONFIG_PROBLEM/, "BM can't call this service as it's set up.", ["Does the service have a profile and credentials with an address? They differ for each BM and often aren't copied along."]],
    [/(?:SocketTimeout|ConnectTimeout|Read timed out|connect timed out|errorMessage=[^\n]*timed? ?out)/i, "The other system didn't answer in time.",
      ["Is it slow for everybody, or only for some requests?", "The time it gets is in the service's profile, under Administration, Operations, Services.", "Shoppers wait for this. Can the page do without the answer, or can a job fetch it before?"]],
    [/UnknownHost(?:Exception)?:? ?([\w.-]+)?/, "There's no server with this address.", ["Look at the address in the service's credentials: it may be the one of another BM, or misspelled."]],
    [/SSLHandshake|PKIX path|certificate_unknown|unable to find valid certification/i, "BM and the other system couldn't agree on a secure connection.",
      ["Has the other system's certificate run out or changed?", "One that isn't signed by a public authority has to be added under Administration, Operations, Private Keys and Certificates."]],
    [/Connection (?:refused|reset)|NoHttpResponse/i, "The other system closed the connection.", ["Is it running? Does it only let known addresses in, and are BM's among them?"]],
    [/SERVICE_UNAVAILABLE/, "BM didn't call this service at all, or got no answer.", ["The rest of the message says why: a time-out, too many failures, or a service that's switched off."]],

    [/The function '([^']+)' was not found in controller '([^']+)'/, "The controller “$2” has no route “$1”.",
      ["Is it spelled the same, and does the file end with module.exports = server.exports()?", "Another cartridge further left on the path may have a $2.js that replaces this one without extending it."], { code: "controllers/$2.js" }],
    [/Requested template '?([^\s']+)'? (?:was )?not found|Template not found:? ?'?([\w/.-]+)?/i, "No cartridge on the site's path has this template.", [PATH, CASE], { code: "$1.isml" }],
    [/(?:Module|module) ["']?([^"'\s]+)["']? (?:was |is )?not found|Cannot find module ["']([^"']+)/, "No cartridge on the site's path has “$1”.", [PATH, CASE], { code: "$1" }],
    [/TypeError: Cannot (?:read|call|set) (?:property|method) "([^"]+)" (?:from|of) (null|undefined)/, "The code wants “$1” of something that is $2.",
      ["Look at the line below: which value can be missing? Often it's a product that's offline or has no price, an empty basket, or a guest without a profile.", "Test for it before it's used."]],
    [/TypeError: Cannot (?:read|set) propert(?:y|ies) (?:of (null|undefined) \((?:reading|setting) '([^']+)'\)|'([^']+)' of (null|undefined))/, "The code reads something of a value that isn't there.", ["Look at the line below: which value can be missing? Test for it before it's used."]],
    [/TypeError: (?:Cannot find function ([\w$]+) in object|([\w$.]+) is not a function)/, "What the code calls isn't a function of that object.",
      ["Has another cartridge on the path a version of this module without it?", "Newer JavaScript and API methods need a newer compatibility mode of the code version."]],
    [/ReferenceError: "?([\w$]+)"? is not defined/, "Nothing here is called “$1”.", ["A typing mistake, or a line with require that's missing."]],
    [/NullArgumentException|Argument "?[\w$]+"? (?:is|was|must not be) null/i, "A method of BM got null, and doesn't take that.", ["Look at the line below: which of the values it hands over can be missing?"]],
    [/SyntaxError: (?:Unexpected token|JSON)|JSON\.parse/i, "This text isn't JSON.", ["Often another system sent an error page or nothing at all. Look at its status before reading its answer."]],
    [/missing ; before statement|invalid property id|syntax error|SyntaxError/i, "BM can't read this script.",
      ["A typing mistake, or JavaScript that's too new for the code version's compatibility mode (Administration, Site Development, Code Deployment)."]],

    [/OptimisticLock|concurrent(?:ly)? (?:modif|updat)|ConcurrentModification/i, "Two requests changed the same record at the same moment, and this one came second.",
      ["Keep transactions short, and don't call other systems inside one.", "In a job: does it run at the same time as another one that changes the same records?"]],
    [/SecurityException[^\n]*order|getOrder[^\n]*token/i, "A shopper's request asked for an order without the order's token.", ["Use OrderMgr.getOrder(orderNo, orderToken). Without it, anybody could read other people's orders."]],
    [/csrf[^\n]*(?:mismatch|invalid|fail)/i, "A form came back without the right security token.", ["Usually a page that was open for long, or a bot. If it's every shopper: is the page with the form kept in the page cache?"]],
    [/QuotaLimitExceeded|quota[^\n]*(?:exceeded|\benforced\b)/i, "One of BM's limits was reached, so BM stopped the script.", ["The Quotas tab here has the limit, how far it went, and where."], { quota: true }],
    [/script(?:ing)?[^\n]{0,40}(?:timeout|timed out|time limit)|execution (?:was )?stopped after/i, "The script took too long, so BM stopped it.", ["Does it go through all products or orders in one request? That belongs in a job."]],

    [/InvalidAccessToken/, "The access token has run out or isn't meant for this BM.", ["Get a new one and try again. Tokens last 30 minutes at most."]],
    [/ClientAccessForbidden/, "This API client may not use this address.", ["Administration, Site Development, Open Commerce API Settings: is the resource there for this client, with this method and this version?"]],
    [/(?:Unknown|Missing)ClientId/, "BM doesn't know the API client that asked, or it didn't say who it is.", ["Is the client ID in the Open Commerce API settings of this site?"]],
    [/UnknownPropertyException|UnknownProperty/, "What was sent has a field that BM doesn't know.", ["Custom attributes begin with “c_”. Is it spelled like the attribute's ID?"]],

    [/Invalid byte \d of \d-byte UTF-8/i, "The file isn't written in UTF-8.", ["Save it as UTF-8 again, where it's made. The first line of an XML file only says what it should be."]],
    [/ErrorAcquiringEditingLocks|_upload-[^\s]*\.zip\]? is locked|resource busy|NOWAIT|LockedException|is locked by/i, "Something else is working on this right now.",
      ["Another job, import or replication at the same time, or a colleague who has the record open. Jobs here shows what ran at the time."], { jobs: true }],
    [/ErrorLiveStagingProcessKilled/, "The replication was stopped before it was done.", ["Start it again, and don't run big jobs at the same time."]],
    [/413 Payload Too Large|Payload Too Large/i, "The file is too big to upload in one go.", ["Send less, or in parts."]],
    [/\bDATA(?:ERROR|WARNING)\b/, "The import read the file, but didn't take everything in it.", ["The lines around this one say which record and why. The others were imported."]],
    [/OutOfMemory|memory limit/i, "The script used too much memory.", ["Don't collect everything in a list: read record by record, and close iterators."]]
  ];
  const fill = (s, m) => s.replace(/\$(\d)/g, (x, n) => m[n] || (n === "1" && (m[2] || m[3])) || "").replace(/“”/g, "it");
  // e: an entry of parseLog, cause: what's behind it. lines: the public ones.
  // -> { what, check: [...], code, meta, quota, jobs } or null.
  function explain(e, cause, lines) {
    const texts = [cause, e.text, (lines || []).slice(0, 80).join("\n")].filter(Boolean).map((x) => String(x).slice(0, 6000));
    for (const t of texts) for (const [re, what, check, more] of ERRORS) {
      const m = re.exec(t); if (!m) continue;
      const file = more && more.code ? fill(more.code, m).replace(/^\*\//, "").replace(/^\.isml$/, "") : "";
      return { what: fill(what, m), check: check.map((c) => fill(c, m)), code: file, meta: more && more.meta ? fill(more.meta, m).replace(/^custom\./, "") : "", quota: !!(more && more.quota), jobs: !!(more && more.jobs) };
    }
    return null;
  }

  /* ---------- quotas ---------- */
  // [which, what it counts, what helps]. The numbers are in the message itself.
  const QUOTAS = [
    [/HTTPClient|\bhttp.*send/i, "Calls to other systems in one request", "Keep answers for a while (the service's own cache or a custom cache), ask for several things in one call, or let a job fetch them."],
    [/jsJSONStringLength/i, "The length of a text made with JSON.stringify", "Leave out what isn't needed, or write to a file bit by bit."],
    [/jsStringLength/i, "The length of a text in a script", "Write to a file bit by bit instead of building one long text."],
    [/jsArraySize|jsArray/i, "How many entries an array has", "Go through the records one by one with the iterator, instead of collecting them."],
    [/collectionSize|collections?\b/i, "How many entries a collection has", "Go through the records one by one with the iterator, instead of calling asList()."],
    [/jsObjectSize/i, "How many properties an object has", "Use a dw.util.HashMap, or split it up."],
    [/CustomObjectMgr|CustomObject/i, "Custom objects made, changed or read", "Do it in a job, and give custom objects a retention time so that old ones go away."],
    [/queryAllSiteProducts|ProductMgr\.(?:query|search)|querySiteCatalogProducts/i, "Reading all products", "That's for jobs. On a page, use the product search."],
    [/OrderMgr\.(?:query|search|process)|queryOrders/i, "Reading many orders", "Do it in a job, with a query that finds few."],
    [/ProfileMgr|CustomerMgr\.(?:query|search|process)/i, "Reading many customers", "Do it in a job, with a query that finds few."],
    [/session/i, "What's kept in a shopper's session", "Keep an ID there, and read the rest when it's needed."],
    [/File|FileWriter|WebDAV|sftp|ftp/i, "Working with files", "Files are for jobs, not for pages."],
    [/Mail/i, "Emails sent in one request", "Send them from a job."],
    [/Promotion/i, "Promotions", "Delete old ones: those that ended still count."],
    [/SlotConfiguration|Slot/i, "Content slot configurations", "Delete old ones: those that ended still count."],
    [/CustomerGroup/i, "Customer groups", "Delete the ones that nothing uses."],
    [/PriceBook/i, "Price books", "Delete the ones no site uses."],
    [/Basket|LineItem/i, "Lines in a basket", "Limit how much a shopper can add."]
  ];
  const num = (s) => s === undefined ? null : +String(s).replace(/[^\d]/g, "");
  const HEAD = /Quota\s+([^\s(@]+(?:\(\))?)(?:@([\w-]+))?\s*\(([^)]*)\)\s*:?\s*(.*)$/;
  // A line of a quota log -> { name, scope, internal, enforced, limit, warn, over,
  // times, max, spot } or null.
  function quota(text) {
    const m = HEAD.exec(String(text).slice(0, 2000)); if (!m) return null;
    const rest = m[4], n = (re, s) => { const x = re.exec(s); return x ? num(x[1]) : null; };
    const loc = (/current location: ?(.*)$/.exec(rest) || [])[1] || "", spot = /controller "([^"]+)"/.exec(loc) || /(?:template|script|job|step) "([^"]+)"/.exec(loc) || /pipeline "([^"]+)"/.exec(loc);
    return { name: m[1].replace(/^api\./, "").replace(/^dw\.\w+\./, ""), scope: m[2] || "", internal: /\binternal\b/i.test(m[3]), enforced: /\benforced\b/i.test(m[3]) && !/not enforced/i.test(m[3]),
      limit: n(/limit (?:of )?([\d,.]+)/i, m[3]), warn: n(/warn(?:ing)? (?:of |at )?([\d,.]+)/i, m[3]), over: /limit exceeded/i.test(rest), times: n(/([\d,.]+) time/i, rest) || 1, max: n(/max(?:imum)? actual (?:was |value was )?([\d,.]+)/i, rest), spot: spot ? spot[1] : "" };
  }
  // -> one for each quota, what matters first: { key, name, scope, internal,
  // enforced, limit, warn, over, times, max, first, last, spots: [[where, times]],
  // what, help }. level: 0 BM stopped it, 1 over the limit, 2 near it, 3 BM's own.
  function quotas(entries) {
    const by = new Map();
    entries.forEach((e) => {
      const q = quota(e.text); if (!q) return;
      const key = q.name + "@" + q.scope; let g = by.get(key);
      if (!g) { const known = QUOTAS.find(([re]) => re.test(q.name)); by.set(key, g = Object.assign({ key, first: e.t, last: e.t, spots: new Map(), what: known ? known[1] : "", help: known ? known[2] : "" }, q, { times: 0, over: false, max: null })); delete g.spot; }
      g.first = Math.min(g.first, e.t); g.last = Math.max(g.last, e.t); g.times += q.times; g.over = g.over || q.over; if (q.max !== null) g.max = Math.max(g.max || 0, q.max);
      const at = q.spot || e.where; if (at) g.spots.set(at, (g.spots.get(at) || 0) + q.times);
    });
    return [...by.values()].map((g) => Object.assign(g, { spots: [...g.spots].sort((a, b) => b[1] - a[1]), level: g.internal ? 3 : g.over && g.enforced ? 0 : g.over ? 1 : 2 }))
      .sort((a, b) => a.level - b.level || b.last - a.last);
  }

  L.errors = { ERRORS, QUOTAS, explain, quota, quotas };
})(typeof window !== "undefined" ? window : globalThis);
