import { chamarApi } from "@/lib/api";

export type Role = "ADMIN" | "FUNCIONARIO" | "MOTORISTA";

/** Usuário logado, como a API devolve no login e em GET /auth/me. */
export type UsuarioSessao = {
  id: string;
  nome: string;
  cpf: string;
  email: string | null;
  cargo: string;
  role: Role;
  plataforma: "WEB" | "MOBILE";
  motoristaId: string | null;
};

export type RespostaLogin = {
  token: string;
  tipo: "Bearer";
  expiraEm: number; // segundos desde 1970 (padrão do JWT)
  usuario: UsuarioSessao;
};

export const rotuloRole: Record<Role, string> = {
  ADMIN: "Administrador",
  FUNCIONARIO: "Funcionário",
  MOTORISTA: "Motorista",
};

/** Login do site: sempre com plataforma WEB (motorista recebe 403 e deve usar o app). */
export function fazerLoginWeb(identificador: string, senha: string) {
  return chamarApi<RespostaLogin>("/auth/login", {
    metodo: "POST",
    autenticado: false,
    corpo: { identificador: identificador.trim(), senha, plataforma: "WEB" },
  });
}

export function buscarPerfilAtual() {
  return chamarApi<UsuarioSessao>("/auth/me");
}

export function alterarPropriaSenha(senhaAtual: string, novaSenha: string) {
  return chamarApi<void>("/auth/senha", { metodo: "PATCH", corpo: { senhaAtual, novaSenha } });
}

/** Rotas do site que só o ADMIN pode abrir (a API também bloqueia com 403). */
export const ROTAS_SO_ADMIN = ["/relatorios", "/funcionarios"];

/** Iniciais do nome para o avatar (ex.: "Carlos Gestor da Frota" → "CF"). */
export function iniciais(nome: string) {
  const partes = nome.trim().split(/\s+/);
  const primeira = partes[0]?.[0] ?? "";
  const ultima = partes.length > 1 ? partes[partes.length - 1][0] : "";
  return (primeira + ultima).toUpperCase();
}
