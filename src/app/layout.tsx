import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import TokeSplash from "@/components/TokeSplash";
import PwaRegistrar from "@/components/PwaRegistrar";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
});

const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://toke.abstudio.pe"
).replace(/\/+$/, "");

export const viewport: Viewport = {
  themeColor: "#071a12",
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Toke — Reserva tu cancha al toque | A&B Studio",
    template: "%s | Toke",
  },
  description:
    "Reserva canchas sintéticas y losas deportivas en 3 toques desde tu celular, con pago fácil por Yape o Plin y ticket QR al instante.",
  appleWebApp: {
    capable: true,
    title: "Toke",
    statusBarStyle: "black-translucent",
  },
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "es_PE",
    siteName: "Toke",
    title: "Toke — Reserva tu cancha al toque",
    description:
      "Mira horarios libres en vivo, separa tu cancha con Yape o Plin y recibe tu ticket QR al instante.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Toke — Reserva tu cancha al toque",
    description:
      "Reservas de canchas deportivas en 3 toques con Yape/Plin y ticket QR.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const appJsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "Toke",
    applicationCategory: "SportsApplication",
    operatingSystem: "Web",
    url: SITE_URL,
    creator: {
      "@type": "Organization",
      name: "A&B Studio",
      address: {
        "@type": "PostalAddress",
        addressLocality: "Trujillo",
        addressRegion: "La Libertad",
        addressCountry: "PE",
      },
    },
  };

  return (
    <html
      lang="es-PE"
      className={`${inter.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#f4f7f4] text-[#071a12]">
        <a
          href="#contenido-principal"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[110] focus:px-4 focus:py-2 focus:rounded-xl focus:bg-lime-400 focus:text-slate-950 focus:text-xs focus:font-black"
        >
          Ir al contenido principal
        </a>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(appJsonLd) }}
        />
        <PwaRegistrar />
        <TokeSplash />
        {children}
      </body>
    </html>
  );
}
