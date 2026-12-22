# 一屏布局（双环盘）· 方案与实测

> 状态：**已转正（2026-09-11，v2.0）**，`assets/dual-panel.html` 就是这套一屏版。

## 一、为什么要改

v1.1 的毛病（用户 2026-09-11 反馈，附截图）：
桌面上会出现**两根滚动条** —— 页面一根、右侧详情面板一根（`aside{max-height:calc(100vh-40px);overflow:auto}`）。
体验上变成「先点一格 → 再滚一下才看得全」。用户原话：*操作体验怪怪的*、*现在的布局有点 low*。

根因不在滚动条本身，在于**版式把横向空间浪费了**：
右栏被钉死在 `404px`，而单格详情平均 **370 字**（方位）／**327 字**（时辰），
其中「命理依据」一项就占 **81 字**。404px 宽、13px 字 → 约 28 字/行 → 单格要 25 行以上，
面板净高只有 ~670px，必然溢出 ~190px。

## 二、三个方案（都做了可运行原型 + 截图）

| | 做法 | 结论 |
|---|---|---|
| **A · 一屏控制台** | 左侧圆盘 + 右侧详情，`height:100dvh; overflow:hidden`；详情内部改成**三栏网格**，字号按可用高度二分自适应 | ✅ **推荐**。零滚动，圆盘还能吃到最大 |
| B · 上下分层 | 圆盘通栏在上、详情横铺在下 | ❌ 圆盘被高度吃掉，反而比 A 小一圈；手机上不可行 |
| C · 跟随光标浮层 | 点哪格在光标旁弹卡 | ❌ 卡片正好压住正在看的那一格；浮层自己也装不下、仍要滚 |

> 三种方案的核心取舍对比见上表。

## 三、方案 A 的关键做法（转正时照抄）

### 1. 骨架：一屏四行，页面永不出滚动条

```
body{overflow:hidden}
.app{height:100dvh;display:grid;
     grid-template-rows:auto minmax(0,1fr) auto auto;   /* 顶栏 / 主区 / 择时带 / 状态行 */
     gap:9px;padding:11px 14px 8px;max-width:1560px;margin:0 auto}
.main{display:grid;grid-template-columns:minmax(320px,.95fr) minmax(0,1.05fr);gap:12px;min-height:0}
.disc{display:flex;align-items:center;justify-content:center;overflow:hidden}
.disc svg{height:100%;width:auto;max-width:100%}   /* 圆盘按可用高度自适应，不被裁 */
.det{overflow:auto;scrollbar-width:thin;--dfs:12.5px}   /* 兜底：万一还是溢出，只有极细滚动条 */
```

- **删掉原来的 `.legend` 一整条**：每格的评级色标（首选／次选／留意／慎行／落空）已经写在格子自己的 tag 上，图例是重复信息
- 免责声明 + 色标压成一条 10.5px 状态行
- 桌面上 `#footer` 里的 `<br>` 要换成 ` · `，否则会撑成三行

### 2. 详情：三栏网格 + 只有「依据」通栏

```
.dgrid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px 16px;align-content:start}
.dgrid .sec.evi-block{grid-column:1/-1}          /* 命理依据通栏，内部再分 3 小栏 */
```
格子顺序：适宜 → 不适宜 → 最佳时辰 → 去什么地方 → 要防什么 → 性质 →（归属/这一方里的时辰）→ 依据。
**末尾要补满一行**：算出 `n % 3`，把最后一个格子加 `.fill2`／`.fill3`，
否则右下角会空出一大块（踩过）。

⚠️ 类名别撞：外层用 `sec evi-block`、内层用 `evi`。若都叫 `evi`，
`.dgrid .evi{display:grid}` 会同时命中外层，把 h3 和正文挤成两列 —— 实测文字被压到每行 5 个字。

### 3. 字号二分自适应（这一版最值钱的一条）

```js
function tryFit(){
  var el = document.getElementById('panel');
  var lo = 10.0, hi = 18.0, i, mid;          // 下限 10px、上限 18px
  el.style.setProperty('--dfs', hi + 'px');
  for(i = 0; i < 8; i++){                    // 8 次二分足够到 0.03px
    mid = (lo + hi) / 2;
    el.style.setProperty('--dfs', mid + 'px');
    if(el.scrollHeight > el.clientHeight + 1) hi = mid; else lo = mid;
  }
  el.style.setProperty('--dfs', (Math.floor(lo * 10) / 10) + 'px');
  return el.scrollHeight <= el.clientHeight + 1;
}
```
CSS 里所有详情字号都写成 `calc(var(--dfs) * 比例)`（正文 0.97、小标题 0.9、标题 1.36），
于是**同一份 HTML 在任何窗口都刚好装满、永不滚动**。实测：

| 窗口 | 视口高 | 自动选到的字号 | 溢出 |
|---|---|---|---|
| 1600×1000 | 900 | 17.4→18px | 0 |
| 1440×900 | 800 | 14.4–16.2px | 0 |
| 1366×768 | 668 | 12.0–13.1px | 0 |
| 1280×720 | 620 | 10.2–11.2px | 0 |
| 1152×700 | 600 | 10（下限） | 4–41px（极窄窗口，可接受） |

### 4. 装不下才折判语（不是无脑截断）

顺手把「总纲」那种 400 字长判语折起来 —— 但**只在真的装不下时才折**：
`tryFit()` 失败 → 从 9 行往下试 `-webkit-line-clamp`，折到能装下为止，并露出「展开全文 ↓」。
点展开 = `vd.dataset.forced='1'`，此后 `fitPanel()` 不再折、允许面板滚动（明确的「细读模式」）。
这样既不砍内容，又保住「默认一屏」。

> 坑：`vd.style.webkitLineClamp = '3'` 在有些内核下不生效，要用
> `vd.style.setProperty('-webkit-line-clamp','3')`。

### 5. 手机 / 窄屏（≤860px）：换 profile + 底部抽屉

**关键认识**：900 单位 viewBox 缩到 390px 的手机上，环内那四行字只有 4–5px，等于糊成一片。
所以窄屏不是「把桌面版压扁」，而是换一套标注：

- **方位**：只画 `label[0]`（"西北·戌亥"）27 单位 + `label[1]`（"乾·首选"）17 单位
- **时辰**：只画"寅"29 单位 + "03–05" 19 单位（`label[0].split(' · ')`）
- **圆心**：只留 日期 / 卦名 / 六爻卦象 / 一句总纲，删掉四柱与「占于」，六爻重画成粗线条
- **详情**：从底部升起一张抽屉，**不是右栏**。三档高度——
  默认 `38dvh`（圆盘仍是满宽 390）、点格子后 `58dvh`、再点把手可到……（当前实现只留两档）
- 抽屉升高的同时给 `.app` 加等量 `padding-bottom`，让**圆盘整体等比缩小、不被切**（`display:none` 掉择时带补空间）

实现要点：标签节点被重画后事件会丢，必须重新绑（`__bound` 标记防重复绑）；
`.sector` 不用重绑（模板脚本已绑），**只重绑 `.lb`**，否则 click 会连发两次、钉不住。

## 四、转正要动的东西

1. 把 `assets/dual-panel.html` 的 `.wrap/.layout/.card.compass/aside` 骨架换成上面的 `.app/.main/.disc/.det`
2. 详情渲染（`renderDetail`）改成三栏网格写法 + `--dfs` 比例字号
3. 加 `tryFit/fitPanel/__afterDetail` 三个函数与 `resize` 监听
4. 加窄屏 profile（`renderRingLabels/renderHubText/bindRing` 三个函数）
5. `tools/check-panel.mjs` 需同步：它现在按 `.wrap` 之类的选择器找东西吗？
   —— 不，它只解析内联脚本里的数据与几何，**不受骨架改动影响**，但新骨架里的字号是 `calc(var(--dfs)*k)`，
   自检器的「字号 ≥11px」检查要改成看基准值是否 ≥10px
6. 数据区 schema 不用变（`CHART/DIR/HOUR/MAP/TASKS/HUB` 原样），
   **`build-panel.mjs` 与五个定时任务都不用改** —— 只要模板里仍保留那两行数据区标记

---

## 五、圆心容身：窄屏最容易坏的地方（2026-09-11 实修）

### 症状

窄屏下圆心那两卦**整块画到了环外面**：第二卦的角点跑到 r≈248，压在内环「未 / 午 / 巳」三格的字上；
落款那行更离谱，画在 y=734（离圆心 284 单位），直接盖住时辰环。

记住一句话：**圆心不是 `<clipPath>`，写超了不会被裁，只会盖到别人头上。**
（所以窄屏比桌面更容易出事：窄屏那套字号是放大的，一放大就出圈。）

### 根因

老实现把窄屏的两卦写成「大参数 + 从圆心往下排」：

```js
var W = 150, bh = 9.5, gap = 23, top = 452;   // ← 450 就是圆心，等于从圆心往下画 172 高
one(CHART.ben, 345) + one(CHART.bian, 555)    // ← 单列 150 宽，两列合计铺到 x 270–630
```

块高 6×9.5+5×23 = 172，起点又正好压在圆心 y=450 上 → 最低一行到 y=630（离中心 180），
水平最外到 x=270（离中心 180）→ 角点 r = √(180²+180²) ≈ 254 > 圆心 r=186。
**两个错叠在一起：太大 + 没居中。**

### 规矩（现在是硬约束）

1. 圆心**任何**墨迹（文字、爻块、分隔线）的都从 `hubLayout(short)` 出，四角一律落在
   `HUBFIT.safe = 170`（圆心虚线内圈）之内。**别在渲染层另写坐标。**
2. 两套 profile 都要验：`HUBFIT.wide`（桌面，一个字没动）与 `HUBFIT.narrow`（窄屏）。
   现在的窄屏参数：日期 y330/fs21、卦名 y378/fs28、小卦名 y402/fs15、
   爻块 top414 / bh7.5 / pitch22.5 / 宽 104 / 两列 cx 378、522、落款 y558/fs16。
   → 最坏角点 r=162.6，离内环（r=194）还剩 31 单位安全垫。
3. 长文案（判语）交给 `hubFitFs()` **往回收字号**，不许硬塞。
4. `check-panel.mjs` 已经把这条做成了自检项：两套 profile 的每一块墨迹逐角验 r ≤ 170，
   外加「两列六爻间隔 > 8」的重叠检查。跑不过就别交付。

### 教训（比 bug 本身重要）

**别用无头浏览器量窄屏。** Windows 上 `chrome --headless=new --window-size=390`
会把**布局视口夹到 526**，却只截 390 宽 → 右半边被切，看起来像「页面横向溢出」，
其实是假象。要量真实视口，得在页面里塞一段探针把 `innerWidth / scrollWidth / getBoundingClientRect()`
写进 DOM 或 title，再读出来；或者干脆用几何自检（`check-panel`）代替肉眼。
测出来：`--window-size=390/416` → 实际 `innerWidth=526`（浏览器最小窗口宽），
`--window-size=820` → 794，`--window-size=1440` → 1414，即大致 `innerWidth = W − 26`。
截图请用 `--window-size=552`（真实 526 视口）这类「减去 26」的值。

### 单环盘也有同一个病（隐患，同轮修掉）

`panel.html` / `shichen-panel.html` 的圆心只有 **r=88**（不是 232，232 是内环外沿）。
旧参数（fs12 / y432）算今天的判语「能走动 · 见面摊开 · 别指望落袋」，角点已经到 **r=90.9 > 88** ——
**差 3 个单位就出圈**，再多两个字必爆。已用同一套写法修好：

- `HUBFIT = { safe: 78, cx: 340, cy: 400 }`（内沿 88 再留 10 单位垫）
- 六行新位：`y = 356 / 372 / 388 / 406 / 424 / 442`，
  `fs = 11 / 10.5 / 10.5 / 10 / 12.5 / 10.5`（顺序：日期 / 四柱 / 占时 / 判语 / 卦名 / 首选窗口）
- 日期、四柱、判语、首选窗口四行接 `hubFitFs` 自动收字号（四柱的 `|| CHART.pillars`
  回退是个坑：全四柱 12 字会比简体长一大截，必须留 fit）
- 实测：判语角点 90.9 → **70.6**，首选 79.6 → **68.5**

`check-panel.mjs` 的 `checkSingle()` 现在也逐角验圆心（并且会拦 `HUBFIT.safe > 88`）。
顺带把 `panel.html` 的 `/* ---- 页面标题 ---- */` 改成 `/* ---- 标题 ---- */` ——
少了这个标记，自检的求值切点会掉到 `document.getElementById(` 上，切出来是半句语法错误。
