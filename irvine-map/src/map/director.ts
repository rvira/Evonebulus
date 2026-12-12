import type { FlyToOptions, Map as MapLibreMap, PaddingOptions } from 'maplibre-gl';
import type { Landmark, LngLat } from '../data/types';
import { hashSeed } from '../lib/random';

/** intro 开场；overview 全景；flying 飞行中；landmark 停在某个地标；free 用户手动操作后的自由视角 */
export type Mode = 'intro' | 'overview' | 'flying' | 'landmark' | 'free';

export interface DirectorEvents {
  /** landmark 为当前飞往或停靠的地标，没有则 null */
  onMode(mode: Mode, landmark: Landmark | null): void;
  /** 巡航进度：当前站序号；等于站数时表示正在返回全景；null 表示没有巡航 */
  onTour(step: number | null): void;
  /** 被 HUD 面板挡住的边距；withCard 为 true 时把右侧信息卡也算进去 */
  getPadding(withCard: boolean): PaddingOptions;
}

interface View {
  center: LngLat;
  zoom: number;
  pitch: number;
  bearing: number;
}

/** 开场起点：南加州上空的平面地图 */
export const INTRO_VIEW: View = { center: [-117.95, 33.85], zoom: 7.6, pitch: 0, bearing: 0 };
/** Irvine 默认视角：建筑高度（render_height）只在 14 级瓦片里，所以拉近到 14.1 级，斜俯视 Jamboree Rd / Irvine Business Complex 一带的高楼 */
export const OVERVIEW: View = { center: [-117.84, 33.683], zoom: 14.1, pitch: 60, bearing: -35 };

const LANDMARK_ZOOM = 15.3;
const LANDMARK_PITCH = 60;
const FLY_MS = 3000;
const RETURN_MS = 3200;
const DWELL_MS = 4200;
const DWELL_TURN_DEG = 28;

/** 镜头导演：负责开场、飞向地标、返回全景和自动巡航。任何用户操作都会中断当前动作。 */
export class Director {
  mode: Mode = 'intro';
  private flight = 0;
  private flying = false;
  private cardShown = false;
  private tourId = 0;
  private touring = false;
  private disposers: (() => void)[] = [];

  constructor(
    private map: MapLibreMap,
    private events: DirectorEvents,
  ) {
    const container = map.getCanvasContainer();
    const onInput = () => this.handleUserInput();
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.key === 'Escape') {
        if (this.mode !== 'overview' && this.mode !== 'intro') void this.returnToOverview();
        return;
      }
      this.handleUserInput();
    };
    const opts = { passive: true } as const;
    container.addEventListener('pointerdown', onInput, opts);
    container.addEventListener('wheel', onInput, opts);
    container.addEventListener('touchstart', onInput, opts);
    window.addEventListener('keydown', onKey);
    this.disposers.push(() => {
      container.removeEventListener('pointerdown', onInput);
      container.removeEventListener('wheel', onInput);
      container.removeEventListener('touchstart', onInput);
      window.removeEventListener('keydown', onKey);
    });
  }

  get isTouring() {
    return this.touring;
  }

  /** 开场：从南加州上空推进、倾斜，落到 Irvine 全景 */
  async playIntro(duration: number) {
    this.map.jumpTo({ ...INTRO_VIEW, padding: this.events.getPadding(false) });
    const token = ++this.flight;
    const ok = await this.move('easeTo', {
      ...OVERVIEW,
      padding: this.events.getPadding(false),
      duration: duration * 1000,
      easing: (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
      essential: true,
    }, token);
    if (ok) this.setMode('overview', null);
  }

  async flyToLandmark(landmark: Landmark, viaTour = false): Promise<boolean> {
    if (!viaTour) this.stopTour();
    const token = ++this.flight;
    this.setMode('flying', landmark);
    const ok = await this.move('flyTo', {
      center: landmark.coordinates,
      zoom: LANDMARK_ZOOM,
      pitch: LANDMARK_PITCH,
      bearing: bearingFor(landmark),
      padding: this.events.getPadding(true),
      duration: FLY_MS,
      curve: 1.25,
      essential: true,
    }, token);
    if (!ok) return false;
    this.setMode('landmark', landmark);
    return true;
  }

  async returnToOverview(viaTour = false): Promise<boolean> {
    if (!viaTour) this.stopTour();
    const token = ++this.flight;
    this.setMode('flying', null);
    const ok = await this.move('flyTo', { ...OVERVIEW, padding: this.events.getPadding(false), duration: RETURN_MS, curve: 1.2, essential: true }, token);
    if (!ok) return false;
    this.setMode('overview', null);
    return true;
  }

  async startTour(stops: Landmark[]) {
    this.stopTour();
    this.touring = true;
    const id = ++this.tourId;
    for (let i = 0; i < stops.length; i++) {
      this.events.onTour(i);
      if (!(await this.flyToLandmark(stops[i], true)) || id !== this.tourId) return;
      const token = this.flight;
      const ok = await this.move('easeTo', {
        bearing: this.map.getBearing() + DWELL_TURN_DEG,
        duration: DWELL_MS,
        easing: (t: number) => t,
        essential: true,
      }, token);
      if (!ok || id !== this.tourId) return;
    }
    this.events.onTour(stops.length);
    await this.returnToOverview(true);
    if (id === this.tourId) {
      this.touring = false;
      this.events.onTour(null);
    }
  }

  stopTour() {
    if (!this.touring) return;
    this.touring = false;
    this.tourId++;
    this.events.onTour(null);
  }

  /** HUD 上的"停止巡航"：停在当前位置 */
  haltTour() {
    this.stopTour();
    this.cancelFlight();
  }

  dispose() {
    this.flight++;
    this.disposers.forEach((d) => d());
    this.disposers = [];
  }

  /** 窗口尺寸变化后按当前面板重新计算 padding；飞行中不打断，落地后的下一次移动会用新值 */
  refreshPadding() {
    if (this.flying || this.mode === 'intro') return;
    this.map.jumpTo({ padding: this.events.getPadding(this.cardShown) });
  }

  // ---------- 内部 ----------

  private handleUserInput() {
    this.stopTour();
    this.cancelFlight();
  }

  private cancelFlight() {
    if (!this.flying) return;
    this.flight++;
    this.flying = false;
    this.map.stop();
    this.setMode('free', null);
  }

  private setMode(mode: Mode, landmark: Landmark | null) {
    this.mode = mode;
    this.cardShown = landmark !== null;
    this.events.onMode(mode, landmark);
  }

  private move(kind: 'flyTo' | 'easeTo', options: FlyToOptions, token: number): Promise<boolean> {
    return new Promise((resolve) => {
      this.map.stop();
      if (token !== this.flight) return resolve(false);
      this.flying = true;
      this.map.once('moveend', () => {
        if (token === this.flight) this.flying = false;
        resolve(token === this.flight);
      });
      this.map[kind](options);
    });
  }
}

function bearingFor(landmark: Landmark) {
  return (hashSeed(landmark.id) % 100) - 50;
}
