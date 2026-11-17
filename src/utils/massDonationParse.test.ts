import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";

import type { DonaturAPI } from "../services/DonaturService";
import {
  parseDateCell,
  parseMassDonationFile,
  parseRupiah,
  toImportRows,
} from "./massDonationParse";

const DONOR_A: DonaturAPI = {
  id: "11111111-1111-4111-8111-111111111111",
  user_id: "user-1",
  kaleng: "K-001",
  phone: "628123456789",
  name: "Budi",
  rw: 1,
  rt: 2,
};

const DONOR_B: DonaturAPI = {
  id: "22222222-2222-4222-8222-222222222222",
  user_id: "user-1",
  kaleng: "K-002",
  phone: "628123456780",
  name: "Siti",
  rw: 3,
  rt: 4,
};

describe("parseRupiah", () => {
  it("returns numbers untouched", () => {
    expect(parseRupiah(50000)).toBe(50000);
  });

  it("parses Indonesian formatting", () => {
    expect(parseRupiah("Rp 100.000")).toBe(100_000);
    expect(parseRupiah("1.250.000")).toBe(1_250_000);
    expect(parseRupiah("75,5")).toBe(76);
  });

  it("rejects empty and non-numeric input", () => {
    expect(parseRupiah("")).toBeNull();
    expect(parseRupiah("abc")).toBeNull();
    expect(parseRupiah(null)).toBeNull();
  });
});

describe("parseDateCell", () => {
  it("keeps Date objects", () => {
    const date = new Date("2026-01-15T00:00:00.000Z");
    expect(parseDateCell(date)).toEqual(date);
  });

  it("converts Excel serial numbers", () => {
    // 46037 => 2026-01-15
    const parsed = parseDateCell(46037);
    expect(parsed?.toISOString().substring(0, 10)).toBe("2026-01-15");
  });

  it("parses dd/mm/yyyy strings", () => {
    expect(parseDateCell("15/01/2026")?.toISOString().substring(0, 10)).toBe("2026-01-15");
  });

  it("rejects invalid values", () => {
    expect(parseDateCell("not-a-date")).toBeNull();
    expect(parseDateCell(null)).toBeNull();
  });
});

const buildWorkbookFile = (rows: unknown[][]): File => {
  const worksheet = XLSX.utils.aoa_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Input Donasi");
  const buffer = XLSX.write(workbook, { bookType: "xlsx", type: "array" });
  return new File([buffer], "template.xlsx", {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
};

describe("parseMassDonationFile", () => {
  const header = [
    "DONOR_ID",
    "NO KALENG",
    "NAMA DONATUR",
    "RW",
    "RT",
    "NOMINAL",
    "TANGGAL",
  ];

  it("splits valid rows from issues", async () => {
    const file = buildWorkbookFile([
      header,
      [DONOR_A.id, DONOR_A.kaleng, DONOR_A.name, 1, 2, 50_000, new Date("2026-01-15")],
      // duplicate donor, different date — must be allowed
      [DONOR_A.id, DONOR_A.kaleng, DONOR_A.name, 1, 2, 75_000, new Date("2026-01-16")],
      // unknown donor
      ["99999999-9999-4999-8999-999999999999", "K-999", "Ghost", 0, 0, 10_000, new Date("2026-01-15")],
      // missing nominal
      [DONOR_B.id, DONOR_B.kaleng, DONOR_B.name, 3, 4, "", new Date("2026-01-15")],
      // blank row ignored
      ["", "", "", "", "", "", ""],
    ]);

    const result = await parseMassDonationFile(file, [DONOR_A, DONOR_B]);

    expect(result.templateError).toBeNull();
    expect(result.rows).toHaveLength(2);
    expect(result.issues).toHaveLength(1);
    expect(result.ignoredCount).toBe(1);
    expect(result.rows[0].donorId).toBe(DONOR_A.id);
    expect(result.rows[0].dateTime).toBe("2026-01-15T00:00:00.000Z");
  });

  it("matches a copied visible row by NO KALENG when DONOR_ID is missing", async () => {
    const file = buildWorkbookFile([
      header,
      ["", DONOR_A.kaleng, DONOR_A.name, 1, 2, 50_000, new Date("2026-01-15")],
    ]);

    const result = await parseMassDonationFile(file, [DONOR_A, DONOR_B]);

    expect(result.issues).toHaveLength(0);
    expect(result.rows).toHaveLength(1);
    expect(result.rows[0].donorId).toBe(DONOR_A.id);
    expect(result.rows[0].donorName).toBe(DONOR_A.name);
  });

  it("still reports a row with a nominal but no donor identifier", async () => {
    const file = buildWorkbookFile([
      header,
      ["", "", "", 0, 0, 10_000, new Date("2026-01-15")],
    ]);

    const result = await parseMassDonationFile(file, [DONOR_A]);

    expect(result.rows).toHaveLength(0);
    expect(result.issues).toHaveLength(1);
    expect(result.issues[0].messages.join(" ")).toContain("Donatur tidak dikenal");
  });

  it("ignores prefilled-date rows without NOMINAL", async () => {
    const file = buildWorkbookFile([
      header,
      [DONOR_A.id, DONOR_A.kaleng, DONOR_A.name, 1, 2, "", new Date("2026-01-15")],
      [DONOR_B.id, DONOR_B.kaleng, DONOR_B.name, 3, 4, 25_000, new Date("2026-01-15")],
    ]);

    const result = await parseMassDonationFile(file, [DONOR_A, DONOR_B]);

    expect(result.rows).toHaveLength(1);
    expect(result.issues).toHaveLength(0);
    expect(result.ignoredCount).toBe(1);
  });

  it("flags a file without the expected header", async () => {
    const file = buildWorkbookFile([["a", "b"], ["c", "d"]]);
    const result = await parseMassDonationFile(file, [DONOR_A]);
    expect(result.templateError).not.toBeNull();
    expect(result.rows).toHaveLength(0);
  });
});

describe("toImportRows", () => {
  it("maps parsed rows to the wire payload", () => {
    const payload = toImportRows([
      {
        rowNumber: 2,
        donorId: DONOR_A.id,
        donorName: DONOR_A.name,
        total: 50000,
        dateTime: "2026-01-15T00:00:00.000Z",
      },
    ]);
    expect(payload).toEqual([
      { donor_id: DONOR_A.id, total: 50000, date_time: "2026-01-15T00:00:00.000Z" },
    ]);
  });
});
