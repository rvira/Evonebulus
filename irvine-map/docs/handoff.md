# Handoff：已完成的工作

## 2026-12-12　3D 数据地图前端首版

### 做了什么

1. **脚手架**：手写 React 19 + Vite 8 + TypeScript 7 最小工程（package.json、vite.config.ts、tsconfig.json、index.html），无 eslint/测试框架。依赖只装了约定的 15 个包。
2. **数据层**（`src/data/`）：定义 `City / Connection / HeatPoint / Trip / DataSource` 类型；模拟数据源用固定种子伪随机（mulberry32）生成，重复调用结果完全一致。
3. **底图**（`src/map/style.ts`）：运行时下载 OpenFreeMap `styles/dark`，按真实图层 id 重新调色（深海军蓝陆地、近黑海水、青色国界），在 `railway_dashline` 之后插入 `fill-extrusion` 3D 建筑层（source `openmaptiles`、source-layer `building`、按 `render_height` 拉伸，高度越高越亮：深蓝→青→冰白），并设置 globe 投影、大气和光照。断网时退回纯色地球。
4. **全球图层**（`src/map/layers.ts`）：135 条 ArcLayer 飞线（青/品红/琥珀按连线类型）、135 条 TripsLayer 彗星光流（自己按 ArcLayer 着色器的大圆 + 抛物线高度公式生成 3D 路径，保证光流贴着飞线走）、双层 ColumnLayer 光柱（内芯 + 光晕）、ScatterplotLayer 呼吸光点和扩散波纹。全部用叠加混合（additive blending）产生发光感。另加一层几乎全透明的球面多边形只写深度，挡住地球背面的飞线。
5. **城市图层**：HexagonLayer 六边形热力柱（每城 4200 个点，6–9 个高斯热点 + 背景散点）、TripsLayer 车流光轨（每城 300 条，在"环线 + 放射线"极坐标路网上随机游走，三类：车辆/轨交/配送）、中心光塔和雷达扩散环。
6. **镜头导演**（`src/map/director.ts`）：开场推镜、俯冲（flyTo 5.2 秒，pitch 60°，按城市固定 bearing）、返回（4.2 秒）、环绕（9 秒，bearing +80°）、自动巡航（东京→上海→迪拜→巴黎→纽约→返回全球）、空闲 7 秒恢复自转、用户输入（指针、滚轮、触摸、按键）立即中断巡航和飞行。到达城市后切到 mercator 投影再升起城市图层；返回时先淡出城市图层、切回 globe 再拉远。用户手动缩放到城市附近（≥12.8 级、45 km 内）也会自动进入城市模式，缩小到 10.5 级以下自动回到全球。
7. **HUD**（`src/hud/`）：标题解码动画、扫描线、星空 + 淡星云背景（canvas，固定种子）、随地球缩放的轨道刻度环和光晕、城市列表（按信号排序）、城市信息卡（数字滚动、当地时间、24 小时走势）、搜索框（本地匹配，经 `dataSource.searchPlaces`）、巡航进度条、悬停标签、底部状态栏（经纬度、缩放、俯仰、航向、视角、帧率、UTC，写 DOM 不触发 React 渲染）。窄屏（≤760px）改为底部横向列表；尊重"减少动效"系统设置。
8. **开场时间线**：GSAP timeline 编排地图浮现 → 推镜 → 扫描线 → 标题解码 → 面板依次点亮（clip-path 展开）→ 数字滚动 → 全球图层显现。
9. **文档**：中文 README（运行方式、目录结构、给后端的数据接口说明）、本文件、`docs/todo.md`。

### 为什么这样做

- **globe / mercator 切换**：deck.gl 在 MapLibre globe 下走实验性的 GlobeView，聚合图层（HexagonLayer 等）不支持，所以城市层只能在 mercator 下显示。MapLibre 的 globe 投影在 12 级以上本来就过渡成 mercator 画面，所以在 14.6 级切换投影视觉上无缝。
- **overlaid 而不是 interleaved**：globe 下 interleaved 的深度测试会把 deck 图层藏起来；overlaid 更稳。代价见 todo。
- **光源方向**：实测 MapLibre 5 大气着色器在 `anchor: viewport` 时，polar < 90° 让太阳位于地球后方。最终取 `[1.5, 70, 62]`：正面暗、右侧一道月牙形大气辉光；城市模式换成 `[1.5, 210, 35]` 给建筑明暗面。
- **MapLibre 用 5.x（5.24.1）**：按约定的 v5 API 实现。v5 的主包已内联 worker，不需要 `setWorkerUrl`（`maplibre-gl-worker.mjs` 是 v6 才有的文件）。

### 结果数据

- `npx tsc --noEmit`、`npm run build` 均通过；打包后 JS 约 2.3 MB（gzip 约 650 KB），其中 MapLibre 约 1.0 MB、deck.gl 等约 1.27 MB。
- 数据规模：36 个城市、135 条连线、每城 4200 个热力点、每城 300 条轨迹（循环播放时内部复制一份，渲染 600 条）。均在约定上限内（飞线 ≤200、六边形输入点 ≤5000、轨迹 ≤600）。
- 在 Claude 内置浏览器（1230×806）中实测：开场、俯冲东京、返回全球均正常；俯冲用时约 5.6 秒（含数据加载）；内置浏览器窗口在前台时帧率读数 120 fps。

## 2026-12-12　方向改成 Irvine 平面地图

### 做了什么

1. **去掉地球**：只用 mercator 平面投影；删掉 globe 投影切换、大气 sky、星空背景、轨道刻度环、全球飞线、彗星光流、世界城市光点光柱、六边形热力柱、雷达环（代码已删，文件见下）。
2. **数据接口改成地标和轨迹**：`src/data/types.ts` 定义 `Landmark / CityOverview / Trip / DataSource`；模拟数据源提供 6 个 Irvine 地标（固定种子生成指标和 24 小时走势）、全市概览和兜底轨迹（旋转 40° 方格路网上的随机游走）。
3. **车流沿真实道路**（`src/map/roadTrips.ts`）：开场结束并等地图空闲后，用 `querySourceFeatures('openmaptiles', { sourceLayer: 'transportation' })` 取主干道，按端点吸附成路网，固定种子随机游走（偏向直行）生成 560 条轨迹；路网不足时回退到 `dataSource.getTrips()`。实测：在 Chrome 内置浏览器里走了真实路网分支，生成 560 条。
4. **镜头**（`src/map/director.ts`）：开场从南加州上空（zoom 7.6、pitch 0）用 easeTo 推进并倾斜到全景（zoom 12.35、pitch 55、bearing -28，6.5 秒）；点击地标用 flyTo 在城市内飞过去（3 秒，zoom 15.3、pitch 60）；巡航依次游览 6 个地标（每站飞行 3 秒 + 缓慢转向停留 4.2 秒），最后回全景；任何指针、滚轮、触摸、按键都会中断，Esc 回全景。
5. **地标坐标核对**：用瓦片里的 poi / park / place 要素对照，修正了 5 个：UC Irvine 原坐标落在生态保护区，改到 Aldrich Park 一带（33.6459, -117.8427）；Spectrum（33.6527, -117.7467）；John Wayne Airport 改到航站楼（33.6779, -117.8619）；Mason Regional Park 改到公园中心（33.6561, -117.8224）；Irvine Business Complex 取地图标注点（33.6875, -117.8461）。Great Park 偏差约 250 米，保留。
6. **HUD 改成常规深色界面**：去掉扫描线、标题乱码解码、CRT 叠层、面板角标、霓虹发光文字和边框、全局等宽字体、FPS/UTC/俯仰/航向读数；面板改为半透明深灰卡片（1px 细边框、10px 圆角、柔和阴影）、系统无衬线字体、单一柔和青蓝强调色（#5ab4d6）；按钮、输入框、列表有 hover / active / focus 状态；状态栏简化为纬度、经度、缩放和数据来源；HUD 开场改为淡入 + 上移；地标标签是小圆点 + 小卡片。地图上建筑和车流的配色降了饱和度，保留柔和的发光感。
7. **文档**：README 重写，todo 去掉地球相关条目。

### 为什么这样做

- **建筑数据只在 13 级瓦片里**：OpenFreeMap 的 `building` 图层从 13 级开始。全景要同时放下四个地标区域（东西跨约 11 km），在 1440 宽并带左侧面板时需要约 12.4 级，所以全景是平面底图 + 光轨，飞到地标后建筑才升起。试过把矢量源 `tileSize` 设为 256 来取更高一级瓦片，MapLibre 5 要求矢量源为 512，react-map-gl 的样式比对会反复重建样式导致地图一直加载不完，已放弃。
- **瓦片边界不拼接**：矢量瓦片的要素带缓冲区，相邻瓦片同一条路的端点不重合，只在路口（同一瓦片内的 OSM way 交点）拼接。
- **不黑屏**：开场前先等第一批瓦片空闲再推镜头；推进过程中 MapLibre 会用父级瓦片放大顶替，底图一直可见。实测开场每 1.5 秒一帧截图，无黑屏。

### 结果数据

- `npx tsc --noEmit`、`npm run build` 通过；JS 约 1.1 MB + maplibre 1.0 MB（gzip 约 330 KB + 273 KB）。
- 内置浏览器（1440x900）实测：开场、全景、点击 Spectrum 和 UC Irvine（飞行约 3 秒，信息卡与标签正确）、巡航前三站、滚轮中断巡航、Esc 回全景均正常；全景 6 个标签都在屏幕内。
- 不再被引用的旧文件（未删除，等用户决定）：`src/hud/Starfield.tsx`、`src/hud/Reticle.tsx`、`src/map/geo.ts`、`src/data/mock/cities.ts`（内容已清空）；`CityCard.tsx`、`CityList.tsx`、`HoverTag.tsx` 仍在使用，只是文件名沿用旧名。


## 2026-12-12　默认视角改成 3D 城市、光轨随视野刷新、清理旧文件

### 做了什么

1. **默认视角**（`src/map/director.ts` 的 `OVERVIEW`）：center [-117.84, 33.683]、zoom 14.1、pitch 60、bearing -35。开场终点、Back to overview / Esc、巡航结束都回到这里；开场起点仍是南加州上空（zoom 7.6）。选在 Jamboree Rd / Irvine Business Complex 一带：实测该区域瓦片里有 80–90 米的高楼，是 Irvine 3D 建筑最集中的地方。
2. **光轨随视野刷新**（`src/map/roadTrips.ts`、`layers.ts`、`App.tsx`）：每次镜头停稳（`moveend` 防抖 450 ms，再等 `idle`，用户拖动时取消）按当前视野（外扩 10%）取道路并生成轨迹，≤560 条，种子随视野中心和缩放而定；放大到 14 级以上加入 minor 道路。新旧两批轨迹各有 alpha，用 GSAP 交叉淡化 0.9 秒，旧的淡出后移除。光轨宽度改为 14 米、限定 2.4–8 像素。路网不足（<12 段）时保留原有轨迹不替换。
3. **车流周期**：出发时间窗口由 600 秒缩到 240 秒。视野内路网被截成短路径（中位数约 90 轨迹秒），窗口太长时同一时刻只有约三成轨迹在跑，显得稀；缩短后画面内同时在跑的轨迹明显更多。
4. **删除文件**（用户已同意）：`src/hud/Starfield.tsx`、`src/hud/Reticle.tsx`、`src/map/geo.ts`、`src/data/mock/cities.ts`；已确认没有任何 import，CSS 里没有只服务它们的规则。

### 为什么这样做

- **默认视角是 14.1 而不是 13.5**：实测 OpenFreeMap 的 13 级瓦片里建筑只有轮廓、没有 `render_height`（`querySourceFeatures` 返回的属性为空），fill-extrusion 高度为 0，13.5 级看起来仍是平面；14 级瓦片才有高度（最高约 90 米）。矢量源是 512 瓦片，zoom 14.0 起才用 14 级瓦片，所以取 14.1。
- **光轨按视野重取**：全市一次性生成的 560 条在 15 级近景里一个街区只剩一两条。

### 结果数据

- `npx tsc --noEmit`、`npm run build` 通过。
- 内置浏览器（1440x900）实测：开场从南加州推进到新视角，无黑屏；默认视角下 3D 楼群清晰可见，John Wayne Airport 与 IBC 两个标签不重叠；飞到 UC Irvine、Irvine Spectrum（15.3 级）后各街道都有密集光轨，新旧轨迹切换时无闪烁；Back to overview 回到新视角。控制台没有新报错。
- 默认视角下 6 个地标里只有 John Wayne Airport 和 IBC 在画面内，其余靠列表和巡航。

## 2026-12-12　镜头视觉中心避开 HUD 面板

### 做了什么

- `src/map/director.ts`：`Director` 的所有镜头移动（开场 `jumpTo`/`easeTo`、`flyTo` 地标、返回全景）都带 MapLibre 的 `padding` 选项；新增 `refreshPadding()`，窗口尺寸变化时用当前 padding 重设（飞行中不打断）。
- `src/App.tsx`：`hudPadding(withCard)` 计算 padding：left = 左侧 `.city-rail` 的 `getBoundingClientRect().right + --gutter`；right = 仅在飞向或停靠地标时取 `--card-w + 2 * --gutter`；top/bottom 为 0。`resize` 事件触发 `refreshPadding()`。
- `src/styles.css`：信息卡宽度提成 `--card-w` 变量（值仍为 300px），因为飞行开始时信息卡还没渲染，无法直接量 DOM。

### 为什么

默认视角下 John Wayne Airport 标签被左侧面板遮住一半，飞到地标时地标也会落在面板或信息卡下面。padding 让地图的视觉中心落在两块面板之间的空白区域，数值来自实际尺寸而不是写死。

### 结果

- `npx tsc --noEmit`、`npm run build` 通过。
- 内置浏览器 1440x900 实测：默认视角 John Wayne Airport 标签完整可见；点 UC Irvine 后地标位于左面板与信息卡之间；光轨贴着道路、建筑与标签没有错位（MapLibreOverlay 自动跟随 padding，无需额外处理）；Back to overview 回到默认视角。窗口缩到 1100 宽时 padding 随之更新，但窄窗口下视野本身变小，John Wayne Airport 标签仍会被左侧面板挡住一部分。
