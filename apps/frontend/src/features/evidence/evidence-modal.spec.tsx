import type { EvidenceResponse } from "@spk-r5-parking-log/shared-types";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { parkingApi } from "@/lib/api/parking-api";
import { makeViolation } from "@/test/fixtures";
import { renderWithQueryClient } from "@/test/render";

import { EvidenceModal } from "./evidence-modal";

vi.mock("@/lib/image/shrink-image", () => ({
  shrinkImage: (file: Blob) => Promise.resolve(file),
}));

const photo: EvidenceResponse = {
  createdAt: "2026-07-01T03:00:00.000Z",
  id: "photo-1",
  sizeBytes: 1000,
  uploadedBy: "นิติบุคคล",
  url: "https://evidence.test/photo-1.jpg",
};

const violation = makeViolation({ evidenceCount: 1, sequenceNumber: 3 });

function renderModal(editable = true) {
  renderWithQueryClient(
    <EvidenceModal
      editable={editable}
      houseCode="R5-001"
      onClose={() => undefined}
      violation={violation}
    />,
  );
}

afterEach(() => vi.restoreAllMocks());

describe("EvidenceModal", () => {
  it("shows the photo without a way to add another", async () => {
    vi.spyOn(parkingApi, "listEvidence").mockResolvedValue([photo]);
    renderModal();

    expect(
      await screen.findByRole("dialog", {
        name: "รูปหลักฐาน การกระทำผิดครั้งที่ 3",
      }),
    ).toBeInTheDocument();
    expect(await screen.findByAltText("รูปหลักฐาน")).toHaveAttribute(
      "src",
      photo.url,
    );
    expect(
      screen.getByRole("link", { name: "เปิดรูปขนาดเต็ม" }),
    ).toHaveAttribute("href", photo.url);
    expect(
      screen.queryByRole("button", { name: "เลือกรูป" }),
    ).not.toBeInTheDocument();
  });

  it("deletes only after a second confirmation that warns it is final", async () => {
    const user = userEvent.setup();
    vi.spyOn(parkingApi, "listEvidence").mockResolvedValue([photo]);
    vi.spyOn(parkingApi, "deleteEvidence").mockResolvedValue();
    renderModal();

    await user.click(await screen.findByRole("button", { name: "ลบรูปนี้" }));
    expect(screen.getByText(/ลบแล้วกู้คืนไม่ได้/)).toBeInTheDocument();
    expect(parkingApi.deleteEvidence).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "ยืนยันลบ" }));

    await waitFor(() =>
      expect(parkingApi.deleteEvidence).toHaveBeenCalledWith(
        "R5-001",
        violation.id,
        "photo-1",
      ),
    );
  });

  it("only shows the photo when the violation can no longer change", async () => {
    vi.spyOn(parkingApi, "listEvidence").mockResolvedValue([photo]);
    renderModal(false);

    expect(await screen.findByAltText("รูปหลักฐาน")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "ลบรูปนี้" }),
    ).not.toBeInTheDocument();
  });

  it("offers a picker when there is no photo, and retries a failed upload", async () => {
    const user = userEvent.setup();
    vi.spyOn(parkingApi, "listEvidence").mockResolvedValue([]);
    const uploadEvidence = vi
      .spyOn(parkingApi, "uploadEvidence")
      .mockRejectedValueOnce(new Error("การเชื่อมต่อใช้เวลานานเกินไป"))
      .mockResolvedValueOnce(photo);
    renderModal();

    await user.upload(
      await screen.findByLabelText("รูปหลักฐาน (ไม่บังคับ)"),
      new File(["a"], "a.jpg", { type: "image/jpeg" }),
    );
    await user.click(screen.getByRole("button", { name: "อัปโหลดรูป" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "อัปโหลดรูปไม่สำเร็จ: การเชื่อมต่อใช้เวลานานเกินไป",
    );
    await user.click(screen.getByRole("button", { name: "ลองใหม่" }));

    await waitFor(() => expect(uploadEvidence).toHaveBeenCalledTimes(2));
    await waitFor(() =>
      expect(screen.queryByRole("alert")).not.toBeInTheDocument(),
    );
  });
});
