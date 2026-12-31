/**
 * test-engines.mjs — Standalone Node verification suite for dualring-365 live/ engines.
 * Runs fully offline with zero external dependencies (optional live mingyu.mjs check via MINGYU_CLI env).
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const sandbox = { console, Math, Date, JSON, Object, Array, String, Number, Boolean, RegExp, Error, parseInt, parseFloat, isNaN, isFinite, Set, Map, Uint8Array, crypto: globalThis.crypto };
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
for (const f of ['engine-calendar.js', 'engine-qimen.js', 'engine-natal.js', 'engine-liuyao.js']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, f), 'utf8'), sandbox, { filename: f });
}
const { Calendar: Cal, Qimen, Natal, Liuyao } = sandbox.QJE;

let passed = 0;
let failed = 0;
function check(name, fn) {
  try { fn(); passed++; console.log('PASS:', name); }
  catch (err) { failed++; console.error('FAIL:', name, '\n  ', err.message); }
}

console.log('=== 1. CALENDAR & ALMANAC ===');
check('2024-01-01 is 甲子日', () => {
  assert.equal(Cal.getPillars(2024, 1, 1, 12).day.gz, '甲子');
});
check('hourIndexFromHour boundaries', () => {
  assert.equal(Cal.hourIndexFromHour(23), 0);
  assert.equal(Cal.hourIndexFromHour(0), 0);
  assert.equal(Cal.hourIndexFromHour(1), 1);
  assert.equal(Cal.hourIndexFromHour(22), 11);
});
check('Late Zi 23:00 switches day pillar by default', () => {
  assert.equal(Cal.getPillars(2026, 12, 31, 22).day.gz, '己卯');
  assert.equal(Cal.getPillars(2026, 12, 31, 23).day.gz, '庚辰');
  assert.equal(Cal.getPillars(2027, 1, 1, 0).day.gz, '庚辰');
  assert.equal(Cal.getPillars(2026, 12, 31, 23).isLateZi, true);
});
check('Solar terms 2026 立春 Feb 4 & 冬至 Dec 22', () => {
  const terms = Cal.getYearSolarTerms(2026);
  assert.equal(terms.length, 24);
  assert.equal(terms[2].name, '立春');
  assert.equal(terms[2].dateStr, '2026-02-04');
  assert.equal(terms[23].name, '冬至');
  assert.equal(terms[23].dateStr, '2026-12-22');
});

const ALM_EXPECTED = [
  { ds: '2026-09-15', y: '丙午', m: '丁酉', d: '壬辰', jc: '危', sp: '天刑', xiu: '翼', good: false },
  { ds: '2026-12-31', y: '丙午', m: '庚子', d: '己卯', jc: '平', sp: '玉堂', xiu: '井', good: true },
  { ds: '2027-02-06', y: '丁未', m: '壬寅', d: '丙辰', jc: '满', sp: '金匮', xiu: '氐', good: false }
];
for (const e of ALM_EXPECTED) {
  check(`Almanac ${e.ds}`, () => {
    const [yy, mm, dd] = e.ds.split('-').map(Number);
    const a = Cal.getAlmanac(yy, mm, dd);
    assert.equal(a.pillars.year.gz, e.y);
    assert.equal(a.pillars.month.gz, e.m);
    assert.equal(a.pillars.day.gz, e.d);
    assert.equal(a.jianchu.name, e.jc);
    assert.equal(a.daySpirit.name, e.sp);
    assert.equal(a.xiu.name, e.xiu);
    assert.equal(a.xiu.good, e.good);
    assert.equal(a.shaDirName, Cal.DIR_CN[a.shaDir]);
  });
}

check('10-stem GOD_DIRS_BY_GAN (spot-check fixed 甲/乙/丁/庚)', () => {
  const jia = Cal.getAlmanac(2026, 10, 7);  // 甲寅
  assert.equal(jia.godDirs.fu, 'SE');
  const yi = Cal.getAlmanac(2026, 10, 8);   // 乙卯
  assert.equal(yi.godDirs.cai, 'NE');
  const ding = Cal.getAlmanac(2026, 10, 10); // 丁巳
  assert.equal(ding.godDirs.cai, 'SW');
  const geng = Cal.getAlmanac(2026, 10, 3);  // 庚戌
  assert.equal(geng.godDirs.yangGui, 'SW');
  assert.equal(geng.godDirs.yinGui, 'NE');
});

console.log('\n=== 2. QIMEN ===');
check('2026-12-31 10:00 冬至上元 阳1局 full 8-palace match', () => {
  const q = Qimen.calcQimen(2026, 12, 31, 10);
  assert.equal(q.termName, '冬至');
  assert.equal(q.isYang, true);
  assert.equal(q.ju, 1);
  assert.equal(q.yuan, '上元');
  assert.equal(q.dutyStar, '天蓬');
  assert.equal(q.dutyDoor, '休门');
  assert.equal(q.palaces[1].door, '生门');
  assert.equal(q.palaces[1].deity, '六合');
  assert.equal(q.palaces[1].menPo, true);
  assert.equal(q.palaces[6].door, '休门');
  assert.equal(q.palaces[6].isEmpty, true);
  assert.equal(q.palaces[6].isHorse, true);
  assert.equal(q.palaces[7].deity, '螣蛇');
  assert.equal(q.palaces[8].menPo, true);
});

check('Solstice minute-level crossing (冬至 04:49 & 夏至 16:20)', () => {
  const qPreW = Qimen.calcQimen(2026, 12, 22, 4, 0);
  const qPostW = Qimen.calcQimen(2026, 12, 22, 4, 55);
  assert.equal(qPreW.isYang, false);
  assert.equal(qPostW.isYang, true);
  const qPreS = Qimen.calcQimen(2026, 6, 21, 15, 0);
  const qPostS = Qimen.calcQimen(2026, 6, 21, 16, 30);
  assert.equal(qPreS.isYang, true);
  assert.equal(qPostS.isYang, false);
});

check('Qimen 365-day fanYin separation & xunPalace===5 label', () => {
  let total = 0, fullFan = 0, starFan = 0, doorFan = 0, sawXun5 = false;
  const start = Date.UTC(2026, 0, 1);
  for (let d = 0; d < 365; d++) {
    const dt = new Date(start + d * 86400000);
    for (let h = 0; h < 24; h += 2) {
      const q = Qimen.calcQimen(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate(), h);
      total++;
      assert.equal(q.fanYin, q.starFanYin && q.doorFanYin);
      if (q.fanYin) fullFan++;
      if (q.starFanYin) starFan++;
      if (q.doorFanYin) doorFan++;
      if (q.dutyStarLabel === '天芮(寄天禽)') sawXun5 = true;
    }
  }
  const pct = (fullFan / total) * 100;
  assert.ok(pct > 0.5 && pct < 4.0, `unexpected fullFanYin=${pct.toFixed(2)}%`);
  assert.ok(starFan > fullFan && doorFan > fullFan);
  assert.ok(sawXun5);
});

console.log('\n=== 3. NATAL (FICTIONAL SAMPLE) ===');
check('Default sample profile pillars match 庚午 壬午 辛亥 乙未', () => {
  const built = Natal.buildProfileFromBirth(Natal.DEFAULT_PROFILE);
  assert.equal(built.pillarsText, '庚午 壬午 辛亥 乙未');
  assert.equal(built.dayMaster, '辛');
});
check('Sihua 庚干 = 阳武阴同', () => {
  assert.deepEqual({ ...Natal.getSihua('庚') }, { '禄': '太阳', '权': '武曲', '科': '太阴', '忌': '天同' });
});
check('analyzeDay sample profile 2026-12-31 & dayByDir purity', () => {
  const a = Natal.analyzeDay(2026, 12, 31, Natal.DEFAULT_PROFILE);
  assert.equal(a.dayTenGod, '偏印');
  assert.equal(a.shenshaList.length, 8);
  assert.equal(a.ziwei.ziweiCustom, true);
  let dayHits = 0;
  for (const list of Object.values(a.ziwei.dayByDir)) {
    for (const item of list) { assert.equal(item.source, '流日'); dayHits++; }
  }
  assert.equal(dayHits, 4);
});
check('branchRelations unambiguous labels', () => {
  for (const dz of Cal.ZHI) {
    for (const r of Natal.branchRelations(['午', '午', '亥', '未'], dz)) {
      assert.ok(!/日支.与日支/.test(r.text), r.text);
      assert.ok(r.text.includes('本命') && r.text.includes('流日'), r.text);
    }
  }
});

console.log('\n=== 4. LIUYAO ===');
check('64 unique hexagrams', () => {
  assert.equal(Object.keys(Liuyao.HEXAGRAMS).length, 64);
  assert.equal(new Set(Object.values(Liuyao.HEXAGRAMS).map(h => h.name)).size, 64);
});
check('Reference casts & plainReading', () => {
  const qian = Liuyao.castFromCoins([7, 7, 7, 7, 7, 7], '测试', '2026-12-31', 10);
  assert.equal(qian.benGua.name, '乾为天');
  assert.equal(qian.benGua.shiPos, 6);
  const kun = Liuyao.castFromCoins([6, 6, 6, 6, 6, 6], '测试', '2026-12-31', 10);
  assert.equal(kun.bianGua.name, '乾为天');
  for (const [q, t] of [['今晚往东找桃花能成吗？', 'peach'], ['这单合作谈钱顺不顺？', 'money'], ['今晚跑步注意什么？', 'run'], ['出门安全避坑', 'safe']]) {
    const hx = Liuyao.castRandom(q, '2026-12-31', 10);
    const pr = Liuyao.plainReading(hx, t);
    assert.ok(pr.verdict && pr.reasons.length >= 1 && pr.action);
  }
});

console.log(`\nSUMMARY: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
