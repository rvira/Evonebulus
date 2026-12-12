# GitHub 上可用于 3D 地图前端的 Agent Skills 调研

日期：2026-12-12
调研方式：`gh` CLI 只读查询（`gh search repos`、`gh search code --filename SKILL.md`、`gh api repos/.../contents`），逐个读取 SKILL.md 原文后评估。未 clone、未安装、未执行任何外部脚本。star 数和"最后更新"（仓库 `pushed_at`）均为 2026-12-12 当天读取的值。

## 结论摘要

- Skill（技能包，一个带 `SKILL.md` 的文件夹，Claude 在相关任务时自动读取，相当于一份"给 AI 看的专家手册"）生态里，**3D/地图方向已经有几家官方或准官方的高质量技能包**，不需要自己从零写。
- 质量最高、最贴合"酷炫 3D 地球/地图"需求的是 **CloudAI-X/threejs-skills**（three.js，一个 WebGL 3D 渲染库，全套 13 个技能，含 bloom 辉光后期、自定义 shader（着色器，跑在 GPU 上决定每个像素颜色的小程序）、R3F、性能优化），以及 **CesiumGS/cesiumjs-skills**（CesiumJS 官方出品，15 个技能，覆盖 Google Photorealistic 3D Tiles 真实城市三维、相机飞行动画、大气/地形）。
- 动效方面，**greensock/gsap-skills**（GSAP 官方，1.98 万 star）质量和权威性都最好，适合做开场动画、镜头编排的时间线和 UI 入场动效。
- 视觉方向上，**anthropics/skills 的 frontend-design** 已经在当前 Claude Code 环境里可用（`frontend-design:frontend-design`），直接调用即可，不必再装。
- 一个小众但很有参考价值的是 **getedgehq/skills 的 data-globe**：它把"可交互 3D 数据地球"的交互规范写得非常细（空闲自转、点击后飞过去、详情面板、URL 分享视角、移动端底部抽屉），适合当作我们产品交互的验收清单来读。
- 大量 globe.gl / cobe / 通用 three.js 技能只有几十行、内容浅，或是互相复制的镜像仓库，价值低。
- 技术路线有两条，需要 Joy 选择（见文末"路线建议"）：**A. three.js / R3F 风格化科幻地球**（最容易做出"震撼"的辉光、粒子、飞线效果）；**B. CesiumJS + Google 真实 3D 城市**（写实感强，但要 Google API key 和 Cesium ion 授权，且公开演示有使用限制）。

## 推荐 Top 5

### 1. CloudAI-X/threejs-skills — 价值：高

- 仓库：https://github.com/CloudAI-X/threejs-skills
- 路径：`skills/`（threejs-fundamentals、geometry、materials、lighting、textures、loaders、animation、interaction、shaders、postprocessing、performance、react-three-fiber、asset-pipeline，共 13 个）
- star：5170；最后更新：2026-10-19
- 教了什么：明确锁定 three.js r186、React Three Fiber（R3F，用 React 组件写 three.js 场景的库）9.8 + drei 10.7。每个技能 400～500 行、25～30 KB，结构统一为"Quick Start → 核心用法 → WebGPU/TSL 版本 → Common Mistakes"。
  - `threejs-postprocessing`：EffectComposer（后期处理管线，先渲染场景再叠特效）的 pass 顺序、**选择性 bloom**（只让发光物体发光）、景深、AO、描边，以及"OutputPass 必须放最后、负责色调映射"这类容易踩的坑。
  - `threejs-shaders`：ShaderMaterial、uniform/varying、菲涅尔（Fresnel，边缘发光效果，做地球大气光晕必备）、顶点位移、溶解效果、实例化属性、扩展内置材质。
  - `threejs-performance`：draw call（每次让 GPU 画一批东西的调用，越少越快）合并、instancing（实例化，一次画成千上万个相同物体）、LOD、GPU 粒子。
  - `threejs-react-three-fiber`：Canvas 配置、useFrame、加载、指针事件、自适应性能、资源释放。
- 质量评价：本次调研中最好的 three.js 技能包。版本号明确、代码可直接运行、错误清单实用，同时覆盖 WebGL 和 WebGPU（新一代浏览器 GPU 接口）。网上大量 `threejs-*` 技能（diegosouzapw/awesome-omni-skills、agent-skills-hub 等）都是它的复制品。
- 怎么用：**值得安装到项目里**（`.claude/skills/`），因为 3D 场景开发全程都会触发它。官方给的方式是 `npx skills add cloudai-x/threejs-skills` 或手动把 `skills/` 下的文件夹放进 `.claude/skills/`。安装前需要 Joy 确认（它只是 Markdown 文档，不是 npm 依赖，不会进入前端打包）。

### 2. CesiumGS/cesiumjs-skills — 价值：高（选路线 B 时）/ 中（选路线 A 时）

- 仓库：https://github.com/CesiumGS/cesiumjs-skills
- 路径：`skills/`（3d-tiles、camera、core-utilities、custom-shader、entities、imagery、interaction、materials-shaders、models-particles、primitives、spatial-math、terrain-environment、time-properties、viewer-setup，外加总览 `using-cesiumjs-skills`，共 15 个）
- star：200；最后更新：2026-09-14（Cesium 官方组织维护）
- 教了什么：CesiumJS（专门做真实地球、地形和 3D 城市的开源引擎）的全套用法，紧跟 1.139～1.144 版本的新 API。
  - `cesiumjs-3d-tiles`：加载 Google Photorealistic 3D Tiles（Google 提供的整个城市的照片级三维模型，`createGooglePhotorealistic3DTileset`）、声明式样式、要素拾取、裁剪、点云、高斯泼溅（Gaussian Splats，一种新的照片级 3D 表示）。并提醒：这类数据需要外部授权，公开场合要谨慎使用。
  - `cesiumjs-camera`：`flyTo` 飞行动画、`lookAt` 锁定目标、相机约束和自定义控制器，还有"不同高度看到什么"的对照表。
  - `cesiumjs-terrain-environment`：地形、大气、天空、雾、光照、阴影、地球半透明。
  - `cesiumjs-custom-shader`、`cesiumjs-models-particles`：模型自定义着色器、粒子系统（爆炸、烟雾等）。
- 质量评价：官方出品、版本敏感、每个技能 350～650 行，有"常见坑"和性能建议。是 Cesium 方向唯一值得用的技能包（zhengjie9510/webgis-demo 里的是它的副本）。
- 怎么用：如果选路线 B，**值得安装**（README 提供 `claude plugin marketplace add CesiumGS/cesiumjs-skills` 插件安装方式）。如果选路线 A，只需读 `cesiumjs-camera` 学"镜头怎么飞才好看"。

### 3. greensock/gsap-skills — 价值：高

- 仓库：https://github.com/greensock/gsap-skills
- 路径：`skills/`（gsap-core、gsap-timeline、gsap-scrolltrigger、gsap-plugins、gsap-react、gsap-utils、gsap-performance、gsap-frameworks）
- star：19865；最后更新：2026-07-29
- 教了什么：GSAP（一个 JavaScript 动画库，可以精确编排一连串动画）官方 API：tween、缓动曲线、stagger（错峰依次出现）、`gsap.matchMedia()`（响应式与"减少动态效果"无障碍设置）、timeline 的 position 参数和嵌套、React 里的 `useGSAP` 清理、ScrollTrigger（滚动驱动动画）。
- 质量评价：官方维护，权威准确，并说明了 GSAP 所有插件现已免费。和 3D 的结合点在于：可以用 GSAP timeline 同时驱动 three.js 相机位置、材质参数和 HTML 界面，做出"地球从黑暗中浮现 → 镜头俯冲 → 数据卡片依次弹出"这样的开场。
- 怎么用：**值得安装** `gsap-core`、`gsap-timeline`、`gsap-react` 三个即可；其余按需读。

### 4. anthropics/skills — frontend-design — 价值：高（已可用）

- 仓库：https://github.com/anthropics/skills
- 路径：`skills/frontend-design/SKILL.md`（同仓库还有 `algorithmic-art`、`canvas-design`、`theme-factory`、`web-artifacts-builder`）
- star：207379；最后更新：2026-12-04
- 教了什么：怎么做出有明确美学方向、不像模板的界面：从主题出发确定视觉语言、字体与配色、先计划再构建再自我批评、克制。
- 质量评价：Anthropic 官方，简短（71 行）但方法论扎实，适合统一 HUD（抬头显示，覆盖在 3D 场景上的数据面板）、标题、面板的整体风格。它不涉及 3D 技术细节。
- 怎么用：**当前 Claude Code 环境已内置**（技能名 `frontend-design:frontend-design`），设计阶段直接调用即可，不用安装。另外环境里还有 `dataviz` 技能可以用于图表配色。

### 5. getedgehq/skills — data-globe — 价值：中高（当参考读，不安装）

- 仓库：https://github.com/getedgehq/skills
- 路径：`data-globe/SKILL.md`（附 `references/`、`scripts/`、`template/`）
- star：6；最后更新：2026-12-08
- 教了什么：把带坐标的数据做成可交互 3D 地球网页。默认用 MapLibre（开源矢量地图引擎）真正的 globe 投影 + 免费的 OpenFreeMap 瓦片，也说明了换成 globe.gl / react-globe.gl / 原生 three.js 时规则同样适用。最有价值的是"交互契约"：加载后空闲自转、用户一操作就停转、点击点位后飞过去并打开详情面板、筛选与时间刷选联动、视角和筛选写进 URL 可分享、移动端底部抽屉、隐藏标签页时暂停动画、销毁时释放纹理和监听器。还强调"数据要诚实"（不编造数字、经纬度别弄反）。
- 质量评价：内容密度很高、工程意识强，有来自生产项目（Rocketmap）的经验。star 少只是因为新，内容本身质量好。
- 怎么用：**只读 SKILL.md 当交互验收清单**，不建议安装：它的 `bootstrap.py` 会下载 MapLibre 等外部文件，且默认栈未必和我们选的一致。Tavily 搜索结果（带地点的新闻/事件）上地球时，它的"点 → 飞 → 详情面板"流程可以直接借鉴。

### 备选（按路线挑着读）

- **MiniMax-AI/skills — shader-dev**（https://github.com/MiniMax-AI/skills ，`skills/shader-dev/`，14008 star，2026-11-10）：GLSL（着色器语言）技巧大全，含 37 个技术文件：光线步进、SDF、流体、粒子、程序化生成、后期处理。想做星空、能量场、扫描线这类炫技背景时读。
- **openai/plugins — build-web-data-visualization**（https://github.com/openai/plugins ，`plugins/build-web-data-visualization/skills/threejs-data-visualization/` 和 `geospatial-and-cartographic-visualization/`，8651 star，2026-12-10）：讲清楚"什么时候该用 WebGL、three.js / deck.gl / luma.gl / Cesium / MapLibre 各自适合什么"，适合选型阶段读一遍。
- **liuchiawei/agent-skills — google-3d-tiles-r3f**（https://github.com/liuchiawei/agent-skills ，`skills/3d/google-3d-tiles-r3f/`，3 star，2026-02-17）：在 R3F 里用 `3d-tiles-renderer` 加载 Google 真实 3D 城市，并解决 ECEF→ENU 坐标转换（把"以地心为原点"的坐标换成"以某城市为原点、Y 轴朝上"的本地坐标）。如果想把路线 A 和 B 混搭（R3F 里放真实城市），这是唯一讲这件事的技能。

## 完整候选表

价值：高 / 中 / 低，针对"黑客松 3D 地图前端"这个具体用途评估。

### 3D 地球 / 地图引擎

| 名称 | 仓库 URL | skill 路径 | star | 最后更新 | 具体内容 | 质量评价 | 价值 | 理由 |
|---|---|---|---|---|---|---|---|---|
| threejs-skills（13 个） | https://github.com/CloudAI-X/threejs-skills | `skills/threejs-*` | 5170 | 2026-10-19 | three.js r186 全栈：场景、材质、shader、后期 bloom、性能、R3F、资源管线 | 优：版本锁定、代码可运行、坑点清单 | 高 | 3D 地球开发全程都用得上 |
| cesiumjs-skills（15 个） | https://github.com/CesiumGS/cesiumjs-skills | `skills/cesiumjs-*` | 200 | 2026-09-14 | Cesium 官方：3D Tiles（含 Google 真实城市）、相机飞行、地形大气、粒子、自定义 shader | 优：官方、紧跟新版本 | 高 / 中 | 路线 B 的核心；路线 A 也可借鉴相机部分 |
| mapbox-agent-skills（30+ 个） | https://github.com/mapbox/mapbox-agent-skills | `skills/mapbox-web-integration-patterns`、`mapbox-data-visualization-patterns`、`mapbox-web-performance-patterns`、`mapbox-cartography` 等 | 93 | 2026-12-07 | Mapbox 官方：React 集成（map.remove 等常见错误）、热力图/分级设色/3D 拉伸、token 安全；大半是 iOS/Android | 良：官方，但 Web 3D 部分较浅 | 中 | 若用 Mapbox GL（地图引擎，需 token，v3 支持 globe 和 3D 地形）才需要 |
| maplibre-agent-skills（12 个） | https://github.com/maplibre/maplibre-agent-skills | `skills/maplibre-terrain-rendering`、`maplibre-cartography`、`maplibre-tile-sources` 等 | 169 | 2026-12-12 | MapLibre 社区：3D 地形+天空雾、山体阴影、等高线、瓦片源、PMTiles | 良：社区官方，细致 | 中 | 免 token 的开源地图路线；"地图 + 地形"场景有用 |
| deckgl-skill（6 个） | https://github.com/karlaugustnybo/deckgl-skill | `skills/deckgl*` | 0 | 2026-06-23 | deck.gl（大数据量地理可视化图层库）路由式技能：图层、自定义图层/shader、React、底图集成 | 中：结构清楚，但内容偏短，作者个人项目 | 中 | 只有大量飞线/轨迹/热力图需求时读 |
| deck-gl（opengis-skills） | https://github.com/znlgis/opengis-skills | `gis/deck-gl/SKILL.md` | 90 | 2026-12-08 | deck.gl 9.4.1 中文版：ScatterplotLayer、Hexagon 聚合、MVTLayer、叠加到 MapLibre、空白画布排查 | 中：中文、版本明确 | 中 | deck.gl 中文速查 |
| lumagl | https://github.com/visgl/luma.gl | `skills/lumagl/SKILL.md` | 2519 | 2026-12-12 | luma.gl（deck.gl 底层的 GPU 库）开发与调试流程 | 良：官方，但偏底层 | 低 | 我们不会直接写 luma.gl |
| google-3d-tiles-r3f | https://github.com/liuchiawei/agent-skills | `skills/3d/google-3d-tiles-r3f/SKILL.md` | 3 | 2026-02-17 | R3F + 3d-tiles-renderer 加载 Google 真实城市；ECEF→ENU 坐标转换 | 中：短但切中要害，附示例代码 | 中 | 混搭路线的唯一参考 |
| 3d-flyover | https://github.com/buriedsignals/materials | `skills/3d-flyover/SKILL.md` | 4 | 2026-12-02 | 用 Remotion（用 React 写视频的框架）+ Cesium 录制真实地理航拍视频；城市用 Google 3D Tiles | 中：思路好，但面向录视频 | 低 | 只在需要录 demo 视频时参考镜头设计 |
| cesium-mcp | https://github.com/gaopengbin/cesium-mcp | `plugins/cesium-map/skills/cesium-map/SKILL.md` | 156 | 2026-12-12 | 让 AI 通过 MCP（模型上下文协议，让 AI 调用外部工具的标准）实时控制 Cesium 地图 | 中：方向有意思 | 低 | 和"前端展示"无直接关系，可当创意参考 |

### 3D 地球（globe）专项

| 名称 | 仓库 URL | skill 路径 | star | 最后更新 | 具体内容 | 质量评价 | 价值 | 理由 |
|---|---|---|---|---|---|---|---|---|
| data-globe | https://github.com/getedgehq/skills | `data-globe/SKILL.md` | 6 | 2026-12-08 | 数据地球完整交互规范（自转、飞行、详情、筛选、URL 分享、移动端），附 MapLibre 起步模板 | 优：工程细节扎实 | 中高 | 交互验收清单 |
| motion-globe | https://github.com/Wanfeng1028/muse | `source/skill/motion-globe/SKILL.md` | 8 | 2026-12-04 | 20～40 秒"数据地球短片"：点阵地球浮现、大圆航线飞行、城市光柱 + HUD 卡片数字滚动 | 良：镜头和设计规则细致，但依赖它自己的渲染脚本，面向视频 | 中 | "震撼开场"的镜头脚本可直接借鉴 |
| three-globe（vcr） | https://github.com/conorluddy/vcr | `skills/three-globe/SKILL.md` | 0 | 2026-12-12 | three-globe（把 globe.gl 的点/弧线图层作为 three.js 对象）用于逐帧视频渲染，含可见性检查 | 中：面向视频管线 | 低 | 只有标记尺寸、可见性经验可参考 |
| globe-gl（MengTo） | https://github.com/MengTo/Skills | `agent-skills/web-design/globe-gl/SKILL.md` | 10272 | 2026-12-12 | globe.gl（基于 three.js 的现成 3D 地球组件）快速上手与图层列表 | 弱：53 行，只有入门 | 低 | 内容太浅；被大量仓库镜像 |
| globe-gl-visualize | https://github.com/bidewio/better-openclaw | `skills/globe-gl-visualize/SKILL.md` | 57 | 2026-12-11 | 同上，几乎是 MengTo 版本的改写 | 弱 | 低 | 重复 |
| cobejs-globe | https://github.com/bidewio/better-openclaw | `skills/cobejs-globe/SKILL.md` | 57 | 2026-12-11 | cobe（5KB 的轻量点阵地球）画布尺寸、标记、旋转、React 用法 | 弱：71 行 | 低 | cobe 适合落地页装饰，不适合主场景 |
| globe-gl（its-thepoe） | https://github.com/its-thepoe/skills | `web-design/globe-gl/SKILL.md` | 2 | 2026-11-29 | 31 行检查项 | 弱 | 低 | 内容极少 |
| threejs-earth-render | https://github.com/vibe-motion/skills | `threejs-earth-render/SKILL.md` | 2729 | 2026-11-11 | 让 AI 克隆 vibe-motion/threejs-earth 并用 Puppeteer 录制地球飞线动画 GIF | 弱：本质是运行外部脚本，教学内容少 | 低 | 会克隆并执行外部代码，不建议安装 |
| animate-globe-arcs | https://github.com/ctskool/chase-animations | `skills/animate-globe-arcs/SKILL.md` | 51 | 2026-11-04 | 一个快捷命令，生成"点阵地球 + 橙色航线"竖屏动画 | 弱：17 行 | 低 | 只是调用它自己的动画系统 |
| dot-globe | https://github.com/arla6ka/design.how | `vault/dot-globe/skill/SKILL.md` | 677 | 2026-11-18 | Canvas 2D 方块点阵"伪球体"装饰动画 | 中：视觉独特但是 2D 装饰 | 低 | 和 3D 地图主场景无关 |

### WebGL / shader / 粒子 / 后期特效

| 名称 | 仓库 URL | skill 路径 | star | 最后更新 | 具体内容 | 质量评价 | 价值 | 理由 |
|---|---|---|---|---|---|---|---|---|
| shader-dev | https://github.com/MiniMax-AI/skills | `skills/shader-dev/` | 14008 | 2026-11-10 | GLSL 技术路由表 + 37 个技术文件：光线步进、SDF、流体、粒子、程序化、后期、WebGL2 适配规则 | 良：覆盖广，偏 ShaderToy 风格 | 中 | 做炫技背景/特效时读 |
| webgpu-threejs-tsl | https://github.com/JetBrains/skills | `webgpu-threejs-tsl/SKILL.md` | 408 | 2026-10-21 | three.js WebGPU 渲染器 + TSL（three.js 的节点式着色语言）、计算着色器 | 中：入口文件短，主要靠子文档 | 低 | 黑客松用 WebGL 更稳；CloudAI-X 已覆盖 TSL |
| creative-webgl-shaders | https://github.com/Emmraan/agent-skills | `skills/creative-web-design/creative-webgl-shaders/SKILL.md` | 2 | 2026-11-08 | 创意网站 WebGL 选型决策树、效果配方、性能分档、降级与无障碍、完成标准 | 良：决策清晰 | 中 | 作为"质量分档 + 低端设备降级"清单有用 |
| creative-3d-components | https://github.com/aicanvas-me/aicanvas | `.agents/skills/creative-3d-components/SKILL.md` | 80 | 2026-12-11 | "让组件 wow"的视觉配方：玻璃、辉光、有生命感的粒子、线框景深、噪声、参数曲线 | 中：有审美判断，但绑定其项目写法 | 中 | 找视觉灵感时读 |
| vfx-js | https://github.com/fand/vfx-js | `skills/vfx-js/SKILL.md` | 1213 | 2026-12-01 | VFX-JS 库：给 DOM 元素加 WebGL 特效和转场 | 良：官方 | 低 | 适合给 HTML 面板加故障/辉光效果，非必需 |
| threejs-scene | https://github.com/Moh4696/open-3d-skills | `skills/threejs-scene/SKILL.md` | 727 | 2026-11-30 | 不用模型文件、纯代码生成建筑/地景，物理天空、shader 补丁、录制 | 良 | 低 | 偏产品展示/建筑 |
| threejs-architecture-effects | https://github.com/lhlGitHub/threejs-architecture-effects | `SKILL.md` | 855 | 2026-09-22 | 中式古建逐砖生长动画 | 良，但题材窄 | 低 | 与地图无关 |
| threejs-webgl 等 | https://github.com/freshtechbro/claudedesignskills | `.claude/skills/threejs-webgl`、`react-three-fiber`、`lightweight-3d-effects` 等 | 1538 | 2025-11-20 | three.js / R3F / Babylon / Spline 等通用教程 | 中：面广但已一年未更新 | 低 | 被 CloudAI-X 全面覆盖 |
| math | https://github.com/pmndrs/math | `skills/math/SKILL.md` | 1360 | 2026-12-03 | pmndrs 的 `math` 包：几何、变换、碰撞 | 良 | 低 | 只有用这个包时才需要 |

### 动效 / 前端视觉 / 数据可视化

| 名称 | 仓库 URL | skill 路径 | star | 最后更新 | 具体内容 | 质量评价 | 价值 | 理由 |
|---|---|---|---|---|---|---|---|---|
| gsap-skills（8 个） | https://github.com/greensock/gsap-skills | `skills/gsap-*` | 19865 | 2026-07-29 | GSAP 官方：core、timeline、ScrollTrigger、React、性能 | 优：官方 | 高 | 开场与镜头编排 |
| frontend-design 等 | https://github.com/anthropics/skills | `skills/frontend-design`、`algorithmic-art`、`canvas-design`、`theme-factory` | 207379 | 2026-12-04 | 美学方向、字体配色、计划-构建-自评流程 | 优：官方 | 高 | 环境已内置，直接用 |
| build-web-data-visualization | https://github.com/openai/plugins | `plugins/build-web-data-visualization/skills/`（threejs-data-visualization、geospatial-and-cartographic-visualization、dashboards-and-real-time-visualization 等 18 个） | 8651 | 2026-12-10 | 何时用 WebGL、各库选型、粒子与流动效果、地图投影与底图选择 | 良：判断力强 | 中 | 选型阶段读 |
| motion-framer | https://github.com/freshtechbro/claudedesignskills | `.claude/skills/motion-framer/SKILL.md` | 1538 | 2025-11-20 | framer-motion（React 动画库，现名 Motion）组件、variants、手势、布局动画、AnimatePresence | 中：932 行但较旧 | 中 | 面板进出场动画可参考；需确认与当前 Motion 版本的 API 差异 |
| design-dna | https://github.com/zanwei/design-dna | `SKILL.md` | 2221 | 2026-08-28 | 把参考界面截图量化成设计 token JSON | 良 | 低 | 若有参考作品想"照着风格做"时可用 |
| hue | https://github.com/dominikmartn/hue | `SKILL.md` | 975 | 2026-11-10 | 学习品牌并生成设计系统 | 良 | 低 | 黑客松不需要完整设计系统 |
| motion-anything | https://github.com/nexu-io/motion-anything | `recipes/web/orb`、`recipes/web/radar` 等 | 1179 | 2026-11-17 | 动效配方（光球、雷达扫描等） | 中 | 低 | 雷达扫描效果可当灵感 |

### 参考应用（不是通用技能，但值得看效果）

| 名称 | 仓库 URL | 说明 | star | 最后更新 | 价值 |
|---|---|---|---|---|---|
| worldmonitor | https://github.com/koala73/worldmonitor | 开源实时全球情报仪表盘（地球 + 实时地缘事件），和"Tavily 搜索结果上地球"的产品形态非常接近；其 `.agents/skills/` 只是项目内部流程 | 93416 | 2026-12-12 | 中（看产品形态和视觉，不用其技能） |
| worldwideview | https://github.com/silvertakana/worldwideview | 另一个 3D 世界视图项目，`.agents/skills/` 为内部开发流程 | 1951 | 2026-12-09 | 低 |

### 调研中排除的

- 聚合/镜像仓库：diegosouzapw/awesome-omni-skills、agent-skills-hub、majiayu000/claude-skill-registry(-data)、gabrielmoreira/agent-skills-mirror、zhengjie9510/webgis-demo 等，内容是上面原始仓库的复制，统一以原始仓库为准。
- awesome 清单：ComposioHQ/awesome-claude-skills（81527 star）、travisvn/awesome-claude-skills（16080 star）几乎没有收录 3D/地图类；VoltAgent/awesome-agent-skills（38034 star）收录了 GSAP 官方和 MiniMax shader-dev，已在上面评估。
- keplergl/kepler.gl、maplibre/navara 中的 SKILL.md 是各自产品内部用的，不适合通用前端开发。

## 路线建议（供 Joy 选择）

| 路线 | 技术栈 | 视觉风格 | 优点 | 风险 | 对应技能 |
|---|---|---|---|---|---|
| A | R3F + three.js（可配合 three-globe / 自写 shader 地球）+ GSAP | 风格化科幻：暗色地球、大气光晕、辉光飞线、粒子 | 最容易做出"震撼"效果；无需第三方地图 key；完全可控 | 没有真实街道/建筑细节 | CloudAI-X/threejs-skills、gsap-skills、shader-dev、data-globe（交互） |
| B | CesiumJS + Google Photorealistic 3D Tiles + GSAP/HTML HUD | 写实：从太空俯冲到真实城市三维 | "从地球飞进城市"的写实冲击力强 | 需要 Google Maps API key 与 Cesium ion token；Google 3D Tiles 有用量计费和展示条款；包体大 | cesiumjs-skills、gsap-skills |
| A+B 混搭 | R3F 风格化地球，近景切换到 `3d-tiles-renderer` 加载 Google 真实城市 | 远景科幻 + 近景写实 | 两种效果兼得 | 实现最复杂，黑客松时间紧 | threejs-skills、google-3d-tiles-r3f |

## 使用建议

1. 不论选哪条路线，`frontend-design` 已在环境中，设计阶段直接用。
2. 路线确定后，把对应的 1～3 个技能包放进项目 `.claude/skills/`（需 Joy 确认后再装）：路线 A 装 CloudAI-X/threejs-skills + gsap-skills；路线 B 装 cesiumjs-skills + gsap-skills。
3. data-globe、motion-globe、creative-webgl-shaders、openai 的 threejs-data-visualization 只读不装，当作设计和验收参考。
4. 不建议安装会自动克隆或执行外部脚本的技能（如 vibe-motion/threejs-earth-render）。
