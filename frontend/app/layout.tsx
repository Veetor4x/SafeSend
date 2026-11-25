import type { Metadata, Viewport } from "next";
import "@fontsource/bricolage-grotesque/700.css";
import "@fontsource/bricolage-grotesque/800.css";
import "@fontsource/nunito/600.css";
import "@fontsource/nunito/700.css";
import "@fontsource/nunito/800.css";
import "./globals.css";
import { Providers } from "@/components/Providers";
import { THEME_BOOT } from "@/lib/themeConfig";

export const metadata: Metadata = {
  title: "safesend. pay friends, not scammers",
  description: "Send crypto by tapping a friend's photo. Scam lookalike addresses get blocked automatically.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full antialiased" suppressHydrationWarning data-theme="lilac" data-mode="light">
      <head>
        <meta name="theme-color" content="#EDE7FF" />
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT }} />
      </head>
      <body className="min-h-full">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
