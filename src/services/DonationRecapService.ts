import axios from "axios";
import { Effect, Schema } from "effect";

import {
  DonationDataRecap,
  DonationRecapMonthsResponse,
  DonationRecapYearsResponse,
} from "../domain/donationRecap";

const VITE_API_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

export class RecapError extends Schema.TaggedError<RecapError>()(
  "RecapError",
  { message: Schema.String },
) {}

const toRecapError = (error: unknown, fallback: string): RecapError => {
  if (axios.isAxiosError(error)) {
    const body = error.response?.data as { message?: string; error?: string } | undefined;
    return new RecapError({ message: body?.message || body?.error || fallback });
  }
  if (error instanceof Error) {
    return new RecapError({ message: error.message });
  }
  return new RecapError({ message: fallback });
};

export interface DonationRecapParams {
  kecamatan?: string;
  desa_kelurahan?: string;
  year?: number;
  month?: number;
}

const normalizeRecapPayload = (raw: unknown): unknown => {
  if (raw == null) {
    return { name: "", total_donor: 0, total_donation: 0, kecamatan: [] };
  }
  if (typeof raw !== "object") return raw;

  const data = raw as Record<string, unknown>;
  const rawKecamatan = data.kecamatan;
  const kecamatan = Array.isArray(rawKecamatan)
    ? rawKecamatan.map((item) => {
        if (item == null || typeof item !== "object") return item;
        const kecamatanItem = item as Record<string, unknown>;
        return {
          ...kecamatanItem,
          desa_kelurahan: kecamatanItem.desa_kelurahan ?? [],
        };
      })
    : rawKecamatan ?? [];

  return { ...data, kecamatan };
};

const normalizeListPayload = (raw: unknown, key: "years" | "months"): unknown => {
  if (raw == null) return { [key]: [] };
  if (typeof raw !== "object") return raw;
  const data = raw as Record<string, unknown>;
  return { ...data, [key]: data[key] ?? [] };
};

export const fetchDonationRecapEffect = (
  params: DonationRecapParams = {},
): Effect.Effect<DonationDataRecap, RecapError> =>
  Effect.tryPromise({
    try: async () => {
      const currentYear = new Date().getFullYear();
      const year =
        typeof params.year === "number" && Number.isFinite(params.year) && params.year > 0
          ? params.year
          : currentYear;
      const query: Record<string, string | number> = { year };

      const kecamatan = params.kecamatan?.trim();
      if (kecamatan) query.kecamatan = kecamatan;

      const desaKelurahan = params.desa_kelurahan?.trim();
      if (desaKelurahan) query.desa_kelurahan = desaKelurahan;

      if (
        typeof params.month === "number" &&
        Number.isFinite(params.month) &&
        params.month > 0
      ) {
        query.month = params.month;
      }

      const response = await axios.get(`${VITE_API_URL}/donations-recap`, {
        params: query,
      });
      return Schema.decodeUnknownSync(DonationDataRecap)(
        normalizeRecapPayload(response.data),
      );
    },
    catch: (error) => toRecapError(error, "Gagal mengambil data rekap donasi."),
  });

export const fetchDonationRecapYearsEffect = (): Effect.Effect<number[], RecapError> =>
  Effect.tryPromise({
    try: async () => {
      const response = await axios.get(`${VITE_API_URL}/donations-recap/year`);
      const decoded = Schema.decodeUnknownSync(DonationRecapYearsResponse)(
        normalizeListPayload(response.data, "years"),
      );
      return [...decoded.years];
    },
    catch: (error) =>
      toRecapError(error, "Gagal mengambil data tahun yang tersedia. Silakan coba lagi."),
  });

export const fetchDonationRecapMonthsEffect = (
  year: number,
): Effect.Effect<number[], RecapError> =>
  Effect.tryPromise({
    try: async () => {
      const response = await axios.get(`${VITE_API_URL}/donations-recap/month`, {
        params: { year },
      });
      const decoded = Schema.decodeUnknownSync(DonationRecapMonthsResponse)(
        normalizeListPayload(response.data, "months"),
      );
      return [...decoded.months];
    },
    catch: (error) =>
      toRecapError(
        error,
        `Gagal mengambil data bulan yang tersedia untuk tahun ${year}. Silakan coba lagi.`,
      ),
  });
