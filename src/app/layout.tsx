import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AppProviders } from "@/lib/trpc";
import "./globals.css";

export const metadata: Metadata = {
  title: "Team Booking System",
  description: "Book shared rooms, desks, and equipment safely.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en"><body><AppProviders>{children}</AppProviders></body></html>;
}
