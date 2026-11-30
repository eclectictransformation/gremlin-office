// Sponsor portal: "Train promo" + the "Stay here and hear more" shop screen. LOCAL BUILD (mock store; live not set up).
// What the owner saves waits for Bryan's OK, unless Bryan switched on "Post without approval" for them.
// Only the approved copy ever shows on the train panel / shop screen.
const A = window.DesksAccess, M = window.DesksMall, esc = A.esc, $ = (s) => document.querySelector(s);
const me = await A.ready, kind = new URLSearchParams(location.search).get("kind");
const box = $("#train-box");
if (kind === "shop" && M.isSponsor(me) && box) {
  const draw = async (msg) => {
    const pr = await M.api.myTrainPromo(), sc = await M.api.myShopScreen(), cur = sc.pending || sc.live || {}, links = (cur.links || []).slice();
    while (links.length < M.MAX_LINKS) links.push({ label: "", url: "" });
    const status = (pending, trusted) => trusted ? '<p class="small ok">Shows right away.</p>' : pending ? '<p class="small"><span class="req">Waiting for Bryan</span>. What shows now stays until he okays the change.</p>' : '<p class="small">Bryan okays it before it shows.</p>';
    let h = '<div class="ed" style="margin-top:1rem">';
    h += '<div class="box" id="tp-box"><h2 style="margin-top:0">Train promo</h2>' +
      '<p class="small">A short ad for the panel above your shopfront. The tour train slows down in front of it.</p>' +
      '<label>Your promo<textarea id="tp-text" rows="3" maxlength="' + M.PROMO_MAX + '">' + esc(pr.pending != null ? pr.pending : pr.text) + "</textarea></label>" +
      '<p class="small">' + M.PROMO_MAX + " characters at most." + (pr.text ? " Showing now: <b>" + esc(pr.text) + "</b>" : " Nothing showing yet.") + "</p>" + status(pr.pending != null, pr.trusted) +
      '<p><button class="da-btn" type="button" id="tp-save">Save</button> <span id="tp-msg" class="small" aria-live="polite">' + esc(msg && msg.tp || "") + "</span></p></div>";
    h += '<div class="box" id="hm-box"><h2 style="margin-top:0">Stay here and hear more</h2>' +
      '<p class="small">What people see when they get off the train at your shop. Links open in a new window.</p>' +
      '<label>Intro podcast episode (audio link)<input type="text" id="hm-pod" inputmode="url" value="' + esc(cur.podcast || "") + '"></label>' +
      '<label style="display:block;margin-top:.5rem">Website<input type="text" id="hm-web" inputmode="url" value="' + esc(cur.website || "") + '"></label>' +
      '<h3 style="margin:.7rem 0 .2rem">Other links</h3>' + links.map((l, i) => '<div class="row" style="display:flex;gap:.4rem;margin:.25rem 0"><input type="text" data-ll="' + i + '" placeholder="Name" value="' + esc(l.label) + '" style="flex:1"><input type="text" data-lu="' + i + '" placeholder="Link" inputmode="url" value="' + esc(l.url) + '" style="flex:2"></div>').join("") +
      status(!!sc.pending, sc.trusted) +
      '<p><button class="da-btn" type="button" id="hm-save">Save</button> <span id="hm-msg" class="small" aria-live="polite">' + esc(msg && msg.hm || "") + "</span></p>" +
      (M.isLocal ? '<p class="small"><b>Local preview only.</b> Saved in this browser, not on Desks.</p>' : "") + "</div></div>";
    box.innerHTML = h;
    $("#tp-save").onclick = async () => { try { const r = await M.api.saveTrainPromo($("#tp-text").value); draw({ tp: r.status === "showing" ? "Saved. It's showing." : "Saved. Waiting for Bryan." }); } catch (e) { $("#tp-msg").textContent = e.message; } };
    $("#hm-save").onclick = async () => {
      const ls = [...box.querySelectorAll("[data-lu]")].map((el) => ({ label: box.querySelector('[data-ll="' + el.dataset.lu + '"]').value, url: el.value }));
      try { const r = await M.api.saveShopScreen({ podcast: $("#hm-pod").value, website: $("#hm-web").value, links: ls }); draw({ hm: r.status === "showing" ? "Saved. It's showing." : "Saved. Waiting for Bryan." }); } catch (e) { $("#hm-msg").textContent = e.message; }
    };
  };
  draw();
}
