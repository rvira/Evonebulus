# Evonebulus

黑客松项目的 3D 数据地图前端：聚焦美国加州 Irvine 的平面地图。深色底图上有 3D 建筑（MapLibre 的 fill-extrusion，按高度从深蓝到青色渐变）和沿真实道路流动的车流光轨（deck.gl TripsLayer）；左侧列出 Irvine 地标，点击后镜头在城市内平滑飞过去，信息卡显示该地标的模拟指标，也可以一键自动巡航。

目前所有指标都是本地模拟数据（固定随机种子，每次打开都一样）。后端会用 Tavily 搜索 API 提供真实数据，前端已经预留好数据接口，见下方"数据接口"。

## 怎么运行

需要 Node.js 20 以上。

```bash
npm install
npm run dev        # 开发服务器，打开 http://localhost:5173
npm run build      # 类型检查 + 打包到 dist/
npm run preview    # 本地预览打包结果
```

底图瓦片来自 OpenFreeMap（免费、无需 key），所以演示时需要联网。断网时会退回纯色背景，状态栏会提示。

## 演示操作

- 打开页面：南加州上空的平面地图，镜头推进并倾斜，落到 Irvine 默认视角（14.1 级、俯仰 60°，斜俯视 Jamboree Rd / Irvine Business Complex 一带，3D 建筑已升起，John Wayne 机场和 IBC 标签在画面内，其余地标靠列表和巡航飞过去）；面板依次淡入，数字滚动。
- 点击左侧地标列表，或地图上的地标标签：镜头飞到该地标（约 3 秒），右侧信息卡显示模拟指标。
- 右上角 Start tour：依次游览 Spectrum、Great Park、Mason 公园、UC Irvine、John Wayne 机场、Irvine Business Complex，最后回到默认视角。拖动、滚轮、按键或点 Stop tour 都会中断。
- Back to overview 或 Esc：回到默认视角。
- 搜索框：按地标名称或类型（如 park）筛选列表，回车飞往第一个结果。

## 技术栈

| 作用 | 库 |
| --- | --- |
| 框架 | React 19 + Vite + TypeScript |
| 底图 | MapLibre GL 5（开源地图引擎，mercator 平面投影）+ react-map-gl（React 封装） |
| 数据图层 | deck.gl 9（GPU 数据可视化库），通过 `@deck.gl/maplibre` 的 MapLibreOverlay 叠加在底图上 |
| 动效 | GSAP（动画时间线库） |

几个关键设计：

- **车流沿真实道路**（`src/map/roadTrips.ts`）：开场结束、瓦片加载完后，以及之后每次镜头停稳（`moveend` 防抖 450 ms、等 `idle`），按当前视野用 `map.querySourceFeatures('openmaptiles', { sourceLayer: 'transportation' })` 取出 motorway / trunk / primary / secondary / tertiary（放大到 14 级以上再加 minor）道路，按端点（路口）吸附拼接成路网，再用固定种子（随视野中心和缩放而定）在路网上随机游走，生成最多 560 条轨迹；新旧两批轨迹交叉淡化。光轨宽度以米计，并限定在 2.4–8 像素之间。路网太少（瓦片没加载好、离线）时回退到 `dataSource.getTrips()` 的模拟轨迹。
- **3D 建筑**（`src/map/style.ts`）：在 OpenFreeMap dark 样式里插入 fill-extrusion 图层，按 `render_height` 拉伸并着色。建筑数据只在 13 级以上的瓦片里有，所以全景视角（约 12.4 级）是平面底图 + 光轨，飞到地标（15.3 级）后建筑升起。
- **overlaid 模式**：deck.gl 画在一张独立画布上盖住地图，光轨不会被建筑遮挡。
- **单一动画循环**（`src/lib/loop.ts`）：每帧重建 deck 图层并更新状态栏读数；标签页隐藏时停止。

## 目录结构

```
src/
├── main.tsx              入口
├── App.tsx               总装：加载样式和数据、创建镜头导演、开场时间线、动画循环、HUD 布局
├── styles.css            全部样式（深色界面、响应式、减少动效）
├── data/                 ← 后端同学只需要看这里
│   ├── types.ts          数据类型（地标、轨迹、概览、DataSource 接口）
│   ├── source.ts         数据入口，导出 dataSource
│   └── mock/             模拟数据实现（地标种子 + 固定种子生成器）
├── map/
│   ├── style.ts          下载 OpenFreeMap dark 样式并调色，加 3D 建筑图层
│   ├── roadTrips.ts      从矢量瓦片取当前视野的道路并生成车流轨迹
│   ├── layers.ts         deck.gl 车流光轨图层
│   ├── director.ts       镜头导演：开场、飞向地标、回默认视角、巡航
│   └── DeckOverlay.tsx   deck.gl 叠加层的 React 封装
├── hud/                  HUD 组件（品牌与统计、地标列表、信息卡、地标标签、巡航进度、状态栏）
└── lib/                  动画循环、固定种子随机数
```

`src/hud/CityCard.tsx`、`CityList.tsx`、`HoverTag.tsx` 的文件名沿用旧名，内容分别是 `LandmarkCard`、`LandmarkList`、`LandmarkMarkers`。

## 数据接口（给后端同学）

前端所有数据都通过 `src/data/source.ts` 导出的 `dataSource` 获取，它实现了 `src/data/types.ts` 里的 `DataSource` 接口：

```ts
interface DataSource {
  getOverview(): Promise<CityOverview>;        // 全市概览：名称、全景中心、活跃车辆数、平均车速
  getLandmarks(): Promise<Landmark[]>;         // Irvine 地标（列表、标签、巡航）
  getTrips(): Promise<Trip[]>;                 // 轨迹（取不到真实道路时的兜底，或后端提供的真实轨迹）
  searchLandmarks(query: string): Promise<Landmark[]>; // 搜索框
}
```

接入后端的做法：新建一个模块（比如 `src/data/remote.ts`），用 `fetch` 实现上面 4 个方法，然后把 `source.ts` 里的 `mockDataSource` 换成它。组件代码不用改。

字段约定：

- 坐标一律是 `[经度, 纬度]`，单位度；注意别把经纬度写反。
- `Landmark.category` 是 `campus | retail | park | airport | business`。
- `Landmark.metrics.activityIndex`（0–100）决定列表排序和信息卡主数字；`trend` 是 24 个 0–100 的数，画在信息卡的走势图里；`congestion` 是 0–100 的拥堵百分比。
- `Landmark.timezone` 用 IANA 时区名（如 `America/Los_Angeles`），用来显示当地时间。
- `CityOverview.center` 目前仅作数据字段，默认视角参数在 `src/map/director.ts` 的 `OVERVIEW`。
- `Trip.timestamps` 与 `path` 一一对应，单位秒，递增，从 0 附近开始（不要用 unix 时间戳，GPU 用 32 位浮点会丢精度）。前端会按出发时间的跨度自动循环播放。建议不超过 600 条。

## 文档

- `docs/handoff.md`：已完成的工作记录
- `docs/todo.md`：待办
- `docs/research/`：前期调研
