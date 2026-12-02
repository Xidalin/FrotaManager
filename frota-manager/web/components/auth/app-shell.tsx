"use client";

import { useEffect, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ShieldAlert } from "lucide-react";

import { AppHeader } from "@/components/app-header";
import { AppSidebar } from "@/components/app-sidebar";
import { useAuth } from "@/components/auth/auth-provider";
import { Button } from "@/components/ui/button";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { ROTAS_SO_ADMIN } from "@/lib/auth";

// Decide o que mostrar em cada endereço:
// - /login: só o formulário (sem menu); quem já está logado vai para o início;
// - demais páginas: exige login; rotas de ADMIN mostram "acesso restrito" para os outros perfis.
// Obs.: o site é estático (output: "export"), então essa checagem roda no navegador.
// A proteção de verdade está na API, que responde 401/403 para quem não pode.
export function AppShell({ children }: { children: ReactNode }) {
  const { usuario, carregando } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  const rota = pathname.replace(/\/$/, "") || "/";
  const naTelaDeLogin = rota === "/login";

  useEffect(() => {
    if (carregando) return;
    if (!usuario && !naTelaDeLogin) router.replace("/login");
    if (usuario && naTelaDeLogin) router.replace("/");
  }, [carregando, usuario, naTelaDeLogin, router]);

  if (naTelaDeLogin) {
    return usuario ? <TelaCheia texto="Entrando..." /> : <>{children}</>;
  }

  if (carregando) return <TelaCheia texto="Carregando sessão..." />;
  if (!usuario) return <TelaCheia texto="Redirecionando para o login..." />;

  const restrita = ROTAS_SO_ADMIN.includes(rota) && usuario.role !== "ADMIN";

  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset>
        <AppHeader />
        <div className="flex flex-1 flex-col gap-6 p-4 md:p-8">
          {restrita ? <AcessoRestrito /> : children}
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}

function TelaCheia({ texto }: { texto: string }) {
  return (
    <div className="flex min-h-svh items-center justify-center">
      <p className="text-sm text-muted-foreground">{texto}</p>
    </div>
  );
}

function AcessoRestrito() {
  return (
    <div
      role="alert"
      className="flex flex-col items-center gap-3 rounded-xl border bg-card px-6 py-16 text-center"
    >
      <ShieldAlert className="size-8 text-muted-foreground" aria-hidden="true" />
      <p className="font-medium text-foreground">Acesso restrito ao administrador</p>
      <p className="max-w-md text-sm text-muted-foreground">
        Seu perfil não tem permissão para abrir esta página. Fale com um administrador se
        precisar desse acesso.
      </p>
      <Button asChild variant="outline">
        <Link href="/">Voltar ao início</Link>
      </Button>
    </div>
  );
}
