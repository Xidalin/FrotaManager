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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { mensagemDeErro } from "@/lib/api";
import type { Motorista } from "@/lib/motoristas";
import type { Veiculo } from "@/lib/veiculos";
import { agendarViagem, type Viagem } from "@/lib/viagens";

type Props = {
  aberto: boolean;
  veiculos: Veiculo[];
  motoristas: Motorista[];
  onFechar: () => void;
  onAgendada: (viagem: Viagem) => void;
};

// Modal de agendamento de viagem (UC-01).
// A tela só oferece veículos disponíveis; a API confere de novo e também verifica
// conflito de agenda do veículo e do motorista no período (RN-01/RN-02).
export function AgendarViagemDialog({ aberto, veiculos, motoristas, onFechar, onAgendada }: Props) {
  const [veiculoId, setVeiculoId] = useState("");
  const [motoristaId, setMotoristaId] = useState("");
  const [origem, setOrigem] = useState("");
  const [destino, setDestino] = useState("");
  const [saida, setSaida] = useState(""); // "AAAA-MM-DDTHH:MM", do campo de data e hora
  const [chegada, setChegada] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  const disponiveis = veiculos.filter((v) => v.status === "DISPONIVEL");

  async function salvar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setErro(null);

    if (!veiculoId || !motoristaId || !origem.trim() || !destino.trim() || !saida || !chegada) {
      setErro("Preencha todos os campos.");
      return;
    }
    // O campo de data e hora não tem fuso; new Date() usa o fuso do computador
    // e toISOString() converte para o formato com fuso que a API exige.
    const dataSaida = new Date(saida);
    const previsaoChegada = new Date(chegada);
    if (previsaoChegada <= dataSaida) {
      setErro("A previsão de chegada deve ser depois da saída.");
      return;
    }

    setSalvando(true);
    try {
      const viagem = await agendarViagem({
        veiculoId: Number(veiculoId),
        motoristaId,
        origem: origem.trim(),
        destino: destino.trim(),
        dataSaida: dataSaida.toISOString(),
        previsaoChegada: previsaoChegada.toISOString(),
      });
      onAgendada(viagem);
    } catch (e) {
      // Ex.: 409 "Veículo ou motorista já alocado no período." ou "Veículo indisponível."
      setErro(mensagemDeErro(e));
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Dialog open={aberto} onOpenChange={(aberto) => !aberto && onFechar()}>
      <DialogContent className="sm:max-w-lg">
        <form onSubmit={salvar} className="flex flex-col gap-4" noValidate>
          <DialogHeader>
            <DialogTitle>Agendar viagem</DialogTitle>
            <DialogDescription>
              Aloque um veículo disponível e um motorista. O sistema recusa se algum deles já
              estiver ocupado no período (RN-01).
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <Label htmlFor="veiculo">Veículo *</Label>
              <Select value={veiculoId} onValueChange={setVeiculoId}>
                <SelectTrigger id="veiculo" className="w-full">
                  <SelectValue
                    placeholder={disponiveis.length ? "Escolha" : "Nenhum disponível"}
                  />
                </SelectTrigger>
                <SelectContent>
                  {disponiveis.map((v) => (
                    <SelectItem key={v.id} value={String(v.id)}>
                      {v.placa} · {v.marca} {v.modelo}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="motorista">Motorista *</Label>
              <Select value={motoristaId} onValueChange={setMotoristaId}>
                <SelectTrigger id="motorista" className="w-full">
                  <SelectValue placeholder={motoristas.length ? "Escolha" : "Nenhum cadastrado"} />
                </SelectTrigger>
                <SelectContent>
                  {motoristas.map((m) => (
                    <SelectItem key={m.id} value={m.id}>
                      {m.funcionario.nome} · CNH {m.categoriaCnh}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="origem">Origem *</Label>
              <Input
                id="origem"
                value={origem}
                onChange={(e) => setOrigem(e.target.value)}
                maxLength={200}
                placeholder="Palmas"
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="destino">Destino *</Label>
              <Input
                id="destino"
                value={destino}
                onChange={(e) => setDestino(e.target.value)}
                maxLength={200}
                placeholder="Porto Nacional"
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="saida">Saída *</Label>
              <Input
                id="saida"
                type="datetime-local"
                value={saida}
                onChange={(e) => setSaida(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="chegada">Previsão de chegada *</Label>
              <Input
                id="chegada"
                type="datetime-local"
                value={chegada}
                min={saida || undefined}
                onChange={(e) => setChegada(e.target.value)}
              />
            </div>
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
            <Button type="button" variant="outline" onClick={onFechar} disabled={salvando}>
              Cancelar
            </Button>
            <Button type="submit" disabled={salvando}>
              {salvando ? "Agendando..." : "Agendar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
