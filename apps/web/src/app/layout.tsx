import type { Metadata, Viewport } from "next";
import { Barlow_Condensed, Geist_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { AppProviders } from "@/providers/app-providers";
import "./globals.css";

const plusJakartaSans = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

const barlowCondensed = Barlow_Condensed({
  variable: "--font-barlow-condensed",
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
const metadataBase =
  siteUrl && /^https?:\/\//.test(siteUrl) ? new URL(siteUrl) : undefined;

export const metadata: Metadata = {
  ...(metadataBase ? { metadataBase } : {}),
  applicationName: "Krikbuzz Live",
  title: {
    default: "Krikbuzz Live: Live Cricket Scores, Match Centre & Fan Experience",
    template: "%s | Krikbuzz Live",
  },
  description:
    "Follow live cricket scores, match scorecards, fixtures, commentary, predictions and fan discussions on Krikbuzz Live.",
  ...(metadataBase ? { alternates: { canonical: "/" } } : {}),
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    type: "website",
    siteName: "Krikbuzz Live",
    title: "Krikbuzz Live: Live Cricket Scores, Match Centre & Fan Experience",
    description:
      "Follow live cricket scores, match scorecards, fixtures, commentary, predictions and fan discussions on Krikbuzz Live.",
    images: [
      {
        url: "/og/krikbuzz-og.png",
        width: 1200,
        height: 630,
        alt: "Krikbuzz Live editorial cricket broadcast platform",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Krikbuzz Live: Live Cricket Scores, Match Centre & Fan Experience",
    description:
      "Follow live cricket scores, match scorecards, fixtures, commentary, predictions and fan discussions on Krikbuzz Live.",
    images: ["/og/krikbuzz-og.png"],
  },
};

export const viewport: Viewport = {
  themeColor: "#080909",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${plusJakartaSans.variable} ${barlowCondensed.variable} ${geistMono.variable} dark h-full`}
    >
      <body className="flex min-h-full flex-col bg-background text-foreground">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
