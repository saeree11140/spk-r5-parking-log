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

function evidence(id: string): EvidenceResponse {
  return {
    createdAt: "2026-07-01T03:00:00.000Z",
    id,
    sizeBytes: 1000,
    uploadedBy: "นิติบุคคล",
    url: `https://evidence.test/${id}.jpg`,
  };
}

const violation = makeViolation({ evidenceCount: 2, sequenceNumber: 3 });

afterEach(() => vi.restoreAllMocks());

describe("EvidenceModal", () => {
  it("shows the first photo and switches with the thumbnails", async () => {
    const user = userEvent.setup();
    vi.spyOn(parkingApi, "listEvidence").mockResolvedValue([
      evidence("one"),
      evidence("two"),
    ]);
    renderWithQueryClient(
      <EvidenceModal
        editable
        houseCode="R5-001"
        onClose={() => undefined}
        violation={violation}
      />,
    );

    expect(
      await screen.findByRole("dialog", {
        name: "รูปหลักฐาน การกระทำผิดครั้งที่ 3",
      }),
    ).toBeInTheDocument();
    expect(await screen.findByAltText("รูปหลักฐานที่ 1")).toHaveAttribute(
      "src",
      "https://evidence.test/one.jpg",
    );

    await user.click(screen.getByRole("button", { name: "ดูรูปที่ 2" }));

    expect(screen.getByAltText("รูปหลักฐานที่ 2")).toHaveAttribute(
      "src",
      "https://evidence.test/two.jpg",
    );
    expect(
      screen.getByRole("link", { name: "เปิดรูปขนาดเต็ม" }),
    ).toHaveAttribute("href", "https://evidence.test/two.jpg");
  });

  it("deletes only after a second confirmation", async () => {
    const user = userEvent.setup();
    vi.spyOn(parkingApi, "listEvidence").mockResolvedValue([evidence("one")]);
    vi.spyOn(parkingApi, "deleteEvidence").mockResolvedValue();
    renderWithQueryClient(
      <EvidenceModal
        editable
        houseCode="R5-001"
        onClose={() => undefined}
        violation={violation}
      />,
    );

    await user.click(await screen.findByRole("button", { name: "ลบรูปนี้" }));
    expect(parkingApi.deleteEvidence).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "ยืนยันลบ" }));

    await waitFor(() =>
      expect(parkingApi.deleteEvidence).toHaveBeenCalledWith(
        "R5-001",
        violation.id,
        "one",
      ),
    );
  });

  it("only shows photos when the violation can no longer change", async () => {
    vi.spyOn(parkingApi, "listEvidence").mockResolvedValue([evidence("one")]);
    renderWithQueryClient(
      <EvidenceModal
        editable={false}
        houseCode="R5-001"
        onClose={() => undefined}
        violation={violation}
      />,
    );

    expect(await screen.findByAltText("รูปหลักฐานที่ 1")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "ลบรูปนี้" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "เลือกรูป" }),
    ).not.toBeInTheDocument();
  });

  it("lists failed uploads and retries just those", async () => {
    const user = userEvent.setup();
    vi.spyOn(parkingApi, "listEvidence").mockResolvedValue([]);
    const uploadEvidence = vi
      .spyOn(parkingApi, "uploadEvidence")
      .mockRejectedValueOnce(new Error("การเชื่อมต่อใช้เวลานานเกินไป"))
      .mockResolvedValueOnce(evidence("one"));
    renderWithQueryClient(
      <EvidenceModal
        editable
        houseCode="R5-001"
        onClose={() => undefined}
        violation={violation}
      />,
    );

    await user.upload(
      await screen.findByLabelText("รูปหลักฐาน (ไม่บังคับ)"),
      new File(["a"], "a.jpg", { type: "image/jpeg" }),
    );
    await user.click(screen.getByRole("button", { name: "อัปโหลด 1 รูป" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "a.jpg: การเชื่อมต่อใช้เวลานานเกินไป",
    );
    await user.click(screen.getByRole("button", { name: "ลองใหม่" }));

    await waitFor(() => expect(uploadEvidence).toHaveBeenCalledTimes(2));
    await waitFor(() =>
      expect(screen.queryByRole("alert")).not.toBeInTheDocument(),
    );
  });
});
