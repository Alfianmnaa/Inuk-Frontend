#!/usr/bin/env python3
"""Build compact SVG geometry for the Kudus landing map from BIG boundaries."""

import json
import math
import urllib.parse
import urllib.request
from pathlib import Path

BIG_BASE = "https://geoservices.big.go.id/rbi/rest/services/BATASWILAYAH"
VIEWBOX_WIDTH = 800
VIEWBOX_HEIGHT = 1000
PADDING = 40
OUTPUT_VIEWBOX = {"minX": 110, "minY": 26, "width": 580, "height": 948}

LAYERS = {
    "kecamatan": ("BATAS_KECAMATAN_AR", "WADMKC,KDCPUM,WADMKK"),
    "desa": ("BATAS_DESAKEL_AR", "WADMKC,WADMKD,KDEPUM,WADMKK"),
}


def fetch_layer(layer: str, fields: str) -> list[dict]:
    params = {
        "where": "WADMKK='Kudus'",
        "outFields": fields,
        "returnGeometry": "true",
        "f": "geojson",
        "maxAllowableOffset": "0.0002",
        "geometryPrecision": "5",
    }
    url = f"{BIG_BASE}/{layer}/MapServer/0/query?{urllib.parse.urlencode(params)}"
    request = urllib.request.Request(url, headers={"User-Agent": "inuk-map-builder/1.0"})
    with urllib.request.urlopen(request, timeout=120) as response:
        return json.loads(response.read().decode())["features"]


def rings(geometry: dict) -> list[list[list[float]]]:
    if geometry["type"] == "Polygon":
        return geometry["coordinates"]
    if geometry["type"] == "MultiPolygon":
        return [ring for polygon in geometry["coordinates"] for ring in polygon]
    raise ValueError(f"Unsupported geometry type: {geometry['type']}")


def ring_area(ring: list[list[float]]) -> float:
    area = 0.0
    for index in range(len(ring) - 1):
        x1, y1 = ring[index][:2]
        x2, y2 = ring[index + 1][:2]
        area += x1 * y2 - x2 * y1
    return abs(area) / 2


def ring_centroid(ring: list[list[float]]) -> tuple[float, float]:
    area = 0.0
    cx = 0.0
    cy = 0.0
    for index in range(len(ring) - 1):
        x1, y1 = ring[index][:2]
        x2, y2 = ring[index + 1][:2]
        cross = x1 * y2 - x2 * y1
        area += cross
        cx += (x1 + x2) * cross
        cy += (y1 + y2) * cross
    if abs(area) < 1e-12:
        xs = [point[0] for point in ring]
        ys = [point[1] for point in ring]
        return sum(xs) / len(xs), sum(ys) / len(ys)
    return cx / (3 * area), cy / (3 * area)


def all_coordinates(features: list[dict]) -> list[tuple[float, float]]:
    coordinates: list[tuple[float, float]] = []
    for feature in features:
        for ring in rings(feature["geometry"]):
            coordinates.extend((point[0], point[1]) for point in ring)
    return coordinates


def build_projector(features: list[dict]):
    coordinates = all_coordinates(features)
    min_lon = min(point[0] for point in coordinates)
    max_lon = max(point[0] for point in coordinates)
    min_lat = min(point[1] for point in coordinates)
    max_lat = max(point[1] for point in coordinates)
    mean_lat = math.radians((min_lat + max_lat) / 2)
    lon_span = (max_lon - min_lon) * math.cos(mean_lat)
    lat_span = max_lat - min_lat
    scale = min(
        (VIEWBOX_WIDTH - 2 * PADDING) / lon_span,
        (VIEWBOX_HEIGHT - 2 * PADDING) / lat_span,
    )
    offset_x = (VIEWBOX_WIDTH - lon_span * scale) / 2
    offset_y = (VIEWBOX_HEIGHT - lat_span * scale) / 2

    def project(lon: float, lat: float) -> tuple[float, float]:
        x = offset_x + (lon - min_lon) * math.cos(mean_lat) * scale
        y = offset_y + (max_lat - lat) * scale
        return round(x, 1), round(y, 1)

    return project


def format_number(value: float) -> str:
    rounded = round(value, 1)
    if rounded == int(rounded):
        return str(int(rounded))
    return f"{rounded:.1f}"


def build_path(geometry: dict, project) -> tuple[str, dict, tuple[float, float]]:
    commands: list[str] = []
    bounds = [float("inf"), float("inf"), float("-inf"), float("-inf")]
    largest_ring = None
    largest_area = -1.0

    for ring in rings(geometry):
        if len(ring) < 3:
            continue
        projected = [project(point[0], point[1]) for point in ring]
        for x, y in projected:
            bounds[0] = min(bounds[0], x)
            bounds[1] = min(bounds[1], y)
            bounds[2] = max(bounds[2], x)
            bounds[3] = max(bounds[3], y)
        area = ring_area(ring)
        if area > largest_area:
            largest_area = area
            largest_ring = ring
        commands.append(f"M{format_number(projected[0][0])} {format_number(projected[0][1])}")
        for x, y in projected[1:-1]:
            commands.append(f"L{format_number(x)} {format_number(y)}")
        commands.append("Z")

    if largest_ring is None:
        raise ValueError("Geometry has no usable ring")

    label_x, label_y = project(*ring_centroid(largest_ring))
    region_bounds = {
        "x": round(bounds[0], 1),
        "y": round(bounds[1], 1),
        "width": round(bounds[2] - bounds[0], 1),
        "height": round(bounds[3] - bounds[1], 1),
    }
    return " ".join(commands), region_bounds, (label_x, label_y)


def to_region(feature: dict, project, include_kecamatan: bool) -> dict:
    properties = feature["properties"]
    path, bounds, label = build_path(feature["geometry"], project)
    region = {
        "id": properties.get("KDCPUM") or properties.get("KDEPUM"),
        "name": properties.get("WADMKD") or properties.get("WADMKC"),
        "path": path,
        "label": {"x": label[0], "y": label[1]},
        "bounds": bounds,
    }
    if include_kecamatan:
        region["kecamatan"] = properties.get("WADMKC")
    return region


def main() -> None:
    kecamatan_features = fetch_layer(*LAYERS["kecamatan"])
    desa_features = fetch_layer(*LAYERS["desa"])
    if len(kecamatan_features) != 9 or len(desa_features) != 132:
        raise ValueError(
            f"Unexpected Kudus feature count: {len(kecamatan_features)} kecamatan, "
            f"{len(desa_features)} desa"
        )

    project = build_projector(kecamatan_features + desa_features)
    kecamatan = sorted(
        [to_region(feature, project, False) for feature in kecamatan_features],
        key=lambda item: item["name"],
    )
    desa = sorted(
        [to_region(feature, project, True) for feature in desa_features],
        key=lambda item: (item["kecamatan"], item["name"]),
    )

    output = f'''// Generated by scripts/map/build_kudus_map.py from BIG boundaries.
import type {{ KudusMapData }} from "../components/landing/map/mapTypes";

export const KUDUS_MAP_SOURCE = "Badan Informasi Geospasial (BIG)";

export const kudusMapData: KudusMapData = {{
  viewBox: {json.dumps(OUTPUT_VIEWBOX)},
  kecamatan: {json.dumps(kecamatan, ensure_ascii=False, separators=(",", ":"))},
  desa: {json.dumps(desa, ensure_ascii=False, separators=(",", ":"))},
}};
'''
    target = Path("src/data/kudusMap.generated.ts")
    target.write_text(output)
    print(f"Wrote {target} ({len(output)} bytes), {len(kecamatan)} kecamatan, {len(desa)} desa")


if __name__ == "__main__":
    main()
