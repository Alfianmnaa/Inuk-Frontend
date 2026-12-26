import { describe, expect, it } from "vitest";

import { mapPalette } from "../components/landing/map/mapPalette";
import { buildChoroplethScale, formatRupiah } from "./choroplethScale";

const plain = (value: string): string => value.replace(/\u00a0/g, " ");

describe("buildChoroplethScale", () => {
  it("returns a single low-bin scale when there are no positive totals", () => {
    const scale = buildChoroplethScale([], "donation");

    expect(scale.bins).toHaveLength(1);
    expect(scale.bins[0].min).toBe(0);
    expect(scale.bins[0].max).toBe(0);
    expect(scale.bins[0].color).toBe(mapPalette.bins[0]);
    expect(scale.colorFor(0)).toBe(mapPalette.bins[0]);
    expect(scale.colorFor(100)).toBe(mapPalette.bins[0]);
  });

  it("ignores zero, negative, and non-finite totals", () => {
    const scale = buildChoroplethScale(
      [0, -10, Number.NaN, Number.POSITIVE_INFINITY],
      "infaq",
    );

    expect(scale.bins).toHaveLength(1);
    expect(scale.colorFor(Number.NaN)).toBe(mapPalette.bins[0]);
  });

  it("keeps an outlier in the top bin instead of flattening the rest", () => {
    const scale = buildChoroplethScale([10, 20, 30, 40, 1_000_000], "donation");

    expect(scale.bins).toHaveLength(5);
    expect(scale.bins.map((bin) => bin.max)).toEqual([10, 20, 30, 40, 1_000_000]);
    expect(scale.bins.map((bin) => bin.color)).toEqual([...mapPalette.bins]);
    expect(scale.colorFor(10)).toBe(mapPalette.bins[0]);
    expect(scale.colorFor(11)).toBe(mapPalette.bins[1]);
    expect(scale.colorFor(41)).toBe(mapPalette.bins[4]);
    expect(scale.colorFor(2_000_000)).toBe(mapPalette.bins[4]);
  });

  it("collapses bins when all totals are tied", () => {
    const scale = buildChoroplethScale([10, 10, 10, 10, 10], "donation");

    expect(scale.bins).toHaveLength(1);
    expect(scale.bins[0].min).toBe(0);
    expect(scale.bins[0].max).toBe(10);
    expect(scale.colorFor(10)).toBe(mapPalette.bins[0]);
    expect(scale.colorFor(100)).toBe(mapPalette.bins[0]);
  });

  it("collapses to two bins for two distinct totals", () => {
    const scale = buildChoroplethScale([10, 10, 20, 20], "infaq");

    expect(scale.bins).toHaveLength(2);
    expect(scale.bins.map((bin) => bin.max)).toEqual([10, 20]);
    expect(scale.colorFor(10)).toBe(mapPalette.bins[0]);
    expect(scale.colorFor(11)).toBe(mapPalette.bins[4]);
    expect(scale.colorFor(20)).toBe(mapPalette.bins[4]);
  });

  it("uses compact Rupiah range labels and palette colors", () => {
    const scale = buildChoroplethScale(
      [1_000_000, 2_000_000, 3_000_000, 4_000_000, 5_000_000],
      "donation",
    );

    expect(scale.bins).toHaveLength(5);
    expect(plain(scale.bins[0].label)).toContain("Rp");
    expect(plain(scale.bins[0].label)).toContain("jt");
    for (const bin of scale.bins) {
      expect(mapPalette.bins).toContain(bin.color);
    }
  });
});

describe("formatRupiah", () => {
  it("formats whole rupiah amounts with id-ID separators", () => {
    expect(plain(formatRupiah(1_500_000))).toBe("Rp 1.500.000");
    expect(plain(formatRupiah(0))).toBe("Rp 0");
  });
});
