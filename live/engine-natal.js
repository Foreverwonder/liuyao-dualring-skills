/**
 * engine-natal.js — Natal Bazi & Ziwei overlay engine for QJE.
 * Depends on QJE.Calendar. Exports QJE.Natal.
 */
(function (root) {
  'use strict';

  var Cal = (root.QJE && root.QJE.Calendar) ||
    (typeof require === 'function' ? require('./engine-calendar.js') : null);
  if (!Cal) throw new Error('engine-natal.js requires engine-calendar.js');

  var STORAGE_KEY = 'qj:profile';

  var DEFAULT_PROFILE = {
    name: '示例',
    gender: 'male',
    year: 1990,
    month: 6,
    day: 15,
    hour: 14,
    minute: 0,
    pillarsText: '庚午 壬午 辛亥 乙未',
    dayMaster: '辛',
    favorable: ['土', '金'],
    unfavorable: ['火', '木'],
    note: '示例命主（虚构数据，可在右上角「命盘」改成自己的生辰）：辛金生午月偏弱，长期大方向偏喜土金；仅作底色参考，不锁死每日红绿灯'
  };

  // Verified 12-palace map for fictional sample 1990-06-15 14:00 Male from mingyu.mjs
  var ZIWEI_PALACES = {
    '子': { zhi: '子', palaceName: '父母', mainStars: ['廉贞', '天相'], auxStars: [], miscStars: [], natalHua: {}, borrowFrom: null, domainHint: '长辈上级、规则文书、外部背书' },
    '丑': { zhi: '丑', palaceName: '福德/身宫', mainStars: ['天梁'], auxStars: ['天魁'], miscStars: ['天刑'], natalHua: {}, borrowFrom: null, domainHint: '内心松弛度、精神耗散、审美偏好' },
    '寅': { zhi: '寅', palaceName: '田宅', mainStars: ['七杀'], auxStars: [], miscStars: [], natalHua: {}, borrowFrom: null, domainHint: '居所环境、资产底盘、内部团队' },
    '卯': { zhi: '卯', palaceName: '官禄', mainStars: ['天同'], auxStars: ['文昌'], miscStars: ['天喜', '咸池'], natalHua: { '天同': '忌' }, borrowFrom: null, domainHint: '事业主线、工作输出、专业角色' },
    '辰': { zhi: '辰', palaceName: '仆役/来因', mainStars: ['武曲'], auxStars: ['地空'], miscStars: ['寡宿'], natalHua: { '武曲': '权' }, borrowFrom: null, domainHint: '同事协作、社群人脉、下属互动' },
    '巳': { zhi: '巳', palaceName: '迁移', mainStars: ['太阳'], auxStars: [], miscStars: [], natalHua: { '太阳': '禄' }, borrowFrom: null, domainHint: '外出远行、对外形象、跨界交流' },
    '午': { zhi: '午', palaceName: '疾厄', mainStars: ['破军'], auxStars: ['右弼', '地劫'], miscStars: [], natalHua: {}, borrowFrom: null, domainHint: '体力精力、作息情绪、身体信号' },
    '未': { zhi: '未', palaceName: '财帛', mainStars: ['天机'], auxStars: ['天钺', '陀罗'], miscStars: [], natalHua: {}, borrowFrom: null, domainHint: '进财现金流、价值交换、行动力重心' },
    '申': { zhi: '申', palaceName: '子女', mainStars: ['紫微', '天府'], auxStars: ['左辅', '禄存', '天马', '火星'], miscStars: ['孤辰'], natalHua: {}, borrowFrom: null, domainHint: '项目产出、创意孵化、带教沟通' },
    '酉': { zhi: '酉', palaceName: '夫妻', mainStars: ['太阴'], auxStars: ['擎羊'], miscStars: ['红鸾'], natalHua: { '太阴': '科' }, borrowFrom: null, domainHint: '亲密关系、一对一合作、缘起执念' },
    '戌': { zhi: '戌', palaceName: '兄弟', mainStars: ['贪狼'], auxStars: ['铃星'], miscStars: ['华盖'], natalHua: {}, borrowFrom: null, domainHint: '同辈伙伴、平级沟通、日常现金储备' },
    '亥': { zhi: '亥', palaceName: '命宫', mainStars: ['巨门'], auxStars: ['文曲'], miscStars: [], natalHua: {}, borrowFrom: null, domainHint: '自我状态、核心节奏、临场判断' }
  };

  // 通行四化 (mingyu.mjs convention: 庚干阳武阴同)
  var SIHUA_TABLE = {
    '甲': { '禄': '廉贞', '权': '破军', '科': '武曲', '忌': '太阳' },
    '乙': { '禄': '天机', '权': '天梁', '科': '紫微', '忌': '太阴' },
    '丙': { '禄': '天同', '权': '天机', '科': '文昌', '忌': '廉贞' },
    '丁': { '禄': '太阴', '权': '天同', '科': '天机', '忌': '巨门' },
    '戊': { '禄': '贪狼', '权': '太阴', '科': '右弼', '忌': '天机' },
    '己': { '禄': '武曲', '权': '贪狼', '科': '天梁', '忌': '文曲' },
    '庚': { '禄': '太阳', '权': '武曲', '科': '太阴', '忌': '天同' },
    '辛': { '禄': '巨门', '权': '太阳', '科': '文曲', '忌': '文昌' },
    '壬': { '禄': '天梁', '权': '紫微', '科': '左辅', '忌': '武曲' },
    '癸': { '禄': '破军', '权': '巨门', '科': '太阴', '忌': '贪狼' }
  };

  var GEN_MAP = { '木': '火', '火': '土', '土': '金', '金': '水', '水': '木' };
  var CTRL_MAP = { '木': '土', '土': '水', '水': '火', '火': '金', '金': '木' };

  function tenGod(dayMaster, otherGan) {
    var dmEl = Cal.ELEMENT_OF_GAN[dayMaster];
    var otEl = Cal.ELEMENT_OF_GAN[otherGan];
    if (!dmEl || !otEl) return '';
    var samePol = (Cal.GAN.indexOf(dayMaster) % 2) === (Cal.GAN.indexOf(otherGan) % 2);
    if (dmEl === otEl) return samePol ? '比肩' : '劫财';
    if (GEN_MAP[dmEl] === otEl) return samePol ? '食神' : '伤官';
    if (CTRL_MAP[dmEl] === otEl) return samePol ? '偏财' : '正财';
    if (CTRL_MAP[otEl] === dmEl) return samePol ? '七杀' : '正官';
    return samePol ? '偏印' : '正印';
  }

  var LIU_HE = { '子': '丑', '丑': '子', '寅': '亥', '亥': '寅', '卯': '戌', '戌': '卯', '辰': '酉', '酉': '辰', '巳': '申', '申': '巳', '午': '未', '未': '午' };
  var LIU_CHONG = { '子': '午', '午': '子', '丑': '未', '未': '丑', '寅': '申', '申': '寅', '卯': '酉', '酉': '卯', '辰': '戌', '戌': '辰', '巳': '亥', '亥': '巳' };
  var LIU_HAI = { '子': '未', '未': '子', '丑': '午', '午': '丑', '寅': '巳', '巳': '寅', '卯': '辰', '辰': '卯', '申': '亥', '亥': '申', '酉': '戌', '戌': '酉' };
  var SAN_HE_GROUPS = [
    { name: '水局', members: ['申', '子', '辰'] },
    { name: '木局', members: ['亥', '卯', '未'] },
    { name: '火局', members: ['寅', '午', '戌'] },
    { name: '金局', members: ['巳', '酉', '丑'] }
  ];
  var XING_PAIRS = {
    '子': ['卯'], '卯': ['子'],
    '寅': ['巳'], '巳': ['申'], '申': ['寅'],
    '丑': ['戌'], '戌': ['未'], '未': ['丑'],
    '辰': ['辰'], '午': ['午'], '酉': ['酉'], '亥': ['亥']
  };

  function branchRelations(natalZhis, dayZhi) {
    var rels = [];
    var labels = ['本命年支', '本命月支', '本命日支', '本命时支'];
    for (var i = 0; i < natalZhis.length; i++) {
      var nz = natalZhis[i];
      var lbl = labels[i] || ('本命第' + (i + 1) + '柱');
      if (LIU_HE[nz] === dayZhi) {
        rels.push({
          type: '六合', natal: nz, label: lbl, day: dayZhi, tone: 'good',
          text: lbl + nz + ' × 流日' + dayZhi + '（六合：容易搭上线、配合顺）'
        });
      }
      if (LIU_CHONG[nz] === dayZhi) {
        rels.push({
          type: '六冲', natal: nz, label: lbl, day: dayZhi, tone: 'warn',
          text: lbl + nz + ' × 流日' + dayZhi + '（六冲：节奏易变动、留点缓冲）'
        });
      }
      if (LIU_HAI[nz] === dayZhi) {
        rels.push({
          type: '相害', natal: nz, label: lbl, day: dayZhi, tone: 'caution',
          text: lbl + nz + ' × 流日' + dayZhi + '（相害：留意小摩擦或隐性内耗）'
        });
      }
      if (XING_PAIRS[nz] && XING_PAIRS[nz].indexOf(dayZhi) !== -1) {
        var isSelf = (nz === dayZhi);
        rels.push({
          type: (isSelf ? '自刑' : '相刑'), natal: nz, label: lbl, day: dayZhi, tone: 'caution',
          text: lbl + nz + ' × 流日' + dayZhi + (isSelf ? '（自刑：容易自己和自己较劲）' : '（相刑：别扭易生误会、说话留余地）')
        });
      }
      for (var g = 0; g < SAN_HE_GROUPS.length; g++) {
        var grp = SAN_HE_GROUPS[g];
        if (nz !== dayZhi && grp.members.indexOf(nz) !== -1 && grp.members.indexOf(dayZhi) !== -1) {
          rels.push({
            type: '半合', natal: nz, label: lbl, day: dayZhi, tone: 'good',
            text: lbl + nz + ' × 流日' + dayZhi + '（半合' + grp.name + '：今天人缘/思路容易联动）'
          });
        }
      }
    }
    return rels;
  }

  function getSihua(gan) {
    return SIHUA_TABLE[gan] || null;
  }

  // Shensha lookups
  var TAOHUA_BY_ZHI = { '申': '酉', '子': '酉', '辰': '酉', '寅': '卯', '午': '卯', '戌': '卯', '巳': '午', '酉': '午', '丑': '午', '亥': '子', '卯': '子', '未': '子' };
  var YIMA_BY_ZHI   = { '申': '寅', '子': '寅', '辰': '寅', '寅': '申', '午': '申', '戌': '申', '巳': '亥', '酉': '亥', '丑': '亥', '亥': '巳', '卯': '巳', '未': '巳' };
  var JIANG_BY_ZHI  = { '申': '子', '子': '子', '辰': '子', '寅': '午', '午': '午', '戌': '午', '巳': '酉', '酉': '酉', '丑': '酉', '亥': '卯', '卯': '卯', '未': '卯' };
  var HUAGAI_BY_ZHI = { '申': '辰', '子': '辰', '辰': '辰', '寅': '戌', '午': '戌', '戌': '戌', '巳': '丑', '酉': '丑', '丑': '丑', '亥': '未', '卯': '未', '未': '未' };
  var HONGLUAN_BY_YEAR = { '子': '卯', '丑': '寅', '寅': '丑', '卯': '子', '辰': '亥', '巳': '戌', '午': '酉', '未': '申', '申': '未', '酉': '午', '戌': '巳', '亥': '辰' };
  var LU_BY_GAN      = { '甲': '寅', '乙': '卯', '丙': '巳', '丁': '午', '戊': '巳', '己': '午', '庚': '申', '辛': '酉', '壬': '亥', '癸': '子' };
  var WENCHANG_BY_GAN = { '甲': '巳', '乙': '午', '丙': '申', '丁': '酉', '戊': '申', '己': '酉', '庚': '亥', '辛': '子', '壬': '寅', '癸': '卯' };

  function buildShensha(dayGan, dayZhi, yearZhi) {
    var hlZhi = HONGLUAN_BY_YEAR[yearZhi];
    var hlIdx = Cal.ZHI.indexOf(hlZhi);
    var tianxiZhi = Cal.ZHI[(hlIdx + 6) % 12];
    var list = [
      { key: 'taohua',   name: '桃花', zhi: TAOHUA_BY_ZHI[dayZhi],  basis: '日支三合', tone: 'social', desc: '人缘异性吸引力、社交聚气' },
      { key: 'hongluan', name: '红鸾', zhi: hlZhi,                  basis: '年支',     tone: 'good',   desc: '喜缘契机、情感与喜事触动' },
      { key: 'tianxi',   name: '天喜', zhi: tianxiZhi,              basis: '年支',     tone: 'good',   desc: '轻松欢喜、人际缓和与好消息' },
      { key: 'yima',     name: '驿马', zhi: YIMA_BY_ZHI[dayZhi],    basis: '日支三合', tone: 'move',   desc: '走动差旅、消息切换与节奏提速' },
      { key: 'rilu',     name: '日禄', zhi: LU_BY_GAN[dayGan],      basis: '日干',     tone: 'good',   desc: '底气稳健、务实回报与掌控感' },
      { key: 'wenchang', name: '文昌', zhi: WENCHANG_BY_GAN[dayGan],basis: '日干',     tone: 'good',   desc: '思路清晰、文书表达与学习灵感' },
      { key: 'jiangxing',name: '将星', zhi: JIANG_BY_ZHI[dayZhi],   basis: '日支三合', tone: 'focus',  desc: '主导力强、决断拍板与统筹气场' },
      { key: 'huagai',   name: '华盖', zhi: HUAGAI_BY_ZHI[dayZhi],  basis: '日支三合', tone: 'calm',   desc: '独处沉淀、深度思考与灵感玄悟' }
    ];
    var byDir = {};
    var byHour = {};
    for (var i = 0; i < list.length; i++) {
      var item = list[i];
      var d = Cal.ZHI_TO_DIR[item.zhi];
      var hKey = Cal.HOUR12[Cal.ZHI.indexOf(item.zhi)];
      item.dir = d;
      item.hourKey = hKey;
      if (!byDir[d]) byDir[d] = [];
      byDir[d].push(item);
      if (!byHour[hKey]) byHour[hKey] = [];
      byHour[hKey].push(item);
    }
    return { list: list, byDir: byDir, byHour: byHour };
  }

  function isDefaultBirth(p) {
    return p &&
      Number(p.year) === DEFAULT_PROFILE.year &&
      Number(p.month) === DEFAULT_PROFILE.month &&
      Number(p.day) === DEFAULT_PROFILE.day &&
      Number(p.hour) === DEFAULT_PROFILE.hour &&
      (p.gender || 'male') === DEFAULT_PROFILE.gender;
  }

  function findStarInPalaces(starName) {
    var zhis = Cal.ZHI;
    for (var i = 0; i < zhis.length; i++) {
      var pal = ZIWEI_PALACES[zhis[i]];
      if (pal.mainStars.indexOf(starName) !== -1 || pal.auxStars.indexOf(starName) !== -1) {
        return { zhi: zhis[i], palace: pal, borrowed: false };
      }
    }
    return null;
  }

  function mapSihuaToPalaces(gan, label) {
    var tbl = getSihua(gan);
    if (!tbl) return [];
    var order = ['禄', '权', '科', '忌'];
    var out = [];
    for (var i = 0; i < order.length; i++) {
      var hua = order[i];
      var star = tbl[hua];
      var found = findStarInPalaces(star);
      if (found) {
        out.push({
          source: label,
          gan: gan,
          hua: hua,
          star: star,
          zhi: found.zhi,
          dir: Cal.ZHI_TO_DIR[found.zhi],
          palaceName: found.palace.palaceName,
          domainHint: found.palace.domainHint,
          borrowed: found.borrowed,
          natalHua: found.palace.natalHua[star] || null
        });
      }
    }
    return out;
  }

  function buildZiweiOverlay(pillars, profile) {
    var custom = isDefaultBirth(profile);
    if (!custom) {
      return {
        ziweiCustom: false,
        yearSihua: [],
        daySihua: [],
        byDir: {},
        dayByDir: {},
        yearSummary: '',
        summary: '当前为自定义生辰，紫微原盘暂不套用默认命宫，仅展示八字十神与地支关系'
      };
    }

    var yearSihua = mapSihuaToPalaces(pillars.year.gan, '流年');
    var daySihua = mapSihuaToPalaces(pillars.day.gan, '流日');
    var byDir = {};
    var all = yearSihua.concat(daySihua);
    for (var i = 0; i < all.length; i++) {
      var it = all[i];
      if (!byDir[it.dir]) byDir[it.dir] = [];
      byDir[it.dir].push(it);
    }

    // Pure dynamic daily Ziwei triggers only (zero constant annual bias)
    var dayByDir = {};
    for (var d = 0; d < daySihua.length; d++) {
      var dit = daySihua[d];
      if (!dayByDir[dit.dir]) dayByDir[dit.dir] = [];
      dayByDir[dit.dir].push(dit);
    }

    // Highlight year background summary
    var yearParts = [];
    for (var y = 0; y < yearSihua.length; y++) {
      var yit = yearSihua[y];
      yearParts.push(yit.star + '化' + yit.hua + '入' + yit.palaceName + '(' + yit.zhi + ')');
    }
    var yearSummary = '流年' + pillars.year.gan + '干底色：' + yearParts.join('，');

    // Highlight day lu & day ji concisely
    var dayLu = null;
    var dayJi = null;
    for (var j = 0; j < daySihua.length; j++) {
      if (daySihua[j].hua === '禄') dayLu = daySihua[j];
      if (daySihua[j].hua === '忌') dayJi = daySihua[j];
    }
    var summary = '今日' + pillars.day.gan + '干引动：';
    if (dayLu) summary += dayLu.star + '化禄入' + dayLu.palaceName + '(' + dayLu.zhi + ')';
    if (dayLu && dayJi) summary += '；';
    if (dayJi) summary += dayJi.star + '化忌入' + dayJi.palaceName + '(' + dayJi.zhi + ')';

    return {
      ziweiCustom: true,
      yearSihua: yearSihua,
      daySihua: daySihua,
      byDir: byDir,
      dayByDir: dayByDir,
      yearSummary: yearSummary,
      summary: summary
    };
  }

  function buildProfileFromBirth(input) {
    var y = Number(input.year) || DEFAULT_PROFILE.year;
    var m = Number(input.month) || DEFAULT_PROFILE.month;
    var d = Number(input.day) || DEFAULT_PROFILE.day;
    var h = (input.hour === undefined || input.hour === null) ? DEFAULT_PROFILE.hour : Number(input.hour);
    var min = Number(input.minute) || 0;
    var gender = input.gender === 'female' ? 'female' : 'male';
    var name = String(input.name || '自定义').trim() || '自定义';

    var bp = Cal.getPillars(y, m, d, h, { minute: min });
    var pillarsText = bp.year.gz + ' ' + bp.month.gz + ' ' + bp.day.gz + ' ' + bp.hour.gz;
    var sameDef = isDefaultBirth({ year: y, month: m, day: d, hour: h, gender: gender });

    return {
      name: name,
      gender: gender,
      year: y,
      month: m,
      day: d,
      hour: h,
      minute: min,
      pillarsText: pillarsText,
      dayMaster: bp.day.gan,
      favorable: sameDef ? DEFAULT_PROFILE.favorable.slice() : (Array.isArray(input.favorable) ? input.favorable.slice() : []),
      unfavorable: sameDef ? DEFAULT_PROFILE.unfavorable.slice() : (Array.isArray(input.unfavorable) ? input.unfavorable.slice() : []),
      note: sameDef ? DEFAULT_PROFILE.note : (input.note || ('日主' + bp.day.gan + '(' + bp.day.element + ')，生于' + bp.month.zhi + '月，喜用可按个人习惯手动微调'))
    };
  }

  function analyzeDay(year, month, day, profile) {
    var prof = profile || getProfile();
    var p = Cal.getPillars(year, month, day, 12);
    var natalPillars = Cal.getPillars(prof.year, prof.month, prof.day, prof.hour, { minute: prof.minute || 0 });
    var natalZhis = [natalPillars.year.zhi, natalPillars.month.zhi, natalPillars.day.zhi, natalPillars.hour.zhi];

    var dayTG = tenGod(prof.dayMaster, p.day.gan);
    var rels = branchRelations(natalZhis, p.day.zhi);
    var shensha = buildShensha(p.day.gan, p.day.zhi, p.year.zhi);
    var ziwei = buildZiweiOverlay(p, prof);

    var dayEl = p.day.element;
    var favHit = prof.favorable && prof.favorable.indexOf(dayEl) !== -1;
    var unfavHit = prof.unfavorable && prof.unfavorable.indexOf(dayEl) !== -1;

    return {
      dateStr: Cal.formatDateStr(year, month, day),
      profileName: prof.name,
      dayMaster: prof.dayMaster,
      dayTenGod: dayTG,
      dayElement: dayEl,
      elementAffinity: favHit ? 'favorable' : (unfavHit ? 'unfavorable' : 'neutral'),
      branchRelations: rels,
      shenshaList: shensha.list,
      shenshaByDir: shensha.byDir,
      shenshaByHour: shensha.byHour,
      ziwei: ziwei
    };
  }

  function cloneDefault() {
    return buildProfileFromBirth(DEFAULT_PROFILE);
  }

  function getProfile() {
    try {
      if (typeof localStorage !== 'undefined') {
        var raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          var parsed = JSON.parse(raw);
          return buildProfileFromBirth(parsed);
        }
      }
    } catch (e) {
      // ignore storage errors
    }
    return cloneDefault();
  }

  function saveProfile(p) {
    var built = buildProfileFromBirth(p || DEFAULT_PROFILE);
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(built));
      }
    } catch (e) {
      // ignore storage errors
    }
    return built;
  }

  function resetProfile() {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem(STORAGE_KEY);
      }
    } catch (e) {
      // ignore storage errors
    }
    return cloneDefault();
  }

  var Natal = {
    DEFAULT_PROFILE: DEFAULT_PROFILE,
    ZIWEI_PALACES: ZIWEI_PALACES,
    SIHUA_TABLE: SIHUA_TABLE,
    tenGod: tenGod,
    branchRelations: branchRelations,
    getSihua: getSihua,
    analyzeDay: analyzeDay,
    buildProfileFromBirth: buildProfileFromBirth,
    getProfile: getProfile,
    saveProfile: saveProfile,
    resetProfile: resetProfile
  };

  root.QJE = root.QJE || {};
  root.QJE.Natal = Natal;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = Natal;
  }
})(typeof window !== 'undefined' ? window : globalThis);
