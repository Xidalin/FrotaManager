import { chamarApi } from "@/lib/api";

// Formato devolvido pela API em /funcionarios.
export type Funcionario = {
  id: string; // UUID
  nome: string;
  cpf: string; // só os 11 dígitos
  cargo: string;
  email: string | null;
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
};

export function listarFuncionarios() {
  return chamarApi<Funcionario[]>("/funcionarios");
}

export function cadastrarFuncionario(dados: DadosFuncionario) {
  return chamarApi<Funcionario>("/funcionarios", { metodo: "POST", corpo: dados });
}

/** Mostra o CPF como 000.000.000-00. */
export function formatarCpf(cpf: string) {
  const d = cpf.replace(/\D/g, "");
  return d.length === 11 ? d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4") : cpf;
}
