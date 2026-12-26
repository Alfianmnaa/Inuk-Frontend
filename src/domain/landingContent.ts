import { Schema } from "effect";

export const PublicArticle = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  slug: Schema.String,
  status: Schema.String,
  header_image_url: Schema.NullOr(Schema.String),
  header_image_alt: Schema.NullOr(Schema.String),
  header_image_caption: Schema.NullOr(Schema.String),
  published_at: Schema.NullOr(Schema.String),
  updated_at: Schema.String,
  tags: Schema.mutable(Schema.Array(Schema.String)),
});

export type PublicArticle = typeof PublicArticle["Type"];

export const PublicArticleList = Schema.mutable(Schema.Array(PublicArticle));

export type PublicArticleList = typeof PublicArticleList["Type"];

export const InfaqsRecapYearsResponse = Schema.Struct({
  years: Schema.mutable(Schema.Array(Schema.Number)),
});

export type InfaqsRecapYearsResponse = typeof InfaqsRecapYearsResponse["Type"];

export const InfaqsRecapPasaransResponse = Schema.Struct({
  dates: Schema.mutable(Schema.Array(Schema.String)),
});

export type InfaqsRecapPasaransResponse = typeof InfaqsRecapPasaransResponse["Type"];

export const InfaqsRecapMasjid = Schema.Struct({
  name: Schema.String,
  total_infaq: Schema.Number,
});

export type InfaqsRecapMasjid = typeof InfaqsRecapMasjid["Type"];

export const InfaqsRecapVillage = Schema.Struct({
  name: Schema.String,
  total_masjid: Schema.Number,
  total_infaq: Schema.Number,
  masjid: Schema.mutable(Schema.Array(InfaqsRecapMasjid)),
});

export type InfaqsRecapVillage = typeof InfaqsRecapVillage["Type"];

export const InfaqsRecapKecamatan = Schema.Struct({
  name: Schema.String,
  total_masjid: Schema.Number,
  total_infaq: Schema.Number,
  desa_kelurahan: Schema.mutable(Schema.Array(InfaqsRecapVillage)),
});

export type InfaqsRecapKecamatan = typeof InfaqsRecapKecamatan["Type"];

export const InfaqsRecapResponse = Schema.Struct({
  name: Schema.String,
  total_masjid: Schema.Number,
  total_infaq: Schema.Number,
  kecamatan: Schema.mutable(Schema.Array(InfaqsRecapKecamatan)),
});

export type InfaqsRecapResponse = typeof InfaqsRecapResponse["Type"];
