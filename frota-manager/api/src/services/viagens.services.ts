import { prisma } from "../database/prisma.js";
import { ErroApi } from "../errors/erroApi.js";
import type { Prisma } from "../generated/prisma/client.js";
import type { AgendamentoViagem } from "../dtos/viagens.dto.js";

type EventoHistorico =
  | "CRIADA"
  | "INICIADA"
  | "OCORRENCIA_REGISTRADA"
  | "PARADA_REGISTRADA"
  | "VIAGEM_RETOMADA"
  | "CONCLUIDA"
  | "CANCELADA";

type EventoManual = "PARADA_REGISTRADA" | "VIAGEM_RETOMADA";

type DadosViagemHistorico = {
  id: string;
  veiculoId: number;
  motoristaId: string;
  origem: string;
  destino: string;
  dataSaida: Date;
  previsaoChegada: Date;
  chegadaReal: Date | null;
  odometroSaida: { toNumber(): number } | null;
  odometroChegada: { toNumber(): number } | null;
  status: string;
};

function registrarHistorico(
  tx: Prisma.TransactionClient,
  viagem: DadosViagemHistorico,
  evento: EventoHistorico,
  detalhes: Record<string, string> = {},
) {
  const dados = {
    viagem: {
      id: viagem.id,
      veiculoId: viagem.veiculoId,
      motoristaId: viagem.motoristaId,
      origem: viagem.origem,
      destino: viagem.destino,
      dataSaida: viagem.dataSaida.toISOString(),
      previsaoChegada: viagem.previsaoChegada.toISOString(),
      chegadaReal: viagem.chegadaReal?.toISOString() ?? null,
      odometroSaida: viagem.odometroSaida?.toNumber() ?? null,
      odometroChegada: viagem.odometroChegada?.toNumber() ?? null,
      status: viagem.status,
    },
    detalhes,
  };

  return tx.historicoViagem.create({
    data: {
      viagemId: viagem.id,
      evento,
      dados,
    },
  });
}

export const listar = (motoristaId?: string) =>
  prisma.viagem.findMany({
    where: { ativo: true, ...(motoristaId ? { motoristaId } : {}) },
    orderBy: { dataSaida: "asc" },
  });

export function agendar(dados: AgendamentoViagem) {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`
      SELECT id_pk FROM veiculos
      WHERE id_pk = ${dados.veiculoId}
      FOR UPDATE
    `;
    await tx.$queryRaw`
      SELECT id FROM motoristas
      WHERE id = ${dados.motoristaId}::uuid
      FOR UPDATE
    `;

    const veiculo = await tx.veiculo.findFirst({
      where: { id: dados.veiculoId, ativo: true },
    });

    const motorista = await tx.motorista.findFirst({
      where: {
        id: dados.motoristaId,
        ativo: true,
        status: "ATIVO",
        funcionario: { ativo: true },
      },
    });

    if (!veiculo || !motorista) {
      throw new ErroApi(404, "Veículo ou motorista ativo não encontrado.");
    }

    const manutencao = await tx.manutencao.findFirst({
      where: {
        veiculoId: dados.veiculoId,
        ativo: true,
        status: { in: ["AGENDADA", "EM_ANDAMENTO"] },
        dataInicio: { lt: dados.previsaoChegada },
        previsaoTermino: { gt: dados.dataSaida },
      },
    });

    if (veiculo.status !== "DISPONIVEL" || manutencao) {
      throw new ErroApi(409, "Veículo indisponível.");
    }

    const conflito = await tx.viagem.findFirst({
      where: {
        ativo: true,
        status: { in: ["AGENDADA", "EM_ANDAMENTO"] },
        OR: [
          { veiculoId: dados.veiculoId },
          { motoristaId: dados.motoristaId },
        ],
        dataSaida: { lt: dados.previsaoChegada },
        previsaoChegada: { gt: dados.dataSaida },
      },
    });

    if (conflito) {
      throw new ErroApi(409, "Veículo ou motorista já alocado no período.");
    }

    const viagem = await tx.viagem.create({ data: dados });
    await registrarHistorico(tx, viagem, "CRIADA");

    return viagem;
  });
}

function mudarEstado(
  id: string,
  acao: "iniciar" | "concluir" | "cancelar",
  km?: number,
) {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`
      SELECT id FROM viagens
      WHERE id = ${id}::uuid
      FOR UPDATE
    `;

    const viagem = await tx.viagem.findFirst({
      where: { id, ativo: true },
    });

    if (!viagem) {
      throw new ErroApi(404, "Viagem não encontrada.");
    }

    const esperado = acao === "concluir" ? "EM_ANDAMENTO" : "AGENDADA";

    if (viagem.status !== esperado) {
      throw new ErroApi(409, "Transição inválida para esta viagem.");
    }

    if (acao === "cancelar") {
      const atualizada = await tx.viagem.update({
        where: { id },
        data: { status: "CANCELADA" },
      });

      await registrarHistorico(tx, atualizada, "CANCELADA");
      return atualizada;
    }

    if (km === undefined) {
      throw new ErroApi(400, "Informe o odômetro.");
    }

    const iniciar = acao === "iniciar";

    await tx.$queryRaw`
      SELECT id_pk FROM veiculos
      WHERE id_pk = ${viagem.veiculoId}
      FOR UPDATE
    `;
    await tx.$queryRaw`
      SELECT id FROM motoristas
      WHERE id = ${viagem.motoristaId}::uuid
      FOR UPDATE
    `;

    if (iniciar) {
      const disponivel = await tx.motorista.count({
        where: {
          id: viagem.motoristaId,
          ativo: true,
          status: "ATIVO",
          funcionario: { ativo: true },
          viagens: {
            none: { ativo: true, status: "EM_ANDAMENTO" },
          },
        },
      });

      if (!disponivel) {
        throw new ErroApi(409, "Motorista indisponível.");
      }
    }

    const veiculo = await tx.veiculo.findUniqueOrThrow({
      where: { id: viagem.veiculoId },
    });

    if (
      !veiculo.ativo ||
      veiculo.status !== (iniciar ? "DISPONIVEL" : "EM_VIAGEM")
    ) {
      throw new ErroApi(409, "Situação do veículo incompatível com a operação.");
    }

    if (veiculo.odometroAtual.gt(km)) {
      throw new ErroApi(422, "O odômetro não pode diminuir.");
    }

    await tx.veiculo.update({
      where: { id: veiculo.id },
      data: {
        status: iniciar ? "EM_VIAGEM" : "DISPONIVEL",
        odometroAtual: km,
      },
    });

    const atualizada = await tx.viagem.update({
      where: { id },
      data: iniciar
        ? { status: "EM_ANDAMENTO", odometroSaida: km }
        : {
            status: "CONCLUIDA",
            odometroChegada: km,
            chegadaReal: new Date(),
          },
    });

    await registrarHistorico(
      tx,
      atualizada,
      iniciar ? "INICIADA" : "CONCLUIDA",
    );

    return atualizada;
  });
}

export function registrarOcorrencia(
  viagemId: string,
  tipo: string,
  descricao: string,
) {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`
      SELECT id FROM viagens
      WHERE id = ${viagemId}::uuid
      FOR UPDATE
    `;

    const viagem = await tx.viagem.findFirst({
      where: { id: viagemId, ativo: true },
    });

    if (!viagem) {
      throw new ErroApi(404, "Viagem não encontrada.");
    }

    if (viagem.status !== "EM_ANDAMENTO") {
      throw new ErroApi(409, "A viagem precisa estar em andamento.");
    }

    const ocorrencia = await tx.ocorrencia.create({
      data: { viagemId, tipo, descricao },
    });

    await registrarHistorico(tx, viagem, "OCORRENCIA_REGISTRADA", {
      ocorrenciaId: ocorrencia.id,
      tipo: ocorrencia.tipo,
      descricao: ocorrencia.descricao,
    });

    return ocorrencia;
  });
}

export function registrarEventoManual(
  viagemId: string,
  evento: EventoManual,
  detalhes: Record<string, string>,
) {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`
      SELECT id FROM viagens
      WHERE id = ${viagemId}::uuid
      FOR UPDATE
    `;

    const viagem = await tx.viagem.findFirst({
      where: { id: viagemId, ativo: true },
    });

    if (!viagem) {
      throw new ErroApi(404, "Viagem não encontrada.");
    }

    if (viagem.status !== "EM_ANDAMENTO") {
      throw new ErroApi(409, "A viagem precisa estar em andamento.");
    }

    const ultimaPausa = await tx.historicoViagem.findFirst({
      where: {
        viagemId,
        evento: { in: ["PARADA_REGISTRADA", "VIAGEM_RETOMADA"] },
      },
      orderBy: [{ criadoEm: "desc" }, { id: "desc" }],
      select: { evento: true },
    });

    if (
      evento === "PARADA_REGISTRADA" &&
      ultimaPausa?.evento === "PARADA_REGISTRADA"
    ) {
      throw new ErroApi(409, "A viagem já está parada.");
    }

    if (
      evento === "VIAGEM_RETOMADA" &&
      ultimaPausa?.evento !== "PARADA_REGISTRADA"
    ) {
      throw new ErroApi(409, "Não há uma parada para retomar.");
    }

    return registrarHistorico(tx, viagem, evento, detalhes);
  });
}

export async function historico(viagemId: string) {
  const viagem = await prisma.viagem.findFirst({
    where: { id: viagemId, ativo: true },
    select: { id: true },
  });

  if (!viagem) {
    throw new ErroApi(404, "Viagem não encontrada.");
  }

  return prisma.historicoViagem.findMany({
    where: { viagemId, ativo: true },
    orderBy: [{ criadoEm: "asc" }, { id: "asc" }],
  });
}

export const iniciar = (id: string, odometroSaida: number) =>
  mudarEstado(id, "iniciar", odometroSaida);

export const concluir = (id: string, odometroChegada: number) =>
  mudarEstado(id, "concluir", odometroChegada);

export const cancelar = (id: string) => mudarEstado(id, "cancelar");
