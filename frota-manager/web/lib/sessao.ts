// Guarda o token de acesso (JWT) no navegador.
// Fica separado de lib/auth.ts para lib/api.ts poder usar sem criar dependência circular.

const CHAVE_TOKEN = "frotamanager_token";

/** Evento disparado quando a API responde 401 (token expirado, inválido ou usuário inativado). */
export const EVENTO_SESSAO_ENCERRADA = "frotamanager:sessao-encerrada";

export function lerToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(CHAVE_TOKEN);
}

export function salvarToken(token: string) {
  window.localStorage.setItem(CHAVE_TOKEN, token);
}

export function limparToken() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(CHAVE_TOKEN);
}
