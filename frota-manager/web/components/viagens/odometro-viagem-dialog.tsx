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
import { concluirViagem, iniciarViagem, type Viagem } from "@/lib/viagens";

const formatoKm = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });

type Props = {
  /** "iniciar" pede o odômetro de saída; "concluir", o de chegada. */
  acao: "iniciar" | "concluir";
  viagem: Viagem;
  /** Rótulo do veículo (placa e modelo) para mostrar no título. */
  rotuloVeiculo: string;
  /** Odômetro atual do veículo: o valor informado não pode ser menor (RN-03). */
  odometroAtual: number | null;
  onFechar: () => void;
  onConcluido: (viagem: Viagem) => void;
};

// Modal que pede o odômetro para iniciar ou concluir uma viagem (UC-01, RN-03).
export function OdometroViagemDialog({
  acao,
  viagem,
  rotuloVeiculo,
  odometroAtual,
  onFechar,
  onConcluido,
}: Props) {
  const iniciando = acao === "iniciar";
  const [valor, setValor] = useState(
    iniciando && odometroAtual !== null ? String(odometroAtual) : "",
  );
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function confirmar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setErro(null);

    const km = Number(valor.replace(",", "."));
    if (!valor || !Number.isFinite(km) || km < 0 || Number(km.toFixed(2)) !== km) {
      setErro("Informe o odômetro em km, com no máximo duas casas decimais.");
      return;
    }
    if (odometroAtual !== null && km < odometroAtual) {
      setErro(`O odômetro não pode ser menor que o atual do veículo (${formatoKm.format(odometroAtual)} km).`);
      return;
    }

    setEnviando(true);
    try {
      const atualizada = iniciando
        ? await iniciarViagem(viagem.id, km)
        : await concluirViagem(viagem.id, km);
      onConcluido(atualizada);
    } catch (e) {
      // Ex.: 422 "O odômetro não pode diminuir." ou 409 "Motorista indisponível."
      setErro(mensagemDeErro(e));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Dialog open onOpenChange={(aberto) => !aberto && onFechar()}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={confirmar} className="flex flex-col gap-4" noValidate>
          <DialogHeader>
            <DialogTitle>{iniciando ? "Iniciar viagem" : "Concluir viagem"}</DialogTitle>
            <DialogDescription>
              {viagem.origem} → {viagem.destino} · {rotuloVeiculo}
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-2">
            <Label htmlFor="odometro">
              {iniciando ? "Odômetro na saída (km) *" : "Odômetro na chegada (km) *"}
            </Label>
            <Input
              id="odometro"
              inputMode="decimal"
              value={valor}
              onChange={(e) => setValor(e.target.value)}
              autoFocus
            />
            {odometroAtual !== null ? (
              <p className="text-xs text-muted-foreground">
                Odômetro atual do veículo: {formatoKm.format(odometroAtual)} km. O valor não pode
                ser menor (RN-03).
              </p>
            ) : null}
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
              Voltar
            </Button>
            <Button type="submit" disabled={enviando}>
              {enviando ? "Enviando..." : iniciando ? "Iniciar" : "Concluir"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
