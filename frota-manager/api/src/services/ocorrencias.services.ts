import { prisma } from "../database/prisma.js";
import type { CadastroOcorrencia } from "../dtos/ocorrencias.dto.js";
import { ErroApi } from "../errors/erroApi.js";
import { registrarHistorico } from "./historicoViagem.services.js";

export async function listarPorViagem(viagemId: string) {
  const viagem = await prisma.viagem.findFirst({
    where: { id: viagemId, ativo: true },
    select: {
      ocorrencias: {
        where: { ativo: true },
        orderBy: { criadoEm: "desc" },
      },
    },
  });
  if (!viagem) throw new ErroApi(404, "Viagem não encontrada.");
  return viagem.ocorrencias;
}

export function registrar(viagemId: string, dados: CadastroOcorrencia) {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM viagens WHERE id = ${viagemId}::uuid FOR UPDATE`;
    const viagem = await tx.viagem.findFirst({
      where: { id: viagemId, ativo: true },
    });
    if (!viagem) throw new ErroApi(404, "Viagem não encontrada.");
    if (viagem.status !== "EM_ANDAMENTO") {
      throw new ErroApi(409, "A viagem precisa estar em andamento.");
    }
    const ocorrencia = await tx.ocorrencia.create({
      data: {
        viagemId,
        tipo: dados.tipo,
        descricao: dados.descricao,
      },
    });
    await registrarHistorico(tx, viagem, "OCORRENCIA_REGISTRADA", {
      ocorrenciaId: ocorrencia.id,
      tipo: ocorrencia.tipo,
      descricao: ocorrencia.descricao,
    });
    return ocorrencia;
  });
}
