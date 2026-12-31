/* ============================================================================
 * engine-scenes.js — 双环活盘 · 六场景动态择时与四派独立判读引擎
 * Works in Browser (window.QJE.Scenes) and Node (module.exports / globalThis.QJE).
 * ============================================================================ */
(function (root) {
  "use strict";

  var Q = root.QJE || (root.QJE = {});

  var DIR_ORDER = ["E", "SE", "S", "SW", "W", "NW", "N", "NE"];
  var HOUR_ORDER = ["zi", "chou", "yin", "mao", "chen", "si", "wu", "wei", "shen", "you", "xu", "hai"];
  var DIR_MID = { N: 270, NE: 315, E: 0, SE: 45, S: 90, SW: 135, W: 180, NW: 225 };
  var HOUR_MID = {
    zi: 270, chou: 300, yin: 330, mao: 0, chen: 30, si: 60,
    wu: 90, wei: 120, shen: 150, you: 180, xu: 210, hai: 240
  };
  var DIR_TO_HOURS = {
    N: ["zi"], NE: ["chou", "yin"], E: ["mao"], SE: ["chen", "si"],
    S: ["wu"], SW: ["wei", "shen"], W: ["you"], NW: ["xu", "hai"]
  };
  var DIR_CN = { E: "正东", SE: "东南", S: "正南", SW: "西南", W: "正西", NW: "西北", N: "正北", NE: "东北" };
  var DIR_PALACE_NUM = { N: 1, SW: 2, E: 3, SE: 4, NW: 6, W: 7, NE: 8, S: 9 };
  var DIR_PALACE_NAME = { N: "坎", SW: "坤", E: "震", SE: "巽", NW: "乾", W: "兑", NE: "艮", S: "离" };
  var DIR_ELEM = { N: "水", SW: "土", E: "木", SE: "木", NW: "金", W: "金", NE: "土", S: "火" };
  var HOUR_CN = {
    zi: "子时", chou: "丑时", yin: "寅时", mao: "卯时", chen: "辰时", si: "巳时",
    wu: "午时", wei: "未时", shen: "申时", you: "酉时", xu: "戌时", hai: "亥时"
  };
  var HOUR_RANGE = {
    zi: "00:00-01:00", chou: "01:00-03:00", yin: "03:00-05:00", mao: "05:00-07:00",
    chen: "07:00-09:00", si: "09:00-11:00", wu: "11:00-13:00", wei: "13:00-15:00",
    shen: "15:00-17:00", you: "17:00-19:00", xu: "19:00-21:00", hai: "21:00-23:00"
  };
  var HOUR_START = {
    zi: 0, chou: 1, yin: 3, mao: 5, chen: 7, si: 9,
    wu: 11, wei: 13, shen: 15, you: 17, xu: 19, hai: 21
  };
  var SCENE_HOURS = {
    all:   ["chen", "si", "wu", "wei", "shen", "you", "xu", "hai"],
    peach: ["wu", "wei", "shen", "you", "xu", "hai"],
    money: ["chen", "si", "wu", "wei", "shen", "you"],
    run:   ["mao", "chen", "shen", "you", "xu", "hai"],
    safe:  ["chen", "si", "wu", "wei", "shen", "you", "xu", "hai"],
    boost: ["mao", "chen", "si", "wu", "wei", "shen", "you", "xu"]
  };
  var HARSH_DOORS = { 死门: 1, 惊门: 1, 伤门: 1 };
  var HARSH_DEITIES = { 螣蛇: 1, 白虎: 1, 玄武: 1 };
  function normDeity(d) { return d === "腾蛇" ? "螣蛇" : (d || ""); }
  function dirCN(code) {
    if (!code) return "";
    if (Q.Calendar && Q.Calendar.DIR_CN && Q.Calendar.DIR_CN[code]) return Q.Calendar.DIR_CN[code];
    return DIR_CN[code] || code;
  }
  var HOUR_TO_DIR = {
    zi: "N", chou: "NE", yin: "NE", mao: "E", chen: "SE", si: "SE",
    wu: "S", wei: "SW", shen: "SW", you: "W", xu: "NW", hai: "NW"
  };
  var TONE_LABEL = { good: "首选", ok: "可用", warn: "留意", bad: "缓一缓", gray: "落空" };
  var TONE_COLOR = { good: "var(--good)", ok: "var(--ok)", warn: "var(--warn)", bad: "var(--bad)", gray: "var(--gray)" };
  var ELEM_GEN = { 木: "火", 火: "土", 土: "金", 金: "水", 水: "木" };
  var ELEM_CTRL = { 木: "土", 土: "水", 水: "火", 火: "金", 金: "木" };

  /* 六大用户定制场景 */
  var SCENES = [
    {
      id: "all",
      name: "今日总览",
      short: "总览",
      icon: "◎",
      desc: "平衡看八方与十二时辰，不叠本命固定扣分",
      kicker: "双环活盘 · 今日总览",
      doorW: { 开门: 1.0, 休门: 0.9, 生门: 1.0, 景门: 0.5, 杜门: 0.0, 伤门: -0.5, 惊门: -0.7, 死门: -1.1 },
      deityW: { 值符: 1.0, 六合: 0.7, 太阴: 0.6, 九地: 0.5, 九天: 0.6, 螣蛇: -0.5, 玄武: -0.7, 白虎: -0.9 },
      starW: { 天心: 0.7, 天辅: 0.7, 天任: 0.6, 天冲: 0.4, 天英: 0.3, 天禽: 0.5, 天柱: -0.4, 天蓬: -0.4, 天芮: -0.6 },
      ssW: { 天喜: 0.12, 桃花: 0.4, 红鸾: 0.12, 喜神: 0.4, 财神: 0.5, 日禄: 0.6, 文昌: 0.5, 阳贵: 0.5, 阴贵: 0.5, 驿马: 0.3, 将星: 0.4, 华盖: 0.1, 福神: 0.5 },
      emptyPen: 0.95, menPoPen: 0.65, jiXingPen: 0.45, horseBonus: 0.25,
      fuPen: 0.7, fanPen: 1.0, shaPen: 0.45, chongPen: 0.55,
      zwPalaces: ["命宫", "迁移", "官禄", "财帛", "福德"],
      chips: ["现在这会儿最适合去哪？", "今天最干净的时段是哪段？", "四派今天谁说了算？", "哪一方今天最好别凑？"]
    },
    {
      id: "peach",
      name: "找桃花·找乐子",
      short: "桃花乐子",
      icon: "✦",
      desc: "女生多、约会、逛街热闹、认识新朋友",
      kicker: "双环活盘 · 找桃花找乐子",
      doorW: { 休门: 1.1, 景门: 1.15, 开门: 1.0, 生门: 0.7, 杜门: -0.35, 伤门: -0.6, 惊门: -0.95, 死门: -1.35 },
      deityW: { 六合: 1.25, 太阴: 0.95, 值符: 0.7, 九天: 0.65, 九地: 0.15, 螣蛇: -0.3, 玄武: -0.45, 白虎: -1.1 },
      starW: { 天英: 0.85, 天辅: 0.8, 天冲: 0.45, 天心: 0.45, 天任: 0.35, 天禽: 0.3, 天蓬: 0.1, 天柱: -0.45, 天芮: -0.55 },
      ssW: { 桃花: 0.6, 红鸾: 0.18, 天喜: 0.18, 喜神: 0.65, 福神: 0.4, 阳贵: 0.3, 阴贵: 0.3, 驿马: 0.25, 日禄: 0.2, 文昌: 0.2, 将星: 0.1, 财神: 0.0, 华盖: -0.15 },
      emptyPen: 0.9, menPoPen: 0.55, jiXingPen: 0.4, horseBonus: 0.3,
      fuPen: 0.6, fanPen: 0.9, shaPen: 0.45, chongPen: 0.45,
      zwPalaces: ["夫妻", "仆役", "交友", "迁移", "福德", "子女"],
      chips: ["今晚去哪边容易遇到好玩的人？", "现在出去逛街约会去什么风格的地方？", "今天桃花位虚不虚？", "哪些时段别硬约？"]
    },
    {
      id: "money",
      name: "找钱·搞事",
      short: "找钱搞事",
      icon: "◈",
      desc: "求财、谈合作、副业落地、约见贵人",
      kicker: "双环活盘 · 找钱搞事",
      doorW: { 生门: 1.5, 开门: 1.3, 休门: 0.6, 景门: 0.4, 杜门: -0.2, 伤门: -0.3, 惊门: -0.8, 死门: -1.5 },
      deityW: { 值符: 1.3, 九天: 1.0, 六合: 0.8, 九地: 0.5, 太阴: 0.4, 螣蛇: -0.5, 白虎: -0.6, 玄武: -1.3 },
      starW: { 天任: 1.0, 天心: 1.0, 天辅: 0.6, 天禽: 0.6, 天冲: 0.5, 天英: 0.2, 天柱: -0.5, 天蓬: -0.2, 天芮: -0.7 },
      ssW: { 财神: 1.2, 日禄: 1.1, 文昌: 0.8, 阳贵: 1.0, 阴贵: 0.9, 将星: 0.5, 驿马: 0.4, 福神: 0.3, 天喜: 0.2, 桃花: 0.1, 红鸾: 0.1, 喜神: 0.2, 华盖: 0.0 },
      emptyPen: 1.15, menPoPen: 0.85, jiXingPen: 0.55, horseBonus: 0.35,
      fuPen: 0.9, fanPen: 1.2, shaPen: 0.45, chongPen: 0.55,
      zwPalaces: ["财帛", "官禄", "迁移", "田宅", "仆役", "交友"],
      chips: ["今天谈钱谈合作走哪边最顺？", "现在这会儿适合发报价或签约吗？", "今天哪一方防忽悠防跑单？", "几点联系贵人最容易有回音？"]
    },
    {
      id: "run",
      name: "跑步·出行",
      short: "跑步出行",
      icon: "➤",
      desc: "晨跑、傍晚跑、夜跑路线与透气散心",
      kicker: "双环活盘 · 跑步出行",
      doorW: { 开门: 1.2, 休门: 1.0, 景门: 0.9, 生门: 0.7, 伤门: -0.5, 惊门: -0.6, 杜门: -1.1, 死门: -1.3 },
      deityW: { 九天: 1.3, 值符: 0.7, 六合: 0.6, 太阴: 0.5, 九地: 0.2, 螣蛇: -0.9, 玄武: -0.4, 白虎: -1.5 },
      starW: { 天冲: 1.2, 天辅: 0.6, 天英: 0.5, 天心: 0.5, 天任: 0.3, 天禽: 0.3, 天蓬: -0.2, 天柱: -0.4, 天芮: -0.6 },
      ssW: { 驿马: 1.2, 喜神: 0.4, 福神: 0.4, 日禄: 0.3, 将星: 0.3, 天喜: 0.1, 桃花: 0.2, 红鸾: 0.1, 财神: 0.1, 文昌: 0.1, 阳贵: 0.2, 阴贵: 0.2, 华盖: 0.0 },
      emptyPen: 0.55, menPoPen: 0.55, jiXingPen: 0.5, horseBonus: 0.30,
      fuPen: 0.45, fanPen: 0.75, shaPen: 0.5, chongPen: 0.75,
      zwPalaces: ["迁移", "疾厄", "福德", "命宫"],
      chips: ["今天傍晚或夜跑往哪边跑最舒服？", "今天跑步哪边容易堵或崴脚？", "什么时候出门透气最顺？", "现在去跑还是晚点再跑？"]
    },
    {
      id: "safe",
      name: "找安全·避坑",
      short: "安全避坑",
      icon: "◈",
      desc: "求稳妥、少冲突、防破财与意外磕碰",
      kicker: "双环活盘 · 找安全避坑",
      doorW: { 休门: 1.3, 生门: 1.1, 杜门: 0.9, 开门: 0.5, 景门: 0.0, 伤门: -1.3, 惊门: -1.4, 死门: -1.4 },
      deityW: { 九地: 1.4, 值符: 1.3, 太阴: 0.9, 六合: 0.6, 九天: 0.1, 螣蛇: -0.8, 玄武: -1.3, 白虎: -1.7 },
      starW: { 天心: 1.1, 天辅: 1.0, 天任: 0.7, 天禽: 0.6, 天英: 0.0, 天冲: -0.2, 天蓬: -0.6, 天柱: -0.8, 天芮: -0.9 },
      ssW: { 福神: 0.8, 日禄: 0.6, 阳贵: 0.6, 阴贵: 0.6, 华盖: 0.3, 财神: 0.2, 天喜: 0.2, 喜神: 0.2, 文昌: 0.2, 将星: 0.2, 桃花: 0.0, 红鸾: 0.0, 驿马: -0.1 },
      emptyPen: 0.85, menPoPen: 0.9, jiXingPen: 0.7, horseBonus: 0.0,
      fuPen: 1.0, fanPen: 1.4, shaPen: 0.65, chongPen: 0.7,
      zwPalaces: ["命宫", "疾厄", "田宅", "父母", "兄弟"],
      chips: ["今天哪一方和哪个时辰最稳妥？", "今天最容易踩坑的是什么？", "必须出门办事怎么避开冲突？", "今天黑道黄道怎么说？"]
    },
    {
      id: "boost",
      name: "旺自己·回血",
      short: "旺己回血",
      icon: "◉",
      desc: "充电、整理状态、借好气场，带轻微本命喜忌",
      kicker: "双环活盘 · 旺自己回血",
      doorW: { 休门: 1.3, 生门: 1.3, 开门: 0.9, 景门: 0.4, 杜门: 0.3, 伤门: -0.6, 惊门: -0.8, 死门: -1.2 },
      deityW: { 值符: 1.3, 太阴: 1.2, 九地: 1.0, 六合: 0.7, 九天: 0.3, 螣蛇: -0.6, 玄武: -0.7, 白虎: -1.0 },
      starW: { 天辅: 1.1, 天心: 1.1, 天任: 0.7, 天禽: 0.6, 天英: 0.3, 天冲: 0.2, 天蓬: -0.3, 天柱: -0.4, 天芮: -0.7 },
      ssW: { 日禄: 1.1, 福神: 1.0, 华盖: 0.9, 将星: 0.9, 文昌: 0.6, 阳贵: 0.6, 阴贵: 0.6, 喜神: 0.4, 天喜: 0.1, 财神: 0.3, 桃花: 0.2, 红鸾: 0.1, 驿马: 0.1 },
      emptyPen: 0.85, menPoPen: 0.65, jiXingPen: 0.45, horseBonus: 0.15,
      fuPen: 0.65, fanPen: 0.95, shaPen: 0.45, chongPen: 0.5,
      zwPalaces: ["命宫", "福德", "官禄", "身宫", "迁移"],
      chips: ["今天去哪待着最能充电回血？", "我现在状态有点散，该挑哪个时辰收心？", "今天本命气场和哪一方合得来？", "适合独处还是出去透透气？"]
    }
  ];

  var SCENE_MAP = {};
  SCENES.forEach(function (s) { SCENE_MAP[s.id] = s; });

  function getScene(id) { return SCENE_MAP[id] || SCENE_MAP.all; }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function round1(v) { return Math.round(v * 10) / 10; }
  function arrUniq(a) {
    var out = [], seen = {};
    (a || []).forEach(function (x) {
      if (x && !seen[x]) { seen[x] = 1; out.push(x); }
    });
    return out;
  }
  function firstStr(v) {
    if (!v) return "";
    if (typeof v === "string") return v;
    if (Array.isArray(v)) return v.join("、");
    return String(v);
  }
  function normalizeDirKey(raw) {
    if (!raw) return "";
    if (DIR_CN[raw]) return raw;
    for (var i = 0; i < DIR_ORDER.length; i++) {
      var k = DIR_ORDER[i];
      if (DIR_CN[k] === raw || raw === DIR_PALACE_NAME[k] || raw === DIR_PALACE_NAME[k] + "宫") return k;
      if (k === "E" && raw === "东") return "E";
      if (k === "W" && raw === "西") return "W";
      if (k === "S" && raw === "南") return "S";
      if (k === "N" && raw === "北") return "N";
    }
    return "";
  }
  function isShaDir(almanac, dirKey) {
    if (!almanac) return false;
    var s = firstStr(almanac.sha || almanac.shaDir || "");
    if (!s) return false;
    var cn = DIR_CN[dirKey] || "";
    var shortCn = cn.replace("正", "");
    return s.indexOf(cn) >= 0 || (shortCn.length === 1 && s.indexOf(shortCn) >= 0) || s === dirKey;
  }
  function isChongHour(almanac, hourKey, pillars) {
    if (!almanac) return false;
    var ch = firstStr(almanac.chong || almanac.chongZhi || "");
    if (!ch) return false;
    var zhiMap = { zi: "子", chou: "丑", yin: "寅", mao: "卯", chen: "辰", si: "巳", wu: "午", wei: "未", shen: "申", you: "酉", xu: "戌", hai: "亥" };
    var z = zhiMap[hourKey];
    return !!z && ch.indexOf(z) >= 0;
  }
  function isChongDir(almanac, dirKey) {
    var hs = DIR_TO_HOURS[dirKey] || [];
    for (var i = 0; i < hs.length; i++) {
      if (isChongHour(almanac, hs[i])) return true;
    }
    return false;
  }
  function getHourChongFlag(almanac, hourKey) {
    return isChongHour(almanac, hourKey);
  }
  function getPalaceOf(qm, dirKey) {
    if (!qm) return null;
    var pnum = DIR_PALACE_NUM[dirKey];
    var list = qm.palaces || qm.gong || qm;
    if (Array.isArray(list)) {
      for (var i = 0; i < list.length; i++) {
        var p = list[i];
        if (!p) continue;
        if (p.num === pnum || normalizeDirKey(p.dir) === dirKey) return p;
      }
    } else if (list && typeof list === "object") {
      if (list[pnum]) return list[pnum];
      if (list[dirKey]) return list[dirKey];
    }
    return null;
  }
  function checkFuFan(qm) {
    if (!qm) return { fu: false, fan: false, starFan: false, doorFan: false, note: "" };
    var fu = !!(qm.fuYin || qm.isFuYin || (qm.flags && qm.flags.fuYin));
    var starFan = !!(qm.starFanYin || (qm.flags && qm.flags.starFanYin));
    var doorFan = !!(qm.doorFanYin || (qm.flags && qm.flags.doorFanYin));
    var fan = !!(qm.fanYin || qm.isFanYin || (qm.flags && qm.flags.fanYin) || (starFan && doorFan));
    var note = [];
    if (fu) note.push("伏吟");
    if (fan) note.push("反吟");
    else {
      if (doorFan) note.push("门反吟");
      if (starFan) note.push("星反吟");
    }
    return { fu: fu, fan: fan, starFan: starFan, doorFan: doorFan, note: note.join("·") };
  }
  function isDayHour(hourKey) {
    return ["chen", "si", "wu", "wei", "shen"].indexOf(hourKey) >= 0;
  }
  function isEveningHour(hourKey) {
    return ["you", "xu"].indexOf(hourKey) >= 0;
  }
  function isNightHour(hourKey) {
    return ["xu", "hai", "zi", "chou", "yin"].indexOf(hourKey) >= 0;
  }
  /* 找桃花·找乐子：按实际门/神/星 + 时段给出接地气去处建议 */
  function peachVenue(door, deity, star, tone, hourKey) {
    if (tone === "bad") return "别专程往热闹扎堆的地方凑，就近吃点熟店早点回";
    if (hourKey === "wu" || hourKey === "wei" || hourKey === "shen") {
      if (door === "景门" || star === "天英") return "拍照好看的咖啡馆、小型展馆、潮玩文创店或逛街主廊";
      if (door === "休门" || deity === "太阴") return "阳光透进来的窗边咖啡馆、独立书店或安静茶室";
      if (door === "开门" || deity === "九天") return "开阔人气商场、商场露台或视野通透的咖啡街";
      if (door === "生门") return "新开的烘焙甜品店、午后市集或花市周边";
      if (door === "杜门") return "预约制私密小店或熟人下午茶局，不适合盲逛搭讪";
      return "光线舒服的咖啡馆、展馆或人气适中的商场";
    }
    if (hourKey === "you") {
      if (door === "景门" || door === "生门") return "落日步道、热乎有氛围的餐厅或傍晚文创市集";
      if (door === "休门" || deity === "太阴") return "河边江边散步道、靠窗安静的餐厅或小酒馆早场";
      if (door === "开门" || deity === "值符") return "下班顺路逛的人气商圈、露天广场或美食街";
      return "环境舒服的晚餐馆子、落日步道或晚风市集";
    }
    if (hourKey === "xu" || hourKey === "hai") {
      if (door === "景门" && (deity === "六合" || star === "天英")) return "灯光有氛围的清吧、Livehouse、小型演出现场或夜市主街";
      if (door === "休门" && (deity === "太阴" || deity === "六合")) return "安静有格调的微醺清吧、江边夜景步道或深夜小馆";
      if (door === "开门" || deity === "九天") return "人气旺的商业夜市、露台餐吧或朋友聚会的潮街";
      if (door === "生门") return "烟火气足的夜市小吃街、糖水铺或微醺小馆";
      if (door === "杜门") return "熟人小聚、预约制私房酒馆，不太适合盲逛陌生局";
      return "灯光柔和的清吧、Livehouse 或热闹干净的夜市";
    }
    if (door === "景门" && (deity === "六合" || star === "天英")) {
      return "灯光有氛围的街区、Livehouse、清吧、小型展览或夜市主街";
    }
    if (door === "休门" && (deity === "太阴" || deity === "六合")) {
      return "安静有格调的咖啡馆、独立书店、河边散步道或私房小馆";
    }
    if (door === "开门" && (deity === "九天" || deity === "值符")) {
      return "开阔人气商圈、商场顶楼露台、潮街广场或高空餐吧";
    }
    if (door === "生门") return "烟火气足的美食街、新开烘焙甜品店、文创市集或花市周边";
    if (door === "杜门") return "私密预约制小店、熟人局或朋友聚会，不太适合盲逛搭讪";
    return "人流适中、环境明亮舒服的街区或熟人常去的聚会点";
  }

  function sceneVenue(sceneId, door, deity, star, tone, hourKey) {
    deity = normDeity(deity);
    if (sceneId === "peach") return peachVenue(door, deity, star, tone, hourKey);
    if (sceneId === "money") {
      if (tone === "bad") return "不谈新盘子、不垫钱；要办事就线上发书面资料";
      if (door === "生门" || star === "天任") return "节奏务实的商务茶楼、园区咖啡或客户主场旁";
      if (door === "开门" || deity === "值符") return "正式写字楼、正规会议室、明亮的连锁商务空间";
      if (deity === "六合") return "适合面对面撮合的小圆桌餐厅、双边方便的安静包厢";
      return "环境清爽、账目好核对、别太吵的咖啡厅或办公室";
    }
    if (sceneId === "run") {
      if (tone === "bad") return "避开主干道高峰和暗路，改做室内拉伸或核心训练";
      if (isNightHour(hourKey)) {
        if (door === "景门" || deity === "值符") return "路灯亮、人不少的夜跑绿道或城市地标广场圈";
        return "灯光明亮、路面平整的公园外圈或操场夜跑";
      }
      if (deity === "九天" || star === "天冲") return "开阔河滨道、大公园外圈或视野远的主干绿道";
      if (door === "休门" || deity === "太阴") return "树荫多的慢跑道、湖边木栈道或安静内环慢跑";
      return "路面平整、红绿灯少的公园圈或操场";
    }
    if (sceneId === "safe") {
      if (tone === "bad") return "能不去就不去；真要路过，走亮灯主路、快去快回";
      if (door === "杜门" || deity === "九地") return "熟悉的老地方、安保好的室内场馆、安静少人的角落";
      if (deity === "值符" || door === "休门") return "正规场所、视野开阔、进出方便、有熟人的环境";
      return "灯光明亮、人流正常、规则清晰的常规去处";
    }
    if (sceneId === "boost") {
      if (tone === "bad") return "别在这方耗神社交，留在家里或安静熟地歇着更好";
      if (isDayHour(hourKey)) {
        if (deity === "太阴" || door === "休门") return "阳光透进来的窗边、独立书店、安静茶室或公园晒太阳";
        if (door === "生门" || deity === "值符") return "有绿植、空气流通的户外庭院或早午餐小店";
        return "光线柔和、不催人、能坐下来发会儿呆的舒服角落";
      }
      if (deity === "太阴" || door === "休门") return "安静暖灯的书店、茶室或晚风舒服的公园散步";
      if (door === "生门" || deity === "值符") return "好好吃顿顺口晚饭、热水淋浴或轻拉伸放空";
      return "干净安静、不吵不催人、能收心整理思绪的地方";
    }
    if (tone === "bad") return "非必须不往这方压重事，路过办点轻事即走";
    return "视野通透、办事流程顺、不用来回折腾的常规地点";
  }

  /* 简短完整的去处标签（<= 18 字，绝不截断！） */
  function sceneVenueShort(sceneId, door, deity, star, tone, hourKey) {
    deity = normDeity(deity);
    if (tone === "bad") {
      if (sceneId === "run") return "改室内拉伸或核心训练";
      if (sceneId === "money") return "不垫钱，线上留文字";
      if (sceneId === "peach") return "避开扎堆，早点回家";
      if (sceneId === "safe") return "走亮灯主路快去快回";
      if (sceneId === "boost") return "留在家里安静回血";
      return "轻事即走，不压重事";
    }
    if (sceneId === "peach") {
      if (hourKey === "wu" || hourKey === "wei" || hourKey === "shen") return door === "景门" ? "咖啡馆、展馆或商场" : "安静咖啡馆或书店";
      if (hourKey === "you") return "落日步道、餐厅或市集";
      return door === "景门" ? "清吧、Livehouse或夜市" : "微醺清吧或江边夜景";
    }
    if (sceneId === "run") {
      if (isNightHour(hourKey)) return "路灯亮的公园圈或操场";
      if (deity === "九天" || star === "天冲") return "开阔河滨道或大公园外圈";
      if (door === "休门" || deity === "太阴") return "树荫慢跑道或湖边栈道";
      return "路面平整的公园绿道";
    }
    if (sceneId === "money") {
      if (door === "生门" || star === "天任") return "务实茶楼或园区咖啡";
      if (door === "开门" || deity === "值符") return "正式写字楼或会议室";
      if (deity === "六合") return "安静圆桌餐厅或包厢";
      return "清爽安静的商务咖啡";
    }
    if (sceneId === "safe") {
      if (door === "杜门" || deity === "九地") return "熟悉老地方或室内场馆";
      return "亮灯正规、视野开阔处";
    }
    if (sceneId === "boost") {
      if (isDayHour(hourKey)) return "窗边晒太阳或安静书店";
      return "暖灯茶室、晚风散步";
    }
    return "视野通透、办事顺路处";
  }

  /* 轻柔本命五行关系（只在 boost 用 ±0.08 微调，其他场景仅做标签说明） */
  var GAN_ELEM = { 甲: "木", 乙: "木", 丙: "火", 丁: "火", 戊: "土", 己: "土", 庚: "金", 辛: "金", 壬: "水", 癸: "水" };
  function natalElemNote(dirElem, profile) {
    if (!profile) return { adj: 0, label: "" };
    var favs = profile.favorable || profile.favorableElements || profile.xiYong || profile.favElements || [];
    var avoids = profile.unfavorable || profile.avoidElements || profile.jiElements || [];
    if (typeof favs === "string") favs = favs.split("");
    if (typeof avoids === "string") avoids = avoids.split("");
    if (favs.indexOf(dirElem) >= 0) return { adj: 0.08, label: "本命偏喜" + dirElem };
    if (avoids.indexOf(dirElem) >= 0) return { adj: -0.08, label: "本命偏忌" + dirElem };
    var dayM = profile.dayMasterElement || GAN_ELEM[profile.dayMaster] || "";
    if (dayM) {
      if (ELEM_GEN[dirElem] === dayM) return { adj: 0.06, label: "生助日主(" + dirElem + "生" + dayM + ")" };
      if (dirElem === dayM) return { adj: 0.04, label: "同气帮身(" + dirElem + ")" };
      if (ELEM_CTRL[dirElem] === dayM) return { adj: -0.04, label: "微克日主(" + dirElem + "克" + dayM + ")" };
    }
    return { adj: 0, label: "" };
  }

  function ziweiDirBoost(natal, dirKey, scene) {
    var zw = natal && natal.ziwei;
    var mapSrc = zw && (zw.dayByDir || zw.byDir);
    if (!mapSrc) return { adj: 0, tags: [], palaces: [], isDayOnly: false };
    var raw = mapSrc[dirKey] || mapSrc[DIR_CN[dirKey]] || null;
    if (!raw) return { adj: 0, tags: [], palaces: [], isDayOnly: !!zw.dayByDir };
    var items = Array.isArray(raw) ? raw : [raw];
    var adj = 0, tags = [], palaces = [];
    items.forEach(function (info) {
      if (!info) return;
      var pName = info.palaceName || info.palace || "";
      if (pName) palaces.push(String(pName));
      var matchedPalace = (scene.zwPalaces || []).some(function (zp) { return pName.indexOf(zp) >= 0; });
      if (info.hua) {
        var tag = (info.source || "") + (info.star || "") + "化" + info.hua;
        tags.push(tag);
        if (info.hua === "禄") adj += matchedPalace ? 0.35 : 0.18;
        else if (info.hua === "科") adj += matchedPalace ? 0.26 : 0.14;
        else if (info.hua === "权") adj += matchedPalace ? 0.2 : 0.1;
        else if (info.hua === "忌") adj -= matchedPalace ? 0.3 : 0.14;
      } else if (info.note) {
        tags.push(String(info.note));
      }
    });
    return { adj: clamp(adj, -0.45, 0.55), tags: arrUniq(tags), palaces: arrUniq(palaces), isDayOnly: !!zw.dayByDir };
  }

  /* 提取某日某时辰的神煞列表 */
  function getShenshaForDir(natal, dirKey) {
    if (!natal) return [];
    var list = (natal.shenshaByDir && (natal.shenshaByDir[dirKey] || natal.shenshaByDir[DIR_CN[dirKey]])) || [];
    if (!list.length && Array.isArray(natal.shenshaList)) {
      list = natal.shenshaList.filter(function (s) { return normalizeDirKey(s.dir) === dirKey; });
    }
    return list;
  }
  function getShenshaForHour(natal, hourKey) {
    if (!natal) return [];
    var list = (natal.shenshaByHour && natal.shenshaByHour[hourKey]) || [];
    if (!list.length && Array.isArray(natal.shenshaList)) {
      list = natal.shenshaList.filter(function (s) { return s.hourKey === hourKey; });
    }
    return list;
  }

  /* 计算单一奇门宫位对场景的得分与细项 */
  function scorePalace(pal, scene, ssNames, zwInfo, opts) {
    var score = 0;
    var flags = [];
    if (!pal) return { score: 0, flags: flags };
    var deity = normDeity(pal.deity);
    var branchNorm = (opts && opts.branchNorm && opts.branchNorm > 1) ? opts.branchNorm : 1;
    var dw = scene.doorW[pal.door] || 0;
    var ew = scene.deityW[deity] || 0;
    var sw = scene.starW[pal.star] || 0;
    score += dw + ew + sw;
    if (pal.isEmpty) { score -= (scene.emptyPen / branchNorm); flags.push("时旬空"); }
    if (pal.menPo) { score -= scene.menPoPen; flags.push("门迫"); }
    if (pal.jiXing) { score -= scene.jiXingPen; flags.push("击刑"); }
    if (pal.isHorse) { score += scene.horseBonus; flags.push("驿马"); }
    if (opts.fu) { score -= scene.fuPen; flags.push("伏吟"); }
    if (opts.fan) { score -= scene.fanPen; flags.push("反吟"); }
    else {
      if (opts.doorFan) { score -= scene.fanPen * 0.45; flags.push("门反吟"); }
      if (opts.starFan) { score -= scene.fanPen * 0.35; flags.push("星反吟"); }
    }
    if (opts.sha) { score -= scene.shaPen; flags.push("煞方"); }
    if (opts.chong) { score -= (scene.chongPen / branchNorm); flags.push("日冲"); }
    if (opts.daoKind === "黄道") score += (scene.id === "safe" ? 0.55 : 0.25);
    if (opts.daoKind === "黑道") score -= (scene.id === "safe" ? 0.65 : 0.22);
    var ssSum = 0;
    (ssNames || []).forEach(function (nm) {
      var w = scene.ssW[nm];
      if (typeof w === "number") ssSum += w;
    });
    score += clamp(ssSum, -0.5, 1.35);
    if (zwInfo && typeof zwInfo.adj === "number") score += zwInfo.adj;
    if (opts.elemAdj) score += opts.elemAdj;
    return { score: round1(score), flags: arrUniq(flags) };
  }

  /* 一次性懒缓存：60 个代表日（步长 7 天，互质于 60 甲子，覆盖完整 10 干×12 支与四季）
     排除年支流年神煞（红鸾/天喜），避免把某一年的年神固定减掉而导致跨年后方向严重失衡！ */
  var _baselineCache = {};
  function getPalaceBaselines(sceneId, profile) {
    var profKey = (profile && profile.pillarsText) || "default";
    var cacheKey = sceneId + "::" + profKey;
    if (_baselineCache[cacheKey]) return _baselineCache[cacheKey];
    var zero = {};
    DIR_ORDER.forEach(function (dk) { zero[dk] = 0; });
    if (!Q.Qimen || !Q.Qimen.calcDayQimen12) { _baselineCache[cacheKey] = zero; return zero; }
    var scene = getScene(sceneId);
    var sums = {}, cnts = {};
    DIR_ORDER.forEach(function (dk) { sums[dk] = 0; cnts[dk] = 0; });
    var GOD_LABEL = { xi: "喜神", fu: "福神", cai: "财神", yangGui: "阳贵", yinGui: "阴贵" };
    var t0 = Date.UTC(2026, 0, 1);
    for (var s = 0; s < 60; s++) {
      var dt = new Date(t0 + s * 7 * 86400000);
      var yy = dt.getUTCFullYear(), mm = dt.getUTCMonth() + 1, dd = dt.getUTCDate();
      var qm12 = Q.Qimen.calcDayQimen12(yy, mm, dd);
      if (!qm12) continue;
      var alRaw = Q.Calendar && Q.Calendar.getAlmanac ? Q.Calendar.getAlmanac(yy, mm, dd) : null;
      var alMin = {
        sha: alRaw ? firstStr(alRaw.shaDir || alRaw.sha || "") : "",
        chong: alRaw && alRaw.chong ? (alRaw.chong.zhi || alRaw.chong) : "",
        godDirs: (alRaw && alRaw.godDirs) || {},
        daoKind: (alRaw && alRaw.daySpirit && typeof alRaw.daySpirit.isYellow === "boolean") ? (alRaw.daySpirit.isYellow ? "黄道" : "黑道") : ""
      };
      var nat = Q.Natal && Q.Natal.analyzeDay ? Q.Natal.analyzeDay(yy, mm, dd, profile) : null;
      for (var di = 0; di < DIR_ORDER.length; di++) {
        var dk = DIR_ORDER[di];
        var ssNames = getShenshaForDir(nat, dk)
          .filter(function (x) { return x.basis !== "年支"; })
          .map(function (x) { return x.name; });
        Object.keys(alMin.godDirs).forEach(function (gk) {
          if (alMin.godDirs[gk] === dk && GOD_LABEL[gk]) ssNames.push(GOD_LABEL[gk]);
        });
        ssNames = arrUniq(ssNames);
        var zwInfo = ziweiDirBoost(nat, dk, scene);
        var elemInfo = natalElemNote(DIR_ELEM[dk], profile);
        var elemAdj = (scene.id === "boost") ? clamp(elemInfo.adj, -0.08, 0.08) : 0;
        var sha = isShaDir(alMin, dk);
        var chong = isChongDir(alMin, dk);
        var bCnt = (DIR_TO_HOURS[dk] || []).length || 1;
        for (var hi = 0; hi < 12; hi++) {
          var qm = Array.isArray(qm12) ? qm12[hi] : qm12[HOUR_ORDER[hi]];
          if (!qm) continue;
          var pal = getPalaceOf(qm, dk);
          if (!pal) continue;
          var ff = checkFuFan(qm);
          var r = scorePalace(pal, scene, ssNames, zwInfo, {
            fu: ff.fu, fan: ff.fan, starFan: ff.starFan, doorFan: ff.doorFan,
            sha: sha, chong: chong, daoKind: alMin.daoKind, elemAdj: elemAdj, branchNorm: bCnt
          });
          sums[dk] += r.score;
          cnts[dk] += 1;
        }
      }
    }
    var mean = {};
    var tot = 0, n = 0;
    DIR_ORDER.forEach(function (dk) {
      mean[dk] = cnts[dk] ? (sums[dk] / cnts[dk]) : 0;
      tot += mean[dk]; n++;
    });
    var grandMean = n ? tot / n : 0;
    var offset = {};
    DIR_ORDER.forEach(function (dk) { offset[dk] = round1(mean[dk] - grandMean); });
    _baselineCache[cacheKey] = offset;
    return offset;
  }

  /* 动态排名 + 绝对底线保护 + 落空上限锁死 */
  function assignTones(items, countGood, countOk, countWarn, floorBad) {
    var sorted = items.slice().sort(function (a, b) {
      if (b.score !== a.score) return b.score - a.score;
      return a.idx - b.idx;
    });
    var maxScore = sorted.length ? sorted[0].score : 0;
    sorted.forEach(function (it, rank) {
      var t = "ok";
      if (rank < countGood) t = "good";
      else if (rank < countGood + countOk) t = "ok";
      else if (rank < countGood + countOk + countWarn) t = "warn";
      else t = "bad";

      /* 绝对底线护栏 */
      if (it.score <= floorBad && (t === "good" || t === "ok")) t = "warn";
      if (it.score <= floorBad - 1.2) t = "bad";
      if (it.isSevere && t === "good") t = "ok";
      if (it.isSevere && it.score < maxScore - 1.6 && t === "ok") t = "warn";
      if (it.capTone === "ok" && t === "good") t = "ok";
      if (t === "bad" && it.score > 1.2 && !it.isSevere) t = "warn";
      it.tone = t;
    });
    return items;
  }

  /* 主导频度统计（全天 12 个时辰中出现最多的门/神/星） */
  function modeStr(arr) {
    var c = {}, best = "", bn = 0;
    arr.forEach(function (x) {
      if (!x) return;
      c[x] = (c[x] || 0) + 1;
      if (c[x] > bn) { bn = c[x]; best = x; }
    });
    return best;
  }

  /* 写入命名空间片段供后续 append */
  Q.__ScenesInternal = {
    DIR_ORDER: DIR_ORDER, HOUR_ORDER: HOUR_ORDER,
    DIR_MID: DIR_MID, HOUR_MID: HOUR_MID,
    DIR_TO_HOURS: DIR_TO_HOURS, HOUR_TO_DIR: HOUR_TO_DIR,
    DIR_CN: DIR_CN, DIR_PALACE_NUM: DIR_PALACE_NUM,
    DIR_PALACE_NAME: DIR_PALACE_NAME, DIR_ELEM: DIR_ELEM,
    HOUR_CN: HOUR_CN, HOUR_RANGE: HOUR_RANGE, HOUR_START: HOUR_START,
    SCENE_HOURS: SCENE_HOURS, HARSH_DOORS: HARSH_DOORS, HARSH_DEITIES: HARSH_DEITIES,
    normDeity: normDeity, dirCN: dirCN, isDayHour: isDayHour, isEveningHour: isEveningHour,
    TONE_LABEL: TONE_LABEL, TONE_COLOR: TONE_COLOR,
    SCENES: SCENES, SCENE_MAP: SCENE_MAP, getScene: getScene,
    clamp: clamp, round1: round1, arrUniq: arrUniq, firstStr: firstStr,
    normalizeDirKey: normalizeDirKey, isShaDir: isShaDir,
    isChongHour: isChongHour, isChongDir: isChongDir, getHourChongFlag: getHourChongFlag,
    getPalaceOf: getPalaceOf, checkFuFan: checkFuFan,
    sceneVenue: sceneVenue, sceneVenueShort: sceneVenueShort, natalElemNote: natalElemNote,
    ziweiDirBoost: ziweiDirBoost, getShenshaForDir: getShenshaForDir,
    getShenshaForHour: getShenshaForHour, scorePalace: scorePalace,
    getPalaceBaselines: getPalaceBaselines,
    assignTones: assignTones, modeStr: modeStr
  };
})(typeof window !== "undefined" ? window : globalThis);

(function (root) {
  "use strict";
  var Q = root.QJE;
  var I = Q.__ScenesInternal;

  /* 场景行动清单（讲人话，不写套话） */
  var SCENE_GOOD = {
    all: {
      good: ["推进今天最要紧的那一件事", "主动联系要拍板的人或敲定方案", "出门办事、看场地、约谈合作"],
      ok: ["按计划走常规流程、对接进度", "处理沟通、跑腿、顺带见人", "把前半段铺垫好的事往前推半步"],
      warn: ["做准备、查资料、整理清单", "递个话、露个面，不急着要答复", "轻事照办，顺便观察对方态度"],
      bad: ["复盘旧账、收尾整理、早点歇", "线上沟通留文字，省去来回跑", "把重要决定往顺的时段/方位挪"]
    },
    peach: {
      good: ["约想见的人出来坐坐或散步", "去人气好、灯光舒服的街区逛逛", "主动搭话、接新局、换个新鲜环境"],
      ok: ["参加熟人组的小局或轻松饭局", "下班顺路去咖啡馆、书店、市集透气", "发条轻松消息试探周末档期"],
      warn: ["只去熟地方坐会儿，不硬凑陌生局", "聊点轻松日常，别急着摊牌表态", "看一眼气氛不对就提前转场"],
      bad: ["在家收拾房间、追剧、早睡养精神", "想见面改到顺一点的方位或时段", "别在情绪低落时硬约、别喝大"]
    },
    money: {
      good: ["主动谈报价、聊合作、推核心业务", "约见能拍板的人或关键客户", "落地副业动作、发方案、收尾款"],
      ok: ["对账、发资料、跟进老客户", "做调研、跑现场、把条件列清楚", "小额试单或约好下次深聊的时间"],
      warn: ["只聊框架不落笔、不急着打款", "多听对方报价，核心底牌先留着", "复核合同细节、发票与交付时间"],
      bad: ["停手观望，别垫钱、别冲动投新盘", "清理旧账、修细节、等顺风再谈", "大额消费和借贷一律先放一放"]
    },
    run: {
      good: ["把主跑路线放这方，配速可以拉一点", "出门透气、快走或骑行都很舒畅", "约跑友一起拉个舒服的长距离"],
      ok: ["轻松慢跑、间歇快走或绕公园两圈", "顺路取个东西再跑回家，节奏刚好", "注意热身五分钟，保持呼吸匀速"],
      warn: ["降一点配速，选熟路和亮灯主干道", "绕开施工路段、狭窄巷道和陡坡", "跑完多做小腿和膝盖拉伸"],
      bad: ["改做室内核心、瑜伽或泡沫轴放松", "别在暗路和车流密集口硬冲配速", "状态发沉就休息，明天再把量补回来"]
    },
    safe: {
      good: ["选这个方向/时段办必须出门的事", "把重要东西和行程安排在最稳的窗口", "保持正常节奏，省心省力"],
      ok: ["照常出行办事，守规矩、留余地", "跟家人或朋友报个行程更踏实", "遇事慢半拍回应，不接情绪话"],
      warn: ["少凑热闹、别争一口气", "交通预留十分钟缓冲，别赶最后一秒", "钱财证件贴身放好，少走偏僻路"],
      bad: ["非必要不往这边去，改期或绕行", "不硬碰硬、不深夜独自去陌生地方", "把高风险动作挪到稳妥时段"]
    },
    boost: {
      good: ["出去透透气、理清下一阶段计划", "去喜欢且安静的角落读两章书", "好好吃顿顺口饭，把电量慢慢充满"],
      ok: ["整理桌面、删杂乱消息、轻运动出汗", "和让人舒服的熟人聊十分钟", "写几句当天想法，不给自己加压"],
      warn: ["少刷消耗精力的内容，减少无效社交", "不逼自己马上想通所有事", "喝点温水、活动肩颈、稳住呼吸"],
      bad: ["停掉没必要的局，直接回家休息", "别在耗神的地方久待、别熬夜复盘", "洗个热水澡，把节奏放慢到最低"]
    }
  };

  /* 按 门/神/神煞 动态微调行动建议，让 30 天有真实变化不复读 */
  function buildDynamicGood(sceneId, tone, ctx) {
    var base = (SCENE_GOOD[sceneId][tone] || SCENE_GOOD.all.ok).slice();
    var door = ctx.mainDoor || "";
    var deity = I.normDeity(ctx.mainDeity);
    var ss = ctx.ssNames || [];
    var hk = ctx.hourKey || "";
    if (sceneId === "boost" && I.isDayHour(hk) && tone === "good") {
      base[0] = "晒晒太阳发会儿呆，理清下一阶段计划";
    } else if (sceneId === "boost" && !I.isDayHour(hk) && tone === "good") {
      base[0] = "傍晚散散步、吹吹风，把紧绷的脑子放空";
    }
    if (tone === "bad") return base;
    if (door === "生门" && sceneId === "money") base[0] = "生门当值，优先推报价、回款和能落袋的实际事";
    else if (door === "开门" && sceneId === "money") base[0] = "开门主通达，适合见新客户、开新局或敲定合作";
    else if (door === "景门" && sceneId === "peach") base[0] = "景门气氛足，往灯光好看、人流活络的街区走";
    else if (door === "休门" && sceneId === "peach") base[0] = "休门偏松弛，约安静舒服的局更容易聊到心里";
    else if (door === "杜门" && sceneId === "safe") base[0] = "杜门好藏锋，安安静静按熟路线办事最省心";
    else if (door === "死门") base[2] = "碰到死门时段收着点，只做收尾和旧事整理";
    else if (door === "惊门") base[2] = "碰到惊门时段少争辩，重要沟通尽量留文字";
    else if (door === "伤门") base[2] = "碰到伤门时段慢半拍，防急躁磕碰或一时冲动";

    if (deity === "六合" && sceneId !== "safe") base[1] = "借六合撮合力，适合双人约见、拉桥或谈成共识";
    else if (deity === "九天" && (sceneId === "run" || sceneId === "money")) base[1] = "九天宜动宜远，把路线或动作往前多推半步";
    else if (deity === "太阴" && (sceneId === "boost" || sceneId === "peach")) base[1] = "太阴气柔和，适合安静深聊或一个人充电";
    else if (deity === "值符") base[1] = "值符撑场，有事直接找能拍板的人，少绕弯";
    else if (deity === "玄武") base[2] = "值玄武先核细节，别凭口头话就急着定下来";
    else if (deity === "白虎") base[2] = "值白虎动作放轻，避开硬碰硬和急躁赶时间";
    else if (deity === "螣蛇") base[2] = "值螣蛇留个备选，对方改口或绕路时别上火";

    if (ss.indexOf("驿马") >= 0 && sceneId === "run") base[0] = "驿马逢动，今天换条新路线跑起来格外顺脚";
    else if ((ss.indexOf("桃花") >= 0 || ss.indexOf("红鸾") >= 0) && sceneId === "peach") base[1] = "桃花/红鸾引动，主动打声招呼更容易接上话";
    else if (ss.indexOf("日禄") >= 0 && sceneId === "money") base[1] = "日禄进场，把该要的预算或报酬明明白白说出来";
    else if (ss.indexOf("文昌") >= 0 && sceneId === "money") base[2] = "文昌利文书，把方案、报价单和合同顺手写利索";
    else if (ss.indexOf("华盖") >= 0 && sceneId === "boost") base[1] = "带华盖宜独处，关掉干扰自己待一小时最回血";
    return base;
  }

  function buildDynamicBad(sceneId, tone, ctx) {
    var base = (SCENE_BAD[sceneId][tone] || SCENE_BAD.all.ok).slice();
    var deity = I.normDeity(ctx.mainDeity);
    var door = ctx.mainDoor || "";
    if (deity === "玄武" && sceneId === "money") base[0] = "轻信口头承诺或未核对账目就转钱";
    else if (deity === "白虎" && sceneId === "run") base[0] = "省热身硬冲配速或走车多急弯";
    else if (deity === "螣蛇") base[1] = "被临时改口打乱节奏，反复内耗";
    else if (door === "惊门") base[1] = "顺嘴多说半句引发小误会或拌嘴";
    else if (door === "伤门") base[0] = "带情绪花钱、赶时间硬挤硬闯";
    else if (door === "死门" && tone !== "bad") base[1] = "在偏闷压抑的气氛里硬推新想法";
    return base;
  }

  var SCENE_BAD = {
    all: {
      good: ["光顾着看盘不行动", "同时开太多支线"],
      ok: ["期待一步到位", "把小摩擦放大"],
      warn: ["硬逼对方当场表态", "临时加码大额承诺"],
      bad: ["赌气硬刚、拍脑袋签约", "明知不顺还往里押重注"]
    },
    peach: {
      good: ["端着放不开、一直看手机", "嘴太快聊到扫兴话题"],
      ok: ["期待过高、把偶遇当必成", "一上来就查户口"],
      warn: ["喝多失态或情绪上头", "追着不想接话的人聊"],
      bad: ["去嘈杂混乱的局消耗自己", "在冷场时强行找存在感"]
    },
    money: {
      good: ["顺风时忘看合同条款", "口头承诺不落书面"],
      ok: ["没核成本就急着答应", "拖延收尾"],
      warn: ["轻信画大饼、口头保收益", "不看现金流就先垫资"],
      bad: ["签重合同、借钱担保、冲动加仓", "被催单逼着当场付款"]
    },
    run: {
      good: ["省掉热身直接冲刺", "只顾看表忘了看路"],
      ok: ["穿错鞋硬顶水泥地", "空腹太久硬跑"],
      warn: ["低头看手机过路口", "戴降噪耳机全封闭听歌"],
      bad: ["熬夜硬刷配速", "在暗路坑洼处追速度"]
    },
    safe: {
      good: ["因为顺就彻底松懈", "边走边低头回消息"],
      ok: ["跟路人或司机斗气", "图省事违规抄近道"],
      warn: ["在吵闹拥挤处久留", "把贵重物品放视线外"],
      bad: ["深夜单独赶偏僻路", "明知有摩擦还硬去理论"]
    },
    boost: {
      good: ["把难得的好状态全耗在别人事上", "一边歇着一边内耗"],
      ok: ["填满日程不留空隙", "用报复性熬夜补偿白天"],
      warn: ["强行打鸡血硬扛疲劳", "找消耗型的人倾诉"],
      bad: ["去压抑嘈杂的地方凑数", "拿咖啡硬撑透支明天"]
    }
  };

  /* 四派独立结论：各说各的，不和稀泥 */
  function buildFourViews(ctx) {
    var deity = I.normDeity(ctx.mainDeity);
    var qmGoodTh = ctx.mode === "allday" ? 0.55 : 0.8;
    var qmBadTh = ctx.mode === "allday" ? -0.55 : -0.8;
    var qmSt = ctx.qmScore >= qmGoodTh ? "吉" : (ctx.qmScore <= qmBadTh ? "凶" : "中");
    var qmParts = [];
    if (ctx.mainDoor) qmParts.push(ctx.mainDoor);
    if (deity) qmParts.push(deity);
    if (ctx.mainStar) qmParts.push(ctx.mainStar);
    var qmTail = [];
    if (ctx.emptyHours && ctx.emptyHours.length) {
      qmTail.push(ctx.emptyLabel || (ctx.mode === "now" ? "此刻时旬空" : "时旬空" + ctx.emptyHours.length + "个时辰"));
    } else if (ctx.mode === "allday") {
      qmTail.push("全天不空");
    }
    if (ctx.menPoCount > 0) qmTail.push("门迫" + (ctx.mode === "allday" ? ctx.menPoCount + "次" : ""));
    if (ctx.jiXingCount > 0) qmTail.push("击刑");
    if (ctx.fu) qmTail.push("伏吟");
    if (ctx.fan) qmTail.push("全盘反吟");
    else {
      if (ctx.doorFan) qmTail.push("门反吟");
      if (ctx.starFan) qmTail.push("星反吟");
    }
    if (ctx.isHorse) qmTail.push("带驿马");
    var qmText = (qmParts.join("+") || "常规宫格") + "。" + (qmTail.length ? qmTail.join("，") + "。" : "") +
      (qmSt === "吉" ? "虚实站得住，推得动。" : (qmSt === "凶" ? "这格气虚或顶着阻，别押重事。" : "能过但力道偏平，挑准点去。"));

    var bzSt = "中", bzParts = [];
    if (ctx.ssNames && ctx.ssNames.length) {
      bzParts.push("落" + ctx.ssNames.join("、"));
      bzSt = ctx.ssNames.some(function (n) { return ["桃花", "红鸾", "天喜", "日禄", "财神", "阳贵", "阴贵", "文昌", "驿马", "福神"].indexOf(n) >= 0; }) ? "吉" : "中";
    } else {
      bzParts.push("无特殊神煞落这一格");
    }
    if (ctx.chong) { bzParts.push("逢日冲，变量偏多"); bzSt = (bzSt === "吉" ? "存疑" : "凶"); }
    if (ctx.elemNote) {
      var refTag = ctx.isBoost ? "" : "（本命参考，当前场景不扣分）";
      bzParts.push(ctx.elemNote + refTag);
    }
    var bzText = bzParts.join("；") + "。";

    var hlSt = "中", hlParts = [];
    if (ctx.sha) { hlParts.push("犯当日煞方"); hlSt = "凶"; }
    else if (ctx.daoKind === "黄道") { hlParts.push("黄道吉神值"); hlSt = "吉"; }
    else if (ctx.daoKind === "黑道") { hlParts.push("黑道值，动作宜收"); hlSt = "凶"; }
    if (ctx.hlBrief) hlParts.push(ctx.hlBrief);
    if (!hlParts.length) hlParts.push("黄历无特别忌讳，正常按事走");
    var hlText = hlParts.join("；") + "。";

    var zwSt = "中", zwText = (ctx.zwInfo && ctx.zwInfo.isDayOnly) ? "流日四化无明显冲动，今日不拉偏票。" : "旁证平平，今日不拉偏票。";
    if (ctx.zwInfo && (ctx.zwInfo.tags.length || ctx.zwInfo.palaces.length)) {
      var hasLu = ctx.zwInfo.tags.some(function (t) { return t.indexOf("禄") >= 0 || t.indexOf("科") >= 0 || t.indexOf("权") >= 0; });
      var hasJi = ctx.zwInfo.tags.some(function (t) { return t.indexOf("忌") >= 0; });
      if (hasLu && !hasJi) zwSt = "吉";
      else if (hasJi && !hasLu) zwSt = "凶";
      else if (hasLu && hasJi) zwSt = "存疑";
      zwText = (ctx.zwInfo.palaces.length ? ctx.zwInfo.palaces.join("/") + "宫" : "此方") +
        (ctx.zwInfo.tags.length ? "引动 " + ctx.zwInfo.tags.join("、") : "气象平和") + "。";
    }

    var views = [
      { s: "奇门", st: qmSt, t: qmText },
      { s: "八字", st: bzSt, t: bzText },
      { s: "黄历", st: hlSt, t: hlText },
      { s: "紫微", st: zwSt, t: zwText }
    ];
    var warnBits = [];
    if (ctx.menPoCount > 0) warnBits.push("门迫");
    if (ctx.jiXingCount > 0) warnBits.push("击刑");
    if (ctx.fan) warnBits.push("反吟");
    else {
      if (ctx.doorFan) warnBits.push("门反吟");
      if (ctx.starFan) warnBits.push("星反吟");
    }
    if (ctx.fu) warnBits.push("伏吟");
    if (ctx.sha) warnBits.push("煞方");
    if (ctx.chong) warnBits.push("日冲");
    if (ctx.emptyHours && ctx.emptyHours.length) warnBits.push("时旬空");
    if (I.HARSH_DEITIES[deity]) warnBits.push(deity);
    if (I.HARSH_DOORS[ctx.mainDoor]) warnBits.push(ctx.mainDoor);

    var sts = views.map(function (v) { return v.st; });
    var hasGood = sts.indexOf("吉") >= 0;
    var hasBad = sts.indexOf("凶") >= 0 || sts.indexOf("存疑") >= 0;
    var diff = "", agree = "";
    if (hasGood && hasBad) {
      var gList = views.filter(function (v) { return v.st === "吉"; }).map(function (v) { return v.s; }).join("、");
      var bList = views.filter(function (v) { return v.st === "凶" || v.st === "存疑"; }).map(function (v) { return v.s; }).join("、");
      diff = gList + "偏顺，" + bList + "留了心眼。奇门看虚实落地，黄历管避坑，紫微只当旁证——按场景自己取舍，别硬说全好或全坏。";
    } else if (sts.every(function (x) { return x === "吉"; })) {
      if (warnBits.length === 0) {
        agree = "四派都给绿灯，这格算是难得的干净窗口。";
      } else {
        agree = "大面偏顺，但带" + warnBits.slice(0, 3).join("/") + "，推进时留点缓冲。";
      }
    } else if (sts.filter(function (x) { return x === "凶"; }).length >= 2) {
      agree = "多派同时提醒踩刹车，今天这一格就别硬顶了。";
    }
    return { views: views, diff: diff, agree: agree };
  }

  /* 实际风险提示：绝不漏报凶门凶神，也不在有凶象时写「没空也没硬煞」 */
  function buildWarn(ctx, modeArg) {
    var mode = modeArg || ctx.mode || "allday";
    var deity = I.normDeity(ctx.mainDeity);
    var door = ctx.mainDoor || "";
    var parts = [];
    if (ctx.sha) parts.push("撞上当日煞方，容易白折腾或起摩擦");
    if (ctx.fan) parts.push("逢全盘反吟，判断容易反着来，大事先别拍板");
    else {
      if (ctx.doorFan) parts.push("逢八门反吟，事推起来容易反复，留点余地");
      if (ctx.starFan) parts.push("逢九星反吟，想法容易来回翻，先稳住再定");
    }
    if (!ctx.fan && ctx.fu) parts.push("逢伏吟，节奏偏慢容易原地打转，适合复盘收尾");
    if (ctx.chong) parts.push("逢日冲，计划容易临时变卦，留好备选");
    if (ctx.emptyHours && ctx.emptyHours.length) {
      if (mode === "now") parts.push("此刻这个宫位踩中时旬空，话能聊但别急着要结果");
      else parts.push(ctx.emptyHours.map(function (h) { return I.HOUR_CN[h]; }).slice(0, 3).join("/") + "踩时旬空，避开这几段谈硬结果");
    }
    if (ctx.menPoCount > 0) parts.push(mode === "now" ? "门迫，事推起来费劲，别硬顶" : "有" + ctx.menPoCount + "个时辰门迫，遇到阻力先绕一步");
    if (ctx.jiXingCount > 0) parts.push("带击刑，注意情绪急躁或细节出错");
    if (door === "死门") parts.push("死门值班，气场偏闷，不适合找乐子或推新事");
    else if (door === "惊门") parts.push("惊门值班，容易多想、拌嘴或出小岔子");
    else if (door === "伤门") parts.push("伤门值班，防急躁磕碰或花钱不痛快");
    if (deity === "白虎") parts.push("值白虎，防硬碰硬或磕碰受伤");
    else if (deity === "玄武") parts.push("值玄武，防迷糊破财或信息不实");
    else if (deity === "螣蛇") parts.push("值螣蛇，容易临时绕路、反复改口");
    if (!parts.length) {
      return mode === "allday" ? "全天不空，也没撞上明显硬雷，按正常分寸走就行。" : "此刻这一格没空也没硬煞，别太贪心就行。";
    }
    return parts.slice(0, 3).join("；") + "。";
  }

  /* 生成 6 张底部行动卡：全部 6 场景严格避开 23:00–05:00（zi/chou/yin）！ */
  function buildTasks(scene, mode, dirEntries, hourEntries, focusHourKey) {
    var tasks = [];
    var usedDir = {};
    var isRun = scene.id === "run";
    var allowed = I.SCENE_HOURS[scene.id] || I.SCENE_HOURS.all;
    var fhIdx = I.HOUR_ORDER.indexOf(focusHourKey);
    var runNameMap = {
      mao: "晨跑 · 卯时", chen: "早跑 · 辰时", shen: "午后 · 申时",
      you: "傍晚跑 · 酉时", xu: "夜跑 · 戌时", hai: "晚跑 · 亥时"
    };

    var dSorted = dirEntries.slice().sort(function (a, b) { return b.score - a.score; });
    var hPool = hourEntries.filter(function (h) { return allowed.indexOf(h.key) >= 0; });
    if (mode === "now") {
      var remWaking = hPool.filter(function (h) { return h.idx >= fhIdx; });
      if (remWaking.length >= 2) hPool = remWaking;
      else if (remWaking.length === 1) hPool = remWaking.concat(hPool.filter(function (h) { return h.idx < fhIdx; }).slice(0, 1));
    }
    if (!hPool.length) hPool = hourEntries.filter(function (h) { return allowed.indexOf(h.key) >= 0; });
    var hSorted = hPool.slice().sort(function (a, b) { return b.score - a.score; });

    function pickBestDirFor(hk, preferUnused) {
      var list = preferUnused ? dSorted.filter(function (d) { return !usedDir[d.key]; }) : dSorted;
      if (!list.length) list = dSorted;
      if (mode === "allday") {
        var nonEmpty = list.filter(function (d) { return d.emptyHours.indexOf(hk) < 0; });
        if (nonEmpty.length) return nonEmpty[0];
      }
      return list[0];
    }

    var titlesByScene = {
      all: ["头号主推", "次优顺路", "稳妥备选", "轻松搭桥", "收心整理", "避坑提醒"],
      peach: ["最容易遇乐子", "轻松约见", "氛围第二选", "傍晚顺路逛", "安静聊聊天", "今晚别往这凑"],
      money: ["主谈合作", "见贵人窗口", "务实推进", "线上对接", "收尾核账", "防坑别押注"],
      run: ["最佳开跑", "次优路线", "备选窗口", "轻松慢跑", "收操透气", "这条先绕开"],
      safe: ["最稳出行", "安心办事", "省心备选", "安静避人", "轻事快办", "风险绕行"],
      boost: ["最能回血", "透透气理思绪", "安静独处", "轻动出汗", "早点收心", "耗神避开"]
    };
    var labels = (titlesByScene[scene.id] || titlesByScene.all).slice();

    if (isRun) {
      var chosen = hSorted.slice(0, 5);
      chosen.forEach(function (hr, idx) {
        var dr = pickBestDirFor(hr.key, idx < 4);
        usedDir[dr.key] = 1;
        var isPastRun = (mode === "now" && hr.idx < fhIdx);
        var tone = isPastRun ? "gray" : (hr.tone === "bad" ? "warn" : (dr.tone === "good" && hr.tone === "good" ? "good" : (dr.tone === "bad" || hr.tone === "bad" ? "warn" : "ok")));
        tasks.push({
          name: (isPastRun ? "已过 · " : "") + (runNameMap[hr.key] || (I.HOUR_CN[hr.key] + "跑")),
          dir: dr.key,
          hours: [hr.key],
          tone: tone,
          slot: I.HOUR_RANGE[hr.key].slice(0, 5) + " · 往" + I.DIR_CN[dr.key] + (isPastRun ? "（已过）" : ""),
          note: isPastRun ? "该时段已过，路线仍可参考" : I.sceneVenueShort("run", dr.mainDoor, dr.mainDeity, dr.mainStar, tone, hr.key)
        });
      });
      var worstDir = dSorted[dSorted.length - 1];
      var worstRunH = hSorted[hSorted.length - 1];
      tasks.push({
        name: labels[5],
        dir: worstDir.key,
        hours: [worstRunH.key],
        tone: "bad",
        slot: "避开" + I.DIR_CN[worstDir.key] + " · " + I.HOUR_CN[worstRunH.key],
        note: worstDir.flags.length ? "容易" + worstDir.flags.slice(0, 2).join("/") + "，换条熟路跑" : "这段状态偏沉，改室内拉伸"
      });
      return tasks;
    }

    var allCardNotes = [
      function (dr, hr) { return (dr.mainDoor ? dr.mainDoor + "+" + dr.mainDeity + "，" : "") + "今天最要紧的事优先放这"; },
      function (dr, hr) { return "顺路办沟通跑腿，配合" + I.HOUR_CN[hr.key] + "少折腾"; },
      function (dr, hr) { return I.sceneVenueShort(scene.id, dr.mainDoor, dr.mainDeity, dr.mainStar, dr.tone, hr.key); },
      function (dr, hr) { return dr.ssNames.length ? "带" + dr.ssNames[0] + "，递话搭桥挺顺手" : "轻事照办，不急着押重注"; }
    ];
    for (var i = 0; i < 4; i++) {
      var hr = hSorted[i % hSorted.length];
      var dr = pickBestDirFor(hr.key, true);
      usedDir[dr.key] = 1;
      var pairTone = (dr.tone === "good" && (hr.tone === "good" || hr.tone === "ok")) ? "good"
        : (dr.tone === "bad" || hr.tone === "bad" ? "warn" : "ok");
      var cardTitle = labels[i];
      if (scene.id === "peach" && i === 3) {
        cardTitle = I.isEveningHour(hr.key) ? "下班顺路逛" : (I.isDayHour(hr.key) ? "午后轻松逛" : "夜里顺路逛");
      } else if (scene.id === "boost" && i === 1) {
        cardTitle = I.isDayHour(hr.key) ? "晒太阳理思绪" : "晚风放空";
      }
      var isPastInNow = (mode === "now" && hr.idx < fhIdx);
      if (isPastInNow) cardTitle = "今日已过 · " + cardTitle;
      var noteTxt = "";
      if (isPastInNow) {
        noteTxt = "该时段已过，可参考方位" + I.DIR_CN[dr.key] + "；重事改明天";
      } else if (scene.id === "all") {
        noteTxt = allCardNotes[i](dr, hr);
      } else if (scene.id === "peach") {
        noteTxt = I.sceneVenueShort("peach", dr.mainDoor, dr.mainDeity, dr.mainStar, pairTone, hr.key);
      } else {
        var gPool = buildDynamicGood(scene.id, pairTone === "good" ? "good" : (pairTone === "warn" ? "warn" : "ok"), {
          mainDoor: dr.mainDoor, mainDeity: dr.mainDeity, ssNames: dr.ssNames, hourKey: hr.key
        });
        noteTxt = gPool[i % gPool.length];
      }
      tasks.push({
        name: cardTitle,
        dir: dr.key,
        hours: [hr.key],
        tone: isPastInNow ? "gray" : pairTone,
        slot: I.HOUR_CN[hr.key] + " · " + I.DIR_CN[dr.key] + (isPastInNow ? "（已过）" : ""),
        note: noteTxt
      });
    }
    var focusEntry = hourEntries.filter(function (h) { return h.key === focusHourKey; })[0];
    var isLateNightFocus = ["zi", "chou", "yin"].indexOf(focusHourKey) >= 0;
    var midH = (mode === "now" || !isLateNightFocus) ? (focusEntry || hSorted[Math.min(4, hSorted.length - 1)]) : (hSorted[Math.min(4, hSorted.length - 1)] || hSorted[0]);
    var midD = pickBestDirFor(midH.key, false);
    tasks.push({
      name: mode === "now" ? "此刻就近" : labels[4],
      dir: midD.key,
      hours: [midH.key],
      tone: midH.tone === "bad" ? "warn" : midH.tone,
      slot: I.HOUR_CN[midH.key] + " · " + I.DIR_CN[midD.key],
      note: isLateNightFocus && mode === "now" ? "这会儿偏晚，办完就收早点歇"
        : (midH.tone === "bad" ? "这段偏沉，办点轻事收尾别硬顶" : "就在当下窗口，顺势办完收工")
    });
    var badD = dSorted[dSorted.length - 1];
    var badH = hSorted[hSorted.length - 1];
    tasks.push({
      name: labels[5],
      dir: badD.key,
      hours: [badH.key],
      tone: "bad",
      slot: "缓一缓 · " + I.DIR_CN[badD.key],
      note: badD.flags.length ? ("踩" + badD.flags.slice(0, 2).join("/") + "，重事别压这里") : ("得分最低，配" + I.HOUR_CN[badH.key] + "更要悠着")
    });
    return tasks;
  }

  I.SCENE_GOOD = SCENE_GOOD;
  I.SCENE_BAD = SCENE_BAD;
  I.buildDynamicGood = buildDynamicGood;
  I.buildDynamicBad = buildDynamicBad;
  I.buildFourViews = buildFourViews;
  I.buildWarn = buildWarn;
  I.buildTasks = buildTasks;
})(typeof window !== "undefined" ? window : globalThis);

(function (root) {
  "use strict";
  var Q = root.QJE;
  var I = Q.__ScenesInternal;

  function parseYMD(dateStr) {
    if (Q.Calendar && Q.Calendar.parseDateStr) {
      var p = Q.Calendar.parseDateStr(dateStr);
      if (p) {
        var py = typeof p.y === "number" ? p.y : p.year;
        var pm = typeof p.m === "number" ? p.m : p.month;
        var pd = typeof p.d === "number" ? p.d : p.day;
        if (typeof py === "number" && typeof pm === "number" && typeof pd === "number") {
          return { y: py, m: pm, d: pd };
        }
      }
    }
    var m = String(dateStr || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) {
      var now = new Date();
      return { y: now.getFullYear(), m: now.getMonth() + 1, d: now.getDate() };
    }
    return { y: +m[1], m: +m[2], d: +m[3] };
  }

  function weekdayCN(y, m, d) {
    var w = new Date(y, m - 1, d).getDay();
    return "周" + "日一二三四五六".charAt(w);
  }

  function normalizePillars(pObj) {
    if (!pObj) return { full: "—", short: "—", hour: "—", kong: "—", raw: {} };
    if (typeof pObj === "string") return { full: pObj, short: pObj, hour: "—", kong: "—", raw: {} };
    function gz(x) { return !x ? "" : (typeof x === "string" ? x : (x.gz || ((x.gan || "") + (x.zhi || "")))); }
    var y = gz(pObj.year || pObj.yearGZ);
    var mo = gz(pObj.month || pObj.monthGZ);
    var da = gz(pObj.day || pObj.dayGZ);
    var hr = gz(pObj.hour || pObj.hourGZ);
    var full = pObj.text || pObj.full || [y, mo, da, hr].filter(Boolean).join(" ");
    var shortStr = [y, mo, da].filter(Boolean).join(" ") || full;
    var kong = pObj.dayKong || pObj.kong || pObj.kongWang || pObj.xunKong || "—";
    if (Array.isArray(kong)) kong = kong.join("");
    return { full: full, short: shortStr, hour: hr ? hr + "时" : "—", kong: kong, raw: pObj };
  }

  function normalizeAlmanac(al) {
    if (!al) return { yi: [], ji: [], sha: "", chong: "", daoKind: "", star: "", brief: "", godDirs: {}, hourSpirits: {} };
    var yi = Array.isArray(al.yi) ? al.yi : [];
    var ji = Array.isArray(al.ji) ? al.ji : [];
    var daoKind = "";
    if (al.daySpirit && typeof al.daySpirit.isYellow === "boolean") {
      daoKind = al.daySpirit.isYellow ? "黄道" : "黑道";
    }
    var shaRaw = I.firstStr(al.shaDir || al.sha || "");
    var shaCN = I.firstStr(al.shaDirName || "") || I.dirCN(shaRaw);
    var chong = (al.chong && typeof al.chong === "object") ? (al.chong.zhi || "") : I.firstStr(al.chong || "");
    var parts = [];
    if (al.daySpirit && al.daySpirit.name) parts.push(al.daySpirit.name + "(" + daoKind + ")");
    if (al.jianchu && al.jianchu.name) parts.push(al.jianchu.name + "日");
    if (al.xiu && al.xiu.name) parts.push(al.xiu.name + "宿" + (al.xiu.good ? "吉" : "慎"));
    return {
      yi: yi, ji: ji, sha: shaCN, shaRaw: shaRaw, chong: chong, daoKind: daoKind,
      star: (al.xiu && al.xiu.name) || "", brief: parts.join(" · "),
      godDirs: al.godDirs || {}, hourSpirits: al.hourSpirits || {}, raw: al
    };
  }

  function normalizeActiveHex(hx) {
    if (!hx) return null;
    if (hx.ben && hx.ben.lines) return hx;
    if (hx.benGua && hx.baseBits) {
      var dynIdx = (hx.movingPositions || []).map(function (p) { return p - 1; });
      return {
        question: hx.question || "",
        ben: { name: hx.benGua.name, lines: hx.baseBits, dyn: dynIdx, note: hx.benGua.palace || "" },
        bian: hx.bianGua ? { name: hx.bianGua.name, lines: hx.changedBits || hx.baseBits, dyn: [], note: hx.bianGua.palace || "" } : null,
        summary: hx.benGua.brief || ""
      };
    }
    return null;
  }

  function buildDayView(dateStr, sceneId, mode, focusHourKey, profile, activeHex) {
    var scene = I.getScene(sceneId);
    var vMode = (mode === "now") ? "now" : "allday";
    var fhKey = I.HOUR_ORDER.indexOf(focusHourKey) >= 0 ? focusHourKey : "si";
    var fhIdx = I.HOUR_ORDER.indexOf(fhKey);
    var fhClock = I.HOUR_START[fhKey];
    var ymd = parseYMD(dateStr);
    var y = ymd.y, m = ymd.m, d = ymd.d;
    var iso = y + "-" + String(m).padStart(2, "0") + "-" + String(d).padStart(2, "0");

    var prof = profile || (Q.Natal && Q.Natal.getProfile ? Q.Natal.getProfile() : null);
    var pRaw = Q.Calendar && Q.Calendar.getPillars ? Q.Calendar.getPillars(y, m, d, fhClock) : null;
    var pillars = normalizePillars(pRaw);
    var alRaw = Q.Calendar && Q.Calendar.getAlmanac ? Q.Calendar.getAlmanac(y, m, d) : null;
    var al = normalizeAlmanac(alRaw);
    var natal = Q.Natal && Q.Natal.analyzeDay ? Q.Natal.analyzeDay(y, m, d, prof) : null;

    /* 12 时辰奇门局 */
    var qm12 = [];
    if (Q.Qimen && Q.Qimen.calcDayQimen12) {
      var raw12 = Q.Qimen.calcDayQimen12(y, m, d);
      if (Array.isArray(raw12)) qm12 = raw12;
      else if (raw12 && typeof raw12 === "object") {
        qm12 = I.HOUR_ORDER.map(function (hk, idx) { return raw12[hk] || raw12[idx] || null; });
      }
    }
    if (qm12.length < 12 && Q.Qimen && Q.Qimen.calcQimen) {
      qm12 = I.HOUR_ORDER.map(function (hk) { return Q.Qimen.calcQimen(y, m, d, I.HOUR_START[hk]); });
    }
    var qmNow = qm12[fhIdx] || (Q.Qimen && Q.Qimen.calcQimen ? Q.Qimen.calcQimen(y, m, d, fhClock) : null);

    /* ---------- 计算 8 个方位 ---------- */
    var GOD_LABEL = { xi: "喜神", fu: "福神", cai: "财神", yangGui: "阳贵", yinGui: "阴贵" };
    var baselines = (vMode === "allday") ? I.getPalaceBaselines(scene.id, prof) : null;
    var dirEntries = I.DIR_ORDER.map(function (dk, idx) {
      var ssList = I.getShenshaForDir(natal, dk);
      var ssNames = ssList.map(function (s) { return s.name; });
      Object.keys(al.godDirs || {}).forEach(function (gk) {
        if (al.godDirs[gk] === dk && GOD_LABEL[gk]) ssNames.push(GOD_LABEL[gk]);
      });
      ssNames = I.arrUniq(ssNames);
      var zwInfo = I.ziweiDirBoost(natal, dk, scene);
      var elemInfo = I.natalElemNote(I.DIR_ELEM[dk], prof);
      var elemAdj = (scene.id === "boost") ? I.clamp(elemInfo.adj, -0.08, 0.08) : 0;
      var sha = I.isShaDir(al, dk);
      var chong = I.isChongDir(al, dk);
      var bCnt = (I.DIR_TO_HOURS[dk] || []).length || 1;

      var emptyHours = [], menPoCount = 0, jiXingCount = 0, horseCount = 0;
      var fuCount = 0, fanCount = 0, starFanCount = 0, doorFanCount = 0;
      var doors = [], deities = [], stars = [];
      var scoreSum = 0, qmOnlySum = 0, count = 0;
      var nowPal = I.getPalaceOf(qmNow, dk);
      var nowFF = I.checkFuFan(qmNow);

      if (vMode === "now") {
        var rNow = I.scorePalace(nowPal, scene, ssNames, zwInfo, {
          fu: nowFF.fu, fan: nowFF.fan, starFan: nowFF.starFan, doorFan: nowFF.doorFan,
          sha: sha, chong: chong, daoKind: al.daoKind, elemAdj: elemAdj, branchNorm: 1
        });
        scoreSum = rNow.score; qmOnlySum = rNow.score; count = 1;
        if (nowPal) {
          doors.push(nowPal.door); deities.push(I.normDeity(nowPal.deity)); stars.push(nowPal.star);
          if (nowPal.isEmpty) emptyHours.push(fhKey);
          if (nowPal.menPo) menPoCount = 1;
          if (nowPal.jiXing) jiXingCount = 1;
          if (nowPal.isHorse) horseCount = 1;
        }
        if (nowFF.fu) fuCount = 1;
        if (nowFF.fan) fanCount = 1;
        if (nowFF.starFan) starFanCount = 1;
        if (nowFF.doorFan) doorFanCount = 1;
      } else {
        for (var hi = 0; hi < 12; hi++) {
          var hk = I.HOUR_ORDER[hi];
          var qm = qm12[hi];
          var pal = I.getPalaceOf(qm, dk);
          var ff = I.checkFuFan(qm);
          var rH = I.scorePalace(pal, scene, ssNames, zwInfo, {
            fu: ff.fu, fan: ff.fan, starFan: ff.starFan, doorFan: ff.doorFan,
            sha: sha, chong: chong, daoKind: al.daoKind, elemAdj: elemAdj, branchNorm: bCnt
          });
          scoreSum += rH.score; qmOnlySum += rH.score; count++;
          if (pal) {
            doors.push(pal.door); deities.push(I.normDeity(pal.deity)); stars.push(pal.star);
            if (pal.isEmpty) emptyHours.push(hk);
            if (pal.menPo) menPoCount++;
            if (pal.jiXing) jiXingCount++;
            if (pal.isHorse) horseCount++;
          }
          if (ff.fu) fuCount++;
          if (ff.fan) fanCount++;
          if (ff.starFan) starFanCount++;
          if (ff.doorFan) doorFanCount++;
        }
      }

      var rawAvg = count ? I.round1(scoreSum / count) : 0;
      var baseAdj = (baselines && typeof baselines[dk] === "number") ? baselines[dk] : 0;
      var avgScore = I.round1(rawAvg - baseAdj);
      var qmCentered = count ? I.round1((qmOnlySum / count) - baseAdj) : 0;
      var mainDoor = I.modeStr(doors) || (nowPal && nowPal.door) || "";
      var mainDeity = I.modeStr(deities) || (nowPal && I.normDeity(nowPal.deity)) || "";
      var mainStar = I.modeStr(stars) || (nowPal && nowPal.star) || "";
      var hasFullFan = fanCount >= (vMode === "now" ? 1 : 3);
      var hasDoorFan = !hasFullFan && doorFanCount >= (vMode === "now" ? 1 : 3);
      var hasStarFan = !hasFullFan && starFanCount >= (vMode === "now" ? 1 : 3);
      var hasFu = fuCount >= (vMode === "now" ? 1 : 3);
      var isEmptyNow = (vMode === "now" && nowPal && nowPal.isEmpty);
      var isSevere = (fanCount >= (vMode === "now" ? 1 : 4)) || (isEmptyNow && nowPal.door === "死门");
      var flags = [];
      if (sha) flags.push("煞方");
      if (hasFullFan) flags.push("反吟");
      else {
        if (hasDoorFan) flags.push("门反吟");
        if (hasStarFan) flags.push("星反吟");
        if (hasFu) flags.push("伏吟");
      }
      if (emptyHours.length) flags.push(vMode === "now" ? "落空" : ("时旬空" + emptyHours.length + "段"));
      if (menPoCount > 0) flags.push("门迫");
      if (jiXingCount > 0) flags.push("击刑");
      if (chong) flags.push("日冲");

      return {
        key: dk, idx: idx, score: avgScore, rawScore: rawAvg, qmScore: qmCentered,
        isSevere: isSevere, capTone: isEmptyNow ? "ok" : "", flags: flags,
        mainDoor: mainDoor, mainDeity: mainDeity, mainStar: mainStar,
        emptyHours: emptyHours, menPoCount: menPoCount, jiXingCount: jiXingCount,
        isHorse: horseCount > 0, fu: hasFu,
        fan: hasFullFan, starFan: hasStarFan, doorFan: hasDoorFan,
        sha: sha, chong: chong, ssNames: ssNames, ssList: ssList,
        zwInfo: zwInfo, elemNote: elemInfo.label, elemAdj: elemAdj, nowPal: nowPal
      };
    });

    I.assignTones(dirEntries, 2, 3, 2, -1.5);

    /* ---------- 计算 12 个时辰 ---------- */
    var hourEntries = I.HOUR_ORDER.map(function (hk, idx) {
      var qm = qm12[idx];
      var ff = I.checkFuFan(qm);
      var dKey = I.HOUR_TO_DIR[hk];
      var pal = I.getPalaceOf(qm, dKey);
      var ssList = I.getShenshaForHour(natal, hk);
      var ssNames = ssList.map(function (s) { return s.name; });
      var chong = I.getHourChongFlag(al, hk);
      var zwInfo = I.ziweiDirBoost(natal, dKey, scene);
      var elemInfo = I.natalElemNote(I.DIR_ELEM[dKey], prof);
      var elemAdj = (scene.id === "boost") ? I.clamp(elemInfo.adj, -0.08, 0.08) : 0;

      var hrSp = (al.hourSpirits && al.hourSpirits[hk]) || null;
      var hrDao = hrSp ? (hrSp.isYellow ? "黄道" : "黑道") : al.daoKind;
      var hrBrief = hrSp && hrSp.name ? (hrSp.name + "(" + hrDao + ")") : al.brief;
      var rOwn = I.scorePalace(pal, scene, ssNames, zwInfo, {
        fu: ff.fu, fan: ff.fan, starFan: ff.starFan, doorFan: ff.doorFan,
        sha: false, chong: chong, daoKind: hrDao, elemAdj: elemAdj, branchNorm: 1
      });
      var bestPalScore = -99, bestPalDir = dKey, bestPal = pal;
      I.DIR_ORDER.forEach(function (dk) {
        var pp = I.getPalaceOf(qm, dk);
        if (!pp) return;
        var rr = I.scorePalace(pp, scene, [], null, {
          fu: ff.fu, fan: ff.fan, starFan: ff.starFan, doorFan: ff.doorFan,
          sha: I.isShaDir(al, dk), chong: false, daoKind: "", branchNorm: 1
        });
        if (rr.score > bestPalScore) { bestPalScore = rr.score; bestPalDir = dk; bestPal = pp; }
      });
      var totalScore = I.round1(rOwn.score * 0.65 + (bestPalScore > -90 ? bestPalScore * 0.35 : 0));
      var flags = rOwn.flags.slice();
      if (pal && pal.isEmpty) flags = flags.map(function (f) { return f === "时旬空" ? "落空" : f; });
      return {
        key: hk, idx: idx, score: totalScore, qmScore: rOwn.score, dirKey: dKey,
        bestPalDir: bestPalDir, bestPal: bestPal, pal: pal,
        hrDao: hrDao, hrBrief: hrBrief,
        isSevere: ff.fan || (chong && pal && pal.isEmpty),
        capTone: (pal && pal.isEmpty) ? "ok" : "",
        flags: flags,
        mainDoor: (pal && pal.door) || "", mainDeity: (pal && I.normDeity(pal.deity)) || "", mainStar: (pal && pal.star) || "",
        emptyHours: (pal && pal.isEmpty) ? [hk] : [],
        menPoCount: (pal && pal.menPo) ? 1 : 0,
        jiXingCount: (pal && pal.jiXing) ? 1 : 0,
        isHorse: !!(pal && pal.isHorse),
        fu: ff.fu, fan: ff.fan, starFan: ff.starFan, doorFan: ff.doorFan, sha: false, chong: chong,
        ssNames: ssNames, zwInfo: zwInfo, elemNote: elemInfo.label,
        qmChart: qm
      };
    });

    I.assignTones(hourEntries, 3, 4, 3, -1.7);

    /* ---------- 计算焦点/最佳清醒时段（now 模式绝不推荐已过时辰！） ---------- */
    var allowedHrs = I.SCENE_HOURS[scene.id] || I.SCENE_HOURS.all;
    var wakingSorted = hourEntries.filter(function (h) { return allowedHrs.indexOf(h.key) >= 0; })
      .sort(function (a, b) { return b.score - a.score; });
    if (!wakingSorted.length) wakingSorted = hourEntries.slice().sort(function (a, b) { return b.score - a.score; });
    var allDayBestH = wakingSorted[0];
    var nowHObj = hourEntries.filter(function (h) { return h.key === fhKey; })[0] || allDayBestH;
    var remWaking = hourEntries.filter(function (h) { return allowedHrs.indexOf(h.key) >= 0 && h.idx >= fhIdx; })
      .sort(function (a, b) { return b.score - a.score; });
    var allRemLate = (vMode === "now" && remWaking.length === 0);
    var topH = (vMode === "now") ? (remWaking[0] || nowHObj) : allDayBestH;
    var earlierHigherNote = "";
    if (vMode === "now" && allDayBestH.idx < fhIdx && allDayBestH.score > topH.score + 0.15) {
      earlierHigherNote = "（全天最高在" + I.HOUR_CN[allDayBestH.key] + "，已过）";
    }

    /* ---------- 组装 DIR & HOUR 对象 ---------- */
    var dirMap = {};
    dirEntries.forEach(function (d) {
      var refH = (vMode === "now") ? fhKey : topH.key;
      d.venue = I.sceneVenue(scene.id, d.mainDoor, d.mainDeity, d.mainStar, d.tone, refH);
      d.venueShort = I.sceneVenueShort(scene.id, d.mainDoor, d.mainDeity, d.mainStar, d.tone, refH);
      var fv = I.buildFourViews({
        mode: vMode, isBoost: scene.id === "boost", qmScore: d.qmScore,
        mainDoor: d.mainDoor, mainDeity: d.mainDeity, mainStar: d.mainStar,
        emptyHours: d.emptyHours, menPoCount: d.menPoCount, jiXingCount: d.jiXingCount,
        isHorse: d.isHorse, fu: d.fu, fan: d.fan, starFan: d.starFan, doorFan: d.doorFan,
        sha: d.sha, chong: d.chong, ssNames: d.ssNames, zwInfo: d.zwInfo, elemNote: d.elemNote,
        daoKind: al.daoKind, hlBrief: al.brief
      });
      var warn = I.buildWarn(d, vMode);
      var emptyTxt = d.emptyHours.length
        ? (vMode === "now" ? "此刻落空" : "空于" + d.emptyHours.map(function (h) { return I.HOUR_CN[h]; }).slice(0, 3).join("/"))
        : (vMode === "allday" ? "全天不空" : "此刻不空");
      var verdict = (vMode === "now" ? I.HOUR_CN[fhKey] + "实时看" : "全天12局看") + I.DIR_CN[d.key] +
        "（" + I.DIR_PALACE_NAME[d.key] + "宫），" +
        (d.mainDoor ? "主象" + d.mainDoor + (d.mainDeity ? "+" + d.mainDeity : "") + (d.mainStar ? "+" + d.mainStar : "") + "，" : "") +
        "面向「" + scene.short + "」属【" + I.TONE_LABEL[d.tone] + "】。" +
        (d.ssNames.length ? "神煞带" + d.ssNames.join("、") + "。" : "") +
        (d.tone === "good" ? "去处首选：" + d.venue + "。" : (d.tone === "bad" ? "今天重事别往这边压，" + d.venue + "。" : "适合：" + d.venue + "。"));
      var evi = [
        "奇门：" + (d.mainDoor || "—") + " · " + (d.mainDeity || "—") + " · " + (d.mainStar || "—") + "（" + emptyTxt + "）",
        "神煞：" + (d.ssNames.length ? d.ssNames.join("、") : "无") + (d.elemNote ? " · " + d.elemNote + (scene.id === "boost" ? "" : "（本命参考，当前场景不扣分）") : ""),
        "评分：" + (d.score >= 0 ? "+" : "") + d.score.toFixed(1) + (vMode === "allday" ? "（已扣原位宫结构偏置）" : "") + (d.flags.length ? " · " + d.flags.join("/") : (d.score < 0 ? " · 无硬煞但门神偏弱" : " · 无硬煞"))
      ];
      var tagStr = (vMode === "now" && d.emptyHours.length) ? "落空" : I.TONE_LABEL[d.tone];
      dirMap[d.key] = {
        mid: I.DIR_MID[d.key],
        tone: d.tone,
        score: d.score,
        label: [I.DIR_CN[d.key] + " · " + I.DIR_PALACE_NAME[d.key], tagStr, (d.mainDoor || "") + (d.mainDeity ? " " + d.mainDeity : ""), emptyTxt],
        meta: { emptyHours: d.emptyHours, flags: d.flags, mainDoor: d.mainDoor, mainDeity: d.mainDeity, mainStar: d.mainStar, venue: d.venue, venueShort: d.venueShort, score: d.score, rawScore: d.rawScore },
        detail: {
          name: I.DIR_CN[d.key] + " · " + I.DIR_PALACE_NAME[d.key] + "宫（" + I.DIR_ELEM[d.key] + "）",
          meta: (vMode === "now" ? "此刻 " + I.HOUR_CN[fhKey] + "实时局" : "全天 12 局聚合") + " ｜ 场景：" + scene.name + " ｜ 合议 " + (d.score >= 0 ? "+" : "") + d.score.toFixed(1),
          tag: tagStr + (d.flags.length && d.flags[0] !== tagStr ? " · " + d.flags[0] : ""),
          verdict: verdict,
          views: fv.views, diff: fv.diff, agree: fv.agree,
          good: I.buildDynamicGood(scene.id, d.tone, { mainDoor: d.mainDoor, mainDeity: d.mainDeity, ssNames: d.ssNames, hourKey: refH }),
          bad: I.buildDynamicBad(scene.id, d.tone, { mainDoor: d.mainDoor, mainDeity: d.mainDeity }),
          place: d.venue,
          warn: warn,
          evi: evi,
          qimenPal: d.nowPal
        }
      };
    });

    var hourMap = {};
    hourEntries.forEach(function (h) {
      var venue = I.sceneVenue(scene.id, h.mainDoor, h.mainDeity, h.mainStar, h.tone, h.key);
      var fv = I.buildFourViews({
        mode: "now", isBoost: scene.id === "boost", qmScore: h.qmScore,
        mainDoor: h.mainDoor, mainDeity: h.mainDeity, mainStar: h.mainStar,
        emptyHours: h.emptyHours, menPoCount: h.menPoCount, jiXingCount: h.jiXingCount,
        isHorse: h.isHorse, fu: h.fu, fan: h.fan, starFan: h.starFan, doorFan: h.doorFan,
        sha: false, chong: h.chong, ssNames: h.ssNames, zwInfo: h.zwInfo, elemNote: h.elemNote,
        daoKind: h.hrDao, hlBrief: h.hrBrief
      });
      var warn = I.buildWarn({
        mode: "now", sha: false, fan: h.fan, starFan: h.starFan, doorFan: h.doorFan, fu: h.fu,
        chong: h.chong, emptyHours: h.emptyHours, menPoCount: h.menPoCount, jiXingCount: h.jiXingCount,
        mainDoor: h.mainDoor, mainDeity: h.mainDeity
      }, "now");
      var hTag = h.emptyHours.length ? "落空" : I.TONE_LABEL[h.tone];
      var verdict = I.HOUR_CN[h.key] + "（" + I.HOUR_RANGE[h.key] + "）本位在" + I.DIR_CN[h.dirKey] + "，当值" +
        (h.mainDoor ? h.mainDoor + "+" + h.mainDeity : "常规宫") + "；放眼这局八方，最旺在" + I.DIR_CN[h.bestPalDir] +
        (h.bestPal && h.bestPal.door ? "（" + h.bestPal.door + "）" : "") + "。面向「" + scene.short + "」属【" + hTag + "】。";
      hourMap[h.key] = {
        mid: I.HOUR_MID[h.key],
        tone: h.tone,
        score: h.score,
        label: [I.HOUR_CN[h.key], hTag, I.HOUR_RANGE[h.key].slice(0, 5)],
        meta: { emptyHours: h.emptyHours, flags: h.flags, bestDir: h.bestPalDir, score: h.score },
        detail: {
          name: I.HOUR_CN[h.key] + " · " + I.HOUR_RANGE[h.key],
          meta: "对应方位：" + I.DIR_CN[h.dirKey] + " ｜ 此局最佳方：" + I.DIR_CN[h.bestPalDir] + " ｜ 合议 " + (h.score >= 0 ? "+" : "") + h.score.toFixed(1),
          tag: hTag + (h.flags.length && h.flags[0] !== hTag ? " · " + h.flags[0] : ""),
          verdict: verdict,
          views: fv.views, diff: fv.diff, agree: fv.agree,
          good: I.buildDynamicGood(scene.id, h.tone, { mainDoor: h.mainDoor, mainDeity: h.mainDeity, ssNames: h.ssNames, hourKey: h.key }),
          bad: I.buildDynamicBad(scene.id, h.tone, { mainDoor: h.mainDoor, mainDeity: h.mainDeity }),
          time: I.HOUR_RANGE[h.key] + "（若出门优先走" + I.DIR_CN[h.bestPalDir] + "）",
          place: venue,
          warn: warn,
          evi: [
            "本位宫：" + (h.mainDoor || "—") + " · " + (h.mainDeity || "—") + " · " + (h.mainStar || "—") + (h.emptyHours.length ? "（落空）" : ""),
            "最佳宫：" + I.DIR_CN[h.bestPalDir] + "（" + ((h.bestPal && h.bestPal.door) || "—") + "）",
            "神煞：" + (h.ssNames.length ? h.ssNames.join("、") : "无") + (h.chong ? " · 日冲" : "") + (h.hrDao ? " · " + h.hrDao : "")
          ]
        }
      };
    });

    /* ---------- 任务卡 & 总纲 HUB ---------- */
    var tasks = I.buildTasks(scene, vMode, dirEntries, hourEntries, fhKey);
    var dSorted = dirEntries.slice().sort(function (a, b) { return b.score - a.score; });
    var topD = dSorted[0], badD = dSorted[dSorted.length - 1];
    var bestWin = allRemLate ? (I.HOUR_CN[fhKey] + " " + I.DIR_CN[nowHObj.bestPalDir] + "（偏晚）") : (I.HOUR_CN[topH.key] + " " + I.DIR_CN[topD.key]);
    var overallTone = topD.score >= 0.8 ? "good" : (topD.score <= -0.5 ? "warn" : "ok");
    var normHex = normalizeActiveHex(activeHex);
    var hasHex = !!(normHex && normHex.ben && normHex.ben.lines);

    var hubTitle = scene.short + " · 走" + I.DIR_CN[topD.key];
    var hubRows = [
      { color: I.TONE_COLOR[topD.tone], t: "首选：" + I.DIR_CN[topD.key] + "（" + (topD.mainDoor || "顺") + "）" },
      { color: I.TONE_COLOR[topH.tone], t: (allRemLate ? "此刻：" : "好时：") + I.HOUR_CN[topH.key] + " " + I.HOUR_RANGE[topH.key].slice(0, 5) },
      { color: I.TONE_COLOR[badD.tone], t: "避开：" + I.DIR_CN[badD.key] + (badD.flags.length ? "（" + badD.flags[0] + "）" : "") },
      { color: "var(--tx2)", t: "口径：" + (vMode === "now" ? I.HOUR_CN[fhKey] + "实时局" : "12局去偏置") }
    ];

    var ssSummary = (natal && Array.isArray(natal.shenshaList) && natal.shenshaList.length)
      ? natal.shenshaList.map(function (s) { return s.name + "在" + (s.zhi || "") + "(" + I.dirCN(s.dir || "") + ")"; }).join("，")
      : "无特殊神煞记录";

    var topHarshNote = I.HARSH_DOORS[topD.mainDoor] ? "（全天看整体最顺，但" + topD.mainDoor + "值班那几段收着点）" : "";
    var hubVerdict = "";
    if (allRemLate) {
      hubVerdict = "这会儿（" + I.HOUR_CN[fhKey] + "）最顺的是" + I.DIR_CN[nowHObj.bestPalDir] + "；今晚剩下的时段偏晚，办完就收。" + earlierHigherNote;
    } else {
      hubVerdict = "按「" + scene.name + "」（" + (vMode === "now" ? I.HOUR_CN[fhKey] + "实时" : "全天综合") + "）排盘：优先走" +
        I.DIR_CN[topD.key] + "（" + topD.mainDoor + (topD.mainDeity ? "+" + topD.mainDeity : "") + "）" + topHarshNote +
        "，时段挑" + I.HOUR_CN[topH.key] + "最顺手" + earlierHigherNote + "。" +
        (scene.id === "peach" ? "去处参考：" + topD.venue + "。" : "") +
        (badD.flags.length ? I.DIR_CN[badD.key] + "今天带" + badD.flags.slice(0, 2).join("/") + "，重事别往那边凑。" : I.DIR_CN[badD.key] + "相对偏弱，轻事即可。");
    }

    var brTxt = "";
    if (natal && Array.isArray(natal.branchRelations) && natal.branchRelations.length) {
      brTxt = natal.branchRelations.map(function (r) { return r.text || (typeof r === "string" ? r : ""); }).filter(Boolean).join("；");
    } else if (natal && typeof natal.branchRelations === "string") {
      brTxt = natal.branchRelations;
    }
    var zwSumTxt = (natal && natal.ziwei && natal.ziwei.summary) ? String(natal.ziwei.summary) : "紫微作旁证，已融入方位加权。";
    if (natal && natal.ziwei && natal.ziwei.dayByDir && zwSumTxt.indexOf("背景") < 0) {
      zwSumTxt += "（方位加权仅用流日四化，流年仅作背景）";
    }
    var hubViews = [
      { s: "奇门", st: topD.qmScore >= 0.55 ? "吉" : (topD.qmScore <= -0.55 ? "凶" : "中"), t: "首选" + I.DIR_CN[topD.key] + "（" + topD.mainDoor + "+" + topD.mainDeity + "）；最弱在" + I.DIR_CN[badD.key] + "。" },
      { s: "八字", st: (natal && natal.elementAffinity === "favorable") ? "吉" : ((natal && natal.elementAffinity === "unfavorable") ? "存疑" : "中"), t: (natal && natal.dayTenGod ? "流日十神：" + natal.dayTenGod + "。" : "") + (brTxt || ("神煞：" + ssSummary.slice(0, 36))) },
      { s: "黄历", st: al.daoKind === "黄道" ? "吉" : (al.daoKind === "黑道" ? "凶" : "中"), t: (al.brief || "正常行事") + (al.sha ? " · 煞" + al.sha : "") },
      { s: "紫微", st: "中", t: zwSumTxt }
    ];
    /* 动态解释今天四派真实分歧 */
    var hGood = hubViews.filter(function (v) { return v.st === "吉"; }).map(function (v) { return v.s; });
    var hBad = hubViews.filter(function (v) { return v.st === "凶" || v.st === "存疑"; }).map(function (v) { return v.s; });
    var hubDiff = "";
    if (hGood.length && hBad.length) {
      hubDiff = "今天 " + hGood.join("、") + " 给偏顺信号，但 " + hBad.join("、") + " 提醒收着点。实操时以奇门管方位虚实、黄历管避坑，紫微只当背景参考。";
    } else if (hGood.length >= 2) {
      hubDiff = "今天大面口径比较一致（" + hGood.join("、") + " 偏顺），没有明显打架，按推荐时段和方位正常推进即可。";
    } else if (hBad.length >= 2) {
      hubDiff = "今天 " + hBad.join("、") + " 同时提示偏慎，重事能缓就缓，非办不可就挑白天顺手的小窗口。";
    } else {
      hubDiff = "今天四派信号整体平和，没有哪一派强烈唱反调；按奇门首选方位走，细节看黄历忌讳就行。";
    }

    var chart = {
      date: iso,
      weekday: weekdayCN(y, m, d),
      question: scene.name,
      hubKicker: scene.kicker,
      pillars: pillars.full,
      pillarsShort: pillars.short,
      hourPillar: I.HOUR_CN[fhKey] + " · " + pillars.hour,
      kong: pillars.kong,
      hubTitle: hubTitle,
      hubRows: hubRows,
      hubNote: vMode === "now" ? "外环已切到 " + I.HOUR_CN[fhKey] + " 实时奇门盘" : "外环为今日 12 局聚合 · 点上方可切实时",
      verdictLine: "首选 " + I.DIR_CN[topD.key] + " · 缓 " + I.DIR_CN[badD.key],
      bestWindow: "最佳：" + bestWin,
      showNow: true,
      foot: "双环活盘 · 纯本地实时排盘引擎（零静态死数据） · 民俗参考，不是决定",
      ben: hasHex ? normHex.ben : null,
      bian: hasHex ? normHex.bian : null,
      dynNote: hasHex ? (normHex.summary || (normHex.bian ? "有动爻 · 原盘已锁定" : "六爻安静 · 无动爻")) : ""
    };

    var hubDetail = {
      name: scene.name + " · 今日总纲",
      meta: iso + " " + chart.weekday + " ｜ " + (vMode === "now" ? I.HOUR_CN[fhKey] + "实时局" : "全天12局聚合") + " ｜ 四柱：" + pillars.full,
      tag: overallTone === "good" ? "今日顺手" : (overallTone === "warn" ? "稳着点来" : "正常可用"),
      verdict: hubVerdict,
      views: hubViews,
      diff: hubDiff,
      good: I.buildDynamicGood(scene.id, overallTone, { mainDoor: topD.mainDoor, mainDeity: topD.mainDeity, ssNames: topD.ssNames, hourKey: topH.key }),
      bad: I.buildDynamicBad(scene.id, overallTone, { mainDoor: topD.mainDoor, mainDeity: topD.mainDeity }),
      time: allRemLate ? (I.HOUR_CN[fhKey] + "（今晚偏晚，办完即收）" + earlierHigherNote) : (I.HOUR_CN[topH.key] + "（" + I.HOUR_RANGE[topH.key] + "）" + earlierHigherNote),
      place: topD.venue,
      warn: I.buildWarn(badD, vMode),
      evi: [
        "四柱：" + pillars.full + "（日空：" + pillars.kong + "）",
        "黄历：" + (al.brief || "—") + (al.sha ? " · 煞" + al.sha : "") + (al.chong ? " · 冲" + al.chong : ""),
        "神煞：" + ssSummary
      ]
    };

    return {
      chart: chart,
      dir: dirMap,
      hour: hourMap,
      tasks: tasks,
      hub: { tone: overallTone, detail: hubDetail },
      meta: {
        dateStr: iso, sceneId: scene.id, scene: scene, mode: vMode,
        focusHourKey: fhKey, pillars: pillars, almanac: al,
        natal: natal, qimenNow: qmNow, qimen12: qm12,
        topDir: topD.key, bestHour: topH.key, badDir: badD.key,
        allRemLate: allRemLate, earlierHigherNote: earlierHigherNote
      }
    };
  }

  function inferSceneFromText(text) {
    var t = String(text || "");
    if (/桃花|女生|男生|异性|约会|乐子|好玩|逛街|酒吧|清吧|脱单|搭讪|暧昧|好玩的人|帅哥|美女/.test(t)) return "peach";
    if (/找钱|赚钱|求财|谈钱|合作|副业|客户|报价|签约|收款|贵人|搞事|搞钱|事业|生意/.test(t)) return "money";
    if (/跑步|夜跑|晨跑|散步|出行|遛弯|出门透气|快走|骑行|锻炼|拉练/.test(t)) return "run";
    if (/安全|避坑|冲突|稳妥|磕碰|破财|防坑|吵架|黑道|靠谱吗|风险/.test(t)) return "safe";
    if (/旺自己|回血|充电|晒太阳|收心|状态|独处|放松|休息|能量/.test(t)) return "boost";
    return null;
  }

  var Scenes = {
    SCENES: SCENES_REF(),
    getScene: I.getScene,
    buildDayView: buildDayView,
    inferSceneFromText: inferSceneFromText,
    DIR_ORDER: I.DIR_ORDER,
    HOUR_ORDER: I.HOUR_ORDER,
    DIR_CN: I.DIR_CN,
    HOUR_CN: I.HOUR_CN,
    HOUR_RANGE: I.HOUR_RANGE,
    TONE_LABEL: I.TONE_LABEL,
    SCENE_HOURS: I.SCENE_HOURS
  };
  function SCENES_REF() { return I.SCENES; }

  Q.Scenes = Scenes;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = Scenes;
  }
})(typeof window !== "undefined" ? window : globalThis);
