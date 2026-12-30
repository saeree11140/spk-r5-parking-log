import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api/api-error";
import { parkingApi } from "@/lib/api/parking-api";
import {
  makeCycle,
  makeHouseDetail,
  makeViolation,
  PET_CATEGORY,
} from "@/test/fixtures";
import { renderWithRouter } from "@/test/render";

import { HouseDetailPage } from "./house-detail-page";

afterEach(() => {
  vi.restoreAllMocks();
});

const pendingFine = {
  amountBaht: 1_000,
  id: "fine-pending",
  paidAt: null,
  reference: null,
  status: "PENDING" as const,
};

const house = makeHouseDetail({
  cycles: [
    makeCycle({
      closedAt: "2026-06-10T03:00:00.000Z",
      cycleNumber: 1,
      fineRuleVersion: "V1",
      id: "cycle-001",
      status: "CLOSED",
      violationCount: 1,
      violations: [
        makeViolation({
          fine: {
            amountBaht: 1_000,
            id: "fine-paid",
            paidAt: "2026-06-10T03:00:00.000Z",
            reference: "receipt-001",
            status: "PAID",
          },
          id: "violation-old",
          sequenceNumber: 3,
          status: "PAID",
        }),
      ],
    }),
    makeCycle({
      cycleNumber: 2,
      id: "cycle-002",
      pendingAmountBaht: 1_000,
      pendingFineCount: 1,
      totalFineAmountBaht: 1_000,
      violationCount: 3,
      violations: [
        makeViolation({
          id: "violation-two",
          sequenceNumber: 2,
        }),
        makeViolation({
          cancellationReason: "บันทึกผิดบ้าน",
          cancelledAt: "2026-07-02T03:00:00.000Z",
          id: "violation-cancelled",
          sequenceNumber: null,
          status: "CANCELLED",
        }),
        makeViolation({
          id: "violation-one",
          sequenceNumber: 1,
        }),
        makeViolation({
          fine: pendingFine,
          id: "violation-three",
          sequenceNumber: 3,
          status: "PENDING_FINE",
        }),
      ],
    }),
  ],
});

describe("HouseDetailPage", () => {
  it("shows loading, then an empty history explanation", async () => {
    vi.spyOn(parkingApi, "getHouse").mockResolvedValue(
      makeHouseDetail({ cycles: [] }),
    );

    await renderWithRouter(<HouseDetailPage houseCode="R5-001" />, {
      path: "$",
      initialEntry: "/houses/R5-001",
    });

    expect(
      screen.getByRole("status", { name: "กำลังโหลดรายละเอียดบ้าน" }),
    ).toBeInTheDocument();
    expect(
      await screen.findByText("ยังไม่มีประวัติการกระทำผิด"),
    ).toBeInTheDocument();
  });

  it("shows a safe error and retries", async () => {
    const user = userEvent.setup();
    vi.spyOn(parkingApi, "getHouse")
      .mockRejectedValueOnce(
        new ApiError("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้", "NETWORK_ERROR", null),
      )
      .mockResolvedValueOnce(house);

    await renderWithRouter(<HouseDetailPage houseCode="R5-001" />, {
      path: "$",
      initialEntry: "/houses/R5-001",
    });
    expect(
      await screen.findByText("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้"),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "ลองใหม่" }));

    expect(
      await screen.findByRole("heading", { name: "R5-001" }),
    ).toBeInTheDocument();
    expect(parkingApi.getHouse).toHaveBeenCalledTimes(2);
  });

  it("renders breadcrumb, current summary and newest cycles first", async () => {
    vi.spyOn(parkingApi, "getHouse").mockResolvedValue(house);

    await renderWithRouter(<HouseDetailPage houseCode="R5-001" />, {
      path: "$",
      initialEntry: "/houses/R5-001",
    });
    expect(
      await screen.findByRole("heading", { name: "R5-001" }),
    ).toBeInTheDocument();

    expect(screen.getByRole("link", { name: "รายชื่อบ้าน" })).toHaveAttribute(
      "href",
      "/houses",
    );
    expect(screen.getByText("รอบปัจจุบัน")).toBeInTheDocument();
    expect(
      within(screen.getByRole("region", { name: "สรุปบ้าน" })).getByText(
        "฿1,000",
      ),
    ).toBeInTheDocument();
    expect(
      screen
        .getAllByRole("heading", { level: 2 })
        .map((heading) => heading.textContent),
    ).toEqual(["จอดรถผิดระเบียบ", "ประวัติรอบ", "รอบที่ 2", "รอบที่ 1"]);
    expect(
      within(
        screen.getByRole("region", { name: "จอดรถผิดระเบียบ รอบที่ 2" }),
      ).getByRole("table"),
    ).toHaveClass("cycle-table");
  });

  it("summarizes each open category cycle separately", async () => {
    vi.spyOn(parkingApi, "getHouse").mockResolvedValue(
      makeHouseDetail({
        cycles: [
          ...house.cycles,
          makeCycle({
            category: PET_CATEGORY,
            id: "cycle-pet",
            pendingAmountBaht: 500,
            pendingFineCount: 1,
            violationCount: 3,
          }),
        ],
      }),
    );

    await renderWithRouter(<HouseDetailPage houseCode="R5-001" />, {
      path: "$",
      initialEntry: "/houses/R5-001",
    });

    const summary = await screen.findByRole("region", { name: "สรุปบ้าน" });
    const parking = within(summary).getByRole("region", {
      name: "จอดรถผิดระเบียบ",
    });
    const pet = within(summary).getByRole("region", {
      name: "สัตว์เลี้ยงขับถ่าย",
    });
    expect(within(parking).getByText("฿1,000")).toBeInTheDocument();
    expect(within(pet).getByText("฿500")).toBeInTheDocument();
    expect(
      within(
        screen.getByRole("region", { name: "สัตว์เลี้ยงขับถ่าย รอบที่ 1" }),
      ).getByText("สัตว์เลี้ยงขับถ่าย"),
    ).toBeInTheDocument();
  });

  it("labels the fine rule each cycle uses", async () => {
    vi.spyOn(parkingApi, "getHouse").mockResolvedValue(house);

    await renderWithRouter(<HouseDetailPage houseCode="R5-001" />, {
      path: "$",
      initialEntry: "/houses/R5-001",
    });

    expect(
      within(
        await screen.findByRole("region", { name: "จอดรถผิดระเบียบ รอบที่ 2" }),
      ).getByText("กติกาใหม่: แจ้งเตือน 1 ครั้ง"),
    ).toBeInTheDocument();
    expect(
      within(
        screen.getByRole("region", { name: "จอดรถผิดระเบียบ รอบที่ 1" }),
      ).getByText("กติกาเดิม: แจ้งเตือน 2 ครั้ง"),
    ).toBeInTheDocument();
  });

  it("orders active violations by sequence and cancelled records last", async () => {
    vi.spyOn(parkingApi, "getHouse").mockResolvedValue(house);
    await renderWithRouter(<HouseDetailPage houseCode="R5-001" />, {
      path: "$",
      initialEntry: "/houses/R5-001",
    });

    const cycle = await screen.findByRole("region", {
      name: "จอดรถผิดระเบียบ รอบที่ 2",
    });
    const rows = within(cycle).getAllByRole("row").slice(1);

    expect(rows.map((row) => row.dataset.violationId)).toEqual([
      "violation-one",
      "violation-two",
      "violation-three",
      "violation-cancelled",
    ]);
    expect(within(cycle).getByText(/บันทึกผิดบ้าน/)).toBeInTheDocument();
  });

  it("shows payment details and only valid row actions", async () => {
    vi.spyOn(parkingApi, "getHouse").mockResolvedValue(house);
    await renderWithRouter(<HouseDetailPage houseCode="R5-001" />, {
      path: "$",
      initialEntry: "/houses/R5-001",
    });
    await screen.findByRole("heading", { name: "R5-001" });

    expect(screen.getByText("receipt-001")).toBeInTheDocument();
    expect(
      screen.getByRole("button", {
        name: "บันทึกชำระค่าปรับครั้งที่ 3",
      }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", {
        name: "ยกเลิกการกระทำผิดครั้งที่ 3",
      }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", {
        name: "ยกเลิกการกระทำผิดครั้งที่ 1",
      }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", {
        name: "ยกเลิกการกระทำผิดครั้งที่ null",
      }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "แก้ไขการกระทำผิดครั้งที่ 1" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "แก้ไขการกระทำผิดครั้งที่ 3" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", {
        name: "แก้ไขการกระทำผิดครั้งที่ null",
      }),
    ).not.toBeInTheDocument();
    const firstViolationRow = screen
      .getByRole("button", { name: "แก้ไขการกระทำผิดครั้งที่ 1" })
      .closest("tr");
    expect(
      within(firstViolationRow as HTMLTableRowElement)
        .getAllByRole("button")
        .map((button) => button.getAttribute("aria-label")),
    ).toEqual([
      "รูปหลักฐานครั้งที่ 1 (0 รูป)",
      "แก้ไขการกระทำผิดครั้งที่ 1",
      "ยกเลิกการกระทำผิดครั้งที่ 1",
    ]);
  });

  it("hides edit and cancel actions for cancelled, closed, or paid cycles", async () => {
    const paidCycleHouse = makeHouseDetail({
      cycles: [
        makeCycle({
          cycleNumber: 2,
          paidFineCount: 1,
          violations: [
            makeViolation({ id: "warning", sequenceNumber: 1 }),
            makeViolation({
              id: "cancelled",
              sequenceNumber: null,
              status: "CANCELLED",
            }),
            makeViolation({
              fine: {
                amountBaht: 1_000,
                id: "paid",
                paidAt: "2026-07-02T03:00:00.000Z",
                reference: null,
                status: "PAID",
              },
              id: "paid-violation",
              sequenceNumber: 3,
              status: "PAID",
            }),
          ],
        }),
        makeCycle({
          closedAt: "2026-07-03T03:00:00.000Z",
          cycleNumber: 1,
          status: "CLOSED",
          violations: [makeViolation({ id: "closed", sequenceNumber: 2 })],
        }),
      ],
    });
    vi.spyOn(parkingApi, "getHouse").mockResolvedValue(paidCycleHouse);

    await renderWithRouter(<HouseDetailPage houseCode="R5-001" />, {
      path: "$",
      initialEntry: "/houses/R5-001",
    });
    await screen.findByRole("heading", { name: "R5-001" });

    expect(
      screen.queryByRole("button", { name: /ยกเลิกการกระทำผิด/ }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /แก้ไขการกระทำผิด/ }),
    ).not.toBeInTheDocument();
  });

  it("refreshes only when requested", async () => {
    const user = userEvent.setup();
    vi.spyOn(parkingApi, "getHouse").mockResolvedValue(house);
    await renderWithRouter(<HouseDetailPage houseCode="R5-001" />, {
      path: "$",
      initialEntry: "/houses/R5-001",
    });
    await screen.findByRole("heading", { name: "R5-001" });

    await user.click(
      screen.getByRole("button", { name: "รีเฟรชรายละเอียดบ้าน" }),
    );

    expect(parkingApi.getHouse).toHaveBeenCalledTimes(2);
  });

  it("opens the selected create, edit, cancel and mark-paid dialogs", async () => {
    const user = userEvent.setup();
    vi.spyOn(parkingApi, "getHouse").mockResolvedValue(house);
    await renderWithRouter(<HouseDetailPage houseCode="R5-001" />, {
      path: "$",
      initialEntry: "/houses/R5-001",
    });
    await screen.findByRole("heading", { name: "R5-001" });

    await user.click(screen.getByRole("button", { name: "บันทึกการกระทำผิด" }));
    expect(
      screen.getByRole("dialog", { name: "บันทึกการกระทำผิด" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "ปิด" }));

    await user.click(
      screen.getByRole("button", { name: "แก้ไขการกระทำผิดครั้งที่ 2" }),
    );
    expect(
      screen.getByRole("dialog", { name: "แก้ไขการกระทำผิด" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "เลือกวันที่ วันเวลาเกิดเหตุ" }),
    ).toHaveTextContent("01/07/2569");
    expect(screen.getByLabelText("เวลา วันเวลาเกิดเหตุ")).toHaveValue(
      "10:00:00",
    );
    expect(screen.getByLabelText("หมายเหตุ")).toHaveValue("ทดสอบ");
    await user.click(screen.getByRole("button", { name: "ปิด" }));

    await user.click(
      screen.getByRole("button", { name: "ยกเลิกการกระทำผิดครั้งที่ 2" }),
    );
    expect(
      screen.getByRole("dialog", { name: "ยกเลิกการกระทำผิดครั้งที่ 2" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "ปิด" }));

    await user.click(
      screen.getByRole("button", {
        name: "บันทึกชำระค่าปรับครั้งที่ 3",
      }),
    );
    expect(
      screen.getByRole("dialog", {
        name: "บันทึกชำระค่าปรับครั้งที่ 3",
      }),
    ).toBeInTheDocument();
  });

  it("refetches and renders the reordered note and fine state after editing", async () => {
    const user = userEvent.setup();
    const updatedHouse = makeHouseDetail({
      ...house,
      cycles: [
        house.cycles[0]!,
        makeCycle({
          ...house.cycles[1],
          violations: [
            makeViolation({
              fine: { ...pendingFine, amountBaht: 0, status: "CANCELLED" },
              id: "violation-three",
              note: "แก้ลำดับแล้ว",
              occurredAt: "2026-06-30T02:00:30.000Z",
              sequenceNumber: 1,
              status: "WARNING",
            }),
            makeViolation({
              id: "violation-one",
              sequenceNumber: 2,
            }),
            makeViolation({
              fine: { ...pendingFine, id: "fine-resequenced" },
              id: "violation-two",
              sequenceNumber: 3,
              status: "PENDING_FINE",
            }),
            makeViolation({
              cancellationReason: "บันทึกผิดบ้าน",
              cancelledAt: "2026-07-02T03:00:00.000Z",
              id: "violation-cancelled",
              sequenceNumber: null,
              status: "CANCELLED",
            }),
          ],
        }),
      ],
    });
    vi.spyOn(parkingApi, "getHouse")
      .mockResolvedValueOnce(house)
      .mockResolvedValueOnce(updatedHouse);
    vi.spyOn(parkingApi, "updateViolation").mockResolvedValue({} as never);
    await renderWithRouter(<HouseDetailPage houseCode="R5-001" />, {
      path: "$",
      initialEntry: "/houses/R5-001",
    });
    await screen.findByRole("heading", { name: "R5-001" });

    await user.click(
      screen.getByRole("button", { name: "แก้ไขการกระทำผิดครั้งที่ 3" }),
    );
    await user.click(
      screen.getByRole("button", { name: "เลือกวันที่ วันเวลาเกิดเหตุ" }),
    );
    await user.click(screen.getByRole("button", { name: "เดือนก่อนหน้า" }));
    await user.click(
      screen.getByRole("button", { name: /ที่ 30 มิถุนายน 2569$/ }),
    );
    fireEvent.change(screen.getByLabelText("เวลา วันเวลาเกิดเหตุ"), {
      target: { value: "09:00:30" },
    });
    const noteInput = screen.getByLabelText("หมายเหตุ");
    await user.clear(noteInput);
    await user.type(noteInput, "แก้ลำดับแล้ว");
    await user.click(screen.getByRole("button", { name: "บันทึก" }));

    expect(await screen.findByText("แก้ไขการกระทำผิดแล้ว")).toBeInTheDocument();
    await waitFor(() =>
      expect(parkingApi.updateViolation).toHaveBeenCalledWith(
        "R5-001",
        "violation-three",
        {
          note: "แก้ลำดับแล้ว",
          occurredAt: "2026-06-30T02:00:30.000Z",
        },
      ),
    );
    expect(parkingApi.getHouse).toHaveBeenCalledTimes(2);

    const cycle = screen.getByRole("region", {
      name: "จอดรถผิดระเบียบ รอบที่ 2",
    });
    const rows = within(cycle).getAllByRole("row").slice(1);
    expect(rows.map((row) => row.dataset.violationId)).toEqual([
      "violation-three",
      "violation-one",
      "violation-two",
      "violation-cancelled",
    ]);
    expect(within(rows[0]!).getByText("แก้ลำดับแล้ว")).toBeInTheDocument();
    expect(within(rows[0]!).getByText("แจ้งเตือน")).toBeInTheDocument();
    expect(within(rows[0]!).getByText("฿0")).toBeInTheDocument();
    expect(within(rows[2]!).getByText("รอชำระค่าปรับ")).toBeInTheDocument();
    expect(within(rows[2]!).getByText("฿1,000")).toBeInTheDocument();
  });

  it("starts a new violation at the time the form opens, not the page", async () => {
    vi.useFakeTimers({
      now: new Date("2026-12-30T01:00:00.000Z"),
      toFake: ["Date"],
    });
    try {
      const user = userEvent.setup();
      vi.spyOn(parkingApi, "getHouse").mockResolvedValue(house);
      vi.spyOn(parkingApi, "getViolationCategories").mockResolvedValue([]);
      await renderWithRouter(<HouseDetailPage houseCode="R5-001" />, {
        path: "$",
        initialEntry: "/houses/R5-001",
      });
      const openForm = await screen.findByRole("button", {
        name: "บันทึกการกระทำผิด",
      });
      const openedAt = async () => {
        await user.click(openForm);
        const time = screen.getByLabelText<HTMLInputElement>(
          "เวลา วันเวลาเกิดเหตุ",
        ).value;
        await user.click(screen.getByRole("button", { name: "ยกเลิก" }));
        return time;
      };
      const first = await openedAt();

      vi.setSystemTime(new Date("2026-12-30T03:00:00.000Z"));
      const second = await openedAt();

      expect(Number(second.slice(0, 2)) - Number(first.slice(0, 2))).toBe(2);
    } finally {
      vi.useRealTimers();
    }
  });
});
