import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { LockKeyhole } from "lucide-react";
import { useNavigate } from "@tanstack/react-router";
import { useForm } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { PasswordInput } from "@/components/ui/password-input";
import { usePageTitle } from "@/lib/use-page-title";
import { ApiError } from "@/lib/api/api-error";
import { authApi } from "@/lib/api/auth-api";
import {
  changePasswordSchema,
  type ChangePasswordFormValues,
} from "@/lib/forms/auth-schemas";
import { queryKeys } from "@/lib/query/keys";
import { useAuthStore } from "@/stores/auth-store";

export function ChangePasswordPage() {
  usePageTitle("เปลี่ยนรหัสผ่าน");
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const setAuthenticated = useAuthStore((state) => state.setAuthenticated);
  const form = useForm<ChangePasswordFormValues>({
    defaultValues: {
      confirmPassword: "",
      currentPassword: "",
      newPassword: "",
    },
    resolver: zodResolver(changePasswordSchema),
  });
  const mutation = useMutation({
    mutationFn: authApi.changePassword,
    onSuccess: (user) => {
      queryClient.setQueryData(queryKeys.auth, user);
      setAuthenticated(user);
      void navigate({ to: "/", replace: true });
    },
  });

  return (
    <main className="password-page">
      <section className="password-card">
        <span className="password-icon">
          <LockKeyhole aria-hidden="true" />
        </span>
        <p className="eyebrow">ต้องเปลี่ยนรหัสผ่าน</p>
        <h1>ตั้งรหัสผ่านใหม่ก่อนเริ่มใช้งาน</h1>
        <p>
          รหัสผ่านต้องยาว 12–128 ตัวอักษร และมีตัวพิมพ์ใหญ่ ตัวพิมพ์เล็ก
          และตัวเลข
        </p>
        <form
          className="form-stack auth-form"
          onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
        >
          <FormField
            error={form.formState.errors.currentPassword?.message}
            label="รหัสผ่านปัจจุบัน"
          >
            {(control) => (
              <PasswordInput
                {...control}
                autoComplete="current-password"
                autoFocus
                {...form.register("currentPassword")}
              />
            )}
          </FormField>
          <FormField
            error={form.formState.errors.newPassword?.message}
            label="รหัสผ่านใหม่"
          >
            {(control) => (
              <PasswordInput
                {...control}
                autoComplete="new-password"
                {...form.register("newPassword")}
              />
            )}
          </FormField>
          <FormField
            error={form.formState.errors.confirmPassword?.message}
            label="ยืนยันรหัสผ่านใหม่"
          >
            {(control) => (
              <PasswordInput
                {...control}
                autoComplete="new-password"
                {...form.register("confirmPassword")}
              />
            )}
          </FormField>
          {mutation.isError ? (
            <p className="form-error" role="alert">
              {mutation.error instanceof ApiError &&
              mutation.error.code === "AUTH_PASSWORD_REUSED"
                ? "รหัสผ่านใหม่ต้องไม่ซ้ำกับรหัสผ่านปัจจุบัน"
                : mutation.error instanceof Error
                  ? mutation.error.message
                  : "เปลี่ยนรหัสผ่านไม่สำเร็จ"}
            </p>
          ) : null}
          <Button disabled={mutation.isPending} type="submit" variant="primary">
            {mutation.isPending ? "กำลังเปลี่ยนรหัสผ่าน..." : "เปลี่ยนรหัสผ่าน"}
          </Button>
        </form>
      </section>
    </main>
  );
}
