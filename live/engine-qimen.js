/**
 * engine-qimen.js — Hour-based Rotating Qimen Dunjia (时家奇门 · 拆补法转盘).
 * Depends on QJE.Calendar (browser global or require('./engine-calendar.js')).
 * Exports QJE.Qimen.
 */
(function (root) {
  'use strict';

  var Cal = (root.QJE && root.QJE.Calendar) ||
    (typeof require === 'function' ? require('./engine-calendar.js') : null);
  if (!Cal) throw new Error('engine-qimen.js requires engine-calendar.js');

  function mod(n, m) {
    return ((n % m) + m) % m;
  }

  var LIUYI_SANQI = ['戊', '己', '庚', '辛', '壬', '癸', '丁', '丙', '乙'];
  var RING = [1, 8, 3, 4, 9, 2, 7, 6]; // clockwise LoShu outer ring
  var STARS_RING = ['天蓬', '天任', '天冲', '天辅', '天英', '天芮', '天柱', '天心'];
  var DOORS_RING = ['休门', '生门', '伤门', '杜门', '景门', '死门', '惊门', '开门'];
  var DEITIES = ['值符', '螣蛇', '太阴', '六合', '白虎', '玄武', '九地', '九天'];

  var PALACE_META = {
    1: { num: 1, dir: 'N',  name: '坎一宫', shortName: '坎', element: '水', branches: ['子'],       origStar: '天蓬', origDoor: '休门' },
    2: { num: 2, dir: 'SW', name: '坤二宫', shortName: '坤', element: '土', branches: ['未', '申'], origStar: '天芮', origDoor: '死门' },
    3: { num: 3, dir: 'E',  name: '震三宫', shortName: '震', element: '木', branches: ['卯'],       origStar: '天冲', origDoor: '伤门' },
    4: { num: 4, dir: 'SE', name: '巽四宫', shortName: '巽', element: '木', branches: ['辰', '巳'], origStar: '天辅', origDoor: '杜门' },
    5: { num: 5, dir: 'C',  name: '中五宫', shortName: '中', element: '土', branches: [],           origStar: '天禽', origDoor: '' },
    6: { num: 6, dir: 'NW', name: '乾六宫', shortName: '乾', element: '金', branches: ['戌', '亥'], origStar: '天心', origDoor: '开门' },
    7: { num: 7, dir: 'W',  name: '兑七宫', shortName: '兑', element: '金', branches: ['酉'],       origStar: '天柱', origDoor: '惊门' },
    8: { num: 8, dir: 'NE', name: '艮八宫', shortName: '艮', element: '土', branches: ['丑', '寅'], origStar: '天任', origDoor: '生门' },
    9: { num: 9, dir: 'S',  name: '离九宫', shortName: '离', element: '火', branches: ['午'],       origStar: '天英', origDoor: '景门' }
  };

  var OPPOSITE_PALACE = { 1: 9, 9: 1, 2: 8, 8: 2, 3: 7, 7: 3, 4: 6, 6: 4, 5: 5 };

  // Solar term index (0=小寒..23=冬至) -> [上元局, 中元局, 下元局]
  var JU_TABLE = {
    23: [1, 7, 4], 0:  [2, 8, 5], 1:  [3, 9, 6], // 冬至 小寒 大寒 (阳)
    2:  [8, 5, 2], 3:  [9, 6, 3], 4:  [1, 7, 4], // 立春 雨水 惊蛰 (阳)
    5:  [3, 9, 6], 6:  [4, 1, 7], 7:  [5, 2, 8], // 春分 清明 谷雨 (阳)
    8:  [4, 1, 7], 9:  [5, 2, 8], 10: [6, 3, 9], // 立夏 小满 芒种 (阳)
    11: [9, 3, 6], 12: [8, 2, 5], 13: [7, 1, 4], // 夏至 小暑 大暑 (阴)
    14: [2, 5, 8], 15: [1, 4, 7], 16: [9, 3, 6], // 立秋 处暑 白露 (阴)
    17: [7, 1, 4], 18: [6, 9, 3], 19: [5, 8, 2], // 秋分 寒露 霜降 (阴)
    20: [6, 9, 3], 21: [5, 8, 2], 22: [4, 7, 1]  // 立冬 小雪 大雪 (阴)
  };

  var YUAN_NAMES = ['上元', '中元', '下元'];

  var XUN_SHOU_MAP = {
    0:  { name: '甲子戊', stem: '戊' },
    10: { name: '甲戌己', stem: '己' },
    8:  { name: '甲申庚', stem: '庚' },
    6:  { name: '甲午辛', stem: '辛' },
    4:  { name: '甲辰壬', stem: '壬' },
    2:  { name: '甲寅癸', stem: '癸' }
  };

  var DOOR_ELEMENT = {
    '休门': '水', '生门': '土', '伤门': '木', '杜门': '木',
    '景门': '火', '死门': '土', '惊门': '金', '开门': '金'
  };

  var OVERCOMES = { '木': '土', '土': '水', '水': '火', '火': '金', '金': '木' };

  var JI_XING_MAP = { '戊': 3, '己': 2, '庚': 8, '辛': 9, '壬': 4, '癸': 4 };

  var HORSE_BY_ZHI = {
    '申': '寅', '子': '寅', '辰': '寅',
    '寅': '申', '午': '申', '戌': '申',
    '巳': '亥', '酉': '亥', '丑': '亥',
    '亥': '巳', '卯': '巳', '未': '巳'
  };

  function getYuanFromDay(dayGIdx, dayZIdx) {
    var back = dayGIdx % 5;
    var fuTouG = mod(dayGIdx - back, 10);
    var fuTouZ = mod(dayZIdx - back, 12);
    var rem = fuTouZ % 3;
    // 子午卯酉(0)->上元(0), 寅申巳亥(2)->中元(1), 辰戌丑未(1)->下元(2)
    var yuanIdx = rem === 0 ? 0 : (rem === 2 ? 1 : 2);
    return {
      yuanIdx: yuanIdx,
      yuanName: YUAN_NAMES[yuanIdx],
      fuTou: Cal.GAN[fuTouG] + Cal.ZHI[fuTouZ]
    };
  }

  function calcQimen(year, month, day, hour, minute) {
    var h = (hour === undefined || hour === null) ? 12 : Math.floor(hour);
    var min = (minute === undefined || minute === null) ? 0 : Number(minute);
    var pillars = Cal.getPillars(year, month, day, h, { minute: min });
    var termIdx = pillars.term.index;
    var isYang = pillars.term.isYang;
    var yuanInfo = getYuanFromDay(pillars.day.gIdx, pillars.day.zIdx);
    var ju = JU_TABLE[termIdx][yuanInfo.yuanIdx];

    // 1. Earth Plate (地盘三奇六仪)
    var earthStem = {};
    var stemToPalace = {};
    var stepDir = isYang ? 1 : -1;
    for (var i = 0; i < 9; i++) {
      var pNum = mod(ju - 1 + i * stepDir, 9) + 1;
      var st = LIUYI_SANQI[i];
      earthStem[pNum] = st;
      stemToPalace[st] = pNum;
    }
    var centerEarthStem = earthStem[5];

    // 2. Xun Shou & Duty Star / Duty Door (旬首、值符、值使)
    var xunStartZ = mod(pillars.hour.zIdx - pillars.hour.gIdx, 12);
    var xunInfo = XUN_SHOU_MAP[xunStartZ];
    var xunPalace = stemToPalace[xunInfo.stem];
    var xunOuter = (xunPalace === 5) ? 2 : xunPalace;
    var dutyStar = PALACE_META[xunOuter].origStar;
    var dutyStarLabel = (xunPalace === 5) ? '天芮(寄天禽)' : dutyStar;
    var dutyDoor = PALACE_META[xunOuter].origDoor;
    var dutyOrigRingIdx = RING.indexOf(xunOuter);

    // 3. Heaven Plate (天盘九星 + 天盘奇仪)
    var hourStemKey = (pillars.hour.gIdx === 0) ? xunInfo.stem : pillars.hour.gan;
    var hourStemPalace = stemToPalace[hourStemKey];
    var dutyStarPalace = (hourStemPalace === 5) ? 2 : hourStemPalace;
    var starShift = mod(RING.indexOf(dutyStarPalace) - dutyOrigRingIdx, 8);

    // 4. Human Plate (八门转动)
    var doorTargetRaw = mod(xunPalace - 1 + pillars.hour.gIdx * stepDir, 9) + 1;
    var dutyDoorPalace = (doorTargetRaw === 5) ? 2 : doorTargetRaw;
    var doorShift = mod(RING.indexOf(dutyDoorPalace) - dutyOrigRingIdx, 8);

    // 5. Deity Plate (八神: 阳顺阴逆 along RING)
    var deityStartRingIdx = RING.indexOf(dutyStarPalace);

    // 6. Empty branches (时旬空) & Horse Star (时驿马)
    var hourKong = pillars.hourKong;
    var horseZhi = HORSE_BY_ZHI[pillars.hour.zhi];
    var horsePalace = 0;

    var palaces = {};
    for (var r = 0; r < 8; r++) {
      var targetP = RING[r];
      var meta = PALACE_META[targetP];

      var srcStarIdx = mod(r - starShift, 8);
      var srcStarP = RING[srcStarIdx];
      var starName = STARS_RING[srcStarIdx];
      var starExtra = (starName === '天芮') ? '天禽' : '';
      var hStem = earthStem[srcStarP];
      var hExtraStem = (srcStarP === 2) ? centerEarthStem : '';

      var srcDoorIdx = mod(r - doorShift, 8);
      var doorName = DOORS_RING[srcDoorIdx];

      var deityOffset = isYang ? mod(r - deityStartRingIdx, 8) : mod(deityStartRingIdx - r, 8);
      var deityName = DEITIES[deityOffset];

      var kongBranches = [];
      for (var k = 0; k < meta.branches.length; k++) {
        if (hourKong.indexOf(meta.branches[k]) !== -1) kongBranches.push(meta.branches[k]);
      }
      var isHorse = meta.branches.indexOf(horseZhi) !== -1;
      if (isHorse) horsePalace = targetP;

      var menPo = OVERCOMES[DOOR_ELEMENT[doorName]] === meta.element;
      var jiXing = (JI_XING_MAP[hStem] === targetP) || (Boolean(hExtraStem) && JI_XING_MAP[hExtraStem] === targetP);

      palaces[targetP] = {
        num: targetP,
        dir: meta.dir,
        name: meta.name,
        shortName: meta.shortName,
        element: meta.element,
        earthStem: earthStem[targetP],
        earthExtraStem: (targetP === 2) ? centerEarthStem : '',
        heavenStem: hStem,
        extraStem: hExtraStem,
        star: starName,
        starExtra: starExtra,
        door: doorName,
        deity: deityName,
        isEmpty: kongBranches.length > 0,
        kongBranches: kongBranches,
        isHorse: isHorse,
        menPo: menPo,
        jiXing: jiXing
      };
    }

    // Center palace 5
    palaces[5] = {
      num: 5, dir: 'C', name: '中五宫', shortName: '中', element: '土',
      earthStem: centerEarthStem, earthExtraStem: '', heavenStem: '', extraStem: '',
      star: '', starExtra: '', door: '', deity: '',
      isEmpty: false, kongBranches: [], isHorse: false, menPo: false, jiXing: false
    };

    var starFanYin = (OPPOSITE_PALACE[xunOuter] === dutyStarPalace);
    var doorFanYin = (OPPOSITE_PALACE[xunOuter] === dutyDoorPalace);
    var fuYin = (dutyStarPalace === xunOuter) && (dutyDoorPalace === xunOuter);
    var fanYin = starFanYin && doorFanYin;

    return {
      dun: isYang ? '阳遁' : '阴遁',
      isYang: isYang,
      ju: ju,
      yuan: yuanInfo.yuanName,
      fuTou: yuanInfo.fuTou,
      termName: pillars.term.name,
      xunShou: xunInfo.name,
      xunShouStem: xunInfo.stem,
      dutyStar: dutyStar,
      dutyStarLabel: dutyStarLabel,
      dutyDoor: dutyDoor,
      dutyStarPalace: dutyStarPalace,
      dutyDoorPalace: dutyDoorPalace,
      fuYin: fuYin,
      starFanYin: starFanYin,
      doorFanYin: doorFanYin,
      fanYin: fanYin,
      hourKong: hourKong,
      horseZhi: horseZhi,
      horsePalace: horsePalace,
      pillars: pillars,
      palaces: palaces
    };
  }

  function calcDayQimen12(year, month, day) {
    var out = {};
    // Early-Zi (00:00–01:00) belongs to the selected calendar date; hour 0 selects it explicitly.
    var midHours = [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22];
    for (var i = 0; i < 12; i++) {
      out[Cal.HOUR12[i]] = calcQimen(year, month, day, midHours[i]);
    }
    return out;
  }

  var Qimen = {
    RING: RING,
    PALACE_META: PALACE_META,
    JU_TABLE: JU_TABLE,
    calcQimen: calcQimen,
    calcDayQimen12: calcDayQimen12
  };

  root.QJE = root.QJE || {};
  root.QJE.Qimen = Qimen;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = Qimen;
  }
})(typeof window !== 'undefined' ? window : globalThis);
