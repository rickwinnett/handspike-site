(function () {
  function shown(id) {
    var el = document.getElementById(id);
    return el && !el.hidden ? el : null;
  }
  function sign(el) {
    return !el ? "" : el.classList.contains("up") ? "up" : el.classList.contains("down") ? "down" : "";
  }

  function live() {
    var box = document.getElementById("live");
    var on = !!box && box.classList.contains("on");
    var out = { on: on, stale: false, realized: "", figure: "", asOf: "", sign: "", unrealized: "",
                unrealizedFigure: "", unrealizedSign: "", record: "", curve: false, day: "", lineAsOf: "" };
    if (!on) return out;
    var pct = shown("livePct"), un = shown("liveUnreal"), wl = shown("liveWL"), curve = shown("liveCurve");
    var b = un && un.querySelector("b"), cut, meta, st;
    out.stale = box.classList.contains("stale");
    out.realized = pct ? (pct.textContent || "") : "";
    cut = out.realized.indexOf(" · as of ");
    out.figure = cut < 0 ? out.realized : out.realized.slice(0, cut);
    out.asOf = cut < 0 ? "" : out.realized.slice(cut + 3);
    out.sign = sign(pct);
    out.unrealized = un ? (un.textContent || "") : "";
    out.unrealizedFigure = b ? (b.textContent || "") : "";
    out.unrealizedSign = sign(un);
    out.record = wl ? (wl.textContent || "") : "";
    out.curve = !!curve && !!curve.querySelector("svg");
    meta = curve && curve.querySelector(".rg-legend .meta");
    st = meta && meta.querySelector(".st");
    out.day = meta && meta.firstChild && meta.firstChild.nodeType === 3 ? (meta.firstChild.nodeValue || "") : "";
    out.lineAsOf = st ? (st.textContent || "").replace(/^ · /, "") : "";
    return out;
  }
  var waiting = [], timer = 0, last = "";
  function tell() {
    timer = 0;
    var now = live(), key = JSON.stringify(now), i;
    if (key === last) return;
    last = key;
    for (i = 0; i < waiting.length; i++) {
      try { waiting[i](now); } catch (e) {   }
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
      if (now.on) { try { cb(now); } catch (e) {   } }
    }
  };
})();
