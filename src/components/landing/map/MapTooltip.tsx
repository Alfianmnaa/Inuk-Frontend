import { usePrefersReducedMotion } from "../../../hooks/usePrefersReducedMotion";
import { formatRupiah } from "../../../utils/choroplethScale";
import { mapPalette } from "./mapPalette";
import type { MapAreaValue, MapMetric } from "./mapTypes";

const TOOLTIP_WIDTH = 232;
const DATA_TOOLTIP_HEIGHT = 84;
const EMPTY_TOOLTIP_HEIGHT = 62;
const EDGE_GAP = 8;
const ANCHOR_GAP = 14;

const TOOLTIP_CSS = `
.kudus-map-tooltip {
  opacity: 1;
  transform: translateX(-50%) scale(1);
  transition: opacity 150ms cubic-bezier(0.23, 1, 0.32, 1), transform 150ms cubic-bezier(0.23, 1, 0.32, 1);
}
@starting-style {
  .kudus-map-tooltip {
    opacity: 0;
    transform: translateX(-50%) scale(0.97);
  }
}
.kudus-map-tooltip[data-reduced-motion="true"] {
  transform: translateX(-50%);
  transition: opacity 150ms ease-out;
}
@starting-style {
  .kudus-map-tooltip[data-reduced-motion="true"] {
    opacity: 0;
    transform: translateX(-50%);
  }
}
.kudus-map-tooltip[data-instant="true"] {
  transition-duration: 0ms;
}
`;

export interface MapTooltipProps {
  id: string;
  name: string;
  value: MapAreaValue | undefined;
  metric: MapMetric;
  anchorX: number;
  anchorY: number;
  containerWidth: number;
  containerHeight: number;
  instant: boolean;
}

export function MapTooltip({
  id,
  name,
  value,
  metric,
  anchorX,
  anchorY,
  containerWidth,
  containerHeight,
  instant,
}: MapTooltipProps) {
  const reducedMotion = usePrefersReducedMotion();
  const hasData = Boolean(value?.hasData);
  const total = value?.total ?? 0;
  const count = value?.count ?? 0;
  const unit = metric === "donation" ? "donatur" : "masjid";
  const tooltipHeight = hasData ? DATA_TOOLTIP_HEIGHT : EMPTY_TOOLTIP_HEIGHT;

  // The tooltip is clamped inside the map wrapper and flips below the pointer when there is not enough room above.
  const width = Math.min(TOOLTIP_WIDTH, Math.max(0, containerWidth - EDGE_GAP * 2));
  const halfWidth = width / 2;
  const minX = Math.min(halfWidth + EDGE_GAP, containerWidth / 2);
  const maxX = Math.max(containerWidth - halfWidth - EDGE_GAP, containerWidth / 2);
  const clampedX = Math.min(Math.max(anchorX, minX), maxX);

  const placeBelow = anchorY - ANCHOR_GAP - tooltipHeight < EDGE_GAP;
  const rawTop = placeBelow ? anchorY + ANCHOR_GAP : anchorY - ANCHOR_GAP - tooltipHeight;
  const maxTop = Math.max(EDGE_GAP, containerHeight - tooltipHeight - EDGE_GAP);
  const clampedTop = Math.min(Math.max(rawTop, EDGE_GAP), maxTop);

  return (
    <>
      <style>{TOOLTIP_CSS}</style>
      <div
        className="pointer-events-none absolute left-0 top-0 z-20"
        style={{
          transform: `translate3d(${clampedX}px, ${clampedTop}px, 0)`,
          maxWidth: "calc(100% - 16px)",
        }}
      >
        <div
          id={id}
          role="tooltip"
          data-instant={instant ? "true" : "false"}
          data-reduced-motion={reducedMotion ? "true" : "false"}
          className="kudus-map-tooltip w-[232px] max-w-full rounded-xl border bg-white px-3 py-2.5 shadow-lg"
          style={{
            borderColor: mapPalette.legendBorder,
            color: mapPalette.label,
            transformOrigin: placeBelow ? "top center" : "bottom center",
          }}
        >
          <p className="break-words text-sm font-semibold leading-snug">{name}</p>
          {hasData ? (
            <>
              <p
                className="mt-1 break-words text-sm font-bold leading-snug tabular-nums"
                style={{ color: mapPalette.focusStroke }}
              >
                {formatRupiah(total)}
              </p>
              <p
                className="mt-0.5 text-xs leading-snug tabular-nums"
                style={{ color: mapPalette.mutedLabel }}
              >
                {count.toLocaleString("id-ID")} {unit}
              </p>
            </>
          ) : (
            <p className="mt-1 text-xs leading-snug" style={{ color: mapPalette.mutedLabel }}>
              Belum ada data
            </p>
          )}
        </div>
      </div>
    </>
  );
}

export default MapTooltip;
