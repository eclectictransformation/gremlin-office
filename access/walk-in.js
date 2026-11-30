/* "Walk into the office" — top-right button for anyone with office access (Bryan included).
   Employee / investor / Bryan -> their desk office (the employee office with Clock in), skipping Explore.
   Sponsor who isn't also an employee -> the mall. Everyone else: no button. Text only, no new picture.
   Needs access/access.js and access/mall-store.js first. */
(function () {
  "use strict";
  function css() {
    if (document.getElementById("walk-in-css")) return;
    var st = document.createElement("style"); st.id = "walk-in-css";
    st.textContent = ".walk-in{position:fixed;top:max(.6rem,env(safe-area-inset-top));right:max(.6rem,env(safe-area-inset-right));z-index:60;display:inline-block;min-height:44px;padding:.6rem .95rem;border:2px solid #1A1A18;border-radius:10px;background:#54664A;color:#fff;font:700 .95rem/1.2 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;text-decoration:none;box-shadow:2px 2px 0 #1A1A18}.walk-in:hover{background:#3A4A33}.walk-in:focus-visible{outline:3px solid #B8775A;outline-offset:2px}";
    document.head.appendChild(st);
  }
  function go() {
    var A = window.DesksAccess, M = window.DesksMall; if (!A || !M) return;
    A.ready.then(function (me) {
      var t = M.walkTarget(me); if (!t || document.querySelector(".walk-in")) return;
      css();
      var a = document.createElement("a"); a.className = "walk-in"; a.href = (A.root || "") + t; a.textContent = "Walk into the office";
      a.setAttribute("data-walk-to", t);
      document.body.appendChild(a);
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", go); else go();
})();
