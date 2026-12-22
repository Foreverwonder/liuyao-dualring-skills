#!/usr/bin/env node
/**
 * build-panel.mjs —— 把「数据区」拼进盘面模板，生成成品 HTML，并（可选）跑自检
 *
 * 用法：
 *   node tools/build-panel.mjs --data <数据.js> --out <成品.html> [选项]
 *
 * 选项：
 *   --template <模板.html>   默认 ../assets/dual-panel.html（相对本脚本）
 *   --check                  拼完立刻跑 check-panel.mjs
 *
 * 为什么要这个脚本：
 *   模板采用「几何与交互固定、只改数据区」的做法，数据区用
 *   `/* ===== 数据区：START ... ===== *\/` 与 `...END ...` 框死。
 *   手拼容易出两个错：① 改了数据区却忘了重新拼（成品还是旧的）；
 *   ② 数据区漏键（比如少了 N 方位），直到自检才炸。
 *   本脚本把「拼」变成一条命令，拼完立即复算数据区键位，缺键当场报出来。
 *
 * 数据文件只放数据区里的那几段变量（双环盘：CHART / DIR / HOUR / MAP / TASKS / HUB），
 * 不要带 <script> 标签、不要带 DOM 操作。
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = {};
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a.startsWith('--')) {
    const k = a.slice(2);
    if (k === 'check') opt.check = true;
    else { opt[k] = args[i + 1]; i++; }
  }
}
const die = (m) => { console.error('✗ ' + m); process.exit(2); };

if (!opt.data || !opt.out) die('用法: node tools/build-panel.mjs --data <数据.js> --out <成品.html> [--template ...] [--check]');

const tmplPath = path.resolve(opt.template || path.join(HERE, '..', 'assets', 'dual-panel.html'));
const dataPath = path.resolve(opt.data);
const outPath  = path.resolve(opt.out);

if (!fs.existsSync(tmplPath)) die('模板不存在: ' + tmplPath);
if (!fs.existsSync(dataPath)) die('数据文件不存在: ' + dataPath);

const t = fs.readFileSync(tmplPath, 'utf8');
const data = fs.readFileSync(dataPath, 'utf8');

const mA = '/* ===================== 数据区：START';
const mB = '/* ===================== 数据区：END';
const A = t.indexOf(mA), B = t.indexOf(mB);
if (A < 0 || B < 0) die(`模板里找不到数据区标记（START=${A} END=${B}）`);
if (B < A) die('数据区标记顺序颠倒');

const after = t.slice(t.indexOf('\n', B) + 1);
const out = t.slice(0, A) + data.trimEnd() + '\n\n' + after;
fs.writeFileSync(outPath, out);

/* ---- 拼完立即复算：数据区键位是否齐全 ---- */
const scripts = [...out.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]);
if (!scripts.length) die('成品里没有内联 script');
const code = scripts[0];
const cutMarkers = ['/* ---- 标题 ---- */', 'document.getElementById(', 'renderOverview()', 'renderDetail('];
let cutAt = code.length;
for (const m of cutMarkers) { const at = code.indexOf(m); if (at > -1 && at < cutAt) cutAt = at; }

let D;
try {
  D = new Function(code.slice(0, cutAt) + `
    return {
      CHART: typeof CHART !== 'undefined' ? CHART : null,
      SECTORS: typeof SECTORS !== 'undefined' ? SECTORS : null,
      DIR: typeof DIR !== 'undefined' ? DIR : null,
      HOUR: typeof HOUR !== 'undefined' ? HOUR : null,
      MAP: typeof MAP !== 'undefined' ? MAP : null,
      HUB: typeof HUB !== 'undefined' ? HUB : null,
      TIME: typeof TIME !== 'undefined' ? TIME : null,
      TASKS: typeof TASKS !== 'undefined' ? TASKS : null,
      GEO: typeof GEO !== 'undefined' ? GEO : null
    };`)();
} catch (e) {
  die('数据区求值失败：' + e.message);
}

const problems = [];
if (D.DIR && D.HOUR && D.MAP) {
  const ORDER8  = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'];
  const ORDER12 = ['zi', 'chou', 'yin', 'mao', 'chen', 'si', 'wu', 'wei', 'shen', 'you', 'xu', 'hai'];
  ORDER8.forEach(k => { if (!D.DIR[k]) problems.push(`外环缺方位 ${k}`); });
  ORDER12.forEach(k => { if (!D.HOUR[k]) problems.push(`内环缺时辰 ${k}`); });
  ORDER8.forEach(k => { if (!Array.isArray(D.MAP[k])) problems.push(`MAP.${k} 缺失`); });
  // 多出来的键（写错名，比如 NN: 而不是 N:）
  Object.keys(D.DIR).forEach(k => { if (!ORDER8.includes(k)) problems.push(`DIR 里有非法键 "${k}"`); });
  Object.keys(D.HOUR).forEach(k => { if (!ORDER12.includes(k)) problems.push(`HOUR 里有非法键 "${k}"`); });
} else if (D.SECTORS) {
  if (!Array.isArray(D.SECTORS) || !D.SECTORS.length) problems.push('SECTORS 为空');
} else {
  problems.push('数据区里既没有 DIR/HOUR/MAP，也没有 SECTORS —— 拼进去的可能是空文件');
}

const rel = (p) => path.relative(process.cwd(), p) || p;
console.log(`模板  ${rel(tmplPath)}`);
console.log(`数据  ${rel(dataPath)}`);
console.log(`成品  ${rel(outPath)}  （${out.length} 字节）`);

if (problems.length) {
  console.log('');
  problems.forEach(p => console.log('  ✗ ' + p));
  die(`数据区有 ${problems.length} 处问题，先改数据文件再重拼`);
}
console.log('  ✓ 数据区键位齐全');
console.log(`  ✓ 起卦：${D.CHART && D.CHART.ben ? D.CHART.ben.name + (D.CHART.bian ? ' → ' + D.CHART.bian.name : '（六爻安静）') : '（未见 CHART.ben）'}`);

/* ---- 可选：跑自检 ---- */
if (opt.check) {
  const checker = path.join(HERE, 'check-panel.mjs');
  console.log('');
  console.log('=== 自检 ===');
  const r = spawnSync(process.execPath, [checker, outPath], { stdio: 'inherit' });
  process.exit(r.status === 0 ? 0 : 1);
}
