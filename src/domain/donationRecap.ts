import { Schema } from "effect";

export const DesaDataRecap = Schema.Struct({
  name: Schema.String,
  total_donor: Schema.Number,
  total_donation: Schema.Number,
});

export type DesaDataRecap = typeof DesaDataRecap["Type"];

export const KecamatanDataRecap = Schema.Struct({
  name: Schema.String,
  total_donor: Schema.Number,
  total_donation: Schema.Number,
  desa_kelurahan: Schema.mutable(Schema.Array(DesaDataRecap)),
});

export type KecamatanDataRecap = typeof KecamatanDataRecap["Type"];

export const DonationDataRecap = Schema.Struct({
  name: Schema.String,
  total_donor: Schema.Number,
  total_donation: Schema.Number,
  kecamatan: Schema.mutable(Schema.Array(KecamatanDataRecap)),
});

export type DonationDataRecap = typeof DonationDataRecap["Type"];

export const DonationRecapYearsResponse = Schema.Struct({
  years: Schema.mutable(Schema.Array(Schema.Number)),
});

export type DonationRecapYearsResponse = typeof DonationRecapYearsResponse["Type"];

export const DonationRecapMonthsResponse = Schema.Struct({
  months: Schema.mutable(Schema.Array(Schema.Number)),
});

export type DonationRecapMonthsResponse = typeof DonationRecapMonthsResponse["Type"];
