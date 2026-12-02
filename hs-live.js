// The live banner and its curve. Read from two static JSON files the founder's machine pushes outward on a
// timer — no API, no inbound path to the trading machine. Three deliberate behaviours:
//   1. ANY failure (missing file, bad JSON, missing number) leaves the banner hidden. A number this
//      page cannot verify is a number it does not show.
//   2. Older than about 90 minutes -> the figure says "as of <time>" on its face; older than 6 hours ->
//      the whole banner is also dimmed. A stale figure wearing a fresh face is the one dishonest thing a
//      live badge can do.
//   3. Losses render exactly like gains. There is no branch here that hides a negative.
//
// PERCENTS ONLY (owner 2026-10-11 ~7:50 PM ET: "the web graph never show dollar amount. on %'s", reversing
// his ~11:55 AM "do the website in dollars too"; then "other than that, two should look and function the
// same"). This page NEVER prints a dollar amount: it reads realized_pct / unrealized_pct / return_pct from
// status.json and p / u (and each mark's t / r) from history.json, and it does not read realized_usd,
// unrealized_usd, d, ud, lo_d,
// hi_d, ud_last or scale even if a feed carries them (the publisher's PUBLISH_DOLLARS switch is off; this is
// the second, page-side guard). No feed string is put on the page or in a hover: every word here is the
// page's own. Everything else is the Bridge's Home graph (home.py::_return_graph) with each dollar figure
// replaced by its percent of money put in: the same header, the same axes, the same two lines, the same
// dots and legend line (since 2026-10-14, owner ~1:40 AM ET: "public can have it. %'s only", then "make it
// look right on the page": the Bridge's 10/13 redesign, in the site's own type and rules). A mark's r is the
// sign of that close's result and nothing more; no symbol, size or amount of any trade reaches this page.

// Python's round(a, 2) for a >= 0, as an integer count of hundredths. toFixed rounds the exact binary value
// as Python does, except on an EXACT tie (a * 8 an odd integer, e.g. 0.125), where Python keeps the even
// hundredth and toFixed the larger one, so that one case is settled here.
function pyRound2(a) {
  if (Number.isInteger(a * 8) && (a * 8) % 2 === 1) {
    var c = Math.floor(a * 100);
    return c % 2 ? c + 1 : c;
  }
  return Math.round(Number(a.toFixed(2)) * 100);
}
// round(v, 2) + 0.0, as the Bridge rounds a stacked value (no -0).
function round2(v) {
  var c = pyRound2(Math.abs(v));
  return c === 0 ? 0 : (v < 0 ? -c : c) / 100;
}
function isNum(v) { return typeof v === 'number' && isFinite(v); }
// A signed percent exactly as the Bridge prints one (handspike.webui.money_fmt.signed_pct_from_percent(v, 2)):
// '+2.28%' / '-1.61%' / '0.00%'. The ASCII hyphen-minus, never U+2212 (the house glyph law: what a reader
// copies must match the logs); always two decimals; the sign decided from the ROUNDED value, so a residual
// that prints 0.00% is never '+0.00%' or '-0.00%'. '' for a non-number.
function signedPct(v) {
  if (!isNum(v)) return '';
  var c = pyRound2(Math.abs(v));
  var sign = c === 0 ? '' : v < 0 ? '-' : '+';
  var r = c % 100;
  return sign + Math.floor(c / 100) + '.' + (r < 10 ? '0' : '') + r + '%';
}
// The house colour of a formatted figure, decided from what the reader sees (its sign), never the raw
// float: '+' -> up (win-green), '-' -> down (loss-red), '0.00%' -> neutral.
function signClass(txt) {
  return txt.charAt(0) === '+' ? 'up' : txt.charAt(0) === '-' ? 'down' : '';
}
// Python's f"{a:.0f}" for a >= 0 (round half to even on an exact tie: 62.5 -> 62, 37.5 -> 38).
function pyRound0(a) {
  if (Number.isInteger(a * 2) && (a * 2) % 2 === 1) {
    var f = Math.floor(a);
    return f % 2 ? f + 1 : f;
  }
  return Number(a.toFixed(0));
}
// The header's words, as the Bridge's _win_loss_label: "2 wins · 1 loss · 67%", "—%" before any trade has
// closed (never a made-up 0%), "wins vs losses unread" when the feed does not carry the record (the
// publisher leaves the record out exactly when the box could not read it).
function winLossLabel(d) {
  if (!d || typeof d.wins !== 'number' || typeof d.losses !== 'number') return 'wins vs losses unread';
  var w = d.wins, l = d.losses;
  return w + ' win' + (w === 1 ? '' : 's') + ' · ' + l + ' loss' + (l === 1 ? '' : 'es') + ' · ' +
    (isNum(d.win_pct) && d.win_pct >= 0 ? pyRound0(d.win_pct) + '%' : '—%');
}
// A stored stamp as milliseconds. A NAIVE value (history.json's point times) is UTC by house rule, so it
// gets its 'Z' before parsing; without it Date.parse would read it as the VIEWER's local time. Only an ISO
// date WITH a clock is an instant: a date alone is NaN (the Bridge's etfmt.parse_utc refuses one too;
// Date.parse would make it a midnight nobody recorded).
function utcMs(v) {
  if (typeof v !== 'string' || !v) return NaN;
  var m = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?)(Z|z|[+-]\d{2}:?\d{2})?$/.exec(v.trim());
  if (!m) return NaN;
  var z = !m[3] || m[3] === 'z' ? 'Z' : m[3].length === 5 ? m[3].slice(0, 3) + ':' + m[3].slice(3) : m[3];
  return Date.parse(m[1] + 'T' + m[2].replace(/(\.\d{3})\d+$/, '$1') + z);
}
// 'Oct 11 · 7:48 PM ET', as the Bridge's etfmt.when_et(v, zone=True): Eastern, 12-hour, the zone word zoneWord's
// (the Bridge's zone_label): "ET", except inside the November fall-back hour, where two instants an hour apart read
// the same wall time and each carries its own ('Nov 1 · 1:30 AM EDT', then 'Nov 1 · 1:30 AM EST'). '' when the stamp
// will not parse or the browser has no time-zone data (withhold rather than approximate).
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
// The last guard on every hover this page writes: anything carrying a '$' is dropped, never shown.
function noDollar(s) { return /\$/.test(s) ? '' : s; }

// THE HEADER: the realized figure since the reset, as the Bridge's graph header prints it, in percent.
// Returns what the curve below needs from status.json (day N, the record), or null when nothing is shown.
function renderBanner(el, d) {
  // REALIZED P&L, AS THE BRIDGE SHOWS IT (owner 2026-10-07 "make the web match"): the headline is
  // realized since the reset. A feed without it shows nothing; the all-in figure is never shown under
  // the realized name.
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
  // The realized figure, coloured as the Bridge colours it since its 10/13 redesign (home.py: the house
  // money_fmt.pnl_color of the figure as printed: win-green above zero, loss-red below, dim at exactly
  // 0.00%, never a green zero, like the solid line it heads), and, once the file is older than the hourly
  // publish allows, " · as of <time>" in the same span, on the FACE (a phone cannot hover).
  var pe = document.getElementById('livePct');
  var asOf = ageH !== null && ageH > 1.5 ? etText(d.as_of) : '';
  var pTxt = signedPct(pct);
  pe.textContent = pTxt + (asOf ? ' · as of ' + asOf : '');
  pe.className = 'pct' + (signClass(pTxt) ? ' ' + signClass(pTxt) : '');
  // WINS VS LOSSES AND THEN THE %, on the header's left (owner 2026-10-07, "both").
  var label = winLossLabel(d);
  var wl = document.getElementById('liveWL');
  if (wl) wl.textContent = label;
  // THE UNREALIZED FIGURE AFTER A DOT (owner 2026-10-10 ~11:30 AM ET: "the website does not have the
  // unrealized stuff"): the open positions' move since the reset as a percent of the same money put in,
  // read by the publisher off the SAME split as the realized figure, inside a thin rectangle in its own
  // sign's colour (neutral at zero) with the word "unrealized". Absent from the feed -> absent here: rule 1.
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
  // The context that keeps the figure honest — the basis, the age, the not-indicative warning — lives in
  // the footer disclaimer (which names this figure explicitly) and on hover here.
  el.setAttribute('title', noDollar(
    'realized P&L on money put in since the reset (closed trades, fees and settlements; an open position ' +
    'counts when it closes; deposits are capital, never gain)' +
    (isNum(d.return_pct) ? ' · open positions included: ' + signedPct(d.return_pct) : '') +
    (isNum(upct) ? ' · unrealized: the open positions’ move since the reset, on the same money put in' : '') +
    (when ? ' · ' + when : '') + ' · historical and unaudited, not indicative of future results'));
  el.classList.add('on');
  // "DAY N" IS THE HOUSE CONVENTION, ON EVERY SURFACE: days_elapsed + 1, as the Bridge renders it. It is how
  // long the CURRENT measurement has run (since the reset), NOT how long Sovereign has been live — do not
  // relabel it "N days active". It prints on the graph's legend line, as on the Bridge.
  return { days: Number.isInteger(d.days_elapsed) && d.days_elapsed >= 0 ? d.days_elapsed : null, label: label,
           asOfMs: utcMs(d.as_of) };
}

// THE "?" ON THE LEGEND LINE (its title, and nothing on the face), as the Bridge's _curve_provenance +
// _DASHED_LINE_NOTE + _marks_note, in percent.
// Which points were watched happening and which were not; "every one recorded live" is said out loud, because
// "no reconstructed points" and "nobody checked" are different claims and silence reads as the second one.
function provenance(h, n) {
  var recon = isNum(h.n_rebuilt) ? h.n_rebuilt : 0;
  var withheld = isNum(h.n_withheld) ? h.n_withheld : 0;
  var head = '';
  // REALIZED ONLY (owner, 2026-09-30, "Graph only"): say what the line leaves out, first. Said only when the
  // feed says so (`kind` with its `kind_note`): an older file is never labelled as something it is not.
  if (h.kind === 'realized' && typeof h.kind_note === 'string') {
    head = 'Realized results since the reset: closed trades, fees, settlements, interest and distributions ' +
      'taken as cash; the realized figure above is the same measure. Each point is measured from cash and ' +
      'what the open positions COST, never from their prices, so a price move between two venue reads never ' +
      'moves it (it lands in Unrealized); an open position counts at what it cost until it closes. ';
  }
  // A point skipped because it is KNOWN WRONG is said out loud, never silently. (Its reason stays on the
  // box: the Bridge's free text can name amounts.)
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
// The dashed line's sentence, the Bridge's _DASHED_LINE_NOTE in PERCENT, and honest about it: in dollars a
// deposit or withdrawal never steps the lines; in percent it CAN, because it changes the base the percent is
// taken on.
var DASHED_LINE_NOTE = ' The dashed line is the headline return on money put in since the reset (realized ' +
  'plus the open positions\' move); its gap above the solid realized line is the unrealized percent in the ' +
  'rectangle, from the same recorded rows; a row without it is a gap, never a bridged slope. Each line is ' +
  'coloured by where it ends.';
// ONE BASE (2026-10-11 ~8:40 PM ET): since the publisher sends `pct_of: "today"`, every point is a percent of
// TODAY's money put in, the Bridge's dollar curve scaled by one constant, so a deposit or withdrawal never
// steps the lines. An older feed (per-row percents) says that it can.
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
// The buys' sentence (2026-11-21), on the "?" only when a triangle is drawn: the Bridge's _ENTRY_MARKS_NOTE in short,
// with no venue named (this page names none).
var BUYS_NOTE = ' Triangles are buys since the reset, on the dashed line where it first counts them: blue pointing ' +
  'up a buy or a YES bought, yellow pointing down a short or a NO bought.';
// ...and when the Bridge withheld them (history.json buys_withheld, 2026-11-21): said, never an empty layer
var BUYS_OFF_NOTE = ' Buys are not marked right now: the Bridge is withholding them until its read is whole.';

// ================================================================================================================
// THE ERA CURVE, drawn from /history.json — the SAME recorded series the Bridge plots, so the public shape and the
// operator's shape cannot diverge. Since 2026-10-14 (owner ~1:40 AM ET: "public can have it. %'s only", then "make
// it look right on the page") it is the Bridge's REDESIGNED Home graph (home.py::_return_graph, 10/13) in percent.
// Three rules carried over verbatim from the Bridge, because they are what make a return curve honest rather than
// decorative:
//   1. ZERO IS FORCED INTO THE BAND AND DRAWN. A curve auto-scaled to its own min/max can put a book that never
//      once broke even at the top of the frame and read as a rally. The y axis is round percents and 0% is always
//      one of its labelled ticks, in the bright ink.
//   2. Coloured by where it ENDS, not by its slope — a rising line still under water is not good news. Each of the
//      two lines (realized solid, realized + unrealized dashed) by where IT ends; the realized line is dim at
//      exactly 0.00%, never a green zero.
//   3. Any failure leaves it hidden. The banner is still complete without it.
// The series is RECORDED, never reconstructed: fewer than three points is said plainly ("Recording since the
// reset"), never drawn as a two-point "trend"; a series the box withheld is not drawn at all.
//
// THE LOOK, as the Bridge draws it: ONE svg in a 0..1000 x 0..1000 space, stretched to the plot, holds the strokes
// and the wash only (every stroke non-scaling); the axis labels, the closed-trade dots and the readout are HTML laid
// over the same box in percent, so nothing round or textual is ever stretched. x is TIME, first to last drawn row,
// with Eastern labels (axisTicks, the Bridge's etfmt.axis_ticks); the row index, with no labels, when the rows'
// times cannot make an axis. The realized line is a STEP line: a recorded value holds until the next recorded row,
// and no slope is drawn that the money did not make. The wash between the line and 0% is green above 0% and red
// below. A small dot sits where each position closed, green a win and red a loss by the sign of its result (the
// feed's r), a hollow ring when the feed does not say; on this page a dot is a mark ONLY, no trade details and no
// click-through (owner 2026-10-09 ~11:30 PM ET: "on the website just put a mark but no info or click thru"). No
// range caption (the Bridge dropped it 10/13): the labelled axis replaces it; "day N" and a stale line's "line as
// of" sit on the legend line, the provenance behind its "?". The readout under a finger or the mouse prints a row's
// time and its two percents, and nothing about any trade.
// ================================================================================================================

// A drawn span shorter than this is not a time axis (rows written seconds apart): the x is the row index instead.
var RG_MIN_SPAN_MS = 120000;
// A y range under this many percent is padded evenly around its middle to it, 0% kept in it (the Bridge pads a
// dollar range to $1, about a tenth of a percent of the money put in).
var RG_MIN_RANGE = 0.1;
var RG_LADDER = [1, 2, 2.5, 5];
// The wash's opacity at the realized line's furthest point from 0% on each side, and AT 0% (the Bridge's).
var RG_FILL_EDGE = '.22', RG_FILL_ZERO = '.04';
// Two closed-trade dots need this many px between centres IN 2D, measured at the PHONE plot's height (280 px less its
// 8 px insets: the shortest, so the closest the dots ever sit vertically); when the card cannot give it, the plot is
// widened to scroll sideways (rgMinWidth, the Bridge's _graph_min_width).
var RG_MARK_GAP_PX = 14, RG_MARK_PHONE_PLOT_PX = 264;
// THE CASCADE (owner 2026-10-20 ~11:35 AM ET "if they have to stack have them over lap the one before it by half and so
// on"; the Bridge's _MARK_STACK_PX / _PLOT_SIDES_PX): half a 9 px dot, and the plot's side insets (10 px after the y
// gutter and the 8 px right inset) for the width maths, and the RIGHT inset alone for the fan's turn at the right
// edge: the area clips there (.rg-area right:8px under .rg-in overflow:clip), so a run that would pass it turns left
// and the newest closes stay whole (review 2026-10-29; the Bridge's _mark_layout still turns at 18 and clips).
var RG_MARK_STACK_PX = 4.5, RG_PLOT_SIDE_PX = 18, RG_PLOT_RIGHT_PX = 8;
// THE WIDENED PLOT (the Bridge's _MK_MAX_PLOT_PX / _MK_SCROLL_FLOOR_PX): never wider than this, and never widened at
// all unless the dots need more than the narrowest card's own inner width (a 272 px card less its border and padding);
// its x axis is ticked about one label per RG_XL_WIDE_PX, an end label aligned inward within RG_XL_EDGE_PX of an edge.
var RG_MK_MAX_PLOT_PX = 3200, RG_MK_SCROLL_FLOOR_PX = 244, RG_XL_WIDE_PX = 90, RG_XL_EDGE_PX = 48;
// THE PHONE X LABELS, laid out for the narrowest card this page must fit: a 320 px screen less the .shell's 1.5rem
// gutters is a 272 px card; its 1px border and .8rem padding a side, the 10 px after the y gutter and the 8 px right
// inset take 46 px of that, and the y gutter more. A label is as wide as its characters at 6.6 px (the widest mono
// face of the stack at the axis' .68rem) and stays 8 px clear of the next one; a wider screen shows the same labels
// with more room between them.
var RG_XL_NARROW_CARD_PX = 272, RG_XL_FRAME_PX = 46, RG_XL_CH_PX = 6.6, RG_XL_GAP_PX = 8;
var RG_MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// The Eastern wall clock of an instant, {y, mo, day, h, mi, tz}, through the IANA zone (DST by date); null when the
// browser has no time-zone data (an unconverted time is never labelled Eastern).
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
// The zone word, as the Bridge's etfmt.zone_label: "ET", except on a wall time the November fall-back hour makes
// ambiguous (two instants an hour apart both read it), which carries its own EDT / EST so the two stay apart.
function zoneWord(ms) {
  var p = etParts(ms);
  if (!p) return '';
  function same(q) { return !!q && q.y === p.y && q.mo === p.mo && q.day === p.day && q.h === p.h && q.mi === p.mi; }
  return (same(etParts(ms - 3600000)) || same(etParts(ms + 3600000))) && /^E[DS]T$/.test(p.tz) ? p.tz : 'ET';
}
// "3 PM", "12 PM", "9:05 AM": the Eastern clock, 12-hour, no leading zero.
function clockText(p, withMin) {
  return (p.h % 12 || 12) + (withMin ? ':' + (p.mi < 10 ? '0' : '') + p.mi : '') + ' ' + (p.h < 12 ? 'AM' : 'PM');
}
// THE TIME AXIS, the Bridge's etfmt.axis_ticks: [[instant ms, label]] strictly inside (a, b], every label Eastern
// and 12-hour. A span of 30 h or less: whole ET hours every 1, 2, 3, 4, 6 or 12 h, the smallest step giving at most
// maxN - 1 ticks, a midnight labelled with its date ("Oct 13"), any other hour with its clock ("3 PM"), the LAST
// clock carrying the zone ("6 PM ET"); up to 72 h: every 12 h the same way; longer: ET midnights, every k-th day so
// at most maxN remain ("Oct 8"); no whole hour inside a short span: its two ends ("9:05 AM", "9:45 AM ET"). The walk
// is over UTC hours read through the zone, so a DST change never doubles or drops a tick. [] when either end is not
// a number, the span is not positive, or the browser has no time-zone data. A caller asking for MORE than the card's
// six (maxN > 6: a plot widened to scroll sideways) gets the 1-12 h ladder on ANY span when one of its steps keeps at
// most maxN - 1 ticks (midnights still dates, the last clock still zoned), and the bands above only past it.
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
        if (spanH > 30 && spanH / steps[s] - 2 > cap - 1) continue;   // plainly too many: no walk
        got = hours(steps[s]);
        if (!got) return [];
        if (got.length <= cap - 1) break;
      }
      if (spanH > 30 && got.length > cap - 1) got = [];               // no whole-hour step fits: the bands below
    }
    if (!got.length && spanH > 30 && spanH <= 72) {
      got = hours(12);
      if (!got) return [];
    } else if (!got.length && spanH > 72) {
      var p0 = at(a), mids = [];
      for (var k = 1; k < 5000; k++) {
        var dd = new Date(Date.UTC(p0.y, p0.mo - 1, p0.day + k));
        var y = dd.getUTCFullYear(), mo = dd.getUTCMonth() + 1, d = dd.getUTCDate(), mu = null;
        for (var off = 3; off <= 6 && mu === null; off++) {     // an ET midnight is 04:00Z (EDT) or 05:00Z (EST)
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

// THE Y SCALE, the Bridge's _nice_ticks in percent: {step, dp, ticks} over the lowest and highest values drawn
// (both lines), 0% ALWAYS a tick. The step is the SMALLEST of 1, 2, 2.5 and 5 times a power of ten (from 0.01%, and
// never one that would print three decimals) that covers the range in at most five intervals; the domain drawn is
// [first tick, last tick], so every gridline is a round figure. -3.15 .. +2.14 -> step 2: -4% .. +4%.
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
// A y-axis label: "+2%", "-4%", "0%" on a whole step; "+0.5%", "0.0%", "-0.25%" on a finer one (as many decimals as
// the step, so the column reads evenly). The ASCII hyphen-minus, a "+" on a gain, no sign on zero.
function axisPct(v, dp) {
  var q = Math.round(Math.abs(v) * Math.pow(10, dp));
  return (q === 0 ? '' : v < 0 ? '-' : '+') + (q / Math.pow(10, dp)).toFixed(dp) + '%';
}

// An x label's kind, read off axisTicks' own text: "d" a date ("Oct 13"), "z" a clock that carries a zone word
// ("6 PM ET", the fall-back night's "1 AM EDT"), "c" a bare clock ("6 PM").
function xlKind(lab) {
  if (lab.indexOf(' AM') < 0 && lab.indexOf(' PM') < 0) return 'd';
  return /\s[AP]M$/.test(lab) ? 'c' : 'z';
}
// THE X LABELS A NARROW CARD SHOWS, the Bridge's _xl_narrow: chosen by KIND, never by position. labs is
// [[gx, label, align]] in axis order (gx in the plot's 0..1000 space, align "l0" / "l1" / ""), laid out plotPx
// wide. ALL DATES: every other one from five, and never one that would crowd the date kept before it. ANY CLOCK:
// every date (a clock is read against the date before it); then ONE clock carrying the zone, the rightmost zoned
// label that fits, else the rightmost bare clock that fits WITH the zone word, drawn on the phone only (its "twin");
// then bare clocks left of it, every other one from it first. A clock comes no nearer than 8 px to any kept label,
// from five labels at most half (rounded up) are kept, and when no clock can carry the zone none is shown: the
// dates alone, never a clock without its zone. Returns {hide: {index: true}, twin: [index, label] or null}.
// `wide` (the Bridge's _xl_narrow(wide=True)): the labels of a plot rgMinWidth widened, ticked for that width (one
// per RG_XL_WIDE_PX or more apart): the every-other and at-most-half counts are dropped, only the gap and overlap rules
// stay, so a scrolled phone view keeps a label every ~100 px instead of dates alone across half the plot.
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
    if (clash) { everyDate = false; continue; }      // it would overlap the date before it: no clock below either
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

// A coordinate in the plot's 0..1000 space, one decimal ("-0.0" written "0.0").
function f1(v) {
  var s = v.toFixed(1);
  return s === '-0.0' ? '0.0' : s;
}
// "calc(23.40% + 14px)": a CSS position px pixels off a percent.
function calcPx(pct, px) {
  return 'calc(' + pct.toFixed(2) + '% ' + (px >= 0 ? '+ ' + px : '- ' + (-px)) + 'px)';
}
// The runs of consecutive drawable rows (ok(i)), each at least two long: a run of one draws nothing. The dashed line
// breaks wherever a row has no unrealized figure: a gap stays a gap, never a slope.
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
// The realized line as a STEP-AFTER path: "M x0 y0", then "H xi V yi" only where the drawn y changes, then a final
// "H x_last". A recorded value holds until the next recorded row; nothing diagonal is ever drawn.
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
// THE PLOT'S MIN WIDTH IN PX, or null (the Bridge's _graph_min_width; owner 2026-10-15: "double the height of the
// graph so the green and red dots are easier to see. make it horizontally scrollable if need be"). dotted is
// [[x, y, count, fan]] per drawn point that carries closed-trade dots (fan +1 rightwards, -1 leftwards at the right
// edge). Any two dots need RG_MARK_GAP_PX between centres IN 2D at the PHONE plot's height: two on levels that far
// apart need no width at all, nearer ones only the sideways rest of it (sqrt(14² - dy²)), more when a cascade reaches
// toward the other (a cascade's dots sit half a dot apart in px, whatever the width). The pair that needs most sets
// the area's width (its px over its share of the plot), plus the insets and the y gutter (yw, in px). Every pair
// counts, not only x neighbours, scanned only as far as a pair could still need more; two points at one x never part
// at any width and are skipped. Capped at RG_MK_MAX_PLOT_PX; null at or under RG_MK_SCROLL_FLOOR_PX (it could not
// scroll any card) or without two dotted points. Never throws.
// THE BUY TRIANGLES KEEP THEIR ROOM TOO (2026-11-21, the Bridge's _graph_min_width `tri`): tri is [[x, y, right reach
// px, left reach px]] per point that carries triangles, each a glyph like a dot, held apart from every other group by
// the same 14 px in 2D; no tri (or an empty one) leaves the width exactly what the dots alone set.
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
        if ((rightA + maxLeft + gapPx) * 1000 / gap <= need) break;    // every pair further right needs less
        var dy = Math.max(0, groups[b][1] - hiA, loA - groups[b][2]);
        if (dy >= gapPx) continue;                                       // a level apart: no width needed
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
// AN EVENT BAND'S PUBLIC LABEL: the feed's words less any venue name (this page names no venue, owner 2026-10-11 /
// 10-29: percents only, no venue names), separators tidied; a label left empty, or one carrying a '$', is "event".
function publicLabel(s) {
  var t = noDollar(String(s == null ? '' : s))
    .replace(/\b(alpaca|coinbase|cfm|e[\s*\-]?trade|kalshi)(['\u2019]s)?\b/gi, ' ')
    .replace(/\s+/g, ' ').replace(/^[\s·:,\-–—]+|[\s·:,\-–—]+$/g, '').trim();
  return t || 'event';
}
// The wash's gradient id: a short hash of its own stops, so two different washes on one document can never borrow
// each other's gradient (an svg id is document-wide) and the same wash always draws the same markup.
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
// The readout's colour letter for a figure, from its sign AS PRINTED: p (gain), n (loss), f (0.00%).
function rgLetter(txt) {
  var c = signClass(txt);
  return c === 'up' ? 'p' : c === 'down' ? 'n' : 'f';
}

// ---- THE READOUT (the Bridge's shim.js wireReturnGraph, in percent) ------------------------------------------
// DISPLAY ONLY. On a mouse move, a sideways touch drag or a tap: a crosshair at the nearest recorded row, a dot on the
// realized line there, a bar the height of the unrealized gap, and a tip naming the row's time (Eastern, 12-hour),
// its realized percent and its unrealized percent (when the row has one). Every word and figure in it was formatted
// by renderCurve with this page's own formatters, and it is written ONLY through textContent, never as markup. No
// trade rows and no symbols: the feed carries none. MOUSE paints on move and hides when it leaves the plot (or the
// window). TOUCH paints on a sideways drag or a tap, never on pointerdown, so a vertical scroll that starts on the
// graph paints nothing (the browser takes the gesture and sends pointercancel); the tip goes 2.5 s after the finger
// lifts. Wired ONCE, on the document.
// THE SIDEWAYS SCROLL (the Bridge's, 2026-10-15/16): when rgMinWidth makes the plot wider than its card, .rg-sc
// scrolls it under the sticky y gutter. A scroller that overflows is marked .ov (a sideways touch drag there is the
// browser's pan, never a scrub; a tap still reads out), opened at the NEWEST end on its first paint, and put back
// where the reader wants it after a resize: the newest end unless HE scrolled back in this page session (rgNote,
// inside his own gesture only, so a browser reset is never taken for his choice; a nudge within RG_SNAP_PX of the
// end is not a choice to stop short of the newest rows). Scrolled off the oldest end the card is marked .cl (a fade
// beside the gutter, the legend's "‹ earlier"); off the newest end .cr (a right-edge fade). The tip stays inside what
// the scroller shows, right of the sticky gutter when it fits there; the plot sliding under a resting mouse re-reads.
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
// Right of the crosshair if the tip fits inside the card, else left of it, else centred on it; every answer clamped
// to the card's edges (on a plot wider than its card, the edges of what the scroller shows): it never crosses them,
// so it never leaves a phone's screen, and a row that snapped just outside the view still puts its tip inside it.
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
  if (RG.area === area && RG.i === i && !tip.hidden) return;        // nothing new to paint
  RG.area = area;
  RG.i = i;
  var X = d.x[i] / 10, yr = d.yr[i], yu = d.yu[i], uc = d.uc.charAt(i);
  xh.style.left = X + '%';
  xh.hidden = false;
  hd.style.left = X + '%';
  hd.style.top = (yr / 10) + '%';
  hd.hidden = false;
  if (yu !== null && yu !== yr) {             // the bar IS the unrealized percent the tip prints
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
  kr.style.background = RG_COL[d.lc] || RG_COL.f;        // the realized LINE's own colour
  row(kr, 'Realized', d.r[i], d.rc.charAt(i));
  if (d.u[i] !== null) {
    var ku = el('i', 'ku');
    ku.style.background = RG_COL[uc] || RG_COL.f;
    row(ku, 'Unrealized', d.u[i], uc);
  }
  tip.style.left = '0px';                      // measure at its natural width, then place it
  tip.hidden = false;
  var plot = area.parentNode, padL = area.offsetLeft || 0;
  var padR = (plot && plot.clientWidth) ? Math.max(0, plot.clientWidth - padL - R.width) : 8;
  var tipW = tip.offsetWidth || 160;
  // a plot wider than its card: inside what the scroller SHOWS, not the whole plot (rects: scroll-safe)...
  var sc = (plot && plot.closest) ? plot.closest('.rg-sc') : null;
  var V = (sc && sc.getBoundingClientRect) ? sc.getBoundingClientRect() : null;
  if (V && V.width) {
    padL = R.left - V.left;
    padR = V.right - R.right;
    // ...and on a scrolled plot (.ov) right of the sticky y gutter, never over its labels, whenever the tip still fits
    // beside it; a phone card too narrow for that keeps the tip inside the card
    var ys = (sc.classList && sc.classList.contains('ov') && plot.querySelector) ? plot.querySelector('.rg-ys') : null;
    var G = (ys && ys.getBoundingClientRect) ? ys.getBoundingClientRect() : null;
    if (G && G.width && R.width + padR + (R.left - G.right) >= tipW) padL = R.left - G.right;
  }
  var cross = X / 100 * R.width;
  tip.style.left = rgPlace(cross, tipW, R.width, padL, padR) + 'px';
  // placed over the crosshair (neither side had room) on a row in the plot's top band, the tip would cover the
  // very point it reads: it sits at the plot's foot instead; otherwise at its head, as always (reset every paint)
  var centred = !(cross + 12 + tipW <= R.width + padR) && !(cross - 12 - tipW >= -padL);
  var foot = centred && yr < 400;
  tip.style.top = foot ? 'auto' : '0px';
  tip.style.bottom = foot ? '0px' : 'auto';
}
function rgOnPointer(e) {
  var type = e.type, touch = !!e.pointerType && e.pointerType !== 'mouse';
  var t = e.target, plot = (t && t.closest) ? t.closest('.rg-plot') : null;
  if (plot && t.closest('.rg-ys')) plot = null;   // the sticky y gutter: a row under it has no anchor to show
  if (type === 'pointercancel') {              // the page took the gesture (a scroll): nothing stays painted
    clearTimeout(RG.timer);
    RG.down = null;
    RG.scrub = false;
    RG.x = null;
    rgHide();
    return;
  }
  if (type === 'pointerout') {
    if (!touch && !e.relatedTarget) { rgHide(); RG.x = null; }   // the mouse left the window
    return;
  }
  if (!touch) {
    if (type !== 'pointermove' && type !== 'pointerdown') return;
    if (!plot) { if (RG.area) rgHide(); RG.x = null; return; }
    clearTimeout(RG.timer);
  } else if (type === 'pointerdown') {         // touch: remember where it started; paint nothing yet
    clearTimeout(RG.timer);
    RG.down = plot ? { x: e.clientX, y: e.clientY, plot: plot } : null;
    RG.scrub = false;
    if (!plot && RG.area) { rgHide(); RG.x = null; }
    return;
  } else if (type === 'pointermove') {
    if (!RG.down) return;
    if (!RG.scrub) {
      var dx = Math.abs(e.clientX - RG.down.x), dy = Math.abs(e.clientY - RG.down.y);
      if (dx < 6 || dx <= dy) return;          // not (yet) a sideways drag: it is the page's
      // a plot whose scroller overflows (.ov): the sideways drag is the browser's pan, never a scrub
      var dsc = RG.down.plot.closest ? RG.down.plot.closest('.rg-sc') : null;
      if (dsc && dsc.classList && dsc.classList.contains('ov')) { RG.down = null; return; }
      RG.scrub = true;
    }
    plot = RG.down.plot;
  } else if (type === 'pointerup') {
    if (!RG.down) return;
    plot = RG.down.plot;                       // a tap shows at its x; a drag ends where it lifted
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
// HIS INTENT snaps to "the newest end" within this many px of it (or 6% of the card, if wider): a trackpad drift or a
// diagonal swipe of a few px must never pin him short of the end for the whole page session.
var RG_SNAP_PX = 32;
// his last input on the graph's scroller (ms), a press held on one, and whether his last press anywhere was on one
var RG_IN = { at: 0, down: false, here: false };
var RG_USER_MS = 1500;                         // a scroll this soon after his input (or after his last scroll) is his
var RG_HOLD_MS = 15000;                        // a press with no input for this long no longer counts as held (a lost lift)
function rgHis() {
  // HIS GESTURE IS LIVE: a press held on the graph, or his last input on it (or his last scroll of it, so a fling's
  // glide counts) under RG_USER_MS ago. Nothing re-asserts the graph while it is, and only then is a scroll his.
  var age = Date.now() - RG_IN.at;
  return (RG_IN.down && age < RG_HOLD_MS) || age <= RG_USER_MS;
}
function rgOnInput(e) {
  // window, capture, passive: his presses, wheels, keys and focus INSIDE the graph's scroller; a lift anywhere ends a
  // press (a touch pointercancel is the browser taking the pan, so the finger is still down until touchend). A key
  // on the bare page counts after a press on the plot: that is where the browser sends the arrow keys.
  var type = e.type, t = e.target;
  if (type === 'pointerup' || type === 'touchend' || type === 'touchcancel' ||
      (type === 'pointercancel' && e.pointerType !== 'touch')) {
    if (RG_IN.down) { RG_IN.down = false; RG_IN.at = Date.now(); }
    return;
  }
  var sc = (t && t.closest) ? t.closest('.rg-sc') : null;
  if (type === 'pointerdown' || type === 'touchstart') {
    RG_IN.here = !!sc;
    if (!sc) { RG_IN.down = false; return; }   // a press anywhere else ends a press whose lift was lost
    RG_IN.down = true;
  } else if (!sc && !(type === 'keydown' && RG_IN.here && (t === document.body || t === document.documentElement))) {
    return;
  }
  RG_IN.at = Date.now();
}
function rgNote(sc) {
  // A SCROLL IS HIS ONLY INSIDE HIS OWN GESTURE (rgHis): a browser reset, a restore and every scroll this code makes
  // happen outside one, so none is ever taken for his choice. Scrolled back within the SNAP of the newest end, his
  // place is the end again (it follows new rows).
  if (!rgHis()) return;
  var max = sc.scrollWidth - sc.clientWidth;
  if (!(max > 1)) return;
  var snap = Math.max(RG_SNAP_PX, Math.round((sc.clientWidth || 0) * 0.06));
  RG.want = (sc.scrollLeft >= max - snap) ? null : sc.scrollLeft;
  RG_IN.at = Date.now();
}
function rgMarkClip(sc) {
  // THE EDGE CUES: scrolled off the oldest end the card is marked .cl (a fade beside the y gutter and the legend's
  // "‹ earlier"), so the left edge in view is never read as the start of the series; off the NEWEST end .cr (a
  // right-edge fade), so the right edge in view is never read as the latest rows. At an end (or a plot that fits)
  // the mark clears.
  var card = sc.closest ? sc.closest('.rg') : null;
  if (!card || !card.classList) return;
  var left = sc.scrollLeft || 0, max = sc.scrollWidth - sc.clientWidth;
  card.classList.toggle('cl', left > 1);
  card.classList.toggle('cr', max > 1 && left < max - 1);
}
function rgPut(sc, anyway) {
  // WHERE HE WANTS IT (RG.want): the newest end, or the place he scrolled to, clamped to this plot; marked .ov while it
  // overflows. Never mid-gesture (rgHis) unless anyway: a plot that has just started to overflow has nothing to fight.
  var max = sc.scrollWidth - sc.clientWidth, ov = max > 1;
  if (sc.classList) sc.classList.toggle('ov', ov);
  if (ov && (anyway || !rgHis())) {
    var x = (RG.want === null) ? max : Math.min(RG.want, max);
    if (Math.abs((sc.scrollLeft || 0) - x) > 1) sc.scrollLeft = x;
  }
  rgMarkClip(sc);
}
function rgRemark(sc) {
  // the scroller's size changed (fonts settled, the phone turned): re-mark .ov and put it where he wants it, never
  // mid-gesture; one that has JUST started to overflow is placed even then
  rgPut(sc, !(sc.classList && sc.classList.contains('ov')));
}
function rgWatch(sc) {
  // ONE ResizeObserver over the graph's scroller: one that measured 0 at settle (a layout not final yet) is marked
  // when it gets its size, so a phone can always pan it. Where there is no ResizeObserver the window resize handler
  // is the fallback.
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
  // "newer ›": his place is the newest end again, and the plot goes there now (anyway: his own tap asked for it)
  var t = e && e.target, card = (t && t.closest) ? t.closest('.rg') : null;
  var sc = (card && card.querySelector) ? card.querySelector('.rg-sc') : null;
  if (!sc) return;
  RG.want = null;
  rgPut(sc, true);
}
// THE OVERVIEW (the Bridge's _rgFit; owner 2026-11-21 "i want the website graph to have the zoom button"): the
// "Fit all" / "Zoom in" toggle in a widened plot's legend. His choice is read from storage once, kept in memory after
// (a browser with storage blocked still toggles), and put on the card after every paint (rgSettle).
var RG_FIT_KEY = 'hs-rg-fit';
var RG_FIT_WORDS = [['Fit all', 'Fit all: the whole timeline on one page'],
  ['Zoom in', 'Zoom in: back to the scrolling view, with each trade marked']];
var rgFit = null;
function rgFitOn() {
  if (rgFit === null) {
    rgFit = false;
    try { rgFit = window.localStorage.getItem(RG_FIT_KEY) === '1'; } catch (e) { rgFit = false; }
  }
  return rgFit;
}
function rgFitApply(root) {
  var on = rgFitOn();
  var cards = (root && root.querySelectorAll) ? root.querySelectorAll('.rg') : [];
  for (var k = 0; k < cards.length; k++) {
    var card = cards[k], btn = card.querySelector ? card.querySelector('.rg-fit') : null;
    var fit = on && !!btn;                        // only a card with the button: a plot that fits has nothing to fit
    if (card.classList) card.classList.toggle('fit', fit);
    if (!btn) continue;
    var w = RG_FIT_WORDS[fit ? 1 : 0];
    btn.textContent = w[0];
    btn.setAttribute('aria-label', w[1]);
    btn.setAttribute('aria-pressed', String(fit));
  }
}
function rgOnFit() {
  // a press: his choice flips, is remembered, lands on the card now, and every scroller is measured again (fitted, it
  // no longer overflows, so .ov / .cl / .cr clear; zoomed back in, it opens where a fresh paint would)
  rgFit = !rgFitOn();
  try { window.localStorage.setItem(RG_FIT_KEY, rgFit ? '1' : '0'); } catch (e) { /* memory only */ }
  rgFitApply(document);
  var scs = document.querySelectorAll ? document.querySelectorAll('.rg-sc') : [];
  for (var k = 0; k < scs.length; k++) rgPut(scs[k], true);
  rgHide();
}
function rgOnScroll(e) {
  // his own scroll is his place (rgNote); the edge cues follow the scroll; and the plot slid under a resting mouse (a
  // wheel or the scrollbar): the readout follows the row now under it
  var sc = e.target;
  if (!sc || !sc.classList || !sc.classList.contains('rg-sc')) return;
  rgNote(sc);
  rgMarkClip(sc);
  if (!RG.area || RG.x === null || !sc.contains(RG.area)) return;
  var area = RG.area;
  RG.i = -1;
  rgShow(area, RG.x);
}
// AFTER THE PAINT: the scroller watched and put at the newest end (the first paint: anyway), marked .ov / .cl / .cr.
// The banner is already shown (renderBanner ran first), so the layout is live to measure. Nothing where the browser
// cannot measure a scroller (no size yet, or no such element): the plot stands unscrolled.
function rgSettle(box) {
  var sc = (box && box.querySelector) ? box.querySelector('.rg-sc') : null;
  if (!sc || !sc.classList || !isNum(sc.scrollWidth) || !isNum(sc.clientWidth)) return;
  rgWatch(sc);
  try { rgFitApply(box); } catch (e) { /* the scrolling view stands */ }   // his choice, BEFORE the scroller is placed
  rgPut(sc, true);
  var fb = box.querySelector('.rg-fit');
  if (fb && typeof fb.addEventListener === 'function') fb.addEventListener('click', rgOnFit);
  // the legend's "newer ›" (emitted only with a widened plot) listens on ITSELF, the page's one click handler: the
  // dots and the "?" have none and the document-delegated listeners stay the pointer's five
  var btn = box.querySelector('.rg-new');
  if (btn && typeof btn.addEventListener === 'function') btn.addEventListener('click', rgOnNewer);
}
// The pointer only (the one click listener on the page sits on the legend's "newer" button itself, rgSettle). The "?"
// is a title and nothing more: no click listener, so no tap ever opens its words on the page (review 2026-10-14: the
// provenance stays one hover away, as before the port, and adds no visible text). The
// scroller's listeners sit on the window (its scroll, in capture, since a scroll never bubbles; the inputs that make a
// scroll his; a resize), where there is one.
function rgWire() {
  if (RG.wired || !document.addEventListener) return;    // once: document-delegated, so a repaint never stacks
  RG.wired = true;
  ['pointermove', 'pointerdown', 'pointerup', 'pointercancel', 'pointerout'].forEach(function (ev) {
    document.addEventListener(ev, rgOnPointer, { passive: true });
  });
  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('scroll', rgOnScroll, { capture: true, passive: true });   // the graph's own scroller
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
    // COLLECTING (fewer than three points since the reset), as the Bridge says it: a dashed box with the
    // record and "Recording since the reset · N of 3 points so far." The record moves off the header into the
    // box, as on the Bridge. A WITHHELD series (any other note) draws nothing, as on the Bridge.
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
    return;                                   // withheld: nothing at all, as on the Bridge
  }

  var n = pts.length, i;
  var vals = pts.map(function (p) { return round2(p.p); });
  // THE DASHED LINE (owner 2026-10-10 ~11:30 AM ET: "the website does not have the unrealized stuff"), STACKED
  // since 2026-10-11 (owner ~12:50 AM ET: "shouldnt the green line be its % above the other?"): each point is
  // p + u rounded to two decimals (the Bridge's round(v + u, 2) + 0.0), the headline return at that row, so
  // its gap above the solid line IS the unrealized move. A `u` of null is a row the box could not measure — a
  // GAP: the line breaks there and is never bridged.
  var gaps = pts.map(function (p) { return isNum(p.u) ? p.u : null; });
  var us = pts.map(function (p, j) { return gaps[j] === null ? null : round2(p.p + p.u); });
  var uKnown = us.filter(function (v) { return v !== null; });

  // THE Y AXIS (rule 1): round percents over everything drawn, both lines, so neither leaves the frame, and 0%
  // always a labelled gridline.
  var drawn = vals.concat(uKnown);
  var sc = niceTicks(Math.min.apply(null, drawn), Math.max.apply(null, drawn));
  var tTop = sc.ticks[sc.ticks.length - 1], tBot = sc.ticks[0];
  var Y = function (v) { return (tTop - v) / (tTop - tBot) * 1000; };
  var ys = vals.map(Y), yus = us.map(function (v) { return v === null ? null : Y(v); }), yz = Y(0);

  // THE X AXIS IS TIME, first to last drawn row (never "now"): rows are written every few minutes while a screen is
  // open and hourly otherwise, so an index axis would give a quiet night as much width as a busy hour. The row index
  // stands in when the times cannot make an axis: one that will not parse, rows out of order, or a span under two
  // minutes; no time labels are printed then.
  var tms = pts.map(function (p) { return utcMs(p.t); });
  var timeMode = tms.every(function (t, j) { return !isNaN(t) && (j === 0 || t >= tms[j - 1]); }) &&
    tms[n - 1] - tms[0] >= RG_MIN_SPAN_MS;
  var spanMs = timeMode ? tms[n - 1] - tms[0] : 0;
  var xs = pts.map(function (p, j) { return timeMode ? (tms[j] - tms[0]) / spanMs * 1000 : j * 1000 / (n - 1); });

  // rule 2: each line by where IT ends. The realized line is dim at exactly 0.00% (never a green zero); the dashed
  // line by the headline's sign at its last measured row, dim when nothing is open there (it lies on the solid line).
  var last = vals[n - 1];
  var lc = last > 0 ? 'w' : last < 0 ? 'l' : 'f';
  var uRuns = runsOf(n, function (j) { return us[j] !== null; });
  var uLastI = -1;
  for (i = n - 1; i >= 0; i--) { if (us[i] !== null) { uLastI = i; break; } }
  var uLast = uLastI >= 0 ? us[uLastI] : null, gapLast = uLastI >= 0 ? gaps[uLastI] : null;
  var ucl = uLast === null || gapLast === 0 ? 'f' : uLast >= 0 ? 'w' : 'l';

  // THE WASH: one path closed to the ZERO line, filled by one vertical gradient that turns from green to red exactly
  // at 0%, deepest at the realized line's furthest point on each side (owner 2026-10-13 for the Bridge: "Green
  // above, red below"; the always-green wash closed to the frame's bottom is gone).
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

  // THE PERCENT AXIS: a label at every gridline, 0% bright; with four or more intervals the labels an odd number of
  // steps from 0% thin on a narrow card (0% never does; every gridline stays). The gutter is sized in ch of the
  // axis' own face from the longest label.
  var nIv = sc.ticks.length - 1, yLen = 1, yl = '';
  sc.ticks.forEach(function (tk) {
    var lab = axisPct(tk, sc.dp), k = Math.round(tk / sc.step);
    var cls = tk === 0 ? " class='z'" : (nIv >= 4 && k % 2 ? " class='alt'" : '');
    yl += '<span' + cls + " style='top:" + (Y(tk) / 10).toFixed(2) + "%'>" + escAttr(lab) + '</span>';
    yLen = Math.max(yLen, lab.length);
  });

  // THE CLOSED POSITIONS (owner 2026-10-09: "on the website just put a mark but no info or click thru"; a dot coloured
  // by the result's sign since the Bridge's 10/13 redesign): one 9 px dot per mark at the first drawn point at or
  // after the close (a close after the last point sits on the last one; one before the first is not drawn), green
  // for r "w", red for "l", dim for "e" (exactly zero), a hollow ring without r (an older feed, or an unpriced close).
  // The feed carries the time and that sign and nothing else, so the page says nothing else: no title, no pointer,
  // no click-through. Two or more closes at one point CASCADE along the new level (owner 2026-10-20 ~11:35 AM ET "if
  // they have to stack have them over lap the one before it by half and so on"; the Bridge's _mark_layout): each
  // later close sits half a dot (RG_MARK_STACK_PX) further along and is drawn over the one before it, in time order;
  // nothing climbs a riser any more; leftwards only at the right edge when the run would leave the plot's inset. The
  // dots are placed FIRST: they set the plot's width (rgMinWidth), and the x axis is ticked for that width.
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

  // THE BUYS (owner Sat 2026-11-21, verbatim: "on the graph buys and yes's are blue and shorts and no's are yellow. fix
  // the legend and the graph on the web and the app plz"; the Bridge's home._entry_marks_html, in the site's own look):
  // one triangle per entry of history.json's `buys` (its placed time t and its colour c, nothing else), on the DASHED
  // line at the first drawn point at or after t (a buy after the last point sits on the last one, one before the first
  // is not drawn: the dots' rule); across a gap in the dashed line, at its next drawn point; with no dashed point at or
  // after it, on the SOLID line at its own point (the Bridge's gap rule, so the two draw the same buys). Blue pointing
  // up for c "b" (a buy, a YES bought), yellow pointing down for c "s" (a short, a NO bought). THE CASCADE is the
  // dots': two or more at one point sit half a glyph apart along the level, in time order, the later over the
  // earlier; at a point that also carries dots, triangles nearer the dots' level than a glyph (9 px at the phone plot)
  // CONTINUE the dots' run, else (the run would leave the plot) leftwards one full glyph clear of the first dot. A
  // triangles' run turns left at the right edge (the dots' rule) and ALSO wherever, in the right half, it would pass
  // the right inset on the NARROWEST card (rgTriFan, 2026-11-21: the Kalshi desk buys many in one hour, and a run
  // past the inset is clipped by .rg-in; the Bridge's _entry_fan). A mark and nothing more: no title, no pointer, no
  // click-through. A feed without `buys` (an older file) draws exactly what it drew before.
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
  uRuns.forEach(function (run) { run.forEach(function (j) { onDash[j] = true; }); });   // a run of one draws nothing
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
    for (k = idx; k < n && !onDash[k]; k++) { /* the gap rule: the dashed line's next drawn point */ }
    if (k >= n) k = idx;                              // none after it: on the solid line at its own point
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
  // ONE TIME ORDER (the Bridge's _marks_in_point_order): point by point, each point's dots then its triangles, so a
  // later point's mark paints over an earlier one's. The dots' markup alone, exactly, when no triangle is drawn.
  var hasDots = !!mkHtml;
  if (trHtml) {
    var allAt = Object.keys(dotAt).concat(Object.keys(trAt)).map(Number)
      .filter(function (v, j, a) { return a.indexOf(v) === j; }).sort(function (a, b) { return a - b; });
    mkHtml = allAt.map(function (idx) { return (dotAt[idx] ? dotAt[idx].html : '') + (trAt[idx] || ''); }).join('');
  }

  // THE SIDEWAYS SCROLL (the Bridge's since 2026-10-15): the plot's min width in px when the dots need more room than
  // the narrowest card gives (rgMinWidth, with the y gutter in px as the x-label layout already estimates it), else
  // null and the plot is the card's own width. wideArea is the widened plot area's width, the x ticks' measure.
  var ywPx = Math.round(RG_XL_CH_PX * yLen + 2);
  var minW = rgMinWidth(dotted, ywPx, triGroups);
  var wideArea = minW ? minW - ywPx - RG_PLOT_SIDE_PX : 0;

  // THE TIME AXIS: Eastern hour / 12-hour / day ticks (one faint vertical line each) and their labels under the
  // plot, every label on a wide card; a narrow card shows the ones xlNarrow keeps, by KIND (every date, a clock that
  // carries the zone, bare clocks that fit), the rest marked "alt"; a bare clock that carries the zone there is
  // drawn a second time with it, that twin marked "ph" (phone only). A widened plot gets ticks for ITS width (about
  // one per RG_XL_WIDE_PX), its end labels aligned inward only within RG_XL_EDGE_PX of an edge, laid out for the phone
  // at that width (xlNarrow's wide rule), so a scrolled view is never left without a time label or a gridline.
  // A widened plot carries a SECOND set, marked f: the overview's ticks and labels ("Fit all"), laid out for the
  // card's own width exactly as a plot that fits is; hidden until the card is marked .fit, when the wide set hides.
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

  // Between two rows the dashed line is a straight segment: the headline moves with prices, and its path between
  // two recorded rows is not recorded. EXCEPT when the gap did not move: then the whole change is a realized posting,
  // which the solid line draws as a riser at the later row, so the dashed line steps there too (nothing open
  // therefore lies ON the step line, never cutting across a riser). A CLOSE moves the gap and realized by the same
  // amount the other way (the headline holds): a straight, level segment, never a dip the size of the trade.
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
  // The zero line is a solid hairline (dashes mean the unrealized line only); the dashed line is drawn UNDER the
  // realized line, which is THE line.
  var dashed = uRuns.map(function (run) {
    return "<polyline class='u c" + ucl + "' points='" + upts(run) + "' vector-effect='non-scaling-stroke'/>";
  }).join('');

  // THE EVENT BANDS (owner 2026-10-20 ~12:55 PM ET: "put a mark on the graph noting the outage"): each window of
  // history.json's `events` (start, end, label; the note never travels) that overlaps the drawn span, in time mode
  // only, a translucent fill-only closed path under everything drawn (never a rect: the stretched SVG's rule), clipped
  // to the span; keyed on the legend line only, one key per distinct public label (publicLabel: the feed's words less
  // any venue name), no chip over the plot (a mark and nothing more). The Bridge's home._event_bands_html, in the
  // site's own look.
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

  var svg = "<svg viewBox='0 0 1000 1000' preserveAspectRatio='none' aria-hidden='true' focusable='false'>" +
    "<defs><linearGradient id='" + fid + "' gradientUnits='userSpaceOnUse' x1='0' y1='0' x2='0' y2='1000'>" +
    stops + '</linearGradient></defs>' + evSvg +
    (gridD ? "<path class='g' d='" + gridD + "' vector-effect='non-scaling-stroke'/>" : '') +
    (vlinesD ? "<path class='v' d='" + vlinesD + "' vector-effect='non-scaling-stroke'/>" : '') +
    (vlinesF ? "<path class='v f' d='" + vlinesF + "' vector-effect='non-scaling-stroke'/>" : '') +
    "<path class='a' d='" + areaD + "' fill='url(#" + fid + ")'/>" +
    "<line class='z' x1='0' y1='" + f1(yz) + "' x2='1000' y2='" + f1(yz) + "' vector-effect='non-scaling-stroke'/>" +
    dashed +
    "<path class='r c" + lc + "' d='" + lineD + "' vector-effect='non-scaling-stroke'/>" +
    '</svg>';

  // THE LINE'S AGE (the Bridge's "line as of"): when the last recorded row is more than 15 minutes older than the
  // file's own publish time, the drawn end is older than the figures above it, and the legend line says so in the
  // warn colour. Measured against the LATER of this file's own time and the banner's (review 2026-10-11): the two
  // feeds publish separately, so a fresh banner over a history.json left alone hours ago must still say its age.
  var lineAge = '', lastMs = utcMs(pts[n - 1].t), pubMs = utcMs(h.as_of);
  if (head && isNum(head.asOfMs) && (isNaN(pubMs) || head.asOfMs > pubMs)) pubMs = head.asOfMs;
  if (!isNaN(lastMs) && !isNaN(pubMs) && pubMs - lastMs > 15 * 60 * 1000) lineAge = etText(pts[n - 1].t);

  // THE LEGEND LINE: a widened plot's "‹ earlier" (shown only while the plot is scrolled off its oldest end, so the
  // left edge in view is never read as the start of the series), the keys, then a widened plot's "newer ›" (shown
  // only while the newest rows are scrolled out of view: the one way back from twelve phone screens of history), then
  // "day N" (and a stale line's "line as of"), then the PROVENANCE behind a "?" (owner, 2026-09-09: "remove the 180 samples thing"): which points were
  // watched happening and which were not, the dashed line's meaning and the marks' rule, a hover away and never on
  // the face (no tap opens it on this page). The "?" is the graph's only title.
  var keys = (minW ? "<span class='ear'>&#8249; earlier</span>" : '') +
    "<span class='rg-key'><i class='sw c" + lc + "'></i>Realized</span>";
  if (uRuns.length) keys += "<span class='rg-key'><i class='sw u c" + ucl + "'></i>Realized + unrealized</span>";
  if (hasDots) keys += "<span class='rg-key kd'><i class='dt" + (mkSigned ? '' : ' u') + "'></i>Closed trade</span>";
  // the buys' keys (owner Sat 2026-11-21: "... fix the legend ..."), each only when that kind is drawn, in plain words
  // what each colour is; hidden in the overview with the triangles, as the dots' key is (.kd)
  if (trKinds.b) keys += "<span class='rg-key kd'><i class='tr b'></i>Long / Yes</span>";
  if (trKinds.s) keys += "<span class='rg-key kd'><i class='tr s'></i>Short / No</span>";
  // WITHHELD IS SAID, NEVER AN EMPTY LAYER (the Bridge's "Buys not shown", review 2026-11-01): history.json's
  // buys_withheld is the Bridge's own decision; a dim key in both views (not .kd: it is not a mark's key), and one
  // sentence on the "?" (the reason stays on the Bridge: it can name a venue, and this page names none)
  var buysOff = h.buys_withheld === true && !trHtml;
  if (buysOff) keys += "<span class='rg-key nb'><i class='tr nb'></i>Buys not shown</span>";
  evKeys.forEach(function (k) { keys += "<span class='rg-key'><i class='ev'></i>" + escAttr(k) + '</span>'; });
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

  // THE READOUT'S DATA: per drawn row, its place in the plot and the words the tip prints, every figure formatted
  // here by the page's own formatters (signedPct, etText), so the readout formats nothing.
  var rTxt = [], uTxt = [], tTxt = [], rc = '', uc = '';
  for (i = 0; i < n; i++) {
    var rt = signedPct(vals[i]), ut = gaps[i] === null ? null : signedPct(gaps[i]);
    rTxt.push(rt);
    rc += rgLetter(rt);
    uTxt.push(ut);
    uc += ut === null ? '-' : rgLetter(ut);
    tTxt.push(etText(pts[i].t));
  }

  // The banner's own hover (its title) stops at the graph (title=''): the readout and the "?" speak here instead. The
  // plot and its x labels sit in one scroller (.rg-sc), the y gutter sticky inside the plot, after the area in the
  // DOM so it paints over what slides under it; the min width only when the dots need it.
  box.innerHTML = "<div class='rg' title='' style='--rg-yw:calc(" + yLen + "ch + 2px)'>" +
    "<div class='rg-sc'" + (minW ? " tabindex='0'" : '') + "><div class='rg-in'" +
    (minW ? " style='min-width:" + minW + "px'" : '') + '>' +
    "<div class='rg-plot'><div class='rg-area'>" + svg + mkHtml +
    "<div class='rg-xh' hidden></div><div class='rg-gb' hidden></div>" +
    "<span class='rg-hd' hidden></span><div class='rg-tip' aria-hidden='true' hidden></div>" +
    "</div><div class='rg-ys'><div class='rg-yl' aria-hidden='true'>" + yl + '</div></div></div>' +
    xlHtml + '</div></div>' + legend + '</div>';
  RG.data = { x: xs.map(Math.round), yr: ys.map(Math.round),
    yu: yus.map(function (v) { return v === null ? null : Math.round(v); }),
    t: tTxt, r: rTxt, u: uTxt, rc: rc, uc: uc, lc: lc };
  RG.area = null;
  RG.i = -1;
  try { rgWire(); } catch (e) { /* the readout is display-only: the curve stands without it */ }
  box.hidden = false;
  // the scroller opens at the newest end (the plot is in the layout now: the banner is already shown)
  try { rgSettle(box); } catch (e) { /* an unscrolled plot still stands */ }
}

(function () {
  var el = document.getElementById('live');
  if (!el) return;
  function grab(u) {
    return fetch(u + '?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { return r && r.ok ? r.json() : null; })
      .catch(function () { return null; });     // silence beats a number we cannot stand behind
  }
  Promise.all([grab('/status.json'), grab('/history.json')]).then(function (got) {
    var head = null;
    try { head = renderBanner(el, got[0]); } catch (e) { head = null; }
    try { renderCurve(got[1], head); } catch (e) { /* stay hidden — the banner is complete without a curve */ }
  });
})();
