// THE HOME PAGE'S READER OF THE RECORD. Loaded in the <head> of index.html, before anything is drawn:
//     <script src="/hs-home.js"></script>
//
// A home page NEVER works out, rounds, counts up or reshapes a number. Every figure on it is written by the tested
// graph code (hs-live.js) into the #live block. HSHome lets the page's own dress follow that block: HSHome.live()
// reads what the tested code has written, as text, exactly as written; HSHome.onLive(cb) calls cb with the same
// thing once the tested code has finished, and again whenever the block changes. While nothing has been written
// (the data did not load, or the figure was withheld upstream) on is false and every text is "": the page shows no
// figure and no empty labelled slot.
(function () {
  function shown(id) {
    var el = document.getElementById(id);
    return el && !el.hidden ? el : null;
  }
  function sign(el) {                                  // the tested code's own colour decision, never a second one
    return !el ? "" : el.classList.contains("up") ? "up" : el.classList.contains("down") ? "down" : "";
  }
  // What the tested code has written, as TEXT, cut only where it joined two things with " · ". Nothing here is
  // parsed as a number and nothing is rounded: a page shows these strings or shows nothing.
  function live() {
    var box = document.getElementById("live");
    var on = !!box && box.classList.contains("on");
    var out = { on: on, stale: false, realized: "", figure: "", asOf: "", sign: "", unrealized: "",
                unrealizedFigure: "", unrealizedSign: "", record: "", curve: false, day: "", lineAsOf: "" };
    if (!on) return out;
    var pct = shown("livePct"), un = shown("liveUnreal"), wl = shown("liveWL"), curve = shown("liveCurve");
    var b = un && un.querySelector("b"), cut, meta, st;
    out.stale = box.classList.contains("stale");       // the file is more than 6 hours old: the block is dimmed
    out.realized = pct ? (pct.textContent || "") : ""; // "+N.NN%", or "+N.NN% · as of Mon D · h:mm AM ET" when old
    cut = out.realized.indexOf(" · as of ");
    out.figure = cut < 0 ? out.realized : out.realized.slice(0, cut);          // "+N.NN%"
    out.asOf = cut < 0 ? "" : out.realized.slice(cut + 3);                     // "as of Mon D · h:mm AM ET", or ""
    out.sign = sign(pct);                              // "up", "down", or "" at exactly 0.00%
    out.unrealized = un ? (un.textContent || "") : ""; // "+N.NN% unrealized", or "" when the feed carried none
    out.unrealizedFigure = b ? (b.textContent || "") : "";                     // "+N.NN%"
    out.unrealizedSign = sign(un);
    out.record = wl ? (wl.textContent || "") : "";     // "N wins · N losses · P%"
    out.curve = !!curve && !!curve.querySelector("svg");                       // the graph was drawn
    meta = curve && curve.querySelector(".rg-legend .meta");
    st = meta && meta.querySelector(".st");
    out.day = meta && meta.firstChild && meta.firstChild.nodeType === 3 ? (meta.firstChild.nodeValue || "") : "";  // "day N"
    out.lineAsOf = st ? (st.textContent || "").replace(/^ · /, "") : "";       // "line as of ...", when the line is behind
    return out;
  }
  var waiting = [], timer = 0, last = "";
  function tell() {
    timer = 0;
    var now = live(), key = JSON.stringify(now), i;
    if (key === last) return;
    last = key;
    for (i = 0; i < waiting.length; i++) {
      try { waiting[i](now); } catch (e) { /* one page's dress must not stop another listener */ }
    }
  }
  function soon() { if (!timer) timer = setTimeout(tell, 0); }
  function watch() {
    var box = document.getElementById("live");
    if (!box || typeof MutationObserver !== "function") return;
    new MutationObserver(soon).observe(box, { attributes: true, attributeFilter: ["class", "hidden", "title"],
      childList: true, subtree: true, characterData: true });
    soon();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", watch, { once: true });
  else watch();

  window.HSHome = {
    live: live,
    onLive: function (cb) {
      if (typeof cb !== "function") return;
      waiting.push(cb);
      var now = live();
      if (now.on) { try { cb(now); } catch (e) { /* as above */ } }
    }
  };
})();
