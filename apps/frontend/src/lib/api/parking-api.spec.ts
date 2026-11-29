import type {
  HouseDetail,
  HouseSummary,
  MarkFinePaidResponse,
  UpdateViolationInput,
  ViolationMutationResponse,
} from "@spk-r5-parking-log/shared-types";
import { afterEach, describe, expect, it, vi } from "vitest";

import { makeHouseDetail, makeHouseSummary } from "@/test/fixtures";

import { apiClient } from "./client";
import { parkingApi } from "./parking-api";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("parkingApi", () => {
  it("loads all houses", async () => {
    const data: HouseSummary[] = [makeHouseSummary()];
    vi.spyOn(apiClient, "get").mockResolvedValue({ data });

    await expect(parkingApi.getHouses()).resolves.toEqual(data);
    expect(apiClient.get).toHaveBeenCalledWith("/houses");
  });

  it("loads one encoded house code", async () => {
    const data: HouseDetail = makeHouseDetail();
    vi.spyOn(apiClient, "get").mockResolvedValue({ data });

    await expect(parkingApi.getHouse("R5-001")).resolves.toEqual(data);
    expect(apiClient.get).toHaveBeenCalledWith("/houses/R5-001");
  });

  it("lists violation categories", async () => {
    const data = [{ id: "category-parking", isActive: true, name: "จอดรถ" }];
    vi.spyOn(apiClient, "get").mockResolvedValue({ data });

    await expect(parkingApi.getViolationCategories()).resolves.toBe(data);
    expect(apiClient.get).toHaveBeenCalledWith("/violation-categories");
  });

  it("manages violation categories", async () => {
    const data = { id: "category/1", isActive: true, name: "เสียงดัง" };
    vi.spyOn(apiClient, "post").mockResolvedValue({ data });
    vi.spyOn(apiClient, "patch").mockResolvedValue({ data });

    await expect(
      parkingApi.createViolationCategory({ name: "เสียงดัง" }),
    ).resolves.toBe(data);
    await parkingApi.renameViolationCategory("category/1", { name: "ดัง" });
    await parkingApi.deactivateViolationCategory("category/1");
    await parkingApi.activateViolationCategory("category/1");

    expect(apiClient.post).toHaveBeenNthCalledWith(1, "/violation-categories", {
      name: "เสียงดัง",
    });
    expect(apiClient.patch).toHaveBeenCalledWith(
      "/violation-categories/category%2F1",
      { name: "ดัง" },
    );
    expect(apiClient.post).toHaveBeenNthCalledWith(
      2,
      "/violation-categories/category%2F1/deactivate",
    );
    expect(apiClient.post).toHaveBeenNthCalledWith(
      3,
      "/violation-categories/category%2F1/activate",
    );
  });

  it("creates a violation with the API payload", async () => {
    const data = {} as ViolationMutationResponse;
    const input = {
      categoryId: "category-parking",
      note: "กีดขวาง",
      occurredAt: "2026-07-01T03:00:00.000Z",
    };
    vi.spyOn(apiClient, "post").mockResolvedValue({ data });

    await expect(parkingApi.createViolation("R5-001", input)).resolves.toBe(
      data,
    );
    expect(apiClient.post).toHaveBeenCalledWith(
      "/houses/R5-001/violations",
      input,
    );
  });

  it("updates a violation using encoded house and violation IDs", async () => {
    const data = {} as ViolationMutationResponse;
    const input: UpdateViolationInput = {
      occurredAt: "2026-07-01T03:00:00.000Z",
      note: null,
    };
    vi.spyOn(apiClient, "patch").mockResolvedValue({ data });

    await expect(
      parkingApi.updateViolation("A/1", "violation/1", input),
    ).resolves.toBe(data);
    expect(apiClient.patch).toHaveBeenCalledWith(
      "/houses/A%2F1/violations/violation%2F1",
      input,
    );
  });

  it("cancels by violation ID rather than fine ID", async () => {
    const data = {} as ViolationMutationResponse;
    const input = { reason: "บันทึกผิดบ้าน" };
    vi.spyOn(apiClient, "post").mockResolvedValue({ data });

    await parkingApi.cancelViolation(
      "R5-001",
      "400815ca-caf9-4106-86f2-99895fa014fe",
      input,
    );

    expect(apiClient.post).toHaveBeenCalledWith(
      "/houses/R5-001/violations/400815ca-caf9-4106-86f2-99895fa014fe/cancel",
      input,
    );
  });

  it("marks a violation fine paid without an amount payload", async () => {
    const data = {} as MarkFinePaidResponse;
    const input = {
      paidAt: "2026-07-01T03:00:00.000Z",
      reference: "receipt-001",
    };
    vi.spyOn(apiClient, "post").mockResolvedValue({ data });

    await parkingApi.markFinePaid(
      "R5-001",
      "400815ca-caf9-4106-86f2-99895fa014fe",
      input,
    );

    expect(apiClient.post).toHaveBeenCalledWith(
      "/houses/R5-001/violations/400815ca-caf9-4106-86f2-99895fa014fe/mark-paid",
      input,
    );
    expect(input).not.toHaveProperty("amountBaht");
  });

  it("sends an evidence photo as multipart, not JSON", async () => {
    const originalAdapter = apiClient.defaults.adapter;
    let sent: unknown;
    apiClient.defaults.adapter = (config) => {
      sent = config.data;
      return Promise.resolve({
        config,
        data: { id: "evidence-1" },
        headers: {},
        status: 201,
        statusText: "Created",
      });
    };

    try {
      await parkingApi.uploadEvidence(
        "R5-001",
        "violation-1",
        new Blob(["jpeg-bytes"], { type: "image/jpeg" }),
      );
    } finally {
      apiClient.defaults.adapter = originalAdapter;
    }

    expect(sent).toBeInstanceOf(FormData);
    expect((sent as FormData).get("file")).toBeInstanceOf(Blob);
  });
});
