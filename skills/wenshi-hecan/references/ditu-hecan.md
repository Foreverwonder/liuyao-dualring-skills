# 方位 × 地图 合参出图规范

> 场景：用户问「今天去哪 / 哪个方向适合去 / 帮我挑个地方」，并且落到了具体城市。
> 产物 = 一张**真地图**，把方位盘压上去，再把真实 POI 按方位归类，逐个给宜忌。
> 用户 2026-09-10 明确要求的三件事：①要交互 ②要定位 ③要地图×方位筛地点。

## 〇、先回答定位能做到什么（别承诺做不到的）

| 手段 | 实测结论 |
|---|---|
| 出口 IP 定位 | **只到省级**，且常偏。用户出口 `59.34.153.14`（广东电信）被判成「广州」，用户实际在信宜。不可用。 |
| 浏览器 Geolocation | 跑的不是用户设备；国内取不到定位服务。不可用。 |
| **锚点（推荐）** | 默认用该市**政府驻地**坐标，或让用户在图上点选 / 输入地标。这是唯一可靠做法。 |

**话术**：先直说"你的 GPS 我拿不到，出口 IP 只到省"，再给替代——**你在图上点一下，比 GPS 还准**。

## 一、合规（硬红线，不可商量）

- 禁用：Google / Apple / Bing海外 / **OSM 直连瓦片** / Mapbox / Leaflet+OSM 等无资质源。
- 只有四家可用：腾讯地图、高德、百度、天地图。**不指定就默认腾讯**。
- 默认场景（用户不用申请 key）＝腾讯 GL JS **代理模式**：SDK URL **不带 `key` 参数**，`_TMapSecurityConfig` 里的 `__WB_HTTP_PORT__` / `__WB_TMAP_SECRET__` **原样保留**，运行时自动替换。

```html
<script type="text/javascript">
  window._TMapSecurityConfig = {
    serviceHost: 'http://127.0.0.1:__WB_HTTP_PORT__/_TMapService/_wbt/__WB_TMAP_SECRET__',
  };
</script>
<script src="https://map.qq.com/api/gljs?v=1.exp&libraries=service"></script>
```

- 要搜索/算路就加 `libraries=service`；**不要**手拼 serviceHost 去 fetch，必须走 SDK 类。
- 不要传 `mapStyleId`（默认 key 不支持，会变灰）。
- 自定义图标用 inline `data:image/svg+xml,` + `encodeURIComponent`，**不要**引用官方 demo 图片路径。
- 生成后必须 `present_files`，不要另起 http.server。

## 二、已验证可用的接口（照着用，别发明）

| 用途 | 写法 |
|---|---|
| 地图 | `new TMap.Map('map', { center: new TMap.LatLng(lat,lng), zoom: 13 })` |
| 移动 | `map.setCenter(latLng)` / `map.setZoom(z)`　**❌ 不要用 `easeTo`（未核实）** |
| 扇区面 | `new TMap.MultiPolygon({ map, styles:{k:new TMap.PolygonStyle({color:'rgba(r,g,b,a)',showBorder:true,borderColor,borderWidth})}, geometries:[{id,styleId,paths:[[LatLng,…]]}] })` |
| 文字标签 | `new TMap.MultiLabel({ map, styles:{k:new TMap.LabelStyle({color,size,offset,alignment:'center',verticalAlignment:'middle'})}, geometries:[{id,styleId,position,content}] })` |
| 点标记 | `new TMap.MultiMarker({ map, styles:{k:new TMap.MarkerStyle({width,height,anchor:{x,y},src})}, geometries:[{id,styleId,position,properties}] })` |
| 覆盖物点击 | `layer.on('click', evt => { evt.geometry.id; evt.geometry.properties })` |
| 地图点击 | `map.on('click', evt => evt.latLng)` |
| POI 搜索 | `new TMap.service.Search({pageSize:20})` → `.searchRegion({keyword, region:'信宜'})` → `.then(res => res.data[])`，每项含 `title / address / category / location:{lat,lng}` |
| 地标转坐标 | `new TMap.service.Geocoder()` → `.getLocation({address, region:'信宜'})` → `res.result.location` |

- 类名规律：图层类带 `Multi`（MultiMarker / MultiPolygon / MultiLabel），样式类不带（MarkerStyle / PolygonStyle / LabelStyle），服务类走 `TMap.service.Xxx`。
- 所有 service 调用都包 `try/catch` + `.catch()`，**失败要降级成"方位盘仍然有效"**，不要留白屏。

## 三、扇区几何（已验证，误差 <0.01°）

```
方位角（bearing，正北 0°、顺时针）：北 0 · 东北 45 · 东 90 · 东南 135 · 南 180 · 西南 225 · 西 270 · 西北 315

目标点：dest(lat, lng, 米, bearing)  —— 用球面公式，别用平面近似
  R=6378137; br=bearing*π/180
  la2=asin(sin(la1)cos(d/R)+cos(la1)sin(d/R)cos(br))
  lo2=lo1+atan2(sin(br)sin(d/R)cos(la1), cos(d/R)-sin(la1)sin(la2))

点在哪一瓣：bearingOf(lat,lng)=atan2(Δlng*cos(lat0*π/180), Δlat)，归一化到 0–360
            dirOf = ORDER[round(bearing/45) % 8]，ORDER=['N','NE','E','SE','S','SW','W','NW']
距离（米）：dist = hypot(Δlat*111320, Δlng*111320*cos(lat0*π/180))
扇区多边形：圆心 + 从 br-22.5° 到 br+22.5° 每 3° 采一点 + 圆心，共 16 个弧点
```

- 每换一次圆心，**所有 POI 必须重新归类**（bearing 是从圆心算的）。
- 半径档位：1km 步行 / 3km 骑车 / 10km 开车；对应 zoom 15 / 13 / 11。

## 四、交互冲突：点扇区 vs 点地图设圆心

扇区铺满整圆，点哪儿都在某瓣里；如果同时把「点地图＝改圆心」，两个动作会打架。

**解法（照抄）**：加一个 `点选圆心` **开关**，默认关。
- 关：点地图什么都不做，点扇区/点 POI 正常触发。
- 开：下一次点地图 → 设为圆心 → 自动关掉，并把按钮文案改回。
- 另外再给 `设为圆心`（Geocoder 搜地标）和 `回默认（市政府）` 两个按钮。

## 五、配色（与方位盘同一套语义）

首选 `#639922` / 次选·宜 `#1D9E75` / 留意 `#BA7517` / 慎行 `#E24B4A` / 落空·平淡 `#888780`。
扇区填充用 `rgba(r,g,b,0.08~0.18)`；点的 marker 用同色实心圆 + 白描边。
`map.qq.com` 的地图底色是浅色，所以正文用 `#1a1a1a` / `#6b6b68`；**别给地图容器套深色皮肤**。

## 六、面板要写什么

点扇区后，右侧面板给：方位名·评级 → 适宜做什么（4–6 条）→ 不适宜做什么（4–6 条）→ 最佳时辰 → 要防什么 → 该方向上的地点列表（名称 + 距离 + 类别 + 地址）。
不选扇区时给总览：**按评级排序**（首选定 → … → 落空）把所有 POI 分组建出来，这本身就是「选址结论」。

## 七、自检清单（出图前必跑）

1. 内联脚本语法：`new Function(script)` 过一遍（node 就能跑）。
2. 方位换算：8 个中点 bearing 误差 <0.5°、距离误差 <15m、dirOf 归类正确。
3. 扇区路径：所有端点半径一致、相邻扇区首尾角度对齐（严丝合缝）。
4. `_TMapSecurityConfig` 两个占位符是否**原样**保留、SDK URL 是否**没有 key**。
5. 有没有用到 `easeTo` / `mapStyleId` / 手拼 serviceHost / 官方 demo 图片 —— 有就删。
6. service 失败路径是否降级成文字说明而不是白屏。
