import type { Metadata } from "next";
import { Inter } from "next/font/google";

import { AppShell } from "@/components/auth/app-shell";
import { AuthProvider } from "@/components/auth/auth-provider";
import { TooltipProvider } from "@/components/ui/tooltip";
import "./globals.css";

// Fonte do protótipo (Figma). A variável --font-inter é usada no globals.css.
const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: "FrotaManager",
  description: "Sistema de acompanhamento de frota e controle de ativos",
};

// Moldura comum: o AuthProvider guarda quem está logado e o AppShell decide entre
// a tela de login e o site com menu lateral + cabeçalho + conteúdo.
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${inter.variable} h-full`}>
      <body className="min-h-full antialiased">
        <TooltipProvider>
          <AuthProvider>
            <AppShell>{children}</AppShell>
          </AuthProvider>
        </TooltipProvider>
      </body>
    </html>
  );
}
