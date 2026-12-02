"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Car,
  CircleCheck,
  RefreshCw,
  Route,
  TriangleExclamationPoint,
  Wrench,
} from "lucide-react";

import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { mensagemDeErro } from "@/lib/api";
import {
  alertas,
  frotaPorStatus,
  JANELA_DIAS,
  manutencoesAbertas,
  percentual,
  proximasViagens,
  resumoViagens,
} from "@/lib/dashboard";
import {
  listarManutencoes,
  rotuloStatusManutencao,
  rotuloTipoManutencao,
  type Manutencao,
} from "@/lib/manutencoes";
import { listarMotoristas, type Motorista } from "@/lib/motoristas";
import { listarVeiculos, rotuloStatus, type StatusVeiculo, type Veiculo } from "@/lib/veiculos";
import { formatarDataHora, listarViagens, type Viagem } from "@/lib/viagens";

const formatoNumero = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 });
const formatoHora = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit" });

// Cores de cada status no gráfico da frota: as mesmas das etiquetas da tela de Veículos.
// A cor nunca aparece sozinha: a legenda ao lado traz o nome, a quantidade e o percentual.
const corStatus: Record<StatusVeiculo, string> = {
  DISPONIVEL: "bg-emerald-500",
  EM_VIAGEM: "bg-blue-500",
  EM_MANUTENCAO: "bg-amber-500",
  INATIVO: "bg-slate-400",
};

/** Resultado de uma busca na API: os dados, ou a mensagem de erro daquela parte. */
type Fonte<T> = { dados?: T; erro?: string };

type Painel = {
  veiculos: Fonte<Veiculo[]>;
  motoristas: Fonte<Motorista[]>;
  viagens: Fonte<Viagem[]>;
  manutencoes: Fonte<Manutencao[]>;
  /** Momento da última atualização (milissegundos). */
  agora: number;
};

function paraFonte<T>(resultado: PromiseSettledResult<T>): Fonte<T> {
  return resultado.status === "fulfilled"
    ? { dados: resultado.value }
    : { erro: mensagemDeErro(resultado.reason) };
}

// Dashboard Executivo: visão consolidada da frota, das viagens e das manutenções.
// Cada parte é buscada separadamente: se uma rota da API falhar, as outras continuam aparecendo.
export function DashboardTela() {
  const [painel, setPainel] = useState<Painel | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [versao, setVersao] = useState(0);

  useEffect(() => {
    let ativo = true; // ignora respostas que chegam depois de sair da página
    Promise.allSettled([listarVeiculos(), listarMotoristas(), listarViagens(), listarManutencoes()])
      .then(([veiculos, motoristas, viagens, manutencoes]) => {
        if (!ativo) return;
        setPainel({
          veiculos: paraFonte(veiculos),
          motoristas: paraFonte(motoristas),
          viagens: paraFonte(viagens),
          manutencoes: paraFonte(manutencoes),
          agora: Date.now(),
        });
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

  const cabecalho = (
    <PageHeader
      titulo="Dashboard Executivo"
      descricao={
        painel && !carregando
          ? `Visão consolidada da frota, das viagens e das manutenções. Atualizado às ${formatoHora.format(painel.agora)}.`
          : "Visão consolidada da frota, das viagens e das manutenções."
      }
      acoes={
        <Button variant="outline" onClick={atualizar} disabled={carregando}>
          <RefreshCw aria-hidden="true" />
          Atualizar
        </Button>
      }
    />
  );

  if (carregando || !painel) {
    return (
      <>
        {cabecalho}
        <p className="rounded-xl border bg-card px-6 py-12 text-center text-sm text-muted-foreground">
          Carregando indicadores...
        </p>
      </>
    );
  }

  const { veiculos, motoristas, viagens, manutencoes, agora } = painel;

  // Se nenhuma parte carregou, a API provavelmente está desligada: mostra um aviso único.
  if (veiculos.erro && motoristas.erro && viagens.erro && manutencoes.erro) {
    return (
      <>
        {cabecalho}
        <div
          role="alert"
          className="flex flex-col items-center gap-3 rounded-xl border bg-card px-6 py-12 text-center"
        >
          <p className="font-medium text-foreground">Não foi possível carregar o dashboard</p>
          <p className="max-w-md text-sm text-muted-foreground">{veiculos.erro}</p>
          <Button variant="outline" onClick={atualizar}>
            Tentar novamente
          </Button>
        </div>
      </>
    );
  }

  const listaVeiculos = veiculos.dados ?? [];
  const totalFrota = listaVeiculos.length;
  const partes = frotaPorStatus(listaVeiculos);
  const quantidade = (status: StatusVeiculo) =>
    partes.find((p) => p.status === status)?.quantidade ?? 0;

  const veiculoPorId = new Map(listaVeiculos.map((v) => [v.id, v]));
  const motoristaPorId = new Map((motoristas.dados ?? []).map((m) => [m.id, m]));
  const rotuloVeiculo = (id: number) => {
    const v = veiculoPorId.get(id);
    return v ? `${v.placa} · ${v.modelo}` : `Veículo #${id}`;
  };

  const resumo = viagens.dados ? resumoViagens(viagens.dados, agora) : null;
  const pendencias = alertas(viagens.dados, manutencoes.dados, rotuloVeiculo, agora);
  const alertasIncompletos = Boolean(viagens.erro || manutencoes.erro);

  const indicadores = [
    {
      rotulo: "Frota ativa",
      valor: totalFrota,
      detalhe: totalFrota === 1 ? "veículo cadastrado" : "veículos cadastrados",
      icone: Car,
    },
    {
      rotulo: "Disponíveis",
      valor: quantidade("DISPONIVEL"),
      detalhe: `${percentual(quantidade("DISPONIVEL"), totalFrota)}% da frota`,
      icone: CircleCheck,
    },
    {
      rotulo: "Em viagem",
      valor: quantidade("EM_VIAGEM"),
      detalhe: `${percentual(quantidade("EM_VIAGEM"), totalFrota)}% da frota`,
      icone: Route,
    },
    {
      rotulo: "Em manutenção",
      valor: quantidade("EM_MANUTENCAO"),
      detalhe: `${percentual(quantidade("EM_MANUTENCAO"), totalFrota)}% da frota`,
      icone: Wrench,
    },
  ];

  return (
    <>
      {cabecalho}

      {/* Indicadores principais da frota */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {indicadores.map((item) => (
          <div key={item.rotulo} className="rounded-xl border bg-card p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                {item.rotulo}
              </p>
              <item.icone className="size-4 text-muted-foreground" aria-hidden="true" />
            </div>
            <p className="mt-2 text-3xl font-bold text-foreground tabular-nums">
              {veiculos.erro ? "–" : formatoNumero.format(item.valor)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {veiculos.erro ? "Dados indisponíveis" : item.detalhe}
            </p>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {/* Situação da frota: uma barra dividida em partes proporcionais */}
        <Secao
          titulo="Situação da frota"
          descricao="Distribuição dos veículos ativos por status."
          className="lg:col-span-2"
        >
          {veiculos.erro ? (
            <AvisoParte texto={`Veículos: ${veiculos.erro}`} />
          ) : totalFrota === 0 ? (
            <Vazio texto="Nenhum veículo cadastrado." link="/veiculos" rotuloLink="Cadastrar veículo" />
          ) : (
            <div className="flex flex-col gap-4">
              <div
                role="img"
                aria-label={partes
                  .map(
                    (p) =>
                      `${rotuloStatus[p.status]}: ${p.quantidade} (${percentual(p.quantidade, totalFrota)}%)`,
                  )
                  .join("; ")}
                className="flex h-2 w-full gap-0.5"
              >
                {partes
                  .filter((p) => p.quantidade > 0)
                  .map((p) => (
                    <div
                      key={p.status}
                      title={`${rotuloStatus[p.status]}: ${p.quantidade} (${percentual(p.quantidade, totalFrota)}%)`}
                      className={`h-full rounded-full ${corStatus[p.status]}`}
                      style={{ flexGrow: p.quantidade, flexBasis: 0 }}
                    />
                  ))}
              </div>
              <ul className="grid gap-2 sm:grid-cols-3">
                {partes.map((p) => (
                  <li
                    key={p.status}
                    className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2"
                  >
                    <span className="flex items-center gap-2 text-sm text-foreground">
                      <span
                        className={`size-2.5 shrink-0 rounded-full ${corStatus[p.status]}`}
                        aria-hidden="true"
                      />
                      {rotuloStatus[p.status]}
                    </span>
                    <span className="text-sm tabular-nums">
                      <span className="font-semibold text-foreground">{p.quantidade}</span>
                      <span className="text-muted-foreground">
                        {" "}
                        · {percentual(p.quantidade, totalFrota)}%
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
              <p className="text-sm text-muted-foreground">
                <span className="font-semibold text-foreground">
                  {quantidade("DISPONIVEL")} de {totalFrota}
                </span>{" "}
                {totalFrota === 1 ? "veículo pode" : "veículos podem"} receber uma viagem agora.
              </p>
            </div>
          )}
        </Secao>

        {/* Operação: números de motoristas e viagens */}
        <Secao titulo="Operação" descricao={`Motoristas e viagens. Concluídas e km: últimos ${JANELA_DIAS} dias.`}>
          <dl className="flex flex-col divide-y">
            <LinhaNumero
              rotulo="Motoristas ativos"
              valor={motoristas.dados?.length}
              erro={motoristas.erro}
            />
            <LinhaNumero rotulo="Viagens agendadas" valor={resumo?.agendadas} erro={viagens.erro} />
            <LinhaNumero
              rotulo="Viagens em andamento"
              valor={resumo?.emAndamento}
              erro={viagens.erro}
            />
            <LinhaNumero
              rotulo={`Concluídas (${JANELA_DIAS} dias)`}
              valor={resumo?.concluidasNaJanela}
              erro={viagens.erro}
            />
            <LinhaNumero
              rotulo={`Km percorridos (${JANELA_DIAS} dias)`}
              valor={resumo?.kmNaJanela}
              sufixo=" km"
              erro={viagens.erro}
            />
          </dl>
        </Secao>
      </div>

      {/* Pontos de atenção */}
      <Secao
        titulo="Pontos de atenção"
        descricao="Viagens e manutenções que já passaram do horário previsto."
      >
        {alertasIncompletos ? (
          <AvisoParte
            texto={`Parte dos alertas não pôde ser verificada: ${viagens.erro ?? manutencoes.erro}`}
          />
        ) : null}
        {pendencias.length === 0 ? (
          alertasIncompletos ? null : (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <CircleCheck className="size-4 text-emerald-600" aria-hidden="true" />
              Nenhuma pendência no momento.
            </p>
          )
        ) : (
          <ul className="flex flex-col divide-y">
            {pendencias.map((a) => (
              <li key={a.id} className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
                <div className="flex items-start gap-3">
                  <TriangleExclamationPoint
                    className="mt-0.5 size-4 shrink-0 text-amber-600"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-sm font-medium text-foreground">{a.titulo}</p>
                    <p className="text-xs text-muted-foreground">
                      {a.detalhe} · previsto para {formatarDataHora(a.venceuEm)}
                    </p>
                  </div>
                </div>
                <Link
                  href={a.link}
                  className="shrink-0 text-xs font-medium text-foreground underline-offset-4 hover:underline"
                >
                  Ver
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Secao>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Próximas viagens */}
        <Secao
          titulo="Próximas viagens"
          descricao="Agendadas a partir de agora, da saída mais próxima para a mais distante."
          acao={<LinkVerTodas href="/viagens" />}
        >
          {viagens.erro ? (
            <AvisoParte texto={`Viagens: ${viagens.erro}`} />
          ) : proximasViagens(viagens.dados ?? [], agora).length === 0 ? (
            <Vazio texto="Nenhuma viagem agendada." link="/viagens" rotuloLink="Agendar viagem" />
          ) : (
            <ul className="flex flex-col divide-y">
              {proximasViagens(viagens.dados ?? [], agora).map((v) => (
                <li key={v.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">
                      {v.origem} → {v.destino}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {rotuloVeiculo(v.veiculoId)} ·{" "}
                      {motoristaPorId.get(v.motoristaId)?.funcionario.nome ?? "Motorista inativo"}
                    </p>
                  </div>
                  <p className="shrink-0 text-xs text-muted-foreground tabular-nums">
                    {formatarDataHora(v.dataSaida)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Secao>

        {/* Manutenções abertas */}
        <Secao
          titulo="Manutenções abertas"
          descricao="Agendadas ou em andamento, pelo término previsto."
          acao={<LinkVerTodas href="/manutencoes" />}
        >
          {manutencoes.erro ? (
            <AvisoParte texto={`Manutenções: ${manutencoes.erro}`} />
          ) : manutencoesAbertas(manutencoes.dados ?? []).length === 0 ? (
            <Vazio texto="Nenhuma manutenção aberta." />
          ) : (
            <ul className="flex flex-col divide-y">
              {manutencoesAbertas(manutencoes.dados ?? []).map((m) => (
                <li key={m.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">
                      {m.veiculo.placa} · {m.veiculo.marca} {m.veiculo.modelo}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {rotuloTipoManutencao[m.tipo]} · término previsto{" "}
                      {formatarDataHora(m.previsaoTermino)}
                    </p>
                  </div>
                  <Badge variant="outline" className="shrink-0">
                    {rotuloStatusManutencao[m.status]}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </Secao>
      </div>
    </>
  );
}

// ---------- Pequenos componentes usados só nesta tela ----------

function Secao({
  titulo,
  descricao,
  acao,
  className = "",
  children,
}: {
  titulo: string;
  descricao?: string;
  acao?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={`flex min-w-0 flex-col gap-4 rounded-xl border bg-card p-5 ${className}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold text-foreground">{titulo}</h2>
          {descricao ? <p className="text-xs text-muted-foreground">{descricao}</p> : null}
        </div>
        {acao}
      </div>
      {children}
    </section>
  );
}

function LinhaNumero({
  rotulo,
  valor,
  sufixo = "",
  erro,
}: {
  rotulo: string;
  valor: number | undefined;
  sufixo?: string;
  erro?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
      <dt className="text-sm text-muted-foreground">{rotulo}</dt>
      <dd className="text-sm font-semibold text-foreground tabular-nums" title={erro}>
        {erro || valor === undefined ? "–" : `${formatoNumero.format(valor)}${sufixo}`}
      </dd>
    </div>
  );
}

function AvisoParte({ texto }: { texto: string }) {
  return (
    <p role="status" className="rounded-lg border border-dashed px-3 py-2 text-sm text-muted-foreground">
      {texto}
    </p>
  );
}

function Vazio({ texto, link, rotuloLink }: { texto: string; link?: string; rotuloLink?: string }) {
  return (
    <div className="flex flex-col items-start gap-2">
      <p className="text-sm text-muted-foreground">{texto}</p>
      {link && rotuloLink ? (
        <Button asChild size="sm" variant="outline">
          <Link href={link}>{rotuloLink}</Link>
        </Button>
      ) : null}
    </div>
  );
}

function LinkVerTodas({ href }: { href: string }) {
  return (
    <Link
      href={href}
      className="flex shrink-0 items-center gap-1 text-xs font-medium text-foreground underline-offset-4 hover:underline"
    >
      Ver todas
      <ArrowRight className="size-3" aria-hidden="true" />
    </Link>
  );
}
