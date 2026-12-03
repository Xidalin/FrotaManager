"use client";

import { useEffect, useState } from "react";
import { CircleCheck, Clock, Play, Plus, RefreshCw, X } from "lucide-react";

import { useAuth } from "@/components/auth/auth-provider";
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
import { AgendarViagemDialog } from "@/components/viagens/agendar-viagem-dialog";
import { CancelarViagemDialog } from "@/components/viagens/cancelar-viagem-dialog";
import { HistoricoViagemSheet } from "@/components/viagens/historico-viagem-sheet";
import { OdometroViagemDialog } from "@/components/viagens/odometro-viagem-dialog";
import { mensagemDeErro } from "@/lib/api";
import { listarMotoristas, type Motorista } from "@/lib/motoristas";
import { listarVeiculos, type Veiculo } from "@/lib/veiculos";
import {
  formatarDataHora,
  kmPercorridos,
  listarViagens,
  rotuloStatusViagem,
  type StatusViagem,
  type Viagem,
} from "@/lib/viagens";

const formatoKm = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });

// Cores das etiquetas de status. O texto sempre acompanha a cor.
const estiloStatus: Record<StatusViagem, string> = {
  AGENDADA: "bg-blue-50 text-blue-700 border-blue-200",
  EM_ANDAMENTO: "bg-amber-50 text-amber-800 border-amber-200",
  CONCLUIDA: "bg-emerald-50 text-emerald-700 border-emerald-200",
  CANCELADA: "bg-slate-100 text-slate-600 border-slate-200",
};

const filtros: { valor: StatusViagem | "TODAS"; rotulo: string }[] = [
  { valor: "TODAS", rotulo: "Todas" },
  { valor: "AGENDADA", rotulo: "Agendadas" },
  { valor: "EM_ANDAMENTO", rotulo: "Em andamento" },
  { valor: "CONCLUIDA", rotulo: "Concluídas" },
  { valor: "CANCELADA", rotulo: "Canceladas" },
];

// Qual modal está aberto, e para qual viagem.
type Modal =
  | null
  | { tipo: "agendar"; chave: number }
  | { tipo: "iniciar" | "concluir" | "cancelar" | "historico"; viagem: Viagem };

// Tela "Viagens" (UC-01): agendar, iniciar, concluir e cancelar viagens.
export function ViagensTela() {
  // Iniciar e concluir são ações do motorista (app). No site, só o ADMIN pode, em contingência;
  // para o FUNCIONARIO a API responde 403, então os botões nem aparecem.
  const { usuario } = useAuth();
  const ehAdmin = usuario?.role === "ADMIN";
  const [viagens, setViagens] = useState<Viagem[]>([]);
  const [veiculos, setVeiculos] = useState<Veiculo[]>([]);
  const [motoristas, setMotoristas] = useState<Motorista[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<StatusViagem | "TODAS">("TODAS");
  const [modal, setModal] = useState<Modal>(null);

  // Cada vez que este número muda, as listas são buscadas de novo na API.
  const [versao, setVersao] = useState(0);

  useEffect(() => {
    let ativo = true; // ignora respostas que chegam depois de sair da página
    Promise.all([listarViagens(), listarVeiculos(), listarMotoristas()])
      .then(([listaViagens, listaVeiculos, listaMotoristas]) => {
        if (!ativo) return;
        setViagens(listaViagens);
        setVeiculos(listaVeiculos);
        setMotoristas(listaMotoristas);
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

  /** Recarrega mostrando "Carregando..." (botão Atualizar). */
  function atualizar() {
    setCarregando(true);
    setVersao((v) => v + 1);
  }

  /** Depois de uma ação: troca a viagem na lista e recarrega em silêncio
   *  (o status e o odômetro do veículo também mudam). */
  function aposAcao(atualizada: Viagem) {
    setViagens((lista) => {
      const existe = lista.some((v) => v.id === atualizada.id);
      return existe
        ? lista.map((v) => (v.id === atualizada.id ? atualizada : v))
        : [...lista, atualizada];
    });
    setModal(null);
    setVersao((v) => v + 1);
  }

  const veiculoPorId = new Map(veiculos.map((v) => [v.id, v]));
  const motoristaPorId = new Map(motoristas.map((m) => [m.id, m]));

  function rotuloVeiculo(id: number) {
    const v = veiculoPorId.get(id);
    return v ? `${v.placa} · ${v.marca} ${v.modelo}` : `Veículo #${id} (inativo)`;
  }

  const contar = (status: StatusViagem) => viagens.filter((v) => v.status === status).length;
  const visiveis = filtro === "TODAS" ? viagens : viagens.filter((v) => v.status === filtro);
  const semDados = carregando || erro !== null;

  const indicadores = [
    { rotulo: "Agendadas", valor: contar("AGENDADA") },
    { rotulo: "Em andamento", valor: contar("EM_ANDAMENTO") },
    { rotulo: "Concluídas", valor: contar("CONCLUIDA") },
    { rotulo: "Veículos disponíveis", valor: veiculos.filter((v) => v.status === "DISPONIVEL").length },
  ];

  return (
    <>
      <PageHeader
        titulo="Viagens"
        descricao={
          ehAdmin
            ? "Agendamento de viagens com alocação de veículo e motorista (UC-01). Como administrador, você também pode iniciar e concluir viagens em contingência."
            : "Agendamento de viagens com alocação de veículo e motorista (UC-01). O início e a conclusão são registrados pelo motorista no aplicativo."
        }
        acoes={
          <>
            <Button variant="outline" onClick={atualizar} disabled={carregando}>
              <RefreshCw aria-hidden="true" />
              Atualizar
            </Button>
            <Button
              onClick={() => setModal({ tipo: "agendar", chave: Date.now() })}
              disabled={semDados}
            >
              <Plus aria-hidden="true" />
              Agendar viagem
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
            <p className="mt-2 text-3xl font-bold text-foreground">
              {semDados ? "–" : item.valor}
            </p>
          </div>
        ))}
      </div>

      <div className="rounded-xl border bg-card">
        <div className="flex flex-wrap gap-2 border-b p-3" role="group" aria-label="Filtrar por status">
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
                <span className="tabular-nums opacity-70">
                  {f.valor === "TODAS" ? viagens.length : contar(f.valor)}
                </span>
              ) : null}
            </Button>
          ))}
        </div>

        {erro ? (
          <div role="alert" className="flex flex-col items-center gap-3 px-6 py-12 text-center">
            <p className="font-medium text-foreground">Não foi possível carregar as viagens</p>
            <p className="max-w-md text-sm text-muted-foreground">{erro}</p>
            <Button variant="outline" onClick={atualizar}>
              Tentar novamente
            </Button>
          </div>
        ) : carregando ? (
          <p className="px-6 py-12 text-center text-sm text-muted-foreground">
            Carregando viagens...
          </p>
        ) : visiveis.length === 0 ? (
          <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
            <p className="font-medium text-foreground">
              {viagens.length === 0 ? "Nenhuma viagem agendada" : "Nenhuma viagem com esse status"}
            </p>
            {viagens.length === 0 ? (
              <>
                <p className="text-sm text-muted-foreground">
                  Agende a primeira viagem escolhendo um veículo e um motorista.
                </p>
                <Button onClick={() => setModal({ tipo: "agendar", chave: Date.now() })}>
                  <Plus aria-hidden="true" />
                  Agendar viagem
                </Button>
              </>
            ) : null}
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-4">Rota</TableHead>
                <TableHead>Veículo</TableHead>
                <TableHead>Motorista</TableHead>
                <TableHead>Saída / previsão</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="pr-4 text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visiveis.map((viagem) => {
                const km = kmPercorridos(viagem);
                return (
                  <TableRow key={viagem.id}>
                    <TableCell className="pl-4">
                      <p className="font-semibold text-foreground">
                        {viagem.origem} → {viagem.destino}
                      </p>
                      {km !== null ? (
                        <p className="text-xs text-muted-foreground">
                          {formatoKm.format(km)} km percorridos
                        </p>
                      ) : null}
                    </TableCell>
                    <TableCell className="whitespace-normal">
                      {rotuloVeiculo(viagem.veiculoId)}
                    </TableCell>
                    <TableCell className="whitespace-normal">
                      {motoristaPorId.get(viagem.motoristaId)?.funcionario.nome ??
                        "Motorista inativo"}
                    </TableCell>
                    <TableCell>
                      <p>{formatarDataHora(viagem.dataSaida)}</p>
                      <p className="text-xs text-muted-foreground">
                        até {formatarDataHora(viagem.previsaoChegada)}
                      </p>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className={estiloStatus[viagem.status]}>
                        {rotuloStatusViagem[viagem.status]}
                      </Badge>
                    </TableCell>
                    <TableCell className="pr-4">
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setModal({ tipo: "historico", viagem })}
                          aria-label={`Histórico da viagem ${viagem.origem} para ${viagem.destino}`}
                          title="Histórico"
                        >
                          <Clock aria-hidden="true" />
                        </Button>
                        {viagem.status === "AGENDADA" ? (
                          <>
                            {ehAdmin ? (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setModal({ tipo: "iniciar", viagem })}
                              >
                                <Play aria-hidden="true" />
                                Iniciar
                              </Button>
                            ) : null}
                            <Button
                              variant="ghost"
                              size="icon"
                              className="text-destructive hover:text-destructive"
                              onClick={() => setModal({ tipo: "cancelar", viagem })}
                              aria-label={`Cancelar viagem ${viagem.origem} para ${viagem.destino}`}
                            >
                              <X aria-hidden="true" />
                            </Button>
                          </>
                        ) : viagem.status === "EM_ANDAMENTO" && ehAdmin ? (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setModal({ tipo: "concluir", viagem })}
                          >
                            <CircleCheck aria-hidden="true" />
                            Concluir
                          </Button>
                        ) : null}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </div>

      {modal?.tipo === "agendar" ? (
        <AgendarViagemDialog
          key={modal.chave}
          aberto
          veiculos={veiculos}
          motoristas={motoristas}
          onFechar={() => setModal(null)}
          onAgendada={aposAcao}
        />
      ) : null}

      {modal?.tipo === "iniciar" || modal?.tipo === "concluir" ? (
        <OdometroViagemDialog
          key={modal.tipo + modal.viagem.id}
          acao={modal.tipo}
          viagem={modal.viagem}
          rotuloVeiculo={rotuloVeiculo(modal.viagem.veiculoId)}
          odometroAtual={veiculoPorId.get(modal.viagem.veiculoId)?.quilometragem ?? null}
          onFechar={() => setModal(null)}
          onConcluido={aposAcao}
        />
      ) : null}

      {modal?.tipo === "historico" ? (
        <HistoricoViagemSheet
          key={modal.viagem.id}
          viagem={modal.viagem}
          rotuloVeiculo={rotuloVeiculo(modal.viagem.veiculoId)}
          nomeMotorista={
            motoristaPorId.get(modal.viagem.motoristaId)?.funcionario.nome ?? "Motorista inativo"
          }
          onFechar={() => setModal(null)}
        />
      ) : null}

      {modal?.tipo === "cancelar" ? (
        <CancelarViagemDialog
          key={modal.viagem.id}
          viagem={modal.viagem}
          onFechar={() => setModal(null)}
          onCancelada={aposAcao}
        />
      ) : null}
    </>
  );
}
