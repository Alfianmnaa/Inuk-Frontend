import axios from "axios";
import { Effect, Schema } from "effect";

import { getDonaturList, type DonaturAPI } from "./DonaturService";
import {
  DonationImportResponse,
  type DonationImportRow,
} from "../domain/donationImport";

const VITE_API_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

/** Typed failure for every mass-import operation. */
export class MassDonationError extends Schema.TaggedError<MassDonationError>()(
  "MassDonationError",
  { message: Schema.String },
) {}

const toMassDonationError = (error: unknown, fallback: string): MassDonationError => {
  if (axios.isAxiosError(error)) {
    const body = error.response?.data as { message?: string; error?: string } | undefined;
    return new MassDonationError({ message: body?.message || body?.error || fallback });
  }
  if (error instanceof Error) {
    return new MassDonationError({ message: error.message });
  }
  return new MassDonationError({ message: fallback });
};

/** Loads the current user's donors (used to build and validate the template). */
export const fetchDonorsEffect = (
  token: string,
): Effect.Effect<DonaturAPI[], MassDonationError> =>
  Effect.tryPromise({
    try: () => getDonaturList(token, ""),
    catch: (error) => toMassDonationError(error, "Gagal memuat daftar donatur."),
  });

/** Submits validated rows. The backend fingerprints each row for idempotency. */
export const importDonationsEffect = (
  token: string,
  rows: readonly DonationImportRow[],
): Effect.Effect<DonationImportResponse, MassDonationError> =>
  Effect.tryPromise({
    try: async () => {
      const response = await axios.post(
        `${VITE_API_URL}/donations`,
        { donations: rows },
        { headers: { Authorization: `Bearer ${token}` } },
      );
      return Schema.decodeUnknownSync(DonationImportResponse)(response.data);
    },
    catch: (error) => toMassDonationError(error, "Gagal mengirim data donasi."),
  });
