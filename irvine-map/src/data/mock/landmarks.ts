import type { LandmarkCategory, LngLat } from '../types';

export interface LandmarkSeed {
  id: string;
  name: string;
  category: LandmarkCategory;
  coordinates: LngLat;
  /** 模拟值的基准活跃度 */
  base: number;
}

/** 坐标已对照 OpenFreeMap 瓦片里的 poi / park / place 要素核对：UCI（改到 Aldrich Park 一带，原坐标落在生态保护区）、Spectrum、机场航站楼、Mason 公园中心、IBC 标注点按瓦片数据修正 */
export const LANDMARK_SEEDS: LandmarkSeed[] = [
  { id: 'uci', name: 'UC Irvine', category: 'campus', coordinates: [-117.8427, 33.6459], base: 82 },
  { id: 'spectrum', name: 'Irvine Spectrum Center', category: 'retail', coordinates: [-117.7467, 33.6527], base: 88 },
  { id: 'great-park', name: 'Orange County Great Park', category: 'park', coordinates: [-117.7404, 33.6717], base: 64 },
  { id: 'jwa', name: 'John Wayne Airport', category: 'airport', coordinates: [-117.8619, 33.6779], base: 91 },
  { id: 'mason', name: 'William R. Mason Regional Park', category: 'park', coordinates: [-117.8224, 33.6561], base: 52 },
  { id: 'ibc', name: 'Irvine Business Complex', category: 'business', coordinates: [-117.8461, 33.6875], base: 76 },
];
