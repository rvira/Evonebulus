import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Map as MapView } from 'react-map-gl/maplibre';
import type { Map as MapLibreMap, PaddingOptions, StyleSpecification } from 'maplibre-gl';
import type { MapLibreOverlay } from '@deck.gl/maplibre';
import gsap from 'gsap';

import { dataSource } from './data/source';
import type { CityOverview, Landmark } from './data/types';
import { DeckOverlay } from './map/DeckOverlay';
import { Director, INTRO_VIEW, type Mode } from './map/director';
import { buildLayers, buildTrips, type Scene, type TripSet } from './map/layers';
import { buildRoadTrips, whenMapIdle } from './map/roadTrips';
import { loadMapStyle } from './map/style';
import { startLoop } from './lib/loop';
import { createRandom } from './lib/random';
import { Brand } from './hud/Brand';
import { LandmarkCard } from './hud/CityCard';
import { LandmarkList } from './hud/CityList';
import { LandmarkMarkers } from './hud/HoverTag';
import { StatusBar } from './hud/StatusBar';
import { TourTrack } from './hud/TourTrack';
import { telemetry } from './hud/telemetry';

/** 自动巡航顺序：由东向西串起各个地标 */
const TOUR_IDS = ['spectrum', 'great-park', 'mason', 'uci', 'jwa', 'ibc'];

/** 地图视觉中心要避开的 HUD 面板：左侧列表按实际 DOM 量，右侧信息卡按 CSS 变量算（它在飞行开始时还没渲染） */
function hudPadding(withCard: boolean): PaddingOptions {
  const rail = document.querySelector('.city-rail')?.getBoundingClientRect();
  const root = getComputedStyle(document.documentElement);
  const gutter = parseFloat(root.getPropertyValue('--gutter')) || 0;
  const cardW = parseFloat(root.getPropertyValue('--card-w')) || 0;
  return { top: 0, bottom: 0, left: rail ? Math.round(rail.right + gutter) : 0, right: withCard ? Math.round(cardW + 2 * gutter) : 0 };
}

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export default function App() {
  const [style, setStyle] = useState<StyleSpecification | null>(null);
  const [offline, setOffline] = useState(false);
  const [overview, setOverview] = useState<CityOverview | null>(null);
  const [landmarks, setLandmarks] = useState<Landmark[]>([]);
  const [map, setMap] = useState<MapLibreMap | null>(null);
  const [overlay, setOverlay] = useState<MapLibreOverlay | null>(null);
  const [mode, setMode] = useState<Mode>('intro');
  const [active, setActive] = useState<Landmark | null>(null);
  const [tourStep, setTourStep] = useState<number | null>(null);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Landmark[] | null>(null);
  const [countersOn, setCountersOn] = useState(false);
  const [tripBoost, setTripBoost] = useState(0);

  const sceneRef = useRef<Scene>({ sets: [], reveal: 0 });
  const directorRef = useRef<Director | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const tripsStarted = useRef(false);
  const trafficToken = useRef(0);
  const setId = useRef(0);

  // 底图样式与数据
  useEffect(() => {
    const ac = new AbortController();
    loadMapStyle(ac.signal)
      .then((r) => {
        setStyle(r.style);
        setOffline(r.offline);
      })
      .catch(() => {});
    Promise.all([dataSource.getOverview(), dataSource.getLandmarks()]).then(([o, ls]) => {
      if (ac.signal.aborted) return;
      setOverview(o);
      setLandmarks(ls);
    });
    return () => ac.abort();
  }, []);

  // 按当前视野生成车流光轨：优先用瓦片里的真实道路，取不到再用数据源的轨迹；新旧两批交叉淡化
  const refreshTraffic = useCallback(async (m: MapLibreMap) => {
    const first = sceneRef.current.sets.length === 0;
    const token = ++trafficToken.current;
    await whenMapIdle(m, first ? 6000 : 3000);
    if (token !== trafficToken.current || m.isMoving()) return;
    const road = buildRoadTrips(m);
    if (!road && !first) return;
    const trips = road ?? (await dataSource.getTrips());
    if (token !== trafficToken.current) return;
    const scene = sceneRef.current;
    const set: TripSet = { id: ++setId.current, trips: buildTrips(trips), alpha: 0 };
    for (const old of scene.sets) {
      gsap.to(old, { alpha: 0, duration: 0.9, ease: 'power1.inOut', onComplete: () => void (scene.sets = scene.sets.filter((x) => x !== old)) });
    }
    scene.sets = [...scene.sets, set];
    gsap.to(set, { alpha: 1, duration: first ? 0.01 : 0.9, ease: 'power1.inOut' });
    if (first) gsap.to(scene, { reveal: 1, duration: 2.4, ease: 'power2.out' });
  }, []);

  // 开场结束后生成第一批光轨；之后每次镜头停稳（防抖）按新视野重新生成
  const startTraffic = useCallback(
    (m: MapLibreMap) => {
      if (tripsStarted.current) return;
      tripsStarted.current = true;
      void refreshTraffic(m);
      let timer = 0;
      m.on('movestart', () => {
        window.clearTimeout(timer);
        trafficToken.current++;
      });
      m.on('moveend', () => {
        window.clearTimeout(timer);
        timer = window.setTimeout(() => void refreshTraffic(m), 450);
      });
    },
    [refreshTraffic],
  );

  // 地图、deck 叠加层、数据都就绪后：创建镜头导演、开场动画、动画循环
  useEffect(() => {
    if (!map || !overlay || landmarks.length === 0) return;
    const scene = sceneRef.current;

    const director = new Director(map, {
      onMode: (m, lm) => {
        setMode(m);
        setActive(lm);
        if (m !== 'intro') void startTraffic(map);
      },
      onTour: setTourStep,
      getPadding: hudPadding,
    });
    directorRef.current = director;
    const onResize = () => director.refreshPadding();
    window.addEventListener('resize', onResize);

    // 开场编排：地图淡入，面板依次淡入上移，数字滚动
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: 'power2.out' } });
      tl.fromTo('.map-stage', { opacity: 0 }, { opacity: 1, duration: 1 }, 0)
        .fromTo('.hud-reveal', { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.6, stagger: 0.1 }, 1.2)
        .add(() => setCountersOn(true), 1.6);
      if (reducedMotion()) tl.progress(1);
    }, rootRef);
    // 等第一批瓦片加载好再开始推镜头，避免一开始就空着
    void whenMapIdle(map, 2500).then(() => director.playIntro(reducedMotion() ? 0.01 : 6.5));

    let lastEmit = 0;
    const stopLoop = startLoop((t) => {
      overlay.setProps({ layers: buildLayers(scene, t) });
      if (t - lastEmit > 0.12) {
        lastEmit = t;
        const c = map.getCenter();
        telemetry.emit({ lng: c.lng, lat: c.lat, zoom: map.getZoom() });
      }
    });

    return () => {
      window.removeEventListener('resize', onResize);
      stopLoop();
      ctx.revert();
      director.dispose();
      directorRef.current = null;
    };
  }, [map, overlay, landmarks, startTraffic]);

  // 模拟实时车辆数的小幅增长
  useEffect(() => {
    if (!countersOn) return;
    const rng = createRandom(7);
    const id = window.setInterval(() => setTripBoost((n) => n + Math.round(rng.range(3, 24))), 2600);
    return () => window.clearInterval(id);
  }, [countersOn]);

  // 搜索：经 dataSource.searchLandmarks，接后端后换成远程实现即可
  useEffect(() => {
    const q = query.trim();
    if (!q) {
      setResults(null);
      return;
    }
    let live = true;
    const id = window.setTimeout(() => {
      dataSource.searchLandmarks(q).then((r) => live && setResults(r));
    }, 140);
    return () => {
      live = false;
      window.clearTimeout(id);
    };
  }, [query]);

  const ranked = useMemo(() => [...landmarks].sort((a, b) => b.metrics.activityIndex - a.metrics.activityIndex), [landmarks]);
  const tourStops = useMemo(() => TOUR_IDS.map((id) => landmarks.find((l) => l.id === id)).filter((l): l is Landmark => !!l), [landmarks]);
  const onOverlay = useCallback((o: MapLibreOverlay | null) => setOverlay(o), []);

  const fly = useCallback((l: Landmark) => void directorRef.current?.flyToLandmark(l), []);
  const toggleTour = () => {
    const d = directorRef.current;
    if (!d) return;
    if (tourStep !== null) d.haltTour();
    else void d.startTour(tourStops);
  };
  const showCard = active && (mode === 'flying' || mode === 'landmark');

  return (
    <div className="app" ref={rootRef} data-mode={mode}>
      <div className="map-stage">
        {style && (
          <MapView
            mapStyle={style}
            initialViewState={{ longitude: INTRO_VIEW.center[0], latitude: INTRO_VIEW.center[1], zoom: INTRO_VIEW.zoom, pitch: 0 }}
            minZoom={6}
            maxZoom={18}
            maxPitch={70}
            attributionControl={{ compact: true }}
            onLoad={(e) => setMap(e.target)}
            style={{ position: 'absolute', inset: 0 }}
          >
            <DeckOverlay onReady={onOverlay} />
          </MapView>
        )}
      </div>
      {map && <LandmarkMarkers map={map} landmarks={landmarks} activeId={active?.id ?? null} visible={mode !== 'intro'} onSelect={fly} />}

      <Brand
        landmarks={countersOn ? landmarks.length : 0}
        activeTrips={countersOn && overview ? overview.activeTrips + tripBoost : 0}
        avgSpeed={countersOn && overview ? overview.avgSpeedMph : 0}
      />

      <div className="controls hud-reveal">
        <form
          className="search"
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            if (results?.[0]) fly(results[0]);
          }}
        >
          <label htmlFor="place-search" className="visually-hidden">
            Search a landmark
          </label>
          <input
            id="place-search"
            type="search"
            placeholder="Search a landmark"
            autoComplete="off"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Escape' && setQuery('')}
          />
          <kbd aria-hidden>↵</kbd>
        </form>
        <button type="button" className={`btn btn--tour${tourStep !== null ? ' is-on' : ''}`} onClick={toggleTour} disabled={!map || tourStops.length === 0}>
          {tourStep !== null ? 'Stop tour' : 'Start tour'}
        </button>
        {mode !== 'overview' && mode !== 'intro' && (
          <button type="button" className="btn btn--ghost" onClick={() => void directorRef.current?.returnToOverview()}>
            Back to overview
          </button>
        )}
      </div>

      {tourStep !== null && <TourTrack stops={tourStops} step={tourStep} />}

      <LandmarkList landmarks={results ?? ranked} activeId={active?.id ?? null} emptyQuery={results ? query.trim() : null} onSelect={fly} />

      {showCard && <LandmarkCard key={active.id} landmark={active} status={mode === 'landmark' ? 'station' : 'approach'} />}

      <StatusBar offline={offline} />
    </div>
  );
}
