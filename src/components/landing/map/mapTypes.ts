export type MapMetric = "donation" | "infaq";

export type MapLevel = "kecamatan" | "desa";

export interface MapBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface MapPoint {
  x: number;
  y: number;
}

export interface MapRegionShape {
  id: string;
  name: string;
  path: string;
  label: MapPoint;
  bounds: MapBounds;
}

export interface MapVillageShape extends MapRegionShape {
  kecamatan: string;
}

export interface KudusMapData {
  viewBox: { minX: number; minY: number; width: number; height: number };
  kecamatan: MapRegionShape[];
  desa: MapVillageShape[];
}

export interface MapAreaValue {
  total: number;
  count: number;
  hasData: boolean;
}

export type MapValues = ReadonlyMap<string, MapAreaValue>;
