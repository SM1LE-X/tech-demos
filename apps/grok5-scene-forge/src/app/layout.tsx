import type { Metadata } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import "./globals.css";

const plexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-sans",
  display: "swap",
});

const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Scene Forge — Grok 5 Three.js & Shader Studio",
  description:
    "Prompt-to-live Three.js & WebGL shader studio powered by Grok 5 with iterative refinement, live code editing, HTML export, and side-by-side model comparison.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`dark ${plexSans.variable} ${plexMono.variable}`}>
      <body className="bg-[#090A0C] text-[#F3F4F6] font-sans antialiased selection:bg-[#F59E0B]/25 selection:text-[#F3F4F6] overflow-hidden">
        {children}
      </body>
    </html>
  );
}
