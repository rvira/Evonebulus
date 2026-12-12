/**
 * 前端与数据源之间的契约。
 * 后端接入时只需要实现 DataSource（见 source.ts），这里的类型保持不变。
 * 坐标一律是 [经度, 纬度]（lng, lat），单位是度。
 */

export type LngLat = [lng: number, lat: number];

export type LandmarkCategory = 'campus' | 'retail' | 'park' | 'airport' | 'business';

/** Irvine 地标 */
export interface Landmark {
  id: string;
  name: string;
  category: LandmarkCategory;
  coordinates: LngLat;
  /** IANA 时区，如 "America/Los_Angeles"，用于显示当地时间 */
  timezone: string;
  /** 相关度分数 0–1（后端直接传 Tavily 搜索结果的 score），决定列表排序、地图圆点大小和颜色 */
  score: number;
  metrics: LandmarkMetrics;
}

/** 地标指标（目前是模拟值，后端可换成真实统计） */
export interface LandmarkMetrics {
  /** 综合活跃度 0–100（模拟指标，不参与排序） */
  activityIndex: number;
  /** 周边正在行驶的车辆数 */
  activeTrips: number;
  /** 周边平均车速，英里/小时 */
  avgSpeedMph: number;
  /** 每小时到访人次 */
  visitorsPerHour: number;
  /** 拥堵程度 0–100 */
  congestion: number;
  /** 最近 24 小时的活跃度走势，24 个数，0–100 */
  trend: number[];
}

/** 全市概览，显示在顶部统计 */
export interface CityOverview {
  name: string;
  /** 全景视角的中心 */
  center: LngLat;
  activeTrips: number;
  avgSpeedMph: number;
}

export type TripKind = 'vehicle' | 'transit' | 'courier';

/** 移动轨迹，喂给 TripsLayer */
export interface Trip {
  id: string;
  kind: TripKind;
  path: LngLat[];
  /** 与 path 一一对应，单位秒，从 0 开始，必须递增，且不要用 unix 时间戳（会丢精度） */
  timestamps: number[];
}

/** 数据源接口。所有方法都返回 Promise，方便以后换成 fetch。 */
export interface DataSource {
  getOverview(): Promise<CityOverview>;
  /** 地标列表；每个地标必须带 score（0–1），前端按它从高到低排序 */
  getLandmarks(): Promise<Landmark[]>;
  /**
   * 轨迹。前端默认优先用地图矢量瓦片里的真实道路生成轨迹（见 src/map/roadTrips.ts），
   * 取不到道路时才用这里返回的数据；后端若提供真实轨迹，也从这里返回。
   */
  getTrips(): Promise<Trip[]>;
  /** 搜索地标；返回按相关度排序的结果，每个结果同样带 score（Tavily 的 score 原样传入） */
  searchLandmarks(query: string): Promise<Landmark[]>;
}
