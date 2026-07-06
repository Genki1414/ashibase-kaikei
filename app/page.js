"use client";

import { useAuthSession } from "@/lib/useAuthSession";
import {
  BootingScreen,
  RedirectingScreen,
  ErrorScreen,
  CreateCompanyScreen,
  CompanyBlockedScreen,
  AdminOnlyScreen,
} from "./components/LoginGate";
import AppShell from "./components/AppShell";

export default function Home() {
  const { status, session, errorMessage, blockedReason, createCompany, logout, retry } = useAuthSession();

  if (status === "ready" && session) {
    // 会計データはRLS上も管理者のみアクセス可能(現状メンバーは全員管理者)。
    if (session.role !== "admin") {
      return <AdminOnlyScreen onLogout={logout} />;
    }
    return <AppShell session={session} onLogout={logout} />;
  }
  if (status === "redirecting") return <RedirectingScreen />;
  if (status === "needs-create-company") return <CreateCompanyScreen onCreate={createCompany} />;
  if (status === "blocked") return <CompanyBlockedScreen reason={blockedReason} />;
  if (status === "error") return <ErrorScreen message={errorMessage} onRetry={retry} />;
  return <BootingScreen />;
}
