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
import { inativarVeiculo, type Veiculo } from "@/lib/veiculos";

type Props = {
  veiculo: Veiculo | null;
  onFechar: () => void;
  onInativado: (id: number) => void;
};

// Confirmação antes de inativar. É apagamento lógico (decisão D-02): o registro continua no banco.
export function InativarVeiculoDialog({ veiculo, onFechar, onInativado }: Props) {
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function confirmar() {
    if (!veiculo) return;
    setErro(null);
    setEnviando(true);
    try {
      await inativarVeiculo(veiculo.id);
      onInativado(veiculo.id);
    } catch (e) {
      setErro(mensagemDeErro(e));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Dialog open={veiculo !== null} onOpenChange={(aberto) => !aberto && onFechar()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Inativar veículo {veiculo?.placa}?</DialogTitle>
          <DialogDescription>
            O veículo sai da lista e não poderá ser alocado em viagens. O registro e o
            histórico continuam guardados no sistema.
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
