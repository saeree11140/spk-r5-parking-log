import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  House,
  Tags,
  LayoutDashboard,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Users,
} from "lucide-react";
import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { authApi } from "@/lib/api/auth-api";
import { queryKeys } from "@/lib/query/keys";
import { roleLabels } from "@/lib/role-labels";
import { useAuthStore } from "@/stores/auth-store";
import { useDashboardStore } from "@/stores/dashboard-store";

import { AppVersion } from "./app-version";

// `short` labels the mobile bottom bar; it stays inside `label` so the
// visible text is part of the accessible name.
const navigation = [
  { href: "/", icon: LayoutDashboard, label: "ภาพรวม", short: "ภาพรวม" },
  { href: "/houses", icon: House, label: "รายชื่อบ้าน", short: "บ้าน" },
  {
    href: "/violation-categories",
    icon: Tags,
    label: "หมวดการกระทำผิด",
    short: "หมวด",
  },
];
const usersNavigation = {
  href: "/users",
  icon: Users,
  label: "ผู้ใช้งาน",
  short: "ผู้ใช้",
};

function isActiveRoute(pathname: string, href: string): boolean {
  return href === "/"
    ? pathname === "/"
    : pathname === href || pathname.startsWith(`${href}/`);
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = useLocation({ select: (location) => location.pathname });
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const collapsed = useDashboardStore((state) => state.sidebarCollapsed);
  const toggleSidebar = useDashboardStore((state) => state.toggleSidebar);
  const user = useAuthStore((state) => state.user);
  const setUnauthenticated = useAuthStore((state) => state.setUnauthenticated);
  const items =
    user?.role === "ADMIN" ? [...navigation, usersNavigation] : navigation;
  const logout = useMutation({
    mutationFn: authApi.logout,
    onSuccess: () => {
      setUnauthenticated();
      queryClient.removeQueries({ queryKey: queryKeys.auth });
      queryClient.removeQueries({ queryKey: queryKeys.users });
      queryClient.removeQueries({ queryKey: queryKeys.houses });
      void navigate({ to: "/login", replace: true });
    },
  });

  return (
    <div className={`app-shell ${collapsed ? "app-shell--collapsed" : ""}`}>
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            P
          </span>
          <span className="brand-copy">
            <strong>SPK R5</strong>
            <small>Parking Log</small>
          </span>
        </div>
        <nav aria-label="เมนูหลัก" className="sidebar-nav">
          {items.map(({ href, icon: Icon, label }) => {
            const active = isActiveRoute(pathname, href);
            return (
              <Link
                key={href}
                aria-current={active ? "page" : undefined}
                aria-label={collapsed ? label : undefined}
                className={active ? "nav-link nav-link--active" : "nav-link"}
                title={collapsed ? label : undefined}
                to={href}
              >
                <Icon aria-hidden="true" size={20} />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>
        <div className="sidebar-user">
          <span className="user-avatar" aria-hidden="true">
            {user?.displayName.slice(0, 1) ?? "?"}
          </span>
          <span className="sidebar-user-copy">
            <strong>{user?.displayName}</strong>
            <small>{user ? roleLabels[user.role] : null}</small>
          </span>
        </div>
        <Button
          aria-label="ออกจากระบบ"
          className="sidebar-logout"
          disabled={logout.isPending}
          icon={LogOut}
          onClick={() => logout.mutate()}
          title={collapsed ? "ออกจากระบบ" : undefined}
          variant="ghost"
        >
          <span>{logout.isPending ? "กำลังออก..." : "ออกจากระบบ"}</span>
        </Button>
        {logout.isError ? (
          <p className="sidebar-error" role="alert">
            ออกจากระบบไม่สำเร็จ กรุณาลองอีกครั้ง
          </p>
        ) : null}
        <Button
          aria-label={collapsed ? "ขยายเมนู" : "ย่อเมนู"}
          className="sidebar-toggle"
          icon={collapsed ? PanelLeftOpen : PanelLeftClose}
          onClick={toggleSidebar}
          title={collapsed ? "ขยายเมนู" : undefined}
          variant="ghost"
        >
          <span>{collapsed ? "" : "ย่อเมนู"}</span>
        </Button>
        {collapsed ? null : <AppVersion linkToChangelog />}
      </aside>
      <header className="mobile-header">
        <Link className="mobile-brand" to="/">
          <span className="brand-mark" aria-hidden="true">
            P
          </span>
          <strong>SPK R5 Parking Log</strong>
        </Link>
        <Button
          aria-label="ออกจากระบบ"
          className="mobile-logout"
          disabled={logout.isPending}
          icon={LogOut}
          onClick={() => logout.mutate()}
          variant="ghost"
        />
      </header>
      <nav aria-label="เมนูมือถือ" className="bottom-nav">
        {items.map(({ href, icon: Icon, label, short }) => {
          const active = isActiveRoute(pathname, href);
          return (
            <Link
              key={href}
              aria-current={active ? "page" : undefined}
              aria-label={label}
              className={
                active
                  ? "bottom-nav-link bottom-nav-link--active"
                  : "bottom-nav-link"
              }
              to={href}
            >
              <Icon aria-hidden="true" size={22} />
              <span>{short}</span>
            </Link>
          );
        })}
      </nav>
      <main className="app-content">
        {children}
        {/* Where the sidebar's version link is out of sight. */}
        <div className="content-version">
          <AppVersion linkToChangelog />
        </div>
      </main>
    </div>
  );
}
