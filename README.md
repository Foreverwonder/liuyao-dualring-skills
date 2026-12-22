# liuyao-dualring-skills

> **多流派六爻与四派合参 AI Agent 技能套件 ＋ 零依赖交互式双圆盘看板**
>
> *Multi-School Chinese Divination (LiuYao · BaZi · ZiWei · QiMen) AI Agent Skill Suite with Deterministic CLI Engines & Self-Contained Interactive SVG Dual-Ring Dashboard.*

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D18-green.svg)](package.json)
[![Skills](https://img.shields.io/badge/Agent%20Skills-6-orange.svg)](#技能矩阵6-skills)
[![Dashboard](https://img.shields.io/badge/UI-Zero--Build%20HTML%20SVG-teal.svg)](examples/sample-dual-panel.html)

---

## 演示图（Live Visual Showcase）

双击 [examples/sample-dual-panel.html](examples/sample-dual-panel.html) 即可离线体验（**零依赖、零构建、不联网**）：

![双环合盘 - 桌面浅色态](docs/demo-dual-light.png)

![双环合盘 - 桌面深色态](docs/demo-dual-dark.png)

<details>
<summary><b>展开查看：单格高亮＋四派分歧裁决 · 手机抽屉态 · 单环方位盘 / 时辰盘</b></summary>

### 悬停/点击单格：仅亮一格，四派观点并列不合并（分歧单独标注）
![单格详情与四派分歧裁决](docs/demo-sector-detail.png)

### 手机端（390×844）：自动切换简版标注＋底部可升降抽屉
![手机端盘面与抽屉](docs/demo-mobile.png)

### 单环方位盘（8 扇区）
![单环方位盘](docs/demo-single-direction.png)

### 单环十二时辰择时盘（12 扇区）
![单环十二时辰盘](docs/demo-single-shichen.png)

</details>

---

## 为什么 AI Agent 需要这套东西？

大多数「AI 算命/六爻 Prompt」之所以翻车，核心病灶只有三个：**大模型自己心算干支容易幻觉、固定时刻梅花起卦会锁死卦象、不同流派硬揉成一句和稀泥结论**。

本仓库把整套流程工程化拆解为可直接被 AI Agent 发现、调用与审计的 6 个 Skill：

1. **算与写彻底分离（零干支幻觉）**
   - `hour-facts.cjs` 作为唯一事实源，一次性输出农历、四柱、日/时/月/年四层空亡、神煞、**12 个时辰各自重排的奇门九宫盘**、紫微流时四化→本命落宫。
   - **禁止 AI 心算推导**，交付前可用 `hour-facts.cjs --audit <data.js> --strict` 对生成文案做机械断言审计。
2. **修掉两个高频排盘坑**
   - **空亡陷阱**：排盘引擎每宫的 `isKongWang` 通常只标**日空**，时空藏在 `hourKong` 中；本工具明确区分「整宫空（日空＋时空）」与「支空减力（月空/年空）」。
   - **起卦退化陷阱**：`qigua.mjs` 默认用**确定性种子的三枚铜钱摇卦**（种子 `<日期>|<问题>`），遍历全部 64 卦并正确处理约 17.8% 的**静卦**（`bian: null`）。相比之下，梅花时间起卦在固定时刻下上下卦差恒定，64 卦中只剩 8 个可达。
3. **四派各自说话，允许互相矛盾**
   - 右侧详情面板原生支持 `views: [{ s, st, t }]`（八字 / 紫微 / 奇门 / 六爻），分歧格自动标黄并单列裁决依据（例如奇门管方位气场、紫微管底层忌讳、六爻管当刻事态）。
4. **人话输出与审查层（`mingli-renhua`）**
   - 把晦涩术语翻译成自然克制的口语解读，附带多角色自审规范（`references/auditors.md`），防止堆砌免责与 AI 腔。
5. **一屏自适应、零构建 SVG 双环 UI**
   - 桌面端一屏控制台（零滚动条，详情字号 JS 二分自适应），移动端自动切简版标签＋可升降抽屉，内置浅色/深色主题自适应与静默指南针跟手（仅 HTTPS 手机浏览器生效，桌面与 `file://` 静默回退正北）。

---

## 技能矩阵（6 Skills）

| Skill | 定位 | 核心入口 / 文档 |
|---|---|---|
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
# 四盘齐排（示例为虚构生辰 1990-06-15 12:00）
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

## 相关开源项目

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
