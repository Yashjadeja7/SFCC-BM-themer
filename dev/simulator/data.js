/* BM simulator — fake data. Everything here is made up: example.com emails,
   555 phone numbers, documentation IP ranges, test card numbers. */
"use strict";

// One simulated instance per host. The type comes from the host name, as on
// real primary instance groups and on-demand sandboxes.
const HOSTS = {
  "zzxx-001.dx.commercecloud.salesforce.com": { type: "Sandbox", realm: "zzxx" },
  "zzxx-002.dx.commercecloud.salesforce.com": { type: "Sandbox", realm: "zzxx" },
  "development-eu01-acme.demandware.net": { type: "Development", realm: "acme" },
  "staging-eu01-acme.demandware.net": { type: "Staging", realm: "acme" },
  "production-eu01-acme.demandware.net": { type: "Production", realm: "acme" }
};

function freshState() {
  return {
    instanceTz: "Etc/UTC",
    sites: [
      { id: "RefArch", name: "RefArch", tz: "America/New_York", locale: "en_US" },
      { id: "RefArchGlobal", name: "RefArch Global", tz: "Europe/Berlin", locale: "en_GB" },
      { id: "AcmeJP", name: "Acme Japan", tz: "Asia/Tokyo", locale: "ja_JP" }
    ],
    products: [
      { id: "P-1001", name: "Linen Shirt", online: true, price: "49.00", color: "#1f6fc5" },
      { id: "P-1002", name: "Canvas Tote", online: true, price: "24.00", color: "#2e844a" },
      { id: "P-1003", name: "Wool Scarf", online: false, price: "35.00", color: "#b3261e" },
      { id: "P-1004", name: "Rain Jacket", online: true, price: "129.00", color: "#ffb75d" }
    ],
    customers: [
      { no: "00001001", first: "Jane", last: "Doe", email: "jane.doe@example.com", phone: "+1 415 555 0134", city: "San Francisco" },
      { no: "00001002", first: "Arjun", last: "Mehta", email: "arjun.mehta@example.org", phone: "+91 98765 43210", city: "Pune" },
      { no: "00001003", first: "Lena", last: "Fischer", email: "l.fischer@example.net", phone: "+49 30 5550 1234", city: "Berlin" },
      { no: "00001004", first: "Kenji", last: "Sato", email: "kenji.sato@example.com", phone: "(555) 010-9988", city: "Osaka" }
    ],
    orders: [
      { no: "00012001", customer: "jane.doe@example.com", total: "73.00", card: "4111 1111 1111 1111", ip: "192.0.2.44", status: "New" },
      { no: "00012002", customer: "l.fischer@example.net", total: "129.00", card: "************4444", ip: "198.51.100.7", status: "Shipped" },
      { no: "00012003", customer: "kenji.sato@example.com", total: "24.00", card: "5555-5555-5555-4444", ip: "2001:db8::17", status: "Cancelled" }
    ],
    campaigns: [
      // Stored as wall-clock times in the site's time zone, the way BM shows them.
      // spring-de starts inside Berlin's daylight-saving gap (02:00-03:00).
      { id: "holiday-2026", site: "RefArch", name: "Holiday 2026", start: "2026-12-24T09:00", end: "2026-12-27T23:59" },
      { id: "new-year", site: "RefArch", name: "New Year", start: "2026-12-31T22:00", end: "2027-01-02T06:00" },
      { id: "spring-de", site: "RefArchGlobal", name: "Frühling", start: "2027-03-28T02:30", end: "2027-04-04T23:59" },
      { id: "summer-jp", site: "AcmeJP", name: "Summer Sale", start: "2027-07-01T00:00", end: "2027-07-15T23:59" }
    ],
    jobs: [
      // Instance time zone.
      { id: "Reindex", next: "2026-12-18T02:00", every: "Daily", last: "OK" },
      { id: "ExportOrders", next: "2026-12-17T23:30", every: "Every 30 minutes", last: "OK" },
      { id: "ImportCatalog", next: "2027-03-28T02:30", every: "Weekly", last: "ERROR" }
    ],
    content: {
      "home-hero": {
        name: "Home hero",
        body: '<div class="hero">\n  <h1>Holiday sale</h1>\n  <p>Up to 40% off. <a href="$url(\'Search-Show\',\'cgid\',\'sale\')$">Shop now</a></p>\n  <img src="$staticlink$/images/hero.jpg">\n  <a href="http://example.com/old">Old link</a>\n  <div class="note">Ends Dec 27\n</div>',
        config: '{"autoplay":true,"slides":3,"theme":{"bg":"#0b1f3a","fg":"#ffffff"}}',
        bg: "#0b1f3a"
      },
      "footer-links": {
        name: "Footer links",
        body: '<ul class="footer-links">\n  <li><a href="$url(\'Page-Show\',\'cid\',\'about\')$">About</a></li>\n  <li><a href="$httpsUrl(\'Account-Show\')$">Account</a></li>\n</ul>\n$include(\'Page-Include\',\'cid\',\'social\')$',
        config: '{"columns": 2, "showSocial": true,}',
        bg: "#ffffff"
      }
    },
    replications: [
      { id: "repl-41", type: "Data", target: "Production", status: "Finished", when: "2026-12-16T21:00" },
      { id: "repl-42", type: "Code", target: "Production", status: "Pending", when: "2026-12-17T21:00" }
    ]
  };
}

module.exports = { HOSTS, freshState };
