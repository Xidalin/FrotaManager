import { prisma } from "../database/prisma.js";
import type { FiltroRelatorioOperacional } from "../dtos/relatorios.dto.js";
import { ErroApi } from "../errors/erroApi.js";
import { Prisma } from "../generated/prisma/client.js";

type AgregadoViagem = {
  veiculoId: number;
  totalViagens: number;
  viagensConcluidas: number;
  viagensEmAndamento: number;
  viagensAgendadas: number;
  viagensCanceladas: number;
  quilometragemPercorrida: number;
};

type AgregadoManutencao = {
  veiculoId: number;
  totalManutencoes: number;
  preventivas: number;
  corretivas: number;
  concluidas: number;
};

type AgregadoOcorrencia = {
  veiculoId: number;
  totalOcorrencias: number;
};

function arredondarKm(valor: number): number {
  return Math.round(valor * 100) / 100;
}

/**
 * Estatísticas operacionais consolidadas para o dashboard (acessível por ADMIN e FUNCIONARIO).
 */
export async function obterEstatisticas() {
  const [
    veiculosPorStatus,
    motoristasAtivos,
    viagensPorStatus,
    manutencoesPorStatus,
    totalOcorrencias,
  ] = await Promise.all([
    prisma.veiculo.groupBy({
      by: ["status"],
      where: { ativo: true },
      _count: { _all: true },
    }),
    prisma.motorista.count({
      where: { ativo: true, status: "ATIVO", funcionario: { ativo: true } },
    }),
    prisma.viagem.groupBy({
      by: ["status"],
      where: { ativo: true },
      _count: { _all: true },
    }),
    prisma.manutencao.groupBy({
      by: ["status"],
      where: { ativo: true },
      _count: { _all: true },
    }),
    prisma.ocorrencia.count({
      where: { ativo: true, viagem: { ativo: true } },
    }),
  ]);

  const contarPorStatus = <T extends string>(
    grupos: Array<{ status: T; _count: { _all: number } }>,
    alvo: T,
  ) => grupos.find(item => item.status === alvo)?._count._all ?? 0;

  const disponiveis = contarPorStatus(veiculosPorStatus, "DISPONIVEL");
  const emViagem = contarPorStatus(veiculosPorStatus, "EM_VIAGEM");
  const emManutencao = contarPorStatus(veiculosPorStatus, "EM_MANUTENCAO");
  const totalAtivos = veiculosPorStatus.reduce((acc, item) => acc + item._count._all, 0);

  const viagensAgendadas = contarPorStatus(viagensPorStatus, "AGENDADA");
  const viagensEmAndamento = contarPorStatus(viagensPorStatus, "EM_ANDAMENTO");
  const viagensConcluidas = contarPorStatus(viagensPorStatus, "CONCLUIDA");
  const viagensCanceladas = contarPorStatus(viagensPorStatus, "CANCELADA");

  const manutencoesAgendadas = contarPorStatus(manutencoesPorStatus, "AGENDADA");
  const manutencoesEmAndamento = contarPorStatus(manutencoesPorStatus, "EM_ANDAMENTO");
  const manutencoesConcluidas = contarPorStatus(manutencoesPorStatus, "CONCLUIDA");
  const manutencoesCanceladas = contarPorStatus(manutencoesPorStatus, "CANCELADA");

  return {
    frota: {
      totalAtivos,
      disponiveis,
      emViagem,
      emManutencao,
    },
    motoristas: {
      totalAtivos: motoristasAtivos,
    },
    viagens: {
      total: viagensAgendadas + viagensEmAndamento + viagensConcluidas + viagensCanceladas,
      agendadas: viagensAgendadas,
      emAndamento: viagensEmAndamento,
      concluidas: viagensConcluidas,
      canceladas: viagensCanceladas,
    },
    manutencoes: {
      abertas: manutencoesAgendadas + manutencoesEmAndamento,
      agendadas: manutencoesAgendadas,
      emAndamento: manutencoesEmAndamento,
      concluidas: manutencoesConcluidas,
      canceladas: manutencoesCanceladas,
    },
    ocorrencias: {
      total: totalOcorrencias,
    },
  };
}

/**
 * Relatório operacional geral (RF-03 / RNF-02) — exclusivo para ADMIN.
 * Consolida viagens, quilometragem percorrida, manutenções e ocorrências por veículo e período
 * utilizando agregações SQL diretas no PostgreSQL.
 */
export async function gerarRelatorioOperacional(filtro: FiltroRelatorioOperacional) {
  const veiculos = await prisma.veiculo.findMany({
    where: {
      ativo: true,
      ...(filtro.veiculoId === undefined ? {} : { id: filtro.veiculoId }),
      ...(filtro.placa === undefined ? {} : { placa: filtro.placa }),
    },
    select: {
      id: true,
      placa: true,
      marca: true,
      modelo: true,
      anoFabricacao: true,
      status: true,
      odometroAtual: true,
    },
    orderBy: { id: "asc" },
  });

  if ((filtro.veiculoId !== undefined || filtro.placa !== undefined) && veiculos.length === 0) {
    throw new ErroApi(404, "Veículo ativo não encontrado.");
  }

  if (veiculos.length === 0) {
    return {
      periodo: {
        dataInicio: filtro.dataInicio?.toISOString() ?? null,
        dataFim: filtro.dataFim?.toISOString() ?? null,
      },
      resumo: {
        totalVeiculos: 0,
        totalViagens: 0,
        viagensConcluidas: 0,
        viagensEmAndamento: 0,
        viagensAgendadas: 0,
        viagensCanceladas: 0,
        quilometragemTotalPercorrida: 0,
        totalManutencoes: 0,
        totalOcorrencias: 0,
      },
      porVeiculo: [],
    };
  }

  const veiculoIds = veiculos.map(v => v.id);

  const condicoesViagem: Prisma.Sql[] = [
    Prisma.sql`ativo = true`,
    Prisma.sql`veiculo_id IN (${Prisma.join(veiculoIds)})`,
  ];
  if (filtro.dataInicio) {
    condicoesViagem.push(Prisma.sql`data_saida >= ${filtro.dataInicio}`);
  }
  if (filtro.dataFim) {
    condicoesViagem.push(Prisma.sql`data_saida <= ${filtro.dataFim}`);
  }

  const condicoesManutencao: Prisma.Sql[] = [
    Prisma.sql`ativo = true`,
    Prisma.sql`veiculo_id IN (${Prisma.join(veiculoIds)})`,
  ];
  if (filtro.dataInicio) {
    condicoesManutencao.push(Prisma.sql`data_inicio >= ${filtro.dataInicio}`);
  }
  if (filtro.dataFim) {
    condicoesManutencao.push(Prisma.sql`data_inicio <= ${filtro.dataFim}`);
  }

  const condicoesOcorrencia: Prisma.Sql[] = [
    Prisma.sql`o.ativo = true`,
    Prisma.sql`v.ativo = true`,
    Prisma.sql`v.veiculo_id IN (${Prisma.join(veiculoIds)})`,
  ];
  if (filtro.dataInicio) {
    condicoesOcorrencia.push(Prisma.sql`v.data_saida >= ${filtro.dataInicio}`);
  }
  if (filtro.dataFim) {
    condicoesOcorrencia.push(Prisma.sql`v.data_saida <= ${filtro.dataFim}`);
  }

  const [agregadosViagens, agregadosManutencoes, agregadosOcorrencias] = await Promise.all([
    prisma.$queryRaw<AgregadoViagem[]>`
      SELECT
        veiculo_id AS "veiculoId",
        COUNT(*)::int AS "totalViagens",
        COUNT(*) FILTER (WHERE status = 'CONCLUIDA')::int AS "viagensConcluidas",
        COUNT(*) FILTER (WHERE status = 'EM_ANDAMENTO')::int AS "viagensEmAndamento",
        COUNT(*) FILTER (WHERE status = 'AGENDADA')::int AS "viagensAgendadas",
        COUNT(*) FILTER (WHERE status = 'CANCELADA')::int AS "viagensCanceladas",
        COALESCE(
          SUM(
            CASE
              WHEN status = 'CONCLUIDA'
               AND odometro_chegada IS NOT NULL
               AND odometro_saida IS NOT NULL
              THEN odometro_chegada - odometro_saida
              ELSE 0
            END
          ),
          0
        )::float8 AS "quilometragemPercorrida"
      FROM viagens
      WHERE ${Prisma.join(condicoesViagem, " AND ")}
      GROUP BY veiculo_id
    `,
    prisma.$queryRaw<AgregadoManutencao[]>`
      SELECT
        veiculo_id AS "veiculoId",
        COUNT(*)::int AS "totalManutencoes",
        COUNT(*) FILTER (WHERE tipo = 'PREVENTIVA')::int AS "preventivas",
        COUNT(*) FILTER (WHERE tipo = 'CORRETIVA')::int AS "corretivas",
        COUNT(*) FILTER (WHERE status = 'CONCLUIDA')::int AS "concluidas"
      FROM manutencoes
      WHERE ${Prisma.join(condicoesManutencao, " AND ")}
      GROUP BY veiculo_id
    `,
    prisma.$queryRaw<AgregadoOcorrencia[]>`
      SELECT
        v.veiculo_id AS "veiculoId",
        COUNT(*)::int AS "totalOcorrencias"
      FROM ocorrencias o
      INNER JOIN viagens v ON v.id = o.viagem_id
      WHERE ${Prisma.join(condicoesOcorrencia, " AND ")}
      GROUP BY v.veiculo_id
    `,
  ]);

  const mapaViagens = new Map(agregadosViagens.map(item => [item.veiculoId, item]));
  const mapaManutencoes = new Map(agregadosManutencoes.map(item => [item.veiculoId, item]));
  const mapaOcorrencias = new Map(agregadosOcorrencias.map(item => [item.veiculoId, item]));

  const porVeiculo = veiculos.map(veiculo => {
    const v = mapaViagens.get(veiculo.id);
    const m = mapaManutencoes.get(veiculo.id);
    const o = mapaOcorrencias.get(veiculo.id);

    return {
      veiculoId: veiculo.id,
      placa: veiculo.placa,
      marca: veiculo.marca,
      modelo: veiculo.modelo,
      ano: veiculo.anoFabricacao,
      status: veiculo.status,
      odometroAtual: veiculo.odometroAtual.toNumber(),
      totalViagens: v?.totalViagens ?? 0,
      viagensConcluidas: v?.viagensConcluidas ?? 0,
      viagensEmAndamento: v?.viagensEmAndamento ?? 0,
      viagensAgendadas: v?.viagensAgendadas ?? 0,
      viagensCanceladas: v?.viagensCanceladas ?? 0,
      quilometragemPercorrida: arredondarKm(Number(v?.quilometragemPercorrida ?? 0)),
      manutencoes: {
        total: m?.totalManutencoes ?? 0,
        preventivas: m?.preventivas ?? 0,
        corretivas: m?.corretivas ?? 0,
        concluidas: m?.concluidas ?? 0,
      },
      totalOcorrencias: o?.totalOcorrencias ?? 0,
    };
  });

  const resumo = porVeiculo.reduce(
    (acc, item) => ({
      totalVeiculos: acc.totalVeiculos + 1,
      totalViagens: acc.totalViagens + item.totalViagens,
      viagensConcluidas: acc.viagensConcluidas + item.viagensConcluidas,
      viagensEmAndamento: acc.viagensEmAndamento + item.viagensEmAndamento,
      viagensAgendadas: acc.viagensAgendadas + item.viagensAgendadas,
      viagensCanceladas: acc.viagensCanceladas + item.viagensCanceladas,
      quilometragemTotalPercorrida: arredondarKm(
        acc.quilometragemTotalPercorrida + item.quilometragemPercorrida,
      ),
      totalManutencoes: acc.totalManutencoes + item.manutencoes.total,
      totalOcorrencias: acc.totalOcorrencias + item.totalOcorrencias,
    }),
    {
      totalVeiculos: 0,
      totalViagens: 0,
      viagensConcluidas: 0,
      viagensEmAndamento: 0,
      viagensAgendadas: 0,
      viagensCanceladas: 0,
      quilometragemTotalPercorrida: 0,
      totalManutencoes: 0,
      totalOcorrencias: 0,
    },
  );

  return {
    periodo: {
      dataInicio: filtro.dataInicio?.toISOString() ?? null,
      dataFim: filtro.dataFim?.toISOString() ?? null,
    },
    resumo,
    porVeiculo,
  };
}
