import { prisma } from "../database/prisma.js";
import type { CadastroOcorrencia } from "../dtos/ocorrencias.dto.js";
import { ErroApi } from "../errors/erroApi.js";
import type { UsuarioAutenticado } from "../middlewares/auth.middleware.js";
import { registrarHistorico } from "./historicoViagem.services.js";

function garantirAcessoViagem(
  viagem: { motoristaId: string },
  usuario: UsuarioAutenticado,
) {
  if (usuario.role === "MOTORISTA" && viagem.motoristaId !== usuario.motoristaId) {
    throw new ErroApi(403, "Você não tem permissão para acessar ocorrências desta viagem.");
  }
}

export function listarTodas() {
  return prisma.ocorrencia.findMany({
    where: { ativo: true, viagem: { ativo: true } },
    include: {
      viagem: {
        select: {
          id: true,
          origem: true,
          destino: true,
          status: true,
          dataSaida: true,
          veiculo: {
            select: {
              id: true,
              placa: true,
              marca: true,
              modelo: true,
            },
          },
          motorista: {
            select: {
              id: true,
              funcionario: {
                select: {
                  nome: true,
                  cpf: true,
                },
              },
            },
          },
        },
      },
    },
    orderBy: { criadoEm: "desc" },
  });
}

export async function listarPorViagem(viagemId: string, usuario: UsuarioAutenticado) {
  const viagem = await prisma.viagem.findFirst({
    where: { id: viagemId, ativo: true },
    select: {
      motoristaId: true,
      ocorrencias: {
        where: { ativo: true },
        orderBy: { criadoEm: "desc" },
      },
    },
  });
  if (!viagem) throw new ErroApi(404, "Viagem não encontrada.");
  garantirAcessoViagem(viagem, usuario);
  return viagem.ocorrencias;
}

export function registrar(
  viagemId: string,
  dados: CadastroOcorrencia,
  usuario: UsuarioAutenticado,
) {
  return prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM viagens WHERE id = ${viagemId}::uuid FOR UPDATE`;
    const viagem = await tx.viagem.findFirst({
      where: { id: viagemId, ativo: true },
    });
    if (!viagem) throw new ErroApi(404, "Viagem não encontrada.");
    garantirAcessoViagem(viagem, usuario);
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
    await registrarHistorico(
      tx,
      viagem,
      "OCORRENCIA_REGISTRADA",
      {
        ocorrenciaId: ocorrencia.id,
        tipo: ocorrencia.tipo,
        descricao: ocorrencia.descricao,
      },
      { id: usuario.id, role: usuario.role },
    );
    return ocorrencia;
  });
}
