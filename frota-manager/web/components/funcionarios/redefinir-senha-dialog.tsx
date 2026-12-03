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
import { editarFuncionario, type Funcionario } from "@/lib/funcionarios";

type Props = {
  funcionario: Funcionario;
  onFechar: () => void;
};

// O ADMIN define uma nova senha para alguém que esqueceu a sua (PATCH /funcionarios/:id com "senha").
export function RedefinirSenhaDialog({ funcionario, onFechar }: Props) {
  const [senha, setSenha] = useState("");
  const [confirmacao, setConfirmacao] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [concluido, setConcluido] = useState(false);
  const [enviando, setEnviando] = useState(false);

  async function salvar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setErro(null);
    if (senha.length < 6 || senha.length > 128) {
      setErro("A nova senha deve ter entre 6 e 128 caracteres.");
      return;
    }
    if (senha !== confirmacao) {
      setErro("A confirmação não confere com a nova senha.");
      return;
    }
    setEnviando(true);
    try {
      await editarFuncionario(funcionario.id, { senha });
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
              <DialogTitle>Senha redefinida</DialogTitle>
              <DialogDescription>
                Informe a nova senha a {funcionario.nome}. Ela pode ser trocada depois em
                &quot;Alterar senha&quot;
                {funcionario.role === "MOTORISTA" ? " (no aplicativo)" : ""}.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button onClick={onFechar}>Fechar</Button>
            </DialogFooter>
          </>
        ) : (
          <form onSubmit={salvar} className="flex flex-col gap-4" noValidate>
            <DialogHeader>
              <DialogTitle>Redefinir senha</DialogTitle>
              <DialogDescription>
                Nova senha de acesso para {funcionario.nome}. A senha antiga deixa de funcionar.
              </DialogDescription>
            </DialogHeader>
            <div className="flex flex-col gap-2">
              <Label htmlFor="nova-senha">Nova senha</Label>
              <Input
                id="nova-senha"
                type="password"
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                autoComplete="new-password"
                placeholder="Mínimo de 6 caracteres"
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="confirmacao">Confirme a nova senha</Label>
              <Input
                id="confirmacao"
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
                {enviando ? "Salvando..." : "Redefinir"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
