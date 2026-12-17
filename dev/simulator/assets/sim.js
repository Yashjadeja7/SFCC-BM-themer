/* BM simulator: client behaviour the extension has to cope with. */
(function () {
  "use strict";
  // Cosmos: the app appears once its "navigation module" has loaded.
  var app = document.querySelector("ccbm.is-loading");
  if (app) setTimeout(function () { app.classList.remove("is-loading"); }, 120);

  // Script apps (Customer Groups, ...): nothing, then a frame with a loading
  // mask, then the rows; often after the page's load event.
  var root = document.getElementById("bm-root");
  if (root) {
    setTimeout(function () {
      root.innerHTML = '<div class="slds-card"><div class="slds-card__body"><div class="dw-loading-message">Loading customer groups...</div><div class="dw-progress"></div></div></div>';
    }, 300);
    setTimeout(function () {
      root.innerHTML = '<div class="slds-card"><div class="slds-card__body"><table class="infobox" width="100%">' +
        '<tr><td class="table_header">ID</td><td class="table_header">Description</td><td class="table_header">Members</td></tr>' +
        '<tr><td class="table_detail">Everyone</td><td class="table_detail">All customers</td><td class="table_detail">-</td></tr>' +
        '<tr><td class="table_detail">VIP</td><td class="table_detail">Customers with 5+ orders, e.g. jane.doe@example.com</td><td class="table_detail">12</td></tr>' +
        '</table></div></div>';
    }, 1100);
  }
})();
