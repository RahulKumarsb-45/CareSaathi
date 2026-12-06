import type { Metadata } from "next";
import "./globals.css";
import { AppProvider } from "@/components/AppProvider";
import { Navbar } from "@/components/Navbar";
import { AiAssistantWidget } from "@/components/AiAssistantWidget";
import { SosModal } from "@/components/SosModal";
import { Footer } from "@/components/Footer";

export const metadata: Metadata = {
  title: "Care Saathi — Your Trusted Personal Care Companion",
  description:
    "Dignified, non-clinical personal hygiene assistance at home for elderly individuals and families across India.",
  openGraph: {
    title: "Care Saathi — Dignified Personal Hygiene Care at Home",
    description:
      "Verified caregivers for bathing, bathroom, and personal hygiene assistance at home. Peace of mind for families.",
    type: "website",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col bg-[#faf8f5] text-[#1a2421]">
        <AppProvider>
          <Navbar />
          <main className="flex-1">{children}</main>
          <Footer />
          <SosModal />
          <AiAssistantWidget />
        </AppProvider>
      </body>
    </html>
  );
}
