import type { UserSummary } from "@spk-r5-parking-log/shared-types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Users } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  EmptyState,
  ErrorState,
  LoadingState,
  SuccessNotice,
} from "@/components/ui/feedback";
import { Modal } from "@/components/ui/modal";
import { usersApi } from "@/lib/api/users-api";
import { usePageTitle } from "@/lib/use-page-title";
import { userKeys } from "@/lib/query/keys";
import { useAuthStore } from "@/stores/auth-store";

import { CreateUserModal } from "./create-user-modal";
import { EditUserModal } from "./edit-user-modal";
import { ResetPasswordModal } from "./reset-password-modal";
import { UserTable } from "./user-table";

export function UsersPage() {
  usePageTitle("ผู้ใช้งาน");
  const queryClient = useQueryClient();
  const currentUser = useAuthStore((state) => state.user);
  const isAdmin = currentUser?.role === "ADMIN";
  const [createOpen, setCreateOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<UserSummary | null>(null);
  const [resetTarget, setResetTarget] = useState<UserSummary | null>(null);
  const [deactivateTarget, setDeactivateTarget] = useState<UserSummary | null>(
    null,
  );
  const [notice, setNotice] = useState("");
  const usersQuery = useQuery({
    queryKey: userKeys.all,
    queryFn: usersApi.list,
    enabled: isAdmin,
  });
  const toggleActive = useMutation({
    mutationFn: (target: UserSummary) =>
      usersApi.update(target.id, { isActive: !target.isActive }),
    onSuccess: async (_, target) => {
      await queryClient.invalidateQueries({ queryKey: userKeys.all });
      setDeactivateTarget(null);
      setNotice(`${target.isActive ? "ปิด" : "เปิด"}บัญชีแล้ว`);
    },
  });
  const toggleError = toggleActive.isError ? (
    <p className="form-error" role="alert">
      {toggleActive.error instanceof Error
        ? toggleActive.error.message
        : "บันทึกไม่สำเร็จ"}
    </p>
  ) : null;

  function openCreate() {
    setNotice("");
    setCreateOpen(true);
  }

  function requestToggleActive(target: UserSummary) {
    if (toggleActive.isPending) return;
    setNotice("");
    toggleActive.reset();
    if (target.isActive) setDeactivateTarget(target);
    else toggleActive.mutate(target);
  }

  function closeDeactivate() {
    if (toggleActive.isPending) return;
    toggleActive.reset();
    setDeactivateTarget(null);
  }

  if (!isAdmin) return null;

  return (
    <div className="page-stack">
      <header className="page-header">
        <div>
          <p className="eyebrow">ผู้ดูแลระบบ · จัดการสิทธิ์</p>
          <h1>ผู้ใช้งาน</h1>
          <p>สร้างบัญชี กำหนดสิทธิ์ และรีเซ็ตรหัสผ่านของเจ้าหน้าที่</p>
        </div>
        <Button icon={Plus} onClick={openCreate} variant="primary">
          สร้างผู้ใช้
        </Button>
      </header>

      {notice ? <SuccessNotice>{notice}</SuccessNotice> : null}
      {deactivateTarget ? null : toggleError}
      {usersQuery.isPending ? (
        <LoadingState label="กำลังโหลดผู้ใช้งาน" />
      ) : usersQuery.isError ? (
        <ErrorState
          message={
            usersQuery.error instanceof Error
              ? usersQuery.error.message
              : "โหลดผู้ใช้งานไม่สำเร็จ"
          }
          onRetry={() => usersQuery.refetch()}
        />
      ) : usersQuery.data.length === 0 ? (
        <EmptyState
          action={
            <Button onClick={openCreate} variant="primary">
              สร้างผู้ใช้คนแรก
            </Button>
          }
          description="เริ่มเพิ่มผู้ดูแลระบบหรือเจ้าหน้าที่เพื่อใช้งานระบบ"
          title="ยังไม่มีผู้ใช้งาน"
        />
      ) : (
        <>
          <div className="user-count">
            <Users aria-hidden="true" size={18} />
            {usersQuery.data.length} บัญชี
          </div>
          <UserTable
            currentUser={currentUser}
            onEdit={(target) => {
              setNotice("");
              setEditTarget(target);
            }}
            onResetPassword={(target) => {
              setNotice("");
              setResetTarget(target);
            }}
            onToggleActive={requestToggleActive}
            users={usersQuery.data}
          />
        </>
      )}

      <CreateUserModal
        onClose={() => setCreateOpen(false)}
        onSaved={setNotice}
        open={createOpen}
      />
      <EditUserModal
        onClose={() => setEditTarget(null)}
        onSaved={setNotice}
        open={editTarget !== null}
        target={editTarget}
      />
      <ResetPasswordModal
        onClose={() => setResetTarget(null)}
        onSaved={setNotice}
        open={resetTarget !== null}
        target={resetTarget}
      />
      <Modal
        footer={
          <>
            <Button disabled={toggleActive.isPending} onClick={closeDeactivate}>
              ยกเลิก
            </Button>
            <Button
              disabled={toggleActive.isPending}
              onClick={() => {
                if (deactivateTarget) toggleActive.mutate(deactivateTarget);
              }}
              variant="danger"
            >
              {toggleActive.isPending ? "กำลังปิด..." : "ปิดบัญชี"}
            </Button>
          </>
        }
        onClose={closeDeactivate}
        open={deactivateTarget !== null}
        pending={toggleActive.isPending}
        title={`ปิดบัญชี ${deactivateTarget?.username ?? ""}`}
      >
        <p className="confirmation-copy">
          ผู้ใช้นี้จะออกจากระบบทุกเครื่องทันทีและเข้าใช้งานไม่ได้อีก
          เปิดบัญชีกลับมาใช้ใหม่ได้จากหน้านี้
        </p>
        {toggleError}
      </Modal>
    </div>
  );
}
