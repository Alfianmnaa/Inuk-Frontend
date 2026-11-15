import { describe, expect, it } from "vitest";
import { Schema } from "effect";

import {
  DonationImportResponse,
  DonationImportRow,
} from "./donationImport";

const UUID = "3f2504e0-4f89-41d3-9a0c-0305e82c3301";

const decodeRow = Schema.decodeUnknownSync(DonationImportRow);

describe("DonationImportRow", () => {
  it("decodes a valid row", () => {
    const row = decodeRow({
      donor_id: UUID,
      total: 50_000,
      date_time: "2026-01-15T00:00:00.000Z",
    });
    expect(row.donor_id).toBe(UUID);
    expect(row.total).toBe(50_000);
  });

  it("rejects a non-uuid donor_id", () => {
    expect(() =>
      decodeRow({ donor_id: "nope", total: 1000, date_time: "2026-01-15T00:00:00.000Z" }),
    ).toThrow();
  });

  it("rejects a non-positive total", () => {
    expect(() =>
      decodeRow({ donor_id: UUID, total: 0, date_time: "2026-01-15T00:00:00.000Z" }),
    ).toThrow();
  });
});

describe("DonationImportResponse", () => {
  it("decodes the backend response", () => {
    const response = Schema.decodeUnknownSync(DonationImportResponse)({
      inserted: 3,
      skipped: 1,
      message: "ok",
    });
    expect(response.inserted).toBe(3);
    expect(response.skipped).toBe(1);
  });
});
