# Home Turf 3D

The Home Turf dashboard as a night map. Your shop sits at the center. Each event from "What's happening" is a beacon around it: red for a threat, green for an opportunity. Taller beacons closer to the shop are higher priority. The 2D panels (health, event list, event detail, Dig deeper) work the same as on `/dashboard` and use the same `/api/*` endpoints.

The data has no coordinates, so the map is a priority diagram, not a street map. The map key says this on screen.

## Map layer

By default the dashboard shows a real night map of Tustin, CA, centered on the demo shop, Kéan Coffee at 13681 Newport Ave (MapLibre GL, OpenFreeMap dark tiles, 3D buildings) under the same 2D panels. Add `?diorama` to the URL for the schematic R3F city described above.

- Each event is a soft glowing region on the ground (MapLibre `circle` layers inserted below the 3D buildings, so buildings stand in front of them): red for a threat, green for an opportunity, with a thin outline ring and a faint ripple. Higher score means a larger, brighter region. Hover or select an event and its row, region and score label light up together; labels are drawn last, on top.
- Faint light trails follow the real roads in view (generated from the loaded vector tiles, rebuilt when the view settles).
- The left and right map padding is measured from the panels' real width, so the focus area stays clear of them.
- The default view is centered on the shop at zoom 14.2, pitch 60, because OpenFreeMap only carries building heights from zoom 14 up. Region radius is 110 to 190 m, scaled by score. Events far from the shop (Dutch Bros in Santa Ana, The District farmers market) sit outside that view; selecting them in the list flies the map there.
- Positions: events whose text states an address sit at that address; the others are placed schematically around the shop (`layoutPins`, 95 m per scene unit, at least 450 m from each other and from real positions, 280 m from the shop; `src/lib/mapGeo.js`). The map key says this on screen. The real coordinates live in `src/map/places.js` (shop plus event id to [lng, lat]), looked up once with OpenStreetMap Nominatim and hard-coded; nothing geocodes at runtime. Add an entry there when a new event names an address.
- The score label is a stand-in for Tavily's per-result score: a deterministic 0.25 to 0.98 value derived from the event id and magnitude (`assignScores`). When the backend returns coordinates and a Tavily score, replace `points` in `src/map/MapStage.jsx` with those fields; the layers need nothing else.

`TripsLayer` is imported from its file inside `@deck.gl/geo-layers` because the package entry also loads `@deck.gl/mesh-layers`, which is not installed. Installing `@deck.gl/mesh-layers` lets it go back to `import { TripsLayer } from '@deck.gl/geo-layers'`.

## Run

```bash
# terminal 1, repo root (feat/home-turf-core): the API on :3000
node --env-file=.env dev-server.js

# terminal 2, this folder
npm install --legacy-peer-deps   # see Versions
npm run dev            # http://localhost:5173/turf/  (proxies /api to :3000)
npm run dev -- --open /turf/?sample   # preview with the real seed data (data/seed-*.json, user demo), no API needed
npm test               # layout unit tests
npm run build          # writes ../public/turf, which Vercel already serves at /turf
```

Leva (the debug GUI) opens in dev. In production, add `#debug` to the URL.

## Structure

```
frontend/
├─ index.html
├─ vite.config.js           base /turf/, /api proxy, build → ../public/turf
├─ public/models/           put .glb files here for gltfjsx
└─ src/
   ├─ main.jsx
   ├─ App.jsx               two layers: <Stage/> (3D, lazy) under <Overlay/> (2D)
   ├─ index.css             Tailwind v4 theme: ink ramp, amber accent, threat/opp
   ├─ state/
   │  ├─ useTurfStore.js    zustand: the ONLY bridge between 2D and 3D
   │  └─ sample.js          labeled fixture for ?sample
   ├─ lib/                  plain JS, no three.js, no React
   │  ├─ api.js             fetch + NDJSON stream client for the existing API
   │  ├─ layout.js          events → pin positions, city blocks, streetlights
   │  ├─ layout.test.js
   │  └─ palette.js         colors and labels shared by both layers
   ├─ hooks/                useAutoRefresh (5 min, visible tab), useWebGL, useReducedMotion
   ├─ canvas/               3D only. Reads the store; never fetches
   │  ├─ Stage.jsx          <Canvas>, Environment, lights, fog, Leva, OrbitControls
   │  ├─ Effects.jsx        Bloom + Vignette
   │  ├─ CameraRig.jsx      eases the orbit target to the selected pin
   │  ├─ ViewOffset.jsx     centers the map in the space the panels leave free
   │  ├─ world/             Ground, City, HomeShop, useInstances
   │  ├─ pins/              EventPins (primary component), PinCard (<Html>), PhysicsPins, pinIndex
   │  └─ models/            gltfjsx output goes here
   └─ ui/                   2D only (Tailwind). Reads and writes the store; never imports three
      ├─ Overlay.jsx  TopBar  HealthPanel  EventList  EventDetail  MapKey  Gate  Cite
```

The rule that keeps it modular: `canvas/` never imports from `ui/`, `ui/` never imports from `canvas/` or `three`, and both talk only through `useTurfStore`. Hover a row and its pin lights up; click a pin and its row and detail panel open. Neither side knows the other exists.

## Performance

- **Draw calls stay flat as events grow.** Roads, buildings, streetlights and each pin size are one `InstancedMesh` each. The whole scene is about 12 draw calls whether there are 5 events or 50.
- **Geometry and materials are created once.** `useMemo` for every geometry, material and color, disposed on unmount. Instance matrices are written once in `useLayoutEffect`, not per frame.
- **The loop sleeps.** The canvas runs `frameloop="always"` only while pins drop. When every rapier body sleeps, physics pauses and the canvas switches to `frameloop="demand"`, so it renders only on orbit, hover or data change. This matters because the dashboard stays open for hours with a 5-minute auto-refresh.
- **Lazy loading in three steps.** The 2D overlay loads first (78 kB gz). The scene follows as a separate chunk (about 380 kB gz). Physics is a third chunk (about 850 kB gz, rapier's WASM is inlined) and the pins drop in once it arrives.
- **Bloom is selective.** Only materials with `toneMapped={false}` and color above 1.0 cross the threshold. That means pins, streetlights, the storefront and the turf ring. No depth of field: it costs a full-resolution blur and makes labels harder to read.
- **Light without a download.** `<Environment frames={1}>` is built from three `Lightformer`s and rendered once. No HDR file.
- **Few DOM labels.** At most three `<Html>` labels exist at once (shop, hovered, selected).
- **Adaptive.** `PerformanceMonitor` drops the DPR to 1 on weak GPUs. `AdaptiveDpr` lowers it while orbiting. Without WebGL2, the app is the 2D dashboard.
- **Reduced motion.** Pins start on the ground and the camera jumps instead of easing.

## Models (gltfjsx)

```bash
npx gltfjsx public/models/shop.glb --transform -o src/canvas/models/Shop.jsx
npx gltfjsx public/models/building.glb --transform --instanceall -o src/canvas/models/Building.jsx
```

The swap points are marked in `world/HomeShop.jsx` and `world/City.jsx`. Keep buildings instanced: pass the model's geometry to the existing `instancedMesh`.

## Versions

`@react-three/fiber` is pinned to `9.7.0`. In 9.8.0 to 9.8.2, drei's `<Html>` mounts its container but never renders its children (tested with React 19.0, 19.1, 19.2 and 19.3). 9.7.0 and earlier work. Recheck when a newer R3F ships.

r3f 9.7.0 lists Expo packages as optional peers, and npm 10 fails to resolve them against React 19.3. Install with `npm install --legacy-peer-deps` for that reason (or add `legacy-peer-deps=true` to a `.npmrc` here). `postprocessing` is listed as a direct dependency because that flag skips peer installs.

## Demo mode

`/turf/?demo` plays a scripted walkthrough on the real seed data (no API needed) and loops, for live demos and screen recordings. The Overlay's sample notice is hidden; `?sample` keeps it.

The script (about 55 s per loop): title card; health panel spotlight; hover through four events (list and map light up together); fly to the Da Vien Coffee threat and scroll its actions; Dutch Bros (real address); The District Farmers Market (opportunity); back to the default view; closing card. Steps whose event is missing from the data are skipped.

Press Space or click the Demo pill (top center) to pause and resume. Any manual click also pauses. The script lives in `src/hooks/useDemoDirector.js` and drives the app only through store actions (`select`, `hover`, `demoCaption`, `resetView`).
