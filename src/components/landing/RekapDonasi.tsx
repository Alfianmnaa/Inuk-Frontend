import React, { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { ChevronLeft } from "lucide-react";
import { FaMapMarkedAlt, FaSpinner } from "react-icons/fa";
import { useAtomRefresh, useAtomValue } from "@effect/atom-react";
import { AsyncResult } from "effect/reactivity";

import {
  donationRecapAtom,
  donationRecapKey,
  donationRecapMonthsAtom,
  donationRecapYearsAtom,
} from "../../atoms/landingAtoms";
import { buildChoroplethScale } from "../../utils/choroplethScale";
import {
  buildDonationKecamatanRows,
  buildDonationOverviewValues,
  buildDonationVillageRows,
  buildDonationVillageValues,
  buildVillageSearchOptions,
  getKecamatanRecap,
} from "../../utils/donationMapData";
import { DonationRecapFilters } from "./donation/DonationRecapFilters";
import { DonationRecapTable } from "./donation/DonationRecapTable";
import { KudusChoroplethMap } from "./map/KudusChoroplethMap";
import { MapLegend } from "./map/MapLegend";
import { mapPalette } from "./map/mapPalette";

const sectionVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.45, ease: "easeOut" as const },
  },
};

const RekapDonasi: React.FC = () => {
  const currentDate = new Date();
  const currentYear = currentDate.getFullYear();

  const [selectedMonth, setSelectedMonth] = useState(0);
  const [selectedYear, setSelectedYear] = useState(currentYear);
  const [selectedKecamatan, setSelectedKecamatan] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [activeDesa, setActiveDesa] = useState<string | null>(null);
  const backButtonRef = useRef<HTMLButtonElement>(null);

  const recapKey = donationRecapKey({ year: selectedYear, month: selectedMonth });
  const recapAtom = donationRecapAtom(recapKey);
  const yearsResult = useAtomValue(donationRecapYearsAtom);
  const monthsResult = useAtomValue(donationRecapMonthsAtom(selectedYear));
  const recapResult = useAtomValue(recapAtom);
  const refreshRecap = useAtomRefresh(recapAtom);

  const availableYears = AsyncResult.isSuccess(yearsResult) ? yearsResult.value : [];
  const availableMonths = AsyncResult.isSuccess(monthsResult) ? monthsResult.value : [];
  const isLoadingYears =
    !AsyncResult.isSuccess(yearsResult) && !AsyncResult.isFailure(yearsResult);
  const isLoadingMonths =
    !AsyncResult.isSuccess(monthsResult) && !AsyncResult.isFailure(monthsResult);
  const isLoadingRecap =
    !AsyncResult.isSuccess(recapResult) && !AsyncResult.isFailure(recapResult);
  const recapFailed = AsyncResult.isFailure(recapResult);
  const recapData = AsyncResult.isSuccess(recapResult) ? recapResult.value : null;

  useEffect(() => {
    if (!AsyncResult.isSuccess(yearsResult) || yearsResult.value.length === 0) return;
    if (!yearsResult.value.includes(selectedYear)) {
      setSelectedYear(yearsResult.value[yearsResult.value.length - 1]);
    }
  }, [selectedYear, yearsResult]);

  useEffect(() => {
    if (!AsyncResult.isSuccess(monthsResult)) return;
    if (selectedMonth > 0 && !monthsResult.value.includes(selectedMonth)) {
      setSelectedMonth(0);
    }
  }, [monthsResult, selectedMonth]);

  const kecamatanOptions = useMemo(
    () => (recapData?.kecamatan ?? []).map((kecamatan) => kecamatan.name),
    [recapData],
  );
  const villageOptions = useMemo(() => buildVillageSearchOptions(recapData), [recapData]);

  const isDetail = selectedKecamatan !== "";
  const selectedKecamatanRecap = useMemo(
    () => (isDetail ? getKecamatanRecap(recapData, selectedKecamatan) : null),
    [isDetail, recapData, selectedKecamatan],
  );

  const mapValues = useMemo(
    () =>
      isDetail
        ? buildDonationVillageValues(recapData, selectedKecamatan)
        : buildDonationOverviewValues(recapData),
    [isDetail, recapData, selectedKecamatan],
  );

  const mapScale = useMemo(() => {
    const totals = Array.from(mapValues.values())
      .filter((value) => value.hasData)
      .map((value) => value.total);
    return buildChoroplethScale(totals, "donation");
  }, [mapValues]);

  const totalDonation = isDetail
    ? (selectedKecamatanRecap?.total_donation ?? 0)
    : (recapData?.total_donation ?? 0);
  const tableRows = useMemo(() => {
    const rows = isDetail
      ? buildDonationVillageRows(recapData, selectedKecamatan, searchTerm)
      : buildDonationKecamatanRows(recapData);
    return rows.map((row) => ({
      name: row.name,
      totalDonor: row.total_donor,
      totalDonation: row.total_donation,
    }));
  }, [isDetail, recapData, searchTerm, selectedKecamatan]);

  const handleMonthChange = (month: number) => setSelectedMonth(month);
  const handleYearChange = (year: number) => setSelectedYear(year);

  const selectKecamatan = (name: string) => {
    setSelectedKecamatan(name);
    setActiveDesa(null);
    setSearchTerm("");
  };

  const handleKecamatanChange = (name: string) => selectKecamatan(name);

  const handleSelectVillage = (option: { desa: string; kecamatan: string }) => {
    setSelectedKecamatan(option.kecamatan);
    setSearchTerm(option.desa);
    setActiveDesa(option.desa);
  };

  const handleSearchChange = (term: string) => {
    setSearchTerm(term);
    if (term.trim() === "") {
      setActiveDesa(null);
    }
  };

  const handleClearSearch = () => {
    setSearchTerm("");
    setActiveDesa(null);
  };

  const handleBackToKudus = () => {
    setSelectedKecamatan("");
    setActiveDesa(null);
    setSearchTerm("");
  };

  const isLoading = isLoadingRecap || isLoadingYears || isLoadingMonths;

  const filters = (
    <DonationRecapFilters
      selectedMonth={selectedMonth}
      selectedYear={selectedYear}
      selectedKecamatan={selectedKecamatan}
      searchTerm={searchTerm}
      availableMonths={availableMonths}
      availableYears={availableYears.length > 0 ? availableYears : [currentYear]}
      kecamatanOptions={kecamatanOptions}
      villageOptions={villageOptions}
      isLoading={isLoading}
      isLoadingMonths={isLoadingMonths}
      isLoadingYears={isLoadingYears}
      onMonthChange={handleMonthChange}
      onYearChange={handleYearChange}
      onKecamatanChange={handleKecamatanChange}
      onSearchChange={handleSearchChange}
      onSelectVillage={handleSelectVillage}
      onClearSearch={handleClearSearch}
    />
  );

  return (
    <motion.section
      className="px-4 py-16 sm:px-6 md:py-24 lg:px-6"
      variants={sectionVariants}
      initial="hidden"
      animate="visible"
    >
      <div className="container mx-auto mt-16 max-w-7xl">
        <motion.div className="mb-8 text-center" variants={sectionVariants}>
          <p className="text-lg font-bold text-primary">Rekap Infaq NU Kudus</p>
          <h2 className="text-4xl font-bold text-gray-800">Peta Sebaran INUK</h2>
          <p className="mx-auto mt-3 max-w-3xl text-balance text-gray-600">
            Lihat sebaran Infaq NU Kudus per kecamatan, lalu masuk ke kecamatan untuk melihat detail desa.
          </p>
        </motion.div>

        {recapFailed ? (
          <>
            <motion.div variants={sectionVariants}>{filters}</motion.div>
            <div className="mt-8 rounded-xl border border-gray-200 bg-white p-10 text-center shadow-lg">
              <h3 className="text-xl font-bold text-red-600">Gagal Memuat Data Rekap Donasi</h3>
              <p className="mt-2 text-sm text-gray-600">
                Terjadi kesalahan saat mengambil data. Periksa koneksi lalu coba lagi.
              </p>
              <button
                type="button"
                onClick={() => refreshRecap()}
                className="mt-4 rounded-lg bg-primary px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-green-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                Coba lagi
              </button>
            </div>
          </>
        ) : (
          <motion.div
            className="mt-8 grid grid-cols-1 gap-6 min-[960px]:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] min-[960px]:items-stretch"
            variants={sectionVariants}
          >
            <div className="w-full min-w-0 max-[959px]:order-2 min-[960px]:order-1 min-[640px]:max-[959px]:mx-auto min-[640px]:max-[959px]:max-w-2xl">
              <div className="rounded-xl border border-gray-200 bg-white px-4 pb-4 pt-[18px] shadow-lg sm:px-6 sm:pb-6">
                <div className="mb-[18px] flex min-h-7 flex-wrap items-center justify-between gap-3 min-[960px]:h-7 min-[960px]:flex-nowrap">
                  <nav aria-label="Breadcrumb peta" className="flex min-w-0 items-center gap-2">
                    {isDetail && (
                      <button
                        ref={backButtonRef}
                        type="button"
                        onClick={handleBackToKudus}
                        onKeyDown={(event) => {
                          if (event.key !== "Escape") return;
                          event.preventDefault();
                          handleBackToKudus();
                        }}
                        className="inline-flex h-7 shrink-0 items-center gap-1 rounded-lg border bg-white px-2.5 text-xs font-semibold leading-4 transition-[background-color,transform] duration-150 ease-out hover:bg-[#F1F7F4] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--kudus-focus-stroke,#064E3B)] active:scale-[0.97] motion-reduce:transition-none"
                        style={
                          {
                            borderColor: mapPalette.legendBorder,
                            color: mapPalette.label,
                            "--kudus-focus-stroke": mapPalette.focusStroke,
                          } as React.CSSProperties
                        }
                      >
                        <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                        Kembali
                      </button>
                    )}
                    <span
                      className="truncate text-sm font-semibold leading-5"
                      style={{ color: mapPalette.label }}
                    >
                      {isDetail ? `Kudus / ${selectedKecamatan}` : "Kudus"}
                    </span>
                  </nav>
                  <h3 className="flex shrink-0 items-center gap-2 text-lg font-bold leading-7 text-gray-800">
                    Peta Donasi
                    <FaMapMarkedAlt className="text-primary" size={18} aria-hidden="true" />
                  </h3>
                </div>

                {isLoadingRecap ? (
                  <div className="flex min-h-80 flex-col items-center justify-center rounded-xl bg-gray-50 p-8 text-center min-[960px]:aspect-[580/948]">
                    <FaSpinner
                      className="mb-3 animate-spin text-primary motion-reduce:animate-none"
                      size={28}
                      aria-hidden="true"
                    />
                    <p className="text-sm text-gray-600">Memuat data rekap donasi...</p>
                  </div>
                ) : (
                  <KudusChoroplethMap
                    level={isDetail ? "desa" : "kecamatan"}
                    selectedKecamatan={selectedKecamatan}
                    activeDesa={activeDesa}
                    values={mapValues}
                    metric="donation"
                    backButtonRef={backButtonRef}
                    onSelectKecamatan={selectKecamatan}
                    onBackToKudus={handleBackToKudus}
                  />
                )}
              </div>
            </div>

            <div className="contents min-[960px]:order-2 min-[960px]:flex min-[960px]:h-full min-[960px]:min-w-0 min-[960px]:flex-col">
              <div className="min-w-0 max-[959px]:order-1">{filters}</div>
              <div className="min-w-0 max-[959px]:order-3 min-[960px]:mt-[18px]">
                {isLoadingRecap ? (
                  <div
                    aria-hidden="true"
                    className="h-[72px] w-full rounded-xl border border-[#D8E2DE] bg-white/90"
                  />
                ) : (
                  <MapLegend scale={mapScale} metric="donation" />
                )}
              </div>
              <div className="min-w-0 max-[959px]:order-5 min-[960px]:mt-[45px]">
                <DonationRecapTable
                  level={isDetail ? "kecamatan" : "overview"}
                  rows={tableRows}
                  grandTotal={totalDonation}
                  searchTerm={searchTerm}
                  onSelectKecamatan={isDetail ? undefined : selectKecamatan}
                />
              </div>
              <div className="min-w-0 max-[959px]:order-4 min-[960px]:mb-5 min-[960px]:mt-auto min-[960px]:pl-1">
                <p className="text-xs leading-relaxed" style={{ color: mapPalette.mutedLabel }}>
                  Sumber batas wilayah: Badan Informasi Geospasial (BIG). Batas indikatif, bukan
                  referensi hukum.
                </p>
              </div>
            </div>
          </motion.div>
        )}
      </div>
    </motion.section>
  );
};

export default RekapDonasi;
