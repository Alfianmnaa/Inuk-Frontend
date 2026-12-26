import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { ChangeEvent, FocusEvent, KeyboardEvent, ReactNode } from "react";
import {
  FaCheckCircle,
  FaFilter,
  FaSearch,
  FaSpinner,
  FaTimes,
} from "react-icons/fa";
import { BiChevronDown } from "react-icons/bi";

export interface DonationVillageOption {
  desa: string;
  kecamatan: string;
}

export interface DonationRecapFiltersProps {
  selectedMonth: number;
  selectedYear: number;
  selectedKecamatan: string;
  searchTerm: string;
  availableMonths: number[];
  availableYears: number[];
  kecamatanOptions: string[];
  villageOptions: DonationVillageOption[];
  isLoading: boolean;
  isLoadingMonths: boolean;
  isLoadingYears: boolean;
  onMonthChange: (month: number) => void;
  onYearChange: (year: number) => void;
  onKecamatanChange: (name: string) => void;
  onSearchChange: (term: string) => void;
  onSelectVillage: (option: DonationVillageOption) => void;
  onClearSearch: () => void;
}

const MONTH_NAMES = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
] as const;

const ALL_MONTHS_LABEL = "Semua Bulan";
const ALL_KECAMATAN_LABEL = "Semua Kecamatan (Kudus)";

const getMonthName = (month: number) => MONTH_NAMES[month - 1] ?? `Bulan ${month}`;

const fieldLabelClassName = "mb-1.5 block text-xs font-semibold leading-4 text-gray-600";

const selectClassName =
  "block w-full appearance-none rounded-lg border border-gray-300 bg-white py-2.5 pl-3 pr-9 text-sm leading-5 text-gray-800 transition-colors duration-150 hover:border-gray-400 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/40 disabled:cursor-not-allowed disabled:bg-gray-100 disabled:text-gray-500";

interface SelectFieldProps {
  id: string;
  label: string;
  value: number | string;
  disabled: boolean;
  isLoading: boolean;
  statusMessage: string;
  onChange: (value: string) => void;
  children: ReactNode;
}

function SelectField({
  id,
  label,
  value,
  disabled,
  isLoading,
  statusMessage,
  onChange,
  children,
}: SelectFieldProps) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className={fieldLabelClassName}>
        {label}
      </label>
      <div className="relative" aria-busy={isLoading}>
        <select
          id={id}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          disabled={disabled}
          className={selectClassName}
        >
          {children}
        </select>
        <span className="pointer-events-none absolute inset-y-0 right-2.5 flex items-center">
          {isLoading ? (
            <FaSpinner
              className="h-4 w-4 animate-spin text-primary motion-reduce:animate-none"
              aria-hidden="true"
            />
          ) : (
            <BiChevronDown className="h-5 w-5 text-gray-500" aria-hidden="true" />
          )}
        </span>
        {isLoading && (
          <span role="status" className="sr-only">
            {statusMessage}
          </span>
        )}
      </div>
    </div>
  );
}

export function DonationRecapFilters({
  selectedMonth,
  selectedYear,
  selectedKecamatan,
  searchTerm,
  availableMonths,
  availableYears,
  kecamatanOptions,
  villageOptions,
  isLoading,
  isLoadingMonths,
  isLoadingYears,
  onMonthChange,
  onYearChange,
  onKecamatanChange,
  onSearchChange,
  onSelectVillage,
  onClearSearch,
}: DonationRecapFiltersProps) {
  const idPrefix = useId();
  const monthId = `${idPrefix}-month`;
  const yearId = `${idPrefix}-year`;
  const kecamatanId = `${idPrefix}-kecamatan`;
  const searchInputId = `${idPrefix}-search`;
  const listboxId = `${idPrefix}-villages`;

  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const comboboxRef = useRef<HTMLDivElement>(null);
  const listboxRef = useRef<HTMLUListElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const monthOptions = useMemo(() => {
    const values = new Set<number>();
    for (const month of availableMonths) {
      if (month >= 1 && month <= 12) values.add(month);
    }
    if (selectedMonth >= 1 && selectedMonth <= 12) values.add(selectedMonth);
    return Array.from(values).sort((a, b) => a - b);
  }, [availableMonths, selectedMonth]);

  const yearOptions = useMemo(() => {
    const values = new Set<number>(availableYears);
    values.add(selectedYear);
    return Array.from(values).sort((a, b) => a - b);
  }, [availableYears, selectedYear]);

  const kecamatanChoices = useMemo(() => {
    const names = new Set<string>();
    for (const name of kecamatanOptions) {
      if (name !== "") names.add(name);
    }
    if (selectedKecamatan !== "") names.add(selectedKecamatan);
    return Array.from(names);
  }, [kecamatanOptions, selectedKecamatan]);

  const normalizedTerm = searchTerm.trim().toLowerCase();

  const filteredVillages = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return villageOptions;
    return villageOptions.filter((option) => option.desa.toLowerCase().includes(term));
  }, [searchTerm, villageOptions]);

  const safeActiveIndex =
    isDropdownOpen && activeIndex >= 0 && activeIndex < filteredVillages.length
      ? activeIndex
      : -1;

  const emptyDropdownMessage =
    villageOptions.length === 0
      ? "Belum ada data desa untuk pilihan ini."
      : `Tidak ada desa yang cocok dengan "${searchTerm.trim()}".`;

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (comboboxRef.current && !comboboxRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
        setActiveIndex(-1);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  useEffect(() => {
    if (!isDropdownOpen || activeIndex < 0) return;
    const activeOption = listboxRef.current?.querySelector<HTMLElement>(
      `[data-option-index="${activeIndex}"]`,
    );
    if (activeOption && typeof activeOption.scrollIntoView === "function") {
      activeOption.scrollIntoView({ block: "nearest" });
    }
  }, [isDropdownOpen, activeIndex]);

  const closeDropdown = () => {
    setIsDropdownOpen(false);
    setActiveIndex(-1);
  };

  const handleSelectVillage = (option: DonationVillageOption) => {
    onSelectVillage(option);
    closeDropdown();
  };

  const handleSearchChange = (event: ChangeEvent<HTMLInputElement>) => {
    onSearchChange(event.target.value);
    setIsDropdownOpen(true);
    setActiveIndex(-1);
  };

  const handleClearSearch = () => {
    onClearSearch();
    setIsDropdownOpen(true);
    setActiveIndex(-1);
    inputRef.current?.focus();
  };

  const handleComboboxBlur = (event: FocusEvent<HTMLDivElement>) => {
    const nextTarget = event.relatedTarget;
    if (!(nextTarget instanceof Node) || !event.currentTarget.contains(nextTarget)) {
      closeDropdown();
    }
  };

  const handleSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    const optionCount = filteredVillages.length;

    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (!isDropdownOpen) {
        setIsDropdownOpen(true);
        setActiveIndex(optionCount > 0 ? 0 : -1);
        return;
      }
      if (optionCount === 0) {
        setActiveIndex(-1);
        return;
      }
      setActiveIndex((current) => (current < 0 ? 0 : Math.min(current + 1, optionCount - 1)));
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      if (!isDropdownOpen) {
        setIsDropdownOpen(true);
        setActiveIndex(optionCount > 0 ? optionCount - 1 : -1);
        return;
      }
      if (optionCount === 0) {
        setActiveIndex(-1);
        return;
      }
      setActiveIndex((current) => (current < 0 ? optionCount - 1 : Math.max(current - 1, 0)));
      return;
    }

    if (event.key === "Enter") {
      if (safeActiveIndex >= 0) {
        event.preventDefault();
        handleSelectVillage(filteredVillages[safeActiveIndex]);
      }
      return;
    }

    if (event.key === "Escape") {
      if (isDropdownOpen) event.preventDefault();
      closeDropdown();
    }
  };

  const dropdownStateClassName = isDropdownOpen
    ? "visible translate-y-0 scale-100 opacity-100"
    : "invisible -translate-y-1 scale-[0.98] opacity-0 pointer-events-none";

  return (
    <section className="rounded-xl border border-gray-200 bg-white px-5 pb-[18px] pt-[18px] shadow-lg">
      <div className="mb-[18px] flex items-center">
        <h3 className="flex items-center gap-2 text-lg font-bold leading-7 text-gray-800">
          <FaFilter className="h-[18px] w-[18px] text-primary" aria-hidden="true" />
          Filter Rekap
        </h3>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <SelectField
          id={yearId}
          label="Tahun"
          value={selectedYear}
          disabled={isLoadingYears}
          isLoading={isLoadingYears}
          statusMessage="Memuat daftar tahun."
          onChange={(value) => onYearChange(Number(value))}
        >
          {yearOptions.map((year) => (
            <option key={year} value={year}>
              {year}
            </option>
          ))}
        </SelectField>

        <SelectField
          id={monthId}
          label="Bulan"
          value={selectedMonth}
          disabled={isLoadingMonths || isLoadingYears}
          isLoading={isLoadingMonths}
          statusMessage="Memuat daftar bulan."
          onChange={(value) => onMonthChange(Number(value))}
        >
          <option value={0}>{ALL_MONTHS_LABEL}</option>
          {monthOptions.map((month) => (
            <option key={month} value={month}>
              {getMonthName(month)}
            </option>
          ))}
        </SelectField>

        <SelectField
          id={kecamatanId}
          label="Kecamatan"
          value={selectedKecamatan}
          disabled={isLoading}
          isLoading={isLoading}
          statusMessage="Memuat data kecamatan."
          onChange={onKecamatanChange}
        >
          <option value="">{ALL_KECAMATAN_LABEL}</option>
          {kecamatanChoices.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </SelectField>

        <div className="min-w-0">
          <label htmlFor={searchInputId} className={fieldLabelClassName}>
            Cari desa
          </label>
          <div ref={comboboxRef} onBlur={handleComboboxBlur} className="relative">
            <FaSearch
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400"
              aria-hidden="true"
            />
            <input
              ref={inputRef}
              id={searchInputId}
              type="text"
              role="combobox"
              autoComplete="off"
              aria-expanded={isDropdownOpen}
              aria-controls={listboxId}
              aria-autocomplete="list"
              aria-activedescendant={
                safeActiveIndex >= 0 ? `${listboxId}-option-${safeActiveIndex}` : undefined
              }
              placeholder="Ketik nama desa..."
              value={searchTerm}
              onChange={handleSearchChange}
              onFocus={() => setIsDropdownOpen(true)}
              onClick={() => setIsDropdownOpen(true)}
              onKeyDown={handleSearchKeyDown}
              className="block w-full rounded-lg border border-gray-300 bg-white py-2.5 pl-10 pr-10 text-sm leading-5 text-gray-800 placeholder:text-gray-400 transition-colors duration-150 hover:border-gray-400 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
            {searchTerm !== "" && (
              <button
                type="button"
                aria-label="Hapus pencarian desa"
                title="Hapus pencarian"
                onMouseDown={(event) => event.preventDefault()}
                onClick={handleClearSearch}
                className="absolute right-2.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-gray-400 transition-[color,background-color,scale] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-gray-100 hover:text-gray-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 active:scale-90 motion-reduce:transition-none motion-reduce:active:scale-100"
              >
                <FaTimes className="h-3 w-3" aria-hidden="true" />
              </button>
            )}

            <ul
              ref={listboxRef}
              id={listboxId}
              role="listbox"
              aria-label="Saran desa"
              aria-hidden={!isDropdownOpen}
              className={`absolute left-0 right-0 z-30 mt-1.5 max-h-64 origin-top overflow-y-auto rounded-lg border border-gray-200 bg-white py-1 shadow-xl transition-[opacity,transform,visibility] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:translate-y-0 motion-reduce:scale-100 motion-reduce:duration-100 ${dropdownStateClassName}`}
            >
              {filteredVillages.length === 0 ? (
                <li role="presentation" className="px-3 py-3 text-sm leading-5 text-gray-500">
                  {emptyDropdownMessage}
                </li>
              ) : (
                filteredVillages.map((option, index) => {
                  const isActive = index === safeActiveIndex;
                  const isExactMatch =
                    normalizedTerm !== "" && option.desa.toLowerCase() === normalizedTerm;
                  return (
                    <li key={`${option.desa}-${option.kecamatan}-${index}`} role="presentation">
                      <button
                        id={`${listboxId}-option-${index}`}
                        type="button"
                        role="option"
                        aria-selected={isActive}
                        tabIndex={-1}
                        data-option-index={index}
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => handleSelectVillage(option)}
                        className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm leading-5 transition-colors duration-100 ease-out active:bg-primary/15 ${
                          isActive ? "bg-primary/10" : "hover:bg-primary/5"
                        }`}
                      >
                        <span className="min-w-0">
                          <span className="font-medium text-gray-800">{option.desa}</span>
                          <span className="text-gray-500"> — {option.kecamatan}</span>
                        </span>
                        {isExactMatch && (
                          <FaCheckCircle
                            className="h-3.5 w-3.5 shrink-0 text-primary"
                            aria-hidden="true"
                          />
                        )}
                      </button>
                    </li>
                  );
                })
              )}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}

export default DonationRecapFilters;
