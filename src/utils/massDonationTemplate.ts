import * as XLSX from "xlsx";
import { saveAs } from "file-saver";

import type { DonaturAPI } from "../services/DonaturService";

/**
 * Template layout. `DONOR_ID` is the join point back to the backend and is
 * hidden so the file stays readable; the user only fills `NOMINAL` and
 * `TANGGAL` (and may delete or duplicate donor rows — duplicates are told
 * apart by `TANGGAL`).
 */
export const TEMPLATE_HEADERS = [
  "DONOR_ID",
  "NO KALENG",
  "NAMA DONATUR",
  "RW",
  "RT",
  "NOMINAL",
  "TANGGAL",
] as const;

const XLSX_MIME =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;charset=UTF-8";

/** Builds the workbook that the user downloads and fills in. */
export const buildMassDonationTemplate = (donors: DonaturAPI[]): Blob => {
  const rows: (string | number)[][] = [
    ["TEMPLATE INPUT DONASI MASSAL"],
    ["Isi kolom NOMINAL dan TANGGAL. Baris tanpa NOMINAL akan diabaikan."],
    [],
    [...TEMPLATE_HEADERS],
    ...donors.map((donor) => [
      donor.id,
      donor.kaleng,
      donor.name,
      donor.rw,
      donor.rt,
      "",
      "",
    ]),
  ];

  const worksheet = XLSX.utils.aoa_to_sheet(rows);
  worksheet["!cols"] = [
    { hidden: true },
    { wch: 14 },
    { wch: 28 },
    { wch: 6 },
    { wch: 6 },
    { wch: 16 },
    { wch: 16 },
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Input Donasi");

  const buffer = XLSX.write(workbook, { bookType: "xlsx", type: "array" });
  return new Blob([buffer], { type: XLSX_MIME });
};

/** Builds and downloads the template with a dated filename. */
export const downloadMassDonationTemplate = (donors: DonaturAPI[]): void => {
  const dateSuffix = new Date().toISOString().substring(0, 10);
  saveAs(buildMassDonationTemplate(donors), `template_donasi_massal_${dateSuffix}.xlsx`);
};
