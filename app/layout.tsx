import type { Metadata, Viewport } from "next";
import { Instrument_Sans } from "next/font/google";
import { Toaster } from "@/components/ui/toaster";
import { appUrl, site } from "@/config/site";
import "./globals.css";

const sans = Instrument_Sans({ variable: "--font-sans", subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(appUrl()),
  title: { default: `${site.name}: ${site.tagline}`, template: `%s · ${site.name}` },
  description: site.description,
  applicationName: site.name,
};

export const viewport: Viewport = { themeColor: "#f2f2f2" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={sans.variable}>
      <body>
        {children}
        <Toaster />
      </body>
    </html>
  );
}
