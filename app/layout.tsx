import type { Metadata } from "next";
import { Caveat, Frank_Ruhl_Libre, JetBrains_Mono, Newsreader } from "next/font/google";
import "./globals.css";

const newsreader = Newsreader({
  variable: "--font-newsreader",
  subsets: ["latin"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  display: "swap",
});

// Only used inside the zoom: handwriting on the camp form, and Hebrew.
const hand = Caveat({ variable: "--font-hand", subsets: ["latin"], preload: false });
const hebrew = Frank_Ruhl_Libre({ variable: "--font-hebrew", subsets: ["hebrew"], preload: false });

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://paulsong.dev";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "Paul Song — I build things to understand them",
  description:
    "One zoom through everything I’ve built, from the size of the planet to the size of a molecule.",
  openGraph: {
    title: "Paul Song — I build things to understand them",
    description:
      "One zoom through everything I’ve built, from the size of the planet to the size of a molecule.",
    url: SITE_URL,
    siteName: "Paul Song",
    type: "website",
    images: [{ url: "/og.jpg", width: 1200, height: 630, alt: "Paul Song, beside an engraved globe with a line from Gilroy to Boston to Bentonville." }],
  },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${newsreader.variable} ${jetbrainsMono.variable} ${hand.variable} ${hebrew.variable} antialiased`}
    >
      <body className="bg-paper text-ink-soft">
        {/* Ambient ground — slow-drifting warm glows behind everything */}
        <div className="ambient" aria-hidden>
          <span />
          <span />
          <span />
        </div>
        {children}
      </body>
    </html>
  );
}
