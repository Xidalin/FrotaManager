import { prisma } from "../database/prisma.js";
import { ErroApi } from "../errors/erroApi.js";
import type { AgendamentoViagem } from "../dtos/viagens.dto.js";

export const listar = (motoristaId?: string) => prisma.viagem.findMany({
  where: { ativo: true, ...(motoristaId ? { motoristaId } : {}) }, orderBy: { dataSaida: "asc" }
});

export function agendar(dados: AgendamentoViagem) {
  return prisma.$transaction(async tx => {
    // Reservas concorrentes do mesmo veículo ou motorista verificam a agenda em sequência.
    await tx.$queryRaw`SELECT id_pk FROM veiculos WHERE id_pk = ${dados.veiculoId} FOR UPDATE`;
    await tx.$queryRaw`SELECT id FROM motoristas WHERE id = ${dados.motoristaId}::uuid FOR UPDATE`;
    const veiculo = await tx.veiculo.findFirst({ where: { id: dados.veiculoId, ativo: true } });
    const motorista = await tx.motorista.findFirst({ where: { id: dados.motoristaId, ativo: true,
      status: "ATIVO", funcionario: { ativo: true } } });
    if (!veiculo || !motorista) throw new ErroApi(404, "Veículo ou motorista ativo não encontrado.");
    const manutencao = await tx.manutencao.findFirst({ where: { veiculoId: dados.veiculoId, ativo: true,
      status: { in: ["AGENDADA", "EM_ANDAMENTO"] }, dataInicio: { lt: dados.previsaoChegada },
      previsaoTermino: { gt: dados.dataSaida } } });
    if (veiculo.status !== "DISPONIVEL" || manutencao) throw new ErroApi(409, "Veículo indisponível.");
    const conflito = await tx.viagem.findFirst({ where: { ativo: true, status: { in: ["AGENDADA","EM_ANDAMENTO"] },
      OR: [{ veiculoId: dados.veiculoId }, { motoristaId: dados.motoristaId }],
      dataSaida: { lt: dados.previsaoChegada }, previsaoChegada: { gt: dados.dataSaida } } });
    if (conflito) throw new ErroApi(409, "Veículo ou motorista já alocado no período.");
    return tx.viagem.create({ data: dados });
  });
}

function mudarEstado(id: string, acao: "iniciar" | "concluir" | "cancelar", km?: number) {
  return prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM viagens WHERE id = ${id}::uuid FOR UPDATE`;
    const viagem = await tx.viagem.findFirst({ where: { id, ativo: true } });
    if (!viagem) throw new ErroApi(404, "Viagem não encontrada.");
    const esperado = acao === "concluir" ? "EM_ANDAMENTO" : "AGENDADA";
    if (viagem.status !== esperado) throw new ErroApi(409, "Transição inválida para esta viagem.");
    if (acao === "cancelar") return tx.viagem.update({ where: { id }, data: { status: "CANCELADA" } });
    if (km === undefined) throw new ErroApi(400, "Informe o odômetro.");
    const iniciar = acao === "iniciar";
    await tx.$queryRaw`SELECT id_pk FROM veiculos WHERE id_pk = ${viagem.veiculoId} FOR UPDATE`;
    await tx.$queryRaw`SELECT id FROM motoristas WHERE id = ${viagem.motoristaId}::uuid FOR UPDATE`;
    if (iniciar) {
      const disponivel = await tx.motorista.count({ where: { id: viagem.motoristaId, ativo: true, status: "ATIVO",
        funcionario: { ativo: true }, viagens: { none: { ativo: true, status: "EM_ANDAMENTO" } } } });
      if (!disponivel) throw new ErroApi(409, "Motorista indisponível.");
    }
    const veiculo = await tx.veiculo.findUniqueOrThrow({ where: { id: viagem.veiculoId } });
    if (!veiculo.ativo || veiculo.status !== (iniciar ? "DISPONIVEL" : "EM_VIAGEM"))
      throw new ErroApi(409, "Situação do veículo incompatível com a operação.");
    if (veiculo.odometroAtual.gt(km)) throw new ErroApi(422, "O odômetro não pode diminuir.");
    await tx.veiculo.update({ where: { id: veiculo.id }, data: {
      status: iniciar ? "EM_VIAGEM" : "DISPONIVEL", odometroAtual: km } });
    return tx.viagem.update({ where: { id }, data: iniciar ? { status: "EM_ANDAMENTO", odometroSaida: km }
      : { status: "CONCLUIDA", odometroChegada: km, chegadaReal: new Date() } });
  });
}

export const iniciar = (id: string, odometroSaida: number) => mudarEstado(id, "iniciar", odometroSaida);

export const concluir = (id: string, odometroChegada: number) => mudarEstado(id, "concluir", odometroChegada);

export const cancelar = (id: string) => mudarEstado(id, "cancelar");
