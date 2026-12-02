// Cálculos do Dashboard Executivo. Tudo sai dos dados que a API já entrega
// (/veiculos, /motoristas, /viagens e /manutencoes); nada é estimado ou inventado.
// As funções são "puras" (só recebem dados e devolvem números), o que facilita testar.

import { manutencaoAberta, type Manutencao } from "@/lib/manutencoes";
import type { StatusVeiculo, Veiculo } from "@/lib/veiculos";
import { kmPercorridos, type Viagem } from "@/lib/viagens";

const DIA_MS = 24 * 60 * 60 * 1000;

/** Janela usada para "últimos 30 dias". */
export const JANELA_DIAS = 30;

export type Alerta = {
  id: string;
  tipo: "viagem-atrasada" | "saida-pendente" | "manutencao-vencida";
  titulo: string;
  detalhe: string;
  /** Momento que venceu (para ordenar do mais antigo para o mais recente). */
  venceuEm: string;
  link: "/viagens" | "/manutencoes";
};

/** Contagem de veículos por status, na ordem em que aparecem no gráfico. */
export function frotaPorStatus(veiculos: Veiculo[]) {
  const ordem: StatusVeiculo[] = ["DISPONIVEL", "EM_VIAGEM", "EM_MANUTENCAO", "INATIVO"];
  return ordem
    .map((status) => ({ status, quantidade: veiculos.filter((v) => v.status === status).length }))
    .filter((parte) => parte.status !== "INATIVO" || parte.quantidade > 0);
}

/** Viagens concluídas nos últimos 30 dias e a soma dos km percorridos nelas. */
export function resumoViagens(viagens: Viagem[], agora: number) {
  const inicioJanela = agora - JANELA_DIAS * DIA_MS;
  const concluidasNaJanela = viagens.filter(
    (v) =>
      v.status === "CONCLUIDA" &&
      v.chegadaReal !== null &&
      new Date(v.chegadaReal).getTime() >= inicioJanela,
  );
  const km = concluidasNaJanela.reduce((soma, v) => soma + (kmPercorridos(v) ?? 0), 0);
  return {
    agendadas: viagens.filter((v) => v.status === "AGENDADA").length,
    emAndamento: viagens.filter((v) => v.status === "EM_ANDAMENTO").length,
    concluidasNaJanela: concluidasNaJanela.length,
    kmNaJanela: km,
  };
}

/** Próximas viagens agendadas (saída ainda por vir), da mais próxima para a mais distante.
 *  As que já passaram do horário sem iniciar aparecem nos pontos de atenção. */
export function proximasViagens(viagens: Viagem[], agora: number, limite = 5) {
  return viagens
    .filter((v) => v.status === "AGENDADA" && new Date(v.dataSaida).getTime() >= agora)
    .sort((a, b) => a.dataSaida.localeCompare(b.dataSaida))
    .slice(0, limite);
}

/** Manutenções abertas, da previsão de término mais próxima para a mais distante. */
export function manutencoesAbertas(manutencoes: Manutencao[], limite = 5) {
  return manutencoes
    .filter(manutencaoAberta)
    .sort((a, b) => a.previsaoTermino.localeCompare(b.previsaoTermino))
    .slice(0, limite);
}

/**
 * Situações que pedem atenção do gestor:
 * - viagem em andamento cuja chegada prevista já passou;
 * - viagem agendada cuja saída prevista já passou sem ser iniciada;
 * - manutenção aberta cujo término previsto já passou.
 */
export function alertas(
  viagens: Viagem[] | undefined,
  manutencoes: Manutencao[] | undefined,
  rotuloVeiculo: (id: number) => string,
  agora: number,
): Alerta[] {
  const lista: Alerta[] = [];
  for (const v of viagens ?? []) {
    const rota = `${v.origem} → ${v.destino}`;
    if (v.status === "EM_ANDAMENTO" && new Date(v.previsaoChegada).getTime() < agora) {
      lista.push({
        id: `atrasada-${v.id}`,
        tipo: "viagem-atrasada",
        titulo: "Viagem com chegada prevista vencida",
        detalhe: `${rota} · ${rotuloVeiculo(v.veiculoId)}`,
        venceuEm: v.previsaoChegada,
        link: "/viagens",
      });
    }
    if (v.status === "AGENDADA" && new Date(v.dataSaida).getTime() < agora) {
      lista.push({
        id: `pendente-${v.id}`,
        tipo: "saida-pendente",
        titulo: "Viagem não iniciada após o horário de saída",
        detalhe: `${rota} · ${rotuloVeiculo(v.veiculoId)}`,
        venceuEm: v.dataSaida,
        link: "/viagens",
      });
    }
  }
  for (const m of manutencoes ?? []) {
    if (manutencaoAberta(m) && new Date(m.previsaoTermino).getTime() < agora) {
      lista.push({
        id: `manutencao-${m.id}`,
        tipo: "manutencao-vencida",
        titulo: "Manutenção com término previsto vencido",
        detalhe: `${m.veiculo.placa} · ${m.veiculo.marca} ${m.veiculo.modelo}`,
        venceuEm: m.previsaoTermino,
        link: "/manutencoes",
      });
    }
  }
  return lista.sort((a, b) => a.venceuEm.localeCompare(b.venceuEm));
}

/** Percentual inteiro (0 a 100) de uma parte sobre o total; 0 se o total for 0. */
export function percentual(parte: number, total: number) {
  return total > 0 ? Math.round((parte / total) * 100) : 0;
}
