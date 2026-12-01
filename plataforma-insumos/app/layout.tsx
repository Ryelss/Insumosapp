import type { Metadata } from "next";
import { Roboto } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";
import Navbar from "@/components/Navbar";

const roboto = Roboto({
  subsets: ["latin"],
  weight: ["400", "500", "700", "900"],
});

export const metadata: Metadata = {
  title: "Plataforma de Insumos DAEM",
  description: "Solicitud de insumos de impresión para establecimientos educacionales DAEM San Antonio",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body
        className={`${roboto.className} bg-gray-50 text-gray-900 min-h-screen`}
        style={{ backgroundColor: "#f9fafb", color: "#111827" }}
      >
        <Navbar />
        {children}
        <Analytics />
      </body>
    </html>
  );
}