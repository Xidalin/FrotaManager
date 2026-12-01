import { ErroApi } from "../errors/erroApi.js";

export type CadastroOcorrencia = {
  tipo: string;
  descricao: string;
};

export function validarOcorrencia(body: unknown): CadastroOcorrencia {
  const dados =
    body && typeof body === "object" && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : undefined;
  const tipo = dados?.tipo;
  const descricao = dados?.descricao;
  if (
    typeof tipo !== "string" ||
    !tipo.trim() ||
    tipo.trim().length > 60 ||
    typeof descricao !== "string" ||
    !descricao.trim()
  ) {
    throw new ErroApi(400, "Informe tipo (até 60 caracteres) e descrição.");
  }
  return { tipo: tipo.trim(), descricao: descricao.trim() };
}
