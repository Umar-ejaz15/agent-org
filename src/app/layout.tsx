import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { ClerkProvider } from "@clerk/nextjs";
import "./globals.css";

// Self-hosted so the stage laptop never depends on venue Wi-Fi for type.
const inter = localFont({
  src: "./fonts/inter-latin-wght-normal.woff2",
  variable: "--font-inter",
  weight: "100 900",
  display: "swap",
});

const serifAccent = localFont({
  src: [
    { path: "./fonts/instrument-serif-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./fonts/instrument-serif-latin-400-italic.woff2", weight: "400", style: "italic" },
  ],
  variable: "--font-serif-accent",
  display: "swap",
});

export const metadata: Metadata = {
  title: { template: "%s · Nizaam.ai", default: "Nizaam.ai, a full team for every company you run" },
  description:
    "Ask in plain words. Fourteen teams build the website, design the poster, plan the hire and write the contract. You approve what goes out.",
};

export const viewport: Viewport = {
  themeColor: "#f7f7f8",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${serifAccent.variable}`}>
      <body>
        <ClerkProvider
          signInUrl="/sign-in"
          signUpUrl="/sign-up"
          signInFallbackRedirectUrl="/app"
          signUpFallbackRedirectUrl="/app"
          appearance={{
            variables: {
              colorPrimary: "#111113",
              colorPrimaryForeground: "#ffffff",
              colorForeground: "#111113",
              colorMutedForeground: "#46464e",
              colorBackground: "#ffffff",
              colorInput: "#ffffff",
              colorInputForeground: "#111113",
              colorBorder: "rgba(17,17,19,0.15)",
              fontFamily: "var(--font-inter), ui-sans-serif, system-ui, sans-serif",
              borderRadius: "12px",
            },
            elements: {
              card: { boxShadow: "0 1px 2px rgba(0,0,0,0.04)", border: "1px solid rgba(17,17,19,0.08)" },
            },
          }}
        >
          {children}
        </ClerkProvider>
      </body>
    </html>
  );
}
