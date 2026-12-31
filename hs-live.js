function pyRound2(a) {
  if (Number.isInteger(a * 8) && (a * 8) % 2 === 1) {
    var c = Math.floor(a * 100);
    return c % 2 ? c + 1 : c;
  }
  return Math.round(Number(a.toFixed(2)) * 100);
}

function round2(v) {
  var c = pyRound2(Math.abs(v));
  return c === 0 ? 0 : (v < 0 ? -c : c) / 100;
}
function isNum(v) { return typeof v === 'number' && isFinite(v); }

function signedPct(v) {
  if (!isNum(v)) return '';
  var c = pyRound2(Math.abs(v));
  var sign = c === 0 ? '' : v < 0 ? '-' : '+';
  var r = c % 100;
  return sign + Math.floor(c / 100) + '.' + (r < 10 ? '0' : '') + r + '%';
}

function signClass(txt) {
  return txt.charAt(0) === '+' ? 'up' : txt.charAt(0) === '-' ? 'down' : '';
}

function pyRound0(a) {
  if (Number.isInteger(a * 2) && (a * 2) % 2 === 1) {
    var f = Math.floor(a);
    return f % 2 ? f + 1 : f;
  }
  return Number(a.toFixed(0));
}

function winLossLabel(d) {
  if (!d || typeof d.wins !== 'number' || typeof d.losses !== 'number') return 'wins vs losses unread';
  var w = d.wins, l = d.losses;
  return w + ' win' + (w === 1 ? '' : 's') + ' · ' + l + ' loss' + (l === 1 ? '' : 'es') + ' · ' +
    (isNum(d.win_pct) && d.win_pct >= 0 ? pyRound0(d.win_pct) + '%' : '—%');
}

function utcMs(v) {
  if (typeof v !== 'string' || !v) return NaN;
  var m = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?)(Z|z|[+-]\d{2}:?\d{2})?$/.exec(v.trim());
  if (!m) return NaN;
  var z = !m[3] || m[3] === 'z' ? 'Z' : m[3].length === 5 ? m[3].slice(0, 3) + ':' + m[3].slice(3) : m[3];
  return Date.parse(m[1] + 'T' + m[2].replace(/(\.\d{3})\d+$/, '$1') + z);
}

function etText(v) {
  var t = utcMs(v);
  if (isNaN(t)) return '';
  try {
    var g = {};
    new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', month: 'short', day: 'numeric',
      hour: 'numeric', minute: '2-digit', hour12: true }).formatToParts(new Date(t))
      .forEach(function (p) { g[p.type] = p.value; });
    if (!g.month || !g.day || !g.hour || !g.minute || !g.dayPeriod) return '';
    return g.month + ' ' + g.day + ' · ' + g.hour + ':' + g.minute + ' ' + g.dayPeriod.toUpperCase() + ' ' +
      (zoneWord(t) || 'ET');
  } catch (e) { return ''; }
}
function escAttr(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/'/g, '&#39;').replace(/"/g, '&quot;');
}

function noDollar(s) { return /\$/.test(s) ? '' : s; }

function renderBanner(el, d) {

  if (!d || !isNum(d.realized_pct)) return null;
  var pct = d.realized_pct;
  var ageH = null;
  var t = utcMs(d.as_of);
  if (!isNaN(t)) ageH = (Date.now() - t) / 3600000;
  var when = ageH === null ? '' :
    ageH < 1.5 ? 'updated just now' :
    ageH < 48 ? 'updated ' + Math.round(ageH) + 'h ago' :
    'updated ' + Math.round(ageH / 24) + ' days ago';
  if (ageH !== null && ageH > 6) el.classList.add('stale');

  var pe = document.getElementById('livePct');
  var asOf = ageH !== null && ageH > 1.5 ? etText(d.as_of) : '';
  var pTxt = signedPct(pct);
  pe.textContent = pTxt + (asOf ? ' · as of ' + asOf : '');
  pe.className = 'pct' + (signClass(pTxt) ? ' ' + signClass(pTxt) : '');

  var label = winLossLabel(d);
  var wl = document.getElementById('liveWL');
  if (wl) wl.textContent = label;

  var ue = document.getElementById('liveUnreal'), sep = document.getElementById('liveSep');
  var upct = d.unrealized_pct;
  if (ue && isNum(upct)) {
    var ut = signedPct(upct);
    ue.textContent = '';
    var ub = document.createElement('b');
    ub.textContent = ut;
    ue.appendChild(ub);
    ue.appendChild(document.createTextNode(' unrealized'));
    ue.className = 'unreal' + (signClass(ut) ? ' ' + signClass(ut) : '');
    ue.hidden = false;
    if (sep) sep.hidden = false;
  }

  el.setAttribute('title', noDollar(
    'realized P&L on money put in since the reset (closed trades, fees and settlements; an open position ' +
    'counts when it closes; deposits are capital, never gain)' +
    (isNum(d.return_pct) ? ' · open positions included: ' + signedPct(d.return_pct) : '') +
    (isNum(upct) ? ' · unrealized: the open positions’ move since the reset, on the same money put in, ' +
      'counting an open bet that last traded at 90c or more as won and at 10c or less as lost' : '') +
    (when ? ' · ' + when : '') + ' · historical and unaudited, not indicative of future results'));
  el.classList.add('on');

  return { days: Number.isInteger(d.days_elapsed) && d.days_elapsed >= 0 ? d.days_elapsed : null, label: label,
           asOfMs: utcMs(d.as_of) };
}

function provenance(h, n) {
  var recon = isNum(h.n_rebuilt) ? h.n_rebuilt : 0;
  var withheld = isNum(h.n_withheld) ? h.n_withheld : 0;
  var head = '';

  if (h.kind === 'realized' && typeof h.kind_note === 'string') {
    head = 'Realized results since the reset: closed trades, fees, settlements, interest and distributions ' +
      'taken as cash; the realized figure above is the same measure. Each point is measured from cash and ' +
      'what the open positions COST, never from their prices, so a price move between two venue reads never ' +
      'moves it (it lands in Unrealized); an open position counts at what it cost until it closes. ';
  }

  var tail = withheld ? ' ' + withheld + ' recorded points are WITHHELD, not drawn.' : '';
  if (!recon) {
    if (head) {
      var nb = isNum(h.n_bridge) ? h.n_bridge : 0;
      if (nb) {
        var ne = isNum(h.bridge_events) ? h.bridge_events : 0, nm = isNum(h.bridge_by_main) ? h.bridge_by_main : 0;
        return head + n + ' points drawn. Of the recorded rows, the ' + nb + ' before the first at-cost read ' +
          'draw the RECORDED BRIDGE of realization events read from the venues (' + ne + ' event' +
          (ne === 1 ? '' : 's') + (nm ? ', ' + nm + ' priced by main from a cited source' : '') +
          '); every later one is that row\'s own recorded book. Nothing on this curve is estimated.' + tail;
      }
      return head + n + ' points drawn, every one recorded live. Nothing on this curve is reconstructed.' + tail;
    }
    return n + ' points drawn, every one recorded live at the hour from the same figure the header prints. ' +
      'Nothing on this curve is reconstructed.' + tail;
  }
  return head + n + ' points drawn (evenly thinned from the full record, endpoints always kept). ' + recon +
    ' points in the underlying record predate this graph and are RECONSTRUCTED from the venue\'s own ' +
    'futures-P&L ledger; everything after is recorded live. Both are honest, they are not the same thing. ' +
    'Note the two counts describe different sets: the drawn points are thinned, the ' + recon +
    ' is counted over the whole record.' + tail;
}

var DASHED_LINE_NOTE = ' The dashed line is the headline return on money put in since the reset (realized ' +
  'plus the open positions\' move); its gap above the solid realized line is the unrealized percent in the ' +
  'rectangle, from the same recorded rows; a row without it is a gap, never a bridged slope. Since Dec 30, ' +
  '2026 an open bet that last traded at 90c or more is counted as won and at 10c or less as lost, so a step ' +
  'there is that count beginning, not a price move. Each line is coloured by where it ends.';

function dashedLineNote(h) {
  return DASHED_LINE_NOTE + (h && h.pct_of === 'today'
    ? ' Every point is a percent of today’s money put in, so a deposit or withdrawal never steps the lines.'
    : ' Both lines are drawn as a percent of money put in at each point, so a deposit or withdrawal can step them.');
}
var MARKS_NOTE = ' Marks: one per closed position, and one per partial sale that left contracts held (its own realized dollars; counted in wins vs losses when the bet finishes); an event forecast that settled without a position is not marked.';
function marksNote(h) {
  if (h.marks_ok !== true) return '';
  var f = isNum(h.n_settled_unheld) ? h.n_settled_unheld : 0;
  return MARKS_NOTE + (f > 0 ? ' ' + f + ' event forecast' + (f === 1 ? '' : 's') + ' settled without a ' +
    'position ' + (f === 1 ? 'is' : 'are') + ' not marked.' : '');
}

var BUYS_NOTE = ' Triangles are buys since the reset, on the dashed line where it first counts them: blue pointing ' +
  'up a buy or a YES bought, yellow pointing down a short or a NO bought.';

var BUYS_OFF_NOTE = ' Buys are not marked right now: the Bridge is withholding them until its read is whole.';

var RG_MIN_SPAN_MS = 120000;

var RG_MIN_RANGE = 0.1;
var RG_LADDER = [1, 2, 2.5, 5];

var RG_FILL_EDGE = '.22', RG_FILL_ZERO = '.04';

var RG_MARK_GAP_PX = 14, RG_MARK_PHONE_PLOT_PX = 264;

var RG_MARK_STACK_PX = 4.5, RG_PLOT_SIDE_PX = 18, RG_PLOT_RIGHT_PX = 8;

var RG_MK_MAX_PLOT_PX = 3200, RG_MK_SCROLL_FLOOR_PX = 244, RG_XL_WIDE_PX = 90, RG_XL_EDGE_PX = 48;

var RG_XL_NARROW_CARD_PX = 272, RG_XL_FRAME_PX = 46, RG_XL_CH_PX = 6.6, RG_XL_GAP_PX = 8;
var RG_MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

var RG_ETF = null;
function etParts(ms) {
  if (RG_ETF === null) {
    try {
      RG_ETF = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: 'numeric',
        day: 'numeric', hour: 'numeric', minute: 'numeric', hour12: false, timeZoneName: 'short' });
    } catch (e) { RG_ETF = false; }
  }
  if (!RG_ETF || !isNum(ms)) return null;
  try {
    var g = {};
    RG_ETF.formatToParts(new Date(ms)).forEach(function (p) { g[p.type] = p.value; });
    var o = { y: +g.year, mo: +g.month, day: +g.day, h: (+g.hour) % 24, mi: +g.minute, tz: g.timeZoneName || '' };
    return o.y > 0 && o.mo >= 1 && o.mo <= 12 && o.day >= 1 && o.h >= 0 && o.mi >= 0 ? o : null;
  } catch (e) { return null; }
}

function zoneWord(ms) {
  var p = etParts(ms);
  if (!p) return '';
  function same(q) { return !!q && q.y === p.y && q.mo === p.mo && q.day === p.day && q.h === p.h && q.mi === p.mi; }
  return (same(etParts(ms - 3600000)) || same(etParts(ms + 3600000))) && /^E[DS]T$/.test(p.tz) ? p.tz : 'ET';
}

function clockText(p, withMin) {
  return (p.h % 12 || 12) + (withMin ? ':' + (p.mi < 10 ? '0' : '') + p.mi : '') + ' ' + (p.h < 12 ? 'AM' : 'PM');
}

function axisTicks(a, b, maxN) {
  try {
    if (!isNum(a) || !isNum(b) || b <= a || !etParts(a) || !etParts(b)) return [];
    var cap = Math.max(2, Math.floor(maxN || 6)), H = 3600000, spanH = (b - a) / H, memo = {};
    var at = function (ms) { if (!(ms in memo)) memo[ms] = etParts(ms); return memo[ms]; };
    var hours = function (step) {
      var got = [];
      for (var cur = Math.floor(a / H) * H + H; cur <= b; cur += H) {
        var le = at(cur);
        if (!le) return null;
        if (le.mi === 0 && le.h % step === 0) got.push([cur, le]);
      }
      return got;
    };
    var clock = function (ms, le, withMin, last) {
      var z = zoneWord(ms);
      return clockText(le, withMin) + (last || z !== 'ET' ? ' ' + z : '');
    };
    var got = [];
    if (spanH <= 30 || cap > 6) {
      var steps = [1, 2, 3, 4, 6, 12];
      for (var s = 0; s < steps.length; s++) {
        if (spanH > 30 && spanH / steps[s] - 2 > cap - 1) continue;
        got = hours(steps[s]);
        if (!got) return [];
        if (got.length <= cap - 1) break;
      }
      if (spanH > 30 && got.length > cap - 1) got = [];
    }
    if (!got.length && spanH > 30 && spanH <= 72) {
      got = hours(12);
      if (!got) return [];
    } else if (!got.length && spanH > 72) {
      var p0 = at(a), mids = [];
      for (var k = 1; k < 5000; k++) {
        var dd = new Date(Date.UTC(p0.y, p0.mo - 1, p0.day + k));
        var y = dd.getUTCFullYear(), mo = dd.getUTCMonth() + 1, d = dd.getUTCDate(), mu = null;
        for (var off = 3; off <= 6 && mu === null; off++) {
          var c = Date.UTC(y, mo - 1, d, off), q = at(c);
          if (q && q.y === y && q.mo === mo && q.day === d && q.h === 0 && q.mi === 0) mu = c;
        }
        if (mu === null) return [];
        if (mu > b) break;
        mids.push([mu, RG_MON[mo - 1] + ' ' + d]);
      }
      if (mids.length) {
        var every = Math.max(1, Math.ceil(mids.length / cap));
        return mids.filter(function (m, i) { return i % every === 0; });
      }
    }
    if (got.length) {
      var lastClock = -1;
      got.forEach(function (g, i) { if (g[1].h !== 0) lastClock = i; });
      return got.map(function (g, i) {
        return [g[0], g[1].h === 0 ? RG_MON[g[1].mo - 1] + ' ' + g[1].day : clock(g[0], g[1], false, i === lastClock)];
      });
    }
    return [[a, clock(a, at(a), true, false)], [b, clock(b, at(b), true, true)]];
  } catch (e) { return []; }
}

function niceTicks(lo, hi) {
  lo = Math.min(lo, 0);
  hi = Math.max(hi, 0);
  if (hi - lo < RG_MIN_RANGE) {
    var mid = (lo + hi) / 2;
    lo = Math.min(lo, mid - RG_MIN_RANGE / 2, 0);
    hi = Math.max(hi, mid + RG_MIN_RANGE / 2, 0);
  }
  for (var e = -2; e <= 15; e++) {
    for (var k = 0; k < RG_LADDER.length; k++) {
      var m = RG_LADDER[k], dp = Math.max(0, -e + (m === 2.5 ? 1 : 0));
      if (dp > 2) continue;
      var s = m * Math.pow(10, e);
      var t0 = Math.floor(lo / s + 1e-9) * s, t1 = Math.ceil(hi / s - 1e-9) * s, iv = Math.round((t1 - t0) / s);
      if (iv <= 5) {
        var ticks = [];
        for (var i = 0; i <= iv; i++) ticks.push(Math.round((t0 + i * s) * 1e6) / 1e6 + 0);
        return { step: s, dp: dp, ticks: ticks };
      }
    }
  }
  return { step: 1, dp: 0, ticks: [lo, 0, hi] };
}

function axisPct(v, dp) {
  var q = Math.round(Math.abs(v) * Math.pow(10, dp));
  return (q === 0 ? '' : v < 0 ? '-' : '+') + (q / Math.pow(10, dp)).toFixed(dp) + '%';
}

function xlKind(lab) {
  if (lab.indexOf(' AM') < 0 && lab.indexOf(' PM') < 0) return 'd';
  return /\s[AP]M$/.test(lab) ? 'c' : 'z';
}

function xlNarrow(labs, plotPx, wide) {
  var n = labs.length, hide = {}, kinds = labs.map(function (l) { return xlKind(l[1]); });
  if (!n) return { hide: hide, twin: null };
  var w = Math.max(plotPx, 1), j;
  var box = function (i, text) {
    var c = labs[i][0] / 1000 * w, tw = text.length * RG_XL_CH_PX, al = labs[i][2];
    return al === 'l0' ? [c, c + tw] : al === 'l1' ? [c - tw, c] : [c - tw / 2, c + tw / 2];
  };
  if (kinds.every(function (k) { return k === 'd'; })) {
    var prev = null;
    for (j = 0; j < n; j++) {
      if (n >= 5 && j % 2 && !wide) { hide[j] = true; continue; }
      var b = box(j, labs[j][1]);
      if (prev && b[0] < prev[1] + RG_XL_GAP_PX) { hide[j] = true; continue; }
      prev = b;
    }
    return { hide: hide, twin: null };
  }
  var cap = (n >= 5 && !wide) ? Math.floor((n + 1) / 2) : n, kept = {}, keptN = 0, everyDate = true, carrier = -1,
    twin = null;
  var take = function (i, text) {
    var bx = box(i, text);
    if (keptN >= cap) return false;
    for (var o in kept) {
      if (bx[0] < kept[o][1] + RG_XL_GAP_PX && kept[o][0] < bx[1] + RG_XL_GAP_PX) return false;
    }
    kept[i] = bx;
    keptN++;
    return true;
  };
  for (j = 0; j < n; j++) {
    if (kinds[j] !== 'd') continue;
    var bd = box(j, labs[j][1]), clash = false;
    for (var o in kept) { if (bd[0] < kept[o][1] && kept[o][0] < bd[1]) clash = true; }
    if (clash) { everyDate = false; continue; }
    kept[j] = bd;
    keptN++;
  }
  if (everyDate) {
    for (j = n - 1; j >= 0; j--) { if (kinds[j] === 'z' && take(j, labs[j][1])) { carrier = j; break; } }
    if (carrier < 0) {
      for (j = n - 1; j >= 0; j--) {
        if (kinds[j] === 'c' && take(j, labs[j][1] + ' ET')) { carrier = j; twin = [j, labs[j][1] + ' ET']; break; }
      }
    }
  }
  if (carrier >= 0) {
    var order = [];
    for (j = carrier - 2; j >= 0; j -= 2) order.push(j);
    for (j = carrier - 1; j >= 0; j -= 2) order.push(j);
    order.forEach(function (i) { if (kinds[i] !== 'd') take(i, labs[i][1]); });
  }
  for (j = 0; j < n; j++) { if (!kept[j]) hide[j] = true; }
  if (twin) hide[twin[0]] = true;
  return { hide: hide, twin: twin };
}

function f1(v) {
  var s = v.toFixed(1);
  return s === '-0.0' ? '0.0' : s;
}

function calcPx(pct, px) {
  return 'calc(' + pct.toFixed(2) + '% ' + (px >= 0 ? '+ ' + px : '- ' + (-px)) + 'px)';
}

var RG_DX_STEP_PX = 22, RG_DX_PLOT_FLOOR_PX = 140, RG_DX_CHAR_PX = 6.2, RG_DX_PAD_PX = 16, RG_DX_OFF_PX = 3,
  RG_DX_GAP_PX = 4;

function rgOrdinal(n) {
  var t = n % 100, u = n % 10;
  return n + (t >= 11 && t <= 13 ? 'th' : u === 1 ? 'st' : u === 2 ? 'nd' : u === 3 ? 'rd' : 'th');
}

function rgDxPlace(lanes, x, nChars, keep, plotPx) {
  var k = 1000 / Math.max(plotPx, RG_DX_PLOT_FLOOR_PX);
  var w = (RG_DX_CHAR_PX * nChars + RG_DX_PAD_PX) * k, off = RG_DX_OFF_PX * k, gap = RG_DX_GAP_PX * k;
  var first = keep === null ? x > 500 : keep;
  var sides = keep === null ? [[first, false], [!first, true]] : [[first, false]];
  for (var lane = 0; ; lane++) {
    if (lane >= lanes.length) lanes.push([]);
    for (var s = 0; s < sides.length; s++) {
      var left = sides[s][0], lo = left ? x - off - w : x + off, hi = left ? x - off : x + off + w;
      if (sides[s][1] && (lo < 0 || hi > 1000)) continue;
      var free = lanes[lane].every(function (c) {
        return (hi + gap <= c[0] && x <= c[2]) || (lo >= c[1] + gap && x >= c[2]);
      });
      if (free) { lanes[lane].push([lo, hi, x]); return [lane, left]; }
    }
  }
}

function runsOf(n, ok) {
  var runs = [], cur = [];
  for (var i = 0; i < n; i++) {
    if (ok(i)) { cur.push(i); continue; }
    if (cur.length > 1) runs.push(cur);
    cur = [];
  }
  if (cur.length > 1) runs.push(cur);
  return runs;
}

function stepD(run, xs, ys) {
  var y = f1(ys[run[0]]), at = run[0], parts = ['M' + f1(xs[run[0]]) + ' ' + y];
  for (var k = 1; k < run.length; k++) {
    var yi = f1(ys[run[k]]);
    if (yi !== y) {
      parts.push('H' + f1(xs[run[k]]) + 'V' + yi);
      y = yi;
      at = run[k];
    }
  }
  if (at !== run[run.length - 1]) parts.push('H' + f1(xs[run[run.length - 1]]));
  return parts.join('');
}

function rgMinWidth(dotted, yw, tri) {
  try {
    var ph = RG_MARK_PHONE_PLOT_PX / 1000, gapPx = RG_MARK_GAP_PX, groups = [];
    dotted.slice().sort(function (p, q) { return p[0] - q[0]; }).forEach(function (g) {
      var reach = RG_MARK_STACK_PX * (g[2] - 1), y0 = g[1] * ph;
      groups.push([g[0], y0, y0, g[3] > 0 ? reach : 0, g[3] < 0 ? reach : 0]);
    });
    if (tri && tri.length) {
      tri.forEach(function (g) { var y0 = g[1] * ph; groups.push([g[0], y0, y0, g[2], g[3]]); });
      groups.sort(function (p, q) { return p[0] - q[0]; });
    }
    var floorArea = RG_MK_SCROLL_FLOOR_PX - yw - RG_PLOT_SIDE_PX, capArea = RG_MK_MAX_PLOT_PX - yw - RG_PLOT_SIDE_PX;
    var maxLeft = 0;
    groups.forEach(function (g) { maxLeft = Math.max(maxLeft, g[4]); });
    var need0 = Math.max(floorArea, 0), need = need0;
    for (var a = 0; a < groups.length; a++) {
      var xa = groups[a][0], loA = groups[a][1], hiA = groups[a][2], rightA = groups[a][3];
      for (var b = a + 1; b < groups.length; b++) {
        var gap = groups[b][0] - xa;
        if (gap <= 0) continue;
        if ((rightA + maxLeft + gapPx) * 1000 / gap <= need) break;
        var dy = Math.max(0, groups[b][1] - hiA, loA - groups[b][2]);
        if (dy >= gapPx) continue;
        var dx = rightA + groups[b][4] + Math.sqrt(gapPx * gapPx - dy * dy);
        need = Math.max(need, dx * 1000 / gap);
      }
      if (need >= capArea) break;
    }
    if (need <= need0) return null;
    var px = Math.min(Math.ceil(need) + yw + RG_PLOT_SIDE_PX, RG_MK_MAX_PLOT_PX);
    return px > RG_MK_SCROLL_FLOOR_PX ? px : null;
  } catch (e) { return null; }
}

function publicLabel(s) {
  var t = noDollar(String(s == null ? '' : s))
    .replace(/\s+/g, ' ').replace(/^[\s·:,\-–—]+|[\s·:,\-–—]+$/g, '').trim();
  return t || 'event';
}

function hashId(s) {
  var h = 0x811c9dc5;
  for (var i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return 'rgw' + h.toString(36);
}
function rgStop(y, tok, op) {
  return "<stop offset='" + (y / 1000).toFixed(4) + "' style='stop-color:var(--" + tok + ");stop-opacity:" + op +
    "'/>";
}

function rgLetter(txt) {
  var c = signClass(txt);
  return c === 'up' ? 'p' : c === 'down' ? 'n' : 'f';
}

var RG = { data: null, area: null, i: -1, timer: 0, down: null, scrub: false, wired: false, x: null, y: null,
           want: null, ro: null, observed: [] };
var RG_COL = { p: 'var(--win)', n: 'var(--loss)', f: 'var(--ink-3)', w: 'var(--win)', l: 'var(--loss)' };
function rgNearest(xs, v) {
  var lo = 0, hi = xs.length - 1;
  if (hi <= 0) return 0;
  while (hi - lo > 1) {
    var mid = (lo + hi) >> 1;
    if (xs[mid] < v) lo = mid; else hi = mid;
  }
  return (v - xs[lo] <= xs[hi] - v) ? lo : hi;
}

function rgPlace(cross, tipW, areaW, padL, padR) {
  var x = (cross + 12 + tipW <= areaW + padR) ? cross + 12
    : (cross - 12 - tipW >= -padL) ? cross - 12 - tipW : cross - tipW / 2;
  return Math.max(-padL, Math.min(x, areaW + padR - tipW));
}
function rgHide() {
  var a = RG.area;
  RG.area = null;
  RG.i = -1;
  if (!a || !a.querySelectorAll) return;
  var els = a.querySelectorAll('.rg-xh,.rg-gb,.rg-hd,.rg-tip');
  for (var k = 0; k < els.length; k++) els[k].hidden = true;
}
function rgShow(area, clientX) {
  var d = RG.data;
  if (!d || !d.x || !d.x.length || !area || !area.getBoundingClientRect) return;
  var R = area.getBoundingClientRect();
  if (!R || !R.width) return;
  var i = rgNearest(d.x, Math.max(0, Math.min(1000, (clientX - R.left) / R.width * 1000)));
  if (RG.area && RG.area !== area) rgHide();
  var xh = area.querySelector('.rg-xh'), gb = area.querySelector('.rg-gb'),
    hd = area.querySelector('.rg-hd'), tip = area.querySelector('.rg-tip');
  if (!xh || !gb || !hd || !tip) return;
  if (RG.area === area && RG.i === i && !tip.hidden) return;
  RG.area = area;
  RG.i = i;
  var X = d.x[i] / 10, yr = d.yr[i], yu = d.yu[i], uc = d.uc.charAt(i);
  xh.style.left = X + '%';
  xh.hidden = false;
  hd.style.left = X + '%';
  hd.style.top = (yr / 10) + '%';
  hd.hidden = false;
  if (yu !== null && yu !== yr) {
    gb.style.left = X + '%';
    gb.style.top = (Math.min(yu, yr) / 10) + '%';
    gb.style.height = (Math.abs(yu - yr) / 10) + '%';
    gb.style.background = RG_COL[uc] || RG_COL.f;
    gb.hidden = false;
  } else {
    gb.hidden = true;
  }
  var el = function (tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };
  var row = function (key, label, val, c) {
    var r = el('div', 'row');
    r.appendChild(key);
    r.appendChild(el('span', 's', label));
    r.appendChild(el('b', c === 'p' ? 'pos' : c === 'n' ? 'neg' : 'flat', val));
    tip.appendChild(r);
  };
  tip.textContent = '';
  tip.appendChild(el('div', 't', d.t[i]));
  var kr = el('i', 'kr');
  kr.style.background = RG_COL[d.lc] || RG_COL.f;
  row(kr, 'Realized', d.r[i], d.rc.charAt(i));
  if (d.u[i] !== null) {
    var ku = el('i', 'ku');
    ku.style.background = RG_COL[uc] || RG_COL.f;
    row(ku, 'Unrealized', d.u[i], uc);
  }
  tip.style.left = '0px';
  tip.hidden = false;
  var plot = area.parentNode, padL = area.offsetLeft || 0;
  var padR = (plot && plot.clientWidth) ? Math.max(0, plot.clientWidth - padL - R.width) : 8;
  var tipW = tip.offsetWidth || 160;

  var sc = (plot && plot.closest) ? plot.closest('.rg-sc') : null;
  var V = (sc && sc.getBoundingClientRect) ? sc.getBoundingClientRect() : null;
  if (V && V.width) {
    padL = R.left - V.left;
    padR = V.right - R.right;

    var ys = (sc.classList && sc.classList.contains('ov') && plot.querySelector) ? plot.querySelector('.rg-ys') : null;
    var G = (ys && ys.getBoundingClientRect) ? ys.getBoundingClientRect() : null;
    if (G && G.width && R.width + padR + (R.left - G.right) >= tipW) padL = R.left - G.right;
  }
  var cross = X / 100 * R.width;
  tip.style.left = rgPlace(cross, tipW, R.width, padL, padR) + 'px';

  var centred = !(cross + 12 + tipW <= R.width + padR) && !(cross - 12 - tipW >= -padL);
  var foot = centred && yr < 400;
  tip.style.top = foot ? 'auto' : '0px';
  tip.style.bottom = foot ? '0px' : 'auto';
}
function rgOnPointer(e) {
  var type = e.type, touch = !!e.pointerType && e.pointerType !== 'mouse';
  var t = e.target, plot = (t && t.closest) ? t.closest('.rg-plot') : null;
  if (plot && t.closest('.rg-ys')) plot = null;
  if (type === 'pointercancel') {
    clearTimeout(RG.timer);
    RG.down = null;
    RG.scrub = false;
    RG.x = null;
    rgHide();
    return;
  }
  if (type === 'pointerout') {
    if (!touch && !e.relatedTarget) { rgHide(); RG.x = null; }
    return;
  }
  if (!touch) {
    if (type !== 'pointermove' && type !== 'pointerdown') return;
    if (!plot) { if (RG.area) rgHide(); RG.x = null; return; }
    clearTimeout(RG.timer);
  } else if (type === 'pointerdown') {
    clearTimeout(RG.timer);
    RG.down = plot ? { x: e.clientX, y: e.clientY, plot: plot } : null;
    RG.scrub = false;
    if (!plot && RG.area) { rgHide(); RG.x = null; }
    return;
  } else if (type === 'pointermove') {
    if (!RG.down) return;
    if (!RG.scrub) {
      var dx = Math.abs(e.clientX - RG.down.x), dy = Math.abs(e.clientY - RG.down.y);
      if (dx < 6 || dx <= dy) return;

      var dsc = RG.down.plot.closest ? RG.down.plot.closest('.rg-sc') : null;
      if (dsc && dsc.classList && dsc.classList.contains('ov')) { RG.down = null; return; }
      RG.scrub = true;
    }
    plot = RG.down.plot;
  } else if (type === 'pointerup') {
    if (!RG.down) return;
    plot = RG.down.plot;
    RG.down = null;
    RG.scrub = false;
    clearTimeout(RG.timer);
    RG.timer = setTimeout(function () { rgHide(); RG.x = null; }, 2500);
  } else {
    return;
  }
  var area = (plot && plot.querySelector) ? plot.querySelector('.rg-area') : null;
  if (!area) return;
  RG.x = e.clientX;
  RG.y = e.clientY;
  rgShow(area, e.clientX);
}

var RG_SNAP_PX = 32;

var RG_IN = { at: 0, down: false, here: false };
var RG_USER_MS = 1500;
var RG_HOLD_MS = 15000;
function rgHis() {

  var age = Date.now() - RG_IN.at;
  return (RG_IN.down && age < RG_HOLD_MS) || age <= RG_USER_MS;
}
function rgOnInput(e) {

  var type = e.type, t = e.target;
  if (type === 'pointerup' || type === 'touchend' || type === 'touchcancel' ||
      (type === 'pointercancel' && e.pointerType !== 'touch')) {
    if (RG_IN.down) { RG_IN.down = false; RG_IN.at = Date.now(); }
    return;
  }
  var sc = (t && t.closest) ? t.closest('.rg-sc') : null;
  if (type === 'pointerdown' || type === 'touchstart') {
    RG_IN.here = !!sc;
    if (!sc) { RG_IN.down = false; return; }
    RG_IN.down = true;
  } else if (!sc && !(type === 'keydown' && RG_IN.here && (t === document.body || t === document.documentElement))) {
    return;
  }
  RG_IN.at = Date.now();
}
function rgNote(sc) {

  if (!rgHis()) return;
  var max = sc.scrollWidth - sc.clientWidth;
  if (!(max > 1)) return;
  var snap = Math.max(RG_SNAP_PX, Math.round((sc.clientWidth || 0) * 0.06));
  RG.want = (sc.scrollLeft >= max - snap) ? null : sc.scrollLeft;
  RG_IN.at = Date.now();
}
function rgMarkClip(sc) {

  var card = sc.closest ? sc.closest('.rg') : null;
  if (!card || !card.classList) return;
  var left = sc.scrollLeft || 0, max = sc.scrollWidth - sc.clientWidth;
  card.classList.toggle('cl', left > 1);
  card.classList.toggle('cr', max > 1 && left < max - 1);
}
function rgPut(sc, anyway) {

  var max = sc.scrollWidth - sc.clientWidth, ov = max > 1;
  if (sc.classList) sc.classList.toggle('ov', ov);
  if (ov && (anyway || !rgHis())) {
    var x = (RG.want === null) ? max : Math.min(RG.want, max);
    if (Math.abs((sc.scrollLeft || 0) - x) > 1) sc.scrollLeft = x;
  }
  rgMarkClip(sc);
}
function rgRemark(sc) {

  rgPut(sc, !(sc.classList && sc.classList.contains('ov')));
}
function rgWatch(sc) {

  if (typeof ResizeObserver === 'undefined') return;
  if (!RG.ro) {
    RG.ro = new ResizeObserver(function (ents) {
      for (var k = 0; k < ents.length; k++) rgRemark(ents[k].target);
    });
  }
  RG.observed = RG.observed.filter(function (o) {
    if (o !== sc && o.isConnected === false) { RG.ro.unobserve(o); return false; }
    return true;
  });
  if (RG.observed.indexOf(sc) < 0) { RG.ro.observe(sc); RG.observed.push(sc); }
}
function rgOnResize() {
  clearTimeout(rgOnResize._t);
  rgOnResize._t = setTimeout(function () {
    var scs = document.querySelectorAll ? document.querySelectorAll('.rg-sc') : [];
    for (var k = 0; k < scs.length; k++) rgRemark(scs[k]);
  }, 150);
}
function rgOnNewer(e) {

  var t = e && e.target, card = (t && t.closest) ? t.closest('.rg') : null;
  var sc = (card && card.querySelector) ? card.querySelector('.rg-sc') : null;
  if (!sc) return;
  RG.want = null;
  rgPut(sc, true);
}

var RG_FIT_KEY = 'hs-rg-fit';
var RG_FIT_WORDS = [['Fit all', 'Fit all: the whole timeline on one page'],
  ['Zoom in', 'Zoom in: back to the scrolling view, with each trade marked']];
var RG_FIT_ASK = 'Click here to zoom in';
var rgFit = null, rgFitAsk = false;
function rgFitOn() {
  if (rgFit === null) {
    rgFit = true;
    rgFitAsk = true;
    try {
      var kept = window.localStorage.getItem(RG_FIT_KEY);
      if (kept === '1' || kept === '0') { rgFit = kept === '1'; rgFitAsk = false; }
    } catch (e) { rgFit = true; rgFitAsk = true; }
  }
  return rgFit;
}
function rgAsk(btn) {
  if (!document.createElement) return;
  var ask = document.createElement('span');
  ask.className = 'rg-ask';
  ask.setAttribute('aria-hidden', 'true');
  ask.textContent = RG_FIT_ASK;
  btn.appendChild(ask);
}
function rgFitApply(root) {
  var on = rgFitOn();
  var cards = (root && root.querySelectorAll) ? root.querySelectorAll('.rg') : [];
  for (var k = 0; k < cards.length; k++) {
    var card = cards[k], btn = card.querySelector ? card.querySelector('.rg-fit') : null;
    var fit = on && !!btn;
    if (card.classList) card.classList.toggle('fit', fit);
    if (!btn) continue;
    var w = RG_FIT_WORDS[fit ? 1 : 0];
    btn.textContent = w[0];
    btn.setAttribute('aria-label', w[1]);
    btn.setAttribute('aria-pressed', String(fit));
    if (fit && rgFitAsk) rgAsk(btn);
  }
}
function rgOnFit() {

  rgFit = !rgFitOn();
  rgFitAsk = false;
  try { window.localStorage.setItem(RG_FIT_KEY, rgFit ? '1' : '0'); } catch (e) {   }
  rgFitApply(document);
  var scs = document.querySelectorAll ? document.querySelectorAll('.rg-sc') : [];
  for (var k = 0; k < scs.length; k++) rgPut(scs[k], true);
  rgHide();
}
function rgOnScroll(e) {

  var sc = e.target;
  if (!sc || !sc.classList || !sc.classList.contains('rg-sc')) return;
  rgNote(sc);
  rgMarkClip(sc);
  if (!RG.area || RG.x === null || !sc.contains(RG.area)) return;
  var area = RG.area;
  RG.i = -1;
  rgShow(area, RG.x);
}

function rgSettle(box) {
  var sc = (box && box.querySelector) ? box.querySelector('.rg-sc') : null;
  if (!sc || !sc.classList || !isNum(sc.scrollWidth) || !isNum(sc.clientWidth)) return;
  rgWatch(sc);
  try { rgFitApply(box); } catch (e) {   }
  rgPut(sc, true);
  var fb = box.querySelector('.rg-fit');
  if (fb && typeof fb.addEventListener === 'function') fb.addEventListener('click', rgOnFit);

  var btn = box.querySelector('.rg-new');
  if (btn && typeof btn.addEventListener === 'function') btn.addEventListener('click', rgOnNewer);
}

function rgWire() {
  if (RG.wired || !document.addEventListener) return;
  RG.wired = true;
  ['pointermove', 'pointerdown', 'pointerup', 'pointercancel', 'pointerout'].forEach(function (ev) {
    document.addEventListener(ev, rgOnPointer, { passive: true });
  });
  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('scroll', rgOnScroll, { capture: true, passive: true });
    window.addEventListener('resize', rgOnResize);
    ['pointerdown', 'pointerup', 'pointercancel', 'touchstart', 'touchend', 'touchcancel', 'wheel', 'keydown',
      'focusin'].forEach(function (ev) {
      window.addEventListener(ev, rgOnInput, { capture: true, passive: true });
    });
  }
}

function renderCurve(h, head) {
  var box = document.getElementById('liveCurve');
  if (!box) return;
  var day = head && head.days !== null ? 'day ' + (head.days + 1) : '';
  var pts = h && Array.isArray(h.points) ? h.points.filter(function (p) {
    return p && typeof p.t === 'string' && isNum(p.p);
  }) : [];
  if (pts.length < 3) {

    if (h && typeof h.note === 'string' && h.note.indexOf('collecting') === 0) {
      var cn = Number.isInteger(h.n) && h.n >= 0 ? h.n : 0;
      var wl = document.getElementById('liveWL');
      if (wl) wl.textContent = '';
      box.innerHTML = "<div class='collect' title='" + escAttr(
          'The line shows realized results only, as a percent of money put in: it starts at zero at the reset ' +
          'and moves when a trade closes or a fee, settlement, interest or cash payout posts; an open position ' +
          'counts at what it cost until it closes (its price moves are in Unrealized). A deposit or ' +
          'withdrawal changes the money put in, so it can step the percent.') + "'>" +
        "<div class='wl'>" + escAttr(head ? head.label : 'wins vs losses unread') + "</div>" +
        "Recording since the reset · " + cn + " of 3 points so far.</div>";
      box.hidden = false;
      return;
    }
    return;
  }

  var n = pts.length, i;
  var vals = pts.map(function (p) { return round2(p.p); });

  var gaps = pts.map(function (p) { return isNum(p.u) ? p.u : null; });
  var us = pts.map(function (p, j) { return gaps[j] === null ? null : round2(p.p + p.u); });
  var uKnown = us.filter(function (v) { return v !== null; });

  var drawn = vals.concat(uKnown);
  var sc = niceTicks(Math.min.apply(null, drawn), Math.max.apply(null, drawn));
  var tTop = sc.ticks[sc.ticks.length - 1], tBot = sc.ticks[0];
  var Y = function (v) { return (tTop - v) / (tTop - tBot) * 1000; };
  var ys = vals.map(Y), yus = us.map(function (v) { return v === null ? null : Y(v); }), yz = Y(0);

  var tms = pts.map(function (p) { return utcMs(p.t); });
  var timeMode = tms.every(function (t, j) { return !isNaN(t) && (j === 0 || t >= tms[j - 1]); }) &&
    tms[n - 1] - tms[0] >= RG_MIN_SPAN_MS;
  var spanMs = timeMode ? tms[n - 1] - tms[0] : 0;
  var xs = pts.map(function (p, j) { return timeMode ? (tms[j] - tms[0]) / spanMs * 1000 : j * 1000 / (n - 1); });

  var last = vals[n - 1];
  var lc = last > 0 ? 'w' : last < 0 ? 'l' : 'f';
  var uRuns = runsOf(n, function (j) { return us[j] !== null; });
  var uLastI = -1;
  for (i = n - 1; i >= 0; i--) { if (us[i] !== null) { uLastI = i; break; } }
  var uLast = uLastI >= 0 ? us[uLastI] : null, gapLast = uLastI >= 0 ? gaps[uLastI] : null;
  var ucl = uLast === null || gapLast === 0 ? 'f' : uLast >= 0 ? 'w' : 'l';

  var every = [];
  for (i = 0; i < n; i++) every.push(i);
  var lineD = stepD(every, xs, ys);
  var areaD = lineD + 'V' + f1(yz) + 'H' + f1(xs[0]) + 'Z';
  var hiV = Math.max.apply(null, vals), loV = Math.min.apply(null, vals);
  var stops = rgStop(hiV > 0 ? Y(hiV) : 0, 'win', RG_FILL_EDGE) + rgStop(yz, 'win', RG_FILL_ZERO) +
    rgStop(yz, 'loss', RG_FILL_ZERO) + rgStop(loV < 0 ? Y(loV) : 1000, 'loss', RG_FILL_EDGE);
  var fid = hashId(stops);
  var gridD = sc.ticks.filter(function (t) { return t !== 0; })
    .map(function (t) { return 'M0 ' + f1(Y(t)) + 'H1000'; }).join('');

  var nIv = sc.ticks.length - 1, yLen = 1, yl = '';
  sc.ticks.forEach(function (tk) {
    var lab = axisPct(tk, sc.dp), k = Math.round(tk / sc.step);
    var cls = tk === 0 ? " class='z'" : (nIv >= 4 && k % 2 ? " class='alt'" : '');
    yl += '<span' + cls + " style='top:" + (Y(tk) / 10).toFixed(2) + "%'>" + escAttr(lab) + '</span>';
    yLen = Math.max(yLen, lab.length);
  });

  var groups = {};
  (Array.isArray(h.marks) ? h.marks : []).forEach(function (m) {
    if (!m || typeof m.t !== 'string') return;
    var mt = utcMs(m.t);
    if (isNaN(mt) || (!isNaN(tms[0]) && mt < tms[0])) return;
    var idx = -1;
    for (var k = 0; k < n; k++) { if (!isNaN(tms[k]) && tms[k] >= mt) { idx = k; break; } }
    if (idx < 0) {
      if (isNaN(tms[n - 1]) || mt <= tms[n - 1]) return;
      idx = n - 1;
    }
    (groups[idx] = groups[idx] || []).push(m.r === 'w' || m.r === 'l' || m.r === 'e' ? m.r : 'u');
  });
  var mkHtml = '', mkSigned = false, dotted = [], dotAt = {};
  Object.keys(groups).map(Number).sort(function (a, b) { return a - b; }).forEach(function (idx) {
    var rs = groups[idx], x = xs[idx], yc = ys[idx], cnt = rs.length;
    var run = RG_MARK_STACK_PX * (cnt - 1), fan = (x > 960 && run > RG_PLOT_RIGHT_PX - RG_MARK_STACK_PX) ? -1 : 1;
    dotted.push([x, yc, cnt, fan]);
    dotAt[idx] = { n: cnt, html: '' };
    rs.forEach(function (r, j) {
      var left = (x / 10).toFixed(2) + '%', top = (yc / 10).toFixed(2) + '%';
      if (cnt > 1) left = calcPx(x / 10, fan * RG_MARK_STACK_PX * j);
      var s = "<span class='rg-mk " + r + "' style='left:" + left + ';top:' + top + "'></span>";
      mkHtml += s;
      dotAt[idx].html += s;
      if (r !== 'u') mkSigned = true;
    });
  });

  var rgFan = function (x, cnt) {
    return (x > 960 && RG_MARK_STACK_PX * (cnt - 1) > RG_PLOT_RIGHT_PX - RG_MARK_STACK_PX) ? -1 : 1;
  };
  var rgTriArea = RG_MK_SCROLL_FLOOR_PX - Math.round(RG_XL_CH_PX * yLen + 2) - RG_PLOT_SIDE_PX;
  var rgTriFan = function (x, cnt) {
    var run = RG_MARK_STACK_PX * (cnt - 1);
    if (rgFan(x, cnt) < 0) return -1;
    return (x >= 500 && rgTriArea > 0 &&
            run > (1000 - x) / 1000 * rgTriArea + RG_PLOT_RIGHT_PX - RG_MARK_STACK_PX) ? -1 : 1;
  };
  var bGroups = {}, onDash = {};
  uRuns.forEach(function (run) { run.forEach(function (j) { onDash[j] = true; }); });
  (Array.isArray(h.buys) ? h.buys : []).forEach(function (b) {
    if (!b || typeof b.t !== 'string' || (b.c !== 'b' && b.c !== 's')) return;
    var bt = utcMs(b.t);
    if (isNaN(bt) || (!isNaN(tms[0]) && bt < tms[0])) return;
    var idx = -1, k;
    for (k = 0; k < n; k++) { if (!isNaN(tms[k]) && tms[k] >= bt) { idx = k; break; } }
    if (idx < 0) {
      if (isNaN(tms[n - 1]) || bt <= tms[n - 1]) return;
      idx = n - 1;
    }
    for (k = idx; k < n && !onDash[k]; k++) {   }
    if (k >= n) k = idx;
    (bGroups[k] = bGroups[k] || []).push(b.c);
  });
  var trAt = {}, trHtml = '', trKinds = {}, triGroups = [], RG_ENTRY_SHARE_PX = 9;
  Object.keys(bGroups).map(Number).sort(function (a, b) { return a - b; }).forEach(function (idx) {
    var ds = bGroups[idx], x = xs[idx], cnt = ds.length, offs = [], k;
    var y = (onDash[idx] && yus[idx] !== null) ? yus[idx] : ys[idx];
    var nd = dotAt[idx] ? dotAt[idx].n : 0;
    var shared = nd > 0 && Math.abs(y - ys[idx]) * (RG_MARK_PHONE_PLOT_PX / 1000) < RG_ENTRY_SHARE_PX;
    if (shared) {
      var fanD = rgFan(x, nd), fanAll = rgTriFan(x, nd + cnt);
      for (k = 0; k < cnt; k++) {
        offs.push(fanD < 0 || fanAll > 0 ? fanD * RG_MARK_STACK_PX * (nd + k) : -RG_MARK_STACK_PX * (k + 2));
      }
    } else {
      var fan = rgTriFan(x, cnt);
      for (k = 0; k < cnt; k++) offs.push(fan * RG_MARK_STACK_PX * k);
    }
    var right = 0, leftR = 0;
    offs.forEach(function (o) { if (o > 0) right = Math.max(right, o); if (o < 0) leftR = Math.max(leftR, -o); });
    triGroups.push([x, y, right, leftR]);
    trAt[idx] = '';
    ds.forEach(function (d, j) {
      var left = (cnt === 1 && !shared) ? (x / 10).toFixed(2) + '%' : calcPx(x / 10, offs[j]);
      var s = "<span class='rg-tr " + d + "' style='left:" + left + ';top:' + (y / 10).toFixed(2) + "%'></span>";
      trAt[idx] += s;
      trHtml += s;
      trKinds[d] = true;
    });
  });

  var hasDots = !!mkHtml;
  if (trHtml) {
    var allAt = Object.keys(dotAt).concat(Object.keys(trAt)).map(Number)
      .filter(function (v, j, a) { return a.indexOf(v) === j; }).sort(function (a, b) { return a - b; });
    mkHtml = allAt.map(function (idx) { return (dotAt[idx] ? dotAt[idx].html : '') + (trAt[idx] || ''); }).join('');
  }

  var ywPx = Math.round(RG_XL_CH_PX * yLen + 2);
  var minW = rgMinWidth(dotted, ywPx, triGroups);
  var wideArea = minW ? minW - ywPx - RG_PLOT_SIDE_PX : 0;

  var vlinesD = '', xlHtml = '', vlinesF = '';
  if (timeMode) {
    var xlSet = function (wide, cls2) {
      var labs = [], vl = '';
      var maxN = wide ? Math.max(6, Math.floor(wideArea / RG_XL_WIDE_PX)) : 6;
      var edge = wide ? Math.min(60, RG_XL_EDGE_PX * 1000 / wideArea) : 60;
      axisTicks(tms[0], tms[n - 1], maxN).forEach(function (tk) {
        var gx = (tk[0] - tms[0]) / spanMs * 1000;
        if (gx < -0.5 || gx > 1000.5) return;
        if (gx > 0.5 && gx < 999.5) vl += 'M' + f1(gx) + ' 0V1000';
        labs.push([gx, tk[1], gx < edge ? 'l0' : gx > 1000 - edge ? 'l1' : '']);
      });
      var nar = wide ? xlNarrow(labs, wideArea, true)
        : xlNarrow(labs, RG_XL_NARROW_CARD_PX - RG_XL_FRAME_PX - (RG_XL_CH_PX * yLen + 2));
      var spans = '';
      labs.forEach(function (lb, j) {
        var cls = (lb[2] + (nar.hide[j] ? ' alt' : '')).trim(), left = (lb[0] / 10).toFixed(2) + '%';
        spans += '<span' + (cls ? " class='" + cls + "'" : '') + " style='left:" + left + "'>" + escAttr(lb[1]) +
          '</span>';
        if (nar.twin && nar.twin[0] === j) {
          spans += "<span class='" + (lb[2] + ' ph').trim() + "' style='left:" + left + "'>" + escAttr(nar.twin[1]) +
            '</span>';
        }
      });
    return [vl, spans ? "<div class='rg-xl" + cls2 + "' aria-hidden='true'>" + spans + '</div>' : ''];
    };
    var setA = xlSet(!!minW, '');
    vlinesD = setA[0]; xlHtml = setA[1];
    if (minW) { var setF = xlSet(false, ' f'); vlinesF = setF[0]; xlHtml += setF[1]; }
  }

  var upts = function (run) {
    var out = [], prev = -1;
    run.forEach(function (j) {
      if (prev >= 0 && gaps[j] === gaps[prev] && f1(ys[j]) !== f1(ys[prev])) {
        out.push(f1(xs[j]) + ',' + f1(yus[prev]));
      }
      out.push(f1(xs[j]) + ',' + f1(yus[j]));
      prev = j;
    });
    return out.join(' ');
  };

  var dashed = uRuns.map(function (run) {
    return "<polyline class='u c" + ucl + "' points='" + upts(run) + "' vector-effect='non-scaling-stroke'/>";
  }).join('');

  var evSvg = '', evKeys = [];
  if (timeMode) {
    (Array.isArray(h.events) ? h.events : []).forEach(function (ev) {
      if (!ev || typeof ev.start !== 'string' || typeof ev.end !== 'string' || typeof ev.label !== 'string') return;
      var a = utcMs(ev.start), b = utcMs(ev.end);
      if (isNaN(a) || isNaN(b) || b <= a || b <= tms[0] || a >= tms[n - 1]) return;
      var x0 = Math.max(0, (a - tms[0]) / spanMs * 1000), x1 = Math.min(1000, (b - tms[0]) / spanMs * 1000);
      if (x1 - x0 <= 0) return;
      var label = publicLabel(ev.label);
      evSvg += "<path class='ev' d='M" + f1(x0) + ' 0H' + f1(x1) + 'V1000H' + f1(x0) + "Z' vector-effect='non-scaling-stroke'/>";
      if (evKeys.indexOf(label) < 0) evKeys.push(label);
    });
  }

  var dxSvg = '', dxHtml = '';
  if (timeMode) {
    var dxLanes = [], dxPrev = NaN, dxSide = null;
    var dxPlot = RG_XL_NARROW_CARD_PX - RG_XL_FRAME_PX - (RG_XL_CH_PX * yLen + 2);
    (Array.isArray(h.dx) ? h.dx : []).forEach(function (d) {
      if (!d || typeof d.t !== 'string' || !Number.isInteger(d.n) || d.n < 1) return;
      var at = utcMs(d.t);
      if (isNaN(at) || at < tms[0] || at > tms[n - 1]) return;
      var x = (at - tms[0]) / spanMs * 1000, same = at === dxPrev, text = rgOrdinal(d.n) + ' 2X';
      dxPrev = at;
      if (!same) dxSvg += "<path class='dx' d='M" + f1(x) + " 0V1000' vector-effect='non-scaling-stroke'/>";
      var pl = rgDxPlace(dxLanes, x, text.length, same ? dxSide : null, dxPlot);
      dxSide = pl[1];
      dxHtml += "<span class='rg-dx" + (pl[1] ? ' r' : '') + "' title='" +
        escAttr(rgOrdinal(d.n) + ' doubling · ' + etText(d.t)) + "' style='left:" + (x / 10).toFixed(2) + '%' +
        (pl[0] ? ';top:' + (4 + RG_DX_STEP_PX * pl[0]) + 'px' : '') + "'>" + escAttr(text) + '</span>';
    });
  }

  var svg = "<svg viewBox='0 0 1000 1000' preserveAspectRatio='none' aria-hidden='true' focusable='false'>" +
    "<defs><linearGradient id='" + fid + "' gradientUnits='userSpaceOnUse' x1='0' y1='0' x2='0' y2='1000'>" +
    stops + '</linearGradient></defs>' + evSvg +
    (gridD ? "<path class='g' d='" + gridD + "' vector-effect='non-scaling-stroke'/>" : '') +
    (vlinesD ? "<path class='v' d='" + vlinesD + "' vector-effect='non-scaling-stroke'/>" : '') +
    (vlinesF ? "<path class='v f' d='" + vlinesF + "' vector-effect='non-scaling-stroke'/>" : '') +
    "<path class='a' d='" + areaD + "' fill='url(#" + fid + ")'/>" +
    "<line class='z' x1='0' y1='" + f1(yz) + "' x2='1000' y2='" + f1(yz) + "' vector-effect='non-scaling-stroke'/>" +
    dxSvg + dashed +
    "<path class='r c" + lc + "' d='" + lineD + "' vector-effect='non-scaling-stroke'/>" +
    '</svg>';

  var lineAge = '', lastMs = utcMs(pts[n - 1].t), pubMs = utcMs(h.as_of);
  if (head && isNum(head.asOfMs) && (isNaN(pubMs) || head.asOfMs > pubMs)) pubMs = head.asOfMs;
  if (!isNaN(lastMs) && !isNaN(pubMs) && pubMs - lastMs > 15 * 60 * 1000) lineAge = etText(pts[n - 1].t);

  var keys = (minW ? "<span class='ear'>&#8249; earlier</span>" : '') +
    "<span class='rg-key'><i class='sw c" + lc + "'></i>Realized</span>";
  if (uRuns.length) keys += "<span class='rg-key'><i class='sw u c" + ucl + "'></i>Realized + unrealized</span>";
  if (hasDots) keys += "<span class='rg-key kd'><i class='dt" + (mkSigned ? '' : ' u') + "'></i>Closed trade</span>";

  if (trKinds.b) keys += "<span class='rg-key kd'><i class='tr b'></i>Long / Yes</span>";
  if (trKinds.s) keys += "<span class='rg-key kd'><i class='tr s'></i>Short / No</span>";

  var buysOff = h.buys_withheld === true && !trHtml;
  if (buysOff) keys += "<span class='rg-key nb'><i class='tr nb'></i>Buys not shown</span>";
  evKeys.forEach(function (k) { keys += "<span class='rg-key'><i class='ev'></i>" + escAttr(k) + '</span>'; });
  if (dxSvg) keys += "<span class='rg-key'><i class='dx'></i>Doubled</span>";
  var meta = (day || lineAge) ? "<span class='meta'>" + escAttr(day) + (lineAge ? "<span class='st'>" +
    (day ? ' · ' : '') + 'line as of ' + escAttr(lineAge) + '</span>' : '') + '</span>' : '';
  var newer = minW ? "<button type='button' class='rg-new' aria-label='Show the newest rows'>newer &#8250;</button>" : '';
  var fitBtn = minW ? "<button type='button' class='rg-fit' aria-pressed='false' aria-label='" + RG_FIT_WORDS[0][1] +
    "'>" + RG_FIT_WORDS[0][0] + '</button>' : '';
  var legend = "<div class='rg-legend'>" + keys + "<span class='end'>" + newer + fitBtn + meta +
    "<span class='rg-q' title='" +
    escAttr(noDollar(provenance(h, n) + dashedLineNote(h) + marksNote(h) + (trHtml ? BUYS_NOTE : '') +
      (buysOff ? BUYS_OFF_NOTE : ''))) +
    "'>?</span></span></div>";

  var rTxt = [], uTxt = [], tTxt = [], rc = '', uc = '';
  for (i = 0; i < n; i++) {
    var rt = signedPct(vals[i]), ut = gaps[i] === null ? null : signedPct(gaps[i]);
    rTxt.push(rt);
    rc += rgLetter(rt);
    uTxt.push(ut);
    uc += ut === null ? '-' : rgLetter(ut);
    tTxt.push(etText(pts[i].t));
  }

  box.innerHTML = "<div class='rg' title='' style='--rg-yw:calc(" + yLen + "ch + 2px)'>" +
    "<div class='rg-sc'" + (minW ? " tabindex='0'" : '') + "><div class='rg-in'" +
    (minW ? " style='min-width:" + minW + "px'" : '') + '>' +
    "<div class='rg-plot'><div class='rg-area'>" + svg + mkHtml + dxHtml +
    "<div class='rg-xh' hidden></div><div class='rg-gb' hidden></div>" +
    "<span class='rg-hd' hidden></span><div class='rg-tip' aria-hidden='true' hidden></div>" +
    "</div><div class='rg-ys'><div class='rg-yl' aria-hidden='true'>" + yl + '</div></div></div>' +
    xlHtml + '</div></div>' + legend + '</div>';
  RG.data = { x: xs.map(Math.round), yr: ys.map(Math.round),
    yu: yus.map(function (v) { return v === null ? null : Math.round(v); }),
    t: tTxt, r: rTxt, u: uTxt, rc: rc, uc: uc, lc: lc };
  RG.area = null;
  RG.i = -1;
  try { rgWire(); } catch (e) {   }
  box.hidden = false;

  try { rgSettle(box); } catch (e) {   }
}

(function () {
  var el = document.getElementById('live');
  if (!el) return;
  function grab(u) {
    return fetch(u + '?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { return r && r.ok ? r.json() : null; })
      .catch(function () { return null; });
  }
  Promise.all([grab('/status.json'), grab('/history.json')]).then(function (got) {
    var head = null;
    try { head = renderBanner(el, got[0]); } catch (e) { head = null; }
    try { renderCurve(got[1], head); } catch (e) {   }
  });
})();
