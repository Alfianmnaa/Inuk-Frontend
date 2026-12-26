import { describe, expect, it } from "vitest";

import {
  canonicalRegionName,
  normalizeRegionName,
  villageKey,
} from "./regionNames";

describe("normalizeRegionName", () => {
  it("trims, lowercases, and collapses whitespace", () => {
    expect(normalizeRegionName("  Jati   Kulon  ")).toBe("jati kulon");
    expect(normalizeRegionName("KOTA KUDUS")).toBe("kota kudus");
  });

  it("maps the BIG Padurenan spelling to the DB Pedurenan key", () => {
    expect(normalizeRegionName("Padurenan")).toBe("pedurenan");
    expect(normalizeRegionName("  PADURENAN ")).toBe("pedurenan");
    expect(normalizeRegionName("Pedurenan")).toBe("pedurenan");
  });

  it("handles common punctuation deterministically", () => {
    expect(normalizeRegionName("Jati-Kulon")).toBe("jati kulon");
    expect(normalizeRegionName("Glagah Kulon.")).toBe("glagah kulon");
  });
});

describe("canonicalRegionName", () => {
  it("returns the canonical app spelling for aliases", () => {
    expect(canonicalRegionName("Padurenan")).toBe("Pedurenan");
    expect(canonicalRegionName("  padurenan ")).toBe("Pedurenan");
    expect(canonicalRegionName("Pedurenan")).toBe("Pedurenan");
  });

  it("normalizes other names while trimming and collapsing whitespace", () => {
    expect(canonicalRegionName("  Jati   Kulon ")).toBe("Jati Kulon");
    expect(canonicalRegionName("  jati   kulon ")).toBe("Jati Kulon");
    expect(canonicalRegionName("Bae")).toBe("Bae");
  });
});

describe("villageKey", () => {
  it("builds the same key for alias and canonical spellings", () => {
    expect(villageKey("Gebog", "Padurenan")).toBe("gebog|pedurenan");
    expect(villageKey("  GEBOG ", "Pedurenan")).toBe("gebog|pedurenan");
  });

  it("keeps different kecamatan apart", () => {
    expect(villageKey("Dawe", "Jepang")).not.toBe(villageKey("Mejobo", "Jepang"));
  });
});
