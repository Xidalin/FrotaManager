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
import { concluirManutencao, rotuloTipoManutencao, type Manutencao } from "@/lib/manutencoes";

type Props = {
  manutencao: Manutencao;
  onFechar: () => void;
  onConcluida: (manutencao: Manutencao) => void;
};

// Confirmação antes de concluir. A API ainda não recebe o odômetro de saída da oficina;
// quando receber (RN-03), o campo entra aqui.
export function ConcluirManutencaoDialog({ manutencao, onFechar, onConcluida }: Props) {
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function confirmar() {
    setErro(null);
    setEnviando(true);
    try {
      onConcluida(await concluirManutencao(manutencao.id));
    } catch (e) {
      setErro(mensagemDeErro(e));
    } finally {
      setEnviando(false);
    }
  }

  const { veiculo } = manutencao;

  return (
    <Dialog open onOpenChange={(aberto) => !aberto && onFechar()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Concluir manutenção?</DialogTitle>
          <DialogDescription>
            {rotuloTipoManutencao[manutencao.tipo]} · {veiculo.placa} · {veiculo.marca}{" "}
            {veiculo.modelo}. O veículo volta a ficar disponível para viagens.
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
          <Button onClick={confirmar} disabled={enviando}>
            {enviando ? "Concluindo..." : "Concluir"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
