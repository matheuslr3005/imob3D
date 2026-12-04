import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "imob3D — sites de imobiliária com tour 3D e realidade aumentada",
  description:
    "Plataforma para imobiliárias com site personalizado e tour em 3D / realidade aumentada de cada imóvel.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
