# Architecture / 架构说明

本仓库把「确定性排盘计算」「多流派推理规范」「人话输出与审查」「零依赖交互式双环出图」拆分为 4 层、6 个独立可组合的 Agent Skill。

```mermaid
flowchart TD
  U["User Query / Date + Question"] --> L1["Layer 1: Deterministic Compute (Node CLI)"]
  subgraph L1["Layer 1: Deterministic Compute"]
    S["sihe-paipan\n(mingyu-core + iztro + taibu-core)"]
    Q["qigua.mjs\n(SHA-seeded 3-coin LiuYao)"]
    Z["ziwei-hourly.cjs\n(12-shichen ZiWei SiHua)"]
    F["hour-facts.cjs\n(Single Source of Truth + Audit)"]
  end

  L1 -->|"Verified JSON Facts\n(Zero LLM arithmetic)"| L2

  subgraph L2["Layer 2: Multi-School Analysis Specs"]
    LY["liuyao-jiepan\n(LiuYao Core Spec)"]
    MJ["mingli-jiepan\n(Natal 4-School Spec)"]
    WH["wenshi-hecan\n(Event 4-School Cross-Validation)"]
  end

  L2 -->|"Independent Views +\nDivergence Adjudication"| L3["Layer 3: mingli-renhua\n(Plain-Language + Self-Audit)"]

  L3 -->|"Data JS Block\n(CHART/DIR/HOUR/MAP/TASKS/HUB)"| L4["Layer 4: meiri-suangua\n(build-panel.mjs + check-panel.mjs)"]

  L4 --> OUT["Self-Contained Interactive HTML\n(Dual-Ring / Direction / Shichen)"]
```

## 核心契约（Why It Works for AI Agents）

1. **「算」与「写」彻底分离**
   - 所有干支、旬空（日空/时空/月空/年空）、奇门九宫、值符值使、紫微四化落宫、农历均由脚本计算并输出，AI Agent **只许照抄，禁止心算推导**。
   - `hour-facts.cjs --audit <data.js>` 可在交付前对文案做机械断言审计（空宫、门名、四化落宫、农历、卦象 `dyn` 与 `lines` 差异位）。

2. **六爻起卦可复现且覆盖全 64 卦**
   - `qigua.mjs` 默认采用**三枚铜钱摇卦**，以 `<date>|<question>` 作为确定性种子。
   - 相比「梅花时间起卦」在固定时刻下只可达 8/64 卦的结构性退化，摇卦可遍历全部 64 卦并保留动爻数与静卦（`bian: null`）语义。

3. **允许四派互相矛盾，不做虚假平均**
   - `dual-panel.html` 右侧面板为每格保留独立 `views: [{ s, st, t }]` 数组（八字 / 紫微 / 奇门 / 六爻）。
   - 分歧格标黄（`warn`）并写明分歧来源与裁决逻辑（例如：奇门主方位气场，八字主本命喜忌，六爻主当刻事态）。

4. **双层校验闸门**
   - **数据事实闸门**：`hour-facts.cjs --audit <data.js> --strict`
   - **HTML 结构闸门**：`check-panel.mjs <output.html>`

## 目录结构

```text
liuyao-dualring-skills/
├── package.json                        # Unified root dependencies & npm scripts
├── examples/
│   ├── natal.example.json              # Fictional natal config example
│   └── sample-dual-panel.html          # Ready-to-open offline dual-ring demo
├── docs/
│   ├── ARCHITECTURE.md                 # This file
│   └── demo-*.png                      # Rendered UI screenshots
└── skills/
    ├── sihe-paipan/                    # 4-school CLI engine (BaZi/ZiWei/QiMen/LiuYao)
    ├── liuyao-jiepan/                  # LiuYao event divination reasoning spec
    ├── wenshi-hecan/                   # 4-school event cross-validation router
    ├── mingli-jiepan/                  # Natal 4-school analysis spec
    ├── mingli-renhua/                  # Plain-language rewrite & multi-auditor spec
    └── meiri-suangua/                  # Dual/single-ring HTML templates & CLI tools
        ├── assets/                     # dual-panel.html, panel.html, shichen-panel.html
        ├── config/natal.example.json
        ├── references/                 # Engineering, layout, pipeline & visual specs
        └── tools/                      # qigua, hour-facts, ziwei-hourly, build/check-panel, run-lock
```
