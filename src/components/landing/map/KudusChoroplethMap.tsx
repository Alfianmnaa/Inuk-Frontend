import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import type {
  CSSProperties,
  KeyboardEvent as ReactKeyboardEvent,
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
  RefObject,
} from "react";
import { kudusMapData } from "../../../data/kudusMap.generated";
import { usePrefersReducedMotion } from "../../../hooks/usePrefersReducedMotion";
import { buildChoroplethScale, formatRupiah } from "../../../utils/choroplethScale";
import { normalizeRegionName } from "../../../utils/regionNames";
import { MapTooltip } from "./MapTooltip";
import { mapPalette } from "./mapPalette";
import type {
  MapAreaValue,
  MapLevel,
  MapMetric,
  MapRegionShape,
  MapValues,
  MapVillageShape,
} from "./mapTypes";

const VIEWBOX_MIN_X = kudusMapData.viewBox.minX;
const VIEWBOX_MIN_Y = kudusMapData.viewBox.minY;
const VIEWBOX_WIDTH = kudusMapData.viewBox.width;
const VIEWBOX_HEIGHT = kudusMapData.viewBox.height;
const VIEWBOX_CENTER_X = VIEWBOX_MIN_X + VIEWBOX_WIDTH / 2;
const VIEWBOX_CENTER_Y = VIEWBOX_MIN_Y + VIEWBOX_HEIGHT / 2;
const ZOOM_PADDING = 60;
const TOOLTIP_DELAY_MS = 120;
const OVERVIEW_LABEL_SIZE = 18;
const DETAIL_LABEL_SIZE = 15;
const ACTIVE_LABEL_SIZE = 16.5;
const LABEL_CHAR_WIDTH_RATIO = 0.58;
const LABEL_PADDING = 3;

const MAP_CSS = `
.kudus-map-wrapper:focus {
  outline: none;
}
.kudus-map-area {
  outline: none;
  cursor: pointer;
  transition: stroke 140ms ease, stroke-width 140ms ease;
}
@media (hover: hover) and (pointer: fine) {
  .kudus-map-area:hover {
    stroke: var(--kudus-focus-stroke, #064E3B);
    stroke-width: 2;
  }
}
.kudus-map-area:focus-visible {
  stroke: var(--kudus-focus-stroke, #064E3B);
  stroke-width: 2.5;
  filter: drop-shadow(0 0 3px rgba(6, 78, 59, 0.35));
}
@keyframes kudus-map-fade-in {
  from { opacity: 0; }
  to { opacity: 1; }
}
.kudus-map-detail-layer {
  animation: kudus-map-fade-in 160ms ease-out both;
}
.kudus-map-detail-labels {
  animation: kudus-map-fade-in 160ms ease-out 120ms both;
}
@media (prefers-reduced-motion: reduce) {
  .kudus-map-area {
    transition: none;
  }
  .kudus-map-detail-layer,
  .kudus-map-detail-labels {
    animation: none;
  }
}
`;

interface MapViewToken {
  level: MapLevel;
  selectedKecamatan: string;
}

interface ActiveTooltip {
  viewToken: MapViewToken;
  areaId: string;
  x: number;
  y: number;
  containerWidth: number;
  containerHeight: number;
  instant: boolean;
  source: "pointer" | "focus";
}

interface PendingHover {
  viewToken: MapViewToken;
  areaId: string;
  x: number;
  y: number;
  containerWidth: number;
  containerHeight: number;
}

interface DetailLabel {
  village: MapVillageShape;
  isActive: boolean;
  fontSize: number;
  fontWeight: number;
}

function formatAreaValue(value: MapAreaValue | undefined, metric: MapMetric): string {
  if (!value?.hasData) return "belum ada data";
  const unit = metric === "donation" ? "donatur" : "masjid";
  return `${formatRupiah(value.total)}, ${value.count.toLocaleString("id-ID")} ${unit}`;
}

export interface KudusChoroplethMapProps {
  level: MapLevel;
  selectedKecamatan: string;
  activeDesa: string | null;
  values: MapValues;
  metric: MapMetric;
  backButtonRef: RefObject<HTMLButtonElement | null>;
  onSelectKecamatan: (name: string) => void;
  onBackToKudus: () => void;
}

export function KudusChoroplethMap({
  level,
  selectedKecamatan,
  activeDesa,
  values,
  metric,
  backButtonRef,
  onSelectKecamatan,
  onBackToKudus,
}: KudusChoroplethMapProps) {
  const reducedMotion = usePrefersReducedMotion();
  const baseId = useId().replace(/[^a-zA-Z0-9_-]/g, "") || "map";
  const tooltipId = `kudus-map-tooltip-${baseId}`;
  const patternId = `kudus-no-data-${baseId}`;

  const rootRef = useRef<HTMLDivElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const tooltipRef = useRef<ActiveTooltip | null>(null);
  const hoverTimerRef = useRef<number | null>(null);
  const pendingHoverRef = useRef<PendingHover | null>(null);

  const [hoveredAreaId, setHoveredAreaId] = useState<string | null>(null);
  const [focusedAreaId, setFocusedAreaId] = useState<string | null>(null);
  const [tooltip, setTooltip] = useState<ActiveTooltip | null>(null);
  const shouldFocusBackRef = useRef(false);

  const viewToken = useMemo<MapViewToken>(
    () => ({ level, selectedKecamatan }),
    [level, selectedKecamatan],
  );

  const selectedShape = useMemo(() => {
    if (!selectedKecamatan) return undefined;
    const target = normalizeRegionName(selectedKecamatan);
    return (
      kudusMapData.kecamatan.find((area) => area.name === selectedKecamatan) ??
      kudusMapData.kecamatan.find((area) => normalizeRegionName(area.name) === target)
    );
  }, [selectedKecamatan]);
  const isDetail = level === "desa" && Boolean(selectedShape);

  const detailVillages = useMemo(
    () =>
      isDetail && selectedShape
        ? kudusMapData.desa.filter((village) => village.kecamatan === selectedShape.name)
        : [],
    [isDetail, selectedShape],
  );

  const visibleAreas: readonly MapRegionShape[] = isDetail ? detailVillages : kudusMapData.kecamatan;

  const areaById = useMemo(() => {
    const map = new Map<string, MapRegionShape>();
    for (const area of visibleAreas) {
      map.set(area.id, area);
    }
    return map;
  }, [visibleAreas]);

  const activeVillage = useMemo(() => {
    if (!isDetail || !activeDesa) return null;
    const target = normalizeRegionName(activeDesa);
    return (
      detailVillages.find((village) => village.name === activeDesa) ??
      detailVillages.find((village) => normalizeRegionName(village.name) === target) ??
      null
    );
  }, [isDetail, activeDesa, detailVillages]);

  const normalizedValues = useMemo(() => {
    const map = new Map<string, MapAreaValue>();
    for (const [key, value] of values) {
      map.set(normalizeRegionName(key), value);
    }
    return map;
  }, [values]);

  const valueFor = useCallback(
    (name: string): MapAreaValue | undefined =>
      values.get(name) ?? normalizedValues.get(normalizeRegionName(name)),
    [values, normalizedValues],
  );

  const scale = useMemo(() => {
    const totals: number[] = [];
    for (const area of visibleAreas) {
      const value = valueFor(area.name);
      if (value?.hasData) {
        totals.push(value.total);
      }
    }
    return buildChoroplethScale(totals, metric);
  }, [visibleAreas, valueFor, metric]);

  const zoom = useMemo(() => {
    if (!isDetail || !selectedShape) {
      return { scale: 1, tx: 0, ty: 0 };
    }
    const { x, y, width, height } = selectedShape.bounds;
    const availableWidth = VIEWBOX_WIDTH - ZOOM_PADDING * 2;
    const availableHeight = VIEWBOX_HEIGHT - ZOOM_PADDING * 2;
    const nextScale = Math.min(availableWidth / width, availableHeight / height);
    const centerX = x + width / 2;
    const centerY = y + height / 2;
    return {
      scale: nextScale,
      tx: VIEWBOX_CENTER_X - centerX * nextScale,
      ty: VIEWBOX_CENTER_Y - centerY * nextScale,
    };
  }, [isDetail, selectedShape]);

  const detailLabels = useMemo<DetailLabel[]>(() => {
    if (!isDetail) return [];
    const zoomScale = zoom.scale;
    const candidates = detailVillages.map((village) => {
      const isActive = activeVillage?.id === village.id;
      const fontSize = isActive ? ACTIVE_LABEL_SIZE : DETAIL_LABEL_SIZE;
      const fontWeight = isActive ? 700 : 500;
      const charRatio = isActive ? 0.62 : LABEL_CHAR_WIDTH_RATIO;
      const labelWidth = village.name.length * fontSize * charRatio;
      const labelHeight = fontSize * 1.15;
      const screenX = village.label.x * zoomScale + zoom.tx;
      const screenY = village.label.y * zoomScale + zoom.ty;
      const screenWidth = village.bounds.width * zoomScale;
      const screenHeight = village.bounds.height * zoomScale;
      return {
        village,
        isActive,
        fontSize,
        fontWeight,
        labelWidth,
        labelHeight,
        screenX,
        screenY,
        screenWidth,
        screenHeight,
        area: village.bounds.width * village.bounds.height,
      };
    });
    candidates.sort((a, b) => {
      if (a.isActive !== b.isActive) return a.isActive ? -1 : 1;
      return b.area - a.area;
    });
    const accepted: DetailLabel[] = [];
    const boxes: { x: number; y: number; width: number; height: number }[] = [];
    for (const candidate of candidates) {
      const fits =
        candidate.isActive ||
        (candidate.screenWidth >= candidate.labelWidth + 6 &&
          candidate.screenHeight >= candidate.labelHeight + 4 &&
          candidate.screenWidth >= 30 &&
          candidate.screenHeight >= 20);
      if (!fits) continue;
      const box = {
        x: candidate.screenX - candidate.labelWidth / 2 - LABEL_PADDING,
        y: candidate.screenY - candidate.labelHeight / 2 - LABEL_PADDING,
        width: candidate.labelWidth + LABEL_PADDING * 2,
        height: candidate.labelHeight + LABEL_PADDING * 2,
      };
      const overlaps = boxes.some(
        (other) =>
          box.x < other.x + other.width &&
          box.x + box.width > other.x &&
          box.y < other.y + other.height &&
          box.y + box.height > other.y,
      );
      if (overlaps) continue;
      boxes.push(box);
      accepted.push({
        village: candidate.village,
        isActive: candidate.isActive,
        fontSize: candidate.fontSize,
        fontWeight: candidate.fontWeight,
      });
    }
    return accepted;
  }, [isDetail, detailVillages, activeVillage, zoom]);

  const clearHoverTimer = useCallback(() => {
    if (hoverTimerRef.current !== null) {
      window.clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
  }, []);

  const hideTooltip = useCallback(() => {
    clearHoverTimer();
    pendingHoverRef.current = null;
    tooltipRef.current = null;
    setTooltip(null);
  }, [clearHoverTimer]);

  const viewTokenRef = useRef(viewToken);
  useEffect(() => {
    viewTokenRef.current = viewToken;
    if (hoverTimerRef.current !== null) {
      window.clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
    pendingHoverRef.current = null;
    tooltipRef.current = null;
    setTooltip(null);
    setHoveredAreaId(null);
    setFocusedAreaId(null);
    return () => {
      if (hoverTimerRef.current !== null) {
        window.clearTimeout(hoverTimerRef.current);
        hoverTimerRef.current = null;
      }
    };
  }, [viewToken]);

  const wasDetailRef = useRef(isDetail);
  useEffect(() => {
    const wasDetail = wasDetailRef.current;
    wasDetailRef.current = isDetail;
    if (wasDetail === isDetail) return;
    const root = rootRef.current;
    if (!root) return;
    const active = document.activeElement;
    const focusInside = active instanceof Node && root.contains(active);
    if (isDetail) {
      const shouldFocusBack = focusInside || shouldFocusBackRef.current;
      shouldFocusBackRef.current = false;
      if (shouldFocusBack) {
        backButtonRef.current?.focus({ preventScroll: true });
      }
      return;
    }
    if (focusInside || active === document.body || active === backButtonRef.current) {
      wrapperRef.current?.focus({ preventScroll: true });
    }
  }, [isDetail]);

  const showFocusTooltip = useCallback(
    (area: MapRegionShape) => {
      const wrapper = wrapperRef.current;
      if (!wrapper) return;
      clearHoverTimer();
      pendingHoverRef.current = null;
      const rect = wrapper.getBoundingClientRect();
      const x =
        (((area.label.x * zoom.scale + zoom.tx) - VIEWBOX_MIN_X) / VIEWBOX_WIDTH) *
        rect.width;
      const y =
        (((area.label.y * zoom.scale + zoom.ty) - VIEWBOX_MIN_Y) / VIEWBOX_HEIGHT) *
        rect.height;
      const next: ActiveTooltip = {
        viewToken,
        areaId: area.id,
        x,
        y,
        containerWidth: rect.width,
        containerHeight: rect.height,
        instant: false,
        source: "focus",
      };
      tooltipRef.current = next;
      setTooltip(next);
    },
    [clearHoverTimer, viewToken, zoom],
  );

  const handlePointerHover = useCallback(
    (event: ReactPointerEvent<SVGSVGElement>) => {
      if (event.pointerType === "touch") return;
      const wrapper = wrapperRef.current;
      if (!wrapper) return;
      const target = event.target instanceof Element ? event.target : null;
      const areaElement = target?.closest<SVGElement>("[data-area-id]");
      const rect = wrapper.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;

      if (!areaElement) {
        setHoveredAreaId(null);
        clearHoverTimer();
        pendingHoverRef.current = null;
        if (tooltipRef.current?.source === "pointer") {
          tooltipRef.current = null;
          setTooltip(null);
        }
        return;
      }

      const areaId = areaElement.getAttribute("data-area-id");
      const area = areaId ? areaById.get(areaId) : undefined;
      if (!area) return;

      setHoveredAreaId(area.id);

      const current =
        tooltipRef.current &&
        tooltipRef.current.viewToken === viewToken &&
        areaById.has(tooltipRef.current.areaId)
          ? tooltipRef.current
          : null;

      if (current) {
        const next: ActiveTooltip = {
          viewToken,
          areaId: area.id,
          x,
          y,
          containerWidth: rect.width,
          containerHeight: rect.height,
          instant: current.areaId === area.id ? current.instant : true,
          source: "pointer",
        };
        tooltipRef.current = next;
        setTooltip(next);
        return;
      }

      const pending = pendingHoverRef.current;
      if (pending && pending.viewToken === viewToken && pending.areaId === area.id) {
        pending.x = x;
        pending.y = y;
        pending.containerWidth = rect.width;
        pending.containerHeight = rect.height;
        return;
      }

      clearHoverTimer();
      pendingHoverRef.current = {
        viewToken,
        areaId: area.id,
        x,
        y,
        containerWidth: rect.width,
        containerHeight: rect.height,
      };
      // The first tooltip waits briefly to avoid flicker, while switching between adjacent areas reuses the open tooltip instantly.
      hoverTimerRef.current = window.setTimeout(() => {
        hoverTimerRef.current = null;
        const pendingArea = pendingHoverRef.current;
        pendingHoverRef.current = null;
        if (!pendingArea || pendingArea.viewToken !== viewTokenRef.current) return;
        const next: ActiveTooltip = {
          ...pendingArea,
          instant: false,
          source: "pointer",
        };
        tooltipRef.current = next;
        setTooltip(next);
      }, TOOLTIP_DELAY_MS);
    },
    [areaById, clearHoverTimer, viewToken],
  );

  const handlePointerLeave = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (event.pointerType === "touch") return;
      setHoveredAreaId(null);
      clearHoverTimer();
      pendingHoverRef.current = null;
      if (tooltipRef.current?.source === "pointer") {
        tooltipRef.current = null;
        setTooltip(null);
      }
    },
    [clearHoverTimer],
  );

  const handleSvgClick = useCallback(
    (event: ReactMouseEvent<SVGSVGElement>) => {
      if (event.target !== event.currentTarget) return;
      hideTooltip();
      setHoveredAreaId(null);
      setFocusedAreaId(null);
    },
    [hideTooltip],
  );

  const handleSelectKecamatan = useCallback(
    (name: string) => {
      hideTooltip();
      setHoveredAreaId(null);
      setFocusedAreaId(null);
      onSelectKecamatan(name);
    },
    [hideTooltip, onSelectKecamatan],
  );

  const handleRootKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLDivElement>) => {
      if (event.key !== "Escape") return;
      hideTooltip();
      setHoveredAreaId(null);
      if (level === "desa") {
        event.preventDefault();
        onBackToKudus();
      }
    },
    [hideTooltip, level, onBackToKudus],
  );

  const handleAreaFocus = useCallback(
    (area: MapRegionShape) => {
      setFocusedAreaId(area.id);
      showFocusTooltip(area);
    },
    [showFocusTooltip],
  );

  const handleAreaBlur = useCallback((areaId: string) => {
    setFocusedAreaId((previous) => (previous === areaId ? null : previous));
    if (tooltipRef.current?.source === "focus" && tooltipRef.current.areaId === areaId) {
      tooltipRef.current = null;
      setTooltip(null);
    }
  }, []);

  const handleOverviewKeyDown = useCallback(
    (event: ReactKeyboardEvent<SVGPathElement>, area: MapRegionShape) => {
      if (event.key !== "Enter" && event.key !== " " && event.key !== "Spacebar") return;
      event.preventDefault();
      shouldFocusBackRef.current = true;
      handleSelectKecamatan(area.name);
    },
    [handleSelectKecamatan],
  );

  const handleVillageClick = useCallback(
    (area: MapRegionShape, event: ReactMouseEvent<SVGPathElement>) => {
      const element = event.currentTarget;
      if (document.activeElement !== element && typeof element.focus === "function") {
        element.focus({ preventScroll: true });
      }
      showFocusTooltip(area);
    },
    [showFocusTooltip],
  );

  const handleVillageKeyDown = useCallback(
    (event: ReactKeyboardEvent<SVGPathElement>, area: MapRegionShape) => {
      if (event.key !== "Enter" && event.key !== " " && event.key !== "Spacebar") return;
      event.preventDefault();
      showFocusTooltip(area);
    },
    [showFocusTooltip],
  );

  const activeTooltip =
    tooltip && tooltip.viewToken === viewToken && areaById.has(tooltip.areaId) ? tooltip : null;
  const activeTooltipArea = activeTooltip ? areaById.get(activeTooltip.areaId) : undefined;
  const highlightedArea =
    (hoveredAreaId ? areaById.get(hoveredAreaId) : undefined) ??
    (focusedAreaId ? areaById.get(focusedAreaId) : undefined);

  const fillFor = (value: MapAreaValue | undefined): string => {
    if (value?.hasData) return scale.colorFor(value.total);
    return `url(#${patternId})`;
  };

  const rootStyle = {
    color: mapPalette.label,
    "--kudus-focus-stroke": mapPalette.focusStroke,
    "--kudus-hover-surface": "#F1F7F4",
  } as CSSProperties;

  const zoomStyle: CSSProperties = {
    // CSS transforms on SVG groups use viewBox user units, so translate and scale map directly from the generated viewBox.
    transform: `translate(${zoom.tx}px, ${zoom.ty}px) scale(${zoom.scale})`,
    transformOrigin: "0 0",
    transformBox: "view-box",
    transition: reducedMotion ? "none" : "transform 380ms cubic-bezier(0.77, 0.175, 0.175, 1)",
    willChange: "transform",
  };

  const overviewLayerStyle: CSSProperties = {
    opacity: isDetail ? 0 : 1,
    transition: reducedMotion ? "none" : "opacity 160ms ease-out",
    pointerEvents: isDetail ? "none" : "auto",
  };

  return (
    <div ref={rootRef} className="w-full" style={rootStyle} onKeyDown={handleRootKeyDown}>
      <style>{MAP_CSS}</style>
      <div
        ref={wrapperRef}
        tabIndex={-1}
        className="kudus-map-wrapper relative w-full rounded-2xl border"
        style={{ backgroundColor: mapPalette.background, borderColor: mapPalette.legendBorder }}
        onPointerLeave={handlePointerLeave}
      >
        <svg
          viewBox={`${VIEWBOX_MIN_X} ${VIEWBOX_MIN_Y} ${VIEWBOX_WIDTH} ${VIEWBOX_HEIGHT}`}
          preserveAspectRatio="xMinYMid meet"
          className="block h-auto w-full select-none"
          style={{ touchAction: "manipulation" }}
          role="group"
          aria-label={
            isDetail
              ? `Peta desa Kecamatan ${selectedShape?.name ?? selectedKecamatan}`
              : "Peta kecamatan Kabupaten Kudus"
          }
          onPointerMove={handlePointerHover}
          onPointerOver={handlePointerHover}
          onClick={handleSvgClick}
        >
          <defs>
            <pattern
              id={patternId}
              width="6"
              height="6"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(45)"
            >
              <rect width="6" height="6" fill={mapPalette.noData} />
              <line x1="3" y1="0" x2="3" y2="6" stroke={mapPalette.noDataStroke} strokeWidth="1.5" />
            </pattern>
          </defs>
          <g style={zoomStyle}>
            <g aria-hidden={isDetail ? "true" : undefined} style={overviewLayerStyle}>
              {kudusMapData.kecamatan.map((area) => {
                const value = valueFor(area.name);
                const hasData = Boolean(value?.hasData);
                return (
                  <path
                    key={area.id}
                    data-area-id={isDetail ? undefined : area.id}
                    d={area.path}
                    fill={fillFor(value)}
                    stroke={hasData ? mapPalette.borderStroke : mapPalette.noDataStroke}
                    strokeWidth={hasData ? 1 : 0.75}
                    strokeLinejoin="round"
                    vectorEffect="non-scaling-stroke"
                    className={isDetail ? undefined : "kudus-map-area"}
                    role={isDetail ? undefined : "button"}
                    tabIndex={isDetail ? undefined : 0}
                    aria-label={
                      isDetail
                        ? undefined
                        : `Kecamatan ${area.name}, ${formatAreaValue(value, metric)}`
                    }
                    aria-describedby={
                      !isDetail && activeTooltip?.areaId === area.id ? tooltipId : undefined
                    }
                    onClick={isDetail ? undefined : () => handleSelectKecamatan(area.name)}
                    onKeyDown={
                      isDetail ? undefined : (event) => handleOverviewKeyDown(event, area)
                    }
                    onFocus={isDetail ? undefined : () => handleAreaFocus(area)}
                    onBlur={isDetail ? undefined : () => handleAreaBlur(area.id)}
                  />
                );
              })}
              {!isDetail && highlightedArea && (
                <path
                  d={highlightedArea.path}
                  fill="none"
                  stroke={mapPalette.focusStroke}
                  strokeWidth={2.25}
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                  pointerEvents="none"
                />
              )}
              <g aria-hidden="true" pointerEvents="none">
                {kudusMapData.kecamatan.map((area) => (
                  <text
                    key={area.id}
                    x={area.label.x}
                    y={area.label.y}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize={OVERVIEW_LABEL_SIZE}
                    fontWeight={600}
                    fill={mapPalette.label}
                    stroke={mapPalette.background}
                    strokeWidth={3}
                    strokeLinejoin="round"
                    paintOrder="stroke"
                    style={{ userSelect: "none" }}
                  >
                    {area.name}
                  </text>
                ))}
              </g>
            </g>
            {isDetail && selectedShape && (
              <g
                key={selectedShape.id}
                className={reducedMotion ? undefined : "kudus-map-detail-layer"}
              >
                {detailVillages.map((village) => {
                  const value = valueFor(village.name);
                  const hasData = Boolean(value?.hasData);
                  const isActive = activeVillage?.id === village.id;
                  return (
                    <path
                      key={village.id}
                      data-area-id={village.id}
                      d={village.path}
                      fill={fillFor(value)}
                      stroke={hasData ? mapPalette.borderStroke : mapPalette.noDataStroke}
                      strokeWidth={hasData ? 1 : 0.75}
                      strokeLinejoin="round"
                      vectorEffect="non-scaling-stroke"
                      className="kudus-map-area"
                      role="img"
                      tabIndex={0}
                      aria-label={`Desa ${village.name}, ${formatAreaValue(value, metric)}`}
                      aria-current={isActive ? "true" : undefined}
                      aria-describedby={
                        activeTooltip?.areaId === village.id ? tooltipId : undefined
                      }
                      onClick={(event) => handleVillageClick(village, event)}
                      onKeyDown={(event) => handleVillageKeyDown(event, village)}
                      onFocus={() => handleAreaFocus(village)}
                      onBlur={() => handleAreaBlur(village.id)}
                    />
                  );
                })}
                {highlightedArea && highlightedArea.id !== activeVillage?.id && (
                  <path
                    d={highlightedArea.path}
                    fill="none"
                    stroke={mapPalette.focusStroke}
                    strokeWidth={2.25}
                    strokeLinejoin="round"
                    vectorEffect="non-scaling-stroke"
                    pointerEvents="none"
                  />
                )}
                {activeVillage && (
                  <path
                    d={activeVillage.path}
                    fill="none"
                    stroke={mapPalette.focusStroke}
                    strokeWidth={2.75}
                    strokeLinejoin="round"
                    vectorEffect="non-scaling-stroke"
                    pointerEvents="none"
                  />
                )}
                <g
                  aria-hidden="true"
                  pointerEvents="none"
                  className={reducedMotion ? undefined : "kudus-map-detail-labels"}
                >
                  {detailLabels.map(({ village, isActive, fontSize, fontWeight }) => (
                    <text
                      key={village.id}
                      x={village.label.x}
                      y={village.label.y}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize={fontSize / zoom.scale}
                      fontWeight={fontWeight}
                      fill={isActive ? mapPalette.focusStroke : mapPalette.label}
                      stroke={mapPalette.background}
                      strokeWidth={(isActive ? 3.5 : 3) / zoom.scale}
                      strokeLinejoin="round"
                      paintOrder="stroke"
                      style={{ userSelect: "none" }}
                    >
                      {village.name}
                    </text>
                  ))}
                </g>
              </g>
            )}
          </g>
        </svg>
        {activeTooltip && activeTooltipArea && (
          <MapTooltip
            id={tooltipId}
            name={activeTooltipArea.name}
            value={valueFor(activeTooltipArea.name)}
            metric={metric}
            anchorX={activeTooltip.x}
            anchorY={activeTooltip.y}
            containerWidth={activeTooltip.containerWidth}
            containerHeight={activeTooltip.containerHeight}
            instant={activeTooltip.instant}
          />
        )}
      </div>
    </div>
  );
}

export default KudusChoroplethMap;
