import { Link } from "@tanstack/react-router";

import { useAuthStore } from "@/stores/auth-store";

import { AppShell } from "./app-shell";

/** Any URL no route matches. Signed-in users keep the menu around it. */
export function PageNotFound() {
  const user = useAuthStore((state) => state.user);

  if (user && !user.mustChangePassword) {
    return (
      <AppShell>
        <NotFoundMessage linkLabel="กลับหน้าภาพรวม" to="/" />
      </AppShell>
    );
  }

  return (
    <main className="app-content">
      <NotFoundMessage linkLabel="ไปหน้าเข้าสู่ระบบ" to="/login" />
    </main>
  );
}

function NotFoundMessage({
  linkLabel,
  to,
}: {
  linkLabel: string;
  to: "/" | "/login";
}) {
  return (
    <div className="page-stack">
      <header className="page-header">
        <div>
          <h1>ไม่พบหน้านี้</h1>
          <p>ลิงก์อาจพิมพ์ผิด หรือหน้านี้ถูกย้ายไปแล้ว</p>
        </div>
      </header>
      <div>
        <Link className="button button--primary" to={to}>
          {linkLabel}
        </Link>
      </div>
    </div>
  );
}
