"use client";

import { useEffect, useState } from "react";
import {
  Ban,
  CalendarPlus,
  CircleCheck,
  CircleDot,
  CirclePause,
  CirclePlay,
  Play,
  TriangleExclamationPoint,
  type LucideIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { mensagemDeErro } from "@/lib/api";
import { rotuloRole } from "@/lib/auth";
import { listarHistorico, type RegistroHistorico } from "@/lib/historico";
import { formatarDataHora, type Viagem } from "@/lib/viagens";

const formatoKm = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });

type Aparencia = { rotulo: string; icone: LucideIcon; estilo: string };

// Nome, ícone e cor de cada tipo de evento. O texto sempre acompanha a cor.
const aparencia: Record<string, Aparencia> = {
  CRIADA: {
    rotulo: "Viagem agendada",
    icone: CalendarPlus,
    estilo: "border-border bg-card text-foreground",
  },
  // O seed da API grava o agendamento como AGENDADA; a API, como CRIADA.
  AGENDADA: {
    rotulo: "Viagem agendada",
    icone: CalendarPlus,
    estilo: "border-border bg-card text-foreground",
  },
  INICIADA: {
    rotulo: "Viagem iniciada",
    icone: Play,
    estilo: "border-blue-200 bg-blue-50 text-blue-700",
  },
  PARADA_REGISTRADA: {
    rotulo: "Parada",
    icone: CirclePause,
    estilo: "border-border bg-card text-foreground",
  },
  VIAGEM_RETOMADA: {
    rotulo: "Viagem retomada",
    icone: CirclePlay,
    estilo: "border-border bg-card text-foreground",
  },
  OCORRENCIA_REGISTRADA: {
    rotulo: "Ocorrência",
    icone: TriangleExclamationPoint,
    estilo: "border-amber-200 bg-amber-50 text-amber-800",
  },
  CONCLUIDA: {
    rotulo: "Viagem concluída",
    icone: CircleCheck,
    estilo: "border-emerald-200 bg-emerald-50 text-emerald-700",
  },
  CANCELADA: {
    rotulo: "Viagem cancelada",
    icone: Ban,
    estilo: "border-slate-200 bg-slate-100 text-slate-600",
  },
};

/** Para um evento que a tela ainda não conhece: mostra o nome técnico, sem quebrar. */
function aparenciaDe(evento: string): Aparencia {
  return (
    aparencia[evento] ?? {
      rotulo: evento,
      icone: CircleDot,
      estilo: "border-border bg-card text-foreground",
    }
  );
}

/** Linhas de detalhe de cada evento, lidas do "JSON dentro do JSON" (dados.viagem e dados.detalhes). */
function detalhesDe(registro: RegistroHistorico, anterior?: RegistroHistorico): string[] {
  const viagem = registro.dados?.viagem;
  const extra = registro.dados?.detalhes ?? {};
  const linhas: string[] = [];
  switch (registro.evento) {
    case "CRIADA":
    case "AGENDADA":
      if (viagem?.dataSaida) {
        linhas.push(
          `Saída prevista ${formatarDataHora(viagem.dataSaida)}` +
            (viagem.previsaoChegada
              ? ` · chegada ${formatarDataHora(viagem.previsaoChegada)}`
              : ""),
        );
      }
      break;
    case "INICIADA":
      if (viagem?.odometroSaida != null)
        linhas.push(`Odômetro na saída: ${formatoKm.format(viagem.odometroSaida)} km`);
      break;
    case "CONCLUIDA":
      if (viagem?.odometroChegada != null) {
        linhas.push(`Odômetro na chegada: ${formatoKm.format(viagem.odometroChegada)} km`);
        const saida = viagem.odometroSaida ?? anterior?.dados?.viagem?.odometroSaida;
        if (saida != null)
          linhas.push(`${formatoKm.format(viagem.odometroChegada - saida)} km percorridos`);
      }
      break;
    case "OCORRENCIA_REGISTRADA":
      if (extra.tipo) linhas.push(extra.tipo);
      if (extra.descricao) linhas.push(extra.descricao);
      break;
    default:
      // Parada, retomada e eventos futuros: mostra local e observação, se houver.
      if (extra.local) linhas.push(`Local: ${extra.local}`);
      if (extra.observacao) linhas.push(extra.observacao);
  }
  return linhas;
}

type Props = {
  viagem: Viagem;
  rotuloVeiculo: string;
  nomeMotorista: string;
  onFechar: () => void;
};

// Painel lateral com a linha do tempo da viagem: tudo o que aconteceu, quando e quem fez.
// Junta o que o gestor faz no site (agendar, cancelar) com o que o motorista faz no app
// (iniciar, parar, ocorrência, concluir).
export function HistoricoViagemSheet({ viagem, rotuloVeiculo, nomeMotorista, onFechar }: Props) {
  const [registros, setRegistros] = useState<RegistroHistorico[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [versao, setVersao] = useState(0);

  useEffect(() => {
    let ativo = true;
    listarHistorico(viagem.id)
      .then((lista) => {
        if (!ativo) return;
        setRegistros(lista);
        setErro(null);
      })
      .catch((e: unknown) => {
        if (ativo) setErro(mensagemDeErro(e));
      })
      .finally(() => {
        if (ativo) setCarregando(false);
      });
    return () => {
      ativo = false;
    };
  }, [viagem.id, versao]);

  return (
    <Sheet open onOpenChange={(aberto) => !aberto && onFechar()}>
      <SheetContent side="right" className="w-full gap-0 overflow-y-auto sm:max-w-md">
        <SheetHeader className="border-b">
          <SheetTitle>Histórico da viagem</SheetTitle>
          <SheetDescription>
            {viagem.origem} → {viagem.destino} · {rotuloVeiculo} · {nomeMotorista}
          </SheetDescription>
        </SheetHeader>

        <div className="p-4">
          {erro ? (
            <div role="alert" className="flex flex-col items-start gap-3">
              <p className="text-sm text-muted-foreground">{erro}</p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setCarregando(true);
                  setVersao((v) => v + 1);
                }}
              >
                Tentar novamente
              </Button>
            </div>
          ) : carregando ? (
            <p className="text-sm text-muted-foreground">Carregando histórico...</p>
          ) : registros.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nenhum evento registrado para esta viagem.
            </p>
          ) : (
            <ol className="relative flex flex-col gap-5">
              {/* Linha vertical que liga os eventos */}
              <span
                className="absolute top-3 bottom-3 left-[13px] w-px bg-border"
                aria-hidden="true"
              />
              {registros.map((registro, i) => {
                const { rotulo, icone: Icone, estilo } = aparenciaDe(registro.evento);
                const autor = registro.dados?.autor;
                const linhas = detalhesDe(registro, registros[i - 1]);
                return (
                  <li key={registro.id} className="relative flex gap-3">
                    <span
                      className={`relative z-10 flex size-7 shrink-0 items-center justify-center rounded-full border ${estilo}`}
                      aria-hidden="true"
                    >
                      <Icone className="size-3.5" />
                    </span>
                    <div className="min-w-0 pt-0.5">
                      <p className="text-sm font-medium text-foreground">{rotulo}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatarDataHora(registro.criadoEm)}
                        {autor ? ` · por ${rotuloRole[autor.role] ?? autor.role}` : ""}
                      </p>
                      {linhas.map((linha) => (
                        <p key={linha} className="mt-1 text-sm break-words text-foreground">
                          {linha}
                        </p>
                      ))}
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
