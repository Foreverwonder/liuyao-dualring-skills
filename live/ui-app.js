/* ============================================================================
 * ui-app.js — 双环活盘主应用（实时双环罗盘 + 六场景 + 六爻 + 复盘本 + 命盘）
 * ============================================================================ */
(function () {
  "use strict";
  var Q = window.QJE || {};
  var Cal = Q.Calendar, Qm = Q.Qimen, Nat = Q.Natal, Ly = Q.Liuyao, Sc = Q.Scenes;

  var GEO = {
    cx: 450, cy: 450,
    dir: { R: 420, r: 296, labelR: 356, span: 45, accentR: 414 },
    hour: { R: 294, r: 194, labelR: 244, span: 30, accentR: 198 },
    hub: 186
  };
  var ORDER8 = ["E", "SE", "S", "SW", "W", "NW", "N", "NE"];
  var ORDER12 = ["zi", "chou", "yin", "mao", "chen", "si", "wu", "wei", "shen", "you", "xu", "hai"];
  var MAP = {
    N: ["zi"], NE: ["chou", "yin"], E: ["mao"], SE: ["chen", "si"],
    S: ["wu"], SW: ["wei", "shen"], W: ["you"], NW: ["xu", "hai"]
  };
  var TONE = { ok: "--ok", good: "--good", warn: "--warn", bad: "--bad", gray: "--gray" };
  var TONEBG = { ok: "--okbg", good: "--goodbg", warn: "--warnbg", bad: "--badbg", gray: "--graybg" };
  var RAINBOW = { ok: "#7D8B3A", good: "#2E8170", warn: "#B0813C", bad: "#A8443C", gray: "#87897F" };
  var RING = { ok: 0.16, good: 0.13, warn: 0.12, bad: 0.11, gray: 0.10 };
  var HUBFIT = { safe: 170 };
  var MIN_DATE = "1900-01-01", MAX_DATE = "2100-12-31";
  var LS_HEX = "qj:hexList:v1", LS_LEDGER = "qj:ledger:v1", LS_SCENE = "qj:scene:v1", LS_AICONF = "qj:aiConfig";

  function todayISO() {
    var d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function nowHourKey() {
    var h = new Date().getHours();
    return ORDER12[Math.floor(((h + 1) % 24) / 2) % 12];
  }
  function shiftISO(iso, delta) {
    if (Cal && Cal.shiftDateStr) return Cal.shiftDateStr(iso, delta);
    var p = iso.split("-").map(Number);
    var dt = new Date(Date.UTC(p[0], p[1] - 1, p[2] + delta));
    var out = dt.getUTCFullYear() + "-" + String(dt.getUTCMonth() + 1).padStart(2, "0") + "-" + String(dt.getUTCDate()).padStart(2, "0");
    return out < MIN_DATE ? MIN_DATE : (out > MAX_DATE ? MAX_DATE : out);
  }
  function clampDate(iso) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || "")) return todayISO();
    if (iso < MIN_DATE) return MIN_DATE;
    if (iso > MAX_DATE) return MAX_DATE;
    return iso;
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function lsRead(k, fallback) {
    try { var r = localStorage.getItem(k); return r ? JSON.parse(r) : fallback; } catch (e) { return fallback; }
  }
  function lsWrite(k, v) {
    try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {}
  }

  /* ---------- 应用核心状态 ---------- */
  var _today = todayISO();
  var _hashDate = (String(location.hash || "").match(/(\d{4}-\d{2}-\d{2})/) || [])[1];
  var STATE = {
    selDate: clampDate(_hashDate || _today),
    sceneId: lsRead(LS_SCENE, "all"),
    viewMode: "allday",
    focusHourKey: nowHourKey(),
    pinned: null,
    pinnedIndex: -1,
    activeHex: null,
    hubShowHex: false,
    narrow: window.innerWidth <= 860,
    touch: false,
    bundle: null,
    hexList: lsRead(LS_HEX, []),
    ledger: lsRead(LS_LEDGER, [])
  };
  if (Sc && !Sc.getScene(STATE.sceneId)) STATE.sceneId = "all";
  if (STATE.hexList.length) {
    STATE.activeHex = STATE.hexList[0];
  }

  var CHART = {}, DIR = {}, HOUR = {}, TASKS = [], HUB = { tone: "ok", detail: {} };

  /* ---------- SVG 几何与文字宽度 ---------- */
  function pt(deg, rad) {
    var t = deg * Math.PI / 180;
    return [+(GEO.cx + rad * Math.cos(t)).toFixed(1), +(GEO.cy + rad * Math.sin(t)).toFixed(1)];
  }
  function sectorPath(mid, span, R, r) {
    var a = mid - span / 2, b = mid + span / 2;
    var o1 = pt(a, R), o2 = pt(b, R), i1 = pt(a, r), i2 = pt(b, r);
    return "M" + o1[0] + " " + o1[1] + "A" + R + " " + R + " 0 0 1 " + o2[0] + " " + o2[1] +
      "L" + i2[0] + " " + i2[1] + "A" + r + " " + r + " 0 0 0 " + i1[0] + " " + i1[1] + "Z";
  }
  function arcPath(mid, span, r) {
    var a = mid - span / 2, b = mid + span / 2;
    var p1 = pt(a, r), p2 = pt(b, r);
    return "M" + p1[0] + " " + p1[1] + "A" + r + " " + r + " 0 0 1 " + p2[0] + " " + p2[1];
  }
  function dirOfHour(k) {
    var h = HOUR[k]; if (!h) return null;
    var m = h.mid, half = GEO.dir.span / 2, out = null;
    ORDER8.forEach(function (dk) {
      var d = DIR[dk]; if (!d) return;
      var diff = ((m - d.mid) % 360 + 360) % 360;
      if (diff > 180) diff -= 360;
      if (Math.abs(diff) < half) out = dk;
    });
    return out;
  }
  function toneOf(t) { return "var(" + (TONE[t] || TONE.gray) + ")"; }
  function toneBgOf(t) { return "var(" + (TONEBG[t] || TONEBG.gray) + ")"; }

  function hubTextW(s, fs) {
    var w = 0; s = String(s == null ? "" : s);
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i), ch = s.charAt(i);
      if ((c >= 0x4e00 && c <= 0x9fff) || (c >= 0x3400 && c <= 0x4dbf) || (c >= 0x3000 && c <= 0x303f) || (c >= 0xff00 && c <= 0xffef)) w += 1;
      else if (c === 0xb7) w += 0.45;
      else if (ch === " ") w += 0.28;
      else if (/[0-9A-Za-z]/.test(ch)) w += 0.55;
      else w += 0.6;
    }
    return w * fs;
  }
  function hubFitFs(t, y, fsMax, safeR) {
    var R = safeR || HUBFIT.safe;
    var fs = fsMax, em = hubTextW(t, 1);
    while (fs > 8.5) {
      var half = em * fs / 2;
      var dy = Math.max(Math.abs((y - fs * 0.92) - GEO.cy), Math.abs((y + fs * 0.25) - GEO.cy));
      var allow = Math.sqrt(Math.max(0, R * R - dy * dy));
      if (half <= allow - 4) return fs;
      fs -= 0.5;
    }
    return fs;
  }
  function truncText(s, maxLen) {
    s = String(s == null ? "" : s);
    return s.length > maxLen ? s.slice(0, maxLen) + "…" : s;
  }
  function hubHexRects(hx, cx, top, bh, gap, w) {
    var out = [], seg = (w - 8) / 2;
    for (var r = 0; r < 6; r++) {
      var y = top + r * (bh + gap), up = 5 - r;
      var dyn = (hx.dyn || []).indexOf(up) > -1;
      var fill = dyn ? "#BA7517" : "var(--tx)", op = dyn ? 0.95 : 0.8;
      if (String(hx.lines).charAt(up) === "1") {
        out.push({ x: cx - w / 2, y: y, w: w, h: bh, fill: fill, op: op });
      } else {
        out.push({ x: cx - w / 2, y: y, w: seg, h: bh, fill: fill, op: op });
        out.push({ x: cx + w / 2 - seg, y: y, w: seg, h: bh, fill: fill, op: op });
      }
    }
    return out;
  }
  function hubLayout(short) {
    var texts = [], rects = [];
    var safeR = short ? 156 : HUBFIT.safe;
    function T(t, x, y, fs, fill, weight, ls) {
      if (t === "" || t == null) return;
      texts.push({ t: t, x: x, y: y, fs: hubFitFs(t, y, fs, safeR), fill: fill, w: weight || "", ls: ls || 0 });
    }
    var showHex = !!(STATE.hubShowHex && CHART.ben && CHART.ben.lines);
    if (!showHex) {
      var rows = CHART.hubRows || [];
      if (short) {
        T(CHART.date + " " + (CHART.weekday || ""), 450, 336, 17, "var(--tx3)");
        T(CHART.pillarsShort || "", 450, 370, 21, "var(--tx2)", "500");
        T(truncText(CHART.hubTitle || "", 10), 450, 418, 28, "var(--tx)", "600");
        rows.slice(0, 3).forEach(function (r, i) {
          var rowTxt = String(r.t || "")
            .replace(/时旬空(\d+)段/g, "空$1段")
            .replace(/（([^）]+)）/g, function (_, inner) {
              return inner.length > 5 ? ("·" + inner.slice(0, 5)) : ("(" + inner + ")");
            });
          if (rowTxt.length > 13) rowTxt = rowTxt.slice(0, 12) + "…";
          rects.push({ x: 356, y: 460 + i * 32 - 5, w: 9, h: 9, fill: r.color, op: 0.92 });
          T(rowTxt, 456, 460 + i * 32, 19.5, r.color, "500");
        });
        return { texts: texts, rects: rects };
      }
      T(CHART.hubKicker || "", 450, 320, 10.5, "var(--tx3)", "", 2);
      T(CHART.date + " " + (CHART.weekday || ""), 450, 342, 14, "var(--tx)");
      T(CHART.pillarsShort || "", 450, 363, 11.5, "var(--tx2)");
      T(CHART.hourPillar || "", 450, 381, 11, "var(--tx3)");
      rects.push({ line: 1, x: 396, y: 393, w: 108, h: 0.8, fill: "var(--bd)" });
      T(CHART.hubTitle || "", 450, 417, 19.5, "var(--tx)", "600");
      [448, 469, 490, 511].forEach(function (yy, i) {
        var r = rows[i]; if (!r) return;
        rects.push({ x: 336, y: yy - 4.5, w: 7, h: 7, fill: r.color, op: 0.92 });
        T(truncText(r.t, 16), 454, yy, 11.5, r.color, "500");
      });
      T(truncText(CHART.hubNote || "", 18), 450, 535, 10.5, "var(--tx3)");
      T(truncText(CHART.verdictLine || "", 16), 450, 556, 12.5, "var(--tx)");
      T(truncText(CHART.bestWindow || "", 16), 450, 577, 12, "var(--good)", "600");
      return { texts: texts, rects: rects };
    }
    var cols = CHART.bian ? [[CHART.ben, short ? 386 : 352, "本卦"], [CHART.bian, short ? 514 : 548, "变卦"]]
      : [[CHART.ben, 450, "本卦"]];
    if (short) {
      T(CHART.date, 450, 336, 17, "var(--tx3)");
      T(CHART.ben.name + (CHART.bian ? " → " + CHART.bian.name : ""), 450, 372, 22, "var(--tx)", "600");
      cols.forEach(function (c) {
        T(c[0].name, c[1], 402, 14, "var(--tx2)");
        rects = rects.concat(hubHexRects(c[0], c[1], 418, 6.5, 13, 86));
      });
      T(STATE.activeHex ? truncText(STATE.activeHex.question, 9) : "", 450, 544, 15.5, "var(--good)", "500");
    } else {
      T("六爻原盘 · 已锁定", 450, 322, 10.5, "var(--warn)", "", 2);
      T(STATE.activeHex ? truncText(STATE.activeHex.question, 13) : "", 450, 346, 13, "var(--tx)", "600");
      T(CHART.pillarsShort || "", 450, 368, 11, "var(--tx2)");
      rects.push({ line: 1, x: 396, y: 382, w: 108, h: 0.8, fill: "var(--bd)" });
      cols.forEach(function (c) {
        T(c[2] + " · " + c[0].name, c[1], 402, 11.5, "var(--tx)", "500");
        rects = rects.concat(hubHexRects(c[0], c[1], 418, 4, 8.5, 56));
        T(truncText(c[0].note || "", 8), c[1], 508, 10, "var(--tx3)");
      });
      T(truncText(CHART.dynNote || "", 17), 450, 530, 10.5, "var(--tx2)");
      T(truncText(CHART.verdictLine || "", 15), 450, 554, 11.5, "var(--good)", "500");
    }
    return { texts: texts, rects: rects };
  }

  /* 静态 24 山刻度 */
  (function initTicks() {
    var a24 = "", a8 = "", i, p;
    for (i = 0; i < 24; i++) {
      p = [pt(270 + i * 15, 422), pt(270 + i * 15, 430)];
      a24 += '<line x1="' + p[0][0] + '" y1="' + p[0][1] + '" x2="' + p[1][0] + '" y2="' + p[1][1] + '"/>';
    }
    for (i = 0; i < 8; i++) {
      p = [pt(22.5 + i * 45, 422), pt(22.5 + i * 45, 436)];
      a8 += '<line x1="' + p[0][0] + '" y1="' + p[0][1] + '" x2="' + p[1][0] + '" y2="' + p[1][1] + '"/>';
    }
    document.getElementById("ticks24").innerHTML = a24;
    document.getElementById("ticks8").innerHTML = a8;
  })();

  window.__QJ_STATE__ = STATE;
  window.__QJ_GEO__ = { GEO: GEO, ORDER8: ORDER8, ORDER12: ORDER12, MAP: MAP, RAINBOW: RAINBOW, RING: RING, TONE: TONE, TONEBG: TONEBG, pt: pt, sectorPath: sectorPath, arcPath: arcPath, dirOfHour: dirOfHour, toneOf: toneOf, toneBgOf: toneBgOf, esc: esc, hubLayout: hubLayout, todayISO: todayISO, nowHourKey: nowHourKey, shiftISO: shiftISO, clampDate: clampDate, lsRead: lsRead, lsWrite: lsWrite, LS_HEX: LS_HEX, LS_LEDGER: LS_LEDGER, LS_SCENE: LS_SCENE, LS_AICONF: LS_AICONF, MIN_DATE: MIN_DATE, MAX_DATE: MAX_DATE };
  window.__QJ_REFS__ = function (set) {
    if (set) { CHART = set.chart; DIR = set.dir; HOUR = set.hour; TASKS = set.tasks; HUB = set.hub; }
    return { CHART: CHART, DIR: DIR, HOUR: HOUR, TASKS: TASKS, HUB: HUB };
  };
})();

/* ---------- 渲染、交互、滑页、日历、手机三档抽屉 ---------- */
(function () {
  "use strict";
  var Q = window.QJE || {};
  var Cal = Q.Calendar, Nat = Q.Natal, Sc = Q.Scenes;
  var STATE = window.__QJ_STATE__;
  var G = window.__QJ_GEO__;
  var esc = G.esc, pt = G.pt, GEO = G.GEO, ORDER8 = G.ORDER8, ORDER12 = G.ORDER12;
  var RAINBOW = G.RAINBOW, RING = G.RING, toneOf = G.toneOf, toneBgOf = G.toneBgOf;
  var panel = document.getElementById("panel");
  var _today = G.todayISO();

  function refs() { return window.__QJ_REFS__(); }

  /* 外环/内环扇区 */
  function renderDirRing() {
    var R = refs(), sp = "", ac = "";
    ORDER8.forEach(function (k) {
      var s = R.DIR[k]; if (!s) return;
      var c = RAINBOW[s.tone] || RAINBOW.gray, op = RING[s.tone] || 0.11;
      var alabel = esc(((s.detail && s.detail.name) || k) + " " + ((s.detail && s.detail.tag) || ""));
      var attr = ' data-kind="dir" data-key="' + k + '"';
      sp += '<path class="sector"' + attr + ' aria-label="' + alabel + '" d="' + G.sectorPath(s.mid, GEO.dir.span, GEO.dir.R, GEO.dir.r) + '" fill="' + c + '" fill-opacity="' + op + '" stroke="' + c + '"/>';
      ac += '<path class="acc"' + attr + ' d="' + G.arcPath(s.mid, GEO.dir.span * 0.93, GEO.dir.accentR) + '" stroke="' + c + '"/>';
    });
    document.getElementById("dirring").innerHTML = sp;
    document.getElementById("dirarc").innerHTML = ac;
  }

  function renderHourRing() {
    var R = refs(), sp = "", ac = "";
    ORDER12.forEach(function (k) {
      var s = R.HOUR[k]; if (!s) return;
      var c = RAINBOW[s.tone] || RAINBOW.gray, op = RING[s.tone] || 0.11;
      var alabel = esc(((s.detail && s.detail.name) || k) + " " + ((s.detail && s.detail.tag) || ""));
      var attr = ' data-kind="hr" data-key="' + k + '"';
      sp += '<path class="sector"' + attr + ' aria-label="' + alabel + '" d="' + G.sectorPath(s.mid, GEO.hour.span, GEO.hour.R, GEO.hour.r) + '" fill="' + c + '" fill-opacity="' + op + '" stroke="' + c + '"/>';
      ac += '<path class="acc"' + attr + ' d="' + G.arcPath(s.mid, GEO.hour.span * 0.86, GEO.hour.accentR) + '" stroke="' + c + '"/>';
    });
    document.getElementById("hourring").innerHTML = sp;
    document.getElementById("hourac").innerHTML = ac;
  }

  function renderNowMark() {
    var nm = document.getElementById("nowmark"); if (!nm) return;
    if (STATE.selDate !== _today) { nm.innerHTML = ""; return; }
    var d = new Date(), R = refs();
    var ang = 270 + ((d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600 + d.getMilliseconds() / 3600000) / 24) * 360;
    function ppt(deg, r) {
      var t = deg * Math.PI / 180;
      return [(GEO.cx + r * Math.cos(t)).toFixed(2), (GEO.cy + r * Math.sin(t)).toFixed(2)];
    }
    var q0 = ppt(270, 186), q1 = ppt(ang, 186), lg = (ang - 270) > 180 ? 1 : 0;
    var hs = R.HOUR[G.nowHourKey()];
    var col = RAINBOW[(hs && hs.tone) || "gray"] || RAINBOW.gray;
    var hh = String(d.getHours()).padStart(2, "0"), mm = String(d.getMinutes()).padStart(2, "0");
    nm.innerHTML = '<path d="M' + q0[0] + ' ' + q0[1] + 'A186 186 0 ' + lg + ' 1 ' + q1[0] + ' ' + q1[1] +
      '" fill="none" stroke="' + col + '" stroke-width="3" stroke-linecap="round"/>' +
      '<circle cx="' + q1[0] + '" cy="' + q1[1] + '" r="5" fill="' + col + '"><title>此刻 ' + hh + ':' + mm + '</title></circle>';
  }

  function txt(x, y, fs, fill, t, w) {
    if (!t) return "";
    return '<text x="' + x + '" y="' + y + '" font-size="' + fs + '"' + (w ? ' font-weight="' + w + '"' : '') + ' fill="' + fill + '">' + esc(t) + '</text>';
  }
  function renderRingLabels(short) {
    var R = refs(), dl = "", hl = "", toneTxt = { good: "首选", ok: "可用", warn: "留意", bad: "缓一缓", gray: "落空" };
    ORDER8.forEach(function (k) {
      var s = R.DIR[k]; if (!s || !s.label) return;
      var c = RAINBOW[s.tone] || RAINBOW.gray, a = pt(s.mid, GEO.dir.labelR - (short ? 6 : 0));
      var g = '<g class="lb" data-kind="dir" data-key="' + k + '">';
      if (short) {
        g += txt(a[0], a[1] - 5, 42, c, String(s.label[0]).split(" · ")[0], "500");
        g += txt(a[0], a[1] + 35, 25, "var(--tx2)", toneTxt[s.tone] || "");
      } else {
        var ys = [a[1] - 23, a[1] - 8, a[1] + 8, a[1] + 23], fs = [13, 12, 11.5, 10.5];
        var co = [c, c, "var(--tx)", "var(--tx2)"], wt = ["600", "500", "", ""];
        s.label.forEach(function (L, j) { g += txt(a[0], ys[j], fs[j], co[j], L, wt[j]); });
      }
      dl += g + "</g>";
    });
    ORDER12.forEach(function (k) {
      var h = R.HOUR[k]; if (!h || !h.label) return;
      var c = RAINBOW[h.tone] || RAINBOW.gray, b = pt(h.mid, GEO.hour.labelR + (short ? 4 : 0));
      var g = '<g class="lb" data-kind="hr" data-key="' + k + '">';
      if (short) {
        g += txt(b[0], b[1] - 6, 39, c, String(h.label[0]).replace("时", ""), "500");
        g += txt(b[0], b[1] + 28, 22.5, "var(--tx2)", toneTxt[h.tone] || "");
      } else {
        var ys = [b[1] - 15, b[1] + 1, b[1] + 16], fs = [12, 11, 10.5], co = [c, c, "var(--tx2)"], wt = ["600", "500", ""];
        h.label.forEach(function (L, j) { g += txt(b[0], ys[j], fs[j], co[j], L, wt[j]); });
      }
      hl += g + "</g>";
    });
    document.getElementById("dirlabels").innerHTML = dl;
    document.getElementById("hourlabels").innerHTML = hl;
    if (window.CM && window.CM.repaint) window.CM.repaint();
  }

  function renderHubText(short) {
    var L = G.hubLayout(short), h = "";
    L.texts.forEach(function (t) {
      h += '<text x="' + t.x + '" y="' + t.y + '" font-size="' + t.fs + '"' +
        (t.w ? ' font-weight="' + t.w + '"' : '') + (t.ls ? ' letter-spacing="' + t.ls + '"' : '') +
        ' fill="' + t.fill + '">' + esc(t.t) + '</text>';
    });
    L.rects.forEach(function (r) {
      if (r.line) h += '<line x1="' + r.x + '" y1="' + r.y + '" x2="' + (r.x + r.w) + '" y2="' + r.y + '" stroke="' + r.fill + '" stroke-width="' + r.h + '"/>';
      else h += '<rect x="' + r.x + '" y="' + r.y + '" width="' + r.w + '" height="' + r.h + '" rx="' + (r.h / 2) + '" fill="' + r.fill + '" fill-opacity="' + r.op + '"/>';
    });
    document.getElementById("hubtext").innerHTML = h;
    var tbtn = document.getElementById("hubToggleBtn"), badge = document.getElementById("hexBadge");
    var hasHex = !!(STATE.activeHex && STATE.activeHex.ben);
    if (tbtn) { tbtn.hidden = !hasHex; tbtn.textContent = STATE.hubShowHex ? "看今日" : "看卦象"; }
    if (badge) { badge.hidden = !hasHex; if (hasHex) badge.textContent = "卦：" + STATE.activeHex.ben.name; }
  }

  /* 移动端双轴指南针（防抖滞后 + 反向转文字） */
  window.CM = (function () {
    var g = document.getElementById("dirrot"); if (!g) return null;
    var S = { live: false, rot: 0, target: 0, raf: 0, sawAbs: false, lastT: 0, lastFrameT: 0 };
    var lastUseTop = true;
    function norm(d) { return ((d + 180) % 360 + 360) % 360 - 180; }
    function apply(rot) {
      g.setAttribute("transform", "rotate(" + rot.toFixed(2) + " 450 450)");
      var R = refs(), lns = g.querySelectorAll('g.lb[data-kind="dir"]');
      for (var i = 0; i < lns.length; i++) {
        var s = R.DIR[lns[i].getAttribute("data-key")]; if (!s) continue;
        var a = pt(s.mid, GEO.dir.labelR);
        lns[i].setAttribute("transform", "rotate(" + (-rot).toFixed(2) + " " + a[0] + " " + a[1] + ")");
      }
    }
    function tick() {
      var now = performance.now(), dt = S.lastFrameT ? (now - S.lastFrameT) / 1000 : 0.0167;
      S.lastFrameT = now; if (!(dt > 0.002)) dt = 0.0167; if (dt > 0.1) dt = 0.1;
      var k = 1 - Math.exp(-dt / 0.075), d = norm(S.target - S.rot);
      if (Math.abs(d) < 0.08) { S.rot = S.target; apply(S.rot); S.raf = 0; return; }
      S.rot += d * k; apply(S.rot); S.raf = requestAnimationFrame(tick);
    }
    function onOrient(e) {
      var hasA = typeof e.alpha === "number" && e.alpha !== null;
      if (e.type === "deviceorientationabsolute") { if (hasA) S.sawAbs = true; }
      else if (S.sawAbs) return;
      var h = null;
      if (typeof e.webkitCompassHeading === "number" && !isNaN(e.webkitCompassHeading)) h = e.webkitCompassHeading;
      else if (hasA) {
        var rad = Math.PI / 180, x = (e.beta || 0) * rad, y = (e.gamma || 0) * rad, z = e.alpha * rad;
        var cX = Math.cos(x), sX = Math.sin(x), cY = Math.cos(y), sY = Math.sin(y), cZ = Math.cos(z), sZ = Math.sin(z);
        var yX = -sZ * cX, yY = cZ * cX, zX = cZ * sY + sZ * sX * cY, zY = sZ * sY - cZ * sX * cY;
        var tl = Math.hypot(yX, yY), fl = Math.hypot(zX, zY);
        lastUseTop = lastUseTop ? !(fl > tl + 0.06) : (tl > fl + 0.06);
        var ang = lastUseTop ? Math.atan2(yX, yY) : Math.atan2(-zX, -zY);
        h = ((ang * 180 / Math.PI) + 360 + ((screen.orientation && screen.orientation.angle) || 0)) % 360;
      }
      if (h == null) return;
      S.live = true; S.target = -h; if (!S.raf) S.raf = requestAnimationFrame(tick);
    }
    var ua = navigator.userAgent || "";
    var isIOS = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
    if ((/Android|iPhone|iPod|HarmonyOS|Mobile/i.test(ua) || isIOS) && "DeviceOrientationEvent" in window) {
      var go = function () {
        window.addEventListener("deviceorientationabsolute", onOrient, true);
        window.addEventListener("deviceorientation", onOrient, true);
      };
      if (isIOS && typeof DeviceOrientationEvent.requestPermission === "function") {
        var once = function () {
          document.removeEventListener("pointerdown", once, true);
          DeviceOrientationEvent.requestPermission().then(function (r) { if (r === "granted") go(); }).catch(function () {});
        };
        document.addEventListener("pointerdown", once, true);
      } else go();
    }
    return { repaint: function () { apply(S.rot); } };
  })();

  /* 交叉判读 & 奇门八宫表 */
  function dirPairBlock(k) {
    var R = refs(), hs = G.MAP[k] || [], pick = (R.TASKS || []).filter(function (t) { return t.dir === k; })[0];
    var body = pick
      ? '<div class="xn">' + esc(pick.name + " · " + pick.slot) + '</div><div class="xn2">' + esc(pick.note || "") + '</div>'
      : '<div class="xn2">这个方向今天没进首选卡，轻事路过可以，重事往首选方挪。</div>';
    var list = hs.map(function (hk) {
      var s = R.HOUR[hk]; if (!s) return "";
      return '<span class="xnitem" style="color:' + toneOf(s.tone) + '">' + esc(s.label[0]) + ' ' + esc(s.label[1]) + '</span>';
    }).join("");
    return '<div class="sec xnote"><h3>这个方向配什么时辰</h3>' + body + (list ? '<div class="xnlist">' + list + '</div>' : '') + '</div>';
  }
  function hourPairBlock(k) {
    var R = refs(), all = (R.TASKS || []).filter(function (t) { return (t.hours || []).indexOf(k) >= 0; });
    var body = all.length
      ? all.map(function (t) { return '<div class="xn">' + esc(t.name + " · " + t.slot) + '</div><div class="xn2">' + esc(t.note || "") + '</div>'; }).join("")
      : '<div class="xn2">这一段按本位与最佳宫走就行，重事看上面排好的行动卡。</div>';
    return '<div class="sec xnote"><h3>这个时辰该去哪边</h3>' + body + '</div>';
  }
  function qimenTableHTML() {
    var b = STATE.bundle, qm = b && b.meta && b.meta.qimenNow;
    if (!qm) return "";
    var pMap = {}, list = qm.palaces || qm.gong || qm;
    if (Array.isArray(list)) list.forEach(function (p) { if (p && p.num) pMap[p.num] = p; });
    else if (list && typeof list === "object") pMap = list;
    var order = [4, 9, 2, 3, 5, 7, 8, 1, 6];
    var cells = order.map(function (num) {
      var p = pMap[num];
      if (num === 5 || !p) {
        return '<div class="qm-cell center"><b>中五宫</b><span>' + esc((p && p.earthStem) || (qm.juLabel || qm.ju || "天禽寄坤")) + '</span></div>';
      }
      var flags = [];
      if (p.isEmpty) flags.push('<span class="qk">空</span>');
      if (p.isHorse) flags.push('<span class="qk">马</span>');
      if (p.menPo) flags.push('<span class="qf">迫</span>');
      if (p.jiXing) flags.push('<span class="qf">刑</span>');
      return '<div class="qm-cell"><div class="qt"><span>' + esc((p.name || "") + " " + (p.dir || "")) + '</span><span>' + esc((p.heavenStem || "") + "/" + (p.earthStem || "")) + '</span></div>' +
        '<div class="qm">' + esc((p.door || "") + " · " + (p.deity || "") + " · " + (p.star || "")) + '</div>' +
        (flags.length ? '<div>' + flags.join(" ") + '</div>' : '') + '</div>';
    }).join("");
    var hLabel = (Sc && Sc.HOUR_CN[STATE.focusHourKey]) || STATE.focusHourKey;
    return '<details class="qm-wrap"><summary>展开 ' + esc(hLabel) + ' 实时奇门八宫盘面</summary><div class="qm-grid">' + cells + '</div></details>';
  }

  function h_views(d) {
    if (!d || !d.views || !d.views.length) return "";
    var rows = d.views.map(function (v) {
      return '<div class="vw" data-st="' + esc(v.st || "") + '"><span class="s">' + esc(v.s) + '</span><span class="t">' + esc(v.t) + '</span></div>';
    }).join("");
    return '<div class="sec views-block"><h3>四派各自结论（各说各的，不和稀泥）</h3><div class="vw-wrap">' + rows +
      (d.diff ? '<div class="vw-split"><b>分歧：</b>' + esc(d.diff) + '</div>' : '') +
      (d.agree ? '<div class="vw-merge"><b>同指：</b>' + esc(d.agree) + '</div>' : '') + '</div></div>';
  }

  function renderDetail(d, tone, extra, logCtx) {
    if (!d) return;
    var cells = [];
    if (d.good && d.good.length) cells.push('<div class="sec"><h3>适宜做什么</h3><ul>' + d.good.map(function (x) { return '<li class="g">' + esc(x) + '</li>'; }).join("") + '</ul></div>');
    if (d.bad && d.bad.length) cells.push('<div class="sec"><h3>不适宜做什么</h3><ul>' + d.bad.map(function (x) { return '<li class="b">' + esc(x) + '</li>'; }).join("") + '</ul></div>');
    if (d.time) cells.push('<div class="sec"><h3>推荐时段</h3><div class="one">' + esc(d.time) + '</div></div>');
    if (d.place) cells.push('<div class="sec"><h3>去什么类型的地方</h3><div class="one">' + esc(d.place) + '</div></div>');
    if (d.warn) cells.push('<div class="sec"><h3>实际要防</h3><div class="one warn">' + esc(d.warn) + '</div></div>');
    var rem = cells.length % 3;
    if (cells.length && rem) cells[cells.length - 1] = cells[cells.length - 1].replace('class="sec"', 'class="sec fill' + (3 - rem + 1) + '"');
    var evi = (d.evi && d.evi.length) ? '<div class="sec evi-block"><h3>依据</h3><div class="evi">' + d.evi.map(function (x) { return '<div>' + esc(x) + '</div>'; }).join("") + '</div></div>' : "";
    var isHub = (d === refs().HUB.detail);
    var isExpanded = panel.classList.contains("tall") || panel.classList.contains("expanded");
    var peekLabel = isHub ? ("今天概览 · " + (d.tag || "点此展开")) : d.name;
    var sheetBtnTxt = isExpanded ? "收起" : "展开";
    panel.innerHTML = '<div class="sheethead"><div class="grab"></div><div class="peek-title">' + esc(peekLabel) + '</div><button class="sheetclose" type="button">' + sheetBtnTxt + '</button></div>' +
      '<div class="dhead"><h2 class="pname">' + esc(d.name) + '</h2>' +
      '<span class="tag" style="background:' + toneBgOf(tone) + ';color:' + toneOf(tone) + '">' + esc(d.tag || "") + '</span>' +
      '<button class="quick-log" id="btnQuickLog" type="button">记一笔</button></div>' +
      '<p class="pmeta">' + esc(d.meta || "") + '</p>' +
      '<p class="verdict" id="vd">' + esc(d.verdict || "") + '</p>' +
      (extra || "") + h_views(d) + '<div class="dgrid">' + cells.join("") + evi + '</div>' + qimenTableHTML();
    var ql = document.getElementById("btnQuickLog");
    if (ql) ql.onclick = function () {
      if (window.__QJ_OPEN_LEDGER__) window.__QJ_OPEN_LEDGER__(logCtx || { target: d.name, rating: d.tag });
    };
    if (STATE.narrow && !isHub) {
      if (!panel.classList.contains("expanded")) panel.classList.add("tall");
      var sb = panel.querySelector(".sheetclose");
      if (sb) sb.textContent = "收起";
    }
  }

  window.__QJ_RENDER__ = {
    renderDirRing: renderDirRing, renderHourRing: renderHourRing,
    renderNowMark: renderNowMark, renderRingLabels: renderRingLabels,
    renderHubText: renderHubText, renderDetail: renderDetail,
    dirPairBlock: dirPairBlock, hourPairBlock: hourPairBlock
  };
})();

/* ---------- 场景栏、日期导航、自定义日历(1900-2100)、抽屉手势、主启动 ---------- */
(function () {
  "use strict";
  var Q = window.QJE || {};
  var Cal = Q.Calendar, Nat = Q.Natal, Sc = Q.Scenes;
  var STATE = window.__QJ_STATE__;
  var G = window.__QJ_GEO__;
  var RND = window.__QJ_RENDER__;
  var esc = G.esc, toneOf = G.toneOf;
  var panel = document.getElementById("panel");
  var _today = G.todayISO();

  function refs() { return window.__QJ_REFS__(); }

  /* 绑定扇区与文字事件 */
  function bindSectors() {
    var sel = document.querySelectorAll(".sector, .lb");
    for (var i = 0; i < sel.length; i++) {
      (function (p) {
        if (p.__sb) return; p.__sb = 1;
        var kind = p.getAttribute("data-kind"), key = p.getAttribute("data-key");
        p.addEventListener("mouseenter", function () {
          if (STATE.touch || STATE.pinned) return;
          if (kind === "dir") showDir(key, false); else showHour(key, false);
        });
        p.addEventListener("mouseleave", function () {
          if (STATE.touch || STATE.pinned) return;
          clearLit(); RND.renderDetail(refs().HUB.detail, refs().HUB.tone);
        });
        p.addEventListener("click", function () {
          if (STATE.pinned && STATE.pinned.kind === kind && STATE.pinned.key === key) { showHub(); return; }
          STATE.pinned = { kind: kind, key: key }; STATE.pinnedIndex = -1;
          if (kind === "dir") showDir(key, true); else showHour(key, true);
        });
      })(sel[i]);
    }
  }
  function paintLit(dk, hk) {
    var nodes = document.querySelectorAll(".sector, .acc, .lb");
    for (var i = 0; i < nodes.length; i++) {
      var p = nodes[i], kind = p.getAttribute("data-kind"), key = p.getAttribute("data-key");
      var hit = kind === "dir" ? dk.indexOf(key) > -1 : hk.indexOf(key) > -1;
      p.classList.remove("active", "dim"); p.classList.add(hit ? "active" : "dim");
    }
  }
  function clearLit() {
    var nodes = document.querySelectorAll(".sector, .acc, .lb");
    for (var i = 0; i < nodes.length; i++) nodes[i].classList.remove("active", "dim");
    var cards = document.querySelectorAll(".tlcard");
    for (var j = 0; j < cards.length; j++) cards[j].classList.remove("active");
  }
  function showHub() {
    STATE.pinned = null; STATE.pinnedIndex = -1; clearLit();
    var R = refs(); RND.renderDetail(R.HUB.detail, R.HUB.tone);
  }
  function showDir(k) {
    var R = refs(), d = R.DIR[k]; if (!d) return;
    paintLit([k], []);
    RND.renderDetail(d.detail, d.tone, RND.dirPairBlock(k), { target: (Sc && Sc.DIR_CN[k]) || k, rating: d.detail.tag });
  }
  function showHour(k) {
    var R = refs(), h = R.HOUR[k]; if (!h) return;
    paintLit([], [k]);
    RND.renderDetail(h.detail, h.tone, RND.hourPairBlock(k), { target: (Sc && Sc.HOUR_CN[k]) || k, rating: h.detail.tag });
  }
  function showTask(idx) {
    var R = refs(), t = R.TASKS[idx]; if (!t) return;
    paintLit([t.dir], t.hours || []);
    var cards = document.querySelectorAll(".tlcard");
    for (var i = 0; i < cards.length; i++) cards[i].classList.toggle("active", i === idx);
    var di = R.DIR[t.dir], hi = R.HOUR[(t.hours || [])[0]];
    var dTag = di && di.detail ? di.detail.tag : "";
    var hName = hi && hi.detail ? hi.detail.name.split(" · ")[0] : "";
    var dName = (Sc && Sc.DIR_CN[t.dir]) || t.dir;
    var crispVerdict = "这张卡把" + (hName ? hName + "和" : "") + dName + "配在一起" +
      (dTag ? "（方位评级：" + dTag + "）" : "") +
      (t.note ? "，落地做法：" + t.note.replace(/[。！]+$/, "") + "。" : "。");
    var detail = {
      name: t.name + " · " + t.slot,
      meta: "场景行动卡 ｜ 方位 " + (di ? di.detail.name : t.dir) + " ｜ 时辰 " + (hi ? hi.detail.name : ""),
      tag: t.slot,
      verdict: crispVerdict,
      good: di ? di.detail.good : [], bad: di ? di.detail.bad : [],
      place: di ? di.detail.place : "", time: hi ? hi.detail.time : "", warn: di ? di.detail.warn : "",
      evi: (di ? di.detail.evi.slice(0, 2) : []).concat(hi ? hi.detail.evi.slice(0, 1) : [])
    };
    RND.renderDetail(detail, t.tone, "", { target: t.slot, rating: t.name });
  }

  function renderTasks() {
    var R = refs(), grid = document.getElementById("tlgrid");
    grid.innerHTML = (R.TASKS || []).map(function (t, i) {
      return '<div class="tlcard" data-idx="' + i + '"><div class="tltime">' + esc(t.name) +
        '</div><div class="tlword" style="color:' + toneOf(t.tone) + '">' + esc(t.slot) +
        '</div><div class="tlnote">' + esc(t.note || "") + '</div></div>';
    }).join("");
    Array.prototype.forEach.call(grid.querySelectorAll(".tlcard"), function (card) {
      card.onclick = function () {
        var idx = +card.getAttribute("data-idx");
        if (STATE.pinned === "task" && STATE.pinnedIndex === idx) { showHub(); return; }
        STATE.pinned = "task"; STATE.pinnedIndex = idx; showTask(idx);
      };
    });
  }

  function renderHeader() {
    var R = refs(), c = R.CHART;
    document.getElementById("dbDate").textContent = c.date + " " + (c.weekday || "");
    document.getElementById("dbToday").disabled = (c.date === _today);
    document.getElementById("h1").innerHTML = "<b>" + esc(c.date) + "</b> " + esc(c.weekday || "") + " · " + esc(c.question || "");
    document.getElementById("sub").innerHTML =
      '<i class="k">外环 方位·8</i><i class="k">内环 时辰·12</i>' +
      '<i class="k">四柱</i>' + esc(c.pillars) + '<i class="k">日空</i>' + esc(c.kong);
    document.getElementById("hdnote").innerHTML = "<b>" + esc(c.verdictLine || "") + '</b><span class="sep">·</span>' + esc(c.bestWindow || "");
    document.getElementById("foot").textContent = c.foot || "";
    document.getElementById("tlhead").textContent = (Sc ? Sc.getScene(STATE.sceneId).name : "") + " · 行动卡";
    document.getElementById("modeNow").classList.toggle("active", STATE.viewMode === "now");
    document.getElementById("modeAll").classList.toggle("active", STATE.viewMode === "allday");
    Array.prototype.forEach.call(document.querySelectorAll(".sc-pill"), function (el) {
      el.classList.toggle("active", el.getAttribute("data-sc") === STATE.sceneId);
    });
  }

  /* 场景胶囊栏 */
  (function initSceneBar() {
    var wrap = document.getElementById("scPills");
    if (!wrap || !Sc) return;
    wrap.innerHTML = Sc.SCENES.map(function (s) {
      return '<button type="button" class="sc-pill" data-sc="' + s.id + '">' + esc(s.icon) + " " + esc(s.short) + '</button>';
    }).join("");
    wrap.addEventListener("click", function (e) {
      var b = e.target.closest(".sc-pill"); if (!b) return;
      STATE.sceneId = b.getAttribute("data-sc");
      G.lsWrite(G.LS_SCENE, STATE.sceneId);
      rebuild(0);
    });
    document.getElementById("modeNow").onclick = function () {
      STATE.viewMode = "now";
      STATE.focusHourKey = (STATE.selDate === _today) ? G.nowHourKey() : "wu";
      rebuild(0);
    };
    document.getElementById("modeAll").onclick = function () { STATE.viewMode = "allday"; rebuild(0); };
    document.getElementById("hubToggleBtn").onclick = function () {
      STATE.hubShowHex = !STATE.hubShowHex;
      RND.renderHubText(STATE.narrow);
    };
    document.getElementById("hexBadge").onclick = function () {
      if (window.__QJ_OPEN_LIUYAO__) window.__QJ_OPEN_LIUYAO__();
    };
  })();

  /* 核心重建（瞬时实时计算） */
  function rebuild(slideDir) {
    if (!Sc) return;
    var prof = Nat && Nat.getProfile ? Nat.getProfile() : null;
    var bundle = Sc.buildDayView(STATE.selDate, STATE.sceneId, STATE.viewMode, STATE.focusHourKey, prof, STATE.activeHex);
    STATE.bundle = bundle;
    window.__QJ_REFS__(bundle);
    STATE.pinned = null; STATE.pinnedIndex = -1;
    renderHeader();
    RND.renderDirRing();
    RND.renderHourRing();
    RND.renderNowMark();
    RND.renderRingLabels(STATE.narrow);
    RND.renderHubText(STATE.narrow);
    renderTasks();
    bindSectors();
    clearLit();
    RND.renderDetail(bundle.hub.detail, bundle.hub.tone);
    panel.classList.remove("tall", "expanded");
    try { history.replaceState(null, "", "#" + STATE.selDate); } catch (e) {}
    if (slideDir) {
      var targets = document.querySelectorAll(".hd,.disc,.tl");
      var dx = slideDir > 0 ? 46 : -46;
      Array.prototype.forEach.call(targets, function (el) {
        if (el.animate) el.animate([{ transform: "translateX(" + dx + "px)", opacity: 0.6 }, { transform: "translateX(0)", opacity: 1 }], { duration: 220, easing: "cubic-bezier(.22,.61,.36,1)" });
      });
    }
    if (window.__QAI_SYNC__) window.__QAI_SYNC__();
  }

  function goDate(iso) {
    iso = G.clampDate(iso);
    if (iso === STATE.selDate) return;
    var dir = iso > STATE.selDate ? 1 : -1;
    STATE.selDate = iso;
    rebuild(dir);
  }

  document.getElementById("dbPrev").onclick = function () { goDate(G.shiftISO(STATE.selDate, -1)); };
  document.getElementById("dbNext").onclick = function () { goDate(G.shiftISO(STATE.selDate, 1)); };
  document.getElementById("dbToday").onclick = function () { STATE.focusHourKey = G.nowHourKey(); goDate(_today); };
  document.getElementById("hubcircle").onclick = showHub;
  document.getElementById("help").onclick = function () { document.getElementById("helpbox").hidden = false; };
  Array.prototype.forEach.call(document.querySelectorAll("[data-close]"), function (b) {
    b.onclick = function () { document.getElementById(b.getAttribute("data-close")).hidden = true; };
  });
  Array.prototype.forEach.call(document.querySelectorAll(".modal-mask"), function (m) {
    m.onclick = function (e) { if (e.target === m) m.hidden = true; };
  });

  /* 1900-2100 自绘日历 */
  var calWrap = document.getElementById("dcalWrap"), calBox = document.getElementById("dcal");
  var calY = 2026, calM = 0;
  function buildCal(y, m) {
    calY = Math.max(1900, Math.min(2100, y));
    calM = m;
    if (calM < 0) { calM = 11; calY = Math.max(1900, calY - 1); }
    if (calM > 11) { calM = 0; calY = Math.min(2100, calY + 1); }
    var lead = new Date(calY, calM, 1).getDay(), days = new Date(calY, calM + 1, 0).getDate();
    var cells = "";
    for (var i = 0; i < lead; i++) cells += "<span></span>";
    for (var d = 1; d <= days; d++) {
      var iso = calY + "-" + String(calM + 1).padStart(2, "0") + "-" + String(d).padStart(2, "0");
      var cls = iso === STATE.selDate ? "sel" : (iso === _today ? "td" : "");
      cells += '<button type="button" class="' + cls + '" data-d="' + iso + '">' + d + '</button>';
    }
    calBox.innerHTML = '<div class="hd"><div class="navg"><button data-y="-1">«</button><button data-m="-1">‹</button></div>' +
      '<b>' + calY + ' 年 ' + (calM + 1) + ' 月</b>' +
      '<div class="navg"><button data-m="1">›</button><button data-y="1">»</button></div></div>' +
      '<div class="wd"><span>日</span><span>一</span><span>二</span><span>三</span><span>四</span><span>五</span><span>六</span></div>' +
      '<div class="gr">' + cells + '</div>' +
      '<div class="ft"><span class="m">支持 1900–2100 任意一天</span><button class="btn sm" data-today="1">今天</button><button class="btn sm" data-x="1">关闭</button></div>';
  }
  calWrap.onclick = function (e) {
    if (e.target === calWrap) { calWrap.hidden = true; return; }
    var b = e.target.closest("button"); if (!b) return;
    if (b.dataset.y) buildCal(calY + (+b.dataset.y), calM);
    else if (b.dataset.m) buildCal(calY, calM + (+b.dataset.m));
    else if (b.dataset.today) { calWrap.hidden = true; goDate(_today); }
    else if (b.dataset.x) calWrap.hidden = true;
    else if (b.dataset.d) { calWrap.hidden = true; goDate(b.dataset.d); }
  };
  document.getElementById("dbPick").onclick = function () {
    var p = STATE.selDate.split("-").map(Number); buildCal(p[0], p[1] - 1); calWrap.hidden = false;
  };

  /* 手机三档抽屉 + 返回键拦截 + 左右滑换日 */
  var drag = false, y0 = 0, h0 = 0, dy = 0, idx0 = 0, STOPS = [0.30, 0.42, 0.88];
  function curStop() { return panel.classList.contains("expanded") ? 2 : (panel.classList.contains("tall") ? 1 : 0); }
  function setStop(i) {
    i = Math.max(0, Math.min(2, i)); panel.style.removeProperty("height");
    panel.classList.toggle("tall", i === 1); panel.classList.toggle("expanded", i === 2);
    var sb = panel.querySelector(".sheetclose");
    if (sb) sb.textContent = i === 0 ? "展开" : "收起";
  }
  panel.addEventListener("click", function (e) {
    if (e.target.closest(".sheetclose")) {
      if (curStop() === 0) setStop(1);
      else { showHub(); setStop(0); }
      return;
    }
    if (STATE.narrow && e.target.closest(".sheethead")) {
      setStop(curStop() === 0 ? 1 : (curStop() === 1 ? 2 : 0));
    }
  });
  panel.addEventListener("touchstart", function (e) {
    if (!STATE.narrow || e.target.closest(".sheetclose")) return;
    var r = panel.getBoundingClientRect(), y = e.touches[0].clientY;
    if (!e.target.closest(".grab") && y > r.top + 48) return;
    drag = true; dy = 0; y0 = y; idx0 = curStop(); h0 = r.height; panel.style.transition = "none";
  }, { passive: true });
  document.addEventListener("touchmove", function (e) {
    if (!drag) return; dy = y0 - e.touches[0].clientY;
    panel.style.height = Math.max(120, Math.min(window.innerHeight * 0.88, h0 + dy)) + "px";
  }, { passive: true });
  document.addEventListener("touchend", function () {
    if (!drag) return; drag = false; panel.style.removeProperty("transition"); panel.style.removeProperty("height");
    if (Math.abs(dy) < 12) setStop((idx0 + 1) % 3); else setStop(idx0 + (dy > 0 ? 1 : -1));
  });
  var sx = 0, sy = 0, sw = false;
  document.addEventListener("touchstart", function (e) {
    STATE.touch = true;
    if (e.touches.length !== 1 || e.target.closest("#panel,#tlgrid,#scenebar,.modal-mask,#qai-root")) { sw = false; return; }
    sw = true; sx = e.touches[0].clientX; sy = e.touches[0].clientY;
  }, { passive: true });
  document.addEventListener("touchend", function (e) {
    if (!sw) return; sw = false;
    var t = e.changedTouches[0], dx = t.clientX - sx, dyy = t.clientY - sy;
    if (Math.abs(dx) > 60 && Math.abs(dyy) < Math.abs(dx) * 0.6) goDate(G.shiftISO(STATE.selDate, dx > 0 ? -1 : 1));
  }, { passive: true });

  window.addEventListener("resize", function () {
    var nw = window.innerWidth <= 860;
    if (nw !== STATE.narrow) { STATE.narrow = nw; RND.renderRingLabels(nw); RND.renderHubText(nw); }
  });
  setInterval(function () { if (STATE.selDate === _today) RND.renderNowMark(); }, 5000);

  window.__QJ_REBUILD__ = rebuild;
  window.QJ_APP = {
    getState: function () { return STATE; },
    getCurrentBundle: function () { return STATE.bundle; },
    getActiveHex: function () { return STATE.activeHex; },
    setHubHex: function (hx) { STATE.activeHex = hx; STATE.hubShowHex = !!hx; rebuild(0); },
    openAIWithPrompt: function (text) { if (window.__QAI_OPEN_WITH__) window.__QAI_OPEN_WITH__(text); }
  };

  rebuild(0);
})();

/* ---------- 三大功能弹窗：起一卦 / 复盘本 / 命盘与AI接口 ---------- */
(function () {
  "use strict";
  var Q = window.QJE || {};
  var Ly = Q.Liuyao, Nat = Q.Natal, Sc = Q.Scenes;
  var STATE = window.__QJ_STATE__;
  var G = window.__QJ_GEO__;
  var esc = G.esc;

  function saveHexList() { G.lsWrite(G.LS_HEX, STATE.hexList.slice(0, 60)); }
  function saveLedger() { G.lsWrite(G.LS_LEDGER, STATE.ledger.slice(0, 300)); }

  /* ======== 1. 六爻起卦 Modal（原盘锁定 + 逐爻摇铜钱动画） ======== */
  var tossState = { q: "", coins: [], justCast: false };
  function tossOneCoinVal() {
    var arr = new Uint8Array(3);
    if (window.crypto && window.crypto.getRandomValues) window.crypto.getRandomValues(arr);
    else { for (var i = 0; i < 3; i++) arr[i] = Math.floor(Math.random() * 256); }
    var sum = 0;
    for (var j = 0; j < 3; j++) sum += (arr[j] & 1) ? 3 : 2; // 3=正(阳) 2=背(阴)
    return { val: sum, faces: [(arr[0] & 1), (arr[1] & 1), (arr[2] & 1)] };
  }
  function normalizeHexForUI(hx, q) {
    if (!hx) return null;
    if (!hx.id) hx.id = "hx_" + Date.now() + "_" + Math.floor(Math.random() * 999);
    if (!hx.createdAt) hx.createdAt = new Date().toISOString();
    if (!hx.question) hx.question = q || "";
    hx.ben = { name: hx.benGua.name, lines: hx.baseBits, dyn: (hx.movingPositions || []).map(function (p) { return p - 1; }), note: hx.benGua.palace || "" };
    hx.bian = hx.bianGua ? { name: hx.bianGua.name, lines: hx.changedBits || hx.baseBits, dyn: [], note: hx.bianGua.palace || "" } : null;
    hx.summary = hx.benGua.brief || (hx.bianGua ? "变" + hx.bianGua.name : "六爻安静");
    return hx;
  }
  function renderLyTable(hx) {
    if (!hx || !hx.lines) return "";
    var rows = hx.lines.slice().reverse().map(function (ln) {
      var bar = ln.isYang ? '<i></i>' : '<i></i><i></i>';
      var fu = ln.fuShen ? esc(ln.fuShen.liuQin + ln.fuShen.gz) : "";
      var ch = ln.changed ? esc(ln.changed.liuQin + " " + ln.changed.gz) : "";
      var sy = ln.isShi ? '<b style="color:var(--good)">世</b>' : (ln.isYing ? '<span style="color:var(--warn)">应</span>' : "");
      return '<tr><td>' + esc(ln.sixGod || "") + '</td><td>' + fu + '</td><td>' + esc(ln.liuQin) + ' ' + esc(ln.gz) + '</td>' +
        '<td>' + sy + '</td><td><span class="ly-yao' + (ln.isMoving ? ' mv' : '') + '">' + bar + '</span> ' + (ln.isMoving ? '动' : '') + '</td>' +
        '<td>' + ch + '</td><td>' + esc((ln.tags || []).slice(0, 2).join(" ")) + '</td></tr>';
    }).join("");
    return '<div class="ly-tbl-wrap"><table class="ly-table"><thead><tr><th>六神</th><th>伏神</th><th>纳甲</th><th>世应</th><th>爻象</th><th>变爻</th><th>状态</th></tr></thead><tbody>' + rows + '</tbody></table></div>';
  }
  function renderPlainReadingCard(hx) {
    if (!hx || !Ly || typeof Ly.plainReading !== "function") return "";
    var pr = null;
    try { pr = Ly.plainReading(hx, STATE.sceneId); } catch (e) { return ""; }
    if (!pr) return "";
    if (typeof pr === "string") {
      return '<div class="ly-plain"><div class="lp-why">' + esc(pr) + '</div></div>';
    }
    var head = pr.verdict || pr.headline || pr.tendency || pr.summary || pr.title || "";
    var why = pr.why || pr.reason || pr.explain || pr.detail || "";
    var act = pr.action || pr.advice || pr.todo || pr.next || "";
    if (!head && !why && !act) return "";
    return '<div class="ly-plain">' +
      (head ? '<div class="lp-head">' + esc(head) + '</div>' : '') +
      (why ? '<p class="lp-why">' + esc(Array.isArray(why) ? why.join("；") : why) + '</p>' : '') +
      (act ? '<p class="lp-act">当下动作：' + esc(Array.isArray(act) ? act.join("；") : act) + '</p>' : '') +
      '</div>';
  }
  function renderLyModal(active, lastFaces) {
    var bd = document.getElementById("lyBody");
    var qVal = tossState.q || (active && active.question) || "";
    var faces = lastFaces || [1, 0, 1];
    var examples = ["今晚出门约会顺不顺？", "这个合作下周能敲定吗？", "今天适合去健身房还是夜跑？", "这件事我该先开口还是再等两天？"];
    var progHTML = "";
    if (tossState.coins.length && !active) {
      progHTML = '<div class="ly-progress">' + tossState.coins.map(function (c, i) {
        var yang = c === 7 || c === 9, mv = c === 6 || c === 9;
        return '<div class="ly-pline"><span>第' + (i + 1) + '爻</span><div class="ly-pbar' + (mv ? ' moving' : '') + '">' +
          (yang ? '<i></i>' : '<i></i><i></i>') + '</div><span>' + (mv ? (yang ? '老阳(动)' : '老阴(动)') : (yang ? '少阳' : '少阴')) + '</span></div>';
      }).join("") + '</div>';
    }
    var curHTML = "";
    if (active) {
      var plainCard = renderPlainReadingCard(active);
      curHTML = '<div style="background:var(--bg2);border-radius:12px;padding:11px;margin-top:10px">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">' +
        '<div><b>' + esc(active.benGua.name) + '</b>' + (active.bianGua ? ' → <b>' + esc(active.bianGua.name) + '</b>' : '（六爻安静）') +
        '<div style="font-size:11.5px;color:var(--tx3)">' + esc(active.dateStr + " " + active.hour + "时 · " + active.benGua.palace + " · 日空 " + (active.dayKong || []).join("")) + '</div></div>' +
        '<div style="display:flex;gap:6px">' +
        '<button class="btn sm good" id="lyPinBtn">放到圆心</button>' +
        '<button class="btn sm primary" id="lyAskBtn">让 AI 解这一卦</button></div></div>' +
        (plainCard || ('<p style="font-size:12.5px;margin:7px 0;color:var(--tx2)">' + esc(active.benGua.brief || "") + '</p>')) +
        '<details class="ly-details"><summary>展开专业装卦表（纳甲/伏神/旺衰）</summary>' + renderLyTable(active) + '</details></div>';
    }
    var histHTML = STATE.hexList.length ? '<div class="ly-hist"><div style="font-size:12px;color:var(--tx3);margin-bottom:6px">历史起卦（原盘锁定 · 点开复用，不重摇）</div>' +
      STATE.hexList.slice(0, 12).map(function (h, idx) {
        return '<div class="ly-hitem"><span class="q"><b>' + esc(h.benGua ? h.benGua.name : "") + '</b> · ' + esc(h.question || "无题") + '</span>' +
          '<button class="btn sm" data-hload="' + idx + '">查看</button>' +
          '<button class="btn sm danger" data-hdel="' + idx + '">删</button></div>';
      }).join("") + '</div>' : "";
    var isDone6 = !!(tossState.justCast && active);
    bd.innerHTML =
      '<div class="ly-row"><input id="lyQ" class="ly-input" placeholder="先写清楚一件具体事（一件事只起一卦）" value="' + esc(qVal) + '"></div>' +
      '<div class="ly-examples">' + examples.map(function (ex) { return '<button type="button" class="ly-chip" data-ex="' + esc(ex) + '">' + esc(ex) + '</button>'; }).join("") + '</div>' +
      '<div class="ly-coins">' + faces.map(function (f) { return '<div class="coin' + (f ? ' yang' : '') + '">' + (f ? '阳' : '阴') + '</div>'; }).join("") + '</div>' +
      '<div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap">' +
      '<button class="btn" id="lyTossOne"' + (isDone6 ? ' disabled' : '') + '>' + (isDone6 ? '已成卦 (6/6)' : ('摇一爻 (' + tossState.coins.length + '/6)')) + '</button>' +
      '<button class="btn primary" id="lyCastAll">一键起六爻</button>' +
      ((tossState.coins.length || isDone6) ? '<button class="btn sm" id="lyResetToss">' + (isDone6 ? '重摇新卦' : '重置') + '</button>' : '') + '</div>' +
      progHTML + curHTML + histHTML;

    var qInput = document.getElementById("lyQ");
    qInput.oninput = function () { tossState.q = qInput.value; };
    Array.prototype.forEach.call(bd.querySelectorAll("[data-ex]"), function (b) {
      b.onclick = function () { tossState.q = b.dataset.ex; qInput.value = tossState.q; };
    });
    function checkDup(q) {
      var dup = STATE.hexList.filter(function (h) { return h.question === q && h.dateStr === STATE.selDate; })[0];
      if (dup && !confirm("今天你已经为「" + q + "」起过【" + dup.benGua.name + "】了。\n按原盘锁定原则建议直接看原卦；确定要再起新卦吗？")) {
        return dup;
      }
      return null;
    }
    function commitHex(hx, facesNow) {
      normalizeHexForUI(hx, tossState.q.trim() || "今日问事");
      STATE.hexList.unshift(hx); saveHexList();
      STATE.activeHex = hx; tossState.coins = []; tossState.justCast = true;
      window.__QJ_REBUILD__(0);
      renderLyModal(hx, facesNow);
    }
    document.getElementById("lyTossOne").onclick = function () {
      var q = (qInput.value || "").trim() || "今日问事";
      tossState.q = q;
      if (tossState.coins.length === 0) { var dup = checkDup(q); if (dup) { renderLyModal(dup); return; } }
      var t = tossOneCoinVal();
      Array.prototype.forEach.call(bd.querySelectorAll(".coin"), function (c) { c.classList.add("spin"); });
      setTimeout(function () {
        tossState.coins.push(t.val);
        if (tossState.coins.length >= 6 && Ly && Ly.castFromCoins) {
          commitHex(Ly.castFromCoins(tossState.coins.slice(), q, STATE.selDate, new Date().getHours()), t.faces);
        } else {
          renderLyModal(null, t.faces);
        }
      }, 220);
    };
    document.getElementById("lyCastAll").onclick = function () {
      var q = (qInput.value || "").trim() || "今日问事";
      tossState.q = q;
      var dup = checkDup(q); if (dup) { renderLyModal(dup); return; }
      if (Ly && Ly.castRandom) commitHex(Ly.castRandom(q, STATE.selDate, new Date().getHours()), [1, 1, 0]);
    };
    var rst = document.getElementById("lyResetToss");
    if (rst) rst.onclick = function () { tossState.coins = []; tossState.justCast = false; renderLyModal(null); };
    var pin = document.getElementById("lyPinBtn");
    if (pin && active) pin.onclick = function () {
      STATE.activeHex = active; STATE.hubShowHex = true;
      document.getElementById("lyModal").hidden = true;
      window.__QJ_REBUILD__(0);
    };
    var ask = document.getElementById("lyAskBtn");
    if (ask && active) ask.onclick = function () {
      STATE.activeHex = active;
      document.getElementById("lyModal").hidden = true;
      if (window.__QAI_OPEN_WITH__) window.__QAI_OPEN_WITH__("帮我直白解读刚才起的这一卦「" + active.question + "」：" + active.benGua.name + (active.bianGua ? " 变 " + active.bianGua.name : "（六爻安静）") + "。先给倾向再说动作。");
    };
    Array.prototype.forEach.call(bd.querySelectorAll("[data-hload]"), function (b) {
      b.onclick = function () { var hx = STATE.hexList[+b.dataset.hload]; STATE.activeHex = hx; renderLyModal(hx); };
    });
    Array.prototype.forEach.call(bd.querySelectorAll("[data-hdel]"), function (b) {
      b.onclick = function () { STATE.hexList.splice(+b.dataset.hdel, 1); saveHexList(); renderLyModal(STATE.hexList[0] || null); };
    });
  }
  window.__QJ_OPEN_LIUYAO__ = function () {
    document.getElementById("lyModal").hidden = false;
    renderLyModal(STATE.activeHex || STATE.hexList[0] || null);
  };
  document.getElementById("btnLiuyao").onclick = window.__QJ_OPEN_LIUYAO__;

  /* ======== 2. 复盘本 Ledger Modal ======== */
  var lgOutcome = "hit";
  function renderLedger(prefill) {
    var bd = document.getElementById("ledgerBody");
    var list = STATE.ledger;
    var total = list.length;
    var goodRecs = list.filter(function (x) { return /首选|可用|顺手/.test(x.rating || ""); });
    var warnRecs = list.filter(function (x) { return /留意|落空/.test(x.rating || ""); });
    var badRecs = list.filter(function (x) { return /缓一缓|避开/.test(x.rating || ""); });
    var goodHit = goodRecs.length ? Math.round(goodRecs.filter(function (x) { return x.outcome === "hit"; }).length / goodRecs.length * 100) + "%" : "—";
    var warnRate = warnRecs.length ? Math.round(warnRecs.filter(function (x) { return x.outcome === "miss" || x.outcome === "mid"; }).length / warnRecs.length * 100) + "%" : "—";
    var badMiss = badRecs.length ? Math.round(badRecs.filter(function (x) { return x.outcome === "miss"; }).length / badRecs.length * 100) + "%" : "—";
    var scScene = Sc ? Sc.getScene(STATE.sceneId).name : STATE.sceneId;
    var pfTarget = (prefill && prefill.target) || (STATE.bundle ? STATE.bundle.chart.verdictLine : "");
    var pfRating = (prefill && prefill.rating) || "首选";
    bd.innerHTML =
      '<div class="lg-stats">' +
      '<div class="lg-stat"><b>' + total + '</b><span>累计复盘</span></div>' +
      '<div class="lg-stat"><b style="color:var(--good)">' + goodHit + '</b><span>首选/可用顺手 (' + goodRecs.length + ')</span></div>' +
      '<div class="lg-stat"><b style="color:var(--warn)">' + warnRate + '</b><span>留意/落空吻合 (' + warnRecs.length + ')</span></div>' +
      '<div class="lg-stat"><b style="color:var(--bad)">' + badMiss + '</b><span>缓一缓应验踩坑 (' + badRecs.length + ')</span></div></div>' +
      '<div class="lg-form">' +
      '<div class="lg-grid">' +
      '<div class="lg-field"><label>日期</label><input id="lgDate" value="' + esc(STATE.selDate) + '"></div>' +
      '<div class="lg-field"><label>场景</label><input id="lgScene" value="' + esc(scScene) + '"></div>' +
      '<div class="lg-field"><label>方位/时辰/卦象</label><input id="lgTarget" value="' + esc(pfTarget) + '"></div>' +
      '<div class="lg-field"><label>当时评级</label><input id="lgRating" value="' + esc(pfRating) + '"></div></div>' +
      '<div class="lg-field"><label>真实发生了什么？</label><textarea id="lgNote" rows="2" placeholder="例：晚上往东南逛街气氛超好，认识了新朋友 / 某时辰跑起来膝盖有点沉"></textarea></div>' +
      '<div class="lg-outcomes">' +
      '<button type="button" data-out="hit" class="' + (lgOutcome === "hit" ? "sel-hit" : "") + '">顺手</button>' +
      '<button type="button" data-out="mid" class="' + (lgOutcome === "mid" ? "sel-mid" : "") + '">一般</button>' +
      '<button type="button" data-out="miss" class="' + (lgOutcome === "miss" ? "sel-miss" : "") + '">踩坑</button></div>' +
      '<div style="display:flex;gap:8px;justify-content:space-between;flex-wrap:wrap">' +
      '<button class="btn primary" id="lgSaveBtn">保存复盘</button>' +
      '<div style="display:flex;gap:6px"><button class="btn sm" id="lgExp">导出JSON</button><button class="btn sm" id="lgImp">导入JSON</button><input id="lgFile" type="file" accept=".json" hidden></div></div></div>' +
      (list.length ? list.map(function (x, i) {
        var bCol = x.outcome === "hit" ? "var(--good)" : (x.outcome === "miss" ? "var(--bad)" : "var(--warn)");
        var bTxt = x.outcome === "hit" ? "顺手" : (x.outcome === "miss" ? "踩坑" : "一般");
        return '<div class="lg-item"><div class="bd"><div><b>' + esc(x.date) + '</b> · ' + esc(x.scene) + ' · ' + esc(x.target) + ' <span style="color:var(--tx3)">(' + esc(x.rating) + ')</span></div>' +
          '<div style="color:var(--tx2)">' + esc(x.note || "（无备注）") + '</div></div>' +
          '<span class="lg-badge" style="color:' + bCol + ';border:.5px solid ' + bCol + '">' + bTxt + '</span>' +
          '<button class="btn sm danger" data-ldel="' + i + '">删</button></div>';
      }).join("") : '<p class="pf-note" style="text-align:center">还没有复盘记录。点详情页右上角「记一笔」，用真实生活校准哪一派对你最准。</p>');

    Array.prototype.forEach.call(bd.querySelectorAll("[data-out]"), function (b) {
      b.onclick = function () {
        lgOutcome = b.dataset.out;
        Array.prototype.forEach.call(bd.querySelectorAll("[data-out]"), function (x) {
          x.className = x.dataset.out === lgOutcome ? ("sel-" + lgOutcome) : "";
        });
      };
    });
    document.getElementById("lgSaveBtn").onclick = function () {
      STATE.ledger.unshift({
        id: "lg_" + Date.now(), date: document.getElementById("lgDate").value,
        scene: document.getElementById("lgScene").value, target: document.getElementById("lgTarget").value,
        rating: document.getElementById("lgRating").value, note: document.getElementById("lgNote").value,
        outcome: lgOutcome
      });
      saveLedger(); renderLedger();
    };
    Array.prototype.forEach.call(bd.querySelectorAll("[data-ldel]"), function (b) {
      b.onclick = function () { STATE.ledger.splice(+b.dataset.ldel, 1); saveLedger(); renderLedger(); };
    });
    document.getElementById("lgExp").onclick = function () {
      var blob = new Blob([JSON.stringify(STATE.ledger, null, 2)], { type: "application/json" });
      var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "dualring-ledger.json"; a.click();
    };
    document.getElementById("lgImp").onclick = function () { document.getElementById("lgFile").click(); };
    document.getElementById("lgFile").onchange = function (e) {
      var f = e.target.files[0]; if (!f) return;
      var rd = new FileReader();
      rd.onload = function () {
        try {
          var arr = JSON.parse(rd.result);
          if (Array.isArray(arr)) { STATE.ledger = arr.concat(STATE.ledger); saveLedger(); renderLedger(); }
        } catch (err) { alert("JSON 格式不对"); }
      };
      rd.readAsText(f);
    };
  }
  window.__QJ_OPEN_LEDGER__ = function (prefill) {
    document.getElementById("ledgerModal").hidden = false;
    renderLedger(prefill);
  };
  document.getElementById("btnLedger").onclick = function () { window.__QJ_OPEN_LEDGER__(null); };

  /* ======== 3. 命盘 & 紫微12宫 & AI 接口设置 Modal ======== */
  function renderProfileModal() {
    var bd = document.getElementById("profileBody");
    var pf = Nat && Nat.getProfile ? Nat.getProfile() : {};
    var aiConf = G.lsRead(G.LS_AICONF, { baseUrl: "", apiKey: "", model: "deepseek-chat" });
    var zwOrder = ["巳", "午", "未", "申", "辰", "CENTER", "酉", "卯", "戌", "寅", "丑", "子", "亥"];
    var zwList = (Nat && Nat.ZIWEI_PALACES) || [];
    var zwByZhi = {};
    if (Array.isArray(zwList)) zwList.forEach(function (p) { if (p && p.zhi) zwByZhi[p.zhi] = p; });
    else if (typeof zwList === "object") {
      Object.keys(zwList).forEach(function (k) { var p = zwList[k]; if (p && p.zhi) zwByZhi[p.zhi] = p; else if (k.length === 1) zwByZhi[k] = p; });
    }
    var zwHTML = zwOrder.map(function (z) {
      if (z === "CENTER") {
        return '<div class="zw-cell center"><b>' + esc(pf.name || "本命盘") + '</b><div style="font-size:11.5px;color:var(--tx2);margin:4px 0">' + esc(pf.pillarsText || "") + '</div><div style="font-size:11px;color:var(--good)">喜 ' + esc((pf.favorable || []).join("/")) + ' · 忌 ' + esc((pf.unfavorable || []).join("/")) + '</div></div>';
      }
      var p = zwByZhi[z] || {};
      var pTitle = p.palaceName || p.name || p.palace || "";
      var st = Array.isArray(p.mainStars) ? p.mainStars.join(" ") : (Array.isArray(p.stars) ? p.stars.join(" ") : (p.mainStars || p.star || ""));
      var huaTxt = "";
      if (p.natalHua && typeof p.natalHua === "object") {
        huaTxt = Object.keys(p.natalHua).map(function (sk) { return sk + "化" + p.natalHua[sk]; }).join(" ");
      } else if (typeof p.natalHua === "string") {
        huaTxt = p.natalHua;
      }
      return '<div class="zw-cell"><div class="zp"><span>' + esc(pTitle) + '</span><span style="color:var(--tx3)">' + z + '</span></div>' +
        '<div class="zs">' + esc(st) + '</div>' + (huaTxt ? '<div class="zh">' + esc(huaTxt) + '</div>' : '') + '</div>';
    }).join("");
    bd.innerHTML =
      '<div class="lg-grid">' +
      '<div class="lg-field"><label>称呼</label><input id="pfName" value="' + esc(pf.name || "") + '"></div>' +
      '<div class="lg-field"><label>性别</label><select id="pfGender"><option value="male"' + (pf.gender !== "female" ? " selected" : "") + '>男</option><option value="female"' + (pf.gender === "female" ? " selected" : "") + '>女</option></select></div>' +
      '<div class="lg-field"><label>出生日期</label><input id="pfBirth" value="' + esc(pf.year + "-" + String(pf.month).padStart(2, "0") + "-" + String(pf.day).padStart(2, "0")) + '"></div>' +
      '<div class="lg-field"><label>出生时间 (时:分)</label><input id="pfTime" value="' + esc(String(pf.hour || 0).padStart(2, "0") + ":" + String(pf.minute || 0).padStart(2, "0")) + '"></div></div>' +
      '<p class="pf-note">' + esc(pf.note || "默认已去掉永久±1.2固定扣分，仅在「旺己回血」里给±0.2轻微五行参考。") + '</p>' +
      '<div style="display:flex;gap:8px;margin-bottom:10px"><button class="btn primary sm" id="pfSaveBtn">保存命盘并重排</button><button class="btn sm" id="pfResetBtn">恢复默认</button></div>' +
      '<div class="zw-grid">' + zwHTML + '</div>' +
      '<div class="pf-sec"><h4>AI 接口设置（可选 · file:// 下直连大模型）</h4>' +
      '<p class="pf-note">不填时：在本地直接打开会走「离线实时直解」。填了任意 OpenAI 兼容接口（如 DeepSeek / 硅基流动 / OpenRouter）即可在浏览器里直接连大模型实时解盘；密钥只存在本机浏览器 <code>localStorage</code>。</p>' +
      '<div class="lg-grid">' +
      '<div class="lg-field"><label>Base URL</label><input id="aiUrl" placeholder="https://api.deepseek.com" value="' + esc(aiConf.baseUrl || "") + '"></div>' +
      '<div class="lg-field"><label>Model</label><input id="aiModel" placeholder="deepseek-chat" value="' + esc(aiConf.model || "deepseek-chat") + '"></div></div>' +
      '<div class="lg-field" style="margin-bottom:8px"><label>API Key（仅存本机浏览器 localStorage）</label><input id="aiKey" type="password" placeholder="sk-..." value="' + esc(aiConf.apiKey || "") + '"></div>' +
      '<button class="btn sm good" id="aiSaveBtn">保存 AI 设置</button></div>';

    document.getElementById("pfSaveBtn").onclick = function () {
      var bm = (document.getElementById("pfBirth").value || "").match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
      var tm = (document.getElementById("pfTime").value || "").match(/^(\d{1,2}):(\d{1,2})$/);
      if (!bm) { alert("出生日期格式应为 YYYY-MM-DD"); return; }
      var next = Nat.buildProfileFromBirth ? Nat.buildProfileFromBirth({
        name: document.getElementById("pfName").value || "我",
        gender: document.getElementById("pfGender").value,
        year: +bm[1], month: +bm[2], day: +bm[3], hour: tm ? +tm[1] : 8, minute: tm ? +tm[2] : 0
      }) : Object.assign({}, pf, { name: document.getElementById("pfName").value });
      if (Nat && Nat.saveProfile) Nat.saveProfile(next);
      window.__QJ_REBUILD__(0); renderProfileModal();
    };
    document.getElementById("pfResetBtn").onclick = function () {
      if (Nat && Nat.resetProfile) Nat.resetProfile();
      window.__QJ_REBUILD__(0); renderProfileModal();
    };
    document.getElementById("aiSaveBtn").onclick = function () {
      var c = {
        baseUrl: (document.getElementById("aiUrl").value || "").trim().replace(/\/+$/, ""),
        apiKey: (document.getElementById("aiKey").value || "").trim(),
        model: (document.getElementById("aiModel").value || "").trim() || "deepseek-chat"
      };
      G.lsWrite(G.LS_AICONF, c);
      if (window.__QAI_SYNC__) window.__QAI_SYNC__();
      alert(c.apiKey ? "已保存！现在提问将直连你的自定义大模型。" : "已清空自定义 Key，恢复默认通道/离线直解。");
    };
  }
  document.getElementById("btnProfile").onclick = function () {
    document.getElementById("profileModal").hidden = false; renderProfileModal();
  };
})();
