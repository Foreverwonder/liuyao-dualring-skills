#!/usr/bin/env node
/* ============================================================================
   hour-facts.cjs —— 每日算卦的「单一事实源」＋数据文件机械断言审计

   为什么要这个工具（2026-09-12 血的教训）：
     上一版数据文件里 9 处事实错，全部不是排盘引擎算错，而是「人从引擎输出里
     手工推导」这一步出错。最典型的一类：引擎每宫的 isKongWang 只标【日空】，
     时空（时旬空）只放在 kongWang.hourKong 里 —— 作者照着每宫 dump 读，
     看到某宫没有 [空] 标记就写「不落空」，于是把申时/辰时的乾宫、亥时的兑宫
     全写错了。另外旬的边界（甲子旬＝甲子…癸酉，所以酉时仍属甲子旬）手推也翻车。

   本工具把「算」的部分一次算干净，作者只负责「说」：
     facts 模式：打印当日事实表（农历／四柱／神煞／旬班表／十二时辰·四空宫·八宫门星神干／
                 值符落宫／紫微流时四化→本命宫）——写文案时照着抄，不许自己推。
     audit 模式：拿事实表回头审计已写好的数据文件，机械断言（空宫／门名／紫微四化／农历）
                 逐条比对，只报可疑，退出码非 0 仅在 --strict 时给。

   用法：
     node tools/hour-facts.cjs 2026-09-12                 # 打印事实表
     node tools/hour-facts.cjs 2026-09-12 --json          # 输出 JSON
     node tools/hour-facts.cjs --audit 2026-09-12-data.js # 审计数据文件
     node tools/hour-facts.cjs --audit <data.js> --strict # 有可疑断言即退出码 3
   ============================================================================ */
'use strict';
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const NODE = process.execPath;
const SKILL_DIR = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(SKILL_DIR, '..', '..');
const SIHE_DIR = process.env.SIHE_PAIPAN_DIR
  ? path.resolve(process.env.SIHE_PAIPAN_DIR)
  : path.resolve(SKILL_DIR, '..', 'sihe-paipan');
const SIHE = path.join(SIHE_DIR, 'scripts', 'sihe.mjs');
const ZW = path.join(__dirname, 'ziwei-hourly.cjs');
const IZTRO = (() => {
  try {
    return require.resolve('iztro', { paths: [REPO_ROOT, SIHE_DIR, SKILL_DIR, __dirname] });
  } catch {
    return path.join(SIHE_DIR, 'node_modules', 'iztro');
  }
})();

const HOURS = [
  ['zi','子','00:00'], ['chou','丑','02:00'], ['yin','寅','04:00'], ['mao','卯','06:00'],
  ['chen','辰','08:00'], ['si','巳','10:00'], ['wu','午','12:00'], ['wei','未','14:00'],
  ['shen','申','16:00'], ['you','酉','18:00'], ['xu','戌','20:00'], ['hai','亥','22:00']
];
const PAL = { 1:'坎', 2:'坤', 3:'震', 4:'巽', 5:'中', 6:'乾', 7:'兑', 8:'艮', 9:'离' };
const BR_PAL = { 子:'坎', 丑:'艮', 寅:'艮', 卯:'震', 辰:'巽', 巳:'巽',
                 午:'离', 未:'坤', 申:'坤', 酉:'兑', 戌:'乾', 亥:'乾' };
const GAN = '甲乙丙丁戊己庚辛壬癸';
const ZHI = '子丑寅卯辰巳午未申酉戌亥';

/* 干支 → 所属旬 + 旬空（旬首 = 甲＋(支index-干index)，空亡 = 旬首支前两位） */
function xunOf(gz) {
  const g = GAN.indexOf(gz[0]), z = ZHI.indexOf(gz[1]);
  if (g < 0 || z < 0) return null;
  const off = (z - g + 12) % 12;
  // 空亡取旬首支前两位，按支序排好（午未、辰巳、寅卯、戌亥…）
  const a = (off - 2 + 12) % 12, b = (off - 1 + 12) % 12;
  const kong = a < b ? [ZHI[a], ZHI[b]] : [ZHI[b], ZHI[a]];
  return { xun: '甲' + ZHI[off], kong };
}
/* 四柱（含日/月/年柱）→ 各自的旬与旬空 */
function pillarKong(dayGz, monthGz, yearGz) {
  return { day: xunOf(dayGz), month: xunOf(monthGz), year: xunOf(yearGz) };
}
/* 神煞（只列口诀明确、可自算的五条；天医等以软件为准，不推） */
const SHENSHA = {
  yiMa:    { 申:'寅', 子:'寅', 辰:'寅', 寅:'申', 午:'申', 戌:'申', 巳:'亥', 酉:'亥', 丑:'亥', 亥:'巳', 卯:'巳', 未:'巳' },
  taoHua:  { 申:'酉', 子:'酉', 辰:'酉', 寅:'卯', 午:'卯', 戌:'卯', 巳:'午', 酉:'午', 丑:'午', 亥:'子', 卯:'子', 未:'子' },
  riLu:    { 甲:'寅', 乙:'卯', 丙:'巳', 戊:'巳', 丁:'午', 己:'午', 庚:'申', 辛:'酉', 壬:'亥', 癸:'子' },
  wenChang:{ 甲:'巳', 乙:'午', 丙:'申', 丁:'酉', 戊:'申', 己:'酉', 庚:'亥', 辛:'子', 壬:'寅', 癸:'卯' },
  tianXi:  { 寅:'戌', 卯:'戌', 辰:'戌', 巳:'丑', 午:'丑', 未:'丑', 申:'辰', 酉:'辰', 戌:'辰', 亥:'未', 子:'未', 丑:'未' }
};

function sh(cmd, args, input) {
  return execFileSync(cmd, args, { encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'], input });
}
let _iztro = null;
function lunarOf(date) {
  try {
    if (!_iztro) _iztro = require(IZTRO);
    const a = _iztro.astro.bySolar(date, 4, '男', true, 'zh-CN');
    return a.lunarDate || '';
  } catch (e) { return ''; }
}

/* ---------- 事实构建：现排现算（12 次奇门 ＋ 紫微流时 ＋ 农历） ---------- */
function build(date, opts) {
  opts = opts || {};
  const reuse = opts.reuse;            // 复用已有 qm12-XXX 目录（同一日期才允许）
  const md = date.slice(5).replace('-', '');
  const dir = reuse && fs.existsSync(reuse) ? reuse : null;
  const mmdd = 'qm12-' + md;

  const byHour = {};
  for (const [key, zhi, hm] of HOURS) {
    let j;
    const cached = dir ? path.join(dir, key + '.json') : (fs.existsSync(mmdd) ? path.join(mmdd, key + '.json') : null);
    if (cached && fs.existsSync(cached)) {
      j = JSON.parse(fs.readFileSync(cached, 'utf8'));
    } else {
      j = JSON.parse(sh(NODE, [SIHE, '--qimen', date + ' ' + hm, '--json']));
    }
    const xunHour = xunOf(j.siZhu.hour);
    const dayK = j.kongWang.dayKong;
    const hourK = j.kongWang.hourKong;
    const pal = {};
    for (const p of j.palaces) {
      if (p.palaceIndex === 5) continue;
      pal[PAL[p.palaceIndex]] = {
        gate: p.gate, star: p.star, deity: p.deity,
        hGan: p.heavenStem || '', eGan: p.earthStem || '',
        kong: !!p.isKongWang,                 // ⚠ 引擎只标日空！
        forms: (p.formations || []).filter(f => f !== '反吟')
      };
    }
    // 四空亡落宫（把「日空/月空/年空/时空」四类都摊开；引擎 isKongWang 只含日空）
    const kongSet = new Set(dayK.branches.map(b => BR_PAL[b]));
    byHour[key] = {
      zhi, idx: j.siZhu.hour, xun: xunHour.xun, hourKongBranches: hourK.palaces.map(i => PAL[i]),
      hourKong: hourK.branches, dayKong: dayK.branches, palaces: pal,
      zhiFu: { star: j.zhiFu.star, palace: PAL[j.zhiFu.palace] || j.zhiFu.palace },
      zhiShi: { gate: j.zhiShi.gate, palace: PAL[j.zhiShi.palace] || j.zhiShi.palace },
      panType: j.panType
    };
    byHour[key]._dayKongPal = [...new Set(dayK.palaces.map(i => PAL[i]))];
  }

  return { date, byHour };
}

/* 更完整的 build：四柱取自引擎盘面 + 紫微 + 农历 */
function buildFull(date, opts) {
  opts = opts || {};
  const f = build(date, opts);
  // 从子时盘拿年月日柱；时柱逐时辰
  const ziJson = JSON.parse(fs.existsSync('qm12-' + date.slice(5).replace('-', '') + '/zi.json')
    ? fs.readFileSync('qm12-' + date.slice(5).replace('-', '') + '/zi.json', 'utf8')
    : sh(NODE, [SIHE, '--qimen', date + ' 00:00', '--json']));
  f.pillars = { year: ziJson.siZhu.year, month: ziJson.siZhu.month, day: ziJson.siZhu.day };
  f.kong = pillarKong(f.pillars.day, f.pillars.month, f.pillars.year);
  f.lunar = lunarOf(date);
  const dayZhi = f.pillars.day[1], dayGan = f.pillars.day[0];
  f.shensha = {
    驿马: SHENSHA.yiMa[dayZhi], 桃花: SHENSHA.taoHua[dayZhi],
    日禄: SHENSHA.riLu[dayGan], 文昌: SHENSHA.wenChang[dayGan], 天喜: SHENSHA.tianXi[f.pillars.month[1]]
  };
  // 紫微流时
  try {
    const zwArgs = [ZW, date];
    if (opts.natal) zwArgs.push('--natal', opts.natal);
    f.ziwei = JSON.parse(sh(NODE, zwArgs));
    f.ziweiMap = {};   // key → { '廉贞禄': '田宅' }
    for (const h of f.ziwei['十二时辰'] || []) {
      const key = HOURS.find(x => x[1] === h['时辰'][0])[0];
      const m = {};
      for (const s of h['四化'] || []) {
        const mt = s.match(/(.+?)化(禄|权|科|忌)→(.+?)\(/);
        if (mt) m[mt[1] + mt[2]] = mt[3];
      }
      f.ziweiMap[key] = { ganZhi: h['流时干支'], map: m };
    }
  } catch (e) { f.ziwei = null; f.ziweiMap = {}; }
  return f;
}

/* 某时辰的空亡落宫，分两档：
     whole = 整宫空（日空 + 时空 —— 面板体系的「宫空」口径）
     soft  = 支空减力（月空 + 年空 —— 只减力，不整宫论空）            */
function kongTable(f, key) {
  const h = f.byHour[key], whole = {}, soft = {};
  const put = (t, brs, tag) => (brs || []).forEach(b => {
    const p = BR_PAL[b];
    t[p] = t[p] || []; if (!t[p].includes(tag + b)) t[p].push(tag + b);
  });
  put(whole, h.dayKong, '日'); put(whole, h.hourKong, '时');
  put(soft, f.kong.month.kong, '月'); put(soft, f.kong.year.kong, '年');
  return { whole, soft };
}

/* ---------- 打印事实表 ---------- */
const uniq = arr => [...new Set(arr)];
function printFacts(f) {
  const L = [];
  L.push('════ ' + f.date + ' 事实表（本表即唯一事实源，写文案只照抄，不自己推）════');
  L.push('农历：' + (f.lunar || '(iztro 未取到)'));
  L.push('四柱：' + f.pillars.year + '年 ' + f.pillars.month + '月 ' + f.pillars.day + '日');
  L.push('旬空：日空' + f.kong.day.kong.join('') + '（' + uniq(f.kong.day.kong.map(b => BR_PAL[b])).join('') + '宫）'
    + '　月空' + f.kong.month.kong.join('') + '（' + uniq(f.kong.month.kong.map(b => BR_PAL[b])).join('') + '宫）'
    + '　年空' + f.kong.year.kong.join('') + '（' + uniq(f.kong.year.kong.map(b => BR_PAL[b])).join('') + '宫）');
  L.push('神煞：驿马' + f.shensha.驿马 + '、桃花' + f.shensha.桃花 + '、日禄' + f.shensha.日禄
    + '、文昌' + f.shensha.文昌 + '、天喜' + f.shensha.天喜 + '　（天医等以排盘软件为准，不自行推）');
  L.push('');
  L.push('── 时辰 × 空亡落宫（整宫空 = 日空＋时空；支空 = 月空/年空，只减力）──');
  for (const [key, zhi] of HOURS) {
    const h = f.byHour[key], t = kongTable(f, key);
    const fmt = o => Object.keys(o).length ? Object.entries(o).map(([p, v]) => p + '(' + v.join('/') + ')').join(' ') : '无';
    L.push(' ' + zhi + ' ' + key.padEnd(5) + h.idx + '（' + h.xun + '旬）  时空' + h.hourKong.join('')
      + '→' + uniq(h.hourKongBranches).join('') + '宫');
    L.push('      整宫空：' + fmt(t.whole) + '　｜　支空减力：' + fmt(t.soft));
  }
  L.push('');
  L.push('── 十二时辰九宫（门／星／神／天盘干·地盘干／格局；[空]=日空）──');
  for (const [key, zhi] of HOURS) {
    const h = f.byHour[key];
    L.push('▸ ' + zhi + '时 ' + h.idx + '（' + h.xun + '旬）　值符' + h.zhiFu.star + '落' + h.zhiFu.palace
      + '宫　值使' + h.zhiShi.gate + '本宫' + h.zhiShi.palace + '宫');
    for (const p of ['坎','坤','震','巽','乾','兑','艮','离']) {
      const d = h.palaces[p];
      if (!d) continue;
      L.push('   ' + p + '：' + d.gate + ' ' + d.star + ' ' + d.deity + ' 天' + (d.hGan || '－') + '地' + d.eGan
        + (d.kong ? ' [日空]' : '') + (d.forms.length ? '　格：' + d.forms.join('/') : ''));
    }
    if (f.ziweiMap[key]) {
      const four = Object.entries(f.ziweiMap[key].map).map(([k, v]) => k + '→' + v + '宫').join('　');
      L.push('   紫微流时 ' + f.ziweiMap[key].ganZhi + '：' + four);
    }
  }
  L.push('');
  L.push('── 四条最容易翻车的地方（写文案前默念）──');
  L.push(' 1. 旬的边界：甲子旬＝甲子…癸酉 —— 酉时仍属甲子旬（时空戌亥）；换旬发生在戌时（甲戌时）。');
  L.push(' 2. isKongWang 只有日空；时空/月空/年空必须手动叠加，看上面的「全空宫」列。');
  L.push(' 3. 紫微四化落宫一律照抄 ziwei-hourly（流时四化落的是【本命宫】，不是流宫）。');
  L.push(' 4. 农历/四柱/神煞一律照抄本表，不许凭印象写。');
  return L.join('\n');
}

/* ---------- 审计：拿事实表核对数据文件里的机械断言 ---------- */
const PALRE = '[坎坤震巽乾兑艮离]';
const GATERE = '[开休生伤杜景死惊]';
const HOURRE = '([子丑寅卯辰巳午未申酉戌亥])时';
const KEYOF = { 子:'zi', 丑:'chou', 寅:'yin', 卯:'mao', 辰:'chen', 巳:'si',
                午:'wu', 未:'wei', 申:'shen', 酉:'you', 戌:'xu', 亥:'hai' };

function flatten(obj, out) {
  out = out || [];
  if (typeof obj === 'string') out.push(obj);
  else if (Array.isArray(obj)) obj.forEach(x => flatten(x, out));
  else if (obj && typeof obj === 'object') Object.values(obj).forEach(x => flatten(x, out));
  return out;
}

function audit(dataFile, f, strict) {
  const src = fs.readFileSync(dataFile, 'utf8');
  const data = new Function(src + ';return {CHART:CHART,DIR:DIR,HOUR:HOUR,MAP:MAP,TASKS:TASKS,HUB:HUB};')();
  const warns = []; let checked = 0;

  const gateOf = (key, p) => (f.byHour[key] && f.byHour[key].palaces[p] ? f.byHour[key].palaces[p].gate : null);
  const emptyOf = (key) => new Set(Object.keys(kongTable(f, key).whole));
  const softOf = (key) => new Set(Object.keys(kongTable(f, key).soft));
  const PALNAMES = ['命', '兄弟', '夫妻', '子女', '财帛', '疾厄', '迁移', '仆役', '交友', '官禄', '事业', '田宅', '福德', '父母'];
  const seen = new Set();
  const push = (where, msg, snip, level) => {
    const id = (where || '') + '|' + msg;
    if (seen.has(id)) return; seen.add(id);
    warns.push({ where, msg, snip, level: level || 'hard' });
  };
  const note = (where, msg, snip, level) => push(where, msg, snip, level);

  /* 单个时辰块：上下文明确，可以全量核对 */
  for (const key of Object.keys(data.HOUR || {})) {
    const txts = flatten(data.HOUR[key].detail);
    for (const t of txts) {
      for (const clause of t.split(/[。；;]/)) {
        checkClause(clause, null, key);
      }
    }
  }
  /* 方位/总纲块：靠「N时」就近绑定；拿不准（一句里多个时辰且对不上）就不报 */
  for (const [blockName, block] of [['DIR', data.DIR || {}], ['HUB', data.HUB || {}], ['TASKS', data.TASKS || {}]]) {
    for (const [k, v] of Object.entries(block)) {
      for (const t of flatten(v)) {
        for (const clause of t.split(/[。；;]/)) checkClause(clause, blockName + '.' + k, null);
      }
    }
  }

  function hoursIn(clause) {
    const ks = [];
    for (const m of clause.matchAll(new RegExp(HOURRE, 'g'))) { const k = KEYOF[m[1]]; if (k) ks.push({ k, at: m.index }); }
    return ks;
  }
  function nearestHour(hs, at) {
    let best = null;
    for (const h of hs) if (h.at <= at && (!best || h.at > best.at)) best = h;
    return best ? best.k : null;
  }
  function targets(clause, ctxKey, at) {
    if (ctxKey) return [ctxKey];
    const hs = hoursIn(clause);
    if (!hs.length) return [];
    if (at != null) { const k = nearestHour(hs, at); return k ? [k] : []; }
    return hs.map(h => h.k);
  }

  function checkClause(clause, where, ctxKey) {
    // A. 空宫断言：某宫「不落空」——若它整宫是空的，就是硬错
    for (const m of clause.matchAll(new RegExp('(' + PALRE + ')宫[^，、,]{0,12}(不落空|不空|均不落空)', 'g'))) {
      const at = clause.indexOf(m[0]);
      for (const k of targets(clause, ctxKey, at)) {
        checked++;
        if (emptyOf(k).has(m[1])) note(where || k, '「' + m[1] + '宫不落空」与事实相反：' + m[1] + '宫在' + k + '时整宫空（' + [...emptyOf(k)].join('') + '）', m[0]);
        else if (softOf(k).has(m[1])) note(where || k, '口径提醒：' + m[1] + '宫含支空（' + k + '时 ' + kongTable(f, k).soft[m[1]].join('/') + '）——写「不落空」前先定：算不算减力', m[0], 'soft');
      }
    }
    // A2. 反向：说某宫空/整宫空——若它整宫并不空，也可疑（注意别把「不落空」误当「落空」）
    for (const m of clause.matchAll(new RegExp('(' + PALRE + ')宫[^，、,]{0,10}(整宫空|整宫带空|(?<!不)落空|带空|空亡)', 'g'))) {
      const at = clause.indexOf(m[0]);
      for (const k of targets(clause, ctxKey, at)) {
        checked++;
        if (!emptyOf(k).has(m[1])) note(where || k, '「' + m[1] + '宫落空」可疑：' + m[1] + '宫在' + k + '时整宫并未落空', m[0]);
      }
    }
    // B. 门名断言：X宫Y门 / Y门(落在)X宫
    const pairs = [];
    for (const m of clause.matchAll(new RegExp('(' + PALRE + ')宫[^，、,。]{0,8}(' + GATERE + ')门', 'g')))
      pairs.push({ p: m[1], g: m[2], at: clause.indexOf(m[0]), snip: m[0] });
    for (const m of clause.matchAll(new RegExp('(' + GATERE + ')门[^，、,。]{0,6}?(?:落在|落|在|得|开在)?(' + PALRE + ')宫', 'g')))
      pairs.push({ p: m[2], g: m[1], at: clause.indexOf(m[0]), snip: m[0] });
    for (const pr of pairs) {
      for (const k of targets(clause, ctxKey, pr.at)) {
        checked++;
        const g = gateOf(k, pr.p);
        if (g && g !== pr.g + '门') note(where || k, '门名对不上：文中说' + k + '时' + pr.p + '宫是' + pr.g + '门，该时辰' + pr.p + '宫实为' + (g || '—'), pr.snip);
      }
    }
    // C. 紫微四化断言：某星化N→某宫（宫名必须先剥掉「的/进/在/都/皆…」这些衬字）
    for (const m of clause.matchAll(/([\u4e00-\u9fa5]{2})化([禄权科忌])[^，、,。]{0,10}?([\u4e00-\u9fa5]{1,3})宫/g)) {
      const at = clause.indexOf(m[0]);
      const pal = m[3].replace(/^[的你我他其该进在到于入了又也都皆正仍还压着这那]+/, '');
      if (!PALNAMES.includes(pal)) continue;          // 「此宫」这类指代不清的，跳过不报
      for (const k of targets(clause, ctxKey, at)) {
        checked++;
        const zw = f.ziweiMap[k];
        if (!zw) continue;
        const expect = zw.map[m[1] + m[2]];
        if (expect && expect !== pal) note(where || k, '紫微四化落宫对不上：文中说' + m[1] + '化' + m[2] + '落' + pal + '宫，' + k + '时实为' + expect + '宫', m[0]);
        else if (!expect) note(where || k, '可疑：' + k + '时' + m[1] + '并未化' + m[2] + '（该时辰四化：' + Object.keys(zw.map).join('、') + '）', m[0], 'soft');
      }
    }
  }

  /* D. 农历 */
  try {
    const meta = (data.HUB && data.HUB.detail && data.HUB.detail.meta) || '';
    const m = meta.match(/农历([一二三四五六七八九十]{1,3}月[初十廿卅一二三四五六七八九十]{1,3})/);
    checked++;
    if (!m) note('HUB.meta', 'HUB 里没写农历（建议照抄事实表）', meta.slice(0, 40), 'soft');
    else if (f.lunar && f.lunar.indexOf(m[1]) < 0)
      note('HUB.meta', '农历对不上：文中「' + m[1] + '」，事实表为「' + f.lunar + '」', m[1]);
  } catch (e) { /* meta 缺失不算错 */ }

  /* E. 卦象自洽：ben/bian lines 差异位 = dyn */
  try {
    const b = data.CHART.ben, bi = data.CHART.bian;
    if (b && bi && b.lines && bi.lines) {
      checked++;
      const diff = [];
      for (let i = 0; i < 6; i++) if (b.lines[i] !== bi.lines[i]) diff.push(i);
      const dyn = (b.dyn || []).slice().sort((x, y) => x - y);
      if (JSON.stringify(diff) !== JSON.stringify(dyn))
        note('CHART', 'dyn 与两条 lines 的实际差异位不一致：差异位 ' + JSON.stringify(diff) + '，dyn ' + JSON.stringify(dyn), b.lines + '→' + bi.lines);
    } else if (b && (b.dyn || []).length) {
      checked++; note('CHART', '静卦形态可疑：无变卦但 ben.dyn 非空', JSON.stringify(b.dyn));
    }
  } catch (e) {}

  console.log('=== 事实断言审计：' + path.basename(dataFile) + ' ===');
  console.log('对照事实源：' + f.date + '（十二时辰现排，紫微流时现算，农历 ' + (f.lunar || '?') + '）');
  const hard = warns.filter(w => w.level !== 'soft'), soft = warns.filter(w => w.level === 'soft');
  console.log('核对断言 ' + checked + ' 条：硬错 ' + hard.length + ' 条，口径提醒 ' + soft.length + ' 条');
  if (!warns.length) { console.log('✓ 机械断言全部与引擎事实一致'); return 0; }
  for (const w of hard) console.log('  ✗ [' + w.where + '] ' + w.msg + '\n      片段：' + w.snip);
  for (const w of soft) console.log('  · [' + w.where + '] ' + w.msg + '\n      片段：' + w.snip);
  console.log('\n注意：审计只覆盖「空宫／门名／紫微四化／农历／卦象自洽」这类机械事实；');
  console.log('      跨时辰的综合判断（哪派怎么说、怎么裁决）仍需人过目——但事实错这类不该再出现。');
  return strict ? (hard.length ? 3 : 0) : 0;
}

/* ---------- 入口 ---------- */
function main() {
  const argv = process.argv.slice(2);
  const natalIdx = argv.indexOf('--natal');
  const natalOpt = natalIdx >= 0 ? argv[natalIdx + 1] : '';
  const opts = natalOpt ? { natal: natalOpt } : {};
  const auditIdx = argv.indexOf('--audit');
  if (auditIdx >= 0) {
    const dataFile = path.resolve(argv[auditIdx + 1] || '');
    if (!dataFile || !fs.existsSync(dataFile)) { console.error('找不到数据文件：' + dataFile); process.exit(2); }
    const src = fs.readFileSync(dataFile, 'utf8');
    const d = new Function(src + ';return {CHART:CHART};')();
    const date = (d.CHART && d.CHART.date) || new Date().toISOString().slice(0, 10);
    const f = buildFull(date, opts);
    process.exit(audit(argv[auditIdx + 1], f, argv.includes('--strict')));
  }
  const date = argv.find(a => /^\d{4}-\d{2}-\d{2}$/.test(a));
  if (!date) { console.error('用法：node hour-facts.cjs YYYY-MM-DD [--natal <file.json>] [--json]  |  --audit <data.js>'); process.exit(2); }
  const f = buildFull(date, opts);
  if (argv.includes('--json')) { console.log(JSON.stringify(f, null, 2)); return; }
  console.log(printFacts(f));
}
main();
