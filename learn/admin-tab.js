/* Learn tab for the Access page. Used by the local preview and, later, by
   a surgical hook in live admin. Does not replace the rest of admin. */
(function () {
  "use strict";

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  async function draw(p) {
    var Learn = window.DesksLearn;
    var Data = window.DESKS_LEARN_DATA || { pieces: [], samplePodcasts: [], podcastSlots: [] };
    if (!Learn) {
      p.innerHTML = "<h2>Learn</h2><p>The local Learn controls could not be loaded.</p>";
      return;
    }
    if (Learn.hydrate) await Learn.hydrate();
    var renoOn = Learn.isRenovationOn();
    var mode = Learn.saveMode ? Learn.saveMode() : "local";
    var modeNote = (mode === "live")
      ? "Saving now: the live Learn tables on Desks, for everyone."
      : (mode === "shared")
        ? "Saving now: the shared preview store on this computer, so another window here can see the same switches."
        : (mode === "shared-file")
          ? "This preview can read a shared file, but writes may only stay in this browser. Start the preview server if you want a real shared save."
          : "Saving now: this browser only. The shared preview store is not available.";
    var h = "<h2>Learn</h2>" +
      "<p class=\"small\">" + modeNote + (mode === "live" ? "" : " A live Desks would save this for everyone after the Learn tables exist and the live-store flag is turned on. This preview is not that, and it is not written to the live Access page or to a database from here.") + " There is no payment setup here.</p>" +
      "<p class=\"row\"><a class=\"da-btn\" href=\"../learn/\">Open the Learn corner</a> <a class=\"da-btn ghost\" href=\"../learn/bryan/\">Open Bryan's page</a> <a class=\"da-btn ghost\" href=\"../learn/ads/editor/\">Open the splash ad editor</a></p>" +
      "<h3 style=\"margin-top:1.1rem\">The whole Learn corner</h3>" +
      "<p>When Learn is closed for renovation, anyone who is not you only sees a short “Sorry, coming soon.” page. No Recipe Corner, no catalog, and not the Recipe Shelf from this corner. You still see and can edit everything.</p>" +
      "<label class=\"tg\" style=\"margin-top:.4rem\"><input type=\"checkbox\" id=\"learn-reno\"" + (renoOn ? " checked" : "") + "> Close Learn for renovation</label>" +
      "<p class=\"small\" id=\"learn-reno-state\" style=\"margin-top:.45rem\">" + (renoOn ? "Learn is closed for renovation." : "Learn is open. Visitors can open pieces that are set to live.") + "</p>" +
      "<h3 style=\"margin-top:1.3rem\">On Bryan's page</h3>" +
      "<p class=\"small\">Only topics turned on here appear on your dedicated page. Visitors still only see a topic if it is also live and Learn is open. Supplements and extracts starts off until you say you provide it. Cooking starts off until you add your own.</p>";
    Learn.bryanTopicIds().forEach(function (id) {
      var on = Learn.isOnBryanPage(id);
      var label = Learn.genreLabel(id) === id
        ? ({ continuing_education: "Continuing education", other_videos: "Other videos", podcasts: "Podcasts", recipe_corner: "Recipe Corner" }[id] || id)
        : Learn.genreLabel(id);
      h += "<div class=\"person\"><b>" + esc(label) + "</b> " +
        "<span class=\"pill " + (on ? "approved" : "pending") + "\">" + (on ? "on your page" : "not on your page") + "</span>" +
        "<div class=\"toggles\"><label class=\"tg\"><input type=\"checkbox\" data-bryanpage=\"" + esc(id) + "\"" + (on ? " checked" : "") + "> On Bryan's page</label></div></div>";
    });

    h += "<h3 style=\"margin-top:1.3rem\">Live or unlive</h3>" +
      "<p class=\"small\">Visitors only see a piece when Learn is open and that piece is live. Recipe Corner starts live. Everything else starts unlive.</p>";
    (Data.pieces || []).forEach(function (piece) {
      if (piece.testOnly) return;
      var on = Learn.isLive(piece.id);
      var genres = (piece.genres || []).map(function (g) { return Learn.genreLabel(g); }).join(", ");
      var bits = [];
      if (piece.type) bits.push(Learn.typeLabel(piece.type) || piece.type);
      if (genres) bits.push(genres);
      h += "<div class=\"person\"><b>" + esc(piece.title) + "</b> " +
        "<span class=\"pill " + (on ? "approved" : "pending") + "\">" + (on ? "Live" : "Unlive") + "</span>" +
        (bits.length ? "<p class=\"small\" style=\"margin:.2rem 0\">" + esc(bits.join(" · ")) + "</p>" : "") +
        "<div class=\"toggles\"><label class=\"tg\"><input type=\"checkbox\" data-learnlive=\"" + esc(piece.id) + "\"" + (on ? " checked" : "") + "> Live</label></div></div>";
    });

    if (Learn.massagePaths && Learn.massagePaths.length) {
      h += "<h3 style=\"margin-top:1.3rem\">Massage paths</h3><p class=\"small\">These only appear on the Massage genre page. Visitors only see a path if Learn is open, Massage is live, and that path is live.</p>";
      Learn.massagePaths.forEach(function (path) {
        var on = Learn.isPathLive(path.id);
        h += "<div class=\"person\"><b>" + esc(path.label) + "</b> " +
          "<span class=\"pill " + (on ? "approved" : "pending") + "\">" + (on ? "Live" : "Unlive") + "</span>" +
          (path.note ? "<p class=\"small\" style=\"margin:.2rem 0\">" + esc(path.note) + "</p>" : "") +
          "<div class=\"toggles\"><label class=\"tg\"><input type=\"checkbox\" data-learnpath=\"" + esc(path.id) + "\"" + (on ? " checked" : "") + "> Live</label></div></div>";
      });
    }

    h += "<h3 style=\"margin-top:1.3rem\">Podcasts</h3><p class=\"small\">A show can be tagged with one or more genres. New shows start unlive.</p>";
    function podRow(s, kind) {
      var on = kind === "added" ? !!s.live : Learn.isLive(s.id);
      var tags = (s.genres || []).map(function (g) { return Learn.genreLabel(g); }).join(", ");
      h += "<div class=\"person\"><b>" + esc(s.title) + "</b> " +
        "<span class=\"pill " + (on ? "approved" : "pending") + "\">" + (on ? "Live" : "Unlive") + "</span>" +
        (tags ? "<p class=\"small\" style=\"margin:.2rem 0\">" + esc(tags) + "</p>" : "") +
        (s.note ? "<p class=\"small\">" + esc(s.note) + "</p>" : "") +
        "<div class=\"toggles\"><label class=\"tg\"><input type=\"checkbox\" data-podlive=\"" + esc(s.id) + "\" data-podkind=\"" + esc(kind) + "\"" + (on ? " checked" : "") + "> Live</label></div></div>";
    }
    (Data.podcastSlots || []).forEach(function (s) { podRow(s, "slot"); });
    (Data.samplePodcasts || []).forEach(function (s) { podRow(s, "sample"); });
    Learn.addedPodcasts().forEach(function (s) { podRow(s, "added"); });
    h += "<div class=\"note\" style=\"margin-top:1rem\"><b>Add a show</b>" +
      "<label class=\"f\" for=\"pod-title\">Name</label><input id=\"pod-title\" type=\"text\" maxlength=\"120\">" +
      "<label class=\"f\" for=\"pod-href\">Link <span class=\"small\">(optional)</span></label><input id=\"pod-href\" type=\"text\" maxlength=\"400\">" +
      "<label class=\"f\" for=\"pod-note\">Note <span class=\"small\">(optional)</span></label><textarea id=\"pod-note\" rows=\"2\" style=\"min-height:4rem\" maxlength=\"400\"></textarea>" +
      "<p class=\"small\" style=\"margin:.6rem 0 .25rem\">Genres</p><div class=\"toggles\" id=\"pod-genres\">";
    Learn.genres.forEach(function (g) {
      h += "<label class=\"tg\"><input type=\"checkbox\" data-podgenre=\"" + esc(g.id) + "\"> " + esc(g.label) + "</label>";
    });
    h += "</div><div class=\"row\"><button class=\"da-btn\" type=\"button\" id=\"pod-save\">Add show</button><span class=\"small\" id=\"pod-msg\"></span></div></div>";

    h += "<h3 style=\"margin-top:1.3rem\">Working with / sponsors</h3>" +
      "<p class=\"small\">The public door is a quiet call to the sponsors page. Adding a sponsor here is a Learn record only. It does not grant Business Planning or any other Desks area. Use their real name. Do not invent one. New sponsors start unlisted.</p>" +
      "<label class=\"tg\"><input type=\"checkbox\" id=\"learn-places\"" + (Learn.placeLinksOn() ? " checked" : "") + "> Show the local place links on the sponsors page</label>";
    var sponsors = Learn.sponsors();
    if (!sponsors.length) h += "<p class=\"small\">No sponsors have been added yet. That is the right starting point.</p>";
    sponsors.forEach(function (s) {
      h += "<div class=\"person\"><b>" + esc(s.name) + "</b> " +
        "<span class=\"pill " + (s.listed ? "approved" : "pending") + "\">" + (s.listed ? "listed" : "unlisted") + "</span>" +
        (s.website ? "<p class=\"small\" style=\"margin:.2rem 0\"><a href=\"" + esc(s.website) + "\" rel=\"noopener noreferrer\" target=\"_blank\">Open their site</a></p>" : "") +
        (s.note ? "<p class=\"small\">" + esc(s.note) + "</p>" : "") +
        "<div class=\"row\"><label class=\"tg\"><input type=\"checkbox\" data-splisted=\"" + esc(s.id) + "\"" + (s.listed ? " checked" : "") + "> Listed</label>" +
        "<button class=\"da-btn ghost\" type=\"button\" data-spremove=\"" + esc(s.id) + "\">Remove</button></div></div>";
    });
    h += "<div class=\"note\" style=\"margin-top:1rem\" id=\"sp-form-box\"><b>Add a sponsor</b>" +
      "<label class=\"f\" for=\"sp-name\">Name</label><input id=\"sp-name\" type=\"text\" maxlength=\"120\">" +
      "<label class=\"f\" for=\"sp-web\">Website <span class=\"small\">(optional)</span></label><input id=\"sp-web\" type=\"text\" maxlength=\"400\" placeholder=\"https://\">" +
      "<label class=\"f\" for=\"sp-note\">Note, in their own words <span class=\"small\">(optional — do not invent this)</span></label><textarea id=\"sp-note\" rows=\"2\" style=\"min-height:4rem\" maxlength=\"500\"></textarea>" +
      "<div class=\"row\"><button class=\"da-btn\" type=\"button\" id=\"sp-save\">Add sponsor</button><span class=\"small\" id=\"sp-msg\"></span></div></div>";

    h += "<h3 style=\"margin-top:1.3rem\">Ads</h3>" +
      "<p class=\"small\">A short splash can appear before a video: “This video is brought to you by,” then the name and the 16:9 image. It lasts about five seconds; no one has to click. The master switch starts off. A finished ad waits for you. Approving it does not turn it on. An empty list is correct until one is sent. Do not invent sponsor names or specials.</p>" +
      "<p class=\"row\"><a class=\"da-btn ghost\" href=\"../learn/ads/editor/\">Open the splash ad editor</a></p>" +
      "<label class=\"tg\"><input type=\"checkbox\" id=\"learn-adson\"" + (Learn.adsOn() ? " checked" : "") + "> Turn splash ads on</label>" +
      "<p class=\"small\" style=\"margin-top:.4rem\">" + (Learn.adsOn() ? "Splash ads are on. If no ad is eligible, a video opens with no splash." : "Splash ads are off. No splash will appear, even if ads are listed.") + "</p>";

    var waitingAds = Learn.waitingAds ? Learn.waitingAds() : [];
    h += "<h3 style=\"margin-top:1.1rem\">Splash ads waiting for your OK</h3>";
    if (!waitingAds.length) h += "<p class=\"small\">Nothing is waiting.</p>";
    waitingAds.forEach(function (a) {
      h += "<div class=\"person\"><b>" + esc(a.name) + "</b>" +
        "<p class=\"small\" style=\"margin:.2rem 0\">" + esc(a.source === "layout" ? "Made with a layout slot" : "Uploaded a finished picture") +
        (a.layoutSlot ? " · Layout " + a.layoutSlot : "") + "</p>" +
        (a.special ? "<p style=\"white-space:pre-wrap\">" + esc(a.special) + "</p>" : "") +
        (a.createdBy ? "<p class=\"small\">Sent from a Desks account with the Sponsor switch on.</p>" : "") +
        "<div class=\"row\"><button class=\"da-btn\" type=\"button\" data-adapprove=\"" + esc(a.id) + "\">Approve</button>" +
        "<button class=\"da-btn ghost\" type=\"button\" data-addecline=\"" + esc(a.id) + "\">Not this time</button></div></div>";
    });

    var ads = Learn.ads().filter(function (a) { return a.status === "approved"; });
    if (ads.length) {
      h += "<h3 style=\"margin-top:1.1rem\">Approved ads</h3><p class=\"small\">Approved ads start off. Visitors only see one when Learn is open, the master splash switch is on, and this ad is on.</p>";
      ads.forEach(function (a) {
        var place = a.placement === "everywhere" || !a.placement ? "everywhere" : (Array.isArray(a.placement) ? a.placement.map(function (g) { return Learn.genreLabel(g); }).join(", ") : "everywhere");
        h += "<div class=\"person\"><b>" + esc(a.name || "(no name)") + "</b> " +
          "<span class=\"pill " + (a.on ? "approved" : "pending") + "\">" + (a.on ? "on" : "off") + "</span>" +
          "<p class=\"small\" style=\"margin:.2rem 0\">Times shown: " + (a.impressions || 0) + " · Placement: " + esc(place) + "</p>" +
          "<div class=\"row\"><label class=\"tg\"><input type=\"checkbox\" data-adon=\"" + esc(a.id) + "\"" + (a.on ? " checked" : "") + "> On</label>" +
          "<button class=\"da-btn ghost\" type=\"button\" data-adremove=\"" + esc(a.id) + "\">Remove</button></div></div>";
      });
    } else if (!waitingAds.length) {
      h += "<p class=\"small\">No ads yet. That is the right starting point.</p>";
    }

    h += "<h3 style=\"margin-top:1.3rem\">Waiting for your OK — videos</h3>" +
      "<p class=\"small\">Videos sent from the short sponsor form wait here. Approving one puts it on the sample sponsor page, still unlive. Turning it live is a separate step. An empty list is correct until someone tries the form.</p>";
    var waiting = Learn.waitingSubmissions();
    if (!waiting.length) h += "<p class=\"small\">Nothing is waiting.</p>";
    waiting.forEach(function (s) {
      h += "<div class=\"person\"><b>" + esc(s.title) + "</b>" +
        "<p class=\"small\" style=\"margin:.2rem 0\">" + esc(Learn.genreLabel(s.genre)) + (s.url ? " · <a href=\"" + esc(s.url) + "\" rel=\"noopener noreferrer\" target=\"_blank\">Open the link</a>" : "") + "</p>" +
        (s.description ? "<p style=\"white-space:pre-wrap\">" + esc(s.description) + "</p>" : "") +
        "<div class=\"row\"><button class=\"da-btn\" type=\"button\" data-approve=\"" + esc(s.id) + "\">Approve</button>" +
        "<button class=\"da-btn ghost\" type=\"button\" data-decline=\"" + esc(s.id) + "\">Not this time</button></div></div>";
    });
    var approved = Learn.approvedVideos();
    if (approved.length) {
      h += "<h3 style=\"margin-top:1.1rem\">Approved videos, on the sample page</h3>" +
        "<p class=\"small\">Newly approved pieces start unlive. Visitors only see them when Learn is open and the piece is live.</p>";
      approved.forEach(function (s) {
        h += "<div class=\"person\"><b>" + esc(s.title) + "</b> " +
          "<span class=\"pill " + (s.live ? "approved" : "pending") + "\">" + (s.live ? "Live" : "Unlive") + "</span>" +
          "<p class=\"small\" style=\"margin:.2rem 0\">" + esc(Learn.genreLabel(s.genre)) + "</p>" +
          "<div class=\"toggles\"><label class=\"tg\"><input type=\"checkbox\" data-sublive=\"" + esc(s.id) + "\"" + (s.live ? " checked" : "") + "> Live</label></div></div>";
      });
    }

    h += "<h3 style=\"margin-top:1.3rem\">Other people's featured things</h3>" +
      "<p class=\"small\">This stays an empty placeholder in this preview. No names. It stays unlive until you add someone.</p>";
    h += "<h3 style=\"margin-top:1.3rem\">Hidden slots, still off</h3><p class=\"small\">Empty placeholders only. They stay off, and they are not shown to anyone else. There is no payment copy here.</p><ul>";
    (Learn.hiddenSlots || []).forEach(function (slot) {
      h += "<li><b>" + esc(slot.label) + "</b> — " + esc(slot.note) + "</li>";
    });
    h += "</ul>";

    p.innerHTML = h;
    bind(p);
  }

  function bind(p) {
    var Learn = window.DesksLearn;
    function again() { return draw(p); }
    var reno = document.getElementById("learn-reno");
    if (reno) reno.onchange = function () { Learn.setRenovationOn(reno.checked).then(again); };
    p.querySelectorAll("[data-learnlive]").forEach(function (c) {
      c.onchange = function () { Learn.setLive(c.dataset.learnlive, c.checked).then(again); };
    });
    p.querySelectorAll("[data-learnpath]").forEach(function (c) {
      c.onchange = function () { Learn.setPathLive(c.dataset.learnpath, c.checked).then(again); };
    });
    p.querySelectorAll("[data-bryanpage]").forEach(function (c) {
      c.onchange = function () { Learn.setOnBryanPage(c.dataset.bryanpage, c.checked).then(again); };
    });
    p.querySelectorAll("[data-podlive]").forEach(function (c) {
      c.onchange = function () { Learn.setPodcastLive(c.dataset.podlive, c.checked).then(again); };
    });
    var places = document.getElementById("learn-places");
    if (places) places.onchange = function () { Learn.setPlaceLinksOn(places.checked).then(again); };
    var save = document.getElementById("pod-save");
    if (save) save.onclick = function () {
      var title = (document.getElementById("pod-title").value || "").trim();
      var msg = document.getElementById("pod-msg");
      if (!title) { msg.textContent = "Please add a name."; return; }
      var genres = [];
      p.querySelectorAll("[data-podgenre]").forEach(function (c) { if (c.checked) genres.push(c.dataset.podgenre); });
      Learn.savePodcast({ title: title, href: (document.getElementById("pod-href").value || "").trim(), note: (document.getElementById("pod-note").value || "").trim(), genres: genres, live: false }).then(again);
    };
    var adsOn = document.getElementById("learn-adson");
    if (adsOn) adsOn.onchange = function () { Learn.setAdsOn(adsOn.checked).then(again); };
    p.querySelectorAll("[data-adon]").forEach(function (c) {
      c.onchange = function () {
        Learn.setAdOn(c.dataset.adon, c.checked).then(again).catch(function (e) { alert(e.message); again(); });
      };
    });
    p.querySelectorAll("[data-adremove]").forEach(function (b) {
      b.onclick = function () { if (!confirm("Remove this ad?")) return; Learn.removeAd(b.dataset.adremove).then(again); };
    });
    p.querySelectorAll("[data-adapprove]").forEach(function (b) {
      b.onclick = function () { Learn.setAdStatus(b.dataset.adapprove, "approved").then(again); };
    });
    p.querySelectorAll("[data-addecline]").forEach(function (b) {
      b.onclick = function () { Learn.setAdStatus(b.dataset.addecline, "declined").then(again); };
    });
    var spSave = document.getElementById("sp-save");
    if (spSave) spSave.onclick = function () {
      var msg = document.getElementById("sp-msg");
      Learn.saveSponsor({
        name: (document.getElementById("sp-name").value || "").trim(),
        website: (document.getElementById("sp-web").value || "").trim(),
        note: (document.getElementById("sp-note").value || "").trim(),
        listed: false
      }).then(again).catch(function (e) { msg.textContent = e.message || "Could not save."; });
    };
    p.querySelectorAll("[data-splisted]").forEach(function (c) {
      c.onchange = function () { Learn.setSponsorListed(c.dataset.splisted, c.checked).then(again); };
    });
    p.querySelectorAll("[data-spremove]").forEach(function (b) {
      b.onclick = function () { if (!confirm("Remove this sponsor record? This does not change any Desks access.")) return; Learn.removeSponsor(b.dataset.spremove).then(again); };
    });
    p.querySelectorAll("[data-approve]").forEach(function (b) {
      b.onclick = function () { Learn.setSubmissionStatus(b.dataset.approve, "approved").then(again); };
    });
    p.querySelectorAll("[data-decline]").forEach(function (b) {
      b.onclick = function () { Learn.setSubmissionStatus(b.dataset.decline, "declined").then(again); };
    });
    p.querySelectorAll("[data-sublive]").forEach(function (c) {
      c.onchange = function () { Learn.setSubmissionLive(c.dataset.sublive, c.checked).then(again); };
    });
  }

  window.DesksLearnAdmin = { draw: draw };
})();
