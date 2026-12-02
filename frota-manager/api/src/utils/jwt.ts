import { createHmac, timingSafeEqual } from "node:crypto";
import { ErroApi } from "../errors/erroApi.js";

export type PapelUsuario = "ADMIN" | "FUNCIONARIO" | "MOTORISTA";
export type PlataformaAcesso = "WEB" | "MOBILE";

export type DadosPayloadToken = {
  sub: string;
  role: PapelUsuario;
  plataforma: PlataformaAcesso;
  motoristaId?: string;
};

export type PayloadToken = DadosPayloadToken & {
  iat: number;
  exp: number;
};

const SEGREDO_PADRAO_DEV = "frotamanager-dev-jwt-secret-local";
const PAPEIS_VALIDOS = new Set<PapelUsuario>(["ADMIN", "FUNCIONARIO", "MOTORISTA"]);
const PLATAFORMAS_VALIDAS = new Set<PlataformaAcesso>(["WEB", "MOBILE"]);

function obterSegredo(): string {
  const segredo = process.env["JWT_SECRET"]?.trim();
  if (segredo) return segredo;
  if (process.env["NODE_ENV"] === "production") {
    throw new Error("Configure JWT_SECRET nas variáveis de ambiente em produção.");
  }
  return SEGREDO_PADRAO_DEV;
}

function obterDuracaoSegundos(plataforma: PlataformaAcesso): number {
  const configurado = Number(process.env["JWT_EXPIRES_IN_SECONDS"]);
  if (Number.isInteger(configurado) && configurado > 0) return configurado;
  return plataforma === "MOBILE" ? 24 * 3600 : 8 * 3600;
}

function paraBase64Url(valor: string | Buffer): string {
  return Buffer.from(valor).toString("base64url");
}

function assinar(conteudo: string, segredo: string): string {
  return createHmac("sha256", segredo).update(conteudo).digest("base64url");
}

/**
 * Gera um JWT padrão RFC 7519 assinado com HS256 usando node:crypto.
 */
export function gerarToken(dados: DadosPayloadToken): { token: string; expiraEm: number } {
  const agora = Math.floor(Date.now() / 1000);
  const expiraEm = agora + obterDuracaoSegundos(dados.plataforma);
  const cabecalho = paraBase64Url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const payload: PayloadToken = {
    sub: dados.sub,
    role: dados.role,
    plataforma: dados.plataforma,
    ...(dados.motoristaId === undefined ? {} : { motoristaId: dados.motoristaId }),
    iat: agora,
    exp: expiraEm,
  };
  const corpo = paraBase64Url(JSON.stringify(payload));
  const assinatura = assinar(`${cabecalho}.${corpo}`, obterSegredo());
  return { token: `${cabecalho}.${corpo}.${assinatura}`, expiraEm };
}

/**
 * Valida assinatura HS256, estrutura e expiração do JWT.
 */
export function verificarToken(token: string): PayloadToken {
  const partes = token.split(".");
  if (partes.length !== 3) {
    throw new ErroApi(401, "Token de autenticação inválido.");
  }

  const [cabecalhoCodificado, corpoCodificado, assinaturaCodificada] = partes;
  if (!cabecalhoCodificado || !corpoCodificado || !assinaturaCodificada) {
    throw new ErroApi(401, "Token de autenticação inválido.");
  }

  const assinaturaEsperada = assinar(`${cabecalhoCodificado}.${corpoCodificado}`, obterSegredo());
  const bufRecebido = Buffer.from(assinaturaCodificada, "utf8");
  const bufEsperado = Buffer.from(assinaturaEsperada, "utf8");
  if (bufRecebido.length !== bufEsperado.length || !timingSafeEqual(bufRecebido, bufEsperado)) {
    throw new ErroApi(401, "Token de autenticação inválido.");
  }

  let cabecalho: unknown;
  let corpo: unknown;
  try {
    cabecalho = JSON.parse(Buffer.from(cabecalhoCodificado, "base64url").toString("utf8"));
    corpo = JSON.parse(Buffer.from(corpoCodificado, "base64url").toString("utf8"));
  } catch {
    throw new ErroApi(401, "Token de autenticação inválido.");
  }

  if (
    !cabecalho ||
    typeof cabecalho !== "object" ||
    (cabecalho as Record<string, unknown>)["alg"] !== "HS256" ||
    (cabecalho as Record<string, unknown>)["typ"] !== "JWT"
  ) {
    throw new ErroApi(401, "Algoritmo de token não suportado.");
  }

  if (!corpo || typeof corpo !== "object") {
    throw new ErroApi(401, "Token de autenticação inválido.");
  }

  const claims = corpo as Record<string, unknown>;
  const sub = claims["sub"];
  const role = claims["role"];
  const plataforma = claims["plataforma"];
  const motoristaId = claims["motoristaId"];
  const iat = claims["iat"];
  const exp = claims["exp"];

  if (
    typeof sub !== "string" ||
    !sub ||
    typeof role !== "string" ||
    !PAPEIS_VALIDOS.has(role as PapelUsuario) ||
    typeof plataforma !== "string" ||
    !PLATAFORMAS_VALIDAS.has(plataforma as PlataformaAcesso) ||
    typeof iat !== "number" ||
    typeof exp !== "number" ||
    (motoristaId !== undefined && typeof motoristaId !== "string")
  ) {
    throw new ErroApi(401, "Token de autenticação inválido.");
  }

  const agora = Math.floor(Date.now() / 1000);
  if (exp <= agora) {
    throw new ErroApi(401, "Sessão expirada. Faça login novamente.");
  }

  return {
    sub,
    role: role as PapelUsuario,
    plataforma: plataforma as PlataformaAcesso,
    ...(motoristaId === undefined ? {} : { motoristaId }),
    iat,
    exp,
  };
}
