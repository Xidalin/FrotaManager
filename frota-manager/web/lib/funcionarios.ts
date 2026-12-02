import { chamarApi } from "@/lib/api";
import type { Role } from "@/lib/auth";

// Formato devolvido pela API em /funcionarios.
export type Funcionario = {
  id: string; // UUID
  nome: string;
  cpf: string; // só os 11 dígitos
  cargo: string;
  email: string | null;
  role: Role;
  inicioContrato: string; // data em texto ISO
  ativo: boolean;
  criadoEm: string;
  atualizadoEm: string;
  possuiMotorista?: boolean;
};

export type DadosFuncionario = {
  nome: string;
  cpf: string;
  cargo: string;
  email?: string | null;
  inicioContrato: string; // "AAAA-MM-DD"
  /** Senha inicial de acesso (6 a 128 caracteres). Obrigatória no cadastro. */
  senha: string;
  role?: Role;
};

export function listarFuncionarios() {
  return chamarApi<Funcionario[]>("/funcionarios");
}

export function cadastrarFuncionario(dados: DadosFuncionario) {
  return chamarApi<Funcionario>("/funcionarios", { metodo: "POST", corpo: dados });
}

/** Edição parcial (só ADMIN). Mandar `senha` redefine a senha de acesso da pessoa. */
export function editarFuncionario(id: string, dados: Partial<DadosFuncionario>) {
  return chamarApi<Funcionario>(`/funcionarios/${id}`, { metodo: "PATCH", corpo: dados });
}

/** Inativação lógica (só ADMIN). Se a pessoa for motorista, o cadastro de motorista também é inativado. */
export function inativarFuncionario(id: string) {
  return chamarApi<void>(`/funcionarios/${id}`, { metodo: "DELETE" });
}

// A API guarda o início do contrato como data pura (meia-noite UTC). Formatar em UTC evita
// que, no fuso de Brasília, a data apareça um dia antes.
const formatoDataContrato = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC" });

/** Mostra o início do contrato como 10/01/2022. */
export function formatarDataContrato(iso: string) {
  return formatoDataContrato.format(new Date(iso));
}

/** Mostra o CPF como 000.000.000-00. */
export function formatarCpf(cpf: string) {
  const d = cpf.replace(/\D/g, "");
  return d.length === 11 ? d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4") : cpf;
}
