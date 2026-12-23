import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { TimerRunner } from "@/components/countdown-timer";
import { DesktopShell } from "@/components/desktop-shell";
import { DueNotifier } from "@/components/due-notifier";
import { PrefsBoot } from "@/components/prefs-boot";
import { ThemeBoot } from "@/components/theme-boot";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "ToDoList",
  description: "Personal self-hosted todo list",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="zh-CN"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col font-sans text-zinc-950 dark:text-zinc-50">
        <ThemeBoot />
        <DesktopShell>
          <PrefsBoot />
          <DueNotifier />
          <TimerRunner />
          {children}
        </DesktopShell>
      </body>
    </html>
  );
}
