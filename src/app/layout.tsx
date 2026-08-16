import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AppProviders } from "@/lib/trpc";
import "./globals.css";
import { Inter, JetBrains_Mono } from "next/font/google";
import { cn } from "@/lib/utils";
import { Toaster } from "@/components/ui/sonner";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const jetBrainsMono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains-mono" });

export const metadata: Metadata = {
  title: "Team Booking System",
  description: "Book shared rooms, desks, and equipment safely.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={cn("font-sans", inter.variable, jetBrainsMono.variable)}>
      <body><AppProviders>{children}<Toaster richColors /></AppProviders></body>
    </html>
  );
}
