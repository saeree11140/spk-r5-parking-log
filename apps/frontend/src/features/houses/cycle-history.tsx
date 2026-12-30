import type {
  CycleResponse,
  ViolationResponse,
} from "@spk-r5-parking-log/shared-types";

import { Camera } from "lucide-react";

import { Button } from "@/components/ui/button";
import { StatusBadge, type StatusTone } from "@/components/ui/status-badge";
import { formatBaht } from "@/features/dashboard/dashboard-summary";
import { formatThaiDateTime } from "@/lib/date-time";

interface CycleHistoryProps {
  cycles: CycleResponse[];
  onCancelViolation?: (violation: ViolationResponse) => void;
  onEditViolation?: (
    violation: ViolationResponse,
    cycle: CycleResponse,
  ) => void;
  onMarkPaid?: (violation: ViolationResponse) => void;
  onOpenEvidence?: (violation: ViolationResponse, cycle: CycleResponse) => void;
}

const violationLabels: Record<ViolationResponse["status"], string> = {
  CANCELLED: "ยกเลิก",
  PAID: "ชำระแล้ว",
  PENDING_FINE: "รอชำระค่าปรับ",
  WARNING: "แจ้งเตือน",
};

const fineRuleLabels: Record<CycleResponse["fineRuleVersion"], string> = {
  V1: "กติกาเดิม: แจ้งเตือน 2 ครั้ง",
  V2: "กติกาใหม่: แจ้งเตือน 1 ครั้ง",
};

const violationTones: Record<ViolationResponse["status"], StatusTone> = {
  CANCELLED: "neutral",
  PAID: "success",
  PENDING_FINE: "warning",
  WARNING: "info",
};

function orderViolations(violations: ViolationResponse[]): ViolationResponse[] {
  return [...violations].sort((left, right) => {
    const leftCancelled = left.status === "CANCELLED";
    const rightCancelled = right.status === "CANCELLED";
    if (leftCancelled !== rightCancelled) return leftCancelled ? 1 : -1;
    return (
      (left.sequenceNumber ?? Number.MAX_SAFE_INTEGER) -
      (right.sequenceNumber ?? Number.MAX_SAFE_INTEGER)
    );
  });
}

export function CycleHistory({
  cycles,
  onCancelViolation,
  onEditViolation,
  onMarkPaid,
  onOpenEvidence,
}: CycleHistoryProps) {
  const sortedCycles = [...cycles].sort(
    (left, right) =>
      Date.parse(right.openedAt) - Date.parse(left.openedAt) ||
      right.cycleNumber - left.cycleNumber,
  );

  return (
    <section className="history-stack">
      <h2>ประวัติรอบ</h2>
      {sortedCycles.map((cycle) => {
        const cancellationAllowed =
          cycle.status === "OPEN" && cycle.paidFineCount === 0;

        return (
          <article
            aria-label={`${cycle.category.name} รอบที่ ${cycle.cycleNumber}`}
            className="cycle-card"
            key={cycle.id}
            role="region"
          >
            <header className="cycle-header">
              <div>
                <h2>รอบที่ {cycle.cycleNumber}</h2>
                <p className="cycle-category">{cycle.category.name}</p>
                <p>
                  เปิด {formatThaiDateTime(cycle.openedAt)}
                  {cycle.closedAt
                    ? ` · ปิด ${formatThaiDateTime(cycle.closedAt)}`
                    : ""}
                </p>
                <p>{fineRuleLabels[cycle.fineRuleVersion]}</p>
              </div>
              <StatusBadge tone={cycle.status === "OPEN" ? "info" : "success"}>
                {cycle.status === "OPEN" ? "กำลังใช้งาน" : "ปิดแล้ว"}
              </StatusBadge>
            </header>
            <dl className="cycle-totals">
              <div>
                <dt>ยอดค่าปรับรวม</dt>
                <dd>{formatBaht(cycle.totalFineAmountBaht)}</dd>
              </div>
              <div>
                <dt>ชำระแล้ว</dt>
                <dd>{formatBaht(cycle.paidAmountBaht)}</dd>
              </div>
              <div>
                <dt>ยอดค้าง</dt>
                <dd>{formatBaht(cycle.pendingAmountBaht)}</dd>
              </div>
            </dl>
            <div className="table-scroll">
              <table className="cycle-table">
                <thead>
                  <tr>
                    <th scope="col">ครั้งที่</th>
                    <th scope="col">วันเวลาเกิดเหตุ</th>
                    <th scope="col">หมายเหตุ</th>
                    <th scope="col">สถานะ</th>
                    <th scope="col">ค่าปรับ</th>
                    <th scope="col">การชำระ</th>
                    <th scope="col">หลักฐาน</th>
                    <th scope="col">จัดการ</th>
                  </tr>
                </thead>
                <tbody>
                  {orderViolations(cycle.violations).map((violation) => {
                    const canCancel =
                      cancellationAllowed && violation.status !== "CANCELLED";
                    const canEdit =
                      cycle.status === "OPEN" &&
                      cycle.paidFineCount === 0 &&
                      violation.status !== "CANCELLED";
                    const canMarkPaid =
                      cycle.status === "OPEN" &&
                      violation.fine?.status === "PENDING";
                    const evidenceEditable =
                      cycle.status === "OPEN" &&
                      violation.status !== "CANCELLED";

                    return (
                      <tr data-violation-id={violation.id} key={violation.id}>
                        <td
                          className="cell-seq"
                          data-empty={violation.sequenceNumber ? undefined : ""}
                          data-label="ครั้งที่"
                        >
                          {violation.sequenceNumber ?? "—"}
                        </td>
                        <td className="cell-date" data-label="วันเวลาเกิดเหตุ">
                          {formatThaiDateTime(violation.occurredAt)}
                        </td>
                        <td
                          className="cell-note"
                          data-empty={
                            !violation.note && !violation.cancellationReason
                              ? ""
                              : undefined
                          }
                          data-label="หมายเหตุ"
                        >
                          {violation.note ??
                            (violation.cancellationReason ? null : "—")}
                          {violation.cancellationReason ? (
                            <small className="cancellation-reason">
                              เหตุผล: {violation.cancellationReason}
                            </small>
                          ) : null}
                        </td>
                        <td className="cell-status" data-label="สถานะ">
                          <StatusBadge tone={violationTones[violation.status]}>
                            {violationLabels[violation.status]}
                          </StatusBadge>
                        </td>
                        <td
                          className="cell-fine"
                          data-empty={violation.fine ? undefined : ""}
                          data-label="ค่าปรับ"
                        >
                          {violation.fine
                            ? formatBaht(violation.fine.amountBaht)
                            : "—"}
                        </td>
                        <td
                          className="cell-payment"
                          data-empty={violation.fine?.paidAt ? undefined : ""}
                          data-label="ชำระเมื่อ"
                        >
                          {violation.fine?.paidAt ? (
                            <span className="payment-detail">
                              {formatThaiDateTime(violation.fine.paidAt)}
                              <small>
                                {violation.fine.reference ?? "ไม่มีเลขอ้างอิง"}
                              </small>
                            </span>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td
                          className="cell-evidence"
                          data-empty={
                            violation.evidenceCount > 0 || evidenceEditable
                              ? undefined
                              : ""
                          }
                          data-label="หลักฐาน"
                        >
                          {violation.evidenceCount > 0 || evidenceEditable ? (
                            <Button
                              aria-label={`รูปหลักฐาน${
                                violation.sequenceNumber
                                  ? `ครั้งที่ ${violation.sequenceNumber}`
                                  : "ที่ยกเลิกแล้ว"
                              } (${violation.evidenceCount} รูป)`}
                              icon={Camera}
                              onClick={() => onOpenEvidence?.(violation, cycle)}
                              variant="ghost"
                            >
                              {violation.evidenceCount}
                            </Button>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className="cell-actions" data-label="จัดการ">
                          <div className="row-actions">
                            {canMarkPaid ? (
                              <Button
                                aria-label={`บันทึกชำระค่าปรับครั้งที่ ${violation.sequenceNumber}`}
                                onClick={() => onMarkPaid?.(violation)}
                                variant="primary"
                              >
                                บันทึกชำระ
                              </Button>
                            ) : null}
                            {canEdit ? (
                              <Button
                                aria-label={`แก้ไขการกระทำผิดครั้งที่ ${violation.sequenceNumber}`}
                                onClick={() =>
                                  onEditViolation?.(violation, cycle)
                                }
                                variant="ghost"
                              >
                                แก้ไข
                              </Button>
                            ) : null}
                            {canCancel ? (
                              <Button
                                aria-label={`ยกเลิกการกระทำผิดครั้งที่ ${violation.sequenceNumber}`}
                                onClick={() => onCancelViolation?.(violation)}
                                variant="ghost"
                              >
                                ยกเลิก
                              </Button>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </article>
        );
      })}
    </section>
  );
}
