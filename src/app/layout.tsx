import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { THEME_INIT_SCRIPT } from "@/lib/theme";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

// Absolute address of the site, so shared links can show the preview image.
const siteUrl =
  process.env.APP_URL?.trim().replace(/\/+$/, "") ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000");

const description = "Project dashboard for the Zilzal Off Road event team.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "Zilzal Off Road",
  description,
  robots: { index: false, follow: false },
  // Lets you prove to Google Search Console that you own this site (HTML tag method). Set GOOGLE_SITE_VERIFICATION in Vercel.
  ...(process.env.GOOGLE_SITE_VERIFICATION ? { verification: { google: process.env.GOOGLE_SITE_VERIFICATION } } : {}),
  openGraph: {
    type: "website",
    siteName: "Zilzal Off Road",
    title: "Zilzal Off Road",
    description,
    images: [{ url: "/og-image.jpg", width: 1200, height: 630, alt: "Zilzal Off Road logo" }],
  },
  twitter: { card: "summary_large_image", title: "Zilzal Off Road", description, images: ["/og-image.jpg"] },
};

export const viewport: Viewport = { themeColor: "#0c0a09" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className={`${geistSans.variable} ${geistMono.variable} font-sans antialiased`}>{children}</body>
    </html>
  );
}
