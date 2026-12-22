#!/usr/bin/env node
/**
 * check-panel.mjs —— 每日算卦圆盘自检器
 *
 * 用法：
 *   node <skill>/tools/check-panel.mjs <盘面.html>
 *
 * 自动识别三种盘型，各自逐项校验：
 *   「八扇区方位盘」 panel.html
 *   「十二扇区时辰盘」 shichen-panel.html
 *   「双环合盘」     dual-panel.html（外环 8 方位 ＋ 内环 12 时辰）
 *
 * 通用检查：
 *   1. 内联脚本语法
 *   2. 扇区数 / 键名 / mid 角
 *   3. label 行数与每行汉字数上限
 *   4. detail 必备字段、宜忌条数下限
 *   5. 几何：端点半径、角度跨度、相邻对齐、文字锚点半径
 *   6. 文字块「四角容身」——每行文字的四个角都必须落在扇区环带内、
 *      且不越出扇区的角度边界（这是最容易翻车的一项）
 *   7. 底部带（TIME / TASKS）字段与 key 有效性
 *   8. 双环专属：方位↔时辰映射、卦象爻画与动爻自洽、环线半径与 JS 常量一致
 *
 * 退出码 0 = 全过；1 = 有失败项；2 = 用法错误。
 */

import fs from 'node:fs';

const file = process.argv[2];
if (!file) {
  console.error('用法: node check-panel.mjs <盘面.html>');
  process.exit(2);
}

const html = fs.readFileSync(file, 'utf8');
const scripts = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]);
if (!scripts.length) { console.error('✗ 没找到内联 <script>'); process.exit(1); }

const problems = [];
const fail = (m) => problems.push(m);
const hubWorst = {};   /* 圆心容身的最坏角点，{桌面:{worst,tag,n}, 窄屏:{...}} */

/* ---------- 1. 语法 ---------- */
scripts.forEach((s, i) => {
  try { new Function(s); } catch (e) { fail(`内联脚本第 ${i + 1} 段语法错误：${e.message}`); }
});

/* ---------- 取数据（截到第一处 DOM 操作为止） ---------- */
const code = scripts[0];
const cutMarkers = ['/* ---- 标题 ---- */', 'document.getElementById(', 'renderOverview()', 'renderDetail('];
let cutAt = code.length;
for (const m of cutMarkers) {
  const at = code.indexOf(m);
  if (at > -1 && at < cutAt) cutAt = at;
}
let D = null;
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
      GEO: typeof GEO !== 'undefined' ? GEO : null,
      ORDER: typeof ORDER !== 'undefined' ? ORDER : null,
      ORDER8: typeof ORDER8 !== 'undefined' ? ORDER8 : null,
      ORDER12: typeof ORDER12 !== 'undefined' ? ORDER12 : null,
      RAINBOW: typeof RAINBOW !== 'undefined' ? RAINBOW : null,
      RING: typeof RING !== 'undefined' ? RING : null,
      pt: typeof pt !== 'undefined' ? pt : null,
      sectorPath: typeof sectorPath !== 'undefined' ? sectorPath : null,
      dirOfHour: typeof dirOfHour !== 'undefined' ? dirOfHour : null,
      HUBFIT: typeof HUBFIT !== 'undefined' ? HUBFIT : null,
      hubInk: typeof hubInk !== 'undefined' ? hubInk : null,
      hubTextW: typeof hubTextW !== 'undefined' ? hubTextW : null
    };`)();
} catch (e) {
  fail(`数据区求值失败：${e.message}`);
}
if (!D) { console.log(problems.map(p => '✗ ' + p).join('\n')); process.exit(1); }

/* ---------- 公共工具 ---------- */
const TONES = ['ok', 'good', 'warn', 'bad', 'gray'];
const ORDER8  = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'];
const ORDER12 = ['zi', 'chou', 'yin', 'mao', 'chen', 'si', 'wu', 'wei', 'shen', 'you', 'xu', 'hai'];
const MID8  = { E: 0, SE: 45, S: 90, SW: 135, W: 180, NW: 225, N: 270, NE: 315 };
const MID12 = { zi: 270, chou: 300, yin: 330, mao: 360, chen: 390, si: 420, wu: 450, wei: 480, shen: 510, you: 540, xu: 570, hai: 600 };
const ZH12  = { zi: '子', chou: '丑', yin: '寅', mao: '卯', chen: '辰', si: '巳', wu: '午', wei: '未', shen: '申', you: '酉', xu: '戌', hai: '亥' };

/* 汉字计数（剥离 ASCII、间隔号、连接号、空白后数长度） */
const hanzi = (s) => String(s).replace(/[a-zA-Z0-9·+\-—–\s]/g, '').length;

/* ---------- 四派各自结论（views） ----------
   设计意图：跨流派的判断本来就可能互相矛盾。这里不要求作者把结论磨平成一个，
   只要求「每一派都把自己的结论说出来」，并且在真正打架时把分歧显式标注出来。
     views: [{ s:'八字'|'紫微'|'奇门'|'六爻', st:'吉'|'中'|'凶'|'存疑', t:'该派自己的结论' }, ...]
     diff : 分歧说明（出现「吉」与「凶」对立时必填）
     agree: 四派同指（四派立场完全相同时必填）                                  */
const SCHOOLS = ['八字', '紫微', '奇门', '六爻'];
const STANCES = ['吉', '中', '凶', '存疑'];
function checkViews(d, tag, required) {
  const vs = d && d.views;
  if (!Array.isArray(vs) || !vs.length) {
    if (required !== false) fail(`${tag}: detail.views 缺失 —— 四派结论要逐派写出来，不许只留一句合并后的判语`);
    return;
  }
  if (vs.length < 3) fail(`${tag}: views 只有 ${vs.length} 条 < 3（至少写出三派各自的结论）`);
  const seen = new Set();
  vs.forEach((v, i) => {
    if (!v || typeof v !== 'object') { fail(`${tag}: views[${i}] 不是对象`); return; }
    if (!SCHOOLS.includes(v.s)) fail(`${tag}: views[${i}].s="${v && v.s}" 不是 八字/紫微/奇门/六爻`);
    else if (seen.has(v.s)) fail(`${tag}: views 里「${v.s}」重复出现（每派只留一条）`);
    else seen.add(v.s);
    if (!v.t || !String(v.t).trim()) fail(`${tag}: views[${i}]（${v.s}）的结论 t 是空的`);
    if (!STANCES.includes(v.st)) fail(`${tag}: views[${i}]（${v.s}）.st="${v && v.st}" 不是 吉/中/凶/存疑`);
  });
  const sts = vs.map(v => v && v.st).filter(s => STANCES.includes(s));
  const uniq = [...new Set(sts)];
  const clash = uniq.includes('吉') && uniq.includes('凶');
  if (clash && !(d.diff && String(d.diff).trim()))
    fail(`${tag}: 四派里同时有「吉」和「凶」（真打架），但 detail.diff 没写 —— 分歧必须标出来，不许悄悄抹平`);
  if (uniq.length === 1 && !(d.agree && String(d.agree).trim()))
    fail(`${tag}: 四派立场完全一致（都是「${uniq[0]}」），但没写 detail.agree（四派同指什么）`);
}


/* 文字宽度估算：1em 约等于一个汉字 */
function textW(s, fs) {
  let w = 0;
  for (const ch of String(s)) {
    const c = ch.codePointAt(0);
    if ((c >= 0x4e00 && c <= 0x9fff) || (c >= 0x3400 && c <= 0x4dbf) ||
        (c >= 0x3000 && c <= 0x303f) || (c >= 0xff00 && c <= 0xffef)) w += 1.0;
    else if (c === 0x00b7) w += 0.45;
    else if (c === 0x2013 || c === 0x2014) w += 0.5;
    else if (ch === ' ') w += 0.28;
    else if (/[0-9A-Za-z]/.test(ch)) w += 0.55;
    else w += 0.6;
  }
  return w * fs;
}

/* 文字块四角容身检查：四个角都要落在 [rIn, rOut] 半径内、且不越出 ±span/2 角边界 */
function cornerCheck(s, mid, span, labelR, rIn, rOut, fsArr, dyArr, cx, cy, tag) {
  s.label.forEach((L, i) => {
    const fs = fsArr[i], dy = dyArr[i], cap = fs * 0.5, half = textW(L, fs) / 2;
    const th = mid * Math.PI / 180;
    const ax = labelR * Math.cos(th), ay = labelR * Math.sin(th);
    for (const dx of [-half, half]) {
      for (const ddy of [dy - cap, dy + cap]) {
        const px = ax + dx, py = ay + ddy;
        const rho = Math.hypot(px, py);
        const ang = Math.atan2(py, px) * 180 / Math.PI;
        let d = ((ang - mid) % 360 + 360) % 360;
        if (d > 180) d -= 360;
        if (rho < rIn) fail(`${tag} 第${i + 1}行「${L}」角点半径 ${rho.toFixed(1)} < 内限 ${rIn}（文字会压出扇区内沿）`);
        if (rho > rOut) fail(`${tag} 第${i + 1}行「${L}」角点半径 ${rho.toFixed(1)} > 外限 ${rOut}（文字会越出扇区外沿）`);
        if (Math.abs(d) > span / 2 - 0.5) fail(`${tag} 第${i + 1}行「${L}」角点偏角 ${d.toFixed(1)}° 超出 ±${(span / 2 - 0.5).toFixed(1)}°（文字会切到隔壁扇区）`);
      }
    }
  });
}

/* 从 SVG 标记里读环线半径，和 JS 常量对齐 */
function svgRadii() {
  const set = new Set();
  for (const m of html.matchAll(/<circle[^>]*\br="([\d.]+)"[^>]*>/g)) set.add(Number(m[1]));
  return set;
}

/* 按 angle/R/r 反推路径端点半径 */
function pathEndRadii(pathStr, cx, cy) {
  const pts = [];
  const pre = pathStr.match(/M([\d.]+) ([\d.]+)/); if (pre) pts.push([+pre[1], +pre[2]]);
  for (const x of pathStr.matchAll(/L([\d.]+) ([\d.]+)/g)) pts.push([+x[1], +x[2]]);
  for (const x of pathStr.matchAll(/A[\d.]+ [\d.]+ 0 0 [01] ([\d.]+) ([\d.]+)/g)) pts.push([+x[1], +x[2]]);
  return pts.map(([x, y]) => Math.hypot(x - cx, y - cy));
}

/* ================================================================
   盘型 A：双环合盘
   ================================================================ */
function checkDual() {
  const { DIR, HOUR, MAP, TASKS, HUB, GEO, CHART } = D;
  if (!GEO.dir || !GEO.hour) { fail('GEO 里缺 dir / hour 环带定义'); return; }

  /* --- 几何常量 --- */
  const want = { cx: 450, cy: 450 };
  for (const [k, v] of Object.entries(want)) if (GEO[k] !== v) fail(`GEO.${k}=${GEO[k]} 应为 ${v}`);
  const wantDir  = { R: 420, r: 296, labelR: 356, span: 45, accentR: 414 };
  const wantHour = { R: 294, r: 194, labelR: 244, span: 30, accentR: 198 };
  for (const [k, v] of Object.entries(wantDir))  if (GEO.dir[k]  !== v) fail(`GEO.dir.${k}=${GEO.dir[k]} 应为 ${v}`);
  for (const [k, v] of Object.entries(wantHour)) if (GEO.hour[k] !== v) fail(`GEO.hour.${k}=${GEO.hour[k]} 应为 ${v}`);
  if (GEO.hub !== 186) fail(`GEO.hub=${GEO.hub} 应为 186`);
  if (GEO.dir.r < GEO.hour.R) fail('外环内半径小于内环外半径，两环会叠在一起');

  /* --- 环线半径与 JS 常量一致 --- */
  const radii = svgRadii();
  [GEO.dir.R, GEO.dir.r, GEO.hour.R, GEO.hour.r, GEO.hub].forEach(r => {
    if (!radii.has(r)) fail(`SVG 里找不到 r=${r} 的环线/圆（应与 GEO 常量一致）`);
  });

  /* --- 外环 8 格 --- */
  ORDER8.forEach(k => {
    const s = DIR[k];
    if (!s) { fail(`外环缺方位 ${k}`); return; }
    if (s.mid !== MID8[k]) fail(`外环 ${k}: mid=${s.mid} 应为 ${MID8[k]}`);
    if (!TONES.includes(s.tone)) fail(`外环 ${k}: tone "${s.tone}" 非法`);
    if (!Array.isArray(s.label) || s.label.length !== 4) fail(`外环 ${k}: label 应为 4 行`);
    else s.label.forEach((L, i) => {
      if (hanzi(L) > 7) fail(`外环 ${k}: label${i + 1} 汉字 ${hanzi(L)} 个 > 上限 7（"${L}"）`);
    });
    const d = s.detail || {};
    ['name', 'meta', 'tag', 'verdict', 'good', 'bad', 'time', 'place', 'warn', 'evi']
      .forEach(f => { if (!d[f]) fail(`外环 ${k}: detail.${f} 缺失`); });
    const strong = ['ok', 'good', 'warn'].includes(s.tone);
    if (Array.isArray(d.good) && d.good.length < (strong ? 4 : 1)) fail(`外环 ${k}: 适宜 ${d.good.length} 条 < 下限 ${strong ? 4 : 1}`);
    if (Array.isArray(d.bad) && d.bad.length < 2) fail(`外环 ${k}: 不适宜 ${d.bad.length} 条 < 下限 2`);
    if (!Array.isArray(d.evi) || d.evi.length < 2) fail(`外环 ${k}: 命理依据不足 2 条`);
    checkViews(d, `外环 ${k}`);
    if (s.label) cornerCheck(s, s.mid, GEO.dir.span, GEO.dir.labelR, GEO.dir.r + 2, GEO.dir.accentR - 2,
      [13.5, 12, 12, 11.5], [-23, -8, 8, 23], GEO.cx, GEO.cy, `外环 ${k}`);
  });

  /* --- 内环 12 格 --- */
  ORDER12.forEach(k => {
    const s = HOUR[k];
    if (!s) { fail(`内环缺时辰 ${k}`); return; }
    if (s.mid !== MID12[k]) fail(`内环 ${k}: mid=${s.mid} 应为 ${MID12[k]}`);
    if (!TONES.includes(s.tone)) fail(`内环 ${k}: tone "${s.tone}" 非法`);
    if (!Array.isArray(s.label) || s.label.length !== 3) fail(`内环 ${k}: label 应为 3 行`);
    else s.label.forEach((L, i) => {
      if (hanzi(L) > 7) fail(`内环 ${k}: label${i + 1} 汉字 ${hanzi(L)} 个 > 上限 7（"${L}"）`);
    });
    const d = s.detail || {};
    ['name', 'meta', 'tag', 'verdict', 'good', 'bad', 'nature', 'warn', 'evi']
      .forEach(f => { if (!d[f]) fail(`内环 ${k}: detail.${f} 缺失`); });
    const strong = ['ok', 'good', 'warn'].includes(s.tone);
    if (Array.isArray(d.good) && d.good.length < (strong ? 3 : 1)) fail(`内环 ${k}: 适宜 ${d.good.length} 条 < 下限 ${strong ? 3 : 1}`);
    if (Array.isArray(d.bad) && d.bad.length < 2) fail(`内环 ${k}: 不适宜 ${d.bad.length} 条 < 下限 2`);
    if (!Array.isArray(d.evi) || d.evi.length < 2) fail(`内环 ${k}: 命理依据不足 2 条`);
    checkViews(d, `内环 ${k}`);
    if (s.label) cornerCheck(s, s.mid, GEO.hour.span, GEO.hour.labelR, GEO.hour.accentR + 2, GEO.hour.R - 2,
      [12, 11, 11], [-16, 0, 16], GEO.cx, GEO.cy, `内环 ${k}`);
  });

  /* --- 扇区路径：端点半径 + 相邻首尾相接 --- */
  if (D.sectorPath) {
    ORDER8.forEach(k => {
      if (!DIR[k]) return;   // 缺键已在上面报过，这里跳过，别让整个自检崩掉
      const rrs = pathEndRadii(D.sectorPath(DIR[k].mid, GEO.dir.span, GEO.dir.R, GEO.dir.r), GEO.cx, GEO.cy);
      rrs.forEach(r => {
        if (Math.min(Math.abs(r - GEO.dir.R), Math.abs(r - GEO.dir.r)) > 0.6)
          fail(`外环 ${k}: 路径端点半径 ${r.toFixed(1)} 不在 ${GEO.dir.R}/${GEO.dir.r} 上`);
      });
    });
    ORDER12.forEach(k => {
      if (!HOUR[k]) return;
      const rrs = pathEndRadii(D.sectorPath(HOUR[k].mid, GEO.hour.span, GEO.hour.R, GEO.hour.r), GEO.cx, GEO.cy);
      rrs.forEach(r => {
        if (Math.min(Math.abs(r - GEO.hour.R), Math.abs(r - GEO.hour.r)) > 0.6)
          fail(`内环 ${k}: 路径端点半径 ${r.toFixed(1)} 不在 ${GEO.hour.R}/${GEO.hour.r} 上`);
      });
    });
  } else fail('取不到 sectorPath，无法校验扇区路径');

  /* --- 方位 ↔ 时辰 映射 --- */
  const seen = new Set();
  ORDER8.forEach(k => {
    if (!Array.isArray(MAP[k])) { fail(`MAP.${k} 缺失或不是数组`); return; }
    MAP[k].forEach(hk => {
      if (!HOUR[hk]) fail(`MAP.${k} 里的 "${hk}" 不是 HOUR 的键`);
      if (seen.has(hk)) fail(`时辰 "${hk}" 在 MAP 里出现了两次`);
      seen.add(hk);
    });
  });
  ORDER12.forEach(hk => { if (!seen.has(hk)) fail(`时辰 "${hk}" 没被任何方位收纳`); });
  if (D.dirOfHour) {
    ORDER12.forEach(hk => {
      const got = D.dirOfHour(hk), want2 = ORDER8.find(k => (MAP[k] || []).includes(hk));
      if (got !== want2) fail(`时辰 ${ZH12[hk]} 归属算出来是 ${got}，MAP 里写的是 ${want2}`);
    });
  }

  /* --- 底部三合一表 --- */
  if (!Array.isArray(TASKS) || TASKS.length < 3) fail('TASKS 不足 3 条');
  else TASKS.forEach((t, i) => {
    ['name', 'dir', 'slot', 'tone'].forEach(f => { if (!t[f]) fail(`TASKS[${i}]: 缺 ${f}`); });
    if (!DIR[t.dir]) fail(`TASKS[${i}]: dir "${t.dir}" 不在 DIR 里`);
    if (!Array.isArray(t.hours) || !t.hours.length) fail(`TASKS[${i}]: hours 空`);
    else t.hours.forEach(hk => { if (!HOUR[hk]) fail(`TASKS[${i}]: hours 里的 "${hk}" 不在 HOUR 里`); });
    if (!TONES.includes(t.tone)) fail(`TASKS[${i}]: tone "${t.tone}" 非法`);
  });

  /* --- 圆心：总纲 + 卦象 --- */
  if (!HUB || !HUB.detail) fail('缺 HUB（圆心总纲）');
  if (HUB && HUB.detail) checkViews(HUB.detail, '圆心总纲');
  if (!CHART.ben) fail('CHART.ben（本卦）缺失');
  // CHART.bian 可以为空 —— 那就是静卦（六爻安静，无动爻），圆心只画本卦
  const hxList = CHART.bian ? [['ben', CHART.ben], ['bian', CHART.bian]] : [['ben', CHART.ben]];
  for (const [key, hx] of hxList) {
    if (!hx.name) fail(`CHART.${key}.name 缺失`);
    if (!/^[01]{6}$/.test(hx.lines || '')) fail(`CHART.${key}.lines 必须是 6 位 0/1（从初爻到上爻）`);
    if (!Array.isArray(hx.dyn)) fail(`CHART.${key}.dyn 必须是数组`);
    else hx.dyn.forEach(i => { if (!(i >= 0 && i <= 5)) fail(`CHART.${key}.dyn 里的 ${i} 不是 0..5 的爻位`); });
  }
  if (CHART.ben && CHART.bian && /^[01]{6}$/.test(CHART.ben.lines) && /^[01]{6}$/.test(CHART.bian.lines)) {
    const diff = [];
    for (let i = 0; i < 6; i++) if (CHART.ben.lines[i] !== CHART.bian.lines[i]) diff.push(i);
    const dyn = [...(CHART.ben.dyn || [])].sort((a, b) => a - b);
    if (JSON.stringify(diff) !== JSON.stringify(dyn))
      fail(`本卦↔变卦 实际爻变在 [${diff}]，但 dyn 写的是 [${dyn}] —— 对不上`);
  } else if (CHART.ben && !CHART.bian) {
    if ((CHART.ben.dyn || []).length)
      fail(`没有 CHART.bian（按静卦处理），但 CHART.ben.dyn 写了 [${CHART.ben.dyn}] —— 静卦应无动爻，请把 dyn 清空`);
  }

  /* --- 圆心容身：窄屏 / 桌面两套 profile 都要验 ---
     圆心不会被裁掉，写超了就直接盖到内环时辰那圈字上（2026-09-11 窄屏就这么坏的）。
     两套 profile 的每一个墨迹矩形，四角都得落在 r ≤ HUBFIT.safe 内；
     同时两列六爻不许互相重叠。                                            */
  if (D.hubInk && D.HUBFIT) {
    const safe = D.HUBFIT.safe;
    if (!(safe > 0 && safe <= GEO.hub)) fail(`HUBFIT.safe=${safe} 必须 >0 且 ≤ GEO.hub(${GEO.hub})`);
    [['桌面', false], ['窄屏', true]].forEach(([tag, short]) => {
      let boxes;
      try { boxes = D.hubInk(short); } catch (e) { fail(`圆心排版(${tag}) 算不出来：${e.message}`); return; }
      if (!boxes || !boxes.length) { fail(`圆心排版(${tag}) 空——hubLayout 没吐出任何墨迹`); return; }
      let worst = 0, worstTag = '';
      for (const b of boxes) {
        for (const px of [b.x, b.x + b.w]) {
          for (const py of [b.y, b.y + b.h]) {
            const rho = Math.hypot(px - GEO.cx, py - GEO.cy);
            if (rho > worst) { worst = rho; worstTag = b.tag; }
            if (rho > safe)
              fail(`圆心(${tag})「${b.tag}」角点半径 ${rho.toFixed(1)} > ${safe}（会压到内环时辰那圈）`);
          }
        }
      }
      const F = D.HUBFIT[short ? 'narrow' : 'wide'];
      if (F && F.colX && CHART.bian) {
        const gap = (F.colX[1] - F.hexW / 2) - (F.colX[0] + F.hexW / 2);
        if (gap <= 8) fail(`圆心(${tag}) 两列六爻间隔只有 ${gap.toFixed(1)}，会糊在一起`);
      }
      hubWorst[tag] = { worst: worst, tag: worstTag, n: boxes.length };
    });
  }

  /* --- 报告 --- */
  const radiiLine = `外环 r ${GEO.dir.r}–${GEO.dir.R}（锚 ${GEO.dir.labelR}）　内环 r ${GEO.hour.r}–${GEO.hour.R}（锚 ${GEO.hour.labelR}）　圆心 r ${GEO.hub}`;
  const hubLine = Object.keys(hubWorst).length
    ? Object.entries(hubWorst).map(([k, v]) =>
        `${k}最坏角点 r ${v.worst.toFixed(1)}／${D.HUBFIT.safe}（${v.n} 块，最靠外的是「${v.tag}」）`).join('　')
    : null;
  const mapLine = ORDER8.map(k => `${k}:[${(MAP[k] || []).join(',')}]`).join(' ');
  const distrib = ORDER8.map(k => `${k}=${DIR[k] ? DIR[k].tone : '?'}`).join(' ') +
    '\n' + ' '.repeat('配色分布：'.length) + ORDER12.map(k => `${ZH12[k]}=${HOUR[k] ? HOUR[k].tone : '?'}`).join(' ');

  console.log('盘型：双环合盘（外环 8 方位 ＋ 内环 12 时辰）');
  console.log(`文件：${file}`);
  console.log(`几何：${radiiLine}`);
  if (hubLine) console.log(`圆心：${hubLine}`);
  console.log(`映射：${mapLine}`);
  console.log(`配色分布：${distrib}`);
  if (CHART.ben) {
    const dyn = (CHART.ben.dyn || []).map(i => i + 1).sort((a, b) => a - b);
    console.log(`卦象：${CHART.ben.name}${CHART.bian ? ' → ' + CHART.bian.name : '（六爻安静 · 无变卦）'}` +
      `　动爻：${dyn.length ? dyn.join('、') + ' 爻' : '无'}`);
  }
  console.log('---');
  problems.forEach(p => console.log('✗ ' + p));
  console.log(problems.length
    ? `\nFAIL：${problems.length} 项`
    : `\nPASS：全部检查通过（含 ${ORDER8.length * 4 + ORDER12.length * 3} 行环内文字的角点容身校验` +
      (hubWorst['桌面'] ? `、圆心 桌面 ${hubWorst['桌面'].n} 块 / 窄屏 ${hubWorst['窄屏'] ? hubWorst['窄屏'].n : '-'} 块的圆心容身校验` : '') + '）');
  process.exit(problems.length ? 1 : 0);
}

/* ================================================================
   盘型 B/C：单环（8 方位 或 12 时辰）
   ================================================================ */
function checkSingle() {
  const { SECTORS } = D;
  if (!SECTORS) { fail('没取到 SECTORS 数据'); return; }
  const is8 = !!(D.GEO && D.GEO.order);
  const is12 = !is8 && Array.isArray(D.ORDER) && D.ORDER.length === 12;
  const mode = is8 ? 8 : (is12 ? 12 : 0);
  if (!mode) { fail('识别不出盘型：既没有 GEO.order(8)，也没有 ORDER(12)'); return; }

  const ORDER = is8 ? D.GEO.order : D.ORDER;
  const expect = mode === 8 ? ORDER8 : ORDER12;

  expect.forEach((k, i) => {
    const s = SECTORS[k];
    if (!s) { fail(`缺扇区 ${k}`); return; }
    const wantLines = mode === 8 ? 4 : 3;
    const maxChars  = mode === 8 ? 9 : 7;
    if (!Array.isArray(s.label) || s.label.length !== wantLines) {
      fail(`${k}: label 应为 ${wantLines} 行，实际 ${s.label ? s.label.length : 0}`);
    } else {
      s.label.forEach((L, li) => {
        if (hanzi(L) > maxChars) fail(`${k}: label${li + 1} 汉字 ${hanzi(L)} 个 > 上限 ${maxChars}（"${L}"）`);
      });
    }
    if (!TONES.includes(s.tone)) fail(`${k}: tone "${s.tone}" 不是 ok/good/warn/bad/gray`);
    if (mode === 12 && s.mid !== MID12[k]) fail(`${k}: mid=${s.mid} 应为 ${MID12[k]}`);
    const d = s.detail || {};
    const base = mode === 8
      ? ['name', 'meta', 'tag', 'verdict', 'good', 'bad', 'warn', 'evi']
      : ['name', 'meta', 'tag', 'verdict', 'good', 'bad', 'nature', 'warn', 'evi'];
    base.forEach(f => { if (!d[f]) fail(`${k}: detail.${f} 缺失`); });
    const strong = ['ok', 'good', 'warn'].includes(s.tone);
    const minGood = mode === 8 ? (strong ? 4 : 1) : (strong ? 3 : 1);
    if (Array.isArray(d.good) && d.good.length < minGood) fail(`${k}: 适宜 ${d.good.length} 条 < 下限 ${minGood}`);
    if (Array.isArray(d.bad) && d.bad.length < 2) fail(`${k}: 不适宜 ${d.bad.length} 条 < 下限 2`);
    if (!Array.isArray(d.evi) || d.evi.length < 2) fail(`${k}: 命理依据 ${d.evi ? d.evi.length : 0} 条 < 下限 2`);
    checkViews(d, `${k}`, false);
  });

  if (mode === 8) {
    const { cx, cy, R, r } = { cx: 340, cy: 400, R: 232, r: 88 };
    const pt = (deg, rad) => [cx + rad * Math.cos(deg * Math.PI / 180), cy + rad * Math.sin(deg * Math.PI / 180)];
    ORDER8.forEach(k => {
      const a = D.GEO.anchors[k];
      if (!a) { fail(`缺锚点 ${k}`); return; }
      const e = pt(MID8[k], 168);
      const err = Math.hypot(a[0] - e[0], a[1] - e[1]);
      if (err > 0.5) fail(`${k}: 文字锚点偏差 ${err.toFixed(2)}px（应在 mid 角半径 168）`);
      const d = D.GEO.paths[k];
      if (!d) { fail(`缺扇区路径 ${k}`); return; }
      pathEndRadii(d, cx, cy).forEach(rad => {
        if (Math.min(Math.abs(rad - R), Math.abs(rad - r)) > 0.6)
          fail(`${k}: 路径端点半径 ${rad.toFixed(1)} 不在 ${R}/${r} 上`);
      });
      cornerCheck(SECTORS[k], MID8[k], 45, 168, r + 2, R, [13, 11.5, 11.5, 11.5], [-25, -8, 9, 26], cx, cy, `扇区 ${k}`);
    });
  } else {
    const { cx, cy, R, r, labelR, span, gap } = D.GEO || {};
    [['cx', cx, 340], ['cy', cy, 400], ['R', R, 232], ['r', r, 88], ['labelR', labelR, 172], ['span', span, 30], ['gap', gap, 15]]
      .forEach(([n, v, w]) => { if (v !== w) fail(`GEO.${n}=${v} 应为 ${w}`); });
    const pt = (deg, rad) => [cx + rad * Math.cos(deg * Math.PI / 180), cy + rad * Math.sin(deg * Math.PI / 180)];
    ORDER12.forEach(k => {
      const s = SECTORS[k];
      const a = pt(s.mid - gap, R), b = pt(s.mid + gap, R);
      const i1 = pt(s.mid - gap, r), i2 = pt(s.mid + gap, r);
      [[a, R], [b, R], [i1, r], [i2, r]].forEach(([p, exp]) => {
        const rad = Math.hypot(p[0] - cx, p[1] - cy);
        if (Math.abs(rad - exp) > 0.6) fail(`${k}: 端点半径 ${rad.toFixed(1)} ≠ ${exp}`);
      });
      const prev = ORDER12[(ORDER12.indexOf(k) - 1 + 12) % 12];
      if (prev && SECTORS[prev]) {
        const prevEndN = (((SECTORS[prev].mid + gap) % 360) + 360) % 360;
        const thisStart = (((s.mid - gap) % 360) + 360) % 360;
        if (Math.abs(thisStart - prevEndN) > 1e-6)
          fail(`${k}: 起始角 ${thisStart}° 与上一格(${prev})终点角 ${prevEndN}° 不接`);
      }
      const anc = pt(s.mid, labelR);
      if (Math.abs(Math.hypot(anc[0] - cx, anc[1] - cy) - labelR) > 0.4)
        fail(`${k}: 文字锚点不在半径 ${labelR}`);
      cornerCheck(s, s.mid, 30, labelR, r + 2, R, [12.5, 11, 11], [-19, 0, 19], cx, cy, `时辰 ${k}`);
    });
  }

  if (mode === 8) {
    if (!Array.isArray(D.TIME) || D.TIME.length < 3) fail('TIME 时辰带不足 3 格');
    else D.TIME.forEach((t, i) => {
      ['key', 'time', 'word', 'tone', 'take'].forEach(f => { if (!t[f]) fail(`TIME[${i}]: 缺 ${f}`); });
      if (!TONES.includes(t.tone)) fail(`TIME[${i}]: tone "${t.tone}" 非法`);
    });
    if (!D.HUB || !D.HUB.detail) fail('缺 HUB（圆心总纲）');
  } else {
    if (!Array.isArray(D.TASKS) || D.TASKS.length < 3) fail('TASKS 择时表不足 3 条');
    else D.TASKS.forEach((t, i) => {
      ['name', 'slot', 'key', 'tone'].forEach(f => { if (!t[f]) fail(`TASKS[${i}]: 缺 ${f}`); });
      if (!SECTORS[t.key]) fail(`TASKS[${i}]: key "${t.key}" 不在 SECTORS 里`);
      if (!TONES.includes(t.tone)) fail(`TASKS[${i}]: tone "${t.tone}" 非法`);
    });
  }

  /* --- 圆心容身（单环盘圆心只有 r=88，判语一长就盖到扇区文字上） --- */
  if (D.hubInk && D.HUBFIT) {
    const safe = D.HUBFIT.safe, hcx = D.HUBFIT.cx, hcy = D.HUBFIT.cy;
    let boxes = null;
    try { boxes = D.hubInk(); } catch (e) { fail(`圆心排版算不出来：${e.message}`); }
    if (boxes) {
      let worst = 0, worstTag = '';
      for (const b of boxes) {
        for (const px of [b.x, b.x + b.w]) {
          for (const py of [b.y, b.y + b.h]) {
            const rho = Math.hypot(px - hcx, py - hcy);
            if (rho > worst) { worst = rho; worstTag = b.tag; }
            if (rho > safe) fail(`圆心「${b.tag}」角点半径 ${rho.toFixed(1)} > ${safe}（会压到扇区文字）`);
          }
        }
      }
      hubWorst['单环'] = { worst: worst, tag: worstTag, n: boxes.length };
    }
    if (safe > 88) fail(`HUBFIT.safe=${safe} 超过圆心内半径 88`);
  }

  const label = mode === 8 ? '八扇区方位盘' : '十二扇区时辰盘';
  const toneDist = expect.map(k => `${mode === 12 ? ZH12[k] : k}=${SECTORS[k] ? SECTORS[k].tone : '?'}`).join(' ');
  const hubLine = hubWorst['单环']
    ? `圆心最坏角点 r ${hubWorst['单环'].worst.toFixed(1)}／${D.HUBFIT.safe}（${hubWorst['单环'].n} 行，最靠外的是「${hubWorst['单环'].tag}」）`
    : '';
  console.log(`盘型：${label}（${expect.length} 扇区）`);
  console.log(`文件：${file}`);
  console.log(`配色分布：${toneDist}`);
  if (hubLine) console.log(hubLine);
  console.log('---');
  problems.forEach(p => console.log('✗ ' + p));
  console.log(problems.length ? `\nFAIL：${problems.length} 项`
    : '\nPASS：全部检查通过' + (hubWorst['单环']
        ? `（含 ${expect.length} 个扇区的文字角点容身、圆心 ${hubWorst['单环'].n} 行的圆心容身校验）` : ''));
  process.exit(problems.length ? 1 : 0);
}

/* ---------- 分派 ---------- */
if (D && D.DIR && D.HOUR && D.MAP) checkDual();
else checkSingle();
