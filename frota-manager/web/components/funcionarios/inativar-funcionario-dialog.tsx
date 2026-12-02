"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { mensagemDeErro } from "@/lib/api";
import { inativarFuncionario, type Funcionario } from "@/lib/funcionarios";

type Props = {
  funcionario: Funcionario;
  onFechar: () => void;
  onInativado: (id: string) => void;
};

// Confirmação antes de inativar. Apagamento lógico: o cadastro e o histórico continuam no banco,
// mas a pessoa perde o acesso na hora (a API recusa o token dela a partir da próxima requisição).
export function InativarFuncionarioDialog({ funcionario, onFechar, onInativado }: Props) {
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function confirmar() {
    setErro(null);
    setEnviando(true);
    try {
      await inativarFuncionario(funcionario.id);
      onInativado(funcionario.id);
    } catch (e) {
      // Ex.: 409 "Não é possível inativar o único administrador ativo."
      setErro(mensagemDeErro(e));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Dialog open onOpenChange={(aberto) => !aberto && onFechar()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Inativar {funcionario.nome}?</DialogTitle>
          <DialogDescription>
            A pessoa perde o acesso ao sistema imediatamente.
            {funcionario.role === "MOTORISTA"
              ? " O cadastro de motorista também é inativado, e ela não poderá ser alocada em viagens."
              : ""}{" "}
            O cadastro e o histórico continuam guardados.
          </DialogDescription>
        </DialogHeader>

        {erro ? (
          <p
            role="alert"
            className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            {erro}
          </p>
        ) : null}

        <DialogFooter>
          <Button variant="outline" onClick={onFechar} disabled={enviando}>
            Cancelar
          </Button>
          <Button variant="destructive" onClick={confirmar} disabled={enviando}>
            {enviando ? "Inativando..." : "Inativar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
