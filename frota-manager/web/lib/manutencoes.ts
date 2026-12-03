import { chamarApi } from "@/lib/api";
import type { StatusVeiculo } from "@/lib/veiculos";

export type TipoManutencao = "PREVENTIVA" | "CORRETIVA";
export type StatusManutencao = "AGENDADA" | "EM_ANDAMENTO" | "CONCLUIDA" | "CANCELADA";

// Formato devolvido pela API em /manutencoes (já inclui os dados básicos do veículo).
export type Manutencao = {
  id: string; // UUID
  veiculoId: number;
  tipo: TipoManutencao;
  status: StatusManutencao;
  dataInicio: string; // data e hora ISO
  previsaoTermino: string;
  concluidaEm: string | null;
  observacoes: string | null;
  ativo: boolean;
  criadoEm: string;
  atualizadoEm: string;
  veiculo: { placa: string; modelo: string; marca: string; status: StatusVeiculo };
};

export const rotuloTipoManutencao: Record<TipoManutencao, string> = {
  PREVENTIVA: "Preventiva",
  CORRETIVA: "Corretiva",
};

export const rotuloStatusManutencao: Record<StatusManutencao, string> = {
  AGENDADA: "Agendada",
  EM_ANDAMENTO: "Em andamento",
  CONCLUIDA: "Concluída",
  CANCELADA: "Cancelada",
};

export function listarManutencoes() {
  return chamarApi<Manutencao[]>("/manutencoes");
}

/** Manutenção ainda aberta (agendada ou em andamento). */
export function manutencaoAberta(m: Manutencao) {
  return m.status === "AGENDADA" || m.status === "EM_ANDAMENTO";
}

export type DadosManutencao = {
  placa: string;
  tipo: TipoManutencao;
  dataInicio: string; // ISO com fuso
  previsaoTermino: string;
  observacoes?: string;
};

/** Abre a manutenção. O veículo precisa estar DISPONIVEL e passa a EM_MANUTENCAO (RF-02). */
export function cadastrarManutencao(dados: DadosManutencao) {
  return chamarApi<Manutencao>("/manutencoes", { metodo: "POST", corpo: dados });
}

/** Conclui a manutenção. O veículo volta a DISPONIVEL. */
export function concluirManutencao(id: string) {
  return chamarApi<Manutencao>(`/manutencoes/${id}/concluir`, { metodo: "PATCH" });
}
