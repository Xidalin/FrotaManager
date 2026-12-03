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
import { Textarea } from "@/components/ui/textarea";
import { mensagemDeErro } from "@/lib/api";
import {
  cadastrarManutencao,
  rotuloTipoManutencao,
  type Manutencao,
  type TipoManutencao,
} from "@/lib/manutencoes";
import type { Veiculo } from "@/lib/veiculos";

type Props = {
  veiculos: Veiculo[];
  onFechar: () => void;
  onCadastrada: (manutencao: Manutencao) => void;
};

// Modal de abertura de manutenção (RF-02).
// Só veículos disponíveis podem entrar em manutenção; ao abrir, o veículo sai da escala de viagens.
export function NovaManutencaoDialog({ veiculos, onFechar, onCadastrada }: Props) {
  const [placa, setPlaca] = useState("");
  const [tipo, setTipo] = useState<TipoManutencao | "">("");
  const [inicio, setInicio] = useState(""); // "AAAA-MM-DDTHH:MM", do campo de data e hora
  const [termino, setTermino] = useState("");
  const [observacoes, setObservacoes] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  const disponiveis = veiculos.filter((v) => v.status === "DISPONIVEL");

  async function salvar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setErro(null);

    if (!placa || !tipo || !inicio || !termino) {
      setErro("Preencha veículo, tipo, início e previsão de término.");
      return;
    }
    // O campo de data e hora não tem fuso; new Date() usa o do computador e
    // toISOString() converte para o formato com fuso que a API espera.
    const dataInicio = new Date(inicio);
    const previsaoTermino = new Date(termino);
    if (previsaoTermino <= dataInicio) {
      setErro("A previsão de término deve ser depois do início.");
      return;
    }

    setSalvando(true);
    try {
      const criada = await cadastrarManutencao({
        placa,
        tipo,
        dataInicio: dataInicio.toISOString(),
        previsaoTermino: previsaoTermino.toISOString(),
        ...(observacoes.trim() ? { observacoes: observacoes.trim() } : {}),
      });
      onCadastrada(criada);
    } catch (e) {
      // Ex.: 409 "Veículo não está disponível para manutenção."
      setErro(mensagemDeErro(e));
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Dialog open onOpenChange={(aberto) => !aberto && onFechar()}>
      <DialogContent className="sm:max-w-lg">
        <form onSubmit={salvar} className="flex flex-col gap-4" noValidate>
          <DialogHeader>
            <DialogTitle>Nova manutenção</DialogTitle>
            <DialogDescription>
              O veículo fica &quot;Em manutenção&quot; e não pode ser alocado em viagens até a
              manutenção ser concluída (RF-02).
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-2 sm:col-span-2">
              <Label htmlFor="veiculo">Veículo *</Label>
              <Select value={placa} onValueChange={setPlaca}>
                <SelectTrigger id="veiculo" className="w-full">
                  <SelectValue
                    placeholder={disponiveis.length ? "Escolha" : "Nenhum veículo disponível"}
                  />
                </SelectTrigger>
                <SelectContent>
                  {disponiveis.map((v) => (
                    <SelectItem key={v.id} value={v.placa}>
                      {v.placa} · {v.marca} {v.modelo}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                Veículos em viagem ou já em manutenção não aparecem.
              </p>
            </div>
            <div className="flex flex-col gap-2 sm:col-span-2">
              <Label htmlFor="tipo">Tipo *</Label>
              <Select value={tipo} onValueChange={(v) => setTipo(v as TipoManutencao)}>
                <SelectTrigger id="tipo" className="w-full">
                  <SelectValue placeholder="Escolha" />
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(rotuloTipoManutencao) as TipoManutencao[]).map((t) => (
                    <SelectItem key={t} value={t}>
                      {rotuloTipoManutencao[t]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="inicio">Início *</Label>
              <Input
                id="inicio"
                type="datetime-local"
                value={inicio}
                onChange={(e) => setInicio(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="termino">Previsão de término *</Label>
              <Input
                id="termino"
                type="datetime-local"
                value={termino}
                min={inicio || undefined}
                onChange={(e) => setTermino(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-2 sm:col-span-2">
              <Label htmlFor="observacoes">Observações (opcional)</Label>
              <Textarea
                id="observacoes"
                value={observacoes}
                onChange={(e) => setObservacoes(e.target.value)}
                placeholder="Ex.: troca de óleo e filtros, revisão dos freios"
                rows={3}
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
              {salvando ? "Salvando..." : "Abrir manutenção"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
