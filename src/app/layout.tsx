import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AppProviders } from "@/lib/trpc";
import "./globals.css";
import { Geist } from "next/font/google";
import { cn } from "@/lib/utils";
import { Toaster } from "@/components/ui/sonner";

const geist = Geist({ subsets: ["latin"], variable: "--font-sans" });

export const metadata: Metadata = {
  title: "Team Booking System",
  description: "Book shared rooms, desks, and equipment safely.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={cn("font-sans", geist.variable)}>
      <body><AppProviders>{children}<Toaster richColors /></AppProviders></body>
    </html>
  );
}
