import type { ChoroplethScale } from "../../../utils/choroplethScale";
import { mapPalette } from "./mapPalette";
import type { MapMetric } from "./mapTypes";

export interface MapLegendProps {
  scale: ChoroplethScale;
  metric: MapMetric;
}

export function MapLegend({ scale, metric }: MapLegendProps) {
  const title = metric === "donation" ? "Total Donasi" : "Total Infaq";

  return (
    <figure
      className="m-0 rounded-xl border bg-white/90 px-3 py-2.5"
      style={{ borderColor: mapPalette.legendBorder }}
    >
      <figcaption
        className="text-[11px] font-semibold uppercase leading-[14px] tracking-[0.08em]"
        style={{ color: mapPalette.mutedLabel }}
      >
        {title}
      </figcaption>
      <div className="mt-2 flex flex-wrap items-end gap-x-3 gap-y-2">
        {scale.bins.map((bin, index) => (
          <div key={`${bin.label}-${index}`} className="flex min-w-0 flex-col gap-1">
            <span
              className="h-2.5 w-10 rounded-[3px] border"
              style={{ backgroundColor: bin.color, borderColor: mapPalette.legendBorder }}
            />
            <span className="text-[11px] leading-[14px]" style={{ color: mapPalette.label }}>
              {bin.label}
            </span>
          </div>
        ))}
        <div className="flex min-w-0 flex-col gap-1">
          <span
            className="h-2.5 w-10 rounded-[3px] border"
            style={{
              backgroundColor: mapPalette.noData,
              backgroundImage: `repeating-linear-gradient(135deg, ${mapPalette.noData} 0px, ${mapPalette.noData} 3px, ${mapPalette.noDataStroke} 3px, ${mapPalette.noDataStroke} 4px)`,
              borderColor: mapPalette.noDataStroke,
            }}
          />
          <span className="text-[11px] leading-[14px]" style={{ color: mapPalette.mutedLabel }}>
            Belum ada data
          </span>
        </div>
      </div>
    </figure>
  );
}

export default MapLegend;
