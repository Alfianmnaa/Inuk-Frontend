import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import type { WorkSheet } from "xlsx";

import type { DonaturAPI } from "../services/DonaturService";
import { parseMassDonationFile } from "./massDonationParse";
import {
  buildMassDonationTemplate,
  formatTemplateDateTime,
  TEMPLATE_DATE_FORMAT,
  TEMPLATE_MAX_DATA_ROWS,
} from "./massDonationTemplate";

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

const readTemplate = async (blob: Blob): Promise<WorkSheet> => {
  const buffer = await blob.arrayBuffer();
  const workbook = XLSX.read(buffer, {
    type: "array",
    cellDates: true,
    cellNF: true,
    cellStyles: true,
  });
  return workbook.Sheets["Input Donasi"];
};

describe("buildMassDonationTemplate", () => {
  it("fills the metadata rows and formats the date column", async () => {
    const generatedAt = new Date(2026, 10, 16, 15, 30);
    const worksheet = await readTemplate(
      buildMassDonationTemplate([DONOR_A, DONOR_B], {
        generatedAt,
        userName: "Inputer",
        village: "Besito",
        subdistrict: "Gebog",
      }),
    );

    expect(worksheet["B1"]?.v).toBe("TEMPLATE INPUT DONASI MASSAL — INUK");
    expect(worksheet["B2"]?.v).toBe("Petugas: Inputer");
    expect(worksheet["D2"]?.v).toBe(
      `Dibuat: ${formatTemplateDateTime(generatedAt)}`,
    );
    expect(worksheet["B3"]?.v).toBe("Wilayah: Besito, Gebog");
    expect(worksheet["D3"]?.v).toBe("Jumlah Donatur: 2");

    expect(worksheet["A5"]?.v).toBe(DONOR_A.id);
    expect(worksheet["B5"]?.v).toBe(DONOR_A.kaleng);
    expect(worksheet["C5"]?.v).toBe(DONOR_A.name);
    expect(worksheet["A6"]?.v).toBe(DONOR_B.id);

    expect(worksheet["G5"]?.t).toBe("d");
    expect(worksheet["G6"]?.t).toBe("d");
    expect(worksheet["G5"]?.z).toBe(TEMPLATE_DATE_FORMAT);
    expect(worksheet["G6"]?.z).toBe(TEMPLATE_DATE_FORMAT);

    expect(worksheet["G8"]?.t).toBe("z");
    expect(worksheet["G8"]?.z).toBe(TEMPLATE_DATE_FORMAT);
    expect(worksheet["G1004"]?.t).toBe("z");
    expect(worksheet["G1004"]?.z).toBe(TEMPLATE_DATE_FORMAT);
    expect(worksheet["!ref"]).toBe(`A1:G${4 + TEMPLATE_MAX_DATA_ROWS}`);

    expect(worksheet["!cols"]?.[0]?.hidden).toBe(true);
    expect(worksheet["!merges"]).toEqual(
      expect.arrayContaining([
        { s: { r: 0, c: 1 }, e: { r: 0, c: 6 } },
        { s: { r: 1, c: 1 }, e: { r: 1, c: 2 } },
        { s: { r: 1, c: 3 }, e: { r: 1, c: 6 } },
        { s: { r: 2, c: 1 }, e: { r: 2, c: 2 } },
        { s: { r: 2, c: 3 }, e: { r: 2, c: 6 } },
      ]),
    );
  });

  it("uses placeholders when profile metadata is unavailable", async () => {
    const worksheet = await readTemplate(buildMassDonationTemplate([]));

    expect(worksheet["B2"]?.v).toBe("Petugas: -");
    expect(worksheet["B3"]?.v).toBe("Wilayah: -");
    expect(worksheet["D3"]?.v).toBe("Jumlah Donatur: 0");
    expect(String(worksheet["B1"]?.v)).not.toContain("Isi NOMINAL");
  });

  it("can be parsed with prefilled dates and a filled nominal", async () => {
    const generatedAt = new Date(2026, 10, 16, 15, 30);
    const blob = buildMassDonationTemplate([DONOR_A, DONOR_B], {
      generatedAt,
      userName: "Inputer",
      village: "Besito",
      subdistrict: "Gebog",
    });

    const buffer = await blob.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: "array", cellDates: true });
    const worksheet = workbook.Sheets["Input Donasi"];
    worksheet["F5"] = { t: "n", v: 50_000 };
    const output = XLSX.write(workbook, { bookType: "xlsx", type: "array" });
    const file = new File([output], "template.xlsx", {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });

    const result = await parseMassDonationFile(file, [DONOR_A, DONOR_B]);

    expect(result.templateError).toBeNull();
    expect(result.rows).toHaveLength(1);
    expect(result.rows[0].donorId).toBe(DONOR_A.id);
    expect(result.rows[0].total).toBe(50_000);
    expect(result.rows[0].dateTime.substring(0, 10)).toBe("2026-11-16");
    expect(result.issues).toHaveLength(0);
    expect(result.ignoredCount).toBe(1);
  });
});
