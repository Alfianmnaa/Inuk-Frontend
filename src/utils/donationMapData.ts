import type { MapAreaValue, MapValues } from "../components/landing/map/mapTypes";
import type {
  DonationDataRecap,
  KecamatanDataRecap,
} from "../domain/donationRecap";
import { normalizeRegionName, villageKey } from "./regionNames";

export type MapRegionValue = MapAreaValue;

export interface DonationKecamatanRow {
  name: string;
  total_donor: number;
  total_donation: number;
  percentage: number;
}

export interface DonationVillageRow {
  name: string;
  total_donor: number;
  total_donation: number;
  percentage: number;
}

export interface VillageSelection {
  kecamatan: string;
  desa: string;
}

export interface VillageSearchOption {
  desa: string;
  kecamatan: string;
}

const toAreaValue = (totalDonor: number, totalDonation: number): MapAreaValue => ({
  total: totalDonation,
  count: totalDonor,
  hasData: totalDonor > 0 || totalDonation > 0,
});

const addAreaValue = (
  values: Map<string, MapAreaValue>,
  key: string,
  value: MapAreaValue,
): void => {
  const existing = values.get(key);
  if (!existing) {
    values.set(key, value);
    return;
  }
  values.set(key, {
    total: existing.total + value.total,
    count: existing.count + value.count,
    hasData: existing.hasData || value.hasData,
  });
};

export function getKecamatanRecap(
  recap: DonationDataRecap | null,
  name: string,
): KecamatanDataRecap | null {
  if (!recap) return null;
  const target = normalizeRegionName(name);
  if (!target) return null;
  return (
    recap.kecamatan.find((kecamatan) => normalizeRegionName(kecamatan.name) === target) ??
    null
  );
}

export function buildDonationOverviewValues(
  recap: DonationDataRecap | null,
): MapValues {
  const values = new Map<string, MapAreaValue>();
  if (!recap) return values;

  for (const kecamatan of recap.kecamatan) {
    const key = normalizeRegionName(kecamatan.name);
    if (!key) continue;
    addAreaValue(
      values,
      key,
      toAreaValue(kecamatan.total_donor, kecamatan.total_donation),
    );
  }

  return values;
}

/**
 * Village values are keyed by normalized desa name.
 * The map renders only villages inside the selected kecamatan.
 */
export function buildDonationVillageValues(
  recap: DonationDataRecap | null,
  selectedKecamatan: string,
): MapValues {
  const values = new Map<string, MapAreaValue>();
  const kecamatan = getKecamatanRecap(recap, selectedKecamatan);
  if (!kecamatan) return values;

  for (const desa of kecamatan.desa_kelurahan) {
    const key = normalizeRegionName(desa.name);
    if (!key) continue;
    addAreaValue(values, key, toAreaValue(desa.total_donor, desa.total_donation));
  }

  return values;
}

export function buildDonationKecamatanRows(
  recap: DonationDataRecap | null,
): DonationKecamatanRow[] {
  if (!recap) return [];
  const total = recap.total_donation;
  return recap.kecamatan.map((kecamatan) => ({
    name: kecamatan.name,
    total_donor: kecamatan.total_donor,
    total_donation: kecamatan.total_donation,
    percentage: total > 0 ? (kecamatan.total_donation / total) * 100 : 0,
  }));
}

export function buildDonationVillageRows(
  recap: DonationDataRecap | null,
  selectedKecamatan: string,
  searchTerm = "",
): DonationVillageRow[] {
  const kecamatan = getKecamatanRecap(recap, selectedKecamatan);
  if (!kecamatan) return [];

  const query = normalizeRegionName(searchTerm);
  const total = kecamatan.total_donation;

  return kecamatan.desa_kelurahan
    .filter((desa) => query === "" || normalizeRegionName(desa.name).includes(query))
    .map((desa) => ({
      name: desa.name,
      total_donor: desa.total_donor,
      total_donation: desa.total_donation,
      percentage: total > 0 ? (desa.total_donation / total) * 100 : 0,
    }));
}

export function findVillageSelection(
  recap: DonationDataRecap | null,
  desaName: string,
): VillageSelection | null {
  if (!recap) return null;
  const target = normalizeRegionName(desaName);
  if (!target) return null;

  for (const kecamatan of recap.kecamatan) {
    const desa = kecamatan.desa_kelurahan.find(
      (item) => normalizeRegionName(item.name) === target,
    );
    if (desa) {
      return { kecamatan: kecamatan.name, desa: desa.name };
    }
  }

  return null;
}

export function buildVillageSearchOptions(
  recap: DonationDataRecap | null,
): VillageSearchOption[] {
  if (!recap) return [];

  const options = new Map<string, VillageSearchOption>();
  for (const kecamatan of recap.kecamatan) {
    for (const desa of kecamatan.desa_kelurahan) {
      const key = villageKey(kecamatan.name, desa.name);
      if (!options.has(key)) {
        options.set(key, { desa: desa.name, kecamatan: kecamatan.name });
      }
    }
  }

  return [...options.values()].sort((a, b) => {
    const byDesa = a.desa.localeCompare(b.desa, "id-ID");
    if (byDesa !== 0) return byDesa;
    return a.kecamatan.localeCompare(b.kecamatan, "id-ID");
  });
}
