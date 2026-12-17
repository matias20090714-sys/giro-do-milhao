import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Giro do Milhão — Cassino Online Brasil (Demo)",
  description:
    "Giro do Milhão: plataforma de cassino para o Brasil com modo Demo, carteira PIX, validação de CPF e aprovação manual de saques.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <body className="min-h-screen antialiased selection:bg-amber-400 selection:text-emerald-950">
        {children}
      </body>
    </html>
  );
}
