import { chamarApi } from "@/lib/api";

// Formato devolvido pela API (frota-manager/api/src/services/veiculos.services.ts).
export type StatusVeiculo = "DISPONIVEL" | "EM_VIAGEM" | "EM_MANUTENCAO" | "INATIVO";

export type Veiculo = {
  id: number;
  placa: string;
  marca: string;
  modelo: string;
  ano: number;
  quilometragem: number;
  status: StatusVeiculo;
  ativo: boolean;
  criadoEm: string;
  atualizadoEm: string;
};

/** Campos enviados no cadastro e na edição (RF-01). */
export type DadosVeiculo = {
  placa: string;
  marca: string;
  modelo: string;
  ano: number;
  quilometragem: number;
};

/** GET /veiculos: lista os veículos ativos. */
export function listarVeiculos() {
  return chamarApi<Veiculo[]>("/veiculos");
}

/** POST /veiculos: placa duplicada responde 409. */
export function cadastrarVeiculo(dados: DadosVeiculo) {
  return chamarApi<Veiculo>("/veiculos", { metodo: "POST", corpo: dados });
}

/** PATCH /veiculos/:id: quilometragem menor que a atual responde 422 (RN-03). */
export function editarVeiculo(id: number, dados: Partial<DadosVeiculo>) {
  return chamarApi<Veiculo>(`/veiculos/${id}`, { metodo: "PATCH", corpo: dados });
}

/** DELETE /veiculos/:id: inativação lógica, o registro é preservado. */
export function inativarVeiculo(id: number) {
  return chamarApi<void>(`/veiculos/${id}`, { metodo: "DELETE" });
}

export const rotuloStatus: Record<StatusVeiculo, string> = {
  DISPONIVEL: "Disponível",
  EM_VIAGEM: "Em viagem",
  EM_MANUTENCAO: "Em manutenção",
  INATIVO: "Inativo",
};
