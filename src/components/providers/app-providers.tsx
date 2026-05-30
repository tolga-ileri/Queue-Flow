"use client";

import { ThemeProvider } from "@/components/providers/theme-provider";
import { AuthProvider } from "@/components/providers/auth-provider";
import { SocketProvider } from "@/components/providers/socket-provider";
import { AppToaster } from "@/components/providers/app-toaster";
import type { Session } from "next-auth";

type AppProvidersProps = {
  children: React.ReactNode;
  session?: Session | null;
};

export function AppProviders({ children, session }: AppProvidersProps) {
  return (
    <AuthProvider session={session}>
      <SocketProvider autoConnect={false}>
        <ThemeProvider>
          {children}
          <AppToaster />
        </ThemeProvider>
      </SocketProvider>
    </AuthProvider>
  );
}
