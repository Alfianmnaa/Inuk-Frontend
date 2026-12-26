import { mapPalette } from "../components/landing/map/mapPalette";
import type { MapMetric } from "../components/landing/map/mapTypes";

export interface ChoroplethBin {
  color: string;
  label: string;
  min: number;
  max: number;
}

export interface ChoroplethScale {
  bins: ChoroplethBin[];
  colorFor(total: number): string;
}

const rupiahFormatter = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

const compactRupiahFormatter = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  notation: "compact",
  maximumFractionDigits: 1,
});

export function formatRupiah(value: number): string {
  return rupiahFormatter.format(value);
}

const formatCompactRupiah = (value: number): string => compactRupiahFormatter.format(value);

const formatRangeLabel = (min: number, max: number): string => {
  if (min === max) return formatCompactRupiah(max);
  return `${formatCompactRupiah(min)} – ${formatCompactRupiah(max)}`;
};

const paletteColors = mapPalette.bins;

const quantileThresholds = (sorted: readonly number[], binCount: number): number[] => {
  const thresholds: number[] = [];
  for (let index = 1; index < binCount; index++) {
    const quantile = index / binCount;
    const position = Math.min(
      sorted.length - 1,
      Math.max(0, Math.ceil(quantile * sorted.length) - 1),
    );
    thresholds.push(sorted[position]);
  }
  return thresholds;
};

const colorAt = (index: number, binCount: number): string => {
  if (binCount <= 1) return paletteColors[0];
  const paletteIndex = Math.round((index * (paletteColors.length - 1)) / (binCount - 1));
  return paletteColors[paletteIndex];
};

export function buildChoroplethScale(
  totals: readonly number[],
  metric: MapMetric,
): ChoroplethScale {
  void metric;

  const positive = totals
    .filter((value) => Number.isFinite(value) && value > 0)
    .sort((a, b) => a - b);

  if (positive.length === 0) {
    const color = paletteColors[0];
    const bins: ChoroplethBin[] = [
      { color, label: formatCompactRupiah(0), min: 0, max: 0 },
    ];
    return { bins, colorFor: () => color };
  }

  const max = positive[positive.length - 1];
  const thresholds = quantileThresholds(positive, paletteColors.length);
  const cutPoints = [...new Set([...thresholds, max])].sort((a, b) => a - b);
  const binCount = cutPoints.length;

  const bins: ChoroplethBin[] = cutPoints.map((cutPoint, index) => {
    const min = index === 0 ? 0 : cutPoints[index - 1];
    return {
      color: colorAt(index, binCount),
      label: formatRangeLabel(min, cutPoint),
      min,
      max: cutPoint,
    };
  });

  const colorFor = (total: number): string => {
    if (!Number.isFinite(total) || total <= 0) return bins[0].color;
    for (const bin of bins) {
      if (total <= bin.max) return bin.color;
    }
    return bins[bins.length - 1].color;
  };

  return { bins, colorFor };
}
