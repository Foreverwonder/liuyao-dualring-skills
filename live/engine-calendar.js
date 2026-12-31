/**
 * engine-calendar.js — Pure offline Chinese astronomical calendar, pillars & almanac engine.
 * Exports QJE.Calendar (browser global window.QJE.Calendar & CommonJS module.exports).
 */
(function (root) {
  'use strict';

  var GAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
  var ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  var ZHI_ANIMAL = ['鼠', '牛', '虎', '兔', '龙', '蛇', '马', '羊', '猴', '鸡', '狗', '猪'];
  var WEEKDAYS = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
  var DIR8 = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'];
  var HOUR12 = ['zi', 'chou', 'yin', 'mao', 'chen', 'si', 'wu', 'wei', 'shen', 'you', 'xu', 'hai'];

  var DIR_CN = { E: '正东', SE: '东南', S: '正南', SW: '西南', W: '正西', NW: '西北', N: '正北', NE: '东北' };

  var DIR_INFO = {
    E:  { name: '正东', palace: '震', num: 3, branches: ['卯'], element: '木', mid: 0 },
    SE: { name: '东南', palace: '巽', num: 4, branches: ['辰', '巳'], element: '木', mid: 45 },
    S:  { name: '正南', palace: '离', num: 9, branches: ['午'], element: '火', mid: 90 },
    SW: { name: '西南', palace: '坤', num: 2, branches: ['未', '申'], element: '土', mid: 135 },
    W:  { name: '正西', palace: '兑', num: 7, branches: ['酉'], element: '金', mid: 180 },
    NW: { name: '西北', palace: '乾', num: 6, branches: ['戌', '亥'], element: '金', mid: 225 },
    N:  { name: '正北', palace: '坎', num: 1, branches: ['子'], element: '水', mid: 270 },
    NE: { name: '东北', palace: '艮', num: 8, branches: ['丑', '寅'], element: '土', mid: 315 }
  };

  var HOUR_INFO = {
    zi:   { name: '子时', zhi: '子', zIdx: 0,  range: '23-01', element: '水', dir: 'N',  mid: 270 },
    chou: { name: '丑时', zhi: '丑', zIdx: 1,  range: '01-03', element: '土', dir: 'NE', mid: 300 },
    yin:  { name: '寅时', zhi: '寅', zIdx: 2,  range: '03-05', element: '木', dir: 'NE', mid: 330 },
    mao:  { name: '卯时', zhi: '卯', zIdx: 3,  range: '05-07', element: '木', dir: 'E',  mid: 0 },
    chen: { name: '辰时', zhi: '辰', zIdx: 4,  range: '07-09', element: '土', dir: 'SE', mid: 30 },
    si:   { name: '巳时', zhi: '巳', zIdx: 5,  range: '09-11', element: '火', dir: 'SE', mid: 60 },
    wu:   { name: '午时', zhi: '午', zIdx: 6,  range: '11-13', element: '火', dir: 'S',  mid: 90 },
    wei:  { name: '未时', zhi: '未', zIdx: 7,  range: '13-15', element: '土', dir: 'SW', mid: 120 },
    shen: { name: '申时', zhi: '申', zIdx: 8,  range: '15-17', element: '金', dir: 'SW', mid: 150 },
    you:  { name: '酉时', zhi: '酉', zIdx: 9,  range: '17-19', element: '金', dir: 'W',  mid: 180 },
    xu:   { name: '戌时', zhi: '戌', zIdx: 10, range: '19-21', element: '土', dir: 'NW', mid: 210 },
    hai:  { name: '亥时', zhi: '亥', zIdx: 11, range: '21-23', element: '水', dir: 'NW', mid: 240 }
  };

  var ZHI_TO_DIR = {
    '子': 'N', '丑': 'NE', '寅': 'NE', '卯': 'E',
    '辰': 'SE', '巳': 'SE', '午': 'S', '未': 'SW',
    '申': 'SW', '酉': 'W', '戌': 'NW', '亥': 'NW'
  };

  var ELEMENT_OF_GAN = {
    '甲': '木', '乙': '木', '丙': '火', '丁': '火', '戊': '土',
    '己': '土', '庚': '金', '辛': '金', '壬': '水', '癸': '水'
  };

  var ELEMENT_OF_ZHI = {
    '子': '水', '丑': '土', '寅': '木', '卯': '木', '辰': '土', '巳': '火',
    '午': '火', '未': '土', '申': '金', '酉': '金', '戌': '土', '亥': '水'
  };

  // 24 solar terms starting at 小寒 (285°). Even indices are 节 (Jie).
  var SOLAR_TERMS = [
    { name: '小寒', lon: 285, approxDay: 5 },  { name: '大寒', lon: 300, approxDay: 20 },
    { name: '立春', lon: 315, approxDay: 35 }, { name: '雨水', lon: 330, approxDay: 50 },
    { name: '惊蛰', lon: 345, approxDay: 65 }, { name: '春分', lon: 0,   approxDay: 80 },
    { name: '清明', lon: 15,  approxDay: 95 }, { name: '谷雨', lon: 30,  approxDay: 110 },
    { name: '立夏', lon: 45,  approxDay: 126 },{ name: '小满', lon: 60,  approxDay: 141 },
    { name: '芒种', lon: 75,  approxDay: 157 },{ name: '夏至', lon: 90,  approxDay: 173 },
    { name: '小暑', lon: 105, approxDay: 189 },{ name: '大暑', lon: 120, approxDay: 204 },
    { name: '立秋', lon: 135, approxDay: 220 },{ name: '处暑', lon: 150, approxDay: 235 },
    { name: '白露', lon: 165, approxDay: 251 },{ name: '秋分', lon: 180, approxDay: 266 },
    { name: '寒露', lon: 195, approxDay: 282 },{ name: '霜降', lon: 210, approxDay: 297 },
    { name: '立冬', lon: 225, approxDay: 312 },{ name: '小雪', lon: 240, approxDay: 327 },
    { name: '大雪', lon: 255, approxDay: 342 },{ name: '冬至', lon: 270, approxDay: 356 }
  ];

  var JIANCHU_LIST = [
    { name: '建', level: '中', desc: '健旺之始，宜立基谋划，忌动土出行' },
    { name: '除', level: '吉', desc: '除旧布新，宜扫除疗愈、解约止损' },
    { name: '满', level: '中', desc: '圆满丰盈，宜祈福签约，防骄满过溢' },
    { name: '平', level: '中', desc: '平稳均衡，宜日常推进、修整梳理' },
    { name: '定', level: '吉', desc: '安定落定，宜定约置业、稳中推进' },
    { name: '执', level: '中', desc: '执守有度，宜执行收尾、不宜新开大局' },
    { name: '破', level: '凶', desc: '月破冲克，宜破旧拆解，忌重要定案' },
    { name: '危', level: '凶', desc: '高危宜慎，宜登高审势、留足安全边际' },
    { name: '成', level: '吉', desc: '成就落成，宜开业签约、收成汇报' },
    { name: '收', level: '中', desc: '收敛纳藏，宜回款盘点、复盘收口' },
    { name: '开', level: '吉', desc: '开通启新，宜启动合作、洽谈沟通' },
    { name: '闭', level: '凶', desc: '闭藏收敛，宜静修蓄力、忌大张旗鼓' }
  ];

  var XIU_LIST = [
    { name: '角', good: true,  desc: '角木蛟，利求谋启新' },
    { name: '亢', good: false, desc: '亢金龙，慎签大事宜守' },
    { name: '氐', good: false, desc: '氐土貉，防变动耗损' },
    { name: '房', good: true,  desc: '房日兔，利宅邸喜庆' },
    { name: '心', good: false, desc: '心月狐，防急躁误判' },
    { name: '尾', good: true,  desc: '尾火虎，利进取开拓' },
    { name: '箕', good: true,  desc: '箕水豹，利通达往来' },
    { name: '斗', good: true,  desc: '斗木獬，利谋划升进' },
    { name: '牛', good: false, desc: '牛金牛，宜稳不宜急' },
    { name: '女', good: false, desc: '女土蝠，宜静不宜动' },
    { name: '虚', good: false, desc: '虚日鼠，防虚耗落空' },
    { name: '危', good: false, desc: '危月燕，慎高风险决策' },
    { name: '室', good: true,  desc: '室火猪，利营建安家' },
    { name: '壁', good: true,  desc: '壁水貐，利文书进修' },
    { name: '奎', good: false, desc: '奎木狼，慎口舌争执' },
    { name: '娄', good: true,  desc: '娄金狗，利协作聚气' },
    { name: '胃', good: true,  desc: '胃土雉，利积累储蓄' },
    { name: '昴', good: false, desc: '昴日鸡，防细节错漏' },
    { name: '毕', good: true,  desc: '毕月乌，利收尾定型' },
    { name: '觜', good: false, desc: '觜火猴，防言辞冲突' },
    { name: '参', good: true,  desc: '参水猿，利行旅交易' },
    { name: '井', good: true,  desc: '井木犴，利耕耘求学' },
    { name: '鬼', good: false, desc: '鬼金羊，宜低调避锋芒' },
    { name: '柳', good: false, desc: '柳土獐，防犹豫反复' },
    { name: '星', good: false, desc: '星日马，宜审慎核验' },
    { name: '张', good: true,  desc: '张月鹿，利扩展结缘' },
    { name: '翼', good: false, desc: '翼火蛇，防远行反复' },
    { name: '轸', good: true,  desc: '轸水蚓，利出行交接' }
  ];

  var SPIRITS_12 = [
    { name: '青龙', isYellow: true },  { name: '明堂', isYellow: true },
    { name: '天刑', isYellow: false }, { name: '朱雀', isYellow: false },
    { name: '金匮', isYellow: true },  { name: '天德', isYellow: true },
    { name: '白虎', isYellow: false }, { name: '玉堂', isYellow: true },
    { name: '天牢', isYellow: false }, { name: '玄武', isYellow: false },
    { name: '司命', isYellow: true },  { name: '勾陈', isYellow: false }
  ];

  // Verified against mingyu.mjs (traditionalFacts.dailyDirections, all 10 day stems 2026-10-01..2026-10-10)
  var GOD_DIRS_BY_GAN = [
    { xi: 'NE', fu: 'SE', cai: 'NE', yangGui: 'SW', yinGui: 'NE' }, // 甲 (喜东北 福东南 财东北 阳SW 阴NE)
    { xi: 'NW', fu: 'SE', cai: 'NE', yangGui: 'SW', yinGui: 'N' },  // 乙 (喜西北 福东南 财东北 阳SW 阴N)
    { xi: 'SW', fu: 'E',  cai: 'SW', yangGui: 'W',  yinGui: 'NW' }, // 丙
    { xi: 'S',  fu: 'E',  cai: 'SW', yangGui: 'NW', yinGui: 'W' },  // 丁 (喜南 福东 财西南 阳NW 阴W)
    { xi: 'SE', fu: 'N',  cai: 'N',  yangGui: 'NE', yinGui: 'SW' }, // 戊
    { xi: 'NE', fu: 'S',  cai: 'N',  yangGui: 'N',  yinGui: 'SW' }, // 己
    { xi: 'NW', fu: 'SW', cai: 'E',  yangGui: 'SW', yinGui: 'NE' }, // 庚 (喜西北 福西南 财东 阳SW 阴NE)
    { xi: 'SW', fu: 'SW', cai: 'E',  yangGui: 'NE', yinGui: 'S' },  // 辛
    { xi: 'S',  fu: 'NW', cai: 'S',  yangGui: 'E',  yinGui: 'SE' }, // 壬
    { xi: 'SE', fu: 'W',  cai: 'S',  yangGui: 'SE', yinGui: 'E' }   // 癸
  ];

  var SOLAR_HOLIDAYS = {
    '01-01': { n: '元旦', t: 2 },
    '02-14': { n: '情人节', t: 1 },
    '05-01': { n: '劳动节', t: 2 },
    '10-01': { n: '国庆节', t: 2 },
    '06-15': { n: '示例生辰', t: 2 },
    '12-25': { n: '圣诞节', t: 1 }
  };

  function mod(n, m) {
    return ((n % m) + m) % m;
  }

  function pad2(n) {
    return (n < 10 ? '0' : '') + n;
  }

  function parseDateStr(ds) {
    var m = String(ds || '').trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (!m) return null;
    return { year: +m[1], month: +m[2], day: +m[3] };
  }

  function formatDateStr(y, m, d) {
    return y + '-' + pad2(m) + '-' + pad2(d);
  }

  function shiftDateStr(ds, deltaDays) {
    var p = parseDateStr(ds);
    if (!p) return ds;
    var dt = new Date(Date.UTC(p.year, p.month - 1, p.day + (deltaDays || 0)));
    return formatDateStr(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
  }

  function hourIndexFromHour(h) {
    return Math.floor(mod(Math.floor(h) + 1, 24) / 2);
  }

  function jdnFromDate(y, m, d) {
    var a = Math.floor((14 - m) / 12);
    var y1 = y + 4800 - a;
    var m1 = m + 12 * a - 3;
    return d + Math.floor((153 * m1 + 2) / 5) + 365 * y1 + Math.floor(y1 / 4) - Math.floor(y1 / 100) + Math.floor(y1 / 400) - 32045;
  }

  function jdFromUTC(y, m, d, h, min, s) {
    var jdn = jdnFromDate(y, m, d);
    return jdn - 0.5 + ((h || 0) + (min || 0) / 60 + (s || 0) / 3600) / 24;
  }

  function jdToCSTDate(jd) {
    var jdCST = jd + 8 / 24 + 0.5;
    var z = Math.floor(jdCST);
    var f = jdCST - z;
    var a = z;
    if (z >= 2299161) {
      var alpha = Math.floor((z - 1867216.25) / 36524.25);
      a = z + 1 + alpha - Math.floor(alpha / 4);
    }
    var b = a + 1524;
    var c = Math.floor((b - 122.1) / 365.25);
    var d = Math.floor(365.25 * c);
    var e = Math.floor((b - d) / 30.6001);
    var dayFrac = b - d - Math.floor(30.6001 * e) + f;
    var day = Math.floor(dayFrac);
    var month = e < 14 ? e - 1 : e - 13;
    var year = month > 2 ? c - 4716 : c - 4715;
    var hrs = (dayFrac - day) * 24;
    var hour = Math.floor(hrs);
    var mins = (hrs - hour) * 60;
    var minute = Math.floor(mins);
    var second = Math.round((mins - minute) * 60);
    return { year: year, month: month, day: day, hour: hour, minute: minute, second: second };
  }

  // Jean Meeus apparent solar longitude in degrees [0, 360)
  function solarLongitude(jd) {
    var T = (jd - 2451545.0) / 36525.0;
    var T2 = T * T;
    var L0 = 280.46646 + 36000.76983 * T + 0.0003032 * T2;
    var M = 357.52911 + 35999.05029 * T - 0.0001537 * T2;
    var Mr = M * Math.PI / 180;
    var C = (1.914602 - 0.004817 * T - 0.000014 * T2) * Math.sin(Mr)
          + (0.019993 - 0.000101 * T) * Math.sin(2 * Mr)
          + 0.000289 * Math.sin(3 * Mr);
    var sunTrue = L0 + C;
    var omega = 125.04 - 1934.136 * T;
    var lambda = sunTrue - 0.00569 - 0.00478 * Math.sin(omega * Math.PI / 180);
    return mod(lambda, 360);
  }

  function angleDiff(a, b) {
    var d = mod(a - b + 180, 360) - 180;
    return d;
  }

  var termCache = {};

  function getSolarTermJD(year, termIdx) {
    var def = SOLAR_TERMS[mod(termIdx, 24)];
    var targetLon = def.lon;
    var lo = jdFromUTC(year, 1, 1, 0, 0, 0) + def.approxDay - 4;
    var hi = lo + 8;
    // Newton + bisection hybrid for fast sub-second convergence
    for (var i = 0; i < 36; i++) {
      var mid = (lo + hi) * 0.5;
      var diff = angleDiff(solarLongitude(mid), targetLon);
      if (Math.abs(diff) < 1e-6) return mid;
      if (diff < 0) lo = mid; else hi = mid;
    }
    return (lo + hi) * 0.5;
  }

  function getYearSolarTerms(year) {
    if (termCache[year]) return termCache[year];
    var list = [];
    for (var i = 0; i < 24; i++) {
      var def = SOLAR_TERMS[i];
      var jd = getSolarTermJD(year, i);
      var cst = jdToCSTDate(jd);
      list.push({
        index: i,
        name: def.name,
        lon: def.lon,
        jd: jd,
        cst: cst,
        dateStr: formatDateStr(cst.year, cst.month, cst.day),
        isJie: (i % 2 === 0),
        isYang: (def.lon >= 270 || def.lon < 90)
      });
    }
    termCache[year] = list;
    return list;
  }

  function getXunKong(gIdx, zIdx) {
    var startZ = mod(zIdx - gIdx, 12);
    return [ZHI[mod(startZ + 10, 12)], ZHI[mod(startZ + 11, 12)]];
  }

  function makePillar(gIdx, zIdx) {
    var g = mod(gIdx, 10);
    var z = mod(zIdx, 12);
    return {
      gan: GAN[g],
      zhi: ZHI[z],
      gz: GAN[g] + ZHI[z],
      gIdx: g,
      zIdx: z,
      element: ELEMENT_OF_GAN[GAN[g]]
    };
  }

  function findActiveTerm(jd, year) {
    var candidates = [];
    var prev = getYearSolarTerms(year - 1);
    var curr = getYearSolarTerms(year);
    var next = getYearSolarTerms(year + 1);
    for (var a = 22; a < 24; a++) candidates.push(prev[a]);
    for (var b = 0; b < 24; b++) candidates.push(curr[b]);
    candidates.push(next[0]);

    var activeTerm = candidates[0];
    var activeJie = candidates[0];
    for (var i = 0; i < candidates.length; i++) {
      var t = candidates[i];
      if (t.jd <= jd) {
        activeTerm = t;
        if (t.isJie) activeJie = t;
      } else {
        break;
      }
    }
    return { term: activeTerm, jie: activeJie };
  }

  function getPillars(year, month, day, hour, opts) {
    var h = (hour === undefined || hour === null) ? 12 : Math.floor(hour);
    var min = (opts && opts.minute !== undefined && opts.minute !== null) ? Number(opts.minute) : 0;
    var sec = (opts && opts.second !== undefined && opts.second !== null) ? Number(opts.second) : 0;
    var splitZi = Boolean(opts && opts.splitZi);
    var jdUTC = jdFromUTC(year, month, day, h - 8, min, sec);

    var act = findActiveTerm(jdUTC, year);
    var term = act.term;
    var jie = act.jie;

    // Year pillar switches at 立春 (termIdx = 2)
    var liChun = getYearSolarTerms(year)[2];
    var baziYear = (jdUTC < liChun.jd) ? (year - 1) : year;
    var yG = mod(baziYear - 4, 10);
    var yZ = mod(baziYear - 4, 12);

    // Month pillar switches at 12 节 (even index: 2=立春->寅月, 4=惊蛰->卯月, ..., 0=小寒->丑月)
    var mOrder = mod(Math.floor(jie.index / 2) - 1, 12); // 0=寅, 1=卯, ..., 10=子, 11=丑
    var mZ = mod(mOrder + 2, 12);
    var mG = mod((yG % 5) * 2 + 2 + mOrder, 10);

    // Day pillar: 2024-01-01 = 甲子日 (jdn = 2460311 -> (2460311 + 49) % 60 = 0)
    var isLateZi = (h === 23);
    var jdn = jdnFromDate(year, month, day);
    if (isLateZi && !splitZi) jdn += 1;
    var d60 = mod(jdn + 49, 60);
    var dG = d60 % 10;
    var dZ = d60 % 12;

    // Hour pillar (五鼠遁)
    var hZ = hourIndexFromHour(h);
    var hG = mod((dG % 5) * 2 + hZ, 10);

    var dtUTC = new Date(Date.UTC(year, month - 1, day));
    return {
      year: makePillar(yG, yZ),
      month: makePillar(mG, mZ),
      day: makePillar(dG, dZ),
      hour: makePillar(hG, hZ),
      term: {
        name: term.name,
        index: term.index,
        isYang: term.isYang,
        jieName: jie.name,
        jieIdx: jie.index,
        jd: term.jd
      },
      dayKong: getXunKong(dG, dZ),
      hourKong: getXunKong(hG, hZ),
      weekday: WEEKDAYS[dtUTC.getUTCDay()],
      weekdayIdx: dtUTC.getUTCDay(),
      isLateZi: isLateZi,
      jdn: jdnFromDate(year, month, day)
    };
  }

  var SHA_DIR_BY_ZHI = {
    '申': 'S', '子': 'S', '辰': 'S',
    '寅': 'N', '午': 'N', '戌': 'N',
    '亥': 'W', '卯': 'W', '未': 'W',
    '巳': 'E', '酉': 'E', '丑': 'E'
  };

  function getAlmanac(year, month, day) {
    var p = getPillars(year, month, day, 12);
    var jcIdx = mod(p.day.zIdx - p.month.zIdx, 12);
    var jianchu = JIANCHU_LIST[jcIdx];

    // 28 lunar mansions: verified 2026-09-15 (jdn=2461299) -> 翼(26)
    var refJdn = jdnFromDate(2026, 9, 15);
    var xiuIdx = mod(26 + (p.jdn - refJdn), 28);
    var xiu = XIU_LIST[xiuIdx];

    // 12天神 黄黑道: 青龙起支 = ((monthZhi % 6) * 2 + 8) % 12
    var qinglongDayStart = mod((p.month.zIdx % 6) * 2 + 8, 12);
    var daySpirit = SPIRITS_12[mod(p.day.zIdx - qinglongDayStart, 12)];

    // 12时辰黄黑道: 青龙起支 = ((dayZhi % 6) * 2 + 8) % 12
    var qinglongHourStart = mod((p.day.zIdx % 6) * 2 + 8, 12);
    var hourSpirits = {};
    for (var i = 0; i < 12; i++) {
      hourSpirits[HOUR12[i]] = SPIRITS_12[mod(i - qinglongHourStart, 12)];
    }

    var chongIdx = mod(p.day.zIdx + 6, 12);
    var chong = { zhi: ZHI[chongIdx], animal: ZHI_ANIMAL[chongIdx] };
    var shaDir = SHA_DIR_BY_ZHI[p.day.zhi];
    var godDirs = GOD_DIRS_BY_GAN[p.day.gIdx];

    // Halo: solar term or holiday
    var ds = formatDateStr(year, month, day);
    var mmdd = pad2(month) + '-' + pad2(day);
    var halo = null;
    var terms = getYearSolarTerms(year);
    for (var t = 0; t < terms.length; t++) {
      if (terms[t].dateStr === ds) {
        halo = { n: terms[t].name, t: 1 };
        break;
      }
    }
    if (SOLAR_HOLIDAYS[mmdd]) {
      var hObj = SOLAR_HOLIDAYS[mmdd];
      if (!halo || hObj.t >= halo.t) halo = { n: hObj.n, t: hObj.t };
    }

    return {
      dateStr: ds,
      weekday: p.weekday,
      pillars: p,
      jianchu: jianchu,
      xiu: xiu,
      daySpirit: daySpirit,
      chong: chong,
      shaDir: shaDir,
      shaDirName: DIR_CN[shaDir],
      godDirs: godDirs,
      hourSpirits: hourSpirits,
      halo: halo
    };
  }

  var Calendar = {
    GAN: GAN,
    ZHI: ZHI,
    ZHI_ANIMAL: ZHI_ANIMAL,
    DIR8: DIR8,
    DIR_CN: DIR_CN,
    HOUR12: HOUR12,
    DIR_INFO: DIR_INFO,
    HOUR_INFO: HOUR_INFO,
    ZHI_TO_DIR: ZHI_TO_DIR,
    ELEMENT_OF_GAN: ELEMENT_OF_GAN,
    ELEMENT_OF_ZHI: ELEMENT_OF_ZHI,
    SOLAR_TERMS: SOLAR_TERMS,
    hourIndexFromHour: hourIndexFromHour,
    parseDateStr: parseDateStr,
    formatDateStr: formatDateStr,
    shiftDateStr: shiftDateStr,
    jdnFromDate: jdnFromDate,
    jdFromUTC: jdFromUTC,
    jdToCSTDate: jdToCSTDate,
    solarLongitude: solarLongitude,
    getSolarTermJD: getSolarTermJD,
    getYearSolarTerms: getYearSolarTerms,
    getXunKong: getXunKong,
    getPillars: getPillars,
    getAlmanac: getAlmanac
  };

  root.QJE = root.QJE || {};
  root.QJE.Calendar = Calendar;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = Calendar;
  }
})(typeof window !== 'undefined' ? window : globalThis);
