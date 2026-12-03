"use client";

import { useState } from "react";
import { KeyRound, LogOut } from "lucide-react";

import { useAuth } from "@/components/auth/auth-provider";
import { AlterarSenhaDialog } from "@/components/auth/alterar-senha-dialog";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { iniciais, rotuloRole } from "@/lib/auth";

// Cabeçalho fixo no topo de todas as páginas, com o usuário logado.
export function AppHeader() {
  const { usuario, sair } = useAuth();
  const [alterandoSenha, setAlterandoSenha] = useState(false);

  return (
    <header className="sticky top-0 z-10 flex h-16 shrink-0 items-center gap-3 border-b bg-card px-4 md:px-6">
      {/* Botão que abre/fecha o menu lateral (no celular, o menu vira uma gaveta) */}
      <SidebarTrigger className="-ml-1" />

      <div className="hidden leading-tight sm:block">
        <p className="text-sm font-bold text-foreground">FROTAMANAGER</p>
        <p className="text-xs text-muted-foreground">
          Sistema de acompanhamento de frota e controle de ativos
        </p>
      </div>

      {usuario ? (
        <div className="ml-auto flex items-center gap-2">
          <div className="flex items-center gap-2">
            <div className="flex size-8 items-center justify-center rounded-full bg-muted text-xs font-semibold text-foreground">
              {iniciais(usuario.nome)}
            </div>
            <div className="hidden leading-tight lg:block">
              <p className="text-sm font-medium text-foreground">{usuario.nome}</p>
              <p className="text-xs text-muted-foreground">{rotuloRole[usuario.role]}</p>
            </div>
          </div>

          <Separator orientation="vertical" className="mx-1 h-6" />

          <Button
            variant="ghost"
            size="sm"
            onClick={() => setAlterandoSenha(true)}
            aria-label="Alterar senha"
          >
            <KeyRound aria-hidden="true" />
            <span className="hidden md:inline">Alterar senha</span>
          </Button>
          <Button variant="ghost" size="sm" onClick={sair} aria-label="Sair">
            <LogOut aria-hidden="true" />
            <span className="hidden md:inline">Sair</span>
          </Button>
        </div>
      ) : null}

      {alterandoSenha ? <AlterarSenhaDialog onFechar={() => setAlterandoSenha(false)} /> : null}
    </header>
  );
}
