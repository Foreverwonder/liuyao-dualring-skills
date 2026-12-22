#!/usr/bin/env node
/**
 * meiri-suangua · 紫微流年月日时（十二时辰一次跑完）
 *
 * 用法：
 *   node tools/ziwei-hourly.cjs                            # 今天
 *   node tools/ziwei-hourly.cjs 2026-09-10                 # 指定流日
 *   node tools/ziwei-hourly.cjs 2026-09-10 --natal 1990-06-15 --hour-index 6 --gender 女
 *
 * 本命数据从哪儿来（按优先级）：
 *   1. 命令行：--natal / --hour-index / --gender
 *   2. config/natal.json          —— 私有真本命，已 .gitignore，不入库
 *   3. config/natal.example.json  —— 公开示例
 *   三者都没有 → 直接报错退出。本脚本**不硬编码任何人的生辰**。
 *
 * 输出：本命「星 → 宫」映射表 + 十二个时辰各自的流时干支与四化（星 → 本命宫）
 * 为什么存成 .cjs：.mjs 里 require 会直接报 `require is not defined`。
 */
const path = require('path');
const fs = require('fs');

const SKILL_DIR = path.join(__dirname, '..');
const REPO_ROOT = path.resolve(SKILL_DIR, '..', '..');
const SIHE_DIR = process.env.SIHE_PAIPAN_DIR
  ? path.resolve(process.env.SIHE_PAIPAN_DIR)
  : path.resolve(SKILL_DIR, '..', 'sihe-paipan');

// ---- 依赖探测：仓库根目录 / sihe-paipan / 本 skill / TAIBU_ROOT ----
const CANDIDATES = [
  process.env.TAIBU_ROOT || '',
  SIHE_DIR,
  REPO_ROOT,
  SKILL_DIR,
].filter(Boolean);

let iztro = null;
for (const root of CANDIDATES) {
  try {
    const resolved = require.resolve('iztro', { paths: [root] });
    iztro = require(resolved);
    break;
  } catch { /* 试下一个 */ }
}
if (!iztro) {
  console.error('找不到 iztro。请在仓库根目录或 sihe-paipan 目录安装依赖：');
  console.error(`  cd "${REPO_ROOT}" && npm install`);
  process.exit(1);
}

// ---- 参数 ----
const argv = process.argv.slice(2);
const flags = {}, pos = [];
for (let i = 0; i < argv.length; i++) {
  if (argv[i].startsWith('--')) {
    const v = argv[i + 1];
    if (v && !v.startsWith('--')) { flags[argv[i].slice(2)] = v; i++; }
    else flags[argv[i].slice(2)] = true;
  } else pos.push(argv[i]);
}

const BRANCH = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
const MUT = ['禄', '权', '科', '忌'];

// ---- 本命：优先命令行（支持日期或 JSON 文件路径），其次 NATAL_CONFIG_PATH，再其次 config/natal.json，最后示例 ----
const CFG_PATHS = [
  process.env.NATAL_CONFIG_PATH || '',
  path.join(SKILL_DIR, 'config', 'natal.json'),
  path.join(REPO_ROOT, 'examples', 'natal.example.json'),
  path.join(SKILL_DIR, 'config', 'natal.example.json'),
].filter(Boolean);
const NATAL_HINT_KEYS = new Set(['_说明', '_note', '_comment', 'comment']);

function readNatalFile(p) {
  const j = JSON.parse(fs.readFileSync(p, 'utf8'));
  if (!j.date) return null;
  return {
    date: String(j.date),
    hourIndex: Number(j.hourIndex != null ? j.hourIndex : 0),
    gender: j.gender || '女',
    from: p,
  };
}

function resolveNatal() {
  if (flags.natal) {
    const n = String(flags.natal);
    if (/\.json$/i.test(n) && fs.existsSync(n)) {
      const parsed = readNatalFile(path.resolve(n));
      if (parsed) return parsed;
    }
    return {
      date: n,
      hourIndex: Number(flags['hour-index'] != null ? flags['hour-index'] : 0),
      gender: flags.gender || '男',
      from: '命令行参数',
    };
  }
  for (const p of CFG_PATHS) {
    if (!fs.existsSync(p)) continue;
    try {
      const parsed = readNatalFile(p);
      if (parsed) return parsed;
    } catch { /* 试下一个 */ }
  }
  return null;
}

const NATAL = resolveNatal();
if (!NATAL) {
  console.error('没有本命数据，本脚本不猜。任选一种方式提供：');
  console.error('  · 命令行：node tools/ziwei-hourly.cjs <流日> --natal <YYYY-MM-DD> --hour-index <0-11> --gender 男|女');
  console.error(`  · 或建配置文件：${path.join(SKILL_DIR, 'config', 'natal.json')}`);
  console.error('    内容形如 {"date":"1990-06-15","hourIndex":6,"gender":"女"}');
  process.exit(1);
}
if (!(NATAL.hourIndex >= 0 && NATAL.hourIndex <= 11)) {
  console.error(`hourIndex 必须是 0..11（0=子 4=辰 6=午 11=亥），收到 ${NATAL.hourIndex}`);
  process.exit(1);
}

const dateStr = pos[0] || (() => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
})();

const a = iztro.astro.bySolar(NATAL.date, NATAL.hourIndex, NATAL.gender, true, 'zh-CN');

// 星名 → 本命宫位（含小星，否则流时四化里的左辅右弼文昌文曲查不到落宫）
const starPalace = {};
for (const p of a.palaces) {
  for (const s of [...(p.majorStars || []), ...(p.minorStars || [])]) {
    starPalace[s.name] = `${p.name}(${p.earthlyBranch})`;
  }
}

const hours = [];
for (let hi = 0; hi < 12; hi++) {
  const h = a.horoscope(dateStr, hi);
  const hourly = h.hourly || {};
  hours.push({
    时辰: BRANCH[hi] + '时',
    hourIndex: hi,
    流时干支: (hourly.heavenlyStem || '') + (hourly.earthlyBranch || ''),
    四化: (hourly.mutagen || []).map((s, i) => `${s}化${MUT[i]}→${starPalace[s] || '?'}`),
  });
}

const h0 = a.horoscope(dateStr, 0);
console.log(JSON.stringify({
  本命: {
    生日: NATAL.date,
    时辰: BRANCH[NATAL.hourIndex] + '时',
    性别: NATAL.gender,
    来源: NATAL.from,
    命宫: a.earthlyBranchOfSoulPalace,
    身宫: a.earthlyBranchOfBodyPalace,
    五行局: a.fiveElementsClass,
  },
  流日: dateStr,
  流年月日: {
    流年: (h0.yearly.heavenlyStem || '') + (h0.yearly.earthlyBranch || ''),
    流月: (h0.monthly.heavenlyStem || '') + (h0.monthly.earthlyBranch || ''),
    流日: (h0.daily.heavenlyStem || '') + (h0.daily.earthlyBranch || ''),
  },
  星宫映射: starPalace,
  十二时辰: hours,
}, null, 2));
