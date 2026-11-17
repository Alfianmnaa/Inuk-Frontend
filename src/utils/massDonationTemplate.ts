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

export const TEMPLATE_DATE_FORMAT = "dd/mm/yyyy hh:mm";

/** Maximum rows accepted by the mass-import endpoint. */
export const TEMPLATE_MAX_DATA_ROWS = 1000;

export interface MassDonationTemplateMetadata {
  generatedAt?: Date;
  userName?: string;
  subdistrict?: string;
  village?: string;
  donorCount?: number;
}

const XLSX_MIME =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;charset=UTF-8";

const pad = (value: number) => String(value).padStart(2, "0");

/** Formats a local date/time for the template metadata row. */
export const formatTemplateDateTime = (date: Date): string =>
  `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`;

const localDateSuffix = (date: Date): string =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

/** Builds the workbook that the user downloads and fills in. */
export const buildMassDonationTemplate = (
  donors: DonaturAPI[],
  metadata: MassDonationTemplateMetadata = {},
): Blob => {
  const generatedAt = metadata.generatedAt ?? new Date();
  const donorCount = metadata.donorCount ?? donors.length;
  const userName = metadata.userName?.trim() || "-";
  const region =
    [metadata.village?.trim(), metadata.subdistrict?.trim()]
      .filter(Boolean)
      .join(", ") || "-";

  const rows: (string | number | Date)[][] = [
    ["", "TEMPLATE INPUT DONASI MASSAL — INUK"],
    [
      "",
      `Petugas: ${userName}`,
      "",
      `Dibuat: ${formatTemplateDateTime(generatedAt)}`,
    ],
    [
      "",
      `Wilayah: ${region}`,
      "",
      `Jumlah Donatur: ${donorCount}`,
    ],
    [...TEMPLATE_HEADERS],
    ...donors.map((donor) => [
      donor.id,
      donor.kaleng,
      donor.name,
      donor.rw,
      donor.rt,
      "",
      generatedAt,
    ]),
  ];

  const worksheet = XLSX.utils.aoa_to_sheet(rows, { cellDates: true });
  worksheet["!cols"] = [
    { hidden: true },
    { wch: 16 },
    { wch: 28 },
    { wch: 6 },
    { wch: 6 },
    { wch: 16 },
    { wch: 18 },
  ];
  worksheet["!merges"] = [
    { s: { r: 0, c: 1 }, e: { r: 0, c: 6 } },
    { s: { r: 1, c: 1 }, e: { r: 1, c: 2 } },
    { s: { r: 1, c: 3 }, e: { r: 1, c: 6 } },
    { s: { r: 2, c: 1 }, e: { r: 2, c: 2 } },
    { s: { r: 2, c: 3 }, e: { r: 2, c: 6 } },
  ];
  worksheet["!rows"] = [
    { hpt: 22 },
    { hpt: 18 },
    { hpt: 18 },
    { hpt: 18 },
  ];

  const lastFormattedRowIndex =
    3 + Math.max(donors.length, TEMPLATE_MAX_DATA_ROWS);

  for (let row = 4; row <= lastFormattedRowIndex; row++) {
    const cellAddress = XLSX.utils.encode_cell({ r: row, c: 6 });
    const cell = worksheet[cellAddress];
    if (cell) {
      cell.z = TEMPLATE_DATE_FORMAT;
    } else {
      worksheet[cellAddress] = { t: "z", z: TEMPLATE_DATE_FORMAT };
    }
  }

  worksheet["!ref"] = XLSX.utils.encode_range({
    s: { r: 0, c: 0 },
    e: { r: lastFormattedRowIndex, c: 6 },
  });

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Input Donasi");

  const buffer = XLSX.write(workbook, { bookType: "xlsx", type: "array" });
  return new Blob([buffer], { type: XLSX_MIME });
};

/** Builds and downloads the template with a dated filename. */
export const downloadMassDonationTemplate = (
  donors: DonaturAPI[],
  metadata: MassDonationTemplateMetadata = {},
): void => {
  const generatedAt = metadata.generatedAt ?? new Date();
  saveAs(
    buildMassDonationTemplate(donors, { ...metadata, generatedAt }),
    `template_donasi_massal_${localDateSuffix(generatedAt)}.xlsx`,
  );
};
