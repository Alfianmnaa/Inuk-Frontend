import { describe, expect, it } from "vitest";
import { Schema } from "effect";

import {
  DonationDataRecap,
  DonationRecapMonthsResponse,
  DonationRecapYearsResponse,
} from "./donationRecap";

const decodeRecap = Schema.decodeUnknownSync(DonationDataRecap);
const decodeYears = Schema.decodeUnknownSync(DonationRecapYearsResponse);
const decodeMonths = Schema.decodeUnknownSync(DonationRecapMonthsResponse);

describe("DonationDataRecap", () => {
  it("decodes a nested recap response", () => {
    const recap = decodeRecap({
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
          ],
        },
      ],
    });

    expect(recap.name).toBe("Kudus");
    expect(recap.kecamatan[0].desa_kelurahan[0].name).toBe("Pedurenan");
  });

  it("rejects a recap without the kecamatan array", () => {
    expect(() =>
      decodeRecap({
        name: "Kudus",
        total_donor: 0,
        total_donation: 0,
      }),
    ).toThrow();
  });

  it("rejects non-numeric totals", () => {
    expect(() =>
      decodeRecap({
        name: "Kudus",
        total_donor: "10",
        total_donation: 0,
        kecamatan: [],
      }),
    ).toThrow();
  });
});

describe("DonationRecapYearsResponse", () => {
  it("decodes available years", () => {
    expect(decodeYears({ years: [2024, 2025, 2026] }).years).toEqual([
      2024, 2025, 2026,
    ]);
  });

  it("rejects a missing years array", () => {
    expect(() => decodeYears({})).toThrow();
  });
});

describe("DonationRecapMonthsResponse", () => {
  it("decodes available months", () => {
    expect(decodeMonths({ months: [1, 2, 12] }).months).toEqual([1, 2, 12]);
  });

  it("rejects non-numeric months", () => {
    expect(() => decodeMonths({ months: ["1"] })).toThrow();
  });
});
