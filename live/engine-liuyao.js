/**
 * engine-liuyao.js — Pure offline Jingfang Najia Liuyao engine (京房纳甲六爻).
 * Depends on QJE.Calendar. Exports QJE.Liuyao.
 */
(function (root) {
  'use strict';

  var Cal = (root.QJE && root.QJE.Calendar) ||
    (typeof require === 'function' ? require('./engine-calendar.js') : null);
  if (!Cal) throw new Error('engine-liuyao.js requires engine-calendar.js');

  function mod(n, m) {
    return ((n % m) + m) % m;
  }

  var TRIGRAMS = {
    '111': { name: '乾', symbol: '☰', element: '金', inner: ['甲子', '甲寅', '甲辰'], outer: ['壬午', '壬申', '壬戌'] },
    '110': { name: '兑', symbol: '☱', element: '金', inner: ['丁巳', '丁卯', '丁丑'], outer: ['丁亥', '丁酉', '丁未'] },
    '101': { name: '离', symbol: '☲', element: '火', inner: ['己卯', '己丑', '己亥'], outer: ['己酉', '己未', '己巳'] },
    '100': { name: '震', symbol: '☳', element: '木', inner: ['庚子', '庚寅', '庚辰'], outer: ['庚午', '庚申', '庚戌'] },
    '011': { name: '巽', symbol: '☴', element: '木', inner: ['辛丑', '辛亥', '辛酉'], outer: ['辛未', '辛巳', '辛卯'] },
    '010': { name: '坎', symbol: '☵', element: '水', inner: ['戊寅', '戊辰', '戊午'], outer: ['戊申', '戊戌', '戊子'] },
    '001': { name: '艮', symbol: '☶', element: '土', inner: ['丙辰', '丙午', '丙申'], outer: ['丙戌', '丙子', '丙寅'] },
    '000': { name: '坤', symbol: '☷', element: '土', inner: ['乙未', '乙巳', '乙卯'], outer: ['癸丑', '癸亥', '癸酉'] }
  };

  // Exact Jingfang 8-palace sequence: [本宫, 一世, 二世, 三世, 四世, 五世, 游魂, 归魂]
  var PALACE_DEFS = [
    { key: '111', name: '乾宫', element: '金', hexNames: ['乾为天', '天风姤', '天山遁', '天地否', '风地观', '山地剥', '火地晋', '火天大有'], briefs: ['刚健自强，利主动担当，防过刚', '突发遇合，防小变干扰，宜审慎', '退避保身，收敛锋芒蓄力', '闭塞不通，宜守正待时', '观察局势，先看清再动', '剥落耗损，守住根本防失', '明升进取，借势而上', '大有丰收，格局开阔利合作'] },
    { key: '010', name: '坎宫', element: '水', hexNames: ['坎为水', '水泽节', '水雷屯', '水火既济', '泽火革', '雷火丰', '地火明夷', '地水师'], briefs: ['重重险阻，靠定力与专业破局', '有节有度，控制边界与开销', '万事开头难，稳步扎根', '初成定局，警惕松懈反生变', '变革焕新，该改就改不拖泥', '盛大丰盈，防过满转衰', '光明受伤，宜藏锋自保', '统筹带队，重纪律与执行'] },
    { key: '001', name: '艮宫', element: '土', hexNames: ['艮为山', '山火贲', '山天大畜', '山泽损', '火泽睽', '天泽履', '风泽中孚', '风山渐'], briefs: ['止步沉淀，知止不殆', '重外在修饰，勿浮于表面', '厚积薄发，利长期蓄能', '先舍后得，适当做减法', '求同存异，各看角度不同', '如履薄冰，守规矩可平安', '诚信感通，贵在坦诚相待', '循序渐进，忌急躁跳步'] },
    { key: '100', name: '震宫', element: '木', hexNames: ['震为雷', '雷地豫', '雷水解', '雷风恒', '地风升', '水风井', '泽风大过', '泽雷随'], briefs: ['骤变震动，稳住阵脚别慌', '提前预案，顺势借力悦动', '困局缓解，宜快刀理清', '持之以恒，重长期节奏', '稳步上升，积小步成大势', '扎根深挖，守住核心能力', '负荷偏重，谨防过载硬撑', '顺势随和，借人之力省力'] },
    { key: '011', name: '巽宫', element: '木', hexNames: ['巽为风', '风天小畜', '风火家人', '风雷益', '天雷无妄', '火雷噬嗑', '山雷颐', '山风蛊'], briefs: ['顺势渗透，以柔克刚', '小有积累，时机未熟别急攻', '守好内部秩序与家事', '互利增益，利主动合作', '实事求是，忌妄念投机', '咬碎硬骨，果断清理阻碍', '休养生息，管住口腹欲望', '拨乱反正，修补旧有积弊'] },
    { key: '101', name: '离宫', element: '火', hexNames: ['离为火', '火山旅', '火风鼎', '火水未济', '山水蒙', '风水涣', '天水讼', '天火同人'], briefs: ['光明附丽，重依附与口碑', '行旅变动，落脚谨慎别恋战', '定鼎立新，重规则与传承', '尚未收官，差临门一脚慎终', '启蒙解惑，虚心找对引路人', '涣散离析，宜重新凝聚人心', '口舌争讼，止损为上勿纠缠', '志同道合，利公开协作共赢'] },
    { key: '000', name: '坤宫', element: '土', hexNames: ['坤为地', '地雷复', '地泽临', '地天泰', '雷天大壮', '泽天夬', '水天需', '水地比'], briefs: ['厚德载物，宜承接配合勿抢跑', '阳气初复，小转机正在萌芽', '居高临下，亲近落实抓细节', '天地交泰，通畅利沟通落地', '势强过猛，防冲动顶牛', '果断决裂，当断则断留退路', '耐心等待，蓄势待机勿硬冲', '亲近比和，选对同盟很重要'] },
    { key: '110', name: '兑宫', element: '金', hexNames: ['兑为泽', '泽水困', '泽地萃', '泽山咸', '水山蹇', '地山谦', '雷山小过', '雷泽归妹'], briefs: ['愉悦沟通，重言辞防口舌', '陷入困境，守信待援勿强挣', '聚集聚气，利聚会与资源汇拢', '感应默契，直觉与情意相通', '行路艰难，暂缓拐弯绕道', '谦虚退让，低姿态反得助力', '小有过失，宜收不宜大动', '仓促配合，留意身份不对等'] }
  ];

  var SHI_SEQ = [6, 1, 2, 3, 4, 5, 4, 3];
  var YING_SEQ = [3, 4, 5, 6, 1, 2, 1, 6];

  function flipBit(bits, idx) {
    var arr = bits.split('');
    arr[idx] = arr[idx] === '1' ? '0' : '1';
    return arr.join('');
  }

  // Build exact 64-hexagram map programmatically from palace transforms
  var HEXAGRAMS = {};
  var PALACE_HEAD_KEY = {};
  for (var p = 0; p < PALACE_DEFS.length; p++) {
    var def = PALACE_DEFS[p];
    var b = def.key;
    var k0 = b + b;
    var k1 = flipBit(k0, 0);
    var k2 = flipBit(k1, 1);
    var k3 = flipBit(k2, 2);
    var k4 = flipBit(k3, 3);
    var k5 = flipBit(k4, 4);
    var k6 = flipBit(k5, 3);
    var k7 = b + k6.slice(3);
    var keys = [k0, k1, k2, k3, k4, k5, k6, k7];
    PALACE_HEAD_KEY[def.name] = k0;
    for (var s = 0; s < 8; s++) {
      var code = keys[s];
      var lowerK = code.slice(0, 3);
      var upperK = code.slice(3, 6);
      HEXAGRAMS[code] = {
        key: code,
        name: def.hexNames[s],
        palace: def.name,
        palaceElement: def.element,
        shiPos: SHI_SEQ[s],
        yingPos: YING_SEQ[s],
        lower: TRIGRAMS[lowerK].name,
        upper: TRIGRAMS[upperK].name,
        lowerKey: lowerK,
        upperKey: upperK,
        orderInPalace: s,
        brief: def.briefs[s]
      };
    }
  }

  var GEN_MAP = { '木': '火', '火': '土', '土': '金', '金': '水', '水': '木' };
  var CTRL_MAP = { '木': '土', '土': '水', '水': '火', '火': '金', '金': '木' };
  var CHONG_ZHI = { '子': '午', '午': '子', '丑': '未', '未': '丑', '寅': '申', '申': '寅', '卯': '酉', '酉': '卯', '辰': '戌', '戌': '辰', '巳': '亥', '亥': '巳' };
  var JIN_SHEN = { '亥': '子', '寅': '卯', '巳': '午', '申': '酉', '丑': '辰', '辰': '未', '未': '戌', '戌': '丑' };
  var TUI_SHEN = { '子': '亥', '卯': '寅', '午': '巳', '酉': '申', '辰': '丑', '未': '辰', '戌': '未', '丑': '戌' };

  function liuQin(palaceEl, lineEl) {
    if (palaceEl === lineEl) return '兄弟';
    if (GEN_MAP[palaceEl] === lineEl) return '子孙';
    if (CTRL_MAP[palaceEl] === lineEl) return '妻财';
    if (CTRL_MAP[lineEl] === palaceEl) return '官鬼';
    return '父母';
  }

  var SIX_GODS = ['青龙', '朱雀', '勾陈', '腾蛇', '白虎', '玄武'];
  var SIX_GOD_START = { '甲': 0, '乙': 0, '丙': 1, '丁': 1, '戊': 2, '己': 3, '庚': 4, '辛': 4, '壬': 5, '癸': 5 };

  function seasonState(monthEl, lineEl) {
    if (monthEl === lineEl) return '旺';
    if (GEN_MAP[monthEl] === lineEl) return '相';
    if (GEN_MAP[lineEl] === monthEl) return '休';
    if (CTRL_MAP[lineEl] === monthEl) return '囚';
    return '死';
  }

  function getNajiaLines(code, palaceEl) {
    var lower = TRIGRAMS[code.slice(0, 3)];
    var upper = TRIGRAMS[code.slice(3, 6)];
    var gzList = lower.inner.concat(upper.outer);
    var out = [];
    for (var i = 0; i < 6; i++) {
      var gz = gzList[i];
      var gan = gz[0];
      var zhi = gz[1];
      var el = Cal.ELEMENT_OF_ZHI[zhi];
      out.push({ pos: i + 1, gz: gz, gan: gan, zhi: zhi, element: el, liuQin: liuQin(palaceEl, el) });
    }
    return out;
  }

  function secureRandomBytes(n) {
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      var arr = new Uint8Array(n);
      crypto.getRandomValues(arr);
      return arr;
    }
    if (typeof require === 'function') {
      return require('crypto').randomBytes(n);
    }
    throw new Error('No cryptographically secure RNG available');
  }

  function getHexagramInfo(linesStr) {
    return HEXAGRAMS[String(linesStr || '').trim()] || null;
  }

  function resolveDateHour(dateStr, hour) {
    var now = new Date();
    var p = Cal.parseDateStr(dateStr);
    var y = p ? p.year : now.getFullYear();
    var m = p ? p.month : (now.getMonth() + 1);
    var d = p ? p.day : now.getDate();
    var h = (hour === undefined || hour === null) ? now.getHours() : Math.floor(hour);
    return { year: y, month: m, day: d, hour: h, dateStr: Cal.formatDateStr(y, m, d) };
  }

  function analyzeMovingRelation(origEl, origZhi, chgEl, chgZhi) {
    if (JIN_SHEN[origZhi] === chgZhi) return '化进神';
    if (TUI_SHEN[origZhi] === chgZhi) return '化退神';
    if (GEN_MAP[chgEl] === origEl) return '回头生';
    if (CTRL_MAP[chgEl] === origEl) return '回头克';
    if (origEl === chgEl) return '比和';
    return '';
  }

  function castFromCoins(coins6, question, dateStr, hour) {
    if (!Array.isArray(coins6) || coins6.length !== 6) {
      throw new Error('coins6 must be an array of 6 values (6/7/8/9)');
    }
    var dh = resolveDateHour(dateStr, hour);
    var pillars = Cal.getPillars(dh.year, dh.month, dh.day, dh.hour);
    var monthZhi = pillars.month.zhi;
    var monthEl = Cal.ELEMENT_OF_ZHI[monthZhi];
    var dayZhi = pillars.day.zhi;
    var dayGan = pillars.day.gan;
    var dayKong = pillars.dayKong;

    var baseBits = '';
    var changedBits = '';
    var movingCount = 0;
    for (var i = 0; i < 6; i++) {
      var v = Number(coins6[i]);
      if (v !== 6 && v !== 7 && v !== 8 && v !== 9) {
        throw new Error('Each coin value must be 6, 7, 8, or 9');
      }
      var isYang = (v === 7 || v === 9);
      var isMoving = (v === 6 || v === 9);
      baseBits += isYang ? '1' : '0';
      changedBits += (isMoving ? !isYang : isYang) ? '1' : '0';
      if (isMoving) movingCount++;
    }

    var benInfo = HEXAGRAMS[baseBits];
    var bianInfo = HEXAGRAMS[changedBits];
    var headKey = PALACE_HEAD_KEY[benInfo.palace];
    var benNajia = getNajiaLines(baseBits, benInfo.palaceElement);
    // 变卦六亲 strictly relative to 本卦宫五行!
    var bianNajia = getNajiaLines(changedBits, benInfo.palaceElement);
    var headNajia = getNajiaLines(headKey, benInfo.palaceElement);

    // Find missing 六亲 for 伏神 lookup from 本宫首卦
    var presentLQ = {};
    for (var q = 0; q < 6; q++) presentLQ[benNajia[q].liuQin] = true;
    var fuShenMap = {};
    for (var f = 0; f < 6; f++) {
      var hl = headNajia[f];
      if (!presentLQ[hl.liuQin]) {
        fuShenMap[f + 1] = {
          pos: f + 1,
          liuQin: hl.liuQin,
          gz: hl.gz,
          zhi: hl.zhi,
          element: hl.element
        };
      }
    }

    var godStart = SIX_GOD_START[dayGan];
    var lines = [];
    var movingPositions = [];
    for (var idx = 0; idx < 6; idx++) {
      var pos = idx + 1;
      var coinVal = Number(coins6[idx]);
      var moving = (coinVal === 6 || coinVal === 9);
      var yang = (coinVal === 7 || coinVal === 9);
      var bn = benNajia[idx];
      var cn = bianNajia[idx];
      var god = SIX_GODS[mod(godStart + idx, 6)];
      var state = seasonState(monthEl, bn.element);
      var isKong = dayKong.indexOf(bn.zhi) !== -1;
      var isYuePo = CHONG_ZHI[monthZhi] === bn.zhi;
      var isRiChong = CHONG_ZHI[dayZhi] === bn.zhi;
      var isAnDong = (!moving) && isRiChong && (state === '旺' || state === '相');
      var isRiPo = (!moving) && isRiChong && !isAnDong;

      var tags = [state];
      if (isKong) tags.push('空亡');
      if (isYuePo) tags.push('月破');
      if (isAnDong) tags.push('暗动');
      if (isRiPo) tags.push('日破');

      var moveRel = moving ? analyzeMovingRelation(bn.element, bn.zhi, cn.element, cn.zhi) : '';
      if (moving) movingPositions.push(pos);

      lines.push({
        pos: pos,
        label: ['初', '二', '三', '四', '五', '上'][idx] + '爻',
        coinVal: coinVal,
        isYang: yang,
        isMoving: moving,
        mark: moving ? (yang ? 'O' : 'X') : '',
        symbol: yang ? '▅▅▅▅▅' : '▅▅　▅▅',
        sixGod: god,
        liuQin: bn.liuQin,
        gz: bn.gz,
        zhi: bn.zhi,
        element: bn.element,
        isShi: pos === benInfo.shiPos,
        isYing: pos === benInfo.yingPos,
        seasonState: state,
        isKong: isKong,
        isYuePo: isYuePo,
        isRiPo: isRiPo,
        isAnDong: isAnDong,
        tags: tags,
        fuShen: fuShenMap[pos] || null,
        changed: moving ? {
          isYang: !yang,
          symbol: !yang ? '▅▅▅▅▅' : '▅▅　▅▅',
          liuQin: cn.liuQin,
          gz: cn.gz,
          zhi: cn.zhi,
          element: cn.element,
          relation: moveRel
        } : null
      });
    }

    var fuShenList = [];
    for (var fp in fuShenMap) {
      if (Object.prototype.hasOwnProperty.call(fuShenMap, fp)) fuShenList.push(fuShenMap[fp]);
    }

    var res = {
      question: String(question || '').trim(),
      dateStr: dh.dateStr,
      hour: dh.hour,
      pillars: pillars,
      dayKong: dayKong,
      coins: coins6.map(Number),
      baseBits: baseBits,
      changedBits: changedBits,
      hasMoving: movingCount > 0,
      movingPositions: movingPositions,
      benGua: benInfo,
      bianGua: movingCount > 0 ? bianInfo : null,
      fuShenList: fuShenList,
      lines: lines
    };
    res.plain = plainReading(res);
    return res;
  }

  function detectTopic(question, sceneHint) {
    var hint = String(sceneHint || '').trim().toLowerCase();
    if (hint === 'peach' || hint === 'money' || hint === 'career' || hint === 'run' || hint === 'safe' || hint === 'general') {
      return hint;
    }
    var src = (String(sceneHint || '') + ' ' + String(question || '')).trim();
    if (/桃花|女生|妹子|约会|恋爱|感情|喜欢|搭讪|找乐子|玩|脱单/.test(src)) return 'peach';
    if (/钱|财|合作|客户|报价|副业|投资|买|赚|涨薪|谈单/.test(src)) return 'money';
    if (/工作|面试|跳槽|升职|考试|项目|老板|官/.test(src)) return 'career';
    if (/安全|避坑|风险|麻烦|冲突|吵架|病|身体/.test(src)) return 'safe';
    if (/跑|出行|旅游|搬家|开车|出门|见人/.test(src)) return 'run';
    return 'general';
  }

  function isStrongState(st) {
    return st === '旺' || st === '相';
  }

  function plainStateText(st) {
    if (st === '旺') return '眼下气势很足';
    if (st === '相') return '眼下有势头在撑';
    if (st === '休') return '眼下偏平、力道一般';
    if (st === '囚') return '眼下受牵制、使不上劲';
    return '眼下偏弱、不太当令';
  }

  function elRelation(fromEl, toEl) {
    if (!fromEl || !toEl) return 'none';
    if (fromEl === toEl) return 'same';
    if (GEN_MAP[fromEl] === toEl) return 'gen';
    if (CTRL_MAP[fromEl] === toEl) return 'ctrl';
    if (GEN_MAP[toEl] === fromEl) return 'drain';
    if (CTRL_MAP[toEl] === fromEl) return 'ctrlBy';
    return 'none';
  }

  function linePowerScore(ln) {
    var s = 0;
    if (ln.seasonState === '旺') s += 1.2;
    else if (ln.seasonState === '相') s += 0.7;
    else if (ln.seasonState === '休') s -= 0.1;
    else if (ln.seasonState === '囚') s -= 0.6;
    else s -= 0.9;
    if (ln.isKong) s -= 1.0;
    if (ln.isYuePo) s -= 1.4;
    if (ln.isRiPo) s -= 0.9;
    if (ln.isAnDong) s += 0.4;
    if (ln.isMoving && ln.changed) {
      if (ln.changed.relation === '回头生' || ln.changed.relation === '化进神') s += 0.8;
      if (ln.changed.relation === '回头克' || ln.changed.relation === '化退神') s -= 1.0;
    }
    return s;
  }

  function findBestTarget(hx, lqName) {
    var best = null;
    for (var i = 0; i < hx.lines.length; i++) {
      var ln = hx.lines[i];
      if (ln.liuQin !== lqName) continue;
      if (!best) { best = ln; continue; }
      var currP = (ln.isMoving ? 2 : 0) + (ln.isShi || ln.isYing ? 1.5 : 0) + linePowerScore(ln);
      var bestP = (best.isMoving ? 2 : 0) + (best.isShi || best.isYing ? 1.5 : 0) + linePowerScore(best);
      if (currP > bestP) best = ln;
    }
    if (best) return { isFu: false, line: best };
    for (var j = 0; j < hx.fuShenList.length; j++) {
      if (hx.fuShenList[j].liuQin === lqName) {
        return { isFu: true, fu: hx.fuShenList[j] };
      }
    }
    return null;
  }

  function describeTarget(target, roleLabel) {
    if (!target) return { score: -0.6, text: roleLabel + '没在明面上出现，目前信息不全，别凭感觉硬判。' };
    if (target.isFu) {
      return {
        score: -1.1,
        text: roleLabel + '藏在伏神里（没直接露出来），眼下机会或对象还不明显，得等时机或换个渠道找。'
      };
    }
    var ln = target.line;
    var s = linePowerScore(ln);
    var parts = [roleLabel + '（' + ln.label + ln.liuQin + '）' + plainStateText(ln.seasonState)];
    if (ln.isYuePo) parts.push('而且正撞月破，当下大环境不太给面子，硬推容易卡壳');
    else if (ln.isKong) parts.push('但目前落空，事情还没真正落到实处，容易只停在想法或嘴上');
    if (ln.isRiPo) parts.push('今天还略显虚弱，状态容易掉链子');
    if (ln.isAnDong) parts.push('不过暗地里已经有动静在推它了');
    if (ln.isMoving && ln.changed) {
      if (ln.changed.relation === '回头生') parts.push('动出来后又回头得生，后劲有撑着');
      else if (ln.changed.relation === '化进神') parts.push('正在往前加码推进，势头在变强');
      else if (ln.changed.relation === '回头克') parts.push('但一动反而被压回来，容易中途变卦或折返');
      else if (ln.changed.relation === '化退神') parts.push('但刚起势就往回收，热度容易退');
    }
    return { score: s, text: parts.join('，') + '。' };
  }

  function plainReading(hx, sceneHint) {
    if (!hx || !hx.benGua || !hx.lines) {
      return {
        topic: 'general',
        topicLabel: '综合来看',
        tendency: '先等等',
        verdict: '卦盘数据不完整，暂时没法下判断。',
        reasons: ['请重新起一卦再看。'],
        action: '补齐卦象后再做参考。'
      };
    }

    var TOPIC_LABELS = {
      peach: '感情/桃花',
      money: '财运/合作',
      career: '事业/学业',
      run: '出行/跑步',
      safe: '安全/避坑',
      general: '综合来看'
    };

    var topic = detectTopic(hx.question, sceneHint);
    var topicLabel = TOPIC_LABELS[topic];
    var shiLine = hx.lines[hx.benGua.shiPos - 1];
    var yingLine = hx.lines[hx.benGua.yingPos - 1];
    var movingLines = hx.lines.filter(function (l) { return l.isMoving; });

    var reasons = [];
    var score = 0;
    var hardBlock = false;
    var primaryTarget = null;
    var primaryRole = '';
    var action = '';

    // 1. Evaluate topic-specific 用神 honestly
    if (topic === 'peach') {
      primaryTarget = findBestTarget(hx, '妻财');
      primaryRole = '代表缘分/对方的妻财';
      var tInfo = describeTarget(primaryTarget, primaryRole);
      score += tInfo.score * 1.1;
      reasons.push(tInfo.text);
      if (primaryTarget && (primaryTarget.isFu || (primaryTarget.line && (primaryTarget.line.isYuePo || (primaryTarget.line.isKong && !isStrongState(primaryTarget.line.seasonState)))))) {
        hardBlock = true;
      }
      var syRel = elRelation(shiLine.element, yingLine.element);
      var syTxt = '你（世爻）' + plainStateText(shiLine.seasonState) + '，对方/外部（应爻）' + plainStateText(yingLine.seasonState);
      if (syRel === 'gen') { score += 0.5; syTxt += '，是你主动去靠近对方，得注意别一头热。'; }
      else if (syRel === 'drain') { score += 1.0; syTxt += '，对方对你还算有好感、愿意接话。'; }
      else if (syRel === 'same') { score += 0.7; syTxt += '，两边步调比较同频，聊起来不费劲。'; }
      else if (syRel === 'ctrl') { score -= 0.4; syTxt += '，你这边容易太较劲或太想掌控节奏。'; }
      else if (syRel === 'ctrlBy') { score -= 0.9; syTxt += '，对方态度偏冷或有挑剔，先别硬贴。'; }
      else { syTxt += '。'; }
      reasons.push(syTxt);
      action = hardBlock ? '别急着推进关系或表白，先当朋友随缘观察，少给自己加戏。' : '主动把气氛弄轻松点，从共同话题切入，留点边界感反而更顺。';
    } else if (topic === 'money') {
      primaryTarget = findBestTarget(hx, '妻财');
      primaryRole = '代表收益/回款的妻财';
      var mInfo = describeTarget(primaryTarget, primaryRole);
      score += mInfo.score * 1.2;
      reasons.push(mInfo.text);
      if (primaryTarget && (primaryTarget.isFu || (primaryTarget.line && (primaryTarget.line.isYuePo || (primaryTarget.line.isKong && !isStrongState(primaryTarget.line.seasonState)))))) {
        hardBlock = true;
      }
      var srcTarget = findBestTarget(hx, '子孙');
      if (srcTarget && !srcTarget.isFu) {
        var sScore = linePowerScore(srcTarget.line);
        score += sScore * 0.4;
        if (srcTarget.line.isMoving || isStrongState(srcTarget.line.seasonState)) {
          reasons.push('代表财源和产出路子的子孙爻底子不错，后续有可持续的来钱机会。');
        } else {
          reasons.push('代表财源的子孙爻眼下偏弱，就算有进账也偏一次性，别指望一下爆量。');
        }
      } else if (srcTarget && srcTarget.isFu) {
        score -= 0.5;
        reasons.push('代表持续财源的子孙爻藏在暗处，新单子或副业路径还没打开。');
      }
      var broMoving = movingLines.filter(function (l) { return l.liuQin === '兄弟'; });
      if (broMoving.length > 0) {
        score -= 1.0;
        reasons.push('注意代表竞争和花钱的兄弟爻在动，容易有人抢单、压价或者临时冒出额外开销。');
      }
      action = hardBlock ? '涉及垫钱、重仓或口头承诺先按住，把账和退路算清楚再动。' : '把报价、交付节点和回款条件写白纸黑字，落袋为安最踏实。';
    } else if (topic === 'career') {
      primaryTarget = findBestTarget(hx, '官鬼');
      primaryRole = '代表机会/岗位/上司的官鬼';
      var cInfo = describeTarget(primaryTarget, primaryRole);
      score += cInfo.score * 1.0;
      reasons.push(cInfo.text);
      if (primaryTarget && (primaryTarget.isFu || (primaryTarget.line && (primaryTarget.line.isYuePo || (primaryTarget.line.isKong && !isStrongState(primaryTarget.line.seasonState)))))) {
        hardBlock = true;
      }
      var docTarget = findBestTarget(hx, '父母');
      if (docTarget && !docTarget.isFu) {
        score += linePowerScore(docTarget.line) * 0.4;
        reasons.push('代表合同、证书或消息面的父母爻' + plainStateText(docTarget.line.seasonState) + (docTarget.line.isKong ? '，通知或结果可能还会再等一等。' : '。'));
      }
      var ziMoving = movingLines.filter(function (l) { return l.liuQin === '子孙'; });
      if (ziMoving.length > 0) {
        score -= 0.7;
        reasons.push('子孙爻发动容易顶撞官鬼，说明你心里想松口气、不太想受管束，求稳推进职位/考试会有点分心。');
      }
      action = hardBlock ? '先别急着赌结果或裸辞，趁现在把作品/准备补扎实，等消息明朗。' : '抓住核心交付和关键人沟通，把合同、考核标准提前确认好。';
    } else if (topic === 'run') {
      var sr = linePowerScore(shiLine);
      var yr = linePowerScore(yingLine);
      score += (sr + yr) * 0.5;
      reasons.push('你自己的状态（世爻）' + plainStateText(shiLine.seasonState) + (shiLine.isKong ? '，出发前有点拿不准' : '') + '；目的地/见的人（应爻）' + plainStateText(yingLine.seasonState) + (yingLine.isYuePo ? '，那边可能有变动或不好约' : '') + '。');
      var rRisk = findBestTarget(hx, '官鬼');
      var rSafe = findBestTarget(hx, '子孙');
      if (rRisk && !rRisk.isFu && rRisk.line.isMoving && elRelation(rRisk.line.element, shiLine.element) === 'ctrl') {
        score -= 1.2;
        hardBlock = true;
        reasons.push('代表麻烦与阻力的官鬼在动且压着你，出门容易遇堵车、临时变卦或小剐蹭。');
      } else if (rSafe && !rSafe.isFu && (isStrongState(rSafe.line.seasonState) || rSafe.line.isMoving)) {
        score += 0.7;
        reasons.push('代表顺畅解忧的子孙爻挺有力，整体出行体验比较轻松平安。');
      }
      action = hardBlock ? '出门多留时间余量，检查装备/路线/天气，能改期或避高峰就别硬赶。' : '照计划轻松推进就行，路上别抢快，注意补水和节奏。';
    } else if (topic === 'safe') {
      primaryTarget = findBestTarget(hx, '子孙');
      primaryRole = '代表平安和解忧的子孙';
      var sfInfo = describeTarget(primaryTarget, primaryRole);
      score += sfInfo.score * 0.9;
      reasons.push(sfInfo.text);
      var ghost = findBestTarget(hx, '官鬼');
      if (ghost && !ghost.isFu) {
        var gStrong = isStrongState(ghost.line.seasonState) || ghost.line.isMoving;
        var hitsShi = elRelation(ghost.line.element, shiLine.element) === 'ctrl';
        if (gStrong && hitsShi) {
          score -= 1.6;
          hardBlock = true;
          reasons.push('代表风险和烦心事的官鬼偏强还直接顶着你，这不是小事，得实打实防着点。');
        } else if (gStrong) {
          score -= 0.7;
          reasons.push('外部确实有点隐患或摩擦源在冒头，虽然未必直接撞上你，也别掉以轻心。');
        } else {
          score += 0.5;
          reasons.push('代表风险的官鬼眼下力量不强，翻不起太大风浪，管好自己基本稳。');
        }
      }
      action = hardBlock ? '主动避开高风险人/场/冲动决定，留好证据和退路，身体不适别硬扛。' : '保持正常警觉、别主动挑起争执，该做体检/复核的小事顺手办了。';
    } else {
      var sScoreG = linePowerScore(shiLine);
      var yScoreG = linePowerScore(yingLine);
      score += (sScoreG + yScoreG) * 0.55;
      reasons.push('你自己（世爻）' + plainStateText(shiLine.seasonState) + (shiLine.isKong ? '，目前底气或落地感还差一点' : '') + (shiLine.isYuePo ? '，眼下阻力挺大' : '') + '。');
      reasons.push('外部局势/对方（应爻）' + plainStateText(yingLine.seasonState) + (yingLine.isYuePo ? '，外界条件现在不太配合' : (yingLine.isKong ? '，对面也还在观望没定下来' : '')) + '。');
      if (shiLine.isYuePo || (shiLine.isKong && !isStrongState(shiLine.seasonState))) hardBlock = true;
      action = hardBlock ? '眼下条件还没齐，先收集信息、稳住手里的基本盘，别急着梭哈。' : '顺着卦里「' + hx.benGua.brief + '」的节奏走，先做确定性最高的那一步。';
    }

    // 2. Check moving-line impacts on primaryTarget or shiLine (capped so reasons stay crisp <= 4)
    if (movingLines.length > 0 && reasons.length < 4) {
      var targetEl = (primaryTarget && !primaryTarget.isFu && primaryTarget.line) ? primaryTarget.line.element : shiLine.element;
      var targetLabel = (primaryTarget && !primaryTarget.isFu && primaryTarget.line) ? primaryRole.replace(/^代表[^的]+的/, '') : '你这边';
      var helper = null;
      var blocker = null;
      for (var k = 0; k < movingLines.length; k++) {
        var ml = movingLines[k];
        if (primaryTarget && !primaryTarget.isFu && ml.pos === primaryTarget.line.pos) continue;
        var relToT = elRelation(ml.element, targetEl);
        if (relToT === 'ctrl' && !blocker) blocker = ml;
        else if (relToT === 'gen' && !helper) helper = ml;
      }
      if (blocker) {
        score -= 1.0;
        reasons.push(blocker.label + blocker.liuQin + '发动来克' + targetLabel + '，说明中间会有实在的阻碍或泼冷水的人/事，得提前防一手。');
      } else if (helper) {
        score += 0.8;
        reasons.push(helper.label + helper.liuQin + '发动来生' + targetLabel + '，算是个实在的帮手或助推，顺势借力会省劲不少。');
      } else if (reasons.length < 3) {
        var m0 = movingLines[0];
        var mNote = m0.changed && m0.changed.relation ? ('（' + m0.changed.relation + '）') : '';
        reasons.push('关键变化在' + m0.label + m0.liuQin + mNote + '，整件事会从这里转弯' + (hx.bianGua ? ('，往「' + hx.bianGua.name + '」的方向演变。') : '。'));
      }
    } else if (movingLines.length === 0 && reasons.length < 4) {
      reasons.push('这是静卦，没有动爻，说明短期内变量不大，多半维持现状或按既定节奏走。');
    }

    // Clamp reasons to 2-4 crisp plain sentences
    if (reasons.length > 4) reasons = reasons.slice(0, 4);

    // 3. Determine honest tendency (no sycophancy)
    var tendency = '偏平';
    if (score >= 2.2 && !hardBlock) tendency = '偏顺';
    else if (score >= 0.7 && !hardBlock) tendency = '偏稳';
    else if (score > -0.8) tendency = hardBlock ? '先等等' : '偏平';
    else if (score > -2.1) tendency = '偏难';
    else tendency = '先等等';

    var VERDICT_MAP = {
      '偏顺': '整体局面比较顺手，关键条件基本站你这边，可以照着节奏主动推一把。',
      '偏稳': '大方向不算坏，虽然没有一口吃成胖子的好运，但稳扎稳打是能出结果的。',
      '偏平': '目前不上不下、一半靠天一半靠人，别抱过高预期，边走边看最省心。',
      '偏难': '直白讲，眼下阻力挺明显、不太顺风，硬刚容易吃亏，得换法子或降预期。',
      '先等等': '实话实说，这件事现在火候没到或底子偏虚，硬推容易落空，先等等更划算。'
    };

    return {
      topic: topic,
      topicLabel: topicLabel,
      tendency: tendency,
      verdict: VERDICT_MAP[tendency],
      reasons: reasons,
      action: action
    };
  }

  function castRandom(question, dateStr, hour) {
    var bytes = secureRandomBytes(18);
    var coins = [];
    var rawTosses = [];
    for (var i = 0; i < 6; i++) {
      var c0 = (bytes[i * 3] & 1) ? 3 : 2;
      var c1 = (bytes[i * 3 + 1] & 1) ? 3 : 2;
      var c2 = (bytes[i * 3 + 2] & 1) ? 3 : 2;
      coins.push(c0 + c1 + c2);
      rawTosses.push([c0 === 3 ? 1 : 0, c1 === 3 ? 1 : 0, c2 === 3 ? 1 : 0]);
    }
    var res = castFromCoins(coins, question, dateStr, hour);
    res.rawTosses = rawTosses;
    return res;
  }

  function formatForAI(res) {
    if (!res || !res.benGua) return '';
    var p = res.pillars;
    var out = [];
    out.push('所问：' + (res.question || '（未填）'));
    out.push('起卦时间：' + res.dateStr + ' ' + res.hour + '时');
    out.push('四柱：' + p.year.gz + '年 ' + p.month.gz + '月 ' + p.day.gz + '日 ' + p.hour.gz + '时（旬空：' + res.dayKong.join('') + '）');
    out.push('本卦：' + res.benGua.name + '（' + res.benGua.palace + '·' + res.benGua.palaceElement + '，世' + res.benGua.shiPos + '/应' + res.benGua.yingPos + '）');
    if (res.bianGua) {
      out.push('变卦：' + res.bianGua.name + '（动爻：' + res.movingPositions.join(',') + '）');
    } else {
      out.push('变卦：静卦无动爻');
    }
    out.push('--- 六爻装卦（自上而下）---');
    for (var i = 5; i >= 0; i--) {
      var ln = res.lines[i];
      var mark = ln.isShi ? '世' : (ln.isYing ? '应' : '  ');
      var fu = ln.fuShen ? (' [伏:' + ln.fuShen.liuQin + ln.fuShen.gz + ln.fuShen.element + ']') : '';
      var chg = ln.changed ? (' → ' + ln.changed.liuQin + ln.changed.gz + ln.changed.element + (ln.changed.relation ? '(' + ln.changed.relation + ')' : '')) : '';
      out.push(ln.sixGod + ' ' + ln.label + ' ' + mark + ' ' + ln.liuQin + ln.gz + ln.element + ' ' + ln.symbol + (ln.mark ? ln.mark : ' ') + ' [' + ln.tags.join('/') + ']' + fu + chg);
    }
    var plain = res.plain || plainReading(res);
    out.push('--- 大白话直断 ---');
    out.push('主题：' + plain.topicLabel + '｜倾向：' + plain.tendency);
    out.push('结论：' + plain.verdict);
    for (var ri = 0; ri < plain.reasons.length; ri++) {
      out.push('· ' + plain.reasons[ri]);
    }
    out.push('建议：' + plain.action);
    return out.join('\n');
  }

  var Liuyao = {
    TRIGRAMS: TRIGRAMS,
    HEXAGRAMS: HEXAGRAMS,
    castRandom: castRandom,
    castFromCoins: castFromCoins,
    getHexagramInfo: getHexagramInfo,
    plainReading: plainReading,
    formatForAI: formatForAI
  };

  root.QJE = root.QJE || {};
  root.QJE.Liuyao = Liuyao;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = Liuyao;
  }
})(typeof window !== 'undefined' ? window : globalThis);
