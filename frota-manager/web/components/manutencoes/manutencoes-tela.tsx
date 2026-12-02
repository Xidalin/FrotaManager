"use client";

import { useEffect, useState } from "react";
import { CircleCheck, Plus, RefreshCw } from "lucide-react";

import { ConcluirManutencaoDialog } from "@/components/manutencoes/concluir-manutencao-dialog";
import { NovaManutencaoDialog } from "@/components/manutencoes/nova-manutencao-dialog";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { mensagemDeErro } from "@/lib/api";
import {
  listarManutencoes,
  manutencaoAberta,
  rotuloStatusManutencao,
  rotuloTipoManutencao,
  type Manutencao,
  type StatusManutencao,
} from "@/lib/manutencoes";
import { listarVeiculos, type Veiculo } from "@/lib/veiculos";
import { formatarDataHora } from "@/lib/viagens";

// Cores das etiquetas de status. O texto sempre acompanha a cor.
const estiloStatus: Record<StatusManutencao, string> = {
  AGENDADA: "bg-blue-50 text-blue-700 border-blue-200",
  EM_ANDAMENTO: "bg-amber-50 text-amber-800 border-amber-200",
  CONCLUIDA: "bg-emerald-50 text-emerald-700 border-emerald-200",
  CANCELADA: "bg-slate-100 text-slate-600 border-slate-200",
};

type Filtro = "ABERTAS" | "CONCLUIDAS" | "TODAS";
const filtros: { valor: Filtro; rotulo: string }[] = [
  { valor: "ABERTAS", rotulo: "Abertas" },
  { valor: "CONCLUIDAS", rotulo: "Concluídas" },
  { valor: "TODAS", rotulo: "Todas" },
];

type Modal = null | { tipo: "nova"; chave: number } | { tipo: "concluir"; manutencao: Manutencao };

// Tela "Manutenções" (RF-02): abrir manutenção (o veículo fica indisponível) e concluir.
export function ManutencoesTela() {
  const [manutencoes, setManutencoes] = useState<Manutencao[]>([]);
  const [veiculos, setVeiculos] = useState<Veiculo[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<Filtro>("ABERTAS");
  const [modal, setModal] = useState<Modal>(null);
  /** Momento da última busca, para marcar as manutenções com término vencido. */
  const [agora, setAgora] = useState(0);
  const [versao, setVersao] = useState(0);

  useEffect(() => {
    let ativo = true; // ignora respostas que chegam depois de sair da página
    Promise.all([listarManutencoes(), listarVeiculos()])
      .then(([listaManutencoes, listaVeiculos]) => {
        if (!ativo) return;
        setManutencoes(listaManutencoes);
        setVeiculos(listaVeiculos);
        setAgora(Date.now());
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
  }, [versao]);

  function atualizar() {
    setCarregando(true);
    setVersao((v) => v + 1);
  }

  /** Depois de abrir ou concluir: atualiza a lista e recarrega em silêncio (o status do veículo muda). */
  function aposAcao(salva: Manutencao) {
    setManutencoes((lista) => {
      const existe = lista.some((m) => m.id === salva.id);
      return existe ? lista.map((m) => (m.id === salva.id ? salva : m)) : [salva, ...lista];
    });
    setModal(null);
    setVersao((v) => v + 1);
  }

  const vencida = (m: Manutencao) =>
    manutencaoAberta(m) && agora > 0 && new Date(m.previsaoTermino).getTime() < agora;

  const abertas = manutencoes.filter(manutencaoAberta);
  const visiveis =
    filtro === "ABERTAS"
      ? abertas
      : filtro === "CONCLUIDAS"
        ? manutencoes.filter((m) => m.status === "CONCLUIDA")
        : manutencoes;
  const contagem: Record<Filtro, number> = {
    ABERTAS: abertas.length,
    CONCLUIDAS: manutencoes.filter((m) => m.status === "CONCLUIDA").length,
    TODAS: manutencoes.length,
  };
  const semDados = carregando || erro !== null;

  const indicadores = [
    { rotulo: "Abertas", valor: abertas.length },
    { rotulo: "Com término vencido", valor: abertas.filter(vencida).length },
    { rotulo: "Preventivas abertas", valor: abertas.filter((m) => m.tipo === "PREVENTIVA").length },
    { rotulo: "Corretivas abertas", valor: abertas.filter((m) => m.tipo === "CORRETIVA").length },
  ];

  return (
    <>
      <PageHeader
        titulo="Manutenções"
        descricao="Controle das manutenções preventivas e corretivas da frota (RF-02)."
        acoes={
          <>
            <Button variant="outline" onClick={atualizar} disabled={carregando}>
              <RefreshCw aria-hidden="true" />
              Atualizar
            </Button>
            <Button
              onClick={() => setModal({ tipo: "nova", chave: Date.now() })}
              disabled={semDados}
            >
              <Plus aria-hidden="true" />
              Nova manutenção
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {indicadores.map((item) => (
          <div key={item.rotulo} className="rounded-xl border bg-card p-4">
            <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
              {item.rotulo}
            </p>
            <p className="mt-2 text-3xl font-bold text-foreground tabular-nums">
              {semDados ? "–" : item.valor}
            </p>
          </div>
        ))}
      </div>

      <div className="rounded-xl border bg-card">
        <div className="flex flex-wrap gap-2 border-b p-3" role="group" aria-label="Filtrar">
          {filtros.map((f) => (
            <Button
              key={f.valor}
              size="sm"
              variant={filtro === f.valor ? "default" : "ghost"}
              aria-pressed={filtro === f.valor}
              onClick={() => setFiltro(f.valor)}
            >
              {f.rotulo}
              {!semDados ? (
                <span className="tabular-nums opacity-70">{contagem[f.valor]}</span>
              ) : null}
            </Button>
          ))}
        </div>

        {erro ? (
          <div role="alert" className="flex flex-col items-center gap-3 px-6 py-12 text-center">
            <p className="font-medium text-foreground">Não foi possível carregar as manutenções</p>
            <p className="max-w-md text-sm text-muted-foreground">{erro}</p>
            <Button variant="outline" onClick={atualizar}>
              Tentar novamente
            </Button>
          </div>
        ) : carregando ? (
          <p className="px-6 py-12 text-center text-sm text-muted-foreground">
            Carregando manutenções...
          </p>
        ) : visiveis.length === 0 ? (
          <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
            <p className="font-medium text-foreground">
              {filtro === "ABERTAS" ? "Nenhuma manutenção aberta" : "Nenhuma manutenção aqui"}
            </p>
            {filtro === "ABERTAS" ? (
              <p className="text-sm text-muted-foreground">
                Toda a frota está fora da oficina no momento.
              </p>
            ) : null}
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-4">Veículo</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead>Início / previsão</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="pr-4 text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visiveis.map((m) => (
                <TableRow key={m.id}>
                  <TableCell className="pl-4 whitespace-normal">
                    <p className="font-semibold text-foreground">{m.veiculo.placa}</p>
                    <p className="text-xs text-muted-foreground">
                      {m.veiculo.marca} {m.veiculo.modelo}
                    </p>
                    {m.observacoes ? (
                      <p className="mt-1 max-w-xs text-xs text-muted-foreground">
                        {m.observacoes}
                      </p>
                    ) : null}
                  </TableCell>
                  <TableCell>{rotuloTipoManutencao[m.tipo]}</TableCell>
                  <TableCell>
                    <p>{formatarDataHora(m.dataInicio)}</p>
                    <p
                      className={
                        vencida(m)
                          ? "text-xs font-medium text-destructive"
                          : "text-xs text-muted-foreground"
                      }
                    >
                      até {formatarDataHora(m.previsaoTermino)}
                      {vencida(m) ? " · vencida" : ""}
                    </p>
                    {m.concluidaEm ? (
                      <p className="text-xs text-muted-foreground">
                        concluída em {formatarDataHora(m.concluidaEm)}
                      </p>
                    ) : null}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className={estiloStatus[m.status]}>
                      {rotuloStatusManutencao[m.status]}
                    </Badge>
                  </TableCell>
                  <TableCell className="pr-4">
                    <div className="flex justify-end">
                      {manutencaoAberta(m) ? (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setModal({ tipo: "concluir", manutencao: m })}
                        >
                          <CircleCheck aria-hidden="true" />
                          Concluir
                        </Button>
                      ) : null}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      {modal?.tipo === "nova" ? (
        <NovaManutencaoDialog
          key={modal.chave}
          veiculos={veiculos}
          onFechar={() => setModal(null)}
          onCadastrada={aposAcao}
        />
      ) : null}

      {modal?.tipo === "concluir" ? (
        <ConcluirManutencaoDialog
          key={modal.manutencao.id}
          manutencao={modal.manutencao}
          onFechar={() => setModal(null)}
          onConcluida={aposAcao}
        />
      ) : null}
    </>
  );
}
