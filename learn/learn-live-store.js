/* Live Learn store. Used only when DESKS_LEARN_LIVE_STORE is true
   AND window.DESKS_ACCESS.MODE is "live". Talks to the new Learn tables
   on the existing eclectic-desks project. Those tables must exist first.
   Reuses the already-live access config already on the page. Does not
   bundle or print keys. Off in this preview. */
(function () {
  "use strict";

  function shouldUse() {
    var flag = window.DESKS_LEARN_LIVE_STORE === true;
    var cfg = window.DESKS_ACCESS || {};
    return !!(flag && cfg.MODE === "live" && cfg.SUPABASE_URL);
  }

  var clientP = null;
  function client() {
    var cfg = window.DESKS_ACCESS || {};
    if (!cfg.SUPABASE_URL) return Promise.reject(new Error("Live Learn store is not configured."));
    if (clientP) return clientP;
    clientP = new Promise(function (ok, bad) {
      function make() {
        ok(window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY));
      }
      if (window.supabase) return make();
      var s = document.createElement("script");
      s.src = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2";
      s.async = true;
      s.onload = make;
      s.onerror = function () { bad(new Error("Could not load the live library.")); };
      document.head.appendChild(s);
    });
    return clientP;
  }
  function chk(r, what) {
    if (r.error) throw new Error((what ? what + ": " : "") + r.error.message);
    return r.data;
  }

  function mapAd(row) {
    if (!row) return null;
    return {
      id: row.id,
      name: row.name,
      image: row.image || "",
      logo: row.logo || "",
      extraImage: row.extra_image || "",
      special: row.special || "",
      url: row.url || "",
      on: !!row.on,
      placement: row.placement_everywhere ? "everywhere" : (row.placement_genres || []),
      impressions: row.impressions || 0,
      status: row.status || "waiting",
      source: row.source || "upload",
      layoutSlot: row.layout_slot,
      colors: row.colors || {},
      positions: row.positions || {},
      sponsorId: row.sponsor_id || "",
      createdBy: row.created_by || ""
    };
  }
  function unmapAd(a) {
    var everywhere = a.placement === "everywhere" || !a.placement || !Array.isArray(a.placement);
    return {
      id: a.id,
      name: a.name,
      image: a.image || "",
      logo: a.logo || "",
      extra_image: a.extraImage || a.extra_image || "",
      special: a.special || "",
      url: a.url || "",
      on: a.status === "approved" ? !!a.on : false,
      placement_everywhere: everywhere,
      placement_genres: everywhere ? [] : a.placement,
      impressions: a.impressions || 0,
      status: a.status || "waiting",
      source: a.source || "upload",
      layout_slot: a.layoutSlot || a.layout_slot || null,
      colors: a.colors || {},
      positions: a.positions || {},
      sponsor_id: a.sponsorId || a.sponsor_id || null,
      updated_at: new Date().toISOString()
    };
  }

  async function load() {
    var c = await client();
    var settings = chk(await c.from("learn_settings").select("renovation,ads_on,place_links").eq("id", true).maybeSingle(), "settings") || {};
    var pieces = chk(await c.from("learn_pieces").select("piece_id,live,on_bryan_page"), "pieces") || [];
    var pods = chk(await c.from("learn_podcasts").select("id,title,note,href,genres,live").order("created_at"), "podcasts") || [];
    var sponsors = chk(await c.from("learn_sponsors").select("id,name,website,note,listed,created_at").order("created_at"), "sponsors") || [];
    var ads = chk(await c.from("learn_ads").select("*").order("created_at"), "ads") || [];
    var subs = chk(await c.from("learn_submissions").select("id,genre,title,description,url,status,live,created_at").order("created_at"), "submissions") || [];
    var live = {};
    var paths = {};
    var bryanTopics = {};
    var PATHS = { massage_therapists: 1, massage_caregivers: 1, massage_everyone: 1 };
    pieces.forEach(function (p) {
      if (PATHS[p.piece_id]) paths[p.piece_id] = !!p.live;
      else live[p.piece_id] = !!p.live;
      bryanTopics[p.piece_id] = !!p.on_bryan_page;
    });
    return {
      renovation: settings.renovation !== false,
      adsOn: !!settings.ads_on,
      placeLinks: !!settings.place_links,
      live: live,
      paths: paths,
      bryanTopics: bryanTopics,
      podcasts: pods.map(function (s) {
        return { id: s.id, title: s.title, note: s.note || "", href: s.href || "", genres: s.genres || [], live: !!s.live };
      }),
      sponsors: sponsors.map(function (s) {
        return { id: s.id, name: s.name, website: s.website || "", note: s.note || "", listed: !!s.listed, created: s.created_at };
      }),
      ads: ads.map(mapAd),
      adCursor: 0,
      submissions: subs.map(function (s) {
        return { id: s.id, genre: s.genre, title: s.title, description: s.description, url: s.url, status: s.status, live: !!s.live, created: s.created_at };
      }),
      notes: {}
    };
  }

  async function save(state) {
    var c = await client();
    chk(await c.from("learn_settings").update({
      renovation: !!state.renovation,
      ads_on: !!state.adsOn,
      place_links: !!state.placeLinks,
      updated_at: new Date().toISOString()
    }).eq("id", true), "settings");

    var pieceRows = [];
    Object.keys(state.live || {}).forEach(function (id) {
      pieceRows.push({ piece_id: id, live: !!state.live[id], on_bryan_page: !!(state.bryanTopics && state.bryanTopics[id]) });
    });
    Object.keys(state.paths || {}).forEach(function (id) {
      pieceRows.push({ piece_id: id, live: !!state.paths[id], on_bryan_page: !!(state.bryanTopics && state.bryanTopics[id]) });
    });
    Object.keys(state.bryanTopics || {}).forEach(function (id) {
      if (!pieceRows.some(function (r) { return r.piece_id === id; })) {
        pieceRows.push({ piece_id: id, live: !!(state.live && state.live[id]), on_bryan_page: !!state.bryanTopics[id] });
      }
    });
    if (pieceRows.length) chk(await c.from("learn_pieces").upsert(pieceRows, { onConflict: "piece_id" }), "pieces");

    /* Podcasts, sponsors, ads, and submissions are written row-by-row from the existing mutators' state snapshot. */
    var existingPods = chk(await c.from("learn_podcasts").select("id"), "podcasts") || [];
    var keepPod = {};
    (state.podcasts || []).forEach(function (s) {
      keepPod[s.id] = true;
    });
    for (var i = 0; i < existingPods.length; i++) {
      if (!keepPod[existingPods[i].id]) chk(await c.from("learn_podcasts").delete().eq("id", existingPods[i].id), "podcasts");
    }
    if ((state.podcasts || []).length) {
      chk(await c.from("learn_podcasts").upsert((state.podcasts || []).map(function (s) {
        return { id: s.id, title: s.title, note: s.note || "", href: s.href || "", genres: s.genres || [], live: !!s.live, updated_at: new Date().toISOString() };
      }), { onConflict: "id" }), "podcasts");
    }

    var existingSp = chk(await c.from("learn_sponsors").select("id"), "sponsors") || [];
    var keepSp = {};
    (state.sponsors || []).forEach(function (s) { keepSp[s.id] = true; });
    for (i = 0; i < existingSp.length; i++) {
      if (!keepSp[existingSp[i].id]) chk(await c.from("learn_sponsors").delete().eq("id", existingSp[i].id), "sponsors");
    }
    if ((state.sponsors || []).length) {
      chk(await c.from("learn_sponsors").upsert((state.sponsors || []).map(function (s) {
        return { id: s.id, name: s.name, website: s.website || "", note: s.note || "", listed: !!s.listed };
      }), { onConflict: "id" }), "sponsors");
    }

    var existingAds = chk(await c.from("learn_ads").select("id"), "ads") || [];
    var keepAd = {};
    (state.ads || []).forEach(function (a) { keepAd[a.id] = true; });
    for (i = 0; i < existingAds.length; i++) {
      if (!keepAd[existingAds[i].id]) chk(await c.from("learn_ads").delete().eq("id", existingAds[i].id), "ads");
    }
    if ((state.ads || []).length) {
      chk(await c.from("learn_ads").upsert((state.ads || []).map(unmapAd), { onConflict: "id" }), "ads");
    }

    var existingSub = chk(await c.from("learn_submissions").select("id"), "submissions") || [];
    var keepSub = {};
    (state.submissions || []).forEach(function (s) { keepSub[s.id] = true; });
    for (i = 0; i < existingSub.length; i++) {
      if (!keepSub[existingSub[i].id]) chk(await c.from("learn_submissions").delete().eq("id", existingSub[i].id), "submissions");
    }
    if ((state.submissions || []).length) {
      chk(await c.from("learn_submissions").upsert((state.submissions || []).map(function (s) {
        return { id: s.id, genre: s.genre, title: s.title, description: s.description, url: s.url, status: s.status, live: !!s.live, updated_at: new Date().toISOString() };
      }), { onConflict: "id" }), "submissions");
    }
    return "live";
  }

  async function recordAdShown(id) {
    var c = await client();
    var r = await c.rpc("learn_record_ad_shown", { p_id: id });
    chk(r, "times-shown");
    return r.data;
  }

  async function myId(c) { var u = await c.auth.getUser(); var id = u && u.data && u.data.user && u.data.user.id; if (!id) throw new Error("Please sign in first."); return id; }
  /* v6 (UNTESTED until the v6 SQL exists): uploads go under uploads/{auth.uid()}/..., insert only (no overwrite). */
  async function uploadAdImage(file, pathHint) {
    var c = await client();
    var ext = ((file && file.name) || "image.png").split(".").pop().toLowerCase();
    if (ext === "jpeg") ext = "jpg";
    if (["jpg", "png", "webp", "gif"].indexOf(ext) < 0) ext = "png";
    var uid = await myId(c);
    var path = "uploads/" + uid + "/" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8) + "." + ext;
    var r = await c.storage.from("learn-ads").upload(path, file, { upsert: false, contentType: file.type || "image/png" });
    if (r.error) throw new Error(r.error.message);
    return { ok: true, path: path, bucket: "learn-ads" };
  }

  /* v6: a sponsor send inserts one waiting, off row with created_by = their account. Status/on are never set by them. */
  async function insertWaitingAd(rec) {
    var c = await client(); var uid = await myId(c);
    var row = unmapAd(rec); delete row.updated_at;
    row.status = "waiting"; row.on = false; row.impressions = 0; row.created_by = uid;
    chk(await c.from("learn_ads").insert(row), "ad");
    return true;
  }
  async function insertWaitingVideo(s) {
    var c = await client();
    chk(await c.from("learn_submissions").insert({ id: s.id, genre: s.genre, title: s.title, description: s.description, url: s.url, status: "waiting", live: false }), "video");
    return true;
  }

  window.DesksLearnLive = {
    insertWaitingAd: insertWaitingAd,
    insertWaitingVideo: insertWaitingVideo,
    shouldUse: shouldUse,
    load: load,
    save: save,
    recordAdShown: recordAdShown,
    uploadAdImage: uploadAdImage
  };
})();
