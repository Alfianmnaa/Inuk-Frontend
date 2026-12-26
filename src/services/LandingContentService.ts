import axios from "axios";
import { Effect, Schema } from "effect";

import { getArticles } from "./CMSService";
import {
  InfaqsRecapPasaransResponse,
  InfaqsRecapResponse,
  InfaqsRecapYearsResponse,
  PublicArticleList,
} from "../domain/landingContent";

const VITE_API_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

export class LandingContentError extends Schema.TaggedError<LandingContentError>()(
  "LandingContentError",
  { message: Schema.String },
) {}

const toLandingContentError = (error: unknown, fallback: string): LandingContentError => {
  if (axios.isAxiosError(error)) {
    const body = error.response?.data as { message?: string; error?: string } | undefined;
    return new LandingContentError({ message: body?.message || body?.error || fallback });
  }
  if (error instanceof Error) {
    return new LandingContentError({ message: error.message });
  }
  return new LandingContentError({ message: fallback });
};

const normalizeListPayload = (raw: unknown, key: "years" | "dates"): unknown => {
  if (raw == null) return { [key]: [] };
  if (typeof raw !== "object") return raw;
  const data = raw as Record<string, unknown>;
  return { ...data, [key]: data[key] ?? [] };
};

const normalizeInfaqRecapPayload = (raw: unknown): unknown => {
  if (raw == null) return null;
  if (typeof raw !== "object") return raw;

  const data = raw as Record<string, unknown>;
  const rawKecamatan = data.kecamatan;
  const kecamatan = Array.isArray(rawKecamatan)
    ? rawKecamatan.map((item) => {
        if (item == null || typeof item !== "object") return item;
        const kecamatanItem = item as Record<string, unknown>;
        const rawVillages = kecamatanItem.desa_kelurahan;
        const desa_kelurahan = Array.isArray(rawVillages)
          ? rawVillages.map((village) => {
              if (village == null || typeof village !== "object") return village;
              const villageItem = village as Record<string, unknown>;
              return { ...villageItem, masjid: villageItem.masjid ?? [] };
            })
          : rawVillages ?? [];
        return { ...kecamatanItem, desa_kelurahan };
      })
    : rawKecamatan ?? [];

  return { ...data, kecamatan };
};

export const fetchPublicArticlesEffect = (): Effect.Effect<
  PublicArticleList,
  LandingContentError
> =>
  Effect.tryPromise({
    try: async () => {
      const articles = await getArticles();
      return Schema.decodeUnknownSync(PublicArticleList)(articles);
    },
    catch: (error) => toLandingContentError(error, "Gagal memuat artikel."),
  });

export const fetchInfaqRecapYearsEffect = (): Effect.Effect<number[], LandingContentError> =>
  Effect.tryPromise({
    try: async () => {
      const response = await axios.get(`${VITE_API_URL}/infaqs-recap/year`);
      const decoded = Schema.decodeUnknownSync(InfaqsRecapYearsResponse)(
        normalizeListPayload(response.data, "years"),
      );
      return [...decoded.years];
    },
    catch: (error) =>
      toLandingContentError(error, "Gagal mengambil data tahun rekap infaq."),
  });

export const fetchInfaqRecapPasaransEffect = (
  year: number,
): Effect.Effect<string[], LandingContentError> =>
  Effect.tryPromise({
    try: async () => {
      const response = await axios.get(`${VITE_API_URL}/infaqs-recap/pasaran`, {
        params: { year },
      });
      const decoded = Schema.decodeUnknownSync(InfaqsRecapPasaransResponse)(
        normalizeListPayload(response.data, "dates"),
      );
      return [...decoded.dates];
    },
    catch: (error) =>
      toLandingContentError(
        error,
        `Gagal mengambil data pasaran infaq untuk tahun ${year}.`,
      ),
  });

export const fetchInfaqRecapEffect = (
  pasaran: string,
): Effect.Effect<InfaqsRecapResponse | null, LandingContentError> =>
  Effect.tryPromise({
    try: async () => {
      const response = await axios.get(`${VITE_API_URL}/infaqs-recap`, {
        params: { pasaran },
      });
      const normalized = normalizeInfaqRecapPayload(response.data);
      if (normalized == null) return null;
      return Schema.decodeUnknownSync(InfaqsRecapResponse)(normalized);
    },
    catch: (error) =>
      toLandingContentError(
        error,
        `Gagal mengambil data rekap infaq untuk pasaran ${pasaran}.`,
      ),
  });
