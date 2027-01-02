import { FaTable } from "react-icons/fa";

export interface DonationTableRow {
  name: string;
  totalDonor: number;
  totalDonation: number;
}

export interface DonationRecapTableProps {
  level: "overview" | "kecamatan";
  rows: DonationTableRow[];
  grandTotal: number;
  searchTerm?: string;
  onSelectKecamatan?: (name: string) => void;
}

const rupiahFormatter = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  minimumFractionDigits: 0,
});

const numberFormatter = new Intl.NumberFormat("id-ID");

const formatRupiah = (amount: number) =>
  rupiahFormatter.format(Number.isFinite(amount) ? amount : 0);

const formatNumber = (value: number) =>
  numberFormatter.format(Number.isFinite(value) ? value : 0);

const formatPercentage = (value: number, fractionDigits: number) =>
  `${(Number.isFinite(value) ? value : 0).toFixed(fractionDigits)}%`;

const formatShare = (value: number, total: number, fractionDigits: number) => {
  if (!Number.isFinite(total) || total <= 0) return formatPercentage(0, fractionDigits);
  const safeValue = Number.isFinite(value) ? value : 0;
  return formatPercentage((safeValue / total) * 100, fractionDigits);
};

const headerCellClassName =
  "sticky top-0 z-10 whitespace-nowrap border-b border-primary/20 bg-[#E6FAF4] px-4 py-3 text-xs font-semibold uppercase tracking-wide leading-4 text-gray-700 min-[960px]:px-2 min-[1024px]:px-3 min-[1200px]:px-4";

const bodyCellClassName =
  "whitespace-nowrap border-b border-gray-100 px-4 py-3 text-sm leading-5 min-[960px]:px-2 min-[1024px]:px-3 min-[1200px]:px-4";

const totalCellClassName =
  "sticky bottom-0 z-10 whitespace-nowrap bg-[#CFF5E8] px-4 py-3 text-sm font-bold leading-5 tabular-nums text-gray-900 min-[960px]:px-2 min-[1024px]:px-3 min-[1200px]:px-4";

export function DonationRecapTable({
  level,
  rows,
  grandTotal,
  searchTerm = "",
  onSelectKecamatan,
}: DonationRecapTableProps) {
  const isOverview = level === "overview";
  const trimmedSearch = searchTerm.trim();
  const normalizedSearch = trimmedSearch.toLowerCase();
  const safeGrandTotal = Number.isFinite(grandTotal) ? grandTotal : 0;

  const visibleRows =
    isOverview || !normalizedSearch
      ? rows
      : rows.filter((row) => row.name.toLowerCase().includes(normalizedSearch));

  const visibleTotalDonor = visibleRows.reduce(
    (sum, row) => sum + (Number.isFinite(row.totalDonor) ? row.totalDonor : 0),
    0,
  );

  const visibleTotalDonation = visibleRows.reduce(
    (sum, row) => sum + (Number.isFinite(row.totalDonation) ? row.totalDonation : 0),
    0,
  );

  const rowInteractive = isOverview && onSelectKecamatan !== undefined;

  const handleRowClick = (name: string) => {
    if (isOverview && onSelectKecamatan) onSelectKecamatan(name);
  };

  const nameColumnLabel = isOverview ? "Kecamatan" : "Desa/Kelurahan";
  const totalLabel = "Akumulasi";

  const emptyMessage = isOverview
    ? "Belum ada data kecamatan untuk ditampilkan."
    : trimmedSearch !== ""
      ? `Tidak ada desa yang cocok dengan "${trimmedSearch}" di kecamatan ini.`
      : "Belum ada data desa untuk ditampilkan.";

  const totalPercentage = formatShare(visibleTotalDonation, safeGrandTotal, 1);

  const tableHint = isOverview
    ? rowInteractive
      ? "Klik baris kecamatan untuk memperbesar wilayah di peta."
      : "Rekap donasi seluruh kecamatan."
    : "Rekap donasi per desa dan kelurahan.";

  return (
    <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-lg sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h3 className="flex items-center gap-2 text-lg font-bold leading-7 text-gray-800">
          <FaTable className="h-[18px] w-[18px] text-primary" aria-hidden="true" />
          {isOverview ? "Tabel Donasi per Kecamatan" : "Tabel Donasi per Desa"}
        </h3>
        <p className="text-xs text-gray-500">{tableHint}</p>
      </div>

      <div className="max-h-[357px] overflow-auto rounded-lg border border-gray-200">
        <table className="w-full min-w-[681px] border-separate border-spacing-0 text-sm min-[960px]:min-w-0">
          <caption className="sr-only">
            {isOverview ? "Rekap donasi per kecamatan" : "Rekap donasi per desa dan kelurahan"}
          </caption>
          <colgroup>
            <col className="w-[8.223%]" />
            <col className="w-[21.292%]" />
            <col className="w-[22.026%]" />
            <col className="w-[27.9%]" />
            <col className="w-[20.558%]" />
          </colgroup>
          <thead>
            <tr>
              <th scope="col" className={`${headerCellClassName} text-center`}>
                No
              </th>
              <th scope="col" className={`${headerCellClassName} text-left`}>
                {nameColumnLabel}
              </th>
              <th scope="col" className={`${headerCellClassName} text-right`}>
                Jumlah Donatur
              </th>
              <th scope="col" className={`${headerCellClassName} text-right`}>
                Total Donasi
              </th>
              <th scope="col" className={`${headerCellClassName} text-right`}>
                Persentase
              </th>
            </tr>
          </thead>
          <tbody>
            {visibleRows.length > 0 ? (
              visibleRows.map((row, index) => (
                <tr
                  key={`${row.name}-${index}`}
                  onClick={rowInteractive ? () => handleRowClick(row.name) : undefined}
                  className={`transition-colors duration-150 hover:bg-primary/5 ${
                    rowInteractive ? "cursor-pointer" : ""
                  }`}
                >
                  <td className={`${bodyCellClassName} text-center tabular-nums text-gray-500`}>
                    {index + 1}
                  </td>
                  <td className={`${bodyCellClassName} font-medium text-gray-800`}>
                    {rowInteractive ? (
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          handleRowClick(row.name);
                        }}
                        aria-label={`${row.name}, perbesar wilayah di peta`}
                        className="inline-flex items-center rounded-sm text-left font-medium text-gray-800 underline decoration-gray-300 decoration-dotted underline-offset-4 transition-[color,text-decoration-color,scale] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:text-emerald-800 hover:decoration-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:ring-offset-2 active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100"
                      >
                        {row.name}
                      </button>
                    ) : (
                      row.name
                    )}
                  </td>
                  <td className={`${bodyCellClassName} text-right tabular-nums text-gray-700`}>
                    {formatNumber(row.totalDonor)}
                  </td>
                  <td
                    className={`${bodyCellClassName} text-right font-semibold tabular-nums text-gray-900`}
                  >
                    {formatRupiah(row.totalDonation)}
                  </td>
                  <td className={`${bodyCellClassName} text-right tabular-nums text-gray-700`}>
                    {formatShare(row.totalDonation, safeGrandTotal, 2)}
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-sm text-gray-500">
                  {emptyMessage}
                </td>
              </tr>
            )}
          </tbody>
          {visibleRows.length > 0 && (
            <tfoot>
              <tr>
                <td colSpan={2} className={`${totalCellClassName} text-left`}>
                  {totalLabel}
                </td>
                <td className={`${totalCellClassName} text-right`}>
                  {formatNumber(visibleTotalDonor)}
                </td>
                <td className={`${totalCellClassName} text-right`}>
                  {formatRupiah(visibleTotalDonation)}
                </td>
                <td className={`${totalCellClassName} text-right`}>
                  {totalPercentage}
                </td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </section>
  );
}

export default DonationRecapTable;
