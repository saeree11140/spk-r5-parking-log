import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api/api-error";
import { parkingApi } from "@/lib/api/parking-api";
import { useDashboardStore } from "@/stores/dashboard-store";
import {
  makeCycleSummary,
  makeHouseSummary,
  PARKING_CATEGORY,
  PET_CATEGORY,
} from "@/test/fixtures";
import { renderWithQueryClient } from "@/test/render";

import { DashboardPage } from "./dashboard-page";

const houses = [
  makeHouseSummary({
    actualHouseNumber: "99/1",
    code: "R5-001",
    currentCycles: [],
    id: "house-001",
    sequenceNumber: 1,
  }),
  makeHouseSummary({
    actualHouseNumber: "99/2",
    code: "R5-002",
    currentCycles: [
      makeCycleSummary({
        cycleNumber: 1,
        fineRuleVersion: "V2",
        id: "cycle-002",
        pendingAmountBaht: 1_000,
        pendingFineCount: 1,
        violationCount: 3,
      }),
    ],
    id: "house-002",
    sequenceNumber: 2,
  }),
  makeHouseSummary({
    actualHouseNumber: "99/164",
    code: "R5-164",
    currentCycles: [
      makeCycleSummary({
        cycleNumber: 1,
        fineRuleVersion: "V2",
        id: "cycle-164",
        pendingAmountBaht: 500,
        pendingFineCount: 1,
        violationCount: 4,
      }),
    ],
    id: "house-164",
    sequenceNumber: 164,
  }),
];

beforeEach(() => {
  useDashboardStore.getState().resetDashboard();
  vi.spyOn(parkingApi, "getViolationCategories").mockResolvedValue([
    PARKING_CATEGORY,
    PET_CATEGORY,
  ]);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("DashboardPage", () => {
  it("keeps the house directory out of the overview route", async () => {
    vi.spyOn(parkingApi, "getHouses").mockResolvedValue(houses);

    renderWithQueryClient(<DashboardPage />);

    expect(await screen.findByText("บ้านทั้งหมด")).toBeInTheDocument();
    expect(
      screen.queryByRole("searchbox", { name: "ค้นหาบ้าน" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "ดูรายละเอียด" }),
    ).not.toBeInTheDocument();
  });

  it("preserves dashboard layout while houses are loading", () => {
    vi.spyOn(parkingApi, "getHouses").mockReturnValue(new Promise(() => {}));

    renderWithQueryClient(<DashboardPage />);

    expect(
      screen.getByRole("status", { name: "กำลังโหลดภาพรวม" }),
    ).toBeInTheDocument();
    expect(screen.getAllByLabelText("กำลังโหลดตัวเลขสรุป")).toHaveLength(4);
  });

  it("shows a safe network error and retries the query", async () => {
    const user = userEvent.setup();
    vi.spyOn(parkingApi, "getHouses")
      .mockRejectedValueOnce(
        new ApiError("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้", "NETWORK_ERROR", null),
      )
      .mockResolvedValueOnce(houses);

    renderWithQueryClient(<DashboardPage />);

    expect(
      await screen.findByText("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้"),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "ลองใหม่" }));

    expect(await screen.findByText("บ้านทั้งหมด")).toBeInTheDocument();
    expect(parkingApi.getHouses).toHaveBeenCalledTimes(2);
  });

  it("explains when the API has no houses", async () => {
    vi.spyOn(parkingApi, "getHouses").mockResolvedValue([]);

    renderWithQueryClient(<DashboardPage />);

    expect(await screen.findByText("ยังไม่มีข้อมูลบ้าน")).toBeInTheDocument();
  });

  it("renders KPI values without house rows", async () => {
    vi.spyOn(parkingApi, "getHouses").mockResolvedValue([
      houses[2],
      houses[0],
      houses[1],
    ]);

    renderWithQueryClient(<DashboardPage />);

    expect(await screen.findByText("บ้านทั้งหมด")).toBeInTheDocument();
    expect(screen.getByText("ยอดรอชำระรวม")).toBeInTheDocument();
    expect(screen.getByText("฿1,500")).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "ดูรายละเอียด" }),
    ).not.toBeInTheDocument();
  });

  it("narrows KPI values to the selected category", async () => {
    const user = userEvent.setup();
    vi.spyOn(parkingApi, "getHouses").mockResolvedValue([
      ...houses,
      makeHouseSummary({
        code: "R5-050",
        currentCycles: [
          makeCycleSummary({
            category: PET_CATEGORY,
            id: "cycle-pet",
            pendingAmountBaht: 700,
            pendingFineCount: 1,
            violationCount: 2,
          }),
        ],
        id: "house-050",
        sequenceNumber: 50,
      }),
    ]);
    renderWithQueryClient(<DashboardPage />);
    expect(await screen.findByText("฿2,200")).toBeInTheDocument();

    const select = screen.getByLabelText("กรองหมวด");
    expect(select).toHaveValue("ALL");
    await user.selectOptions(
      select,
      await screen.findByRole("option", { name: PET_CATEGORY.name }),
    );

    expect(await screen.findByText("฿700")).toBeInTheDocument();
  });

  it("keeps a selected category visible while its name is unavailable", async () => {
    vi.mocked(parkingApi.getViolationCategories).mockRejectedValue(
      new ApiError("ล้มเหลว", "INTERNAL_ERROR", 500),
    );
    useDashboardStore.getState().setCategoryFilter(PET_CATEGORY.id);
    vi.spyOn(parkingApi, "getHouses").mockResolvedValue(houses);
    renderWithQueryClient(<DashboardPage />);

    expect(await screen.findByText("โหลดหมวดไม่สำเร็จ")).toBeInTheDocument();
    const select = screen.getByLabelText("กรองหมวด");
    expect(select).toHaveValue(PET_CATEGORY.id);
    expect(
      screen.getByRole("option", { name: "หมวดที่เลือกไว้", selected: true }),
    ).toBeInTheDocument();
  });

  it("refreshes houses only when requested", async () => {
    const user = userEvent.setup();
    vi.spyOn(parkingApi, "getHouses").mockResolvedValue(houses);
    renderWithQueryClient(<DashboardPage />);
    await screen.findByText("บ้านทั้งหมด");

    await user.click(screen.getByRole("button", { name: "รีเฟรชข้อมูลบ้าน" }));

    expect(parkingApi.getHouses).toHaveBeenCalledTimes(2);
  });
});
