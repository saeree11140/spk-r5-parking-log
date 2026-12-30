import type { UserSummary } from "@spk-r5-parking-log/shared-types";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { usersApi } from "@/lib/api/users-api";
import {
  resetPasswordSchema,
  type ResetPasswordFormValues,
} from "@/lib/forms/user-schemas";
import { userKeys } from "@/lib/query/keys";

import { TemporaryPasswordField } from "./temporary-password-field";

export function ResetPasswordModal({
  onClose,
  onSaved,
  open,
  target,
}: {
  onClose: () => void;
  onSaved: (message: string) => void;
  open: boolean;
  target: UserSummary | null;
}) {
  const queryClient = useQueryClient();
  const form = useForm<ResetPasswordFormValues>({
    defaultValues: { temporaryPassword: "" },
    resolver: zodResolver(resetPasswordSchema),
  });
  const mutation = useMutation({
    mutationFn: (values: ResetPasswordFormValues) =>
      usersApi.resetPassword(target?.id ?? "", values),
    onSuccess: async (saved) => {
      await queryClient.invalidateQueries({ queryKey: userKeys.all });
      form.reset();
      onSaved(`ตั้งรหัสผ่านชั่วคราวให้ ${saved.username} แล้ว`);
      onClose();
    },
  });

  function close() {
    if (mutation.isPending) return;
    mutation.reset();
    form.reset();
    onClose();
  }

  return (
    <Modal
      dirty={form.formState.isDirty}
      footer={
        <>
          <Button disabled={mutation.isPending} onClick={close}>
            ยกเลิก
          </Button>
          <Button
            disabled={mutation.isPending}
            form="reset-password-form"
            type="submit"
            variant="primary"
          >
            ตั้งรหัสผ่านชั่วคราว
          </Button>
        </>
      }
      initialFocus='input[name="temporaryPassword"]'
      onClose={close}
      open={open}
      pending={mutation.isPending}
      title={`รีเซ็ตรหัสผ่าน — ${target?.username ?? ""}`}
    >
      <form
        className="form-stack"
        id="reset-password-form"
        onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
      >
        <p className="confirmation-copy">
          ผู้ใช้นี้ต้องเปลี่ยนรหัสผ่านอีกครั้งเมื่อเข้าสู่ระบบ
        </p>
        <TemporaryPasswordField
          registration={form.register("temporaryPassword")}
          error={form.formState.errors.temporaryPassword?.message}
        />
        {mutation.isError ? (
          <p className="form-error" role="alert">
            {mutation.error instanceof Error
              ? mutation.error.message
              : "รีเซ็ตรหัสผ่านไม่สำเร็จ"}
          </p>
        ) : null}
      </form>
    </Modal>
  );
}
