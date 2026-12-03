import { prisma } from "../database/prisma.js";
import { ErroApi } from "../errors/erroApi.js";
import type {
  AgendamentoViagem,
  CadastroEventoManual,
} from "../dtos/viagens.dto.js";
import type { UsuarioAutenticado } from "../middlewares/auth.middleware.js";
import { registrarHistorico } from "./historicoViagem.services.js";

const veiculoResumo = {
  select: {
    id: true,
    placa: true,
    marca: true,
    modelo: true,
    status: true,
    odometroAtual: true,
  },
} as const;

function garantirAcessoViagem(
  viagem: { motoristaId: string },
  usuario: UsuarioAutenticado,
) {
  if (usuario.role === "MOTORISTA" && viagem.motoristaId !== usuario.motoristaId) {
    throw new ErroApi(403, "Você não tem permissão para acessar esta viagem.");
  }
}

export function listar(usuario: UsuarioAutenticado, motoristaIdFiltro?: string) {
  if (usuario.role === "MOTORISTA") {
    if (!usuario.motoristaId) {
      throw new ErroApi(403, "Cadastro de motorista inativo ou indisponível.");
    }
    // RN-04: Motorista visualiza estritamente as próprias viagens, ignorando filtros externos.
    return prisma.viagem.findMany({
      where: { ativo: true, motoristaId: usuario.motoristaId },
      include: { veiculo: veiculoResumo },
      orderBy: { dataSaida: "asc" },
    });
  }

  return prisma.viagem.findMany({
    where: { ativo: true, ...(motoristaIdFiltro ? { motoristaId: motoristaIdFiltro } : {}) },
    include: { veiculo: veiculoResumo },
    orderBy: { dataSaida: "asc" },
  });
}

export function agendar(dados: AgendamentoViagem, usuario: UsuarioAutenticado) {
  return prisma.$transaction(async tx => {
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
    await registrarHistorico(tx, viagem, "CRIADA", {}, { id: usuario.id, role: usuario.role });

    return viagem;
  });
}

function mudarEstado(
  id: string,
  acao: "iniciar" | "concluir" | "cancelar",
  usuario: UsuarioAutenticado,
  km?: number,
) {
  return prisma.$transaction(async tx => {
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

    garantirAcessoViagem(viagem, usuario);

    const esperado = acao === "concluir" ? "EM_ANDAMENTO" : "AGENDADA";

    if (viagem.status !== esperado) {
      throw new ErroApi(409, "Transição inválida para esta viagem.");
    }

    if (acao === "cancelar") {
      const atualizada = await tx.viagem.update({
        where: { id },
        data: { status: "CANCELADA" },
      });

      await registrarHistorico(
        tx,
        atualizada,
        "CANCELADA",
        {},
        { id: usuario.id, role: usuario.role },
      );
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
      {},
      { id: usuario.id, role: usuario.role },
    );

    return atualizada;
  });
}

export function registrarEventoManual(
  viagemId: string,
  dados: CadastroEventoManual,
  usuario: UsuarioAutenticado,
) {
  return prisma.$transaction(async tx => {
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

    garantirAcessoViagem(viagem, usuario);

    if (viagem.status !== "EM_ANDAMENTO") {
      throw new ErroApi(409, "A viagem precisa estar em andamento.");
    }

    const ultimaPausa = await tx.historicoViagem.findFirst({
      where: {
        viagemId,
        ativo: true,
        evento: { in: ["PARADA_REGISTRADA", "VIAGEM_RETOMADA"] },
      },
      orderBy: [{ criadoEm: "desc" }, { id: "desc" }],
      select: { evento: true },
    });

    if (
      dados.evento === "PARADA_REGISTRADA" &&
      ultimaPausa?.evento === "PARADA_REGISTRADA"
    ) {
      throw new ErroApi(409, "A viagem já está parada.");
    }

    if (
      dados.evento === "VIAGEM_RETOMADA" &&
      ultimaPausa?.evento !== "PARADA_REGISTRADA"
    ) {
      throw new ErroApi(409, "Não há uma parada para retomar.");
    }

    return registrarHistorico(tx, viagem, dados.evento, dados.detalhes, {
      id: usuario.id,
      role: usuario.role,
    });
  });
}

export async function historico(viagemId: string, usuario: UsuarioAutenticado) {
  const viagem = await prisma.viagem.findFirst({
    where: { id: viagemId, ativo: true },
    select: { id: true, motoristaId: true },
  });

  if (!viagem) {
    throw new ErroApi(404, "Viagem não encontrada.");
  }

  garantirAcessoViagem(viagem, usuario);

  return prisma.historicoViagem.findMany({
    where: { viagemId, ativo: true },
    orderBy: [{ criadoEm: "asc" }, { id: "asc" }],
  });
}

export const iniciar = (id: string, odometroSaida: number, usuario: UsuarioAutenticado) =>
  mudarEstado(id, "iniciar", usuario, odometroSaida);

export const concluir = (id: string, odometroChegada: number, usuario: UsuarioAutenticado) =>
  mudarEstado(id, "concluir", usuario, odometroChegada);

export const cancelar = (id: string, usuario: UsuarioAutenticado) =>
  mudarEstado(id, "cancelar", usuario);
