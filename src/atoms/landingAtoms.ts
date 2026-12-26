import * as Atom from "effect/reactivity/Atom";

import {
  fetchDonationRecapEffect,
  fetchDonationRecapMonthsEffect,
  fetchDonationRecapYearsEffect,
  type DonationRecapParams,
} from "../services/DonationRecapService";
import {
  fetchInfaqRecapEffect,
  fetchInfaqRecapPasaransEffect,
  fetchInfaqRecapYearsEffect,
  fetchPublicArticlesEffect,
} from "../services/LandingContentService";

export interface DonationRecapKeyParams {
  year?: number;
  month?: number;
  kecamatan?: string;
  desa_kelurahan?: string;
}

const currentYear = (): number => new Date().getFullYear();

const validYear = (value: number | undefined): number =>
  typeof value === "number" && Number.isFinite(value) && value > 0 ? value : currentYear();

const validMonth = (value: number | undefined): number =>
  typeof value === "number" && Number.isFinite(value) && value > 0 ? value : 0;

export const donationRecapKey = (params: DonationRecapKeyParams): string => {
  const year = validYear(params.year);
  const month = validMonth(params.month);
  const parts = ["donation-recap", `year=${year}`, `month=${month}`];

  const kecamatan = params.kecamatan?.trim();
  if (kecamatan) parts.push(`kecamatan=${encodeURIComponent(kecamatan)}`);

  const desaKelurahan = params.desa_kelurahan?.trim();
  if (desaKelurahan) {
    parts.push(`desa_kelurahan=${encodeURIComponent(desaKelurahan)}`);
  }

  return parts.join("|");
};

const decodeKeyPart = (value: string): string => {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
};

export const parseDonationRecapKey = (key: string): DonationRecapParams => {
  const fields = new Map<string, string>();
  const segments = key.split("|");
  const start = segments[0] === "donation-recap" ? 1 : 0;
  for (const segment of segments.slice(start)) {
    const separator = segment.indexOf("=");
    if (separator <= 0) continue;
    fields.set(segment.slice(0, separator), segment.slice(separator + 1));
  }

  const yearValue = Number(fields.get("year"));
  const monthValue = Number(fields.get("month") ?? "0");
  const kecamatan = fields.get("kecamatan");
  const desaKelurahan = fields.get("desa_kelurahan");

  return {
    year: validYear(yearValue),
    month: validMonth(monthValue),
    ...(kecamatan ? { kecamatan: decodeKeyPart(kecamatan) } : {}),
    ...(desaKelurahan ? { desa_kelurahan: decodeKeyPart(desaKelurahan) } : {}),
  };
};

export const donationRecapYearsAtom = Atom.make(fetchDonationRecapYearsEffect);

export const donationRecapMonthsAtom = Atom.family((year: number) =>
  Atom.make(fetchDonationRecapMonthsEffect(year)),
);

export const donationRecapAtom = Atom.family((key: string) =>
  Atom.make(fetchDonationRecapEffect(parseDonationRecapKey(key))),
);

export const publicArticlesAtom = Atom.make(fetchPublicArticlesEffect);

export const infaqRecapYearsAtom = Atom.make(fetchInfaqRecapYearsEffect);

export const infaqRecapPasaransAtom = Atom.family((year: number) =>
  Atom.make(fetchInfaqRecapPasaransEffect(year)),
);

export const infaqRecapAtom = Atom.family((pasaran: string) =>
  Atom.make(fetchInfaqRecapEffect(pasaran)),
);
