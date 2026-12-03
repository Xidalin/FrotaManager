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
import { inativarMotorista, type Motorista } from "@/lib/motoristas";

type Props = {
  motorista: Motorista | null;
  onFechar: () => void;
  onInativado: (id: string) => void;
};

// Confirmação antes de inativar. Apagamento lógico: o motorista e o funcionário continuam no banco.
export function InativarMotoristaDialog({ motorista, onFechar, onInativado }: Props) {
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function confirmar() {
    if (!motorista) return;
    setErro(null);
    setEnviando(true);
    try {
      await inativarMotorista(motorista.id);
      onInativado(motorista.id);
    } catch (e) {
      setErro(mensagemDeErro(e));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Dialog open={motorista !== null} onOpenChange={(aberto) => !aberto && onFechar()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Inativar motorista {motorista?.funcionario.nome}?</DialogTitle>
          <DialogDescription>
            A pessoa deixa de aparecer como motorista e não poderá ser alocada em viagens. O
            cadastro de funcionário e o histórico continuam guardados no sistema.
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
