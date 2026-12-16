import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL ??
      (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000")
  ),
  title: "Series Recommender",
  description: "Marque seus streamings, liste o que já assistiu e receba séries que estão disponíveis pra você no Brasil.",
  openGraph: {
    title: "Series Recommender",
    description: "Recomendações de séries filtradas pelos streamings que você assina.",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Series Recommender",
    description: "Recomendações de séries filtradas pelos streamings que você assina.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        {children}
      </body>
    </html>
  );
}
