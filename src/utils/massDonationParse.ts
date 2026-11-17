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
  /** Rows with data but no NOMINAL; intentionally ignored. */
  ignoredCount: number;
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

const donorKey = (value: string) => value.trim().toLowerCase();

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
    return {
      rows: [],
      issues: [],
      ignoredCount: 0,
      templateError: "File tidak memiliki sheet.",
    };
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
      ignoredCount: 0,
      templateError:
        "Header tidak ditemukan. Pastikan file menggunakan template donasi massal.",
    };
  }

  const header = (raw[headerIndex] ?? []).map(normalize);
  const donorCol = header.indexOf("DONOR_ID");
  const kalengCol = header.indexOf("NO KALENG");
  const nameCol = header.indexOf("NAMA DONATUR");
  const totalCol = header.indexOf("NOMINAL");
  const dateCol = header.indexOf("TANGGAL");

  if (donorCol < 0 || totalCol < 0 || dateCol < 0) {
    return {
      rows: [],
      issues: [],
      ignoredCount: 0,
      templateError: "Kolom wajib (DONOR_ID, NOMINAL, TANGGAL) tidak lengkap.",
    };
  }

  const donorsById = new Map<string, DonaturAPI>();
  const donorsByKaleng = new Map<string, DonaturAPI[]>();

  for (const donor of donors) {
    donorsById.set(donorKey(donor.id), donor);
    const key = donorKey(donor.kaleng);
    if (!key) continue;
    const matches = donorsByKaleng.get(key) ?? [];
    matches.push(donor);
    donorsByKaleng.set(key, matches);
  }

  const rows: ParsedDonationRow[] = [];
  const issues: MassDonationRowIssue[] = [];
  let ignoredCount = 0;

  for (let index = headerIndex + 1; index < raw.length; index++) {
    const cells = raw[index] ?? [];
    const donorId = cellText(cells[donorCol]);
    const kaleng = kalengCol >= 0 ? cellText(cells[kalengCol]) : "";
    const donorNameCell = nameCol >= 0 ? cellText(cells[nameCol]) : "";
    const totalCell = cells[totalCol];
    const dateCell = cells[dateCol];
    const totalText = cellText(totalCell);

    const hasAnyData = cells.some((cell) => cellText(cell) !== "");
    if (!hasAnyData) continue;

    // The template pre-fills TANGGAL, so a row without NOMINAL is still
    // intentionally ignored instead of being reported as invalid.
    if (totalText === "") {
      ignoredCount++;
      continue;
    }

    const rowNumber = index + 1;

    let donor: DonaturAPI | undefined;
    let donorError: string | null = null;

    if (donorId) {
      donor = donorsById.get(donorKey(donorId));
    }

    if (!donor && kaleng) {
      const candidates = donorsByKaleng.get(donorKey(kaleng)) ?? [];
      if (candidates.length === 1) {
        donor = candidates[0];
      } else if (candidates.length > 1) {
        const nameMatch = candidates.find(
          (candidate) =>
            donorKey(candidate.name) === donorKey(donorNameCell),
        );
        if (nameMatch) {
          donor = nameMatch;
        } else {
          donorError = "NO KALENG ambigu, gunakan DONOR_ID";
        }
      }
    }

    if (!donor && !donorError) {
      if (!donorId && !kaleng) {
        donorError = "Donatur tidak dikenal (DONOR_ID/NO KALENG kosong)";
      } else if (donorId) {
        donorError = "Donatur tidak dikenal atau bukan milik Anda";
      } else {
        donorError = "NO KALENG tidak ditemukan";
      }
    }

    const donorLabel =
      donor?.name || donorNameCell || kaleng || donorId || "(kosong)";
    const messages: string[] = [];

    if (donorError) {
      messages.push(donorError);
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

    if (!donor || messages.length > 0 || total === null || date === null) {
      issues.push({ rowNumber, donorLabel, messages });
      continue;
    }

    try {
      const decoded = decodeRow({
        donor_id: donor.id,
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

  return { rows, issues, ignoredCount, templateError: null };
};

/** Maps parsed rows to the backend wire payload. */
export const toImportRows = (rows: ParsedDonationRow[]) =>
  rows.map((row) => ({
    donor_id: row.donorId,
    total: row.total,
    date_time: row.dateTime,
  }));
