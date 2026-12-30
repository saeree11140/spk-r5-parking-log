import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { KeyRound, ShieldCheck } from "lucide-react";
import { useNavigate } from "@tanstack/react-router";
import { useForm } from "react-hook-form";

import { AppVersion } from "@/components/layout/app-version";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { PasswordInput } from "@/components/ui/password-input";
import { usePageTitle } from "@/lib/use-page-title";
import { ApiError } from "@/lib/api/api-error";
import { authApi } from "@/lib/api/auth-api";
import {
  loginSchema,
  type LoginFormInput,
  type LoginFormValues,
} from "@/lib/forms/auth-schemas";
import { queryKeys } from "@/lib/query/keys";
import { useAuthStore } from "@/stores/auth-store";

export function LoginPage() {
  usePageTitle("เข้าสู่ระบบ");
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const setAuthenticated = useAuthStore((state) => state.setAuthenticated);
  const form = useForm<LoginFormInput, unknown, LoginFormValues>({
    defaultValues: { password: "", username: "" },
    resolver: zodResolver(loginSchema),
  });
  const mutation = useMutation({
    mutationFn: authApi.login,
    onSuccess: (user) => {
      queryClient.setQueryData(queryKeys.auth, user);
      setAuthenticated(user);
      void navigate({
        to: user.mustChangePassword ? "/change-password" : "/",
        replace: true,
      });
    },
  });

  return (
    <main className="auth-page">
      <section className="auth-intro" aria-labelledby="login-heading">
        <div className="auth-brand">
          <span className="brand-mark" aria-hidden="true">
            P
          </span>
          <span>
            <strong>SPK R5</strong>
            <small>Parking Log</small>
          </span>
        </div>
        <div className="permit-mark" aria-hidden="true">
          R5
          <span>เฉพาะเจ้าหน้าที่</span>
        </div>
        <div>
          <p className="eyebrow">ระบบงานนิติบุคคล</p>
          <h2 id="login-heading">บันทึกชัด ติดตามค่าปรับได้ทุกหลัง</h2>
          <p>
            พื้นที่สำหรับเจ้าหน้าที่หมู่บ้าน SPK R5 เพื่อดูประวัติการกระทำผิด
            และสถานะค่าปรับ
          </p>
        </div>
      </section>

      <section className="auth-panel" aria-label="เข้าสู่ระบบ">
        <div className="auth-card">
          <ShieldCheck aria-hidden="true" className="auth-card-icon" />
          <p className="eyebrow">สำหรับเจ้าหน้าที่</p>
          <h1>เข้าสู่ระบบ</h1>
          <p className="auth-card-copy">ใช้บัญชีที่ผู้ดูแลระบบสร้างให้</p>

          <form
            className="form-stack auth-form"
            onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
          >
            <FormField
              error={form.formState.errors.username?.message}
              label="ชื่อผู้ใช้"
            >
              {(control) => (
                <input
                  {...control}
                  autoComplete="username"
                  autoFocus
                  {...form.register("username")}
                />
              )}
            </FormField>
            <FormField
              error={form.formState.errors.password?.message}
              label="รหัสผ่าน"
            >
              {(control) => (
                <PasswordInput
                  {...control}
                  autoComplete="current-password"
                  {...form.register("password")}
                />
              )}
            </FormField>
            {mutation.isError ? (
              <p className="form-error" role="alert">
                {mutation.error instanceof ApiError &&
                mutation.error.code === "AUTH_INVALID_CREDENTIALS"
                  ? "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง"
                  : mutation.error instanceof ApiError &&
                      mutation.error.code === "AUTH_ACCOUNT_LOCKED"
                    ? "บัญชีถูกล็อกชั่วคราว กรุณาลองใหม่ภายหลังหรือติดต่อผู้ดูแลระบบ"
                    : mutation.error instanceof Error
                      ? mutation.error.message
                      : "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง"}
              </p>
            ) : null}
            <Button
              disabled={mutation.isPending}
              icon={KeyRound}
              type="submit"
              variant="primary"
            >
              {mutation.isPending ? "กำลังเข้าสู่ระบบ..." : "เข้าสู่ระบบ"}
            </Button>
          </form>
        </div>
        <AppVersion />
      </section>
    </main>
  );
}
