import type {
  ViolationCategorySummary,
  ViolationResponse,
} from "@spk-r5-parking-log/shared-types";
import { useQuery } from "@tanstack/react-query";
import { Plus, RefreshCw } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  EmptyState,
  ErrorState,
  LoadingState,
  SuccessNotice,
} from "@/components/ui/feedback";
import { EvidenceModal } from "@/features/evidence/evidence-modal";
import { MarkFinePaidModal } from "@/features/payments/mark-fine-paid-modal";
import { CancelViolationModal } from "@/features/violations/cancel-violation-modal";
import { CreateViolationModal } from "@/features/violations/create-violation-modal";
import { EditViolationModal } from "@/features/violations/edit-violation-modal";
import { StatusBadge } from "@/components/ui/status-badge";
import { parkingApi } from "@/lib/api/parking-api";
import { usePageTitle } from "@/lib/use-page-title";
import { queryKeys } from "@/lib/query/keys";

import { CycleHistory } from "./cycle-history";
import { HouseSummary } from "./house-summary";

type ActiveDialog =
  | { type: "create" }
  | { type: "cancel"; violation: ViolationResponse }
  | {
      type: "edit";
      category: ViolationCategorySummary;
      violation: ViolationResponse;
    }
  | { type: "markPaid"; violation: ViolationResponse }
  | { type: "evidence"; editable: boolean; violation: ViolationResponse }
  | null;

export function HouseDetailPage({ houseCode }: { houseCode: string }) {
  usePageTitle(`บ้าน ${houseCode}`);
  const [activeDialog, setActiveDialog] = useState<ActiveDialog>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const houseQuery = useQuery({
    queryFn: () => parkingApi.getHouse(houseCode),
    queryKey: queryKeys.house(houseCode),
    refetchOnWindowFocus: false,
    staleTime: 0,
  });

  if (houseQuery.isPending) {
    return (
      <div className="page-stack">
        <LoadingState label="กำลังโหลดรายละเอียดบ้าน" />
      </div>
    );
  }

  if (houseQuery.isError) {
    return (
      <ErrorState
        message={
          houseQuery.error instanceof Error
            ? houseQuery.error.message
            : "เกิดข้อผิดพลาด กรุณาลองใหม่"
        }
        onRetry={() => void houseQuery.refetch()}
      />
    );
  }

  const house = houseQuery.data;
  const currentCycles = house.cycles.filter((cycle) => cycle.status === "OPEN");

  return (
    <div className="page-stack">
      <nav aria-label="เส้นทางนำทาง" className="breadcrumbs">
        {/* The house list is where staff open a house from; match the
            highlighted menu item. */}
        <Link to="/houses">รายชื่อบ้าน</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">{house.code}</span>
      </nav>
      <header className="house-header">
        <div>
          <div className="house-title-line">
            <h1>{house.code}</h1>
            <StatusBadge tone={house.isActive ? "success" : "neutral"}>
              {house.isActive ? "ใช้งาน" : "ปิดใช้งาน"}
            </StatusBadge>
          </div>
          <p>เลขที่บ้าน {house.actualHouseNumber ?? "—"}</p>
        </div>
        <div className="header-actions">
          <Button
            aria-label="รีเฟรชรายละเอียดบ้าน"
            disabled={houseQuery.isFetching}
            icon={RefreshCw}
            onClick={() => void houseQuery.refetch()}
            variant="secondary"
          >
            รีเฟรช
          </Button>
          {house.isActive ? (
            <Button
              icon={Plus}
              onClick={() => {
                setSuccessMessage(null);
                setActiveDialog({ type: "create" });
              }}
              variant="primary"
            >
              บันทึกการกระทำผิด
            </Button>
          ) : null}
        </div>
      </header>
      {successMessage ? <SuccessNotice>{successMessage}</SuccessNotice> : null}
      <HouseSummary currentCycles={currentCycles} />
      {house.cycles.length === 0 ? (
        <EmptyState
          description="เมื่อบันทึกการกระทำผิดครั้งแรก ระบบจะสร้างรอบให้อัตโนมัติ"
          title="ยังไม่มีประวัติการกระทำผิด"
        />
      ) : (
        <CycleHistory
          cycles={house.cycles}
          onCancelViolation={(violation) => {
            setSuccessMessage(null);
            setActiveDialog({ type: "cancel", violation });
          }}
          onEditViolation={(violation, cycle) => {
            setSuccessMessage(null);
            setActiveDialog({
              type: "edit",
              category: cycle.category,
              violation,
            });
          }}
          onMarkPaid={(violation) => {
            setSuccessMessage(null);
            setActiveDialog({ type: "markPaid", violation });
          }}
          onOpenEvidence={(violation, cycle) => {
            setSuccessMessage(null);
            setActiveDialog({
              type: "evidence",
              editable:
                cycle.status === "OPEN" && violation.status !== "CANCELLED",
              violation,
            });
          }}
        />
      )}
      {/* Mounted per use like the others: the form takes its default time when
          it mounts, and a page left open would offer an old one. */}
      {activeDialog?.type === "create" ? (
        <CreateViolationModal
          houseCode={houseCode}
          onClose={() => setActiveDialog(null)}
          onSuccess={setSuccessMessage}
          open
        />
      ) : null}
      {activeDialog?.type === "cancel" ? (
        <CancelViolationModal
          houseCode={houseCode}
          onClose={() => setActiveDialog(null)}
          onSuccess={setSuccessMessage}
          open
          violation={activeDialog.violation}
        />
      ) : null}
      {activeDialog?.type === "edit" ? (
        <EditViolationModal
          category={activeDialog.category}
          houseCode={houseCode}
          onClose={() => setActiveDialog(null)}
          onSuccess={setSuccessMessage}
          open
          violation={activeDialog.violation}
        />
      ) : null}
      {activeDialog?.type === "markPaid" ? (
        <MarkFinePaidModal
          houseCode={houseCode}
          onClose={() => setActiveDialog(null)}
          onSuccess={setSuccessMessage}
          open
          violation={activeDialog.violation}
        />
      ) : null}
      {activeDialog?.type === "evidence" ? (
        <EvidenceModal
          editable={activeDialog.editable}
          houseCode={houseCode}
          onClose={() => setActiveDialog(null)}
          violation={activeDialog.violation}
        />
      ) : null}
    </div>
  );
}
