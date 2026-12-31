// test-365.mjs — Verify engine-scenes.js across 365 days & all 6 scenes
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const files = [
  "engine-calendar.js",
  "engine-qimen.js",
  "engine-natal.js",
  "engine-liuyao.js",
  "engine-scenes.js"
];

const sandbox = {
  console,
  Date,
  Math,
  JSON,
  Object,
  Array,
  String,
  Number,
  Boolean,
  RegExp,
  parseInt,
  parseFloat,
  isNaN,
  isFinite,
  crypto: crypto.webcrypto,
  localStorage: {
    _d: {},
    getItem(k) { return this._d[k] ?? null; },
    setItem(k, v) { this._d[k] = String(v); },
    removeItem(k) { delete this._d[k]; }
  }
};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
vm.createContext(sandbox);

for (const f of files) {
  const code = fs.readFileSync(path.join(__dirname, f), "utf8");
  vm.runInContext(code, sandbox, { filename: f });
}

const QJE = sandbox.QJE;
if (!QJE || !QJE.Scenes) {
  console.error("ERROR: QJE.Scenes failed to load");
  process.exit(1);
}

const profile = QJE.Natal.getProfile();
const scenes = QJE.Scenes.SCENES.map((s) => s.id);
const dirs = ["E", "SE", "S", "SW", "W", "NW", "N", "NE"];

function addDays(iso, n) {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}

const startDate = "2026-09-15";
const days = 365;
let anomalies = 0;

for (const sceneId of scenes) {
  const dist = {};
  dirs.forEach((k) => { dist[k] = { good: 0, ok: 0, warn: 0, bad: 0, gray: 0 }; });
  let badNightRun = 0;
  let falseEmptyWarn = 0;

  for (let i = 0; i < days; i++) {
    const dateStr = addDays(startDate, i);
    const v = QJE.Scenes.buildDayView(dateStr, sceneId, "allday", "si", profile, null);
    if (!v || !v.dir || !v.hour || !v.tasks || !v.hub) {
      console.error(`Missing keys on ${dateStr} / ${sceneId}`);
      anomalies++;
      continue;
    }
    dirs.forEach((dk) => {
      const d = v.dir[dk];
      dist[dk][d.tone] = (dist[dk][d.tone] || 0) + 1;
      const text = (d.detail.warn || "") + " " + (d.detail.verdict || "");
      const emptyHrs = d.meta && d.meta.emptyHours ? d.meta.emptyHours : [];
      if (emptyHrs.length === 0 && /落空|空宫|时旬空/.test(d.detail.warn || "") && !/全天不空|无时旬空|不落空/.test(d.detail.warn || "")) {
        falseEmptyWarn++;
      }
    });
    if (sceneId === "run") {
      v.tasks.forEach((t) => {
        if ((t.hours || []).some((hk) => hk === "chou" || hk === "yin")) {
          badNightRun++;
        }
      });
    }
  }

  console.log(`\n=== Scene: ${sceneId} (${days} days) ===`);
  for (const dk of dirs) {
    const c = dist[dk];
    const pct = (x) => ((x / days) * 100).toFixed(1) + "%";
    console.log(`  ${dk.padEnd(2)} | 首选 ${pct(c.good).padStart(5)} | 可用 ${pct(c.ok).padStart(5)} | 留意 ${pct(c.warn).padStart(5)} | 缓一缓 ${pct(c.bad).padStart(5)}`);
  }
  if (sceneId === "run") console.log(`  Night-run 01-05AM tasks: ${badNightRun}`);
  if (falseEmptyWarn > 0) console.log(`  WARNING false empty warnings: ${falseEmptyWarn}`);
  anomalies += badNightRun + falseEmptyWarn;
}

// Sanity test 'now' mode & Liuyao hex injection
const sampleHex = QJE.Liuyao.castRandom("今晚出门约会顺不顺", "2026-12-30", 19);
const nowView = QJE.Scenes.buildDayView("2026-12-30", "peach", "now", "xu", profile, sampleHex);
console.log(`\nNow-mode peach sample hubTitle=${nowView.chart.hubTitle}, best=${nowView.chart.bestWindow}`);
console.log(`Total anomalies: ${anomalies}`);
if (anomalies > 0) process.exit(1);
