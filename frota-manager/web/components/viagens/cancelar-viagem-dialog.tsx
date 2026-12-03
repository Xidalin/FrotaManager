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
import { cancelarViagem, type Viagem } from "@/lib/viagens";

type Props = {
  viagem: Viagem;
  onFechar: () => void;
  onCancelada: (viagem: Viagem) => void;
};

// Confirmação antes de cancelar. Só viagens agendadas (ainda não iniciadas) podem ser canceladas.
export function CancelarViagemDialog({ viagem, onFechar, onCancelada }: Props) {
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function confirmar() {
    setErro(null);
    setEnviando(true);
    try {
      onCancelada(await cancelarViagem(viagem.id));
    } catch (e) {
      setErro(mensagemDeErro(e));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Dialog open onOpenChange={(aberto) => !aberto && onFechar()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Cancelar a viagem?</DialogTitle>
          <DialogDescription>
            {viagem.origem} → {viagem.destino}. O veículo e o motorista ficam livres para outras
            viagens nesse período. A viagem continua no histórico como cancelada.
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
            Voltar
          </Button>
          <Button variant="destructive" onClick={confirmar} disabled={enviando}>
            {enviando ? "Cancelando..." : "Cancelar viagem"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
