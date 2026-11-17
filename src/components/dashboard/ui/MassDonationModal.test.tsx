import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const atomState = vi.hoisted(() => ({
  result: { _tag: "Success", value: [] as unknown[] } as any,
}));

const profileState = vi.hoisted(() => ({ profile: null as any }));

const mockNavigate = vi.hoisted(() => vi.fn());

vi.mock("@effect/atom-react", () => ({
  useAtomValue: () => atomState.result,
  useAtomRefresh: () => vi.fn(),
  useAtomSet: () => vi.fn(),
}));

vi.mock("effect/reactivity", () => ({
  AsyncResult: {
    isSuccess: (result: any) => result?._tag === "Success",
    isFailure: (result: any) => result?._tag === "Failure",
  },
}));

vi.mock("../../../atoms/massDonationAtoms", () => ({
  donorListAtom: () => ({}),
  importDonationsAtom: () => ({}),
}));

vi.mock("../../../context/AuthContext", () => ({
  useAuth: () => ({ token: "test-token" }),
}));

vi.mock("../../../services/UserService", () => ({
  getUserProfile: vi.fn(() =>
    profileState.profile
      ? Promise.resolve(profileState.profile)
      : new Promise(() => {}),
  ),
}));

vi.mock("react-router-dom", () => ({
  useNavigate: () => mockNavigate,
}));

vi.mock("../../../utils/massDonationTemplate", () => ({
  downloadMassDonationTemplate: vi.fn(),
}));

vi.mock("../../../utils/massDonationParse", () => ({
  parseMassDonationFile: vi.fn(),
  toImportRows: vi.fn(),
}));

import { downloadMassDonationTemplate } from "../../../utils/massDonationTemplate";
import MassDonationModal from "./MassDonationModal";

describe("MassDonationModal", () => {
  beforeEach(() => {
    atomState.result = { _tag: "Success", value: [] };
    profileState.profile = null;
    mockNavigate.mockClear();
    vi.mocked(downloadMassDonationTemplate).mockClear();
  });

  it("shows a usable empty state when there are no donors", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    render(
      <MassDonationModal isOpen onClose={onClose} onSuccess={vi.fn()} />
    );

    expect(screen.getByText("Belum ada donatur")).toBeInTheDocument();
    expect(screen.queryByText("1. Unduh template")).not.toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: /tambah donatur/i })
    );

    expect(mockNavigate).toHaveBeenCalledWith(
      "/dashboard/donatur-management"
    );
    expect(onClose).toHaveBeenCalled();
  });

  it("shows a retry action when the donor list fails to load", () => {
    atomState.result = { _tag: "Failure", error: new Error("network") };

    render(
      <MassDonationModal isOpen onClose={vi.fn()} onSuccess={vi.fn()} />
    );

    expect(
      screen.getByText(/gagal memuat daftar donatur/i)
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /coba lagi/i })
    ).toBeInTheDocument();
  });

  it("passes the profile metadata when downloading the template", async () => {
    const user = userEvent.setup();
    const donor = {
      id: "11111111-1111-4111-8111-111111111111",
      user_id: "user-1",
      kaleng: "K-001",
      phone: "628123456789",
      name: "Budi",
      rw: 1,
      rt: 2,
    };

    atomState.result = { _tag: "Success", value: [donor] };
    profileState.profile = {
      name: "Inputer",
      kecamatan: "Gebog",
      desa_kelurahan: "Besito",
    };

    render(
      <MassDonationModal isOpen onClose={vi.fn()} onSuccess={vi.fn()} />
    );

    await user.click(
      screen.getByRole("button", { name: /unduh template/i })
    );

    await waitFor(() => {
      expect(downloadMassDonationTemplate).toHaveBeenCalledWith(
        [donor],
        expect.objectContaining({
          userName: "Inputer",
          subdistrict: "Gebog",
          village: "Besito",
        }),
      );
    });
  });
});
