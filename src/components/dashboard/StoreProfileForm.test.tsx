// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { LOGO_MAX_BYTES } from "@/lib/domain/files";

const mocks = vi.hoisted(() => ({
  refresh: vi.fn(),
  getToken: vi.fn().mockResolvedValue("fresh-token"),
  apiFetch: vi.fn(),
  uploadFilesBatch: vi.fn(),
  updateStoreProfileAction: vi.fn(),
  removeStoreLogoAction: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: mocks.refresh }),
}));

vi.mock("@clerk/nextjs", () => ({
  useAuth: () => ({ getToken: mocks.getToken }),
}));

vi.mock("@/client/apiFetch", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/client/apiFetch")>();
  return {
    ...actual,
    apiFetch: mocks.apiFetch,
  };
});

vi.mock("@/client/uploadManager", () => ({
  uploadFilesBatch: mocks.uploadFilesBatch,
}));

vi.mock("@/server/actions/stores", () => ({
  updateStoreProfileAction: mocks.updateStoreProfileAction,
  removeStoreLogoAction: mocks.removeStoreLogoAction,
}));

vi.mock("sonner", () => ({
  toast: {
    success: mocks.toastSuccess,
    error: mocks.toastError,
  },
}));

import { StoreProfileForm } from "@/components/dashboard/StoreProfileForm";

const BASE_PROFILE = {
  id: "11111111-1111-4111-8111-111111111111",
  slug: "lakshmi-xerox-1234",
  name: "Lakshmi Xerox",
  phone: "+919876543210",
  publicPhoneVisible: true,
  address: "Shop 4, College Road, Pune",
  logoUrl: null,
  status: "active" as const,
  statusReason: null,
  timezone: "Asia/Kolkata",
};

describe("components/dashboard/StoreProfileForm", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it("rejects oversized logos client-side with 1 MB message without calling backend", async () => {
    const { container } = render(<StoreProfileForm profile={BASE_PROFILE} />);
    const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
    const bigFile = new File([new Uint8Array(LOGO_MAX_BYTES + 1)], "huge.png", {
      type: "image/png",
    });

    fireEvent.change(fileInput, { target: { files: [bigFile] } });

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("Logo is larger than 1 MB.");
    expect(mocks.apiFetch).not.toHaveBeenCalled();
    expect(mocks.uploadFilesBatch).not.toHaveBeenCalled();
  });

  it("uploads valid logo via 2-phase signed upload and updates preview", async () => {
    const newLogoUrl = "https://cdn.example/store-logos/111/222.png";
    mocks.apiFetch
      .mockResolvedValueOnce({
        fileId: "22222222-2222-4222-8222-222222222222",
        ext: "png",
        signedUrl: "https://storage.example/signed-put",
        token: "tok",
        contentType: "image/png",
      })
      .mockResolvedValueOnce({ logoUrl: newLogoUrl });
    mocks.uploadFilesBatch.mockResolvedValueOnce({
      allSucceeded: true,
      progress: {},
    });

    const { container } = render(<StoreProfileForm profile={BASE_PROFILE} />);
    const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
    const validFile = new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], "logo.png", {
      type: "image/png",
    });

    fireEvent.change(fileInput, { target: { files: [validFile] } });

    await waitFor(() => {
      expect(mocks.toastSuccess).toHaveBeenCalledWith("Logo updated");
    });
    expect(mocks.uploadFilesBatch).toHaveBeenCalledTimes(1);
    expect(mocks.refresh).toHaveBeenCalledTimes(1);
  });

  it("shows inline error alert instead of crashing when Server Action throws unexpected response", async () => {
    mocks.updateStoreProfileAction.mockRejectedValueOnce(
      new Error("An unexpected response was received from the server."),
    );

    render(<StoreProfileForm profile={BASE_PROFILE} />);
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("Something went wrong. Try again.");
    expect(mocks.toastError).toHaveBeenCalledWith("Something went wrong. Try again.");
  });
});
