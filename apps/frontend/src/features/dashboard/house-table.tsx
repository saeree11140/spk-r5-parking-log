import type { HouseSummary } from "@spk-r5-parking-log/shared-types";
import { ArrowUpRight } from "lucide-react";
import { Link } from "@tanstack/react-router";

import { StatusBadge } from "@/components/ui/status-badge";
import type { CategoryFilter } from "@/stores/dashboard-store";

import { getCurrentActivity } from "./dashboard-selectors";
import { formatBaht } from "./dashboard-summary";

export function HouseTable({
  categoryFilter,
  houses,
}: {
  categoryFilter: CategoryFilter;
  houses: HouseSummary[];
}) {
  return (
    <div className="table-card">
      <div className="table-scroll">
        <table className="house-table">
          <thead>
            <tr>
              <th scope="col">รหัสบ้าน</th>
              <th scope="col">เลขที่บ้าน</th>
              <th scope="col">การกระทำผิดรอบปัจจุบัน</th>
              <th scope="col">ค่าปรับรอชำระ</th>
              <th scope="col">ยอดค้าง</th>
              <th scope="col">สถานะ</th>
              <th className="cell-detail" scope="col">
                จัดการ
              </th>
            </tr>
          </thead>
          <tbody>
            {houses.map((house) => {
              const activity = getCurrentActivity(house, categoryFilter);

              return (
                <tr key={house.id}>
                  <td className="cell-code">
                    {/* Also a link: narrow tables drop the detail column. */}
                    <Link
                      aria-label={`ดูรายละเอียดบ้าน ${house.code}`}
                      className="house-code"
                      params={{ houseCode: house.code }}
                      to="/houses/$houseCode"
                    >
                      {house.code}
                    </Link>
                  </td>
                  <td className="cell-number" data-label="เลขที่">
                    {house.actualHouseNumber ?? "—"}
                  </td>
                  <td data-label="กระทำผิด">{activity.violationCount}</td>
                  <td data-label="ค่าปรับรอชำระ">
                    {activity.pendingFineCount}
                  </td>
                  <td data-label="ยอดค้าง">
                    {formatBaht(activity.pendingAmountBaht)}
                  </td>
                  <td className="cell-status">
                    <StatusBadge tone={house.isActive ? "success" : "neutral"}>
                      {house.isActive ? "ใช้งาน" : "ปิดใช้งาน"}
                    </StatusBadge>
                  </td>
                  <td className="cell-detail">
                    <Link
                      className="detail-link"
                      params={{ houseCode: house.code }}
                      to="/houses/$houseCode"
                    >
                      ดูรายละเอียด
                      <ArrowUpRight aria-hidden="true" size={16} />
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
