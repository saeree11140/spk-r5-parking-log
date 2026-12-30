import { useAuthStore } from "@/stores/auth-store";

import { AppShell } from "./app-shell";
import { NotFoundMessage } from "./not-found-message";

const message = {
  description: "ลิงก์อาจพิมพ์ผิด หรือหน้านี้ถูกย้ายไปแล้ว",
  title: "ไม่พบหน้านี้",
};

/** Any URL no route matches. Signed-in users keep the menu around it. */
export function PageNotFound() {
  const user = useAuthStore((state) => state.user);

  if (user && !user.mustChangePassword) {
    return (
      <AppShell>
        <NotFoundMessage {...message} linkLabel="กลับหน้าภาพรวม" to="/" />
      </AppShell>
    );
  }

  return (
    <main className="app-content">
      <NotFoundMessage {...message} linkLabel="ไปหน้าเข้าสู่ระบบ" to="/login" />
    </main>
  );
}
