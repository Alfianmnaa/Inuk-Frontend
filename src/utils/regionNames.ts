const REGION_ALIASES: Readonly<Record<string, string>> = {
  padurenan: "pedurenan",
};

const CANONICAL_DISPLAY_NAMES: Readonly<Record<string, string>> = {
  padurenan: "Pedurenan",
  pedurenan: "Pedurenan",
};

const titleCase = (value: string): string =>
  value
    .split(" ")
    .map((word) =>
      word.length > 0 ? `${word[0].toUpperCase()}${word.slice(1).toLowerCase()}` : word,
    )
    .join(" ");

export const normalizeRegionName = (name: string): string => {
  const base = name
    .normalize("NFKC")
    .trim()
    .toLowerCase()
    .replace(/[\u2010-\u2015-]+/g, " ")
    .replace(/[.,]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return REGION_ALIASES[base] ?? base;
};

export const canonicalRegionName = (name: string): string => {
  const key = normalizeRegionName(name);
  return CANONICAL_DISPLAY_NAMES[key] ?? titleCase(key);
};

export const villageKey = (kecamatan: string, desa: string): string =>
  `${normalizeRegionName(kecamatan)}|${normalizeRegionName(desa)}`;
