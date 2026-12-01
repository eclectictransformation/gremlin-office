/* Mall music, Radio tab. Playing URLs only as listed below. Name-only have no URL. WDHA 105.5 stays off.
   Dec 1 2026 (Bryan t1170u): more stations. Every new URL is the station's own published stream address (the page it came
   from is next to it) and was checked on Dec 1 2026: it answered 200 with real audio. SomaFM is NOT here on purpose: its
   Terms of Service (Sep 4 2026) say it can't allow website embedding or third-party players. */
window.DESKS_MALL_STATIONS = [
  { name: "WFMU 91.1", src: "https://stream0.wfmu.org/freeform-128k" },
  { name: "WRSK 97.5 Cruzin' Oldies", src: "https://ice66.securenetsystems.net/WRSK" },
  { name: "WXPJ 91.9 / WXPN", src: "https://wxpn.xpn.org/xpnmp3hi" },
  { name: "103.7 NNJ (WNNJ)", src: "https://stream.revma.ihrhls.com/zc1373" },
  { name: "LTBR Ambient", src: "https://stream.ltbr.fm/ambient-nodj" },
  { name: "Ambient Sleeping Pill", src: "https://radio.stereoscenic.com/asp-s" },
  // WNTI (Centenary University, Hackettstown): the stream behind the station's own web player
  // (wnti.centenaryuniversity.edu "WNTI has changed webstream providers", Apr 30 2026 -> player.aiir.com/wnti-the-sound-of-centenary)
  { name: "WNTI", src: "https://stream.aiir.com/xntflbbyiyttv" },
  // WBGO 88.3 (Newark): wbgo.org/how-to-listen-online, "MP3 Link/Address"
  { name: "WBGO 88.3 Jazz", src: "https://ais-sa8.cdnstream1.com/3629_128.mp3" },
  // WFUV 90.7 (Fordham University): wfuv.org/options, "Open Stream URL and copy and paste this"
  { name: "WFUV 90.7", src: "https://onair.wfuv.org/onair-hi" },
  // WPRB 103.3 (Princeton): wprb.com/popup-player, "wprb live stream" (the address says .mp3; it sends AAC, which browsers play)
  { name: "WPRB 103.3", src: "https://wprb.streamguys1.com/listen.mp3" },
  // KEXP 90.3 (Seattle): kexp.org/streaming-urls
  { name: "KEXP 90.3", src: "https://kexp.streamguys1.com/kexp160.aac" },
  // Radio Paradise: radioparadise.com/listen/stream-links ("Stream URL for WiFi Radios & other players")
  { name: "Radio Paradise", src: "https://stream.radioparadise.com/aac-128" },
  { name: "Radio Paradise Mellow Mix", src: "https://stream.radioparadise.com/mellow-128" },
  /* Not connected yet: no URL. Nothing substituted. (WMCX lists https://real.monmouth.edu:8443/stream on wmcx.com, but it
     could not be checked from the build machine on Dec 1, so it stays off until it's heard working.) */
  { name: "WMCX 88.9", src: null },
  { name: "WRNJ", src: null }
];
/* Bryan's own podcasts and audiobooks: empty places only. Nothing is added until Bryan gives them. */
window.DESKS_MALL_BRYAN_PODCASTS = [];
window.DESKS_MALL_BRYAN_AUDIOBOOKS = [];
/* Local artists tab (Dec 1): empty until Bryan picks the artists and how they're added. Shape: { name, src } */
window.DESKS_MALL_LOCAL_ARTISTS = [];
