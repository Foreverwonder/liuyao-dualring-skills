---
name: sihe-paipan
description: 四流派合一排盘（八字+紫微斗数+奇门遁甲+六爻）。给一个出生时间或当前时间，同时排出四盘并交叉验证。基于经过 GitHub 社区验证的高星开源引擎：mingyu-core（八字）、iztro（紫微，4020⭐行业标杆）、taibu-core（奇门/六爻，MIT）。触发词：四盘、四柱排盘、紫微排盘、奇门遁甲、六爻起卦、排盘、起卦、看命盘、四合一排盘。
agent_created: true
---

# 四流派合一排盘（sihe-paipan）

给一个时间，同时排 **八字 / 紫微斗数 / 奇门遁甲 / 六爻** 四盘，互相验证。

## 引擎来源（GitHub 社区验证）

| 流派 | 引擎 | 星数 | 说明 |
|---|---|---|---|
| 八字 | `mingyu-core` (Brhiza/mingyu) | 273⭐ | 四柱/十神/藏干/纳音/大运/流年/格局/用神/神煞 |
| 紫微斗数 | `iztro` (SylarLong/iztro) | 4020⭐ | 行业标杆，十二宫/主星/四化/三方四正/命主身主 |
| 奇门遁甲 | `taibu-core` (hhszzzz/taibu) | 408⭐ | 九宫/八门/九星/八神/值符值使/拆补置闰 |
| 六爻 | `taibu-core` | 408⭐ | 京房八宫/纳甲/六亲/六神/世应/动变/用神 |

> 三者都经多个已知八字实测验证，四盘输出一致。

## 使用方法

```bash
# 1) 四盘齐排（出生时间 → 测命格）
node skills/sihe-paipan/scripts/sihe.mjs "1990-06-15 10:30" male "Beijing"

# 2) 只排单盘
node skills/sihe-paipan/scripts/sihe.mjs --bazi "1990-06-15 10:30" male
node skills/sihe-paipan/scripts/sihe.mjs --ziwei "1990-06-15 10:30" male

# 3) 奇门/六爻按"当前时刻问事"起盘（不测命格，测具体事）
node skills/sihe-paipan/scripts/sihe.mjs --qimen "2026-08-06 09:30"
node skills/sihe-paipan/scripts/sihe.mjs --liuyao "2026-08-06 09:30" "今年事业运"

# 4) 真太阳时（提供经度，如北京约 116.4°E）
node skills/sihe-paipan/scripts/sihe.mjs "1990-06-15 10:30" male --longitude 116.4

# 5) JSON 输出（程序化消费）
node skills/sihe-paipan/scripts/sihe.mjs --json "1990-06-15 10:30" male
```

## 输出说明

- **八字**：四柱、日主、十神、纳音、大运序列（含起运年龄）、流年
- **紫微**：农历/干支、五行局、命主/身主、命宫（无主星时借对宫）、十二宫主星+亮度+四化
- **奇门**：四柱、阴阳遁、局数、元、旬首、值符值使、盘型局法、空亡驿马
- **六爻**：本卦/变卦、宫位五行、干支时间、用神组

## 真太阳时说明

- **默认**：按录入的北京时间直接排盘（与原项目 mingli-benchmark 的做法一致，不做经度修正）
- **可选**：加 `--longitude <经度>` 启用真太阳时校正（taibu-core 内置；常见城市经度：北京 116.4、上海 121.5、广州 113.3、深圳 114.1、成都 104.1）
- 出生地只影响展示，除非显式传入经度

## 依赖

在仓库根目录执行一次 `npm install` 即可安装全部依赖：`taibu-core` / `iztro` / `mingyu-core`

## 已知边界

1. **真太阳时**：默认不启用（与 mingli-benchmark 原项目一致）；需要时显式传经度
2. **紫微命主/身主**：iztro 语义 `soul=命主`、`body=身主`（已按此映射）
3. **奇门/六爻**：测命格用出生时刻，问具体事用当前时刻——两者不要混用
4. **紫微亮度**：iztro 返回 庙/旺/得/利/平/不/陷 等，"不"是亮度名（非"不吉"）
5. **六爻用神**：默认分析 官鬼/妻财/子孙/父母/兄弟 全部六亲，取伏神时会注明
6. **奇门 `zhiShi.palace` 是坑**：该字段实为 `DOOR_NAMES` 数组下标+1（**门名索引，不是落宫**，见 taibu-core `dist/domains/qimen/calculate.js`）。值使门的真实落宫请查九宫表里哪个宫的 `gate` 等于该门名。同理 `zhiFu.palace` 才是真宫位（`zhiFuPalace + 1`）。
7. **奇门全盘伏吟是正常结果**：判据为「九星回到本宫」（`STAR_ORIGINAL_PALACE[star] === i`）。值符星归本宫时九星全不动 → 整盘伏吟，不是 bug，别去"修"它。
8. **真太阳时敏感度**：远离东经 120° 的城市（如成都 104.1°E 比北京时间慢约 64 分钟），加上均时差后容易跨时辰。当校正后时间距整双小时边界不足 15 分钟时，务必向用户提示时柱风险。

## 与已有 skill 的关系

- `bazi-paipan`：单流派八字排盘（精简 CLI）
- `config/natal.json`：本地个人出生信息配置（已 `.gitignore`）
- `sihe-paipan`：四流派合一（本 skill，最全）
- 用户要求"同时用四个流派验证"时用本 skill；只看八字用 bazi-paipan
