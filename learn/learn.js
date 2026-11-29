/* Local Learn preview v3: hero + rows, Bryan's page, genres, search, splash ads, simple sponsor form.
   No teacher portal, no other-people accounts, no Learn tickets, no coupon codes. */
(function () {
  "use strict";

  var L = window.DesksLearn;
  var DATA = window.DESKS_LEARN_DATA || { pieces: [], pages: {}, samplePodcasts: [], podcastSlots: [], advisory: "" };
  var script = document.currentScript || document.querySelector('script[src*="learn.js"]');
  var PAGE = (script && script.getAttribute("data-page")) || "hub";
  var TILE = script && script.getAttribute("data-tile");
  var ROOT = (script && script.getAttribute("data-root")) || "../";
  var app = document.getElementById("app");
  var PAGE_SIZE = 6;
  var shown = PAGE_SIZE;
  var query = "";
  var genreSel = "";
  var typeSel = "";
  var resourceType = "all";
  var bryan = false;

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function pieces() { return (DATA.pieces || []).slice(); }
  function pieceById(id) {
    var list = pieces();
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }
  function visibleTo(person, id) {
    if (person) return true;
    return L.isLive(id);
  }

  function allPodcasts(person) {
    var out = [];
    (DATA.podcastSlots || []).forEach(function (s) {
      out.push({
        id: s.id, title: s.title, note: s.note || "", href: s.href || "",
        genres: s.genres || [], slot: true, sample: false,
        live: L.isLive(s.id), teacher: ""
      });
    });
    (DATA.samplePodcasts || []).forEach(function (s) {
      out.push({
        id: s.id, title: s.title, note: s.note || "", href: s.href || "",
        genres: s.genres || [], slot: false, sample: true,
        live: L.isLive(s.id), teacher: "", about: s.note || ""
      });
    });
    L.addedPodcasts().forEach(function (s) {
      out.push({
        id: s.id, title: s.title, note: s.note || "", href: s.href || "",
        genres: s.genres || [], slot: false, sample: false, added: true,
        live: !!s.live, teacher: ""
      });
    });
    if (!person) out = out.filter(function (s) { return s.live; });
    return out;
  }

  function haystack(item) {
    var genres = (item.genres || []).map(function (g) { return L.genreLabel(g); }).join(" ");
    return [item.title, item.about, item.note, item.type, L.typeLabel(item.type), item.teacher, genres, (item.genres || []).join(" ")].join(" ").toLowerCase();
  }
  function matchesQuery(item, q) {
    if (!q) return true;
    return haystack(item).indexOf(q) !== -1;
  }

  function catalog(person) {
    var list = pieces().filter(function (p) { return visibleTo(person, p.id); });
    var pods = allPodcasts(person).map(function (s) {
      return {
        id: s.id,
        title: s.title,
        about: s.note || "",
        genres: s.genres || [],
        type: "podcast",
        teacher: s.teacher || "",
        href: "podcasts/",
        sample: !!s.sample,
        live: s.live,
        podcast: true
      };
    });
    return list.concat(pods);
  }

  function filtered(person) {
    var q = query.trim().toLowerCase();
    return catalog(person).filter(function (p) {
      if (!matchesQuery(p, q)) return false;
      if (genreSel && (p.genres || []).indexOf(genreSel) < 0) return false;
      if (typeSel) {
        if (typeSel === "other_videos") return p.type === "other_videos" || p.type === "videos";
        if (typeSel === "continuing_education") return p.type === "continuing_education";
        return p.type === typeSel;
      }
      return true;
    });
  }

  function logo() { return ROOT + "assets/brand/et-logo.png"; }

  function chrome(inner, opts) {
    opts = opts || {};
    var backHref = opts.backHref || (PAGE === "hub" ? ROOT + "?door=explore" : "../");
    var backLabel = opts.backLabel || (PAGE === "hub" ? "Back to Here to explore" : "Back to Learn");
    var who = bryan ? "Signed in as Bryan" : "Browsing as a visitor";
    var hero = opts.noHero ? "" : (
      '<header class="hero">' +
      '<img class="mark" src="' + esc(logo()) + '" width="112" height="112" alt="Eclectic Transformation">' +
      '<span class="clay-bar" aria-hidden="true"></span>' +
      (opts.kicker ? '<p class="kicker">' + esc(opts.kicker) + "</p>" : "") +
      "<h1>" + (opts.titleHtml || esc(opts.title || "Learn")) + "</h1>" +
      (opts.lead ? '<p class="lead">' + esc(opts.lead) + "</p>" : "") +
      '<p class="hub-line">Warren County</p>' +
      '<p class="creator">Eclectic Transformation is a creator of this platform.</p>' +
      "</header>"
    );
    var support = opts.support ? '<p class="support">Would you like to support this project?</p>' : "";
    return '<div class="wrap">' +
      '<div class="backrow"><a class="link" href="' + esc(backHref) + '">&larr; ' + esc(backLabel) + '</a>' +
      '<span class="who">' + who + "</span></div>" +
      hero + support + inner +
      "</div>";
  }

  function splash() {
    app.innerHTML = '<div class="wrap">' +
      '<div class="backrow"><a class="link" href="' + esc(ROOT + "?door=explore") + '">&larr; Back to Here to explore</a></div>' +
      '<header class="hero"><img class="mark" src="' + esc(logo()) + '" width="112" height="112" alt="Eclectic Transformation"><span class="clay-bar" aria-hidden="true"></span></header>' +
      '<div class="splash"><h1>Sorry, coming soon.</h1>' +
      '<figure class="noodle-slot"><div class="noodle-empty">Picture goes here</div>' +
      "<figcaption>A picture of Noodle, the operations gremlin, maniacally driving a go-kart into a wall as a crash dummy will go here. There is no drawing in this spot yet.</figcaption>" +
      "</figure></div>" +
      "</div>";
    document.title = "Sorry, coming soon. · Learn · The Gremlin Desks";
  }

  function sponsorsOnly() {
    app.innerHTML = chrome(
      '<div class="card"><h1>This form is for sponsors</h1><p>Bryan turns the sponsor forms on for a sponsor\'s account. If you are working with Bryan, ask him.</p><p><a class="link" href="../">Back to Learn</a></p></div>',
      { noHero: true, title: "For sponsors", backHref: "../", backLabel: "Back to Learn" }
    );
    document.title = "For sponsors · Learn · The Gremlin Desks";
  }

  function unavailable() {
    app.innerHTML = chrome(
      '<div class="card"><h1>This topic isn\'t available yet</h1><p>This page is not open right now.</p><p><a class="link" href="../">Back to Learn</a></p></div>',
      { noHero: true, title: "Not available", backHref: "../", backLabel: "Back to Learn" }
    );
    document.title = "Not available · Learn · The Gremlin Desks";
  }

  function badgeLive(id) {
    if (!bryan) return "";
    var on = L.isLive(id);
    return '<span class="badge ' + (on ? "live" : "unlive") + '">' + (on ? "Live" : "Unlive") + "</span>";
  }

  function resultCard(p) {
    var tags = (p.genres || []).map(function (g) { return L.genreLabel(g); }).filter(Boolean);
    var bits = [];
    if (p.type && p.type !== "page") bits.push(L.typeLabel(p.type));
    if (tags.length) bits.push(tags.join(", "));
    if (p.teacher) bits.push(p.teacher);
    var href = p.href || "#";
    if (PAGE !== "hub" && href.indexOf("http") !== 0 && href.charAt(0) !== "#") {
      /* topic pages live one folder deeper; catalog hrefs are from learn/ */
      if (href.indexOf("../") !== 0 && href.indexOf(ROOT) !== 0) href = "../" + href;
    }
    return '<a class="result' + (bryan && !L.isLive(p.id) ? " unlive" : "") + '" href="' + esc(href) + '">' +
      badgeLive(p.id) +
      (p.sample ? '<span class="badge sample">Sample, replace me</span>' : "") +
      "<h3>" + esc(p.title) + "</h3>" +
      (p.about ? "<p>" + esc(p.about) + "</p>" : "") +
      (bits.length ? '<p class="meta">' + esc(bits.join(" · ")) + "</p>" : "") +
      "</a>";
  }

  function pairNote(piece) {
    if (!piece || !piece.pair) return "";
    var other = pieceById(piece.pair);
    if (!other) return "";
    if (L.isLive(other.id)) return '<p class="pair-note">Paired with “' + esc(other.title) + '.”</p>';
    return '<p class="pair-note">Paired with “' + esc(other.title) + ',” which is unlive. This piece is not unlived with it.</p>';
  }

  function notesBox(id) {
    if (!bryan) return "";
    return '<div class="notes"><label for="note-' + esc(id) + '">Your notes for this page (saved in this browser only)</label>' +
      '<textarea id="note-' + esc(id) + '" data-note="' + esc(id) + '">' + esc(L.note(id)) + "</textarea>" +
      '<p class="muted" style="margin:.4rem 0 0">Use this to try the flow. It is not published.</p></div>';
  }
  function bindNotes() {
    document.querySelectorAll("textarea[data-note]").forEach(function (ta) {
      ta.addEventListener("input", function () { L.setNote(ta.getAttribute("data-note"), ta.value); });
    });
  }

  /* ---------- network / main page ---------- */
  function typeBarHtml() {
    var html = '<div class="type-row"><h2>Type</h2><div class="type-list">';
    L.typeBar.forEach(function (t) {
      if (!bryan && !L.isLive(t.id)) return;
      html += '<button class="sel' + (t.quiet ? " quiet" : "") + '" type="button" data-type="' + esc(t.id) + '" aria-pressed="' + (typeSel === t.id ? "true" : "false") + '">' + esc(t.label) + "</button>";
    });
    return html + "</div></div>";
  }

  function genreListHtml() {
    var html = '<nav class="side" aria-label="Genre"><h2>Genre</h2><div class="genre-list">';
    L.genres.forEach(function (g) {
      if (!bryan && !L.isLive(g.id)) return;
      html += '<button class="sel" type="button" data-genre="' + esc(g.id) + '" aria-pressed="' + (genreSel === g.id ? "true" : "false") + '">' + esc(g.label) + "</button>";
    });
    return html + "</div></nav>";
  }

  function podcastsSection(person) {
    var q = query.trim().toLowerCase();
    var list = allPodcasts(person).filter(function (s) {
      if (s.slot) return !q && !genreSel && !typeSel;
      if (!matchesQuery({ title: s.title, about: s.note, note: s.note, genres: s.genres, type: "podcast", teacher: "" }, q)) return false;
      if (genreSel && (s.genres || []).indexOf(genreSel) < 0) return false;
      if (typeSel) return false;
      return true;
    });
    var html = '<section class="podcasts" id="podcasts"><h2>Podcasts</h2>' +
      "<p class=" + '"muted">A separate section for shows that stick out. A show can be tagged with one or more genres so it comes up when someone looks for those topics. Nothing is embedded here.</p>';
    if (!list.length && (q || genreSel)) {
      html += "<p class=\"muted\">No shows match that right now.</p>";
    }
    list.forEach(function (s) {
      var tags = (s.genres || []).map(function (g) { return L.genreLabel(g); }).join(", ");
      html += '<article class="card' + (s.sample ? " sample" : "") + '">' +
        (s.sample ? '<span class="sample-flag">Sample, replace me</span>' : "") +
        badgeLive(s.id) +
        "<h3>" + esc(s.title) + "</h3>" +
        (s.note ? "<p>" + esc(s.note) + "</p>" : "") +
        (tags ? '<p class="meta">' + esc(tags) + "</p>" : "") +
        (s.href ? '<p><a class="link" href="' + esc(s.href) + '" rel="noopener noreferrer" target="_blank">Open link</a></p>' : "") +
        "</article>";
    });
    if (bryan) {
      html += '<p class="muted">You can add a show and tag genres on the Access page, under Learn. New shows start unlive.</p>';
    }
    return html + "</section>";
  }

  /* ---------- Daily Wire-inspired hub (layout only) ---------- */
  var VIDEO_TYPES = { videos: 1, other_videos: 1, workshop: 1, class: 1, continuing_education: 1 };
  var ARTICLE_TYPES = { writings: 1, readings: 1, article: 1 };
  var featureIndex = 0;

  function testVideoPiece() {
    return {
      id: "test_video_spot",
      title: "Test video spot",
      about: "There is no video file here. This spot is only so a sponsor splash can be tried. It is not a sponsor and not a course.",
      genres: [],
      type: "videos",
      teacher: "",
      sample: true,
      testOnly: true,
      href: "watch/"
    };
  }

  function approvedVideoPieces(person) {
    return L.approvedVideos().filter(function (s) {
      return person || s.live;
    }).map(function (s) {
      return {
        id: s.id,
        title: s.title,
        about: s.description || "",
        genres: s.genre ? [s.genre] : [],
        type: "videos",
        teacher: "",
        sample: true,
        href: "sponsors/sample/#" + encodeURIComponent(s.id),
        approved: true,
        url: s.url,
        live: !!s.live
      };
    });
  }

  function visiblePieces(person) {
    var list = pieces().filter(function (p) {
      if (p.testOnly) return !!person;
      return visibleTo(person, p.id);
    });
    if (person) list = list.concat([testVideoPiece()]);
    return list.concat(approvedVideoPieces(person));
  }

  function matchingPieces(person) {
    var q = query.trim().toLowerCase();
    return visiblePieces(person).filter(function (p) {
      if (!matchesQuery(p, q)) return false;
      if (genreSel && (p.genres || []).indexOf(genreSel) < 0) return false;
      if (typeSel) {
        if (typeSel === "other_videos") return p.type === "other_videos" || p.type === "videos";
        if (typeSel === "continuing_education") return p.type === "continuing_education";
        return p.type === typeSel;
      }
      return true;
    });
  }

  function isVideo(p) { return !!(VIDEO_TYPES[p.type] || p.approved || p.testOnly); }
  function isArticle(p) { return !!ARTICLE_TYPES[p.type]; }

  function media(rel) {
    if (!rel) return "";
    if (L.mediaPath) return L.mediaPath(rel);
    return rel;
  }

  function showAdSplash(ad, then) {
    var done = false;
    function finish() {
      if (done) return;
      done = true;
      var el = document.getElementById("ad-splash");
      if (el) el.remove();
      if (then) then();
    }
    var href = ad.url ? esc(ad.url) : "";
    var wrap = document.createElement("div");
    wrap.className = "ad-splash";
    wrap.id = "ad-splash";
    wrap.setAttribute("role", "dialog");
    wrap.setAttribute("aria-label", "This video is brought to you by");
    var inner = '<div class="panel">';
    /* v5: a layout ad's finished 16:9 already holds the kicker, name, pictures and hint (rendered from Moth's template). Show it alone, no drop shadow. */
    if (ad.source === "layout" && ad.image) {
      inner = '<div class="panel full16"><img class="ad-full" alt="This video is brought to you by ' + esc(ad.name) + '" src="' + esc(media(ad.image)) + '"></div>';
    } else {
    if (ad.logo) inner += '<img class="ad-logo" alt="" src="' + esc(media(ad.logo)) + '">';
    inner += '<p class="by">This video is brought to you by</p>' +
      '<p class="who">' + esc(ad.name) + "</p>";
    if (ad.image) inner += '<img class="ad-img" alt="" src="' + esc(media(ad.image)) + '">';
    if (ad.special) inner += '<p class="special">' + esc(ad.special) + "</p>";
    inner += '<p class="hint">This continues in a moment. You do not have to click.</p></div>';
    }
    wrap.innerHTML = inner;
    document.body.appendChild(wrap);
    if (href) {
      wrap.querySelector(".panel").classList.add("clickable");
      wrap.addEventListener("click", function (e) {
        if (e.target.closest("a")) return;
        var a = document.createElement("a");
        a.href = href;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        document.body.appendChild(a);
        a.click();
        a.remove();
      });
    }
    L.recordAdShown(ad.id);
    setTimeout(finish, 5000);
  }

  function openVideo(piece, ev) {
    if (ev) ev.preventDefault();
    var href = piece.href || "#";
    function go() { window.location.href = href; }
    if (!L.adsOn()) return go();
    var ad = L.pickAd(piece.genres || []);
    if (!ad) return go();
    showAdSplash(ad, go);
  }

  function bindVideoLinks(root) {
    (root || document).querySelectorAll("[data-video]").forEach(function (a) {
      a.addEventListener("click", function (e) {
        var id = a.getAttribute("data-video");
        var all = visiblePieces(bryan);
        var piece = null;
        all.forEach(function (p) { if (p.id === id) piece = p; });
        if (piece) openVideo(piece, e);
      });
    });
  }

  function heroHtml(person) {
    var feats = matchingPieces(person).filter(function (p) { return p.featured && isVideo(p); });
    var left;
    if (!feats.length) {
      left = '<div class="video-feature"><div class="ratio-16x9">No featured video yet. A 16:9 picture would go here.</div>' +
        '<div class="cap"><p class="muted">A featured video will sit here when there is one.</p></div></div>';
    } else {
      if (featureIndex >= feats.length) featureIndex = 0;
      var cur = feats[featureIndex];
      left = '<div class="video-feature">' +
        '<div class="ratio-16x9' + (cur.sample ? " sample" : "") + '">' +
        (cur.sample ? "Sample, replace me. There is no video file here." : "There is no video file here.") + "</div>" +
        '<div class="cap">' + badgeLive(cur.id) +
        (cur.sample ? '<span class="sample-flag">Sample, replace me</span>' : "") +
        "<h3>" + esc(cur.title) + "</h3>" +
        (cur.about ? "<p>" + esc(cur.about) + "</p>" : "") +
        (cur.teacher ? '<p class="meta">' + esc(cur.teacher) + "</p>" : "") +
        '<button class="enter watch" type="button" data-video="' + esc(cur.id) + '">Watch</button></div>';
      if (feats.length > 1) {
        left += '<div class="dots" role="tablist" aria-label="Featured videos">';
        feats.forEach(function (p, n) {
          left += '<button class="dot" type="button" data-feat="' + n + '" aria-current="' + (n === featureIndex ? "true" : "false") + '" aria-label="Featured ' + (n + 1) + '"></button>';
        });
        left += "</div>";
      }
      left += "</div>";
    }
    var arts = matchingPieces(person).filter(isArticle);
    var right = '<div class="article-col"><h2>Writings</h2>';
    if (!arts.length) right += '<p class="muted">No writings are listed yet.</p>';
    arts.slice(0, 5).forEach(function (p) {
      right += '<a class="article-item" href="' + esc(p.href) + '">' +
        '<span class="thumb-spot">Image</span><span>' +
        (p.sample ? '<span class="sample-flag">Sample, replace me</span>' : "") +
        "<h3>" + esc(p.title) + "</h3>" +
        (p.teacher ? '<p class="meta">' + esc(p.teacher) + "</p>" : "") +
        "</span></a>";
    });
    right += "</div>";
    return '<div class="hero-grid">' + left + right + "</div>";
  }

  function cardH(p) {
    var img = '<div class="ratio-16x9' + (p.sample ? " sample" : "") + '">' +
      (p.sample || p.testOnly ? "Sample, replace me. No video file." : "No video file yet.") + "</div>";
    if (!isVideo(p) && p.id === "recipe_corner") {
      img = '<div class="ratio-16x9">Recipe Corner</div>';
    }
    var unliveClass = "";
    if (bryan && p.approved && !p.live) unliveClass = " unlive";
    else if (bryan && !p.testOnly && !p.approved && !L.isLive(p.id)) unliveClass = " unlive";
    var open = isVideo(p)
      ? '<a class="card-h' + unliveClass + '" href="' + esc(p.href) + '" data-video="' + esc(p.id) + '">'
      : '<a class="card-h" href="' + esc(p.href) + '">';
    return open + img + '<div class="cap">' +
      (p.testOnly || p.sample ? '<span class="sample-flag">Sample, replace me</span>' : "") +
      (p.testOnly ? "" : (p.approved ? "" : badgeLive(p.id))) +
      (p.approved && bryan ? '<span class="badge ' + (p.live ? "live" : "unlive") + '">' + (p.live ? "Live" : "Unlive") + "</span>" : "") +
      "<h3>" + esc(p.title) + "</h3>" +
      (p.about ? "<p class=\"meta\">" + esc(p.about) + "</p>" : "") +
      (p.teacher ? '<p class="meta">' + esc(p.teacher) + "</p>" : "") +
      "</div></a>";
  }

  function scrollerRow(title, list, quiet) {
    if (!list.length) return "";
    return '<section class="row-block' + (quiet ? " quiet" : "") + '"><h2>' + esc(title) + "</h2>" +
      '<div class="scroller-wrap"><button class="row-arrow prev" type="button" aria-label="Previous">‹</button>' +
      '<div class="scroller">' + list.map(cardH).join("") + "</div>" +
      '<button class="row-arrow next" type="button" aria-label="Next">›</button></div></section>';
  }

  function rowsHtml(person) {
    var all = matchingPieces(person);
    var videos = all.filter(isVideo);
    var articles = all.filter(isArticle);
    var other = all.filter(function (p) { return !isVideo(p) && !isArticle(p); });
    var html = scrollerRow("Videos", videos, false);
    html += scrollerRow("Writings", articles, true);
    html += '<section class="row-block quiet"><h2>Other people\'s featured things</h2>' +
      '<p class="muted">A quiet row for other people\'s featured things. No one is listed yet.</p></section>';
    if (other.length) html += scrollerRow("Also here", other, true);
    if (!videos.length && !articles.length && !other.length) {
      html = '<p class="empty muted">Nothing matches that. You can clear and look again.</p>' +
        '<p><button class="btn ghost" type="button" data-clear>Clear</button></p>';
    }
    var count = all.length ? ("Showing " + all.length) : "Showing 0";
    return '<div class="tools"><p class="count" id="count">' + count + "</p>" +
      ((query || genreSel || typeSel) ? '<button class="btn ghost" type="button" data-clear>Clear</button>' : "") +
      "</div>" + html;
  }

  function comingSection() {
    return '<section class="coming"><h2>What\'s coming</h2><p class="muted">Nothing is listed here yet.</p></section>';
  }
  function workingCta() {
    return '<section class="working"><h2>Working with</h2>' +
      '<a class="card cta" href="sponsors/"><h3>Sponsors</h3><p>A quiet door to a sponsors page. The page is a placeholder for now.</p></a></section>';
  }

  function renderHub() {
    var inner =
      '<a class="bryan-cta" href="bryan/"><p class="kicker">Bryan</p>' +
      "<h2>See what Bryan is creating</h2>" +
      "<p>His page gathers what he is creating — including the Recipe Corner — in one place.</p>" +
      '<span class="enter">Open Bryan\'s page</span></a>' +
      heroHtml(bryan) +
      '<section class="search-row"><label for="learn-q">Search</label>' +
      '<input id="learn-q" type="search" value="' + esc(query) + '" placeholder="Search by name, what it’s about, genre, type, or teacher" autocomplete="off"></section>' +
      typeBarHtml() +
      '<div class="layout">' + genreListHtml() + '<div class="main">' + rowsHtml(bryan) + "</div></div>" +
      podcastsSection(bryan) +
      comingSection() +
      workingCta();
    app.innerHTML = chrome(inner, {
      kicker: "Learn",
      title: "or are you here to learn?",
      lead: "A calm place to find education around this network. Search on its own, or use a genre or a type if you like. Nothing is required first.",
      support: true
    });
    bindHub();
    document.title = "Learn · The Gremlin Desks";
  }

  function bindRowArrows() {
    document.querySelectorAll(".row-block").forEach(function (block) {
      var sc = block.querySelector(".scroller");
      if (!sc) return;
      var prev = block.querySelector(".row-arrow.prev");
      var next = block.querySelector(".row-arrow.next");
      if (prev) prev.onclick = function () { sc.scrollBy({ left: -280, behavior: "smooth" }); };
      if (next) next.onclick = function () { sc.scrollBy({ left: 280, behavior: "smooth" }); };
    });
  }

  function bindHub() {
    var input = document.getElementById("learn-q");
    if (input) {
      input.addEventListener("input", function () {
        query = input.value;
        refreshHubLists();
      });
    }
    document.querySelectorAll("[data-genre]").forEach(function (b) {
      b.addEventListener("click", function () {
        var id = b.getAttribute("data-genre");
        genreSel = genreSel === id ? "" : id;
        refreshHubLists();
      });
    });
    document.querySelectorAll("[data-type]").forEach(function (b) {
      b.addEventListener("click", function () {
        var id = b.getAttribute("data-type");
        typeSel = typeSel === id ? "" : id;
        refreshHubLists();
      });
    });
    document.querySelectorAll("[data-feat]").forEach(function (b) {
      b.addEventListener("click", function () {
        featureIndex = +b.getAttribute("data-feat") || 0;
        refreshHubLists();
      });
    });
    document.querySelectorAll("[data-clear]").forEach(function (b) {
      b.onclick = function () {
        query = ""; genreSel = ""; typeSel = "";
        var inp = document.getElementById("learn-q");
        if (inp) inp.value = "";
        refreshHubLists();
      };
    });
    bindRowArrows();
    bindVideoLinks(app);
  }

  function refreshHubLists() {
    var grid = app.querySelector(".hero-grid");
    if (grid) grid.outerHTML = heroHtml(bryan);
    var main = app.querySelector(".main");
    if (main) main.innerHTML = rowsHtml(bryan);
    document.querySelectorAll("[data-genre]").forEach(function (b) {
      b.setAttribute("aria-pressed", b.getAttribute("data-genre") === genreSel ? "true" : "false");
    });
    document.querySelectorAll("[data-type]").forEach(function (b) {
      b.setAttribute("aria-pressed", b.getAttribute("data-type") === typeSel ? "true" : "false");
    });
    var pods = app.querySelector(".podcasts");
    if (pods) pods.outerHTML = podcastsSection(bryan);
    bindHub();
  }

  /* ---------- Bryan's page ---------- */
  function topicHref(id) {
    if (id === "recipe_corner") return "../recipe-corner.html";
    if (id === "continuing_education") return "../continuing-education/";
    if (id === "other_videos") return "../other-videos/";
    if (id === "podcasts") return "../podcasts/";
    var g = L.genreById(id);
    return g ? "../" + g.href : "../";
  }
  function topicLabel(id) {
    if (id === "recipe_corner") return "Recipe Corner";
    if (id === "continuing_education") return "Continuing education";
    if (id === "other_videos") return "Other videos";
    if (id === "podcasts") return "Podcasts";
    return L.genreLabel(id);
  }
  function topicCard(id) {
    if (!bryan && !L.isOnBryanPage(id)) return "";
    if (!bryan && !L.isLive(id) && id !== "podcasts") return "";
    if (!bryan && id === "podcasts") {
      var any = allPodcasts(false).length;
      if (!any && !L.isLive("bryans_podcast") && !L.isLive("rooted_perspectives")) return "";
    }
    if (bryan && !L.isOnBryanPage(id)) return "";
    return '<a class="tile" href="' + esc(topicHref(id)) + '">' +
      badgeLive(id) +
      "<h3>" + esc(topicLabel(id)) + "</h3></a>";
  }

  function renderBryan() {
    var top = L.bryanPageTop.map(topicCard).filter(Boolean).join("");
    var restIds = ["psychology", "continuing_education", "other_videos", "podcasts", "cooking", "supplements_extracts"];
    var rest = restIds.map(topicCard).filter(Boolean).join("");
    var inner =
      (bryan ? '<p class="preview-flag">You always see everything of yours, including what is unlive. Topics only appear here when they are turned on for your page. Visitors see only live pieces, and only when Learn is open.</p>' : "") +
      '<section><h2>Highlighted</h2><div class="bryan-top">' + (top || '<p class="muted">Nothing is highlighted yet.</p>') + "</div></section>" +
      '<section class="bryan-rest"><h2>Also from Bryan</h2><div class="bryan-top">' + (rest || '<p class="muted">Nothing else is on this page yet.</p>') + "</div></section>";
    app.innerHTML = chrome(inner, {
      kicker: "Bryan",
      title: "Bryan's work",
      lead: "Everything he is creating, in one place.",
      backHref: "../",
      backLabel: "Back to Learn"
    });
    document.title = "Bryan's work · Learn · The Gremlin Desks";
  }

  /* ---------- genre / type pages ---------- */
  function offeringCard(item) {
    var flag = item.sample ? '<span class="sample-flag">Sample, replace me</span>' : "";
    return "<article class=\"card" + (item.sample ? " sample" : "") + "\" id=\"" + esc(item.id || "") + "\">" + flag +
      "<h3>" + esc(item.title) + "</h3><p>" + esc(item.body) + "</p></article>";
  }
  function resourceCard(item) {
    var flag = item.sample ? '<span class="sample-flag">Sample, replace me</span>' : "";
    var door = "";
    if (item.doorway) {
      var workshopLive = L.isLive("ce_workshop");
      if (bryan || workshopLive) {
        door = '<p><a class="enter" href="#ce-workshop" style="max-width:24rem">Go to the matching longer workshop</a></p>';
        if (bryan && !workshopLive) door += '<p class="pair-note">The matching workshop is unlive. This recording still stands alone, with no broken link for visitors.</p>';
      } else {
        door = '<p class="muted">This recording stands on its own. There is no workshop date listed.</p>';
      }
      door += '<p class="muted">Lecture and material would sit here. There is no video file in this preview.</p>';
    }
    return '<article class="card' + (item.sample ? " sample" : "") + '" data-rtype="' + esc(item.type) + '" id="' + esc(item.id || "") + '">' +
      flag + '<p class="muted">' + esc(L.typeLabel(item.type)) + "</p>" +
      "<h3>" + esc(item.title) + "</h3><p>" + esc(item.body) + "</p>" + door + "</article>";
  }
  function specialBlocks(d) {
    var h = "";
    if (d.kind === "herbs" || d.kind === "supplements") {
      if (d.kind === "herbs") {
        h += '<div class="card"><h2>Sources, next to Bryan\'s words</h2>' +
          "<p>A place for Bryan's own words beside a link out to a source. No sources, herbs, amounts, or lesson content have been added yet.</p></div>";
      } else {
        h += '<div class="card"><h2>Placeholder</h2><p>Empty until someone adds to it. No supplements, extracts, amounts, blends, or health claims have been added.</p></div>';
      }
      h += '<p class="advisory">' + esc(DATA.advisory) + "</p>";
    }
    if (d.kind === "other_videos") {
      h += '<div class="card"><h2>Bryan\'s videos</h2><p class="muted">His videos would start here. None have been added yet.</p></div>' +
        '<div class="card"><h2>Someone else has something worth looking into</h2>' +
        "<p>This area stays links only. No one else's videos are embedded here. No names or links have been added yet.</p></div>";
    }
    if (d.kind === "massage") {
      L.massagePaths.forEach(function (p) {
        var live = L.isPathLive(p.id);
        if (!bryan && !live) return;
        h += '<section class="card path">' + badgeLive(p.id) + "<h2>" + esc(p.label) + "</h2><p>" + esc(p.note) + "</p></section>";
      });
      if (!h) h = '<p class="muted">No paths on this page are open yet.</p>';
    }
    if (d.otherTeachers) {
      h += '<div class="card"><h2>Other people who do continuing education</h2>' +
        "<p>An empty spot for other people who like this format. No names are listed yet.</p></div>";
    }
    return h;
  }

  function renderTopic(id) {
    var d = DATA.pages[id] || { title: L.genreLabel(id) || "Topic", intro: "A placeholder. Nothing is listed yet." };
    var offIn = (d.offerings && d.offerings.in_person) || [];
    var offOn = (d.offerings && d.offerings.online) || [];
    var resources = d.resources || [];
    var types = [];
    resources.forEach(function (it) { if (types.indexOf(it.type) < 0) types.push(it.type); });
    var typeRow = "";
    if (types.length) {
      typeRow = '<div class="types" role="group" aria-label="Resource type">' +
        '<button class="chip" type="button" data-rtype="all" aria-pressed="true">All</button>' +
        types.map(function (t) {
          return '<button class="chip" type="button" data-rtype="' + esc(t) + '" aria-pressed="false">' + esc(L.typeLabel(t)) + "</button>";
        }).join("") + "</div>";
    }
    var piece = pieceById(id) || (id === "continuing_education" ? pieceById("ce_short") : null);
    var inner = (d.sample ? '<p class="preview-flag">This page includes sample cards marked “Sample, replace me.” They are not real offerings.</p>' : "") +
      '<p class="lead">' + esc(d.intro) + "</p>" +
      (bryan && piece && piece.pair ? pairNote(piece) : "") +
      "<h2>Live in-person offerings</h2>" +
      '<div class="section-list">' + (offIn.length ? offIn.map(offeringCard).join("") : '<p class="muted">Nothing is listed yet.</p>') + "</div>" +
      "<h2>Live online offerings</h2>" +
      '<div class="section-list">' + (offOn.length ? offOn.map(offeringCard).join("") : '<p class="muted">Nothing is listed yet.</p>') + "</div>" +
      (resources.length || d.kind === "other_videos" ? "<h2 id=\"resources\">Education resources</h2>" + typeRow +
        '<div id="resource-list">' + (resources.length ? resources.map(resourceCard).join("") : '<p class="muted">No resources are listed here yet.</p>') + "</div>" : "") +
      specialBlocks(d) +
      notesBox(id);
    app.innerHTML = chrome(inner, {
      kicker: "Learn",
      title: d.title,
      backHref: "../",
      backLabel: "Back to Learn"
    });
    document.querySelectorAll("[data-rtype]").forEach(function (b) {
      b.addEventListener("click", function () {
        var t = b.getAttribute("data-rtype");
        document.querySelectorAll("[data-rtype]").forEach(function (x) {
          x.setAttribute("aria-pressed", x.getAttribute("data-rtype") === t ? "true" : "false");
        });
        document.querySelectorAll("#resource-list [data-rtype]").forEach(function (card) {
          card.hidden = !(t === "all" || card.getAttribute("data-rtype") === t);
        });
      });
    });
    bindNotes();
    document.title = d.title + " · Learn · The Gremlin Desks";
  }

  function renderPodcastsPage() {
    var list = allPodcasts(bryan);
    var inner = '<p class="lead">A separate section for shows that stick out. A show can be tagged with one or more genres so it comes up when someone looks for those topics. Nothing is embedded here.</p>';
    if (!list.length) inner += '<p class="muted">No shows are open yet.</p>';
    list.forEach(function (s) {
      var tags = (s.genres || []).map(function (g) { return L.genreLabel(g); }).join(", ");
      inner += '<article class="card' + (s.sample ? " sample" : "") + '">' +
        (s.sample ? '<span class="sample-flag">Sample, replace me</span>' : "") +
        badgeLive(s.id) +
        "<h3>" + esc(s.title) + "</h3>" +
        (s.note ? "<p>" + esc(s.note) + "</p>" : "") +
        (tags ? '<p class="meta">' + esc(tags) + "</p>" : "") +
        (s.href ? '<p><a class="link" href="' + esc(s.href) + '" rel="noopener noreferrer" target="_blank">Open link</a></p>' : "") +
        "</article>";
    });
    if (bryan) inner += '<p class="muted">Add a show and tag genres on the Access page, under Learn. New shows start unlive.</p>';
    app.innerHTML = chrome(inner, { kicker: "Learn", title: "Podcasts", backHref: "../", backLabel: "Back to Learn" });
    document.title = "Podcasts · Learn · The Gremlin Desks";
  }

  function renderSponsors() {
    var inner = '<p class="lead">A placeholder for sponsors. There is no sponsor copy here yet.</p>';
    if (L.placeLinksOn() || bryan) {
      if (!L.placeLinksOn() && bryan) {
        inner += '<p class="muted">The local place links are off for visitors. You can turn them on from the Access page, under Learn. They stay unlive by default.</p>';
      }
      if (L.placeLinksOn()) {
        inner += "<h2>Places</h2><ul class=\"partners\">";
        L.placeLinks.forEach(function (l) {
          var place = l.place ? " — " + esc(l.place) : "";
          inner += "<li><a href=\"" + esc(l.href) + "\" rel=\"noopener noreferrer\" target=\"_blank\">" + esc(l.name) + "</a>" + place + "</li>";
        });
        inner += "</ul>";
      }
    }
    inner += '<p style="margin-top:1.2rem"><a class="link" href="submit/">Share a video</a> — a short form. Nothing goes public until Bryan says so.</p>';
    inner += '<p style="margin-top:.5rem"><a class="link" href="../ads/editor/">Make a splash ad</a> — upload a finished 16:9 picture, or choose a layout. That also waits for Bryan.</p>';
    app.innerHTML = chrome(inner, { kicker: "Working with", title: "Sponsors", backHref: "../", backLabel: "Back to Learn" });
    document.title = "Sponsors · Learn · The Gremlin Desks";
  }

  function renderSubmit() {
    var opts = L.genres.map(function (g) {
      return '<option value="' + esc(g.id) + '">' + esc(g.label) + "</option>";
    }).join("");
    var inner = '<p class="lead">Share a video with a genre, a title, a short description, and a link. It will not go public. It waits for Bryan to have a look.</p>' +
      '<form class="form card" id="sub-form" novalidate>' +
      '<p class="f"><label for="sub-genre">Genre</label><select id="sub-genre" required><option value="">Choose a genre</option>' + opts + "</select></p>" +
      '<p class="f"><label for="sub-title">Title</label><input id="sub-title" type="text" maxlength="120" required></p>' +
      '<p class="f"><label for="sub-desc">Description</label><textarea id="sub-desc" maxlength="1000" required></textarea></p>' +
      '<p class="f"><label for="sub-url">Link to the video</label><input id="sub-url" type="url" maxlength="400" required placeholder="https://"></p>' +
      '<p class="err" id="sub-err" role="alert"></p>' +
      '<div class="row"><button class="enter" type="submit" style="max-width:12rem">Send</button></div>' +
      "</form>" +
      '<p class="muted">Do not paste page code or an embed snippet. A link is enough. This is not a teacher form.</p>' +
      '<p id="sub-ok" hidden class="card">Thank you. That is waiting for Bryan’s OK. It is not public.</p>';
    app.innerHTML = chrome(inner, { kicker: "Working with", title: "Share a video", backHref: "../../", backLabel: "Back to Learn" });
    document.title = "Share a video · Learn · The Gremlin Desks";
    var form = document.getElementById("sub-form");
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var err = document.getElementById("sub-err");
      err.textContent = "";
      L.submitVideo({
        genre: document.getElementById("sub-genre").value,
        title: document.getElementById("sub-title").value,
        description: document.getElementById("sub-desc").value,
        url: document.getElementById("sub-url").value
      }).then(function () {
        form.hidden = true;
        document.getElementById("sub-ok").hidden = false;
      }).catch(function (ex) {
        err.textContent = ex.message || "Please add a genre, title, description, and a link.";
      });
    });
  }

  function renderSampleSponsor() {
    var vids = L.approvedVideos().filter(function (s) { return bryan || s.live; });
    var inner = '<p class="lead">This is a sample sponsor page, marked so the approval flow can be tried. It is not a real business, and it has no name.</p>' +
      '<span class="sample-flag">Sample, replace me</span>';
    if (!vids.length) inner += '<p class="muted" style="margin-top:1rem">No approved videos are on this page yet.</p>';
    vids.forEach(function (s) {
      inner += '<article class="card sample" id="' + esc(s.id) + '">' +
        '<span class="sample-flag">Sample, replace me</span>' +
        (bryan ? '<span class="badge ' + (s.live ? "live" : "unlive") + '">' + (s.live ? "Live" : "Unlive") + "</span>" : "") +
        "<h3>" + esc(s.title) + "</h3>" +
        (s.description ? "<p>" + esc(s.description) + "</p>" : "") +
        '<p class="meta">' + esc(L.genreLabel(s.genre)) + "</p>" +
        '<div class="ratio-16x9 sample">After approval, a YouTube or Vimeo link would appear here. This preview does not load someone else\'s video.</div>' +
        (s.url ? '<p style="margin-top:.7rem"><a class="link" href="' + esc(s.url) + '" rel="noopener noreferrer" target="_blank">Open the link</a></p>' : "") +
        "</article>";
    });
    app.innerHTML = chrome(inner, { kicker: "Working with", title: "Sample, replace me", backHref: "../../", backLabel: "Back to Learn" });
    document.title = "Sample, replace me · Learn · The Gremlin Desks";
  }

  function renderWatch() {
    var inner = '<p class="lead">A labeled test spot so a sponsor splash can be tried. There is no video file here. This is not a sponsor and not a course.</p>' +
      '<span class="sample-flag">Sample, replace me</span>' +
      '<div class="video-feature" style="margin-top:1rem"><div class="ratio-16x9 sample">There is no video file here.</div>' +
      '<div class="cap"><p class="muted">If a splash ran first, this is the content that follows.</p></div></div>';
    app.innerHTML = chrome(inner, { kicker: "Learn", title: "Test video spot", backHref: "../", backLabel: "Back to Learn" });
    document.title = "Test video spot · Learn · The Gremlin Desks";
  }

  async function start() {
    if (!app || !L) return;
    if (L.hydrate) await L.hydrate();
    else if (L.ready) await L.ready;
    bryan = await L.isBryan();
    if (PAGE === "recipe") {
      var g = await L.gate("recipe_corner");
      if (g === "splash") return splash();
      if (g === "unavailable") return unavailable();
      window.location.replace(ROOT + "recipe-shelf-preview/");
      return;
    }
    if (PAGE === "hub") {
      var g3 = await L.gate(null);
      if (g3 === "splash") return splash();
      return renderHub();
    }
    if (PAGE === "bryan") {
      var gb = await L.gate(null);
      if (gb === "splash") return splash();
      return renderBryan();
    }
    if (PAGE === "podcasts") {
      var gp = await L.gate(null);
      if (gp === "splash") return splash();
      return renderPodcastsPage();
    }
    if (PAGE === "sponsors") {
      var gs = await L.gate(null);
      if (gs === "splash") return splash();
      return renderSponsors();
    }
    if (PAGE === "submit") {
      var gsu = L.sponsorGate ? await L.sponsorGate() : await L.gate(null);
      if (gsu === "splash") return splash();
      if (gsu === "sponsors_only") return sponsorsOnly();
      return renderSubmit();
    }
    if (PAGE === "sample-sponsor") {
      var gss = await L.gate(null);
      if (gss === "splash") return splash();
      return renderSampleSponsor();
    }
    if (PAGE === "watch") {
      var gw = await L.gate("test_video_spot");
      if (gw === "splash") return splash();
      if (gw === "unavailable") return unavailable();
      return renderWatch();
    }
    if (PAGE === "topic") {
      var g2 = await L.gate(TILE);
      if (g2 === "splash") return splash();
      if (g2 === "unavailable") return unavailable();
      return renderTopic(TILE);
    }
  }

  start();
})();
