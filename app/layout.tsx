import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { cookies } from "next/headers";
import "./globals.css";
import { GuestProvider } from "@/components/GuestProvider";
import { Nav } from "@/components/Nav";
import { currentCreator } from "@/lib/auth";
import { GUEST_COOKIE } from "@/lib/guest";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Sloosh Creators (prototype)",
  description: "Creators publish AI workflows (Spaces) and earn on every run.",
};
export const viewport: Viewport = { themeColor: "#0B0B0F" };

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const store = await cookies();
  const creator = await currentCreator();
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <GuestProvider serverGuestId={store.get(GUEST_COOKIE)?.value ?? null}>
          <Nav creator={creator ? { name: creator.name, onboarded: creator.onboarded } : null} />
          <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-28 pt-6 md:pb-16">{children}</main>
          <footer className="border-t border-line py-6 pb-24 text-center text-xs text-muted md:pb-6">
            Sloosh Creators (prototype) · Built by Mesa BSL team · Demo credits only: no real payments
          </footer>
        </GuestProvider>
      </body>
    </html>
  );
}
