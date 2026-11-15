import * as XLSX from "xlsx";
import { Schema } from "effect";

import type { DonaturAPI } from "../services/DonaturService";
import { DonationImportRow } from "../domain/donationImport";

export interface ParsedDonationRow {
  rowNumber: number;
  donorId: string;
  donorName: string;
  total: number;
  dateTime: string; // RFC3339
}

export interface MassDonationRowIssue {
  rowNumber: number;
  donorLabel: string;
  messages: string[];
}

export interface MassDonationParseResult {
  rows: ParsedDonationRow[];
  issues: MassDonationRowIssue[];
  templateError: string | null;
}

const cellText = (value: unknown): string =>
  value === null || value === undefined ? "" : String(value).trim();

const normalize = (value: unknown): string => cellText(value).toUpperCase();

/**
 * Parses a nominal cell into an integer rupiah amount.
 * Accepts numbers and strings like "Rp 100.000", "100,000" or "100000".
 * Follows Indonesian conventions: "." is the thousands separator, "," the
 * decimal separator.
 */
export const parseRupiah = (value: unknown): number | null => {
  if (typeof value === "number") {
    return Number.isFinite(value) ? Math.round(value) : null;
  }
  if (typeof value !== "string") return null;

  const cleaned = value
    .trim()
    .toLowerCase()
    .replace(/rp|idr/g, "")
    .replace(/\s/g, "");
  if (cleaned === "") return null;

  const number = Number(cleaned.replace(/\./g, "").replace(/,/g, "."));
  return Number.isFinite(number) ? Math.round(number) : null;
};

const EXCEL_EPOCH_OFFSET_DAYS = 25569;

/** Parses a date cell (Date object, Excel serial number, or common strings). */
export const parseDateCell = (value: unknown): Date | null => {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }

  if (typeof value === "number") {
    if (!Number.isFinite(value)) return null;
    const millis = Math.round((value - EXCEL_EPOCH_OFFSET_DAYS) * 86_400_000);
    const date = new Date(millis);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  if (typeof value === "string") {
    const raw = value.trim();
    if (raw === "") return null;

    const parsed = new Date(raw);
    if (!Number.isNaN(parsed.getTime())) return parsed;

    const parts = raw.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
    if (parts) {
      const date = new Date(
        Date.UTC(Number(parts[3]), Number(parts[2]) - 1, Number(parts[1])),
      );
      return Number.isNaN(date.getTime()) ? null : date;
    }
    return null;
  }

  return null;
};

const decodeRow = Schema.decodeUnknownSync(DonationImportRow);

/**
 * Reads a filled template and splits its rows into valid ones and issues.
 * Invalid rows are reported to the user and never sent to the backend.
 */
export const parseMassDonationFile = async (
  file: File,
  donors: DonaturAPI[],
): Promise<MassDonationParseResult> => {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: "array", cellDates: true });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    return { rows: [], issues: [], templateError: "File tidak memiliki sheet." };
  }

  const sheet = workbook.Sheets[firstSheetName];
  const raw = XLSX.utils.sheet_to_json(sheet, {
    header: 1,
    raw: true,
    defval: null,
    blankrows: true,
  }) as unknown[][];

  const headerIndex = raw.findIndex((row) => {
    const cells = row.map(normalize);
    return cells.includes("DONOR_ID") && cells.includes("NOMINAL");
  });

  if (headerIndex < 0) {
    return {
      rows: [],
      issues: [],
      templateError:
        "Header tidak ditemukan. Pastikan file menggunakan template donasi massal.",
    };
  }

  const header = (raw[headerIndex] ?? []).map(normalize);
  const donorCol = header.indexOf("DONOR_ID");
  const totalCol = header.indexOf("NOMINAL");
  const dateCol = header.indexOf("TANGGAL");

  if (donorCol < 0 || totalCol < 0 || dateCol < 0) {
    return {
      rows: [],
      issues: [],
      templateError: "Kolom wajib (DONOR_ID, NOMINAL, TANGGAL) tidak lengkap.",
    };
  }

  const donorsById = new Map(donors.map((donor) => [donor.id.toLowerCase(), donor]));
  const rows: ParsedDonationRow[] = [];
  const issues: MassDonationRowIssue[] = [];

  for (let index = headerIndex + 1; index < raw.length; index++) {
    const cells = raw[index] ?? [];
    const donorId = cellText(cells[donorCol]);
    const totalCell = cells[totalCol];
    const dateCell = cells[dateCol];

    const isBlank =
      donorId === "" && cellText(totalCell) === "" && cellText(dateCell) === "";
    if (isBlank) continue;

    const rowNumber = index + 1;
    const donor = donorId ? donorsById.get(donorId.toLowerCase()) : undefined;
    const donorLabel = donor ? donor.name : donorId || "(kosong)";
    const messages: string[] = [];

    if (donorId === "") {
      messages.push("DONOR_ID kosong");
    } else if (!donor) {
      messages.push("Donatur tidak dikenal atau bukan milik Anda");
    }

    const total = parseRupiah(totalCell);
    if (total === null) {
      messages.push("NOMINAL tidak valid");
    } else if (total <= 0) {
      messages.push("NOMINAL harus lebih dari 0");
    }

    const date = parseDateCell(dateCell);
    if (date === null) {
      messages.push("TANGGAL tidak valid");
    }

    if (messages.length > 0 || total === null || date === null) {
      issues.push({ rowNumber, donorLabel, messages });
      continue;
    }

    try {
      const decoded = decodeRow({
        donor_id: donorId,
        total,
        date_time: date.toISOString(),
      });
      rows.push({
        rowNumber,
        donorId: decoded.donor_id,
        donorName: donorLabel,
        total: decoded.total,
        dateTime: decoded.date_time,
      });
    } catch (error) {
      issues.push({
        rowNumber,
        donorLabel,
        messages: [error instanceof Error ? error.message : "Baris tidak valid"],
      });
    }
  }

  return { rows, issues, templateError: null };
};

/** Maps parsed rows to the backend wire payload. */
export const toImportRows = (rows: ParsedDonationRow[]) =>
  rows.map((row) => ({
    donor_id: row.donorId,
    total: row.total,
    date_time: row.dateTime,
  }));
