import type { Metadata } from "next";
import {
  Caveat,
  Figtree,
  JetBrains_Mono,
  Noto_Sans,
  Open_Sans,
} from "next/font/google";
import "./globals.css";
import PwaRegistrar from "@/components/pwa/PwaRegistrar";

const notoSans = Noto_Sans({
  variable: "--font-noto-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const openSans = Open_Sans({
  variable: "--font-open-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

// Geometric rounded sans matching Miro's proprietary Roobert display headings & wordmark
const figtree = Figtree({
  variable: "--font-figtree",
  subsets: ["latin"],
  weight: ["500", "600", "700", "800", "900"],
  display: "swap",
});

// Miro sticky-note handwritten font option
const caveat = Caveat({
  variable: "--font-caveat",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Memo — The Innovation Workspace",
  description:
    "Infinite collaborative whiteboard with Teams, Spaces, Smart Connectors, Visual Diagrams, Slides Presentation, and Live Multiplayer Cursors.",
  icons: {
    icon: "/memo-icon.svg",
    shortcut: "/memo-icon.svg",
    apple: "/memo-icon.svg",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Memo",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${notoSans.variable} ${openSans.variable} ${figtree.variable} ${caveat.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-[#ffffff] text-[#1c1c1e] font-sans">
        <PwaRegistrar />
        {children}
      </body>
    </html>
  );
}
