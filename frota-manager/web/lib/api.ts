// Ponto único de comunicação com a API (backend Express).
// Toda tela chama a API por aqui, para tratar erros sempre do mesmo jeito.
// Também é aqui que o token de acesso (JWT) vai em toda requisição.

import { EVENTO_SESSAO_ENCERRADA, lerToken, limparToken } from "@/lib/sessao";

const URL_DA_API = (process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:3001")
  .trim()
  .replace(/\/+$/, "");

/** Erro devolvido pela API, já com a mensagem pronta para mostrar ao usuário. */
export class ErroDaApi extends Error {
  constructor(
    public readonly status: number,
    mensagem: string,
  ) {
    super(mensagem);
    this.name = "ErroDaApi";
  }
}

export async function chamarApi<T>(
  caminho: string,
  opcoes: {
    metodo?: "GET" | "POST" | "PATCH" | "DELETE";
    corpo?: unknown;
    /** false só no login, que é a única rota aberta da API. */
    autenticado?: boolean;
  } = {},
): Promise<T> {
  const { metodo = "GET", corpo, autenticado = true } = opcoes;

  const cabecalhos: Record<string, string> = {};
  if (corpo !== undefined) cabecalhos["Content-Type"] = "application/json";
  const token = autenticado ? lerToken() : null;
  if (token) cabecalhos["Authorization"] = `Bearer ${token}`;

  let resposta: Response;
  try {
    resposta = await fetch(`${URL_DA_API}${caminho}`, {
      method: metodo,
      headers: cabecalhos,
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
    });
  } catch {
    // A requisição nem chegou à API: backend desligado, porta errada ou CORS.
    throw new ErroDaApi(
      0,
      "Não foi possível conectar à API. Verifique se o backend está rodando.",
    );
  }

  // 401 numa rota protegida = sessão inválida (token expirado, usuário inativado ou perfil alterado).
  // Apaga o token e avisa o AuthProvider, que leva o usuário de volta ao login.
  if (resposta.status === 401 && autenticado && typeof window !== "undefined") {
    limparToken();
    window.dispatchEvent(new Event(EVENTO_SESSAO_ENCERRADA));
  }

  // 204 = sucesso sem conteúdo (ex.: inativação).
  if (resposta.status === 204) return undefined as T;

  const dados: unknown = await resposta.json().catch(() => null);

  if (!resposta.ok) {
    // A API sempre responde erros no formato { "erro": "mensagem" }.
    const mensagem =
      dados && typeof dados === "object" && "erro" in dados && typeof dados.erro === "string"
        ? dados.erro
        : `A API respondeu com erro ${resposta.status}.`;
    throw new ErroDaApi(resposta.status, mensagem);
  }

  return dados as T;
}

/** Mensagem amigável para qualquer erro capturado num try/catch. */
export function mensagemDeErro(erro: unknown): string {
  if (erro instanceof ErroDaApi) return erro.message;
  return "Ocorreu um erro inesperado.";
}
