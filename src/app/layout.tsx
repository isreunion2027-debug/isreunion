import type { Metadata, Viewport } from "next";
import { DM_Sans, Hind_Siliguri } from "next/font/google";
import { APP_NAME } from "@/lib/constants";
import "./globals.css";

// Self-hosted at build time by next/font — no request to Google from the browser (fits our CSP)
const dmSans = DM_Sans({
  variable: "--font-dm-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

const hindSiliguri = Hind_Siliguri({
  variable: "--font-hind-siliguri",
  subsets: ["bengali", "latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"),
  title: { default: APP_NAME, template: `%s | ${APP_NAME}` },
  description: "পুরোনো বন্ধু, চেনা মুখ আর হাজারো স্মৃতির টানে — Reunion 2026-এ রেজিস্ট্রেশন করুন।",
  openGraph: { type: "website", siteName: APP_NAME, images: ["/images/hero.jpg"] },
};

export const viewport: Viewport = {
  themeColor: "#101d35",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="bn" className={`${dmSans.variable} ${hindSiliguri.variable} h-full`}>
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
