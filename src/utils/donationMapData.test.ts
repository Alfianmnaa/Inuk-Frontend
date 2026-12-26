import { describe, expect, it } from "vitest";

import type { DonationDataRecap } from "../domain/donationRecap";
import {
  buildDonationKecamatanRows,
  buildDonationOverviewValues,
  buildDonationVillageRows,
  buildDonationVillageValues,
  buildVillageSearchOptions,
  findVillageSelection,
  getKecamatanRecap,
} from "./donationMapData";
import { normalizeRegionName } from "./regionNames";

const recap: DonationDataRecap = {
  name: "Kudus",
  total_donor: 10,
  total_donation: 1_000_000,
  kecamatan: [
    {
      name: "Gebog",
      total_donor: 6,
      total_donation: 600_000,
      desa_kelurahan: [
        { name: "Pedurenan", total_donor: 4, total_donation: 400_000 },
        { name: "Besito", total_donor: 2, total_donation: 200_000 },
      ],
    },
    {
      name: "Bae",
      total_donor: 4,
      total_donation: 400_000,
      desa_kelurahan: [
        { name: "Bae", total_donor: 4, total_donation: 400_000 },
      ],
    },
  ],
};

describe("buildDonationOverviewValues", () => {
  it("maps kecamatan totals keyed by normalized name", () => {
    const values = buildDonationOverviewValues(recap);

    expect(values.get("gebog")).toEqual({
      total: 600_000,
      count: 6,
      hasData: true,
    });
    expect(values.get("bae")).toEqual({
      total: 400_000,
      count: 4,
      hasData: true,
    });
  });

  it("aggregates duplicate normalized kecamatan entries", () => {
    const duplicateRecap: DonationDataRecap = {
      name: "Kudus",
      total_donor: 3,
      total_donation: 300,
      kecamatan: [
        {
          name: "Gebog",
          total_donor: 1,
          total_donation: 100,
          desa_kelurahan: [],
        },
        {
          name: "  gebog ",
          total_donor: 2,
          total_donation: 200,
          desa_kelurahan: [],
        },
      ],
    };

    expect(buildDonationOverviewValues(duplicateRecap).get("gebog")).toEqual({
      total: 300,
      count: 3,
      hasData: true,
    });
  });

  it("marks zero totals as no data and handles null recaps", () => {
    const emptyRecap: DonationDataRecap = {
      name: "Kudus",
      total_donor: 0,
      total_donation: 0,
      kecamatan: [
        {
          name: "Gebog",
          total_donor: 0,
          total_donation: 0,
          desa_kelurahan: [],
        },
      ],
    };

    expect(buildDonationOverviewValues(emptyRecap).get("gebog")).toEqual({
      total: 0,
      count: 0,
      hasData: false,
    });
    expect(buildDonationOverviewValues(null).size).toBe(0);
  });
});

describe("buildDonationVillageValues", () => {
  it("maps villages of the selected kecamatan keyed by normalized desa name", () => {
    const values = buildDonationVillageValues(recap, "Gebog");

    expect(values.get("pedurenan")).toEqual({
      total: 400_000,
      count: 4,
      hasData: true,
    });
    expect(values.get("besito")).toEqual({
      total: 200_000,
      count: 2,
      hasData: true,
    });
  });

  it("resolves the BIG Padurenan spelling to the Pedurenan value", () => {
    const values = buildDonationVillageValues(recap, "  gebog ");

    expect(values.get(normalizeRegionName("Padurenan"))).toEqual({
      total: 400_000,
      count: 4,
      hasData: true,
    });
  });

  it("aggregates duplicate normalized village entries", () => {
    const duplicateRecap: DonationDataRecap = {
      name: "Kudus",
      total_donor: 3,
      total_donation: 300,
      kecamatan: [
        {
          name: "Gebog",
          total_donor: 3,
          total_donation: 300,
          desa_kelurahan: [
            { name: "Pedurenan", total_donor: 1, total_donation: 100 },
            { name: "Padurenan", total_donor: 2, total_donation: 200 },
          ],
        },
      ],
    };

    expect(buildDonationVillageValues(duplicateRecap, "Gebog").get("pedurenan")).toEqual({
      total: 300,
      count: 3,
      hasData: true,
    });
  });

  it("returns an empty map for missing data", () => {
    expect(buildDonationVillageValues(recap, "Missing").size).toBe(0);
    expect(buildDonationVillageValues(null, "Gebog").size).toBe(0);
  });
});

describe("getKecamatanRecap", () => {
  it("finds a kecamatan case-insensitively with trimmed whitespace", () => {
    expect(getKecamatanRecap(recap, "  gebog ")?.name).toBe("Gebog");
  });

  it("returns null when missing", () => {
    expect(getKecamatanRecap(recap, "Missing")).toBeNull();
    expect(getKecamatanRecap(recap, "")).toBeNull();
    expect(getKecamatanRecap(null, "Gebog")).toBeNull();
  });
});

describe("buildDonationKecamatanRows", () => {
  it("builds overview rows with percentages of the recap total", () => {
    const rows = buildDonationKecamatanRows(recap);

    expect(rows).toHaveLength(2);
    expect(rows[0]).toEqual({
      name: "Gebog",
      total_donor: 6,
      total_donation: 600_000,
      percentage: 60,
    });
    expect(rows[1].percentage).toBe(40);
  });

  it("returns an empty list for a null recap", () => {
    expect(buildDonationKecamatanRows(null)).toEqual([]);
  });
});

describe("buildDonationVillageRows", () => {
  it("builds village rows with percentages of the kecamatan total", () => {
    const rows = buildDonationVillageRows(recap, "Gebog", "");

    expect(rows).toHaveLength(2);
    expect(rows[0].name).toBe("Pedurenan");
    expect(rows[0].percentage).toBeCloseTo((400_000 / 600_000) * 100);
    expect(rows[1].name).toBe("Besito");
  });

  it("filters by search term case-insensitively and through aliases", () => {
    expect(buildDonationVillageRows(recap, "Gebog", "ped").map((row) => row.name)).toEqual([
      "Pedurenan",
    ]);
    expect(
      buildDonationVillageRows(recap, "Gebog", "  PADURENAN ").map((row) => row.name),
    ).toEqual(["Pedurenan"]);
    expect(buildDonationVillageRows(recap, "Gebog", "zzz")).toEqual([]);
  });

  it("returns an empty list for missing kecamatan or null recap", () => {
    expect(buildDonationVillageRows(recap, "Missing", "")).toEqual([]);
    expect(buildDonationVillageRows(null, "Gebog", "")).toEqual([]);
  });
});

describe("findVillageSelection", () => {
  it("finds a village across kecamatan using the canonical name", () => {
    expect(findVillageSelection(recap, "Padurenan")).toEqual({
      kecamatan: "Gebog",
      desa: "Pedurenan",
    });
    expect(findVillageSelection(recap, "  besito ")).toEqual({
      kecamatan: "Gebog",
      desa: "Besito",
    });
  });

  it("returns null when the village is missing", () => {
    expect(findVillageSelection(recap, "Missing")).toBeNull();
    expect(findVillageSelection(null, "Bae")).toBeNull();
  });
});

describe("buildVillageSearchOptions", () => {
  it("returns options sorted by desa then kecamatan", () => {
    expect(buildVillageSearchOptions(recap)).toEqual([
      { desa: "Bae", kecamatan: "Bae" },
      { desa: "Besito", kecamatan: "Gebog" },
      { desa: "Pedurenan", kecamatan: "Gebog" },
    ]);
  });

  it("keeps same-named villages from different kecamatan", () => {
    const duplicateVillageRecap: DonationDataRecap = {
      name: "Kudus",
      total_donor: 0,
      total_donation: 0,
      kecamatan: [
        {
          name: "Mejobo",
          total_donor: 0,
          total_donation: 0,
          desa_kelurahan: [{ name: "Jepang", total_donor: 0, total_donation: 0 }],
        },
        {
          name: "Dawe",
          total_donor: 0,
          total_donation: 0,
          desa_kelurahan: [{ name: "Jepang", total_donor: 0, total_donation: 0 }],
        },
      ],
    };

    expect(buildVillageSearchOptions(duplicateVillageRecap)).toEqual([
      { desa: "Jepang", kecamatan: "Dawe" },
      { desa: "Jepang", kecamatan: "Mejobo" },
    ]);
  });

  it("returns an empty list for a null recap", () => {
    expect(buildVillageSearchOptions(null)).toEqual([]);
  });
});
