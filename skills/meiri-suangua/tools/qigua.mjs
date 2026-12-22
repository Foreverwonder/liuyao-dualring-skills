#!/usr/bin/env node
/**
 * meiri-suangua · 自起卦（六爻）
 *
 * 每天不用用户截图，自己把卦起出来。
 *
 * 用法：
 *   node tools/qigua.mjs                                # 今天 · 三枚铜钱摇卦 · 问"今日综合"
 *   node tools/qigua.mjs 2026-09-10                     # 指定日期
 *   node tools/qigua.mjs 2026-09-10 "今日出行"           # 指定日期 + 所问之事
 *   node tools/qigua.mjs --at 07:00                     # 钉死排盘时刻（定时任务用）
 *   node tools/qigua.mjs --seed myseed                  # 手动换一卦
 *   node tools/qigua.mjs --method time                  # 改用梅花时间起卦（永不静卦，只 1 个动爻）
 *
 * 起卦法：**默认三枚铜钱摇卦**（2026-09-10 用户定稿，用于每日定时任务）。
 *   · 六次掷三枚铜钱，6/7/8/9 定老少阴阳；六爻全不动称「静卦」（约 17.8%）
 *   · 种子默认 `<日期>|<问题>` ⇒ **同一天同一个问题，任何时刻跑都是同一卦**，可复现可审计
 *   · 摇卦能遍历全部 64 卦，动爻数自然分布（0–3 个为主，平均 1.5），动爻数本身可读
 *
 * 为什么不用梅花时间起卦做每日任务：梅花的上卦取 `(年支+农历月+农历日) mod 8`、
 * 下卦取 `同数+时支 mod 8`，两者之差恒等于时支数。时刻一钉死，64 卦里就只剩 8 个可达
 * （实测 2026-09-10~23 固定辰时，14 天只出 8 个本卦，其中 1 个撞了 3 次）。
 * 它适合「随时取象」，不适合每天固定时刻占。备选 `--method time` 保留。
 *
 * 静卦：变卦为 null，`dyn` 为 []，圆盘模板会自动只画本卦（不要重摇）。
 *
 * 输出：一段可直接粘进双环合盘数据区的 JSON（含 ben / bian / dyn 与六爻明细）
 */
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import path from 'path';
import fs from 'fs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SKILL_DIR = path.resolve(HERE, '..');
const REPO_ROOT = path.resolve(SKILL_DIR, '..', '..');

// ---- 依赖探测：仓库根目录 / sihe-paipan / 本 skill / TAIBU_ROOT ----
const CANDIDATES = [
  process.env.TAIBU_ROOT || '',
  process.env.SIHE_PAIPAN_DIR || '',
  REPO_ROOT,
  path.resolve(SKILL_DIR, '..', 'sihe-paipan'),
  SKILL_DIR,
].filter(Boolean);

let taibu = null, taibuFrom = '';
for (const root of CANDIDATES) {
  const pkg = path.join(root, 'package.json');
  if (!fs.existsSync(pkg)) continue;
  try {
    const require = createRequire(pkg);
    taibu = require('taibu-core');
    taibuFrom = root;
    break;
  } catch { /* 试下一个 */ }
}
if (!taibu) {
  console.error('找不到 taibu-core。请在仓库根目录或 sihe-paipan 目录安装依赖：');
  console.error(`  cd "${REPO_ROOT}" && npm install`);
  process.exit(1);
}

const LQ = ['官鬼', '妻财', '子孙', '父母', '兄弟'];
const KONG_ZH = {
  not_kong: '不空', kong: '空', kong_wang: '空亡',
  day_kong: '日空', month_kong: '月空', year_kong: '年空', hour_kong: '时空',
};

// 八卦：三爻（初→上）位串 → 卦名 + 阴阳属性
const TRIGRAM = {
  '111': { name: '乾', nature: '天' },
  '110': { name: '兑', nature: '泽' },
  '101': { name: '离', nature: '火' },
  '100': { name: '震', nature: '雷' },
  '011': { name: '巽', nature: '风' },
  '010': { name: '坎', nature: '水' },
  '001': { name: '艮', nature: '山' },
  '000': { name: '坤', nature: '地' },
};

function parseArgs(argv) {
  const flags = {};
  const pos = [];
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith('--')) {
      const v = argv[i + 1];
      if (v && !v.startsWith('--')) { flags[argv[i].slice(2)] = v; i++; }
      else flags[argv[i].slice(2)] = true;
    } else pos.push(argv[i]);
  }
  return { flags, pos };
}

/** 由一个卦的爻（position 1 = 初爻）拼出「六位爻码 + 上/下卦注释」 */
function describe(hxName, yaosAsc) {
  const lines = yaosAsc.map(y => (y.type === 1 ? '1' : '0')).join('');
  const lower = TRIGRAM[lines.slice(0, 3)];
  const upper = TRIGRAM[lines.slice(3, 6)];
  return {
    name: hxName,
    lines,
    note: `${upper ? upper.name : '?'}上${lower ? lower.name : '?'}下`,
    guaXiang: `${upper ? upper.nature + upper.name : '?'}／${lower ? lower.nature + lower.name : '?'}`,
  };
}

async function main() {
  const { flags, pos } = parseArgs(process.argv.slice(2));

  const today = new Date();
  const dateStr = flags.date || pos[0] ||
    `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const question = flags.q || pos[1] || '今日综合';
  // 默认摇卦；--method time 才走梅花时间起卦
  const method = flags.method === 'time' ? 'time' : 'auto';
  // 排盘时刻：摇卦的「卦」由 seed 定，但月建/日辰/旬空/时柱看这个时刻
  // （定时任务传 --at 07:00 钉死，这样补跑到 10 点，断卦用的日辰月建也不变）
  const at = typeof flags.at === 'string'
    ? flags.at
    : `${String(today.getHours()).padStart(2, '0')}:${String(today.getMinutes()).padStart(2, '0')}`;
  const seed = method === 'auto' ? (flags.seed || `${dateStr}|${question}`) : undefined;

  const r = await taibu.calculateLiuyao({
    question,
    yongShenTargets: LQ,
    method,
    seed,
    date: `${dateStr}T${at}:00+08:00`,
  });

  const yaosAsc = r.fullYaos.slice().sort((a, b) => a.position - b.position);
  const dyn = yaosAsc.filter(y => y.isChanging).map(y => y.position - 1); // 0 基，喂给圆盘

  const ben = { ...describe(r.hexagramName, yaosAsc), gong: r.hexagramGong, element: r.hexagramElement, dyn };
  let bian = null;
  if (r.changedHexagramName) {
    // 变卦的爻 = 本卦爻在动爻位上取反
    const bianYaos = yaosAsc.map(y => ({ ...y, type: y.isChanging ? 1 - y.type : y.type }));
    bian = { ...describe(r.changedHexagramName, bianYaos), dyn: [...dyn] };
  }

  const out = {
    起卦: {
      日期: dateStr,
      起卦时刻: at,
      问题: question,
      方法: method === 'auto' ? '三枚铜钱摇卦（六次 6/7/8/9）' : '梅花时间起卦（年月日时数）',
      种子: r.seed || null,
      可复现: method === 'auto'
        ? '同日期＋同问题 => 同一卦'
        : '同日期＋同起卦时刻 => 同一卦（换时辰就换卦）',
      排盘时刻: r.ganZhiTime.year.gan + r.ganZhiTime.year.zhi + '年 ' +
        r.ganZhiTime.month.gan + r.ganZhiTime.month.zhi + '月 ' +
        r.ganZhiTime.day.gan + r.ganZhiTime.day.zhi + '日 ' +
        r.ganZhiTime.hour.gan + r.ganZhiTime.hour.zhi + '时',
    },
    卦: { 本卦: ben, 变卦: bian, 动爻: dyn.map(i => i + 1), 静卦: dyn.length === 0 },
    六爻: yaosAsc.map(y => ({
      爻位: y.position,
      阴阳: y.type === 1 ? '阳' : '阴',
      六亲: y.liuQin,
      六神: y.liuShen,
      纳甲: y.naJia,
      五行: y.wuXing,
      世应: y.isShiYao ? '世' : y.isYingYao ? '应' : '',
      发动: y.isChanging ? '动' : '',
      变爻: y.changedYao ? `${y.changedYao.liuQin || ''}${y.changedYao.naJia || ''}` : '',
      空亡: KONG_ZH[y.kongWangState] || y.kongWangState || '',
      旺衰: (y.strength && (y.strength.strengthLabel || y.strength.label || y.strength.state)) || '',
    })),
  };

  console.log(JSON.stringify(out, null, 2));
}

main().catch(e => { console.error('起卦失败：' + e.message); process.exit(1); });
