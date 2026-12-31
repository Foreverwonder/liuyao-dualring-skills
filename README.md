<p align="center">
  <img src="docs/banner.svg" width="100%" alt="liuyao-dualring-skills banner"/>
</p>

# liuyao-dualring-skills

> **多流派六爻与四派合参 AI Agent 技能套件 ＋ 零依赖交互式双圆盘看板**
>
> *Multi-School Chinese Divination (LiuYao · BaZi · ZiWei · QiMen) AI Agent Skill Suite with Deterministic CLI Engines & Self-Contained Interactive SVG Dual-Ring Dashboard.*

[![Live Demo](https://img.shields.io/badge/Live%20Demo-GitHub%20Pages-22d3ee?style=flat-square&logo=github)](https://foreverwonder.github.io/liuyao-dualring-skills/)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg?style=flat-square)](LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D18-green.svg?style=flat-square)](package.json)
[![Skills](https://img.shields.io/badge/Agent%20Skills-7-orange.svg?style=flat-square)](#技能矩阵7-skills)
[![Dashboard](https://img.shields.io/badge/UI-Zero--Build%20HTML%20SVG-teal.svg?style=flat-square)](examples/live-dualring-demo.html)

👉 **[点击在线体验 v2 实时双环活盘（Live Interactive Demo）](https://foreverwonder.github.io/liuyao-dualring-skills/)** — 无需预生成、打开即实时排盘 **1900–2100 年**，内置 **6 大生活场景**、**此刻实时 / 全天综合切换**、**真随机六爻起卦＋大白话直断**、**本地复盘本**与**自定义 AI 问答**；离线双击 [`examples/live-dualring-demo.html`](examples/live-dualring-demo.html) 同样可用（经典 v1 静态单日视图仍保留于 [`docs/classic-demo.html`](docs/classic-demo.html)）。

---

## 写给普通人、学易师傅与爱好者：这件事为什么值得用 AI？

你可能不会写代码，只是喜欢研究六爻、八字、紫微斗数或奇门遁甲——**甚至就是一位常年看盘的师傅**。

说句大实话：**一个老师傅耗尽半生精力，往往也只能把一门术数练到精通。** 精八字的未必熟奇门，懂紫微的未必通六爻，更不可能在问一件事的几分钟里，徒手把**当天 12 个时辰的奇门盘全部重排一遍**，再逐个对照紫微流时四化、四层旬空和六爻动变——如果要算一整年 **365 天 × 12 个时辰**（见姊妹项目 [`dualring-365`](https://github.com/Foreverwonder/dualring-365)），靠人手这辈子都排不完。

**这正是这个项目的真正价值**：
- **它不是让你"把断卦外包给瞎猜的 AI"，而是替你请了一位永远不会累、不会算错干支旬空、还能同时摆开四门盘的「全能排盘助手」。**
- AI 的算力近乎无限：它把最耗神、最容易手误的机械排盘一秒算完，再让八字、紫微、奇门、六爻**四派同桌、各自说话、互相交叉印证**——意见打架的地方直接标黄摆出来，绝不和稀泥，最后画成一张普通人打开手机就能点、就能看懂的圆盘。
- 无论你是想每天看一眼出行择时，还是想在帮别人看盘前先省掉半小时排盘核对的苦活，它都能直接替你兜底。

> **不懂代码怎么用？直接把这句话复制发给你的 AI 助手：**
>
> `请帮我读取并使用这个 GitHub 项目：https://github.com/Foreverwonder/liuyao-dualring-skills ，我想看【今天 / 指定日期】关于【出行 / 某件事】的六爻＋四派合参双环交互盘，我的出生信息是【YYYY-MM-DD HH:mm 男/女】（如不想提供生辰，请说明并按当日三盘简版帮我起盘）。`

---

## 演示图（Live Visual Showcase）

> **🆕 v2 实时六场景双环活盘（`live/` → `docs/index.html`，单文件仅 299.7 KB）** — 双击 [`examples/live-dualring-demo.html`](examples/live-dualring-demo.html) 即可离线体验（**零依赖、零构建、不联网**）：

![v2 实时双环活盘 - 找桃花找乐子（桌面浅色）](docs/demo-live-desktop-light.png)

![v2 实时双环活盘 - 今日总览（桌面深色）](docs/demo-live-desktop-dark.png)

<details>
<summary><b>展开查看：v2 六爻起卦大白话直断 · 手机端（390×844） · 经典 v1 静态视图</b></summary>

### 六爻真随机起卦：大白话直断置顶，专业纳甲表折叠收好，支持一键放到圆心
![v2 六爻起卦弹窗](docs/demo-live-liuyao.png)

### 手机端（390×844）：零横向溢出、圆盘完整居中露出、底部可升降抽屉
![v2 手机端盘面](docs/demo-live-mobile.png)

### 经典 v1 静态单日视图（`examples/sample-dual-panel.html` / `docs/classic-demo.html`）
![双环合盘 - 桌面浅色态](docs/demo-dual-light.png)

![单格详情与四派分歧裁决](docs/demo-sector-detail.png)

![手机端盘面与抽屉](docs/demo-mobile.png)

</details>

---

## 为什么和普通「AI 算命 / 六爻 Prompt」完全不一样？

大多数 AI 玄学 Prompt 看起来能聊，一落到真实排盘就会翻车。本仓库把 **4 个最致命的工程坑** 直接写死进确定性工具和校验闸门里：

| 常见 AI 算命翻车现场 | `liuyao-dualring-skills`（本仓库的工程解法） |
| :--- | :--- |
| **大模型自己心算干支/旬空/四化**，表面像模像样，其实全错 | **`hour-facts.cjs` 单一事实源**：一次性算出农历、四柱、四层空亡、神煞、**12 次逐时辰奇门九宫盘**与紫微流时四化；AI 只许照抄，交付前可用 `--audit --strict` 机械断言审计 |
| **照抄排盘库 `isKongWang` 误判不落空**（很多引擎只标**日空**，漏掉**时空**） | 工具强制分离 **整宫空（日空＋时空）** 与 **支空减力（月空/年空）**，并在输出里直接标明旬换班边界 |
| **定时任务用「梅花时间起卦」，64 卦缩水成 8 卦**（上下卦差恒等于时支数） | **`qigua.mjs` 默认采用确定性种子三枚铜钱摇卦**（`<日期>\|<问题>`），遍历全部 64 卦、可复现可审计，并原生支持约 17.8% 的**静卦**（`bian: null`） |
| **把互相打架的四派结论和稀泥揉成一句废话** | 详情面板原生保留独立 `views: [{ s, st, t }]`（八字/紫微/奇门/六爻），分歧格自动标黄并单列裁决依据（见上方分歧截图） |

---

## 给 AI Agent 的能力说明书（For AI Agents）

- **什么时候调用本套件**：
  - 用户要求「起一卦六爻并给出具体可执行的出行/行事建议」→ 组合 `qigua.mjs` + `liuyao-jiepan`
  - 用户要求「用八字/紫微/奇门/六爻同时交叉验证一件事或本命格局」→ 走 `wenshi-hecan` 或 `mingli-jiepan`
  - 用户要求「生成一张能点、能看深浅色、能手机打开的双环交互盘」→ 跑 `hour-facts.cjs` → 写数据 JS → `build-panel.mjs --check`
- **双层自动校验闸门**：
  1. **事实闸门**：`node skills/meiri-suangua/tools/hour-facts.cjs --audit <data.js> --strict`（校验空宫、门名、紫微四化、农历、卦象 `dyn` 与 `lines` 差异位）
  2. **几何与结构闸门**：`node skills/meiri-suangua/tools/check-panel.mjs <output.html>`（校验全部 68 行环内文字角点容身与圆心不溢出）
- **`qigua.mjs` 真实输出片段示例**：
  ```json
  {
    "起卦": { "日期": "2026-10-01", "方法": "三枚铜钱摇卦（六次 6/7/8/9）", "种子": "2026-10-01|今日综合" },
    "卦": { "本卦": { "name": "火风鼎", "lines": "011101", "note": "离上巽下", "gong": "离", "element": "火" } }
  }
  ```

---

## 技能矩阵（7 Skills）

| Skill | 定位 | 核心入口 / 文档 |
|---|---|---|
| [`live-dualring`](skills/live-dualring/SKILL.md) | **🆕 零依赖实时六场景双环活盘**（1900–2100 实时算盘 ＋ 真随机六爻大白话 ＋ 复盘本 ＋ 可接任意 OpenAI 兼容 AI） | `npm run build-live` / `live/` |
| [`sihe-paipan`](skills/sihe-paipan/SKILL.md) | 四流派合一确定性排盘引擎（八字 `mingyu-core` + 紫微 `iztro` + 奇门/六爻 `taibu-core`） | `node skills/sihe-paipan/scripts/sihe.mjs` |
| [`liuyao-jiepan`](skills/liuyao-jiepan/SKILL.md) | 纳甲六爻问事核心断法规范（摆盘核盘→用神→世应→旺衰→动变→空亡→六神→神煞） | `skills/liuyao-jiepan/SKILL.md` |
| [`wenshi-hecan`](skills/wenshi-hecan/SKILL.md) | 日常问事四派合参总入口（路由→摆六样盘→独立出论→对齐矩阵→分歧裁决） | `skills/wenshi-hecan/SKILL.md` |
| [`mingli-jiepan`](skills/mingli-jiepan/SKILL.md) | 本命盘四派解盘规范（终身格局与交叉验证） | `skills/mingli-jiepan/SKILL.md` |
| [`mingli-renhua`](skills/mingli-renhua/SKILL.md) | 人话输出引擎与自审协议（去报告腔 / 多视角盲审清单） | `skills/mingli-renhua/SKILL.md` |
| [`meiri-suangua`](skills/meiri-suangua/SKILL.md) | 交互式双环/单环 HTML 出图、事实审计与并发抢锁工具链 | `skills/meiri-suangua/tools/` |

完整数据流与目录结构见 [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)。

---

## 快速开始

### 1. 环境准备

需要 Node.js >= 18。在仓库根目录执行一次安装，即可驱动全部 6 个工具脚本：

```bash
git clone https://github.com/Foreverwonder/liuyao-dualring-skills.git
cd liuyao-dualring-skills
npm install
```

### 2. 常用 CLI 命令

```bash
# 🆕 v2 实时六场景双环活盘（无需 npm install，纯离线零依赖）
npm run build-live      # 打包到 docs/index.html 与 examples/live-dualring-demo.html
npm run test-live       # 核心引擎回归（历法/十天干方位神/冬夏至分钟换遁/反吟/六爻）
npm run test-live-365   # 365 天 × 6 场景公平性与零矛盾审计

# 经典 v1 四盘齐排（示例为虚构生辰 1990-06-15 12:00）
npm run paipan -- "1990-06-15 12:00" female --json

# 单排某日奇门盘 / 六爻时间起卦
npm run paipan -- --qimen "2026-10-01 09:30"
npm run paipan -- --liuyao "2026-10-01 09:30" "出行"

# 可复现三枚铜钱六爻起卦（同日期＋同问题 => 同一卦）
npm run qigua -- 2026-10-01 "今日出行与行事择时"

# 紫微十二时辰流时四化（支持 --natal 传日期或 JSON 配置）
npm run ziwei -- 2026-10-01 --natal 1990-06-15 --hour-index 6 --gender 女

# 当日唯一事实源（一次性输出农历/四柱/空亡/神煞/12 时辰奇门/紫微四化）
npm run facts -- 2026-10-01 --natal examples/natal.example.json

# 用数据文件拼盘并自动校验几何、键位与圆心容身
npm run build-panel -- --data your-data.js --out out/panel.html --check
npm run check-panel -- examples/sample-dual-panel.html
```

### 3. 接入 AI Agent（Claude Code / Codex / Cursor / Antigravity 等）

将 `skills/` 下的任意子目录复制到你的 Agent skills 目录即可按 `SKILL.md` 触发（也可保留本仓库整体路径供 Agent 调用 CLI）：

- Claude Code：`~/.claude/skills/` 或项目 `.claude/skills/`
- Antigravity / Gemini：`~/.gemini/config/skills/`
- 其他支持 Agent Skills 规范的工具：直接引用 `skills/*/SKILL.md`

### 4. 配置你自己的本命信息（本地隐私保护）

```bash
cp examples/natal.example.json skills/meiri-suangua/config/natal.json
```

`**/natal.json` 与 `out/` 均已写入 `.gitignore`，**绝不会误提交真实生辰信息**。

---

## 相关开源矩阵（Foreverwonder AI Agent Open-Source Suite）

| 仓库 | 解决的核心痛点 |
| :--- | :--- |
| **`liuyao-dualring-skills`**（本仓库） | 多流派六爻与四派合参 Agent 技能套件 ＋ 零依赖交互双环 SVG 看板（6 张实渲染图） |
| [`bili-dl-oss`](https://github.com/Foreverwonder/bili-dl-oss) | Python 净室复刻 B 站视频与字幕下载 CLI ＋ Agent Skill（194 例离线测试） |
| [`ai-finance-digest-skill`](https://github.com/Foreverwonder/ai-finance-digest-skill) | 零 API Key 全球财经与 AI 要闻抓取、双语客观标注与卡片式 HTML 摘要 Skill |
| [`livestream-to-markdown-skill`](https://github.com/Foreverwonder/livestream-to-markdown-skill) | 2–6 小时多人直播/播客转逐人结构化 Markdown Skill ＋ Whisper 漏窗补转工具 |
| [`style-distill-kit`](https://github.com/Foreverwonder/style-distill-kit) | 改稿对照风格蒸馏、L3 零编造槽位、可配置 Linter 与零泄漏 A/B 双盲评测框架 |
| [`akshare-quant-oss`](https://github.com/Foreverwonder/akshare-quant-oss) | AKShare A 股量化选股、回测、风控与模拟盘框架 ＋ Agent Skill |

### 同生态命理开源项目
- [Foreverwonder/wupai-mingli](https://github.com/Foreverwonder/wupai-mingli)：五派合参 Agent Skill（在四派基础上加入大六壬与钦天四化）
- [Foreverwonder/dualring-365](https://github.com/Foreverwonder/dualring-365)：365 天全年离线双环择时盘生成流水线（不含六爻）
- [Foreverwonder/liuyao-douyin-video](https://github.com/Foreverwonder/liuyao-douyin-video)：新中式六爻竖屏解说视频自动化制作模板

底层开源排盘引擎致谢：[Brhiza/mingyu](https://github.com/Brhiza/mingyu)（`mingyu-core`）、[SylarLong/iztro](https://github.com/SylarLong/iztro)（`iztro`）、[hhszzzz/taibu](https://github.com/hhszzzz/taibu)（`taibu-core`）。

---

## 隐私与免责声明

- 本仓库所有示例生辰（`1990-06-15 午时 女`）与演示盘面（`2026-09-10 水风井 → 风水涣`）均为**虚构/通用演示数据**，不包含任何个人隐私信息。
- 内容仅供传统文化研究、可视化设计与 AI Agent 工具链工程实践参考，不构成医疗、法律、投资或现实决策依据。

---

## English TL;DR

**`liuyao-dualring-skills`** is a modular suite of 6 AI Agent Skills + deterministic Node.js CLI tools + zero-build interactive SVG HTML dashboards for multi-school Chinese divination (**LiuYao / 六爻, BaZi / 八字, ZiWei DouShu / 紫微斗数, QiMen DunJia / 奇门遁甲**).

- **Zero LLM arithmetic**: `hour-facts.cjs` computes lunar date, four pillars, all 4 layers of KongWang (avoiding the common `isKongWang` day-only trap), 12 hourly QiMen charts, and 12 hourly ZiWei SiHua mutations as a single source of truth—plus `--audit --strict` mechanical verification.
- **Full 64-hexagram coverage**: `qigua.mjs` uses deterministic SHA-seeded 3-coin LiuYao casting (`<date>|<question>`) with proper static hexagram (静卦) handling, avoiding the 8/64 hexagram collapse of fixed-time Meihua casting.
- **Explicit school divergence**: Keeps all four schools' conclusions side-by-side (`views[]`) instead of averaging away contradictions.
- **Self-contained dual-ring UI**: Single-file HTML with 8 outer directions × 12 inner double-hours, one-screen desktop layout, light/dark themes, mobile bottom drawer, and geometry linter (`check-panel.mjs`).

**License**: MIT © 2026 Foreverwonder
