import { chamarApi } from "@/lib/api";

export type FiltrosRelatorio = {
  dataInicio?: string;
  dataFim?: string;
  veiculoId?: number;
  placa?: string;
};

export type RelatorioOperacional = {
  periodo: {
    dataInicio: string | null;
    dataFim: string | null;
  };
  resumo: {
    totalVeiculos: number;
    totalViagens: number;
    viagensConcluidas: number;
    viagensEmAndamento: number;
    viagensAgendadas: number;
    viagensCanceladas: number;
    quilometragemTotalPercorrida: number;
    totalManutencoes: number;
    totalOcorrencias: number;
  };
  porVeiculo: Array<{
    veiculoId: number;
    placa: string;
    marca: string;
    modelo: string;
    ano: number;
    status: string;
    odometroAtual: number;
    totalViagens: number;
    viagensConcluidas: number;
    viagensEmAndamento: number;
    viagensAgendadas: number;
    viagensCanceladas: number;
    quilometragemPercorrida: number;
    manutencoes: {
      total: number;
      preventivas: number;
      corretivas: number;
      concluidas: number;
    };
    totalOcorrencias: number;
  }>;
};

export function obterRelatorioOperacional(filtros: FiltrosRelatorio = {}) {
  const parametros = new URLSearchParams();

  if (filtros.dataInicio) parametros.set("dataInicio", filtros.dataInicio);
  if (filtros.dataFim) parametros.set("dataFim", filtros.dataFim);
  if (filtros.veiculoId !== undefined) {
    parametros.set("veiculoId", String(filtros.veiculoId));
  }
  if (filtros.placa?.trim()) parametros.set("placa", filtros.placa.trim());

  const query = parametros.toString();
  const caminho = `/relatorios/operacional${query ? `?${query}` : ""}`;

  return chamarApi<RelatorioOperacional>(caminho);
}