import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { useNavigate } from "react-router-dom";
import {
  FaTimes,
  FaDownload,
  FaUpload,
  FaSpinner,
  FaCheckCircle,
  FaExclamationTriangle,
  FaUsers,
} from "react-icons/fa";
import { toast } from "react-hot-toast";
import { useAtomRefresh, useAtomSet, useAtomValue } from "@effect/atom-react";
import { AsyncResult } from "effect/reactivity";

import { useAuth } from "../../../context/AuthContext";
import {
  donorListAtom,
  importDonationsAtom,
} from "../../../atoms/massDonationAtoms";
import {
  getUserProfile,
  type GetUserProfileResponse,
} from "../../../services/UserService";
import { downloadMassDonationTemplate } from "../../../utils/massDonationTemplate";
import {
  parseMassDonationFile,
  toImportRows,
  type MassDonationParseResult,
} from "../../../utils/massDonationParse";

interface MassDonationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

const MAX_ROWS = 1000;

const extractMessage = (error: unknown, fallback: string): string => {
  if (error && typeof error === "object" && "message" in error) {
    const message = (error as { message: unknown }).message;
    if (typeof message === "string" && message !== "") return message;
  }
  return fallback;
};

const MassDonationModal: React.FC<MassDonationModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const { token } = useAuth();
  const authToken = token ?? "";
  const navigate = useNavigate();

  const donorAtom = donorListAtom(authToken);
  const donorsResult = useAtomValue(donorAtom);
  const donors =
    AsyncResult.isSuccess(donorsResult) && Array.isArray(donorsResult.value)
      ? donorsResult.value
      : [];
  const donorsLoading =
    !AsyncResult.isSuccess(donorsResult) && !AsyncResult.isFailure(donorsResult);
  const donorsFailed = AsyncResult.isFailure(donorsResult);
  const refreshDonors = useAtomRefresh(donorAtom);

  const runImport = useAtomSet(importDonationsAtom(authToken), { mode: "promise" });

  const [fileName, setFileName] = useState("");
  const [parseResult, setParseResult] = useState<MassDonationParseResult | null>(null);
  const [isParsing, setIsParsing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isPreparingTemplate, setIsPreparingTemplate] = useState(false);
  const [profile, setProfile] = useState<GetUserProfileResponse | null>(null);

  useEffect(() => {
    if (!isOpen || !token) return;

    let cancelled = false;
    getUserProfile(token)
      .then((data) => {
        if (!cancelled) setProfile(data);
      })
      .catch(() => {
        // Template metadata is optional; the download still works.
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, token]);

  useEffect(() => {
    if (!isOpen) return;

    const bodyOverflow = document.body.style.overflow;
    const htmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = bodyOverflow;
      document.documentElement.style.overflow = htmlOverflow;
    };
  }, [isOpen]);

  const reset = () => {
    setFileName("");
    setParseResult(null);
    setIsParsing(false);
    setIsSubmitting(false);
  };

  const handleClose = () => {
    if (isSubmitting) return;
    reset();
    onClose();
  };

  const handleAddDonor = () => {
    handleClose();
    navigate("/dashboard/donatur-management");
  };

  const handleDownloadTemplate = async () => {
    if (donors.length === 0) {
      toast.error("Daftar donatur belum siap.");
      return;
    }

    setIsPreparingTemplate(true);
    try {
      let currentProfile = profile;
      if (!currentProfile && token) {
        try {
          currentProfile = await getUserProfile(token);
          setProfile(currentProfile);
        } catch {
          // Metadata is optional; use placeholders if the profile fails.
        }
      }

      downloadMassDonationTemplate(donors, {
        userName: currentProfile?.name,
        subdistrict: currentProfile?.kecamatan,
        village: currentProfile?.desa_kelurahan,
      });
    } finally {
      setIsPreparingTemplate(false);
    }
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setIsParsing(true);
    try {
      const result = await parseMassDonationFile(file, donors);
      setFileName(file.name);
      setParseResult(result);
    } catch (error) {
      toast.error(extractMessage(error, "Gagal membaca file."));
    } finally {
      setIsParsing(false);
    }
  };

  const handleProceed = async () => {
    if (!parseResult || parseResult.rows.length === 0 || isSubmitting) return;

    setIsSubmitting(true);
    try {
      const response = await runImport(toImportRows(parseResult.rows));
      toast.success(response.message);
      reset();
      onSuccess();
      onClose();
    } catch (error) {
      toast.error(extractMessage(error, "Gagal mengirim data donasi."));
    } finally {
      setIsSubmitting(false);
    }
  };

  const validCount = parseResult?.rows.length ?? 0;
  const issueCount = parseResult?.issues.length ?? 0;
  const ignoredCount = parseResult?.ignoredCount ?? 0;
  const tooMany = validCount > MAX_ROWS;
  const canProceed = validCount > 0 && !tooMany && !isSubmitting;
  const showDonorGuard = donorsFailed || donorsLoading || donors.length === 0;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/50 p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={handleClose}
        >
          <motion.div
            className="w-full max-w-2xl max-h-[90vh] overflow-x-hidden overflow-y-auto rounded-xl bg-white shadow-2xl"
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
              <h3 className="text-lg font-semibold text-gray-800">
                Import Donasi Massal
              </h3>
              <button
                onClick={handleClose}
                className="rounded p-1 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600"
                aria-label="Tutup"
              >
                <FaTimes />
              </button>
            </div>

            <div className="space-y-5 px-6 py-5">
              {donorsFailed ? (
                <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-center">
                  <FaExclamationTriangle className="mx-auto h-8 w-8 text-red-500" />
                  <p className="mt-3 text-sm font-semibold text-red-800">
                    Gagal memuat daftar donatur
                  </p>
                  <p className="mt-1 text-xs text-red-600">
                    Periksa koneksi Anda, lalu coba lagi.
                  </p>
                  <button
                    onClick={refreshDonors}
                    className="mt-4 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-red-700"
                  >
                    Coba lagi
                  </button>
                </div>
              ) : donorsLoading ? (
                <div className="flex flex-col items-center justify-center py-10 text-gray-500">
                  <FaSpinner className="mb-3 h-6 w-6 animate-spin text-primary" />
                  <p className="text-sm">Memuat daftar donatur...</p>
                </div>
              ) : donors.length === 0 ? (
                <div className="rounded-lg border border-gray-200 p-8 text-center">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50">
                    <FaUsers className="h-6 w-6 text-emerald-600" />
                  </div>
                  <h4 className="mt-4 text-base font-semibold text-gray-800">
                    Belum ada donatur
                  </h4>
                  <p className="mx-auto mt-2 max-w-md text-sm text-gray-500">
                    Import massal membutuhkan daftar donatur. Tambahkan donatur
                    terlebih dahulu, lalu buka kembali halaman ini.
                  </p>
                  <button
                    onClick={handleAddDonor}
                    className="mt-5 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-green-700"
                  >
                    Tambah Donatur
                  </button>
                </div>
              ) : (
                <>
              {/* Step 1 — download template */}
              <div className="rounded-lg border border-gray-200 p-4">
                <p className="mb-1 text-sm font-semibold text-gray-700">
                  1. Unduh template
                </p>
                <p className="mb-3 text-xs text-gray-500">
                  Template berisi daftar donatur Anda. TANGGAL sudah terisi
                  otomatis; ubah jika perlu. Isi NOMINAL pada baris yang ingin
                  diimpor. Baris tanpa NOMINAL akan diabaikan.
                </p>
                <button
                  onClick={handleDownloadTemplate}
                  disabled={donors.length === 0 || isPreparingTemplate}
                  className="flex items-center rounded-lg bg-indigo-500 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-600 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isPreparingTemplate ? (
                    <>
                      <FaSpinner className="mr-2 animate-spin" /> Menyiapkan...
                    </>
                  ) : (
                    <>
                      <FaDownload className="mr-2" /> Unduh Template
                    </>
                  )}
                </button>
                <p className="mt-2 text-xs text-gray-400">
                  {donors.length} donatur tersedia.
                </p>
              </div>

              {/* Step 2 — upload filled file */}
              <div className="rounded-lg border border-gray-200 p-4">
                <p className="mb-1 text-sm font-semibold text-gray-700">
                  2. Unggah file yang sudah diisi
                </p>
                <p className="mb-3 text-xs text-gray-500">
                  File divalidasi di perangkat Anda. Hanya baris yang siap
                  diimpor yang akan dikirim.
                </p>
                <label className="flex cursor-pointer items-center rounded-lg border-2 border-dashed border-gray-300 px-4 py-3 text-sm text-gray-600 transition-colors hover:border-indigo-400 hover:text-indigo-600">
                  {isParsing ? (
                    <>
                      <FaSpinner className="mr-2 animate-spin" /> Membaca file...
                    </>
                  ) : (
                    <>
                      <FaUpload className="mr-2" />
                      {fileName || "Pilih file .xlsx"}
                    </>
                  )}
                  <input
                    type="file"
                    accept=".xlsx"
                    className="hidden"
                    onChange={handleFileChange}
                    disabled={isParsing}
                  />
                </label>
              </div>

              {/* Preview */}
              {parseResult && (
                <div className="space-y-3">
                  {parseResult.templateError && (
                    <div className="flex items-start rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                      <FaExclamationTriangle className="mr-2 mt-0.5 shrink-0" />
                      <span>{parseResult.templateError}</span>
                    </div>
                  )}

                  {!parseResult.templateError && (
                    <>
                      <div className="flex flex-wrap gap-3">
                        <span className="inline-flex items-center rounded-full bg-green-50 px-3 py-1 text-sm font-medium text-green-700">
                          <FaCheckCircle className="mr-2" /> {validCount} baris siap
                          diimpor
                        </span>
                        {issueCount > 0 && (
                          <span className="inline-flex items-center rounded-full bg-amber-50 px-3 py-1 text-sm font-medium text-amber-700">
                            <FaExclamationTriangle className="mr-2" /> {issueCount} baris
                            bermasalah
                          </span>
                        )}
                        {ignoredCount > 0 && (
                          <span className="inline-flex items-center rounded-full bg-gray-100 px-3 py-1 text-sm font-medium text-gray-600">
                            {ignoredCount} baris tanpa NOMINAL
                          </span>
                        )}
                      </div>

                      {tooMany && (
                        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                          Maksimal {MAX_ROWS} baris per impor. Silakan bagi menjadi
                          beberapa file.
                        </div>
                      )}

                      {issueCount > 0 && (
                        <div className="max-h-40 overflow-y-auto rounded-lg border border-amber-200 bg-amber-50 p-3">
                          <p className="mb-2 text-xs font-semibold text-amber-800">
                            Baris bermasalah:
                          </p>
                          <ul className="space-y-1 text-xs text-amber-800">
                            {parseResult.issues.slice(0, 15).map((issue) => (
                              <li key={issue.rowNumber}>
                                Baris {issue.rowNumber} ({issue.donorLabel}):{" "}
                                {issue.messages.join(", ")}
                              </li>
                            ))}
                            {issueCount > 15 && (
                              <li className="text-amber-600">
                                +{issueCount - 15} baris lainnya...
                              </li>
                            )}
                          </ul>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
                </>
              )}
            </div>

            <div className="flex justify-end gap-3 border-t border-gray-100 px-6 py-4">
              {showDonorGuard ? (
                <button
                  onClick={handleClose}
                  className="rounded-lg px-4 py-2 text-sm font-semibold text-gray-600 transition-colors hover:bg-gray-100"
                >
                  Tutup
                </button>
              ) : (
                <>
                  <button
                    onClick={handleClose}
                    disabled={isSubmitting}
                    className="rounded-lg px-4 py-2 text-sm font-semibold text-gray-600 transition-colors hover:bg-gray-100 disabled:opacity-50"
                  >
                    Batal
                  </button>
                  <button
                    onClick={handleProceed}
                    disabled={!canProceed}
                    className="flex items-center rounded-lg bg-primary px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isSubmitting ? (
                      <>
                        <FaSpinner className="mr-2 animate-spin" /> Mengirim...
                      </>
                    ) : (
                      `Proses ${validCount > 0 ? `${validCount} Data` : ""}`
                    )}
                  </button>
                </>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
};

export default MassDonationModal;
