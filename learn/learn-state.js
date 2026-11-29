/* Local Learn preview state.
   Shared-style save (the preview default): prefers /learn/store/state.json via the preview server.
   Falls back to this browser only if the shared store is not available.
   A clearly separated live path lives in learn-live-store.js and is used only when
   DESKS_LEARN_LIVE_STORE is true AND access MODE is live. This preview leaves that off.
   Do not copy the local mock access/config.js. Not a live backend by itself. */
(function () {
  "use strict";

  var STORE_URL = null; /* set from script root later if needed */
  var LS_KEY = "desksLearn.v3.store";
  var saveMode = "local"; /* "shared" or "local" */
  var readyResolve;
  var ready = new Promise(function (ok) { readyResolve = ok; });

  var GENRES = [
    { id: "cooking", label: "Cooking", href: "cooking/" },
    { id: "functional_movement", label: "Functional Movement", href: "functional-movement/" },
    { id: "meditation", label: "Meditation", href: "meditation/" },
    { id: "psychology", label: "Psychology", href: "psychology/" },
    { id: "herbs_teas_tinctures", label: "Herbs, teas, and tinctures", href: "herbs-teas-and-tinctures/" },
    { id: "supplements_extracts", label: "Supplements and extracts", href: "supplements-and-extracts/" },
    { id: "massage", label: "Massage", href: "massage/" }
  ];

  var TYPE_BAR = [
    { id: "other_videos", label: "Other videos", href: "other-videos/", quiet: false },
    { id: "continuing_education", label: "Continuing education", href: "continuing-education/", quiet: true }
  ];

  var BRYAN_PAGE_TOP = ["massage", "herbs_teas_tinctures", "recipe_corner", "functional_movement", "meditation"];

  var BRYAN_PAGE_DEFAULT = {
    massage: true,
    herbs_teas_tinctures: true,
    recipe_corner: true,
    functional_movement: true,
    meditation: true,
    psychology: true,
    continuing_education: true,
    other_videos: true,
    podcasts: true,
    cooking: false,
    supplements_extracts: false
  };

  var MASSAGE_PATHS = [
    { id: "massage_therapists", label: "For therapists", note: "Functional Massage, the CEU track. Structure only. No class copy yet." },
    { id: "massage_caregivers", label: "For caregivers", note: "Functional Touch, not for CEUs. Structure only. No class copy yet." },
    { id: "massage_everyone", label: "For everyone else", note: "Other massage teaching. Runic Touch stays not for CEUs. Structure only. No class copy yet." }
  ];

  var PLACE_LINKS = [
    { name: "Nature's Harvest", place: "Blairstown", href: "https://naturesharvestblairstown.com/" },
    { name: "Eclectic Transformation", place: "", href: "https://eclectictransformation.com/" },
    { name: "Well-Sweep Herb Farm", place: "Port Murray", href: "https://wellsweep.com/" },
    { name: "Vienna Hill Farm", place: "Hackettstown", href: "https://www.viennahillfarm.com/" },
    { name: "Ethos Farm to Health", place: "Long Valley", href: "https://www.ethosfarmtohealth.org/" },
    { name: "FYZICAL Therapy & Balance Centers, Hackettstown", place: "Hackettstown", href: "https://www.fyzical.com/hackettstown-nj" }
  ];

  var HIDDEN_SLOTS = [
    { id: "teacher_tips", label: "Teacher tip links", note: "Empty slot. Still off. Not shown to anyone else." },
    { id: "sponsor_commercials", label: "Sponsor commercials", note: "Empty slot on free education content. Still off. No commercials." }
  ];

  function defaultLive() {
    var m = { recipe_corner: true };
    if (window.DESKS_LEARN_DATA && window.DESKS_LEARN_DATA.pieces) {
      window.DESKS_LEARN_DATA.pieces.forEach(function (p) {
        if (m[p.id] == null) m[p.id] = !!p.liveDefault;
      });
    }
    return m;
  }

  function emptyState() {
    return {
      renovation: true,
      live: defaultLive(),
      paths: {},
      bryanTopics: Object.assign({}, BRYAN_PAGE_DEFAULT),
      podcasts: [],
      placeLinks: false,
      notes: {},
      adsOn: false,
      ads: [],
      adCursor: 0,
      submissions: [],
      sponsors: []
    };
  }

  var state = emptyState();

  function storeUrl() {
    var s = document.querySelector('script[src*="learn-state.js"]');
    var src = (s && s.getAttribute("src")) || "learn-state.js";
    var base = src.replace(/learn-state\.js(\?.*)?$/, "");
    return base + "store/state.json";
  }
  function uploadUrl() {
    var s = document.querySelector('script[src*="learn-state.js"]');
    var src = (s && s.getAttribute("src")) || "learn-state.js";
    var base = src.replace(/learn-state\.js(\?.*)?$/, "");
    return base + "ads/upload";
  }

  function mergeState(raw) {
    var d = emptyState();
    if (!raw || typeof raw !== "object") return d;
    if (typeof raw.renovation === "boolean") d.renovation = raw.renovation;
    if (raw.live && typeof raw.live === "object") Object.keys(raw.live).forEach(function (k) {
      if (typeof raw.live[k] === "boolean") d.live[k] = raw.live[k];
    });
    if (raw.paths && typeof raw.paths === "object") d.paths = raw.paths;
    if (raw.bryanTopics && typeof raw.bryanTopics === "object") {
      Object.keys(d.bryanTopics).forEach(function (k) {
        if (typeof raw.bryanTopics[k] === "boolean") d.bryanTopics[k] = raw.bryanTopics[k];
      });
    }
    if (Array.isArray(raw.podcasts)) d.podcasts = raw.podcasts;
    if (typeof raw.placeLinks === "boolean") d.placeLinks = raw.placeLinks;
    if (raw.notes && typeof raw.notes === "object") d.notes = raw.notes;
    if (typeof raw.adsOn === "boolean") d.adsOn = raw.adsOn;
    if (Array.isArray(raw.ads)) d.ads = raw.ads;
    if (typeof raw.adCursor === "number") d.adCursor = raw.adCursor;
    if (Array.isArray(raw.submissions)) d.submissions = raw.submissions;
    if (Array.isArray(raw.sponsors)) d.sponsors = raw.sponsors;
    return d;
  }

  function persistLocal() {
    try { localStorage.setItem(LS_KEY, JSON.stringify(state)); } catch (e) {}
  }

  async function persist() {
    if (useLiveStore()) return window.DesksLearnLive.save(state);
    persistLocal();
    try {
      var r = await fetch(storeUrl(), {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(state)
      });
      if (r.ok) {
        var j = await r.json();
        if (j && j.ok) { saveMode = "shared"; return "shared"; }
      }
    } catch (e) {}
    saveMode = "local";
    return "local";
  }

  function useLiveStore() {
    return !!(window.DesksLearnLive && window.DesksLearnLive.shouldUse && window.DesksLearnLive.shouldUse());
  }

  async function hydrate() {
    if (useLiveStore()) {
      saveMode = "live";
      var incoming = await window.DesksLearnLive.load();
      state = mergeState(incoming);
      readyResolve(saveMode);
      return saveMode;
    }
    try {
      var r = await fetch(storeUrl(), { cache: "no-store" });
      if (r.ok) {
        var j = await r.json();
        var raw = (j && j.state) ? j.state : j;
        /* Plain file GET returns the JSON object itself; server wraps {ok,state} */
        if (raw && (raw.renovation != null || raw.live || raw.ads)) {
          state = mergeState(raw);
          saveMode = (j && j.mode === "shared") ? "shared" : "shared";
          if (j && j.ok === undefined && raw.renovation != null) {
            /* served as a static file — treat as shared read, writes may fail */
            saveMode = "shared-file";
          }
          if (j && j.mode) saveMode = j.mode;
          readyResolve(saveMode);
          return saveMode;
        }
      }
    } catch (e) {}
    try {
      var raw = JSON.parse(localStorage.getItem(LS_KEY) || "null");
      if (raw) state = mergeState(raw);
    } catch (e) {}
    saveMode = "local";
    readyResolve(saveMode);
    return saveMode;
  }

  function idGen(prefix) {
    if (useLiveStore() && window.crypto && window.crypto.randomUUID) return window.crypto.randomUUID(); /* live Learn tables use uuid ids */
    return prefix + "-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }

  function cleanUrl(u) {
    var s = String(u || "").trim();
    if (!s) return "";
    if (/[<>]/.test(s) || /javascript:/i.test(s) || /data:/i.test(s)) return "";
    return s.slice(0, 400);
  }

  function videoKind(u) {
    var s = String(u || "");
    if (/youtu\.be\/|youtube\.com\//i.test(s)) return "youtube";
    if (/vimeo\.com\//i.test(s)) return "vimeo";
    return "link";
  }

  var api = {
    genres: GENRES,
    typeBar: TYPE_BAR,
    bryanPageTop: BRYAN_PAGE_TOP,
    massagePaths: MASSAGE_PATHS,
    placeLinks: PLACE_LINKS,
    hiddenSlots: HIDDEN_SLOTS,
    ready: ready,
    saveMode: function () { return saveMode; },
    useLiveStore: useLiveStore,
    hydrate: hydrate,
    persist: persist,
    genreById: function (id) {
      for (var i = 0; i < GENRES.length; i++) if (GENRES[i].id === id) return GENRES[i];
      return null;
    },
    genreLabel: function (id) {
      if (id === "recipe_corner") return "Recipe Corner";
      var g = api.genreById(id);
      return g ? g.label : id;
    },
    typeLabel: function (id) {
      var labels = {
        other_videos: "Other videos",
        continuing_education: "Continuing education",
        workshop: "Workshop",
        class: "Class",
        podcast: "Podcast",
        page: "Page",
        videos: "Videos",
        writings: "Writings",
        readings: "Readings",
        audio: "Audio",
        podcasts: "Podcasts",
        article: "Article"
      };
      return labels[id] || id;
    },
    isRenovationOn: function () { return state.renovation !== false; },
    setRenovationOn: function (on) { state.renovation = !!on; return persist(); },
    isLive: function (id) {
      if (state.live && typeof state.live[id] === "boolean") return state.live[id];
      return id === "recipe_corner";
    },
    setLive: function (id, on) {
      state.live = state.live || {};
      state.live[id] = !!on;
      return persist();
    },
    isPathLive: function (id) { return !!(state.paths && state.paths[id]); },
    setPathLive: function (id, on) {
      state.paths = state.paths || {};
      state.paths[id] = !!on;
      return persist();
    },
    isOnBryanPage: function (id) {
      if (state.bryanTopics && typeof state.bryanTopics[id] === "boolean") return state.bryanTopics[id];
      return !!BRYAN_PAGE_DEFAULT[id];
    },
    setOnBryanPage: function (id, on) {
      state.bryanTopics = state.bryanTopics || Object.assign({}, BRYAN_PAGE_DEFAULT);
      state.bryanTopics[id] = !!on;
      return persist();
    },
    bryanTopicIds: function () { return Object.keys(BRYAN_PAGE_DEFAULT); },
    placeLinksOn: function () { return !!state.placeLinks; },
    setPlaceLinksOn: function (on) { state.placeLinks = !!on; return persist(); },
    note: function (id) { return (state.notes && state.notes[id]) || ""; },
    setNote: function (id, text) {
      state.notes = state.notes || {};
      state.notes[id] = String(text || "");
      return persist();
    },
    addedPodcasts: function () { return Array.isArray(state.podcasts) ? state.podcasts.slice() : []; },
    savePodcast: function (show) {
      var list = api.addedPodcasts();
      var id = show.id || idGen("pod");
      var rec = {
        id: id,
        title: String(show.title || "").trim().slice(0, 120),
        href: cleanUrl(show.href),
        note: String(show.note || "").trim().slice(0, 400),
        genres: Array.isArray(show.genres) ? show.genres.slice() : [],
        live: false,
        added: true
      };
      var i = list.findIndex(function (x) { return x.id === id; });
      if (i >= 0) {
        rec.live = list[i].live;
        if (typeof show.live === "boolean") rec.live = show.live;
        list[i] = rec;
      } else {
        if (typeof show.live === "boolean") rec.live = show.live;
        list.push(rec);
      }
      state.podcasts = list;
      return persist().then(function () { return rec; });
    },
    setPodcastLive: function (id, on) {
      var list = api.addedPodcasts();
      var found = false;
      list.forEach(function (x) { if (x.id === id) { x.live = !!on; found = true; } });
      if (found) { state.podcasts = list; return persist(); }
      return api.setLive(id, on);
    },
    removePodcast: function (id) {
      state.podcasts = api.addedPodcasts().filter(function (x) { return x.id !== id; });
      return persist();
    },
    /* Ads */
    adsOn: function () { return !!state.adsOn; },
    setAdsOn: function (on) { state.adsOn = !!on; return persist(); },
    ads: function () { return Array.isArray(state.ads) ? state.ads.slice() : []; },
    saveAd: function (ad) {
      var list = api.ads();
      var prev = null;
      list.forEach(function (x) { if (ad.id && x.id === ad.id) prev = x; });
      var status = ad.status || (prev && prev.status) || "waiting";
      if (status !== "approved" && status !== "declined") status = "waiting";
      var rec = {
        id: ad.id || idGen("ad"),
        name: String(ad.name || "").trim().slice(0, 120),
        image: String(ad.image || "").replace(/\.\./g, "").slice(0, 240),
        logo: String(ad.logo || "").replace(/\.\./g, "").slice(0, 240),
        extraImage: String(ad.extraImage || ad.extra_image || "").replace(/\.\./g, "").slice(0, 240),
        special: String(ad.special || "").trim().slice(0, 500),
        url: cleanUrl(ad.url),
        on: false,
        placement: ad.placement === "everywhere" || !ad.placement ? "everywhere" : (Array.isArray(ad.placement) ? ad.placement.slice() : "everywhere"),
        impressions: prev ? (prev.impressions || 0) : 0,
        status: status,
        source: ad.source || (prev && prev.source) || "upload",
        layoutSlot: ad.layoutSlot != null ? ad.layoutSlot : (prev && prev.layoutSlot),
        colors: ad.colors || (prev && prev.colors) || {},
        positions: ad.positions || (prev && prev.positions) || {},
        sponsorId: ad.sponsorId || ad.sponsor_id || (prev && prev.sponsorId) || "",
        /* v6: who sent it (the sponsor's Desks account). On live this is learn_ads.created_by = auth.uid(). */
        createdBy: ad.createdBy || (prev && prev.createdBy) || ""
      };
      if (prev && typeof ad.impressions === "number") rec.impressions = ad.impressions;
      /* An ad cannot be on until Bryan has approved it. */
      if (rec.status === "approved" && prev && prev.status === "approved") {
        rec.on = typeof ad.on === "boolean" ? !!ad.on : !!prev.on;
      } else {
        rec.on = false;
      }
      if (!rec.name) return Promise.reject(new Error("Please add a name."));
      var i = list.findIndex(function (x) { return x.id === rec.id; });
      if (i >= 0) list[i] = rec;
      else list.push(rec);
      state.ads = list;
      /* v6: a sponsor's send is a single waiting insert on live (never the admin full save). */
      if (ad.forReview && useLiveStore() && window.DesksLearnLive.insertWaitingAd) return window.DesksLearnLive.insertWaitingAd(rec).then(function () { return rec; });
      return persist().then(function () { return rec; });
    },
    setAdOn: function (id, on) {
      var ok = true;
      state.ads = api.ads().map(function (a) {
        if (a.id === id) {
          if (on && a.status !== "approved") { ok = false; return a; }
          a.on = !!on;
        }
        return a;
      });
      if (!ok) return Promise.reject(new Error("This ad is not approved yet, so it cannot be turned on."));
      return persist();
    },
    waitingAds: function () {
      return api.ads().filter(function (a) { return (a.status || "waiting") === "waiting"; });
    },
    setAdStatus: function (id, status) {
      if (status !== "approved" && status !== "declined" && status !== "waiting") {
        return Promise.reject(new Error("Unknown status."));
      }
      state.ads = api.ads().map(function (a) {
        if (a.id === id) {
          a.status = status;
          if (status === "approved") a.on = false;
          if (status === "declined") a.on = false;
        }
        return a;
      });
      return persist();
    },
    removeAd: function (id) {
      state.ads = api.ads().filter(function (a) { return a.id !== id; });
      return persist();
    },
    uploadAdImage: async function (file, pathHint) {
      if (useLiveStore()) return window.DesksLearnLive.uploadAdImage(file, pathHint);
      var fd = new FormData();
      fd.append("file", file, file.name || "image.png");
      var r = await fetch(uploadUrl(), { method: "POST", body: fd });
      var j = await r.json();
      if (!j || !j.ok) throw new Error((j && j.error) || "Could not upload.");
      return j;
    },
    eligibleAds: function (genreIds) {
      if (!api.adsOn()) return [];
      var genres = Array.isArray(genreIds) ? genreIds : (genreIds ? [genreIds] : []);
      return api.ads().filter(function (a) {
        if (a.status && a.status !== "approved") return false;
        if (!a.status) return false; /* older unsaved shape is not used as a live ad */
        if (!a.on) return false;
        if (!a.image) return false;
        if (a.placement === "everywhere" || !a.placement) return true;
        if (!Array.isArray(a.placement)) return false;
        return genres.some(function (g) { return a.placement.indexOf(g) > -1; });
      });
    },
    pickAd: function (genreIds) {
      var list = api.eligibleAds(genreIds);
      if (!list.length) return null;
      var i = (state.adCursor || 0) % list.length;
      return list[i];
    },
    recordAdShown: function (id) {
      if (useLiveStore()) return window.DesksLearnLive.recordAdShown(id);
      var list = api.ads();
      var found = null;
      list.forEach(function (a) { if (a.id === id) { a.impressions = (a.impressions || 0) + 1; found = a; } });
      state.ads = list;
      var elig = api.eligibleAds(found && found.placement === "everywhere" ? [] : null);
      /* Advance cursor among all currently-on ads with images, simply */
      state.adCursor = (state.adCursor || 0) + 1;
      return persist().then(function () { return found; });
    },
    /* Sponsors Bryan adds himself — a Learn record only, no Desks area grants */
    sponsors: function () { return Array.isArray(state.sponsors) ? state.sponsors.slice() : []; },
    saveSponsor: function (row) {
      var list = api.sponsors();
      var rec = {
        id: row.id || idGen("sp"),
        name: String(row.name || "").trim().slice(0, 120),
        website: cleanUrl(row.website),
        note: String(row.note || "").trim().slice(0, 500),
        listed: !!row.listed,
        created: row.created || Date.now()
      };
      if (!rec.name) return Promise.reject(new Error("Please add a name. Use their real name; do not invent one."));
      var i = list.findIndex(function (x) { return x.id === rec.id; });
      if (i >= 0) {
        rec.created = list[i].created || rec.created;
        if (typeof row.listed !== "boolean") rec.listed = !!list[i].listed;
        list[i] = rec;
      } else {
        rec.listed = false;
        list.push(rec);
      }
      state.sponsors = list;
      return persist().then(function () { return rec; });
    },
    setSponsorListed: function (id, on) {
      state.sponsors = api.sponsors().map(function (s) { if (s.id === id) s.listed = !!on; return s; });
      return persist();
    },
    removeSponsor: function (id) {
      state.sponsors = api.sponsors().filter(function (s) { return s.id !== id; });
      return persist();
    },
    /* Sponsor video submissions — not a teacher form, not an account system */

    submissions: function () { return Array.isArray(state.submissions) ? state.submissions.slice() : []; },
    waitingSubmissions: function () {
      return api.submissions().filter(function (s) { return s.status === "waiting"; });
    },
    approvedVideos: function () {
      return api.submissions().filter(function (s) { return s.status === "approved"; });
    },
    submitVideo: function (fields) {
      var rec = {
        id: idGen("sub"),
        title: String(fields.title || "").trim().slice(0, 120),
        description: String(fields.description || "").trim().slice(0, 1000),
        url: cleanUrl(fields.url),
        genre: String(fields.genre || ""),
        status: "waiting",
        live: false,
        created: Date.now()
      };
      if (!rec.title || !rec.description || !rec.url || !api.genreById(rec.genre)) return Promise.reject(new Error("Please add a genre, title, a description, and a link."));
      rec.kind = videoKind(rec.url);
      state.submissions = api.submissions();
      state.submissions.push(rec);
      if (useLiveStore() && window.DesksLearnLive.insertWaitingVideo) return window.DesksLearnLive.insertWaitingVideo(rec).then(function () { return rec; });
      return persist().then(function () { return rec; });
    },
    setSubmissionStatus: function (id, status) {
      /* approve places it on the sample sponsor page; it starts unlive */
      state.submissions = api.submissions().map(function (s) {
        if (s.id === id) {
          s.status = status;
          if (status === "approved") s.live = false;
        }
        return s;
      });
      return persist();
    },
    setSubmissionLive: function (id, on) {
      state.submissions = api.submissions().map(function (s) {
        if (s.id === id) s.live = !!on;
        return s;
      });
      return persist();
    },
    mediaPath: function (rel) {
      if (!rel) return "";
      if (/^https?:/i.test(rel)) return rel;
      var s = document.querySelector('script[src*="learn-state.js"]');
      var src = (s && s.getAttribute("src")) || "learn-state.js";
      var base = src.replace(/learn-state\.js(\?.*)?$/, "");
      return base + String(rel).replace(/^\//, "");
    },
    videoKind: videoKind,
    cleanUrl: cleanUrl,
    isBryan: async function () {
      try {
        var A = window.DesksAccess;
        if (!A) return false;
        var me = A.ready ? await A.ready : (A.api && A.api.me ? await A.api.me() : null);
        return !!(me && me.role === "admin");
      } catch (e) {
        return false;
      }
    },
    gate: async function (pieceId) {
      if (await api.isBryan()) return "ok";
      if (api.isRenovationOn()) return "splash";
      if (pieceId && !api.isLive(pieceId) && !isApprovedLive(pieceId)) return "unavailable";
      return "ok";
    }
  };

  function isApprovedLive(id) {
    var s = api.submissions().filter(function (x) { return x.id === id; })[0];
    return !!(s && s.status === "approved" && s.live);
  }

  /* Fix gate for approved videos: isLive may not have them in state.live */
  api.gate = async function (pieceId) {
    if (await api.isBryan()) return "ok";
    if (api.isRenovationOn()) return "splash";
    if (!pieceId) return "ok";
    if (api.isLive(pieceId)) return "ok";
    if (isApprovedLive(pieceId)) return "ok";
    return "unavailable";
  };

  /* v5 local: the sponsor forms (splash ad editor, video link form) open for Bryan, or for an approved
     account Bryan has switched to Sponsor on the People tab. Renovation still hides the rest of Learn from
     everyone but Bryan. Sending a form never turns anything on: it waits for Bryan. */
  api.sponsorGate = async function () {
    if (await api.isBryan()) return "ok";
    try {
      var C = window.DesksAccessCats, A = window.DesksAccess;
      if (C && A) { var me = await A.ready; var cats = await C.mine(); if (C.can(me, "learn_sponsor_tools", cats)) return "ok"; }
    } catch (e) {}
    return api.isRenovationOn() ? "splash" : "sponsors_only";
  };

  window.DesksLearn = api;
  /* Kick off hydrate; pages await DesksLearn.ready / hydrate() */
  hydrate();
})();
