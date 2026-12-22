#!/usr/bin/env node
/* ============================================================================
   run-lock.cjs —— 「每日算卦」并发保护：同一天只允许一路在跑

   为什么需要（2026-09-12 实测）：
     这条产线挂了 1 条主任务 + 4 条兜底补跑（08/09/10/11 点）。机器睡眠后错过的
     定时任务会在唤醒时集中补跑，于是同一天可能出现好几路同时干同一件事：
     各自排盘、各自写同一个 <日期>-data.js、各自拼同一个成品 —— 写盘互相覆盖，
     结果就是「数据文件一半是旧的、一半是新的」这种残缺状态（当天实测丢了 11 处修正）。

   ⚠ 2026-09-13 修掉一个致命缺陷（原先的锁等于没锁）：
     原实现把 `process.pid`（也就是 run-lock.cjs 自己那个 node 进程）写进锁文件。
     可 acquire 命令一执行完，那个 node 进程立刻就退出了 —— 于是下一次任何人
     acquire 都会看到「持有进程已不存在」，判成残留锁**自动接管**。
     实测：连续两次 acquire 全部返回 0，互斥完全失效。
     现在改为：只有调用方显式传 `--pid`（且该 pid 真实存活）时才做孤儿判定；
     不传就只认 TTL。会话场景（跨步骤调用，pid 每步都变）走后者。

   约定：每一次「完整跑」在开工前先抢锁，收尾时放锁。
     node run-lock.cjs acquire 2026-09-12     # 抢到 → 退出码 0；被占 → 退出码 1（此时直接结束，什么也别做）
     node run-lock.cjs release 2026-09-12     # 收尾放锁
     node run-lock.cjs status  2026-09-12     # 看看谁在跑

   锁文件默认落在 <cwd>/.locks/<日期>.lock，超过 STALE_MIN 分钟视为死锁（可用 --force 强抢）。
   STALE_MIN 默认 45 分钟：比一轮完整流程长，又短于两条兜底之间的 1 小时间隔 ——
   就算某一路崩溃没放锁，下一小时那一路也能自动接上，不会永久堵死。
   ============================================================================ */
'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');

const DEFAULT_STALE_MIN = 45;
const args = process.argv.slice(2);
const cmd = args[0];
const date = (args.find(a => /^\d{4}-\d{2}-\d{2}$/.test(a)) || '');
const force = args.includes('--force');
function optInt(key) {
  const i = args.indexOf('--' + key);
  return i >= 0 && args[i + 1] ? parseInt(args[i + 1], 10) : 0;
}
const dirArg = args.indexOf('--dir');
const dir = path.join(dirArg >= 0 ? args[dirArg + 1] : process.cwd(), '.locks');
/* 不传 --pid 时 pid 记 0 —— 表示「调用方没登记存活凭证」，此时只按 TTL 判死活 */
const pid = optInt('pid');
const STALE_MIN = optInt('ttl') || DEFAULT_STALE_MIN;

if (!cmd || !date) {
  console.error('用法：node run-lock.cjs acquire|release|status YYYY-MM-DD [--pid N] [--ttl 分钟] [--force] [--dir <工作目录>]');
  process.exit(2);
}
fs.mkdirSync(dir, { recursive: true });
const lock = path.join(dir, date + '.lock');

function readLock() {
  try { return JSON.parse(fs.readFileSync(lock, 'utf8')); } catch (e) { return null; }
}
function ageMin(info) { return (Date.now() - new Date(info.at).getTime()) / 60000; }
function pad(n) { return String(n).padStart(2, '0'); }
function localStamp(iso) {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return String(iso);
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) +
    ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
}
function fmt(info) {
  const who = info.pid > 0 ? ('pid ' + info.pid + ' @ ' + info.host) : ('未登记 pid @ ' + info.host);
  return who + '，开始于 ' + localStamp(info.at) + '（' + ageMin(info).toFixed(0) + ' 分钟前）';
}
function pidAlive(p) {
  try { process.kill(p, 0); return true; } catch (e) { return e.code === 'EPERM'; }   /* EPERM＝进程在、但没权限发信号，也算活着 */
}
/* 残留锁：只有登记过 pid 的锁才做这个判定。没登记 pid 的多半是会话场景，
   那种场景 pid 天生不可靠 —— 强行判孤儿会让锁失效（见文件头说明）。 */
function isOrphan(info) {
  return !!(info && info.pid > 0 && info.host === os.hostname() && !pidAlive(info.pid));
}
function isStale(info) { return ageMin(info) > STALE_MIN; }
/* 原子创建：'wx' = O_CREAT|O_EXCL，抢不到说明别人刚好抢先，直接放弃，绝不覆盖 */
function createExclusive(info) {
  try {
    const fd = fs.openSync(lock, 'wx');
    fs.writeSync(fd, JSON.stringify(info, null, 2));
    fs.closeSync(fd);
    return true;
  } catch (e) {
    if (e.code === 'EEXIST') return false;
    throw e;
  }
}

if (cmd === 'status') {
  const info = readLock();
  if (!info) { console.log(date + '：当前没有锁，可以开工'); process.exit(0); }
  const tags = [];
  if (isStale(info)) tags.push('已超 ' + STALE_MIN + ' 分钟，视为死锁');
  if (isOrphan(info)) tags.push('残留锁：持有进程已不存在');
  console.log(date + '：已被占用 —— ' + fmt(info) + (tags.length ? '【' + tags.join('；') + '】' : ''));
  console.log('   （acquire 会自动接管残留/超时的锁，不用手动删）');
  process.exit(0);
}

if (cmd === 'acquire') {
  const info = readLock();
  if (info) {
    const orphan = isOrphan(info);
    const stale = isStale(info);
    if (!orphan && !stale && !force) {
      console.log('⛔ ' + date + ' 已有一路在跑：' + fmt(info));
      console.log('   本路直接结束，不要排盘、不要写数据文件、不要拼盘——避免互相覆盖。');
      process.exit(1);
    }
    if (orphan) console.log('⚠ 发现残留锁（持有进程 pid ' + info.pid + ' 已不存在）→ 自动接管');
    else if (stale) console.log('⚠ 覆盖超时锁：' + fmt(info));
    else console.log('⚠ --force 覆盖锁：' + fmt(info));
    try { fs.unlinkSync(lock); } catch (e) { /* 已被别人接管，下面的 createExclusive 会再判一次 */ }
  }
  const mine = { pid, host: os.hostname(), at: new Date().toISOString(), date };
  if (!createExclusive(mine)) {
    const now = readLock();
    console.log('⛔ 竞态：另一路刚刚抢到了 ' + date + ' 的锁' + (now ? '（' + fmt(now) + '）' : ''));
    process.exit(1);
  }
  console.log('🔒 已抢到 ' + date + ' 的锁：' + lock);
  process.exit(0);
}

if (cmd === 'release') {
  const info = readLock();
  if (!info) { console.log(date + '：本来就没锁'); process.exit(0); }
  /* 登记了 pid 就要对得上才放，避免把强抢之后的、别人的锁误删 */
  if (pid > 0 && (info.pid !== pid || info.host !== os.hostname())) {
    console.log('⚠ 锁不属于本路，不释放：当前持有者 ' + fmt(info) + '，本路 pid ' + pid);
    process.exit(3);
  }
  fs.unlinkSync(lock);
  console.log('🔓 已放锁 ' + date + '（原持有者 ' + fmt(info) + '）');
  process.exit(0);
}

console.error('未知命令：' + cmd);
process.exit(2);
