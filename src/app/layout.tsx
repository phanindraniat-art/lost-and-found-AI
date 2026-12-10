import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "leaflet/dist/leaflet.css";
import "@/styles/globals.css";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { SetupBanner } from "@/components/layout/SetupBanner";
import { getAuthContext } from "@/lib/auth";
import { getIntegrationStatus } from "@/lib/env";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
});

export const metadata: Metadata = {
  title: {
    default: "FindIt AI – Intelligent Lost & Found Platform",
    template: "%s | FindIt AI",
  },
  description:
    "Lost It? Find It. Return It. AI-powered lost and found matching using CLIP visual similarity, semantic embeddings, geospatial analysis, and secure ownership verification.",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [auth, integrations] = await Promise.all([
    getAuthContext(),
    Promise.resolve(getIntegrationStatus()),
  ]);

  let unreadCount = 0;
  if (auth.userId) {
    const supabase = await createServerSupabaseClient();
    if (supabase) {
      const { count } = await supabase
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .eq("user_id", auth.userId)
        .eq("is_read", false);
      unreadCount = count ?? 0;
    }
  }

  return (
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable} dark`}>
      <body className="min-h-screen flex flex-col font-sans">
        <Navbar profile={auth.profile} unreadCount={unreadCount} />
        <SetupBanner status={integrations} />
        <main className="flex-1">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
