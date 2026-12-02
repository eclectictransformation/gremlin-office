/* Gremlin Desks: modest "Enter the mall" control on inner pages.
   Injected once from this shared file. Skips the mall itself (sponsor-wing)
   and the welcome doors / puzzle / name stages (those use the wide
   "Take a walk through the mall" tile on the doors screen). */
(function () {
  "use strict";
  if (window.__desksMallEntry) return;
  window.__desksMallEntry = true;

  var script = document.currentScript;
  if (!script) {
    var list = document.getElementsByTagName("script");
    for (var i = list.length - 1; i >= 0; i--) {
      if (/(^|\/)desks-bar\.js(\?|$)/.test(list[i].src)) { script = list[i]; break; }
    }
  }
  var root = script && script.src ? script.src.replace(/desks-bar\.js(\?.*)?$/, "") : "";
  var href = root + "sponsor-wing/";
  var logo = root + "sponsor-wing/brand/nem-logo-192.png";

  function pathNorm() {
    return (location.pathname || "").replace(/\\/g, "/");
  }
  function onMall() {
    return /(?:^|\/)sponsor-wing(?:\/|$)/.test(pathNorm());
  }
  function welcomeWideTileVisible() {
    var doors = document.getElementById("stage-doors");
    if (!doors) return false;
    function showing(el) { return el && !el.hasAttribute("hidden"); }
    return showing(doors) ||
      showing(document.getElementById("stage-puzzle")) ||
      showing(document.getElementById("stage-name"));
  }

  function buildLink(kind) {
    var a = document.createElement("a");
    a.className = "desks-mall-entry desks-mall-entry--" + kind;
    a.href = href;
    var img = document.createElement("img");
    img.src = logo;
    img.alt = "";
    img.width = 22;
    img.height = 20;
    img.setAttribute("aria-hidden", "true");
    var span = document.createElement("span");
    span.textContent = "Enter the mall";
    a.appendChild(img);
    a.appendChild(span);
    return a;
  }

  function mount() {
    if (onMall()) return;
    if (document.querySelector(".desks-mall-entry")) return;
    var bar = document.querySelector("nav.desks-bar, .desks-bar");
    if (bar) {
      bar.appendChild(buildLink("bar"));
      return;
    }
    var home = document.querySelector("a.desks-home");
    if (home && home.parentNode) {
      home.insertAdjacentElement("afterend", buildLink("pill"));
      return;
    }
    if (document.body) document.body.appendChild(buildLink("float"));
  }

  function sync() {
    if (onMall()) {
      var el = document.querySelector(".desks-mall-entry");
      if (el) el.parentNode.removeChild(el);
      return;
    }
    if (welcomeWideTileVisible()) {
      var hide = document.querySelector(".desks-mall-entry");
      if (hide) hide.hidden = true;
      return;
    }
    var existing = document.querySelector(".desks-mall-entry");
    if (!existing) {
      if (document.body) mount();
    } else {
      existing.hidden = false;
    }
  }

  function boot() {
    sync();
    if (document.getElementById("stage-doors") && document.body) {
      new MutationObserver(sync).observe(document.body, {
        attributes: true,
        subtree: true,
        attributeFilter: ["hidden"]
      });
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
