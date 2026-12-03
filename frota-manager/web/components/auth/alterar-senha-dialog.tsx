"use client";

import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { mensagemDeErro } from "@/lib/api";
import { alterarPropriaSenha } from "@/lib/auth";

// Troca da própria senha (PATCH /auth/senha). As senhas do seed são "123456".
export function AlterarSenhaDialog({ onFechar }: { onFechar: () => void }) {
  const [atual, setAtual] = useState("");
  const [nova, setNova] = useState("");
  const [confirmacao, setConfirmacao] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [concluido, setConcluido] = useState(false);
  const [enviando, setEnviando] = useState(false);

  async function salvar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setErro(null);
    if (!atual || !nova || !confirmacao) {
      setErro("Preencha todos os campos.");
      return;
    }
    if (nova.length < 6 || nova.length > 128) {
      setErro("A nova senha deve ter entre 6 e 128 caracteres.");
      return;
    }
    if (nova !== confirmacao) {
      setErro("A confirmação não confere com a nova senha.");
      return;
    }
    setEnviando(true);
    try {
      await alterarPropriaSenha(atual, nova);
      setConcluido(true);
    } catch (e) {
      setErro(mensagemDeErro(e));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Dialog open onOpenChange={(aberto) => !aberto && onFechar()}>
      <DialogContent className="sm:max-w-md">
        {concluido ? (
          <>
            <DialogHeader>
              <DialogTitle>Senha alterada</DialogTitle>
              <DialogDescription>Use a nova senha no próximo login.</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button onClick={onFechar}>Fechar</Button>
            </DialogFooter>
          </>
        ) : (
          <form onSubmit={salvar} className="flex flex-col gap-4" noValidate>
            <DialogHeader>
              <DialogTitle>Alterar senha</DialogTitle>
              <DialogDescription>A nova senha precisa ter pelo menos 6 caracteres.</DialogDescription>
            </DialogHeader>
            <div className="flex flex-col gap-2">
              <Label htmlFor="senha-atual">Senha atual</Label>
              <Input
                id="senha-atual"
                type="password"
                value={atual}
                onChange={(e) => setAtual(e.target.value)}
                autoComplete="current-password"
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="senha-nova">Nova senha</Label>
              <Input
                id="senha-nova"
                type="password"
                value={nova}
                onChange={(e) => setNova(e.target.value)}
                autoComplete="new-password"
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="senha-confirmacao">Confirme a nova senha</Label>
              <Input
                id="senha-confirmacao"
                type="password"
                value={confirmacao}
                onChange={(e) => setConfirmacao(e.target.value)}
                autoComplete="new-password"
              />
            </div>
            {erro ? (
              <p
                role="alert"
                className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
              >
                {erro}
              </p>
            ) : null}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={onFechar} disabled={enviando}>
                Cancelar
              </Button>
              <Button type="submit" disabled={enviando}>
                {enviando ? "Salvando..." : "Salvar"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
