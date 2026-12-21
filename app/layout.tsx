import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { Assistant } from "@/components/Assistant";
import { Nav } from "@/components/Nav";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://streetcase.vercel.app"),
  title: "StreetCase · Find The Deadliest Streets Near You",
  description:
    "A free, open map of fatal crashes in the US from 2020 to 2024. Find the deadliest spots in your city, see the pattern, and send your officials a printable brief with proven fixes.",
  icons: { icon: "/favicon.svg" },
  openGraph: { siteName: "StreetCase", type: "website" },
};

export const viewport: Viewport = { themeColor: "#ffffff" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable}`}>
      <body>
        <Nav />
        {children}
        <Assistant />
        <Analytics />
      </body>
    </html>
  );
}
