import { chamarApi } from "@/lib/api";
import type { Role } from "@/lib/auth";

export type StatusMotorista = "ATIVO" | "INATIVO";

// Formato devolvido pela API em /motoristas (já inclui nome e CPF do funcionário).
export type Motorista = {
  id: string; // UUID
  funcionarioId: string;
  cnh: string; // 11 dígitos
  categoriaCnh: string; // A, B, AB, C, AC, D, AD, E, AE ou ACC
  status: StatusMotorista;
  ativo: boolean;
  criadoEm: string;
  atualizadoEm: string;
  funcionario: { nome: string; cpf: string; email: string | null; role: Role };
};

export type DadosMotorista = {
  funcionarioId: string;
  cnh: string;
  categoriaCnh: string;
};

/** Categorias aceitas pela API. */
export const categoriasCnh = ["A", "B", "AB", "C", "AC", "D", "AD", "E", "AE", "ACC"] as const;

export function listarMotoristas() {
  return chamarApi<Motorista[]>("/motoristas");
}

export function cadastrarMotorista(dados: DadosMotorista) {
  return chamarApi<Motorista>("/motoristas", { metodo: "POST", corpo: dados });
}

/** Na edição, só CNH e categoria podem mudar (o vínculo com o funcionário é fixo). */
export function editarMotorista(id: string, dados: Partial<Omit<DadosMotorista, "funcionarioId">>) {
  return chamarApi<Motorista>(`/motoristas/${id}`, { metodo: "PATCH", corpo: dados });
}

/** Inativação lógica: o funcionário continua cadastrado. */
export function inativarMotorista(id: string) {
  return chamarApi<void>(`/motoristas/${id}`, { metodo: "DELETE" });
}
