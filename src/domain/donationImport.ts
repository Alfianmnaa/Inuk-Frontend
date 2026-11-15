import { Schema } from "effect";

/**
 * Wire contract for `POST /donations` (mass import).
 *
 * Mirrors the Go handler exactly: `donor_id` is a UUID owned by the caller,
 * `total` is an integer rupiah amount greater than zero, and `date_time` is an
 * RFC3339 timestamp. The same `date_time` also acts as the discriminator when
 * the same donor appears on more than one row.
 */
export const DonationImportRow = Schema.Struct({
  donor_id: Schema.String.check(Schema.isUUID()),
  total: Schema.Int.check(Schema.isGreaterThan(0)),
  date_time: Schema.String,
});

export type DonationImportRow = typeof DonationImportRow["Type"];

export const DonationImportPayload = Schema.Struct({
  donations: Schema.Array(DonationImportRow),
});

export type DonationImportPayload = typeof DonationImportPayload["Type"];

/**
 * Response from `POST /donations`. `skipped` counts rows whose idempotency
 * fingerprint already existed, so a retried import reports zero inserts.
 */
export const DonationImportResponse = Schema.Struct({
  inserted: Schema.Int,
  skipped: Schema.Int,
  message: Schema.String,
});

export type DonationImportResponse = typeof DonationImportResponse["Type"];
